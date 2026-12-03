import { mkdir, writeFile, rm } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { env } from '../../config/env.ts';

export interface StoredFile {
  /** public URL */
  url: string;
  /** key within storage (e.g. relative path) */
  key: string;
  /** stored filename */
  filename: string;
}

export interface Storage {
  readonly name: string;
  put(input: { key: string; body: Buffer; contentType: string }): Promise<StoredFile>;
  remove(key: string): Promise<void>;
}

/** Local disk storage. Files are served at `${uploadsPublicUrl}/<key>`. Not for multi-instance hosts. */
export class LocalStorage implements Storage {
  readonly name = 'local';
  private readonly root: string;
  private readonly publicBase: string;
  constructor(root: string, publicBase: string) {
    this.root = resolve(root);
    this.publicBase = publicBase.replace(/\/$/, '');
  }

  async put(input: { key: string; body: Buffer; contentType: string }): Promise<StoredFile> {
    const safeKey = input.key.replace(/\.\.+/g, '').replace(/^[/\\]+/, '');
    const dest = join(this.root, safeKey);
    await mkdir(join(this.root), { recursive: true });
    await writeFile(dest, input.body);
    return { url: `${this.publicBase}/${safeKey}`, key: safeKey, filename: safeKey };
  }

  async remove(key: string): Promise<void> {
    const safeKey = key.replace(/\.\.+/g, '').replace(/^[/\\]+/, '');
    await rm(join(this.root, safeKey), { force: true });
  }
}

export function createStorage(): Storage {
  if (env.STORAGE_DRIVER === 's3') {
    throw new Error('STORAGE_DRIVER=s3 is not wired. Provide an S3/R2 adapter; see docs.');
  }
  return new LocalStorage(env.UPLOAD_DIR, env.uploadsPublicUrl);
}
