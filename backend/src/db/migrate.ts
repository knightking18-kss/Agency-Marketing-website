import { readdir, readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import type { Database } from './types.ts';
import { logger } from '../lib/logger.ts';

const MIGRATIONS_DIR = join(dirname(fileURLToPath(import.meta.url)), 'migrations');

function nowIso() {
  return new Date().toISOString();
}

async function appliedVersions(db: Database): Promise<Set<string>> {
  try {
    const rows = await db.query<{ version: string }>('SELECT version FROM schema_migrations');
    return new Set(rows.map((r) => r.version));
  } catch {
    return new Set();
  }
}

async function listMigrations(): Promise<{ version: string; upPath: string; downPath: string | null }[]> {
  const entries = await readdir(MIGRATIONS_DIR);
  const ups = entries.filter((f) => f.endsWith('.sql') && !f.endsWith('.down.sql')).sort();
  return ups.map((f) => {
    const version = f.replace(/\.sql$/, '');
    const downName = `${version}.down.sql`;
    return {
      version,
      upPath: join(MIGRATIONS_DIR, f),
      downPath: entries.includes(downName) ? join(MIGRATIONS_DIR, downName) : null,
    };
  });
}

/** Apply all pending up-migrations. */
export async function migrateUp(db: Database): Promise<string[]> {
  const applied = await appliedVersions(db);
  const migrations = await listMigrations();
  const ran: string[] = [];
  for (const m of migrations) {
    if (applied.has(m.version)) continue;
    const sql = await readFile(m.upPath, 'utf8');
    await db.transaction(async (tx) => {
      await tx.exec(sql);
      await tx.run('INSERT INTO schema_migrations (version, applied_at) VALUES (?, ?)', [m.version, nowIso()]);
    });
    logger.info('migration applied', { version: m.version });
    ran.push(m.version);
  }
  return ran;
}

/** Roll back the most recently applied migration. */
export async function migrateDown(db: Database): Promise<string | null> {
  const applied = await appliedVersions(db);
  const migrations = (await listMigrations()).filter((m) => applied.has(m.version)).reverse();
  const target = migrations[0];
  if (!target) return null;
  if (!target.downPath) throw new Error(`No down migration for ${target.version}`);
  const sql = await readFile(target.downPath, 'utf8');
  await db.transaction(async (tx) => {
    await tx.exec(sql);
    await tx.run('DELETE FROM schema_migrations WHERE version = ?', [target.version]);
  });
  logger.info('migration rolled back', { version: target.version });
  return target.version;
}
