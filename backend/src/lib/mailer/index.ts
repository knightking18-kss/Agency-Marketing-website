import { env } from '../../config/env.ts';
import { logger } from '../logger.ts';

export interface EmailMessage {
  to: string | string[];
  subject: string;
  text: string;
  html?: string;
  from?: string;
  replyTo?: string;
  headers?: Record<string, string>;
}

export interface Mailer {
  readonly name: string;
  send(msg: EmailMessage): Promise<void>;
}

/** Dev/test transport: logs instead of sending. */
export class LogMailer implements Mailer {
  readonly name = 'log';
  async send(msg: EmailMessage): Promise<void> {
    logger.info('email (not sent; log transport)', {
      to: msg.to,
      subject: msg.subject,
      from: msg.from ?? env.MAIL_FROM,
      replyTo: msg.replyTo,
      // body intentionally truncated in logs
      preview: msg.text.slice(0, 280),
    });
  }
}

/** Resend (https://resend.com) REST API. No SDK dependency. */
export class ResendMailer implements Mailer {
  readonly name = 'resend';
  private readonly apiKey: string;
  private readonly apiUrl: string;
  constructor(apiKey: string, apiUrl: string) {
    this.apiKey = apiKey;
    this.apiUrl = apiUrl;
  }

  async send(msg: EmailMessage): Promise<void> {
    const res = await fetch(`${this.apiUrl.replace(/\/$/, '')}/emails`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: `Bearer ${this.apiKey}` },
      body: JSON.stringify({
        from: msg.from ?? env.MAIL_FROM,
        to: Array.isArray(msg.to) ? msg.to : [msg.to],
        subject: msg.subject,
        text: msg.text,
        html: msg.html,
        reply_to: msg.replyTo,
        headers: msg.headers,
      }),
    });
    if (!res.ok) {
      const body = await res.text().catch(() => '');
      throw new Error(`Resend send failed (${res.status}): ${body.slice(0, 300)}`);
    }
  }
}

/** SMTP transport. Requires optional `nodemailer` package. */
export class SmtpMailer implements Mailer {
  readonly name = 'smtp';
  private readonly cfg: { host: string; port: number; user: string; pass: string; secure: boolean };
  constructor(cfg: { host: string; port: number; user: string; pass: string; secure: boolean }) {
    this.cfg = cfg;
  }

  async send(msg: EmailMessage): Promise<void> {
    type Nodemailer = { createTransport: (cfg: unknown) => { sendMail: (msg: unknown) => Promise<unknown> } };
    let nodemailer: Nodemailer;
    try {
      nodemailer = (await import(/* @vite-ignore */ 'nodemailer' as string)) as unknown as Nodemailer;
    } catch {
      throw new Error("SMTP transport requires the optional 'nodemailer' package. Run `npm i nodemailer`.");
    }
    const transport = nodemailer.createTransport({
      host: this.cfg.host,
      port: this.cfg.port,
      secure: this.cfg.secure,
      auth: this.cfg.user ? { user: this.cfg.user, pass: this.cfg.pass } : undefined,
    });
    await transport.sendMail({
      from: msg.from ?? env.MAIL_FROM,
      to: msg.to,
      subject: msg.subject,
      text: msg.text,
      html: msg.html,
      replyTo: msg.replyTo,
      headers: msg.headers,
    });
  }
}

export function createMailer(): Mailer {
  switch (env.MAIL_TRANSPORT) {
    case 'resend':
      if (!env.RESEND_API_KEY) throw new Error('MAIL_TRANSPORT=resend requires RESEND_API_KEY.');
      return new ResendMailer(env.RESEND_API_KEY, env.RESEND_API_URL);
    case 'smtp':
      if (!env.SMTP_HOST) throw new Error('MAIL_TRANSPORT=smtp requires SMTP_HOST.');
      return new SmtpMailer({
        host: env.SMTP_HOST,
        port: env.SMTP_PORT,
        user: env.SMTP_USER,
        pass: env.SMTP_PASS,
        secure: env.SMTP_SECURE,
      });
    case 'log':
    default:
      return new LogMailer();
  }
}
