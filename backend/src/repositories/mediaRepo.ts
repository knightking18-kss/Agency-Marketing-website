import type { Database } from '../db/types.ts';
import type { MediaAsset } from '../models/index.ts';
import { nowIso } from '../lib/time.ts';
import { uuid } from '../lib/crypto.ts';

interface Row {
  id: string;
  filename: string;
  original_name: string | null;
  mime: string;
  size: number;
  url: string;
  storage_key: string;
  uploaded_by: string | null;
  created_at: string;
}

function map(r: Row): MediaAsset {
  return {
    id: r.id,
    filename: r.filename,
    originalName: r.original_name,
    mime: r.mime,
    size: Number(r.size),
    url: r.url,
    storageKey: r.storage_key,
    uploadedBy: r.uploaded_by,
    createdAt: r.created_at,
  };
}

export class MediaRepo {
  private readonly db: Database;
  constructor(db: Database) {
    this.db = db;
  }

  async create(input: Omit<MediaAsset, 'id' | 'createdAt'>): Promise<MediaAsset> {
    const id = uuid();
    await this.db.run(
      'INSERT INTO media (id, filename, original_name, mime, size, url, storage_key, uploaded_by, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)',
      [
        id,
        input.filename,
        input.originalName,
        input.mime,
        input.size,
        input.url,
        input.storageKey,
        input.uploadedBy,
        nowIso(),
      ],
    );
    return (await this.findById(id))!;
  }
  async findById(id: string): Promise<MediaAsset | undefined> {
    const r = await this.db.get<Row>('SELECT * FROM media WHERE id = ?', [id]);
    return r ? map(r) : undefined;
  }
  async list(limit = 100, offset = 0): Promise<MediaAsset[]> {
    return (
      await this.db.query<Row>('SELECT * FROM media ORDER BY created_at DESC LIMIT ? OFFSET ?', [limit, offset])
    ).map(map);
  }
  async delete(id: string): Promise<MediaAsset | undefined> {
    const m = await this.findById(id);
    if (m) await this.db.run('DELETE FROM media WHERE id = ?', [id]);
    return m;
  }
}
