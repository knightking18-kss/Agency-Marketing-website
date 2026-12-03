import { describe, it, expect, beforeEach } from 'vitest';
import request from 'supertest';
import { makeApp } from './helpers.ts';
import type { Express } from 'express';
import type { Database } from '../src/db/types.ts';
import type { CaptureMailer } from './helpers.ts';

let app: Express;
let db: Database;
let mailer: CaptureMailer;

beforeEach(async () => {
  ({ app, db, mailer } = await makeApp());
});

const brand = {
  company: 'Acme',
  email: 'a@b.com',
  campaignType: 'Influencer campaign',
  budget: '₹1.5L',
  brief: 'We need creators',
};
const creator = {
  name: 'Jane',
  instagram: '@jane',
  followers: '1000',
  category: 'Fashion',
  city: 'Mumbai',
  email: 'j@x.com',
  phone: '+91 00000 00000',
  portfolio: 'https://x.com',
};

describe('POST /api/brand-enquiries (contract preserved)', () => {
  it('201 + success:true on valid', async () => {
    const r = await request(app).post('/api/brand-enquiries').send(brand);
    expect(r.status).toBe(201);
    expect(r.body.success).toBe(true);
    expect(r.body.data.email).toBe('a@b.com');
  });
  it('422 + consistent error shape on invalid', async () => {
    const r = await request(app)
      .post('/api/brand-enquiries')
      .send({ ...brand, email: 'not-an-email' });
    expect(r.status).toBe(422);
    expect(r.body.success).toBe(false);
    expect(typeof r.body.error).toBe('string');
    expect(r.body.code).toBe('VALIDATION_ERROR');
    expect(Array.isArray(r.body.details)).toBe(true);
    expect(r.body.requestId).toBeTruthy();
  });
  it('422 when required fields missing', async () => {
    const r = await request(app).post('/api/brand-enquiries').send({ company: 'x' });
    expect(r.status).toBe(422);
  });
  it('sends agency + auto-reply emails', async () => {
    await request(app).post('/api/brand-enquiries').send(brand);
    expect(mailer.sent.length).toBe(2);
  });
  it('honeypot silently accepted but NOT stored', async () => {
    const r = await request(app)
      .post('/api/brand-enquiries')
      .send({ ...brand, website: 'http://spam.example' });
    expect(r.status).toBe(201);
    expect(r.body.success).toBe(true);
    const rows = await db.query<{ n: number }>('SELECT COUNT(*) AS n FROM leads');
    expect(Number(rows[0]!.n)).toBe(0);
    expect(mailer.sent.length).toBe(0);
  });
});

describe('POST /api/creator-applications (contract preserved)', () => {
  it('201 + success:true', async () => {
    const r = await request(app).post('/api/creator-applications').send(creator);
    expect(r.status).toBe(201);
    expect(r.body.success).toBe(true);
  });
  it('422 on bad portfolio URL', async () => {
    const r = await request(app)
      .post('/api/creator-applications')
      .send({ ...creator, portfolio: 'not a url' });
    expect(r.status).toBe(422);
  });
  it('accepts numeric followers', async () => {
    const r = await request(app)
      .post('/api/creator-applications')
      .send({ ...creator, followers: 5000 });
    expect(r.status).toBe(201);
  });
});

describe('POST /api/leads + /api/contact', () => {
  it('contact lead', async () => {
    const r = await request(app).post('/api/leads').send({ name: 'A', email: 'a@b.com', message: 'hello' });
    expect(r.status).toBe(201);
    expect(r.body.data.source).toBe('contact');
  });
  it('alias /api/contact', async () => {
    const r = await request(app).post('/api/contact').send({ name: 'A', email: 'a@b.com', message: 'hello' });
    expect(r.status).toBe(201);
  });
});

describe('unknown routes', () => {
  it('404 shape', async () => {
    const r = await request(app).get('/api/nope');
    expect(r.status).toBe(404);
    expect(r.body.code).toBe('NOT_FOUND');
  });
});
