import type { Request, Response } from 'express';
import { AnalyticsService } from '../services/analyticsService.ts';

export async function trackEvent(req: Request, res: Response): Promise<void> {
  const svc = new AnalyticsService(req.app.locals.db);
  const { name, path, props } = req.body as { name: string; path?: string; props?: Record<string, unknown> };
  await svc.track({ name, path, props });
  res.status(202).json({ success: true });
}

export async function summary(req: Request, res: Response): Promise<void> {
  const svc = new AnalyticsService(req.app.locals.db);
  const since = (req.query as { since?: string }).since;
  res.json({ success: true, data: await svc.summary(since) });
}
