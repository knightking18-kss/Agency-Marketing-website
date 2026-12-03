import type { Database } from '../db/types.ts';
import type { Lead, LeadSource } from '../models/index.ts';
import { LeadRepo } from '../repositories/leadRepo.ts';
import { AnalyticsRepo } from '../repositories/analyticsRepo.ts';
import type { Mailer } from '../lib/mailer/index.ts';
import { agencyNotificationEmail, autoReplyEmail } from '../lib/email.ts';
import { env } from '../config/env.ts';
import { logger } from '../lib/logger.ts';

export interface LeadInput {
  source: LeadSource;
  name?: string | null;
  company?: string | null;
  email: string;
  phone?: string | null;
  message?: string | null;
  data?: Record<string, unknown>;
}

const SOURCE_LABELS: Record<LeadSource, string> = {
  brand_enquiry: 'brand enquiry',
  creator_application: 'creator application',
  contact: 'contact message',
};

export class LeadService {
  private readonly leads: LeadRepo;
  private readonly analytics: AnalyticsRepo;
  private readonly mailer: Mailer;
  private readonly db: Database;

  constructor(db: Database, mailer: Mailer) {
    this.db = db;
    this.leads = new LeadRepo(db);
    this.analytics = new AnalyticsRepo(db);
    this.mailer = mailer;
  }

  /**
   * Persist a lead and send notifications. Email delivery failure never fails
   * the submission (the lead is already stored); it is logged for follow-up.
   */
  async createLead(input: LeadInput, meta: { ipHash?: string | null; userAgent?: string | null } = {}): Promise<Lead> {
    const lead = await this.leads.create({
      source: input.source,
      name: input.name ?? null,
      company: input.company ?? null,
      email: input.email,
      phone: input.phone ?? null,
      message: input.message ?? null,
      data: input.data ?? {},
      ipHash: meta.ipHash ?? null,
      userAgent: meta.userAgent ?? null,
    });

    // privacy-friendly analytics (no PII)
    try {
      await this.analytics.insert({ name: 'form_submission', props: { source: input.source, leadId: lead.id } });
    } catch (err) {
      logger.warn('analytics insert failed', { err: msg(err) });
    }

    await this.notify(lead).catch((err) =>
      logger.error('lead notification email failed', { err: msg(err), leadId: lead.id }),
    );
    return lead;
  }

  private async notify(lead: Lead): Promise<void> {
    const sourceLabel = SOURCE_LABELS[lead.source];
    const fields = leadToFields(lead);
    const agency = agencyNotificationEmail({
      sourceLabel,
      name: lead.name,
      email: lead.email,
      fields,
      submittedAt: lead.createdAt,
      leadUrl: `${env.FRONTEND_URL.replace(/\/$/, '')}/admin/leads/${lead.id}`,
    });
    const reply = autoReplyEmail({ name: lead.name, sourceLabel });

    const tasks: Promise<void>[] = [
      this.mailer.send({
        to: env.AGENCY_NOTIFICATION_EMAIL,
        subject: agency.subject,
        text: agency.text,
        html: agency.html,
        replyTo: lead.email,
      }),
    ];
    // auto-reply to the visitor (don't auto-reply to obvious no-reply/role addresses blindly; still send)
    tasks.push(this.mailer.send({ to: lead.email, subject: reply.subject, text: reply.text, html: reply.html }));
    await Promise.all(tasks);
  }
}

function leadToFields(lead: Lead): { label: string; value: string }[] {
  const fields: { label: string; value: string }[] = [];
  if (lead.name) fields.push({ label: 'Name', value: lead.name });
  if (lead.company) fields.push({ label: 'Company', value: lead.company });
  fields.push({ label: 'Email', value: lead.email });
  if (lead.phone) fields.push({ label: 'Phone', value: lead.phone });
  if (lead.message) fields.push({ label: 'Message', value: lead.message });
  for (const [k, v] of Object.entries(lead.data)) {
    if (v === null || v === undefined || v === '') continue;
    fields.push({ label: prettify(k), value: typeof v === 'string' ? v : JSON.stringify(v) });
  }
  return fields;
}

function prettify(k: string): string {
  return k
    .replace(/[_-]+/g, ' ')
    .replace(/([a-z])([A-Z])/g, '$1 $2')
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

function msg(e: unknown): string {
  return e instanceof Error ? e.message : String(e);
}

export { leadToFields };
