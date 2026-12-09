import type { Request, Response } from 'express';

export function health(_req: Request, res: Response): void {
  res.json({ success: true, status: 'ok', time: new Date().toISOString() });
}

export async function ready(req: Request, res: Response): Promise<void> {
  try {
    await req.app.locals.db.query('SELECT 1 AS ok');
    res.json({ success: true, status: 'ready' });
  } catch {
    res.status(503).json({ success: false, status: 'not ready' });
  }
}
