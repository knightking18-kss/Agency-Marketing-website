import express, { type Express } from 'express';
import helmet from 'helmet';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import { resolve } from 'node:path';
import { env } from './config/env.ts';
import type { Database } from './db/types.ts';
import type { Mailer } from './lib/mailer/index.ts';
import type { Storage } from './lib/storage/index.ts';
import { requestContext } from './middleware/requestContext.ts';
import { errorHandler, notFoundHandler } from './middleware/errorHandler.ts';
import { leadsRouter } from './routes/leads.ts';
import { newsletterRouter } from './routes/newsletter.ts';
import { analyticsRouter } from './routes/analytics.ts';
import { contentRouter } from './routes/content.ts';
import { authRouter } from './routes/auth.ts';
import { adminRouter } from './routes/admin.ts';
import { health, ready } from './controllers/healthController.ts';
import { openApiSpec } from './openapi.ts';

export interface AppDeps {
  db: Database;
  mailer: Mailer;
  storage: Storage;
}

export function createApp(deps: AppDeps): Express {
  const app = express();

  app.disable('x-powered-by');
  app.set('trust proxy', env.TRUST_PROXY);

  // ---- security headers ----
  app.use(
    helmet({
      // API serves JSON; strict CSP is enforced on the frontend. Keep HSTS + frameguard + nosniff + referrer.
      contentSecurityPolicy: {
        directives: { defaultSrc: ["'none'"], frameAncestors: ["'none'"] },
      },
      crossOriginResourcePolicy: { policy: 'cross-origin' }, // allow frontend on another origin to read JSON/uploads
    }),
  );

  // ---- CORS allowlist ----
  const allowlist = new Set(env.corsOrigins);
  app.use(
    cors({
      origin(origin, cb) {
        // no Origin header (same-origin, curl, server-to-server) -> allow
        if (!origin) return cb(null, true);
        if (allowlist.has(origin)) return cb(null, true);
        return cb(new Error('Not allowed by CORS'));
      },
      credentials: true,
      methods: ['GET', 'POST', 'PATCH', 'PUT', 'DELETE', 'OPTIONS'],
      allowedHeaders: ['Content-Type', 'X-CSRF-Token', 'X-Request-Id'],
      maxAge: 600,
    }),
  );

  // ---- body parsing with size caps ----
  app.use(express.json({ limit: '256kb' }));
  app.use(express.urlencoded({ extended: false, limit: '256kb' }));
  app.use(cookieParser());

  app.use(requestContext);

  // make deps available to controllers
  app.locals.db = deps.db;
  app.locals.mailer = deps.mailer;
  app.locals.storage = deps.storage;

  // ---- health ----
  app.get('/health', health);
  app.get('/ready', ready);

  // ---- OpenAPI ----
  app.get('/api/openapi.json', (_req, res) => res.json(openApiSpec));

  // ---- serve uploaded files (local storage) ----
  if (env.STORAGE_DRIVER === 'local') {
    app.use('/uploads', express.static(resolve(env.UPLOAD_DIR), { maxAge: '1h', index: false, dotfiles: 'ignore' }));
  }

  // ---- API routes ----
  app.use('/api', leadsRouter);
  app.use('/api/newsletter', newsletterRouter);
  app.use('/api/analytics', analyticsRouter);
  app.use('/api/content', contentRouter);
  app.use('/api/admin/auth', authRouter);
  app.use('/api/admin', adminRouter);

  // ---- 404 + centralized error handling ----
  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
