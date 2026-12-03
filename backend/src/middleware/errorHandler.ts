import type { Request, Response, NextFunction } from 'express';
import { ZodError } from 'zod';
import { AppError, type ErrorCode } from '../lib/httpError.ts';
import { logger } from '../lib/logger.ts';
import { env } from '../config/env.ts';

export interface ErrorBody {
  success: false;
  error: string; // safe, human-readable (kept a string for frontend compatibility)
  code: ErrorCode;
  details?: unknown;
  requestId?: string;
}

/** Centralized error handler. Never leaks stack traces or internals in production. */
export function errorHandler(err: unknown, req: Request, res: Response, _next: NextFunction): void {
  const requestId = req.requestId;
  let status = 500;
  let code: ErrorCode = 'INTERNAL';
  let message = 'Internal server error';
  let details: unknown;
  let expose = false;

  if (err instanceof AppError) {
    status = err.status;
    code = err.code;
    message = err.message;
    details = err.details;
    expose = err.expose;
  } else if (err instanceof ZodError) {
    status = 422;
    code = 'VALIDATION_ERROR';
    message = 'Validation failed';
    details = err.issues.map((i) => ({ path: i.path.join('.'), message: i.message }));
    expose = true;
  } else if (isHttpError(err)) {
    status = err.status ?? 400;
    code = 'BAD_REQUEST';
    message = err.message || 'Bad request';
    expose = status < 500;
  } else if (err instanceof SyntaxError && 'body' in err) {
    status = 400;
    code = 'BAD_REQUEST';
    message = 'Malformed JSON body';
    expose = true;
  } else if (isMulterError(err)) {
    status = err.code === 'LIMIT_FILE_SIZE' ? 413 : 400;
    code = err.code === 'LIMIT_FILE_SIZE' ? 'PAYLOAD_TOO_LARGE' : 'BAD_REQUEST';
    message = err.code === 'LIMIT_FILE_SIZE' ? 'File too large' : `Upload error: ${err.message}`;
    expose = true;
  }

  // safe client-facing message only when exposed; otherwise generic. In non-prod we keep detail for debugging.
  const outMessage = expose ? message : env.isProduction ? 'Internal server error' : message;

  const body: ErrorBody = { success: false, error: outMessage, code, requestId };
  if (expose && details !== undefined) body.details = details;

  const log = req.logger ?? logger;
  log.error('request error', {
    err: err instanceof Error ? { name: err.name, message: err.message } : { message: String(err) },
    status,
    code,
    path: req.originalUrl.split('?')[0],
    method: req.method,
    // stack only in non-production logs
    stack: !env.isProduction && err instanceof Error ? err.stack : undefined,
  });

  if (res.headersSent) return;
  res.status(status).json(body);
}

function isHttpError(e: unknown): e is { status?: number; message: string } {
  return typeof e === 'object' && e !== null && ('status' in e || 'statusCode' in e) && 'message' in e;
}
function isMulterError(e: unknown): e is { name: string; code: string; message: string } {
  return typeof e === 'object' && e !== null && (e as { name?: string }).name === 'MulterError';
}

/** 404 for unknown API routes. */
export function notFoundHandler(req: Request, res: Response): void {
  res.status(404).json({ success: false, error: 'Resource not found', code: 'NOT_FOUND', requestId: req.requestId });
}
