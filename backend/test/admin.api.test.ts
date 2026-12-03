import { describe, it, expect, beforeEach } from 'vitest';
import request from 'supertest';
import type { Express } from 'express';
import { makeApp, seedAdmin, seedEditor } from './helpers.ts';
import type { Database } from '../src/db/types.ts';

let app: Express;
let db: Database;
const ADMIN = { email: 'admin@example.com', password: 'Password123!abcd' };

beforeEach(async () => {
  ({ app, db } = await makeApp());
  await seedAdmin(db, ADMIN.email, ADMIN.password);
});

async function login(email = ADMIN.email, password = ADMIN.password) {
  const res = await request(app).post('/api/admin/auth/login').send({ email, password });
  const cookies = (res.headers['set-cookie'] as unknown as string[]) ?? [];
  const cookieHeader = cookies.map((c) => c.split(';')[0]).join('; ');
  const csrf = res.body.data?.csrfToken as string;
  return { res, cookieHeader, csrf };
}

describe('Admin authentication', () => {
  it('rejects wrong password (401, no cookies)', async () => {
    const r = await request(app).post('/api/admin/auth/login').send({ email: ADMIN.email, password: 'nope' });
    expect(r.status).toBe(401);
    expect(r.headers['set-cookie']).toBeUndefined();
  });
  it('rejects invalid body (422)', async () => {
    const r = await request(app).post('/api/admin/auth/login').send({ email: 'x', password: '' });
    expect(r.status).toBe(422);
  });
  it('login sets httpOnly session cookie + readable csrf cookie', async () => {
    const { res } = await login();
    expect(res.status).toBe(200);
    const cookies = (res.headers['set-cookie'] as unknown as string[]).join('\n');
    expect(cookies).toMatch(/msm_session=/);
    expect(cookies).toMatch(/HttpOnly/i);
    expect(cookies).toMatch(/SameSite=Lax/i);
    expect(cookies).toMatch(/msm_csrf=/);
  });
  it('me returns user + csrf; unauthenticated 401', async () => {
    const { cookieHeader } = await login();
    const me = await request(app).get('/api/admin/auth/me').set('Cookie', cookieHeader);
    expect(me.status).toBe(200);
    expect(me.body.data.user.role).toBe('admin');
    expect(me.body.data.csrfToken).toBeTruthy();
    const no = await request(app).get('/api/admin/auth/me');
    expect(no.status).toBe(401);
  });
  it('password hash never returned', async () => {
    const { cookieHeader } = await login();
    const me = await request(app).get('/api/admin/auth/me').set('Cookie', cookieHeader);
    expect(JSON.stringify(me.body)).not.toMatch(/scrypt\$|passwordHash/);
  });
});

describe('CSRF + RBAC', () => {
  it('admin mutation without CSRF token -> 403', async () => {
    const { cookieHeader } = await login();
    const r = await request(app)
      .post('/api/admin/services')
      .set('Cookie', cookieHeader)
      .send({ title: 'X', description: 'Y' });
    expect(r.status).toBe(403);
  });
  it('admin mutation with matching CSRF -> 201', async () => {
    const { cookieHeader, csrf } = await login();
    const r = await request(app)
      .post('/api/admin/services')
      .set('Cookie', cookieHeader)
      .set('X-CSRF-Token', csrf)
      .send({ title: 'X', description: 'Y' });
    expect(r.status).toBe(201);
  });
  it('editor cannot access admin-only leads', async () => {
    await seedEditor(db);
    const { cookieHeader, csrf } = await login('editor@example.com', 'Password123!abcd');
    const read = await request(app).get('/api/admin/leads').set('Cookie', cookieHeader);
    expect(read.status).toBe(403);
    void csrf;
  });
  it('editor can manage content', async () => {
    await seedEditor(db);
    const { cookieHeader, csrf } = await login('editor@example.com', 'Password123!abcd');
    const r = await request(app)
      .post('/api/admin/services')
      .set('Cookie', cookieHeader)
      .set('X-CSRF-Token', csrf)
      .send({ title: 'X', description: 'Y' });
    expect(r.status).toBe(201);
  });
  it('logout invalidates session', async () => {
    const { cookieHeader, csrf } = await login();
    await request(app).post('/api/admin/auth/logout').set('Cookie', cookieHeader).set('X-CSRF-Token', csrf);
    const me = await request(app).get('/api/admin/auth/me').set('Cookie', cookieHeader);
    expect(me.status).toBe(401);
  });
});

describe('Lead management', () => {
  beforeEach(async () => {
    await db.run(
      "INSERT INTO leads (id, source, name, email, status, data, created_at, updated_at) VALUES ('1','contact','Alice','a@x.com','new','{}','2026-01-01T00:00:00Z','2026-01-01T00:00:00Z')",
    );
    await db.run(
      "INSERT INTO leads (id, source, name, email, status, data, created_at, updated_at) VALUES ('2','brand_enquiry','Bob','b@x.com','contacted','{}','2026-01-02T00:00:00Z','2026-01-02T00:00:00Z')",
    );
  });

  it('lists + filters + searches + paginates', async () => {
    const { cookieHeader } = await login();
    const all = await request(app).get('/api/admin/leads').set('Cookie', cookieHeader);
    expect(all.body.meta.total).toBe(2);
    const filtered = await request(app).get('/api/admin/leads?status=new').set('Cookie', cookieHeader);
    expect(filtered.body.meta.total).toBe(1);
    const search = await request(app).get('/api/admin/leads?search=bob').set('Cookie', cookieHeader);
    expect(search.body.meta.total).toBe(1);
    expect(search.body.data[0].name).toBe('Bob');
  });

  it('updates status', async () => {
    const { cookieHeader, csrf } = await login();
    const r = await request(app)
      .patch('/api/admin/leads/1')
      .set('Cookie', cookieHeader)
      .set('X-CSRF-Token', csrf)
      .send({ status: 'qualified' });
    expect(r.status).toBe(200);
    expect(r.body.data.status).toBe('qualified');
  });

  it('rejects invalid status (422)', async () => {
    const { cookieHeader, csrf } = await login();
    const r = await request(app)
      .patch('/api/admin/leads/1')
      .set('Cookie', cookieHeader)
      .set('X-CSRF-Token', csrf)
      .send({ status: 'nope' });
    expect(r.status).toBe(422);
  });

  it('CSV export', async () => {
    const { cookieHeader } = await login();
    const r = await request(app).get('/api/admin/leads/export.csv').set('Cookie', cookieHeader);
    expect(r.status).toBe(200);
    expect(r.headers['content-type']).toMatch(/text\/csv/);
    expect(r.headers['content-disposition']).toMatch(/attachment/);
    expect(r.text).toContain('email');
    expect(r.text).toContain('a@x.com');
  });
});
