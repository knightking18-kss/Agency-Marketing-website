import { DatabaseSync } from 'node:sqlite';
import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import type { Database, RunResult, SqlParam } from './types.ts';

function norm(params: readonly SqlParam[]): (null | number | bigint | string | Uint8Array)[] {
  return params.map((p) => (typeof p === 'boolean' ? (p ? 1 : 0) : p));
}

/** SQLite adapter backed by Node's built-in `node:sqlite` (no native module). */
export class SqliteDatabase implements Database {
  readonly driver = 'sqlite' as const;
  private readonly db: DatabaseSync;
  private txDepth = 0;

  constructor(filename: string) {
    if (filename !== ':memory:') {
      mkdirSync(dirname(filename), { recursive: true });
    }
    this.db = new DatabaseSync(filename);
    this.db.exec('PRAGMA journal_mode = WAL;');
    this.db.exec('PRAGMA foreign_keys = ON;');
    this.db.exec('PRAGMA busy_timeout = 5000;');
  }

  async query<T>(sql: string, params: readonly SqlParam[] = []): Promise<T[]> {
    const stmt = this.db.prepare(sql);
    return stmt.all(...norm(params)) as unknown as T[];
  }

  async get<T>(sql: string, params: readonly SqlParam[] = []): Promise<T | undefined> {
    const stmt = this.db.prepare(sql);
    const row = stmt.get(...norm(params));
    return (row as unknown as T) ?? undefined;
  }

  async run(sql: string, params: readonly SqlParam[] = []): Promise<RunResult> {
    const stmt = this.db.prepare(sql);
    const info = stmt.run(...norm(params));
    return { changes: Number(info.changes) };
  }

  async exec(sql: string): Promise<void> {
    this.db.exec(sql);
  }

  async transaction<T>(fn: (tx: Database) => Promise<T>): Promise<T> {
    // SQLite (single connection) supports savepoint nesting.
    const savepoint = `sp_${this.txDepth}`;
    if (this.txDepth === 0) this.db.exec('BEGIN');
    else this.db.exec(`SAVEPOINT ${savepoint}`);
    this.txDepth++;
    try {
      const result = await fn(this);
      this.txDepth--;
      if (this.txDepth === 0) this.db.exec('COMMIT');
      else this.db.exec(`RELEASE SAVEPOINT ${savepoint}`);
      return result;
    } catch (err) {
      this.txDepth--;
      if (this.txDepth === 0) this.db.exec('ROLLBACK');
      else this.db.exec(`ROLLBACK TO SAVEPOINT ${savepoint}`);
      throw err;
    }
  }

  async close(): Promise<void> {
    this.db.close();
  }
}

