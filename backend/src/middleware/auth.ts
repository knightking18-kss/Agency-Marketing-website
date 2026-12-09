import type { Request, Response, NextFunction } from 'express';
import { env } from '../config/env.ts';
import { AppError } from '../lib/httpError.ts';
import { AuthService } from '../services/authService.ts';
import { safeEqual } from '../lib/crypto.ts';
import type { Role } from '../models/index.ts';

function authService(req: Request): AuthService {
  const db = req.app.locals.db;
  return new AuthService(db);
}

/** Require a valid session. Sets req.auth. */
export async function requireAuth(req: Request, _res: Response, next: NextFunction): Promise<void> {
  try {
    const token = req.cookies?.[env.SESSION_COOKIE];
    const auth = await authService(req).authenticate(token);
    if (!auth) throw AppError.unauthenticated();
    req.auth = auth;
    next();
  } catch (err) {
    next(err);
  }
}

/** Require one of the given roles (admin always allowed unless restricted). */
export function requireRole(...roles: Role[]) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    const role = req.auth?.user.role;
    if (!role) return next(AppError.unauthenticated());
    if (role === 'admin' || roles.includes(role)) return next();
    next(AppError.forbidden());
  };
}

/** Convenience: admin-only. */
export const requireAdmin = requireRole('admin');

/**
 * CSRF protection for cookie-authenticated mutations.
 * Double-submit: `X-CSRF-Token` header must equal the `msm_csrf` cookie AND the
 * server-stored session CSRF token. Safe methods are skipped.
 */
export function csrfProtection(req: Request, _res: Response, next: NextFunction): void {
  if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) return next();
  const sessionCookie = req.cookies?.[env.SESSION_COOKIE];
  if (!sessionCookie) return next(); // not cookie-authenticated (public endpoint)

  const headerToken = req.header('x-csrf-token') ?? '';
  const cookieToken = req.cookies?.[env.CSRF_COOKIE] ?? '';
  const sessionToken = req.auth?.session.csrfToken ?? '';

  if (!headerToken || !safeEqual(headerToken, cookieToken) || !safeEqual(headerToken, sessionToken)) {
    return next(AppError.forbidden('CSRF token missing or invalid'));
  }
  next();
}
