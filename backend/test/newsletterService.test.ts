import { describe, it, expect, beforeEach } from 'vitest';
import { NewsletterService } from '../src/services/newsletterService.ts';
import { makeDb, CaptureMailer } from './helpers.ts';
import type { Database } from '../src/db/types.ts';

let db: Database;
let mailer: CaptureMailer;
let svc: NewsletterService;

beforeEach(async () => {
  db = await makeDb();
  mailer = new CaptureMailer();
  svc = new NewsletterService(db, mailer);
});

function tokenFromEmail(text: string, key: 'token'): string {
  const m = text.match(/token=([A-Za-z0-9_-]+)/);
  if (!m) throw new Error('no token in email: ' + text);
  return m[1]!;
}

describe('NewsletterService (double opt-in)', () => {
  it('subscribe -> pending; not confirmed until token; generic response', async () => {
    const r = await svc.subscribe('User@Example.com');
    expect(r.ok).toBe(true);
    const before = await db.query<{ status: string }>('SELECT status FROM newsletter_subscribers');
    expect(before[0]!.status).toBe('pending');
    expect(mailer.sent.length).toBeGreaterThanOrEqual(1);
  });

  it('does not leak enumeration for already-confirmed', async () => {
    await svc.subscribe('a@b.com');
    const token = tokenFromEmail(mailer.sent[0]!.text, 'token');
    await svc.confirm(token);
    mailer.clear();
    const r = await svc.subscribe('a@b.com'); // already confirmed
    expect(r.ok).toBe(true); // still generic
    // no duplicate pending row
    const rows = await db.query<{ n: number }>('SELECT COUNT(*) AS n FROM newsletter_subscribers WHERE email = ?', ['a@b.com']);
    expect(Number(rows[0]!.n)).toBe(1);
  });

  it('confirm token is single-use + stored hashed', async () => {
    await svc.subscribe('a@b.com');
    const token = tokenFromEmail(mailer.sent[0]!.text, 'token');
    expect(await svc.confirm(token)).toBe(true);
    // reusing the confirm token fails
    expect(await svc.confirm(token)).toBe(false);
    const row = await db.query<{ status: string; confirm_token_hash: string | null }>('SELECT status, confirm_token_hash FROM newsletter_subscribers');
    expect(row[0]!.status).toBe('confirmed');
    expect(row[0]!.confirm_token_hash).toBeNull();
  });

  it('unsubscribe via token; unknown token returns false', async () => {
    await svc.subscribe('a@b.com');
    await svc.confirm(tokenFromEmail(mailer.sent[0]!.text, 'token'));
    // find unsubscribe token in the "you're subscribed" email
    const subscribedMail = mailer.sent.find((m) => m.subject.includes("subscribed")) ?? mailer.sent[mailer.sent.length - 1]!;
    const unsubToken = tokenFromEmail(subscribedMail.text, 'token');
    expect(await svc.unsubscribe(unsubToken)).toBe(true);
    expect(await svc.unsubscribe('nonexistent')).toBe(false);
    const row = await db.query<{ status: string }>('SELECT status FROM newsletter_subscribers');
    expect(row[0]!.status).toBe('unsubscribed');
  });

  it('email is lowercased + deduped', async () => {
    await svc.subscribe('A@B.com');
    await svc.subscribe('a@b.com');
    const rows = await db.query<{ n: number }>('SELECT COUNT(*) AS n FROM newsletter_subscribers WHERE email = ?', ['a@b.com']);
    expect(Number(rows[0]!.n)).toBe(1);
  });
});
