import type { Database } from '../db/types.ts';
import { nowIso } from '../lib/time.ts';
import { uuid } from '../lib/crypto.ts';

export class AnalyticsRepo {
  private readonly db: Database;
  constructor(db: Database) {
    this.db = db;
  }

  async insert(input: { name: string; path?: string | null; props?: Record<string, unknown> }): Promise<void> {
    await this.db.run('INSERT INTO analytics_events (id, name, path, props, created_at) VALUES (?, ?, ?, ?, ?)', [
      uuid(),
      input.name,
      input.path ?? null,
      JSON.stringify(input.props ?? {}),
      nowIso(),
    ]);
  }

  /** Counts grouped by event name since `sinceIso`. */
  async countsByName(sinceIso?: string): Promise<{ name: string; count: number }[]> {
    const where = sinceIso ? 'WHERE created_at >= ?' : '';
    const params = sinceIso ? [sinceIso] : [];
    const rows = await this.db.query<{ name: string; count: number }>(
      `SELECT name, COUNT(*) AS count FROM analytics_events ${where} GROUP BY name ORDER BY count DESC`,
      params,
    );
    return rows.map((r) => ({ name: r.name, count: Number(r.count) }));
  }

  async totals(): Promise<{ total: number; since: string | null }> {
    const r = await this.db.get<{ n: number; first: string | null }>(
      'SELECT COUNT(*) AS n, MIN(created_at) AS first FROM analytics_events',
    );
    return { total: Number(r?.n ?? 0), since: r?.first ?? null };
  }

  /** Top pages by event count. */
  async topPaths(limit = 10, sinceIso?: string): Promise<{ path: string | null; count: number }[]> {
    const where = sinceIso ? 'WHERE created_at >= ?' : '';
    const params = sinceIso ? [sinceIso, limit] : [limit];
    const rows = await this.db.query<{ path: string | null; count: number }>(
      `SELECT path, COUNT(*) AS count FROM analytics_events ${where} GROUP BY path ORDER BY count DESC LIMIT ?`,
      params,
    );
    return rows.map((r) => ({ path: r.path, count: Number(r.count) }));
  }
}
