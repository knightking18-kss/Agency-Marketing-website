import type { Database } from '../db/types.ts';
import { NewsletterRepo } from '../repositories/newsletterRepo.ts';
import type { Mailer } from '../lib/mailer/index.ts';
import { randomToken, sha256 } from '../lib/crypto.ts';
import { env } from '../config/env.ts';
import { logger } from '../lib/logger.ts';
import { escapeHtml } from '../lib/email.ts';

const GENERIC_OK = { ok: true as const };

export class NewsletterService {
  private readonly repo: NewsletterRepo;
  private readonly mailer: Mailer;

  constructor(db: Database, mailer: Mailer) {
    this.repo = new NewsletterRepo(db);
    this.mailer = mailer;
  }

  /**
   * Begin double opt-in. Always resolves with a generic result (no email
   * enumeration). Sends a confirmation email; never reveals whether the email
   * was already on the list.
   */
  async subscribe(emailRaw: string, source?: string): Promise<typeof GENERIC_OK> {
    const email = emailRaw.trim().toLowerCase();
    const existing = await this.repo.findByEmail(email);

    // Already confirmed: do nothing (still generic response).
    if (existing?.status === 'confirmed') return GENERIC_OK;

    const confirmToken = randomToken(32);
    const unsubscribeToken = randomToken(32);
    await this.repo.upsertPending({
      email,
      confirmTokenHash: sha256(confirmToken),
      unsubscribeTokenHash: sha256(unsubscribeToken),
      source: source ?? null,
    });

    const confirmUrl = `${env.APP_URL.replace(/\/$/, '')}/api/newsletter/confirm?token=${encodeURIComponent(confirmToken)}`;
    const unsubscribeUrl = `${env.APP_URL.replace(/\/$/, '')}/api/newsletter/unsubscribe?token=${encodeURIComponent(unsubscribeToken)}`;

    const subject = 'Confirm your subscription';
    const text = [
      'Please confirm your subscription to our newsletter.',
      '',
      `Confirm: ${confirmUrl}`,
      '',
      `If you didn't request this, you can ignore this email or unsubscribe: ${unsubscribeUrl}`,
    ].join('\n');
    const html = `<div style="font-family:system-ui,sans-serif;line-height:1.6">
      <p>Please confirm your subscription to our newsletter.</p>
      <p><a href="${escapeHtml(confirmUrl)}" style="display:inline-block;padding:10px 18px;background:#0a0a0a;color:#d9ff45;text-decoration:none;border-radius:6px">Confirm subscription</a></p>
      <p style="color:#999;font-size:12px">If you didn't request this, you can ignore this email.</p>
    </div>`;

    try {
      await this.mailer.send({ to: email, subject, text, html });
    } catch (err) {
      // Do not leak; log for operator follow-up.
      logger.error('newsletter confirmation email failed', { err: err instanceof Error ? err.message : String(err) });
    }
    return GENERIC_OK;
  }

  /** Confirm double opt-in. Returns true if a pending subscriber was confirmed. */
  async confirm(token: string): Promise<boolean> {
    if (!token) return false;
    const sub = await this.repo.findByConfirmTokenHash(sha256(token));
    if (!sub) return false;
    // rotate to a fresh unsubscribe token for privacy
    const unsubscribeToken = randomToken(32);
    await this.repo.confirm(sub.id, sha256(unsubscribeToken));
    // Stash raw unsubscribe token... we need to deliver it. Send a "you're subscribed" email with unsubscribe link.
    const unsubscribeUrl = `${env.APP_URL.replace(/\/$/, '')}/api/newsletter/unsubscribe?token=${encodeURIComponent(unsubscribeToken)}`;
    try {
      await this.mailer.send({
        to: sub.email,
        subject: "You're subscribed",
        text: `Your subscription is confirmed.\n\nUnsubscribe anytime: ${unsubscribeUrl}`,
        html: `<div style="font-family:system-ui,sans-serif;line-height:1.6"><p>Your subscription is confirmed.</p><p style="color:#999;font-size:12px"><a href="${escapeHtml(unsubscribeUrl)}">Unsubscribe</a></p></div>`,
        headers: { 'List-Unsubscribe': `<${unsubscribeUrl}>`, 'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click' },
      });
    } catch (err) {
      logger.error('newsletter confirmation-sent email failed', {
        err: err instanceof Error ? err.message : String(err),
      });
    }
    return true;
  }

  /** Unsubscribe by raw token. Idempotent + generic. */
  async unsubscribe(token: string): Promise<boolean> {
    if (!token) return false;
    const sub = await this.repo.findByUnsubscribeTokenHash(sha256(token));
    if (!sub) return false;
    await this.repo.unsubscribe(sub.id);
    return true;
  }
}
