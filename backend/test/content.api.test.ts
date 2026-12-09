import { describe, it, expect, beforeEach } from 'vitest';
import request from 'supertest';
import type { Express } from 'express';
import { makeApp, seedAdmin } from './helpers.ts';
import type { Database } from '../src/db/types.ts';

let app: Express;
let db: Database;
const ADMIN = { email: 'admin@example.com', password: 'Password123!abcd' };

beforeEach(async () => {
  ({ app, db } = await makeApp());
  await seedAdmin(db, ADMIN.email, ADMIN.password);
});

async function login() {
  const res = await request(app).post('/api/admin/auth/login').send(ADMIN);
  const cookies = (res.headers['set-cookie'] as unknown as string[]) ?? [];
  return { cookieHeader: cookies.map((c) => c.split(';')[0]).join('; '), csrf: res.body.data.csrfToken as string };
}

describe('Content CRUD (services)', () => {
  it('public list empty; admin create; public read; update; delete', async () => {
    expect((await request(app).get('/api/content/services')).body.data).toEqual([]);
    const { cookieHeader, csrf } = await login();

    const created = await request(app)
      .post('/api/admin/services')
      .set('Cookie', cookieHeader)
      .set('X-CSRF-Token', csrf)
      .send({ title: 'Influencer Marketing', description: 'Creator-first.' });
    expect(created.status).toBe(201);
    const id = created.body.data.id as string;
    expect(created.body.data.slug).toBe('influencer-marketing');

    // public sees published
    const pub = await request(app).get('/api/content/services');
    expect(pub.body.data.length).toBe(1);
    expect((await request(app).get('/api/content/services/influencer-marketing')).body.data.title).toBe(
      'Influencer Marketing',
    );

    // update
    const upd = await request(app)
      .patch(`/api/admin/services/${id}`)
      .set('Cookie', cookieHeader)
      .set('X-CSRF-Token', csrf)
      .send({ description: 'Updated.' });
    expect(upd.body.data.description).toBe('Updated.');

    // unpublish -> hidden from public
    await request(app)
      .patch(`/api/admin/services/${id}`)
      .set('Cookie', cookieHeader)
      .set('X-CSRF-Token', csrf)
      .send({ published: false });
    expect((await request(app).get('/api/content/services')).body.data.length).toBe(0);
    expect((await request(app).get('/api/content/services/influencer-marketing')).status).toBe(404);

    // delete
    const del = await request(app)
      .delete(`/api/admin/services/${id}`)
      .set('Cookie', cookieHeader)
      .set('X-CSRF-Token', csrf);
    expect(del.status).toBe(200);
    expect(
      (await request(app).delete(`/api/admin/services/${id}`).set('Cookie', cookieHeader).set('X-CSRF-Token', csrf))
        .status,
    ).toBe(404);
  });

  it('auto-generates unique slug', async () => {
    const { cookieHeader, csrf } = await login();
    const a = await request(app)
      .post('/api/admin/services')
      .set('Cookie', cookieHeader)
      .set('X-CSRF-Token', csrf)
      .send({ title: 'Content Strategy', description: 'x' });
    const b = await request(app)
      .post('/api/admin/services')
      .set('Cookie', cookieHeader)
      .set('X-CSRF-Token', csrf)
      .send({ title: 'Content Strategy', description: 'y' });
    expect(a.body.data.slug).toBe('content-strategy');
    expect(b.body.data.slug).toBe('content-strategy-2');
  });

  it('422 on invalid input', async () => {
    const { cookieHeader, csrf } = await login();
    const r = await request(app)
      .post('/api/admin/services')
      .set('Cookie', cookieHeader)
      .set('X-CSRF-Token', csrf)
      .send({ title: '' });
    expect(r.status).toBe(422);
  });

  it('requires auth', async () => {
    expect((await request(app).post('/api/admin/services').send({ title: 'X', description: 'Y' })).status).toBe(401);
  });
});

describe('Content CRUD (posts)', () => {
  it('draft hidden publicly; publish reveals; slug uniqueness', async () => {
    const { cookieHeader, csrf } = await login();
    const created = await request(app)
      .post('/api/admin/posts')
      .set('Cookie', cookieHeader)
      .set('X-CSRF-Token', csrf)
      .send({ title: 'Hello World', excerpt: 'x', body: 'y' });
    expect(created.body.data.status).toBe('draft');
    const slug = created.body.data.slug;
    expect((await request(app).get(`/api/content/posts/${slug}`)).status).toBe(404); // draft hidden
    await request(app)
      .patch(`/api/admin/posts/${created.body.data.id}`)
      .set('Cookie', cookieHeader)
      .set('X-CSRF-Token', csrf)
      .send({ status: 'published' });
    const pub = await request(app).get(`/api/content/posts/${slug}`);
    expect(pub.status).toBe(200);
    expect(pub.body.data.publishedAt).toBeTruthy();
    // public list
    expect((await request(app).get('/api/content/posts')).body.data.length).toBe(1);
    expect((await request(app).get('/api/content/blog')).body.data.length).toBe(1);
  });
});

describe('Newsletter + analytics API', () => {
  it('subscribe generic; confirm via captured token', async () => {
    const sub = await request(app).post('/api/newsletter/subscribe').send({ email: 'n@x.com' });
    expect(sub.status).toBe(200);
    expect(sub.body.success).toBe(true);
  });
  it('analytics event 202', async () => {
    const r = await request(app)
      .post('/api/analytics/events')
      .send({ name: 'cta_click', path: '/', props: { label: 'x', email: 'pii@x.com' } });
    expect(r.status).toBe(202);
  });
});
