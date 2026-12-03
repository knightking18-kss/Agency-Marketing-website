import { randomUUID } from 'node:crypto';
import type { Request, Response, NextFunction } from 'express';
import { logger } from '../lib/logger.ts';

/** Attach request id + child logger; log completion. */
export function requestContext(req: Request, res: Response, next: NextFunction): void {
  const requestId = (req.header('x-request-id') || randomUUID()).slice(0, 128);
  req.requestId = requestId;
  req.logger = logger.child({ requestId });
  res.setHeader('x-request-id', requestId);

  const start = process.hrtime.bigint();
  res.on('finish', () => {
    const ms = Number(process.hrtime.bigint() - start) / 1e6;
    const level = res.statusCode >= 500 ? 'error' : res.statusCode >= 400 ? 'warn' : 'info';
    req.logger[level]('request', {
      method: req.method,
      path: req.originalUrl.split('?')[0],
      status: res.statusCode,
      ms: Math.round(ms * 100) / 100,
      // note: body/headers intentionally not logged (PII + secrets)
    });
  });
  next();
}
