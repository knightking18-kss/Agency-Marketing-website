import type { Request, Response, NextFunction } from 'express';
import type { ZodType } from 'zod';
import { AppError } from '../lib/httpError.ts';

type Source = 'body' | 'query' | 'params';

/**
 * Validate `req[source]` against a zod schema and replace it with the parsed
 * (and sanitized) value. Throws 422 with field-level details on failure.
 */
export function validate(schema: ZodType, source: Source = 'body') {
  return (req: Request, _res: Response, next: NextFunction): void => {
    const result = schema.safeParse(req[source]);
    if (!result.success) {
      throw AppError.validation(
        'Validation failed',
        result.error.issues.map((i) => ({ path: i.path.join('.'), message: i.message })),
      );
    }
    // assign parsed value
    if (source === 'body') req.body = result.data;
    else if (source === 'query')
      Object.assign(req.query as Record<string, unknown>, result.data); // req.query is getter-only in Express 5
    else req.params = result.data as Record<string, string>;
    next();
  };
}

export function param(req: Request, name: string): string {
  const v = req.params[name];
  return Array.isArray(v) ? (v[0] ?? '') : (v ?? '');
}
