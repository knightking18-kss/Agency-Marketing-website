import type { Request, Response } from 'express';
import { NewsletterService } from '../services/newsletterService.ts';
import { honeypotTriggered } from '../middleware/spam.ts';
import { NewsletterRepo } from '../repositories/newsletterRepo.ts';

function service(req: Request) {
  return new NewsletterService(req.app.locals.db, req.app.locals.mailer);
}

export async function subscribe(req: Request, res: Response): Promise<void> {
  // honeypot silently accepted
  if (honeypotTriggered(req)) {
    res.status(200).json({ success: true });
    return;
  }
  const { email, source } = req.body as { email: string; source?: string };
  await service(req).subscribe(email, source);
  // Always generic to prevent email enumeration.
  res.status(200).json({ success: true, message: 'If the address is valid, a confirmation email has been sent.' });
}

export async function confirm(req: Request, res: Response): Promise<void> {
  const token = String((req.query as { token?: string }).token ?? '');
  await service(req).confirm(token);
  // Redirect to a friendly page if a frontend URL is configured; always 200.
  const frontend = process.env.FRONTEND_URL;
  if (frontend && (req.header('accept') ?? '').includes('text/html')) {
    res.redirect(303, `${frontend.replace(/\/$/, '')}/newsletter/confirmed`);
    return;
  }
  res.status(200).json({ success: true });
}

export async function unsubscribe(req: Request, res: Response): Promise<void> {
  const token = String((req.query as { token?: string }).token ?? (req.body as { token?: string })?.token ?? '');
  await service(req).unsubscribe(token);
  res.status(200).json({ success: true });
}

export async function listSubscribers(req: Request, res: Response): Promise<void> {
  const status = (req.query as { status?: string }).status as never;
  const repo = new NewsletterRepo(req.app.locals.db);
  const subs = await repo.list(status);
  res.json({ success: true, data: subs });
}
