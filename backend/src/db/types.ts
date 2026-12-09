/** Database-agnostic interface. SQL is written once in a portable subset. */

export type SqlParam = null | number | bigint | string | Uint8Array | boolean;

export interface RunResult {
  changes: number;
}

export type DbDriver = 'sqlite' | 'postgres';

export interface Database {
  readonly driver: DbDriver;
  /** Run a SELECT-style query and return all rows. Params use `?` placeholders. */
  query<T = Record<string, unknown>>(sql: string, params?: readonly SqlParam[]): Promise<T[]>;
  /** Convenience: return first row or undefined. */
  get<T = Record<string, unknown>>(sql: string, params?: readonly SqlParam[]): Promise<T | undefined>;
  /** Run INSERT/UPDATE/DELETE/DDL; returns number of affected rows. */
  run(sql: string, params?: readonly SqlParam[]): Promise<RunResult>;
  /** Execute raw SQL (possibly multiple statements), no params. */
  exec(sql: string): Promise<void>;
  /** Run `fn` inside a transaction; rolls back on throw. */
  transaction<T>(fn: (tx: Database) => Promise<T>): Promise<T>;
  close(): Promise<void>;
}
