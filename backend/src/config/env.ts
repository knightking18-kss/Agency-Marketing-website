import { z } from 'zod';
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';

/**
 * Environment configuration. Validated once at startup; the process fails fast
 * if required values are missing or malformed. No secrets are ever committed;
 * see `.env.example`.
 */

// Load .env / .env.local without a dotenv dependency (Node 24+ has process.loadEnvFile).
for (const file of ['.env', '.env.local']) {
  const p = resolve(process.cwd(), file);
  if (existsSync(p)) {
    try {
      process.loadEnvFile(p);
    } catch {
      /* ignore malformed env file; validation below will surface real problems */
    }
  }
}

const bool = (def: boolean) =>
  z.preprocess((v) => {
    if (v === undefined || v === '') return def;
    if (typeof v === 'boolean') return v;
    const s = String(v).trim().toLowerCase();
    return s === '1' || s === 'true' || s === 'yes' || s === 'on';
  }, z.boolean());

const int = (def: number) => z.preprocess((v) => (v === undefined || v === '' ? def : Number(v)), z.number().int());

const EnvSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: int(4000),
  HOST: z.string().default('0.0.0.0'),
  APP_URL: z.string().url().default('http://localhost:4000'),
  FRONTEND_URL: z.string().url().default('http://localhost:4173'),

  CORS_ORIGINS: z.string().default('http://localhost:4173,http://localhost:3000'),
  TRUST_PROXY: z
    .preprocess((v) => (v === undefined || v === '' ? 0 : Number(v) || v), z.union([z.number(), z.string()]))
    .default(0),

  DB_DRIVER: z.enum(['sqlite', 'postgres']).default('sqlite'),
  SQLITE_PATH: z.string().default('./data/app.sqlite'),
  DATABASE_URL: z.string().default(''),
  PGSSL: z.enum(['disable', 'require', 'no-verify']).default('disable'),

  AUTH_SECRET: z.string().default('dev-insecure-secret-change-me'),
  SESSION_TTL_DAYS: int(7),
  SESSION_COOKIE: z.string().default('msm_session'),
  CSRF_COOKIE: z.string().default('msm_csrf'),
  COOKIE_SECURE: z.preprocess((v) => (v === undefined || v === '' ? undefined : v), bool(false).optional()),

  ADMIN_EMAIL: z.string().email().default('admin@example.com'),
  ADMIN_PASSWORD: z.string().default('ChangeMe!Admin123'),
  ADMIN_NAME: z.string().default('Site Admin'),

  MAIL_TRANSPORT: z.enum(['log', 'resend', 'smtp']).default('log'),
  MAIL_FROM: z.string().default('MSM Entertainment <no-reply@example.com>'),
  AGENCY_NOTIFICATION_EMAIL: z.string().default('business@msm-e.com'),
  RESEND_API_KEY: z.string().default(''),
  RESEND_API_URL: z.string().url().default('https://api.resend.com'),
  SMTP_HOST: z.string().default(''),
  SMTP_PORT: int(587),
  SMTP_USER: z.string().default(''),
  SMTP_PASS: z.string().default(''),
  SMTP_SECURE: bool(false),

  HONEYPOT_FIELD: z.string().default('website'),
  TURNSTILE_SECRET_KEY: z.string().default(''),
  TURNSTILE_VERIFY_URL: z.string().url().default('https://challenges.cloudflare.com/turnstile/v0/siteverify'),
  RATE_LIMIT_WINDOW_MS: int(900_000),
  RATE_LIMIT_PUBLIC: int(20),
  RATE_LIMIT_ADMIN: int(300),
  RATE_LIMIT_LOGIN: int(10),

  STORAGE_DRIVER: z.enum(['local', 's3']).default('local'),
  UPLOAD_DIR: z.string().default('./uploads'),
  UPLOAD_MAX_BYTES: int(5 * 1024 * 1024),
  UPLOADS_PUBLIC_URL: z.string().default(''),

  ANALYTICS_SAMPLE_RATE: z
    .preprocess((v) => (v === undefined || v === '' ? 1 : Number(v)), z.number().min(0).max(1))
    .default(1),

  LOG_LEVEL: z.enum(['debug', 'info', 'warn', 'error']).default('info'),
});

export type Env = z.infer<typeof EnvSchema> & {
  isProduction: boolean;
  isTest: boolean;
  cookieSecure: boolean;
  corsOrigins: string[];
  uploadsPublicUrl: string;
};

function parseEnv(): Env {
  const parsed = EnvSchema.safeParse(process.env);
  if (!parsed.success) {
    const issues = parsed.error.issues.map((i) => `  - ${i.path.join('.') || '(root)'}: ${i.message}`).join('\n');
    throw new Error(`Invalid environment configuration:\n${issues}`);
  }
  const e = parsed.data;
  const isProduction = e.NODE_ENV === 'production';

  // Hard requirement: a real secret in production.
  if (isProduction && (e.AUTH_SECRET === 'dev-insecure-secret-change-me' || e.AUTH_SECRET.length < 16)) {
    throw new Error('AUTH_SECRET must be set to a strong random value (>=16 chars) in production.');
  }
  if (e.DB_DRIVER === 'postgres' && !e.DATABASE_URL) {
    throw new Error('DATABASE_URL is required when DB_DRIVER=postgres.');
  }

  const corsOrigins = e.CORS_ORIGINS.split(',')
    .map((s) => s.trim())
    .filter(Boolean);
  if (isProduction && corsOrigins.includes('*')) {
    throw new Error("CORS_ORIGINS='*' is not allowed in production; provide an explicit allowlist.");
  }

  return {
    ...e,
    isProduction,
    isTest: e.NODE_ENV === 'test',
    cookieSecure: e.COOKIE_SECURE ?? isProduction,
    corsOrigins,
    uploadsPublicUrl: e.UPLOADS_PUBLIC_URL || `${e.APP_URL.replace(/\/$/, '')}/uploads`,
  };
}

export const env: Env = parseEnv();
