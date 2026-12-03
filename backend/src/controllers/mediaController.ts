import type { Request, Response } from 'express';
import { randomUUID } from 'node:crypto';
import { MediaRepo } from '../repositories/mediaRepo.ts';
import { param } from '../middleware/validate.ts';
import { AppError } from '../lib/httpError.ts';
import { env } from '../config/env.ts';

const ALLOWED_MIME = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/avif', 'image/gif']);
const MIME_EXT: Record<string, string> = {
  'image/jpeg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
  'image/avif': '.avif',
  'image/gif': '.gif',
};

export async function uploadMedia(req: Request, res: Response): Promise<void> {
  const file = (req as Request & { file?: { buffer: Buffer; mimetype: string; originalname: string; size: number } })
    .file;
  if (!file) throw AppError.badRequest('No file uploaded (field name "file")');
  if (!ALLOWED_MIME.has(file.mimetype))
    throw new AppError(415, 'UNSUPPORTED_MEDIA_TYPE', `Unsupported file type: ${file.mimetype}`);
  if (file.size > env.UPLOAD_MAX_BYTES) throw new AppError(413, 'PAYLOAD_TOO_LARGE', 'File too large');

  const storage = req.app.locals.storage;
  const ext = MIME_EXT[file.mimetype] ?? '.bin';
  const filename = `${randomUUID()}${ext}`;
  const stored = await storage.put({ key: filename, body: file.buffer, contentType: file.mimetype });

  const repo = new MediaRepo(req.app.locals.db);
  const asset = await repo.create({
    filename,
    originalName: file.originalname?.slice(0, 255) ?? null,
    mime: file.mimetype,
    size: file.size,
    url: stored.url,
    storageKey: stored.key,
    uploadedBy: req.auth?.user.id ?? null,
  });
  res.status(201).json({ success: true, data: asset });
}

export async function deleteMedia(req: Request, res: Response): Promise<void> {
  const repo = new MediaRepo(req.app.locals.db);
  const asset = await repo.delete(param(req, 'id'));
  if (!asset) throw AppError.notFound('Media not found');
  try {
    await req.app.locals.storage.remove(asset.storageKey);
  } catch {
    /* best effort */
  }
  res.json({ success: true, data: null });
}
