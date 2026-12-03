import type { Database, SqlParam } from '../db/types.ts';
import type { Lead, LeadSource, LeadStatus } from '../models/index.ts';
import { nowIso } from '../lib/time.ts';
import { uuid } from '../lib/crypto.ts';

interface LeadRow {
  id: string;
  source: LeadSource;
  name: string | null;
  company: string | null;
  email: string;
  phone: string | null;
  message: string | null;
  status: LeadStatus;
  data: string;
  created_at: string;
  updated_at: string;
}

function map(r: LeadRow): Lead {
  let data: Record<string, unknown> = {};
  try {
    data = JSON.parse(r.data || '{}');
  } catch {
    data = {};
  }
  return {
    id: r.id,
    source: r.source,
    name: r.name,
    company: r.company,
    email: r.email,
    phone: r.phone,
    message: r.message,
    status: r.status,
    data,
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  };
}

export interface LeadCreate {
  source: LeadSource;
  name?: string | null;
  company?: string | null;
  email: string;
  phone?: string | null;
  message?: string | null;
  data?: Record<string, unknown>;
  ipHash?: string | null;
  userAgent?: string | null;
}

export interface LeadFilter {
  status?: LeadStatus;
  source?: LeadSource;
  search?: string;
  from?: string; // ISO date inclusive
  to?: string; // ISO date inclusive
  page?: number;
  pageSize?: number;
  sort?: 'created_at' | 'updated_at' | 'email' | 'status';
  order?: 'asc' | 'desc';
}

export interface Paginated<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

const SORTABLE = new Set(['created_at', 'updated_at', 'email', 'status']);

export class LeadRepo {
  private readonly db: Database;
  constructor(db: Database) {
    this.db = db;
  }

  async create(input: LeadCreate): Promise<Lead> {
    const id = uuid();
    const ts = nowIso();
    await this.db.run(
      `INSERT INTO leads (id, source, name, company, email, phone, message, status, data, ip_hash, user_agent, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, 'new', ?, ?, ?, ?, ?)`,
      [
        id,
        input.source,
        input.name ?? null,
        input.company ?? null,
        input.email.toLowerCase(),
        input.phone ?? null,
        input.message ?? null,
        JSON.stringify(input.data ?? {}),
        input.ipHash ?? null,
        input.userAgent ?? null,
        ts,
        ts,
      ],
    );
    return (await this.findById(id))!;
  }

  async findById(id: string): Promise<Lead | undefined> {
    const r = await this.db.get<LeadRow>('SELECT * FROM leads WHERE id = ?', [id]);
    return r ? map(r) : undefined;
  }

  async updateStatus(id: string, status: LeadStatus): Promise<Lead | undefined> {
    await this.db.run('UPDATE leads SET status = ?, updated_at = ? WHERE id = ?', [status, nowIso(), id]);
    return this.findById(id);
  }

  async list(filter: LeadFilter = {}): Promise<Paginated<Lead>> {
    const where: string[] = [];
    const params: SqlParam[] = [];
    if (filter.status) {
      where.push('status = ?');
      params.push(filter.status);
    }
    if (filter.source) {
      where.push('source = ?');
      params.push(filter.source);
    }
    if (filter.from) {
      where.push('created_at >= ?');
      params.push(filter.from);
    }
    if (filter.to) {
      where.push('created_at <= ?');
      params.push(filter.to);
    }
    if (filter.search) {
      where.push('(email LIKE ? OR name LIKE ? OR company LIKE ? OR message LIKE ? OR phone LIKE ?)');
      const like = `%${filter.search.replace(/[\\%_]/g, (m) => '\\' + m)}%`;
      params.push(like, like, like, like, like);
    }
    const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';

    const sort = filter.sort && SORTABLE.has(filter.sort) ? filter.sort : 'created_at';
    const order = filter.order === 'asc' ? 'ASC' : 'DESC';
    const pageSize = Math.min(Math.max(filter.pageSize ?? 20, 1), 100);
    const page = Math.max(filter.page ?? 1, 1);
    const offset = (page - 1) * pageSize;

    const countRow = await this.db.get<{ n: number }>(`SELECT COUNT(*) AS n FROM leads ${whereSql}`, params);
    const total = Number(countRow?.n ?? 0);
    const rows = await this.db.query<LeadRow>(
      `SELECT * FROM leads ${whereSql} ORDER BY ${sort} ${order}, id ASC LIMIT ? OFFSET ?`,
      [...params, pageSize, offset],
    );
    return { items: rows.map(map), total, page, pageSize, totalPages: Math.max(1, Math.ceil(total / pageSize)) };
  }

  /** All matching leads for CSV export (no pagination, hard cap for safety). */
  async listAllForExport(filter: Omit<LeadFilter, 'page' | 'pageSize'> = {}, cap = 50_000): Promise<Lead[]> {
    // Full export without pagination (same filters as list).
    const where: string[] = [];
    const params: SqlParam[] = [];
    if (filter.status) {
      where.push('status = ?');
      params.push(filter.status);
    }
    if (filter.source) {
      where.push('source = ?');
      params.push(filter.source);
    }
    if (filter.from) {
      where.push('created_at >= ?');
      params.push(filter.from);
    }
    if (filter.to) {
      where.push('created_at <= ?');
      params.push(filter.to);
    }
    if (filter.search) {
      where.push('(email LIKE ? OR name LIKE ? OR company LIKE ? OR message LIKE ? OR phone LIKE ?)');
      const like = `%${filter.search.replace(/[\\%_]/g, (m) => '\\' + m)}%`;
      params.push(like, like, like, like, like);
    }
    const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';
    const sort = filter.sort && SORTABLE.has(filter.sort) ? filter.sort : 'created_at';
    const order = filter.order === 'asc' ? 'ASC' : 'DESC';
    const rows = await this.db.query<LeadRow>(
      `SELECT * FROM leads ${whereSql} ORDER BY ${sort} ${order}, id ASC LIMIT ?`,
      [...params, cap],
    );
    return rows.map(map);
  }
}
