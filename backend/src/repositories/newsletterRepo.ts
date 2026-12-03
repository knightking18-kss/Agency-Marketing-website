import type { Database } from '../db/types.ts';
import type { NewsletterSubscriber, NewsletterStatus } from '../models/index.ts';
import { nowIso } from '../lib/time.ts';
import { uuid } from '../lib/crypto.ts';

interface Row {
  id: string;
  email: string;
  status: NewsletterStatus;
  confirm_token_hash: string | null;
  unsubscribe_token_hash: string | null;
  source: string | null;
  created_at: string;
  confirmed_at: string | null;
  unsubscribed_at: string | null;
}

function map(r: Row): NewsletterSubscriber {
  return {
    id: r.id,
    email: r.email,
    status: r.status,
    source: r.source,
    createdAt: r.created_at,
    confirmedAt: r.confirmed_at,
    unsubscribedAt: r.unsubscribed_at,
  };
}

export class NewsletterRepo {
  private readonly db: Database;
  constructor(db: Database) {
    this.db = db;
  }

  async findByEmail(email: string): Promise<NewsletterSubscriber | undefined> {
    const r = await this.db.get<Row>('SELECT * FROM newsletter_subscribers WHERE email = ?', [email.toLowerCase()]);
    return r ? map(r) : undefined;
  }

  async findByConfirmTokenHash(hash: string): Promise<NewsletterSubscriber | undefined> {
    const r = await this.db.get<Row>('SELECT * FROM newsletter_subscribers WHERE confirm_token_hash = ?', [hash]);
    return r ? map(r) : undefined;
  }

  async findByUnsubscribeTokenHash(hash: string): Promise<NewsletterSubscriber | undefined> {
    const r = await this.db.get<Row>('SELECT * FROM newsletter_subscribers WHERE unsubscribe_token_hash = ?', [hash]);
    return r ? map(r) : undefined;
  }

  /** Insert or refresh a pending subscriber (re-sends confirmation). Returns subscriber. */
  async upsertPending(input: {
    email: string;
    confirmTokenHash: string;
    unsubscribeTokenHash: string;
    source?: string | null;
  }): Promise<NewsletterSubscriber> {
    const email = input.email.toLowerCase();
    const existing = await this.findByEmail(email);
    if (existing) {
      await this.db.run(
        "UPDATE newsletter_subscribers SET status = 'pending', confirm_token_hash = ?, unsubscribe_token_hash = ?, unsubscribed_at = NULL, confirmed_at = NULL WHERE email = ?",
        [input.confirmTokenHash, input.unsubscribeTokenHash, email],
      );
    } else {
      await this.db.run(
        "INSERT INTO newsletter_subscribers (id, email, status, confirm_token_hash, unsubscribe_token_hash, source, created_at) VALUES (?, ?, 'pending', ?, ?, ?, ?)",
        [uuid(), email, input.confirmTokenHash, input.unsubscribeTokenHash, input.source ?? null, nowIso()],
      );
    }
    return (await this.findByEmail(email))!;
  }

  async confirm(id: string, unsubscribeTokenHash: string): Promise<void> {
    await this.db.run(
      "UPDATE newsletter_subscribers SET status = 'confirmed', confirmed_at = ?, confirm_token_hash = NULL, unsubscribe_token_hash = ?, unsubscribed_at = NULL WHERE id = ?",
      [nowIso(), unsubscribeTokenHash, id],
    );
  }

  async unsubscribe(id: string): Promise<void> {
    await this.db.run(
      "UPDATE newsletter_subscribers SET status = 'unsubscribed', unsubscribed_at = ?, confirm_token_hash = NULL WHERE id = ?",
      [nowIso(), id],
    );
  }

  async list(status?: NewsletterStatus, limit = 10_000): Promise<NewsletterSubscriber[]> {
    const where = status ? 'WHERE status = ?' : '';
    const params = status ? [status, limit] : [limit];
    const rows = await this.db.query<Row>(
      `SELECT * FROM newsletter_subscribers ${where} ORDER BY created_at DESC LIMIT ?`,
      params,
    );
    return rows.map(map);
  }
}
