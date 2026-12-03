import { describe, it, expect, beforeEach } from 'vitest';
import { LeadService } from '../src/services/leadService.ts';
import { makeDb, CaptureMailer } from './helpers.ts';
import type { Database } from '../src/db/types.ts';

let db: Database;
let mailer: CaptureMailer;
let svc: LeadService;

beforeEach(async () => {
  db = await makeDb();
  mailer = new CaptureMailer();
  svc = new LeadService(db, mailer);
});

describe('LeadService', () => {
  it('persists a lead', async () => {
    const lead = await svc.createLead({ source: 'contact', name: 'A', email: 'A@B.com', message: 'hi' });
    expect(lead.email).toBe('a@b.com'); // lowercased
    expect(lead.status).toBe('new');
    const rows = await db.query<{ n: number }>('SELECT COUNT(*) AS n FROM leads');
    expect(Number(rows[0]!.n)).toBe(1);
  });

  it('sends agency notification + visitor auto-reply', async () => {
    await svc.createLead({
      source: 'brand_enquiry',
      name: 'Acme',
      company: 'Acme',
      email: 'a@b.com',
      message: 'brief',
      data: { budget: '1L' },
    });
    expect(mailer.sent).toHaveLength(2);
    const to = mailer.sent.map((m) => (Array.isArray(m.to) ? m.to[0] : m.to));
    expect(to).toContain('a@b.com'); // auto-reply
    expect(mailer.sent.some((m) => m.replyTo === 'a@b.com')).toBe(true); // agency notify reply-to lead
  });

  it('does NOT fail the lead if email delivery throws', async () => {
    const throwing = new CaptureMailer();
    throwing.send = async () => {
      throw new Error('smtp down');
    };
    const s = new LeadService(db, throwing);
    const lead = await s.createLead({ source: 'contact', name: 'A', email: 'a@b.com', message: 'x' });
    expect(lead.id).toBeTruthy();
    const rows = await db.query<{ n: number }>('SELECT COUNT(*) AS n FROM leads');
    expect(Number(rows[0]!.n)).toBe(1);
  });

  it('records a privacy-friendly analytics event (no PII)', async () => {
    await svc.createLead({ source: 'contact', name: 'Secret', email: 'a@b.com', message: 'x' });
    const rows = await db.query<{ name: string; props: string }>('SELECT name, props FROM analytics_events');
    expect(rows[0]!.name).toBe('form_submission');
    expect(rows[0]!.props).not.toContain('a@b.com');
    expect(rows[0]!.props).not.toContain('Secret');
  });
});
