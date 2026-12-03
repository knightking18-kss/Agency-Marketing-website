import pg from 'pg';
import type { Database, RunResult, SqlParam } from './types.ts';

const { Pool } = pg;

/**
 * Convert portable `?` placeholders to PostgreSQL `$n`.
 * Our SQL never embeds a literal `?` inside a string, so a simple scan is safe.
 */
export function toPgPlaceholders(sql: string): string {
  let i = 0;
  return sql.replace(/\?/g, () => `$${++i}`);
}

function norm(params: readonly SqlParam[]): unknown[] {
  return params.map((p) => (p === undefined ? null : p));
}

export interface PostgresOptions {
  connectionString: string;
  ssl?: 'disable' | 'require' | 'no-verify';
  poolMax?: number;
}

/** PostgreSQL adapter using `pg`. Same `?` param style as the SQLite adapter. */
export class PostgresDatabase implements Database {
  readonly driver = 'postgres' as const;
  private readonly pool: pg.Pool;

  constructor(opts: PostgresOptions) {
    const ssl =
      opts.ssl === 'require'
        ? { rejectUnauthorized: true }
        : opts.ssl === 'no-verify'
          ? { rejectUnauthorized: false }
          : undefined;
    this.pool = new Pool({
      connectionString: opts.connectionString,
      ssl,
      max: opts.poolMax ?? 10,
    });
  }

  async query<T>(sql: string, params: readonly SqlParam[] = []): Promise<T[]> {
    const res = await this.pool.query(toPgPlaceholders(sql), norm(params));
    return res.rows as T[];
  }

  async get<T>(sql: string, params: readonly SqlParam[] = []): Promise<T | undefined> {
    const rows = await this.query<T>(sql, params);
    return rows[0];
  }

  async run(sql: string, params: readonly SqlParam[] = []): Promise<RunResult> {
    const res = await this.pool.query(toPgPlaceholders(sql), norm(params));
    return { changes: res.rowCount ?? 0 };
  }

  async exec(sql: string): Promise<void> {
    await this.pool.query(sql);
  }

  async transaction<T>(fn: (tx: Database) => Promise<T>): Promise<T> {
    const client = await this.pool.connect();
    const tx: Database = {
      driver: 'postgres',
      query: async <R,>(sql: string, params: readonly SqlParam[] = []) => {
        const res = await client.query(toPgPlaceholders(sql), norm(params));
        return res.rows as R[];
      },
      get: async <R,>(sql: string, params: readonly SqlParam[] = []) => {
        const res = await client.query(toPgPlaceholders(sql), norm(params));
        return (res.rows as R[])[0];
      },
      run: async (sql: string, params: readonly SqlParam[] = []) => {
        const res = await client.query(toPgPlaceholders(sql), norm(params));
        return { changes: res.rowCount ?? 0 };
      },
      exec: async (sql: string) => {
        await client.query(sql);
      },
      transaction: <R,>(inner: (t: Database) => Promise<R>) => inner(tx),
      close: async () => {},
    };
    try {
      await client.query('BEGIN');
      const result = await fn(tx);
      await client.query('COMMIT');
      return result;
    } catch (err) {
      await client.query('ROLLBACK');
      throw err;
    } finally {
      client.release();
    }
  }

  async close(): Promise<void> {
    await this.pool.end();
  }
}
