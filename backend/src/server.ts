import { env } from './config/env.ts';
import { createApp } from './app.ts';
import { createDatabase } from './db/index.ts';
import { migrateUp } from './db/migrate.ts';
import { createMailer } from './lib/mailer/index.ts';
import { createStorage } from './lib/storage/index.ts';
import { logger } from './lib/logger.ts';

async function main() {
  const db = createDatabase();

  // apply migrations on boot (idempotent) so a fresh DB is ready to use
  try {
    const ran = await migrateUp(db);
    if (ran.length) logger.info('migrations applied on boot', { count: ran.length });
  } catch (err) {
    logger.error('migration on boot failed', { err: err instanceof Error ? err.message : String(err) });
    process.exit(1);
  }

  const mailer = createMailer();
  const storage = createStorage();
  const app = createApp({ db, mailer, storage });

  const server = app.listen(env.PORT, env.HOST, () => {
    logger.info('backend listening', {
      port: env.PORT,
      host: env.HOST,
      driver: db.driver,
      mail: mailer.name,
      env: env.NODE_ENV,
    });
  });

  // graceful shutdown
  const shutdown = async (signal: string) => {
    logger.info('shutting down', { signal });
    server.close(async () => {
      await db.close().catch(() => {});
      process.exit(0);
    });
    // force exit after timeout
    setTimeout(() => process.exit(1), 10_000).unref();
  };
  process.on('SIGINT', () => void shutdown('SIGINT'));
  process.on('SIGTERM', () => void shutdown('SIGTERM'));
}

main().catch((err) => {
  logger.error('fatal startup error', { err: err instanceof Error ? err.message : String(err) });
  process.exit(1);
});
