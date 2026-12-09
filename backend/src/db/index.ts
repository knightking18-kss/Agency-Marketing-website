import { env } from '../config/env.ts';
import { SqliteDatabase } from './sqlite.ts';
import { PostgresDatabase } from './postgres.ts';
import type { Database } from './types.ts';

/** Create a Database from environment configuration. */
export function createDatabase(): Database {
  if (env.DB_DRIVER === 'postgres') {
    return new PostgresDatabase({
      connectionString: env.DATABASE_URL,
      ssl: env.PGSSL,
    });
  }
  return new SqliteDatabase(env.SQLITE_PATH);
}

export type { Database, SqlParam, RunResult } from './types.ts';
