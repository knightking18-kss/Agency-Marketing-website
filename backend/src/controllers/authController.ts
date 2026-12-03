import type { Request, Response } from 'express';
import { env } from '../config/env.ts';
import { AuthService } from '../services/authService.ts';
import { AppError } from '../lib/httpError.ts';

function service(req: Request): AuthService {
  return new AuthService(req.app.locals.db);
}

const COOKIE_BASE = { path: '/', sameSite: 'lax' as const };

function setSessionCookies(res: Response, sessionToken: string, csrfToken: string, maxAgeMs: number): void {
  const secure = env.cookieSecure;
  res.cookie(env.SESSION_COOKIE, sessionToken, { ...COOKIE_BASE, httpOnly: true, secure, maxAge: maxAgeMs });
  // CSRF cookie is intentionally readable by JS (double-submit). Not httpOnly.
  res.cookie(env.CSRF_COOKIE, csrfToken, { ...COOKIE_BASE, httpOnly: false, secure, maxAge: maxAgeMs });
}

function clearSessionCookies(res: Response): void {
  res.clearCookie(env.SESSION_COOKIE, { ...COOKIE_BASE, httpOnly: true, secure: env.cookieSecure });
  res.clearCookie(env.CSRF_COOKIE, { ...COOKIE_BASE, httpOnly: false, secure: env.cookieSecure });
}

export async function login(req: Request, res: Response): Promise<void> {
  const { email, password } = req.body as { email: string; password: string };
  const result = await service(req).login(email, password, {
    userAgent: req.header('user-agent') ?? null,
    ip: req.ip ?? null,
  });
  const maxAgeMs = env.SESSION_TTL_DAYS * 86_400_000;
  setSessionCookies(res, result.sessionToken, result.csrfToken, maxAgeMs);
  res.status(200).json({ success: true, data: { user: result.user, csrfToken: result.csrfToken } });
}

export async function logout(req: Request, res: Response): Promise<void> {
  const token = req.cookies?.[env.SESSION_COOKIE];
  await service(req).logout(token);
  clearSessionCookies(res);
  res.status(200).json({ success: true, data: null });
}

export function me(req: Request, res: Response): void {
  if (!req.auth) throw AppError.unauthenticated();
  res.status(200).json({ success: true, data: { user: req.auth.user, csrfToken: req.auth.session.csrfToken } });
}

export async function changePassword(req: Request, res: Response): Promise<void> {
  if (!req.auth) throw AppError.unauthenticated();
  const { currentPassword, newPassword } = req.body as { currentPassword: string; newPassword: string };
  await service(req).changePassword(req.auth.user.id, currentPassword, newPassword);
  // current session was invalidated; re-issue a fresh session for convenience
  const reauth = await service(req).login(req.auth.user.email, newPassword, {
    userAgent: req.header('user-agent') ?? null,
    ip: req.ip ?? null,
  });
  setSessionCookies(res, reauth.sessionToken, reauth.csrfToken, env.SESSION_TTL_DAYS * 86_400_000);
  res.status(200).json({ success: true, data: { csrfToken: reauth.csrfToken } });
}
