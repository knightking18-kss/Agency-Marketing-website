import rateLimit, { ipKeyGenerator } from 'express-rate-limit';
import type { Request } from 'express';
import { env } from '../config/env.ts';

function keyGenerator(req: Request): string {
  // req.ip respects `trust proxy`. ipKeyGenerator normalizes IPv4/IPv6 subnets.
  return ipKeyGenerator(req.ip ?? 'unknown');
}

const handler = (_req: Request, res: import('express').Response) => {
  res
    .status(429)
    .json({
      success: false,
      error: 'Too many requests, please try again later',
      code: 'RATE_LIMITED',
      retryAfterMs: env.RATE_LIMIT_WINDOW_MS,
    });
};

/** Public endpoints (forms, newsletter, analytics). */
export const publicLimiter = rateLimit({
  windowMs: env.RATE_LIMIT_WINDOW_MS,
  limit: env.RATE_LIMIT_PUBLIC,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  keyGenerator,
  handler,
});

/** Admin API. */
export const adminLimiter = rateLimit({
  windowMs: env.RATE_LIMIT_WINDOW_MS,
  limit: env.RATE_LIMIT_ADMIN,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  keyGenerator,
  handler,
});

/** Login attempts. */
export const loginLimiter = rateLimit({
  windowMs: env.RATE_LIMIT_WINDOW_MS,
  limit: env.RATE_LIMIT_LOGIN,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  keyGenerator,
  skipSuccessfulRequests: true, // only failed attempts count
  handler,
});
