/**
 * Minimal structured JSON logger. One line per event, level filtering,
 * sensitive-field redaction. No external dependency.
 */
import { env } from '../config/env.ts';

type Level = 'debug' | 'info' | 'warn' | 'error';
const ORDER: Record<Level, number> = { debug: 10, info: 20, warn: 30, error: 40 };

const REDACT_KEYS = new Set([
  'password',
  'passwordhash',
  'password_hash',
  'token',
  'csrf',
  'csrftoken',
  'authorization',
  'cookie',
  'set-cookie',
  'secret',
  'apikey',
  'api_key',
  'session',
  'sessionid',
  'accesstoken',
  'refreshtoken',
  'confirmtoken',
  'unsubscribetoken',
]);

function redact(value: unknown, depth = 0): unknown {
  if (depth > 6) return '[truncated]';
  if (Array.isArray(value)) return value.map((v) => redact(v, depth + 1));
  if (value && typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      out[k] = REDACT_KEYS.has(k.toLowerCase()) ? '[redacted]' : redact(v, depth + 1);
    }
    return out;
  }
  return value;
}

export interface Logger {
  debug(msg: string, meta?: Record<string, unknown>): void;
  info(msg: string, meta?: Record<string, unknown>): void;
  warn(msg: string, meta?: Record<string, unknown>): void;
  error(msg: string, meta?: Record<string, unknown>): void;
  child(bindings: Record<string, unknown>): Logger;
}

function make(base: Record<string, unknown>, minLevel: Level): Logger {
  const emit = (level: Level, msg: string, meta?: Record<string, unknown>) => {
    if (ORDER[level] < ORDER[minLevel]) return;
    const line = {
      level,
      time: new Date().toISOString(),
      msg,
      ...((redact(base) as Record<string, unknown>) ?? {}),
      ...((meta ? (redact(meta) as Record<string, unknown>) : {}) ?? {}),
    };
    const stream = level === 'error' || level === 'warn' ? process.stderr : process.stdout;
    stream.write(JSON.stringify(line) + '\n');
  };
  return {
    debug: (m, meta) => emit('debug', m, meta),
    info: (m, meta) => emit('info', m, meta),
    warn: (m, meta) => emit('warn', m, meta),
    error: (m, meta) => emit('error', m, meta),
    child: (bindings) => make({ ...base, ...bindings }, minLevel),
  };
}

export const logger: Logger = make({ service: 'msm-backend' }, env.LOG_LEVEL);
