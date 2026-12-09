import type { Request, Response, NextFunction } from 'express';
import { env } from '../config/env.ts';
import { logger } from '../lib/logger.ts';
import { AppError } from '../lib/httpError.ts';

/**
 * Honeypot: a hidden field humans never fill. If present and non-empty, we
 * silently accept the request (so bots think it worked) but do not persist it.
 * The route handler checks `req.honeypotTriggered`.
 */
export function honeypot(req: Request, _res: Response, next: NextFunction): void {
  const field = env.HONEYPOT_FIELD;
  const body = (req.body ?? {}) as Record<string, unknown>;
  const value = body[field];
  if (value !== undefined && value !== null && String(value).trim() !== '') {
    (req as Request & { honeypotTriggered?: boolean }).honeypotTriggered = true;
  }
  // strip honeypot field so it never reaches validation/storage
  if (field in body) delete body[field];
  next();
}

export function honeypotTriggered(req: Request): boolean {
  return !!(req as Request & { honeypotTriggered?: boolean }).honeypotTriggered;
}

/** Optional Cloudflare Turnstile verification. No-op unless TURNSTILE_SECRET_KEY is set. */
export async function captchaProtection(req: Request, _res: Response, next: NextFunction): Promise<void> {
  if (!env.TURNSTILE_SECRET_KEY) return next();
  try {
    const token = ((req.body ?? {}) as Record<string, unknown>).captchaToken;
    if (!token || typeof token !== 'string') throw AppError.forbidden('CAPTCHA required');
    const params = new URLSearchParams();
    params.set('secret', env.TURNSTILE_SECRET_KEY);
    params.set('response', token);
    if (req.ip) params.set('remoteip', req.ip);
    const res = await fetch(env.TURNSTILE_VERIFY_URL, { method: 'POST', body: params });
    const data = (await res.json().catch(() => ({}))) as { success?: boolean };
    if (!data.success) throw AppError.forbidden('CAPTCHA verification failed');
    next();
  } catch (err) {
    if (err instanceof AppError) return next(err);
    logger.warn('captcha verify error', { err: err instanceof Error ? err.message : String(err) });
    next(AppError.forbidden('CAPTCHA verification failed'));
  }
}
