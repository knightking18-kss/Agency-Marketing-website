import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { Express } from 'express';
import { SqliteDatabase } from '../src/db/sqlite.ts';
import { migrateUp } from '../src/db/migrate.ts';
import { createApp } from '../src/app.ts';
import { LocalStorage } from '../src/lib/storage/index.ts';
import type { Mailer, EmailMessage } from '../src/lib/mailer/index.ts';
import type { Database } from '../src/db/types.ts';

export class CaptureMailer implements Mailer {
  readonly name = 'capture';
  readonly sent: EmailMessage[] = [];
  async send(msg: EmailMessage): Promise<void> {
    this.sent.push(msg);
  }
  clear(): void {
    this.sent.length = 0;
  }
}

export async function makeDb(): Promise<Database> {
  const db = new SqliteDatabase(':memory:');
  await migrateUp(db);
  return db;
}

export async function makeApp(): Promise<{ app: Express; db: Database; mailer: CaptureMailer }> {
  const db = await makeDb();
  const mailer = new CaptureMailer();
  const uploadDir = mkdtempSync(join(tmpdir(), 'msm-uploads-'));
  const app = createApp({ db, mailer, storage: new LocalStorage(uploadDir, 'http://localhost/uploads') });
  return { app, db, mailer };
}

/** Seed an admin user. */
export async function seedAdmin(
  db: Database,
  email = 'admin@example.com',
  password = 'Password123!abcd',
): Promise<void> {
  const { hashPassword } = await import('../src/lib/crypto.ts');
  const { uuid } = await import('../src/lib/crypto.ts');
  const ts = new Date().toISOString();
  await db.run(
    'INSERT INTO users (id, email, name, password_hash, role, disabled, created_at, updated_at) VALUES (?, ?, ?, ?, ?, 0, ?, ?)',
    [uuid(), email.toLowerCase(), 'Admin', await hashPassword(password), 'admin', ts, ts],
  );
}

export async function seedEditor(
  db: Database,
  email = 'editor@example.com',
  password = 'Password123!abcd',
): Promise<void> {
  const { hashPassword, uuid } = await import('../src/lib/crypto.ts');
  const ts = new Date().toISOString();
  await db.run(
    'INSERT INTO users (id, email, name, password_hash, role, disabled, created_at, updated_at) VALUES (?, ?, ?, ?, ?, 0, ?, ?)',
    [uuid(), email.toLowerCase(), 'Editor', await hashPassword(password), 'editor', ts, ts],
  );
}
