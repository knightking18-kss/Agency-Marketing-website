import type { Database } from '../db/types.ts';
import type { Session } from '../models/index.ts';
import { nowIso } from '../lib/time.ts';

interface SessionRow {
  id: string;
  user_id: string;
  csrf_token: string;
  created_at: string;
  expires_at: string;
  last_seen_at: string | null;
  user_agent: string | null;
  ip: string | null;
}

function map(r: SessionRow): Session {
  return {
    id: r.id,
    userId: r.user_id,
    csrfToken: r.csrf_token,
    createdAt: r.created_at,
    expiresAt: r.expires_at,
    lastSeenAt: r.last_seen_at,
  };
}

export class SessionRepo {
  private readonly db: Database;
  constructor(db: Database) {
    this.db = db;
  }

  async create(input: {
    id: string;
    userId: string;
    csrfToken: string;
    expiresAt: string;
    userAgent?: string | null;
    ip?: string | null;
  }): Promise<void> {
    await this.db.run(
      'INSERT INTO sessions (id, user_id, csrf_token, created_at, expires_at, last_seen_at, user_agent, ip) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
      [
        input.id,
        input.userId,
        input.csrfToken,
        nowIso(),
        input.expiresAt,
        nowIso(),
        input.userAgent ?? null,
        input.ip ?? null,
      ],
    );
  }

  async findValid(id: string): Promise<Session | undefined> {
    const r = await this.db.get<SessionRow>('SELECT * FROM sessions WHERE id = ?', [id]);
    if (!r) return undefined;
    if (new Date(r.expires_at).getTime() < Date.now()) {
      await this.delete(id);
      return undefined;
    }
    return map(r);
  }

  async touch(id: string): Promise<void> {
    await this.db.run('UPDATE sessions SET last_seen_at = ? WHERE id = ?', [nowIso(), id]);
  }

  async delete(id: string): Promise<void> {
    await this.db.run('DELETE FROM sessions WHERE id = ?', [id]);
  }

  async deleteForUser(userId: string): Promise<void> {
    await this.db.run('DELETE FROM sessions WHERE user_id = ?', [userId]);
  }

  async deleteExpired(): Promise<number> {
    const r = await this.db.run('DELETE FROM sessions WHERE expires_at < ?', [nowIso()]);
    return r.changes;
  }
}
