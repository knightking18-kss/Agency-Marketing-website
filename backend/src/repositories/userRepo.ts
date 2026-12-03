import type { Database } from '../db/types.ts';
import type { Role, User } from '../models/index.ts';
import { nowIso } from '../lib/time.ts';
import { uuid } from '../lib/crypto.ts';

interface UserRow {
  id: string;
  email: string;
  name: string;
  password_hash: string;
  role: Role;
  disabled: number;
  created_at: string;
  updated_at: string;
  last_login_at: string | null;
}

function map(r: UserRow): User {
  return {
    id: r.id,
    email: r.email,
    name: r.name,
    role: r.role,
    disabled: !!r.disabled,
    createdAt: r.created_at,
    updatedAt: r.updated_at,
    lastLoginAt: r.last_login_at,
  };
}

export class UserRepo {
  private readonly db: Database;
  constructor(db: Database) {
    this.db = db;
  }

  async findById(id: string): Promise<User | undefined> {
    const r = await this.db.get<UserRow>('SELECT * FROM users WHERE id = ?', [id]);
    return r ? map(r) : undefined;
  }

  /** Returns the row including the password hash (for verification only). Never expose to clients. */
  async findByEmailWithSecret(email: string): Promise<(User & { passwordHash: string }) | undefined> {
    const r = await this.db.get<UserRow>('SELECT * FROM users WHERE email = ?', [email.toLowerCase()]);
    return r ? { ...map(r), passwordHash: r.password_hash } : undefined;
  }

  async list(): Promise<User[]> {
    const rows = await this.db.query<UserRow>('SELECT * FROM users ORDER BY created_at ASC');
    return rows.map(map);
  }

  async count(): Promise<number> {
    const r = await this.db.get<{ n: number }>('SELECT COUNT(*) AS n FROM users');
    return Number(r?.n ?? 0);
  }

  async create(input: { email: string; name: string; passwordHash: string; role: Role }): Promise<User> {
    const id = uuid();
    const ts = nowIso();
    await this.db.run(
      'INSERT INTO users (id, email, name, password_hash, role, disabled, created_at, updated_at) VALUES (?, ?, ?, ?, ?, 0, ?, ?)',
      [id, input.email.toLowerCase(), input.name, input.passwordHash, input.role, ts, ts],
    );
    return (await this.findById(id))!;
  }

  async update(
    id: string,
    patch: Partial<{ name: string; role: Role; disabled: boolean; passwordHash: string }>,
  ): Promise<User | undefined> {
    const sets: string[] = [];
    const params: (string | number)[] = [];
    if (patch.name !== undefined) {
      sets.push('name = ?');
      params.push(patch.name);
    }
    if (patch.role !== undefined) {
      sets.push('role = ?');
      params.push(patch.role);
    }
    if (patch.disabled !== undefined) {
      sets.push('disabled = ?');
      params.push(patch.disabled ? 1 : 0);
    }
    if (patch.passwordHash !== undefined) {
      sets.push('password_hash = ?');
      params.push(patch.passwordHash);
    }
    if (sets.length === 0) return this.findById(id);
    sets.push('updated_at = ?');
    params.push(nowIso());
    params.push(id);
    await this.db.run(`UPDATE users SET ${sets.join(', ')} WHERE id = ?`, params);
    return this.findById(id);
  }

  async touchLastLogin(id: string): Promise<void> {
    await this.db.run('UPDATE users SET last_login_at = ? WHERE id = ?', [nowIso(), id]);
  }

  async delete(id: string): Promise<boolean> {
    const r = await this.db.run('DELETE FROM users WHERE id = ?', [id]);
    return r.changes > 0;
  }
}
