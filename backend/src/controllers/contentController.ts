import type { Request, Response } from 'express';
import { ContentService } from '../services/contentService.ts';
import { AppError } from '../lib/httpError.ts';
import { param } from '../middleware/validate.ts';
import { MediaRepo } from '../repositories/mediaRepo.ts';

function svc(req: Request) {
  return new ContentService(req.app.locals.db);
}
function id(req: Request) {
  return param(req, 'id');
}

/* =============================== SERVICES =============================== */

export async function listServices(req: Request, res: Response): Promise<void> {
  res.json({ success: true, data: await svc(req).services.list(isAdmin(req)) });
}
export async function getService(req: Request, res: Response): Promise<void> {
  const key = param(req, 'slug') || param(req, 'id');
  const found = (await svc(req).services.findBySlug(key)) ?? (await svc(req).services.findById(key));
  if (!found) throw AppError.notFound('Service not found');
  if (!found.published && !isAdmin(req)) throw AppError.notFound('Service not found');
  res.json({ success: true, data: found });
}
export async function createService(req: Request, res: Response): Promise<void> {
  const s = svc(req);
  const body = req.body as Record<string, unknown>;
  const slug = (body.slug as string | undefined) ?? (await s.uniqueServiceSlug(String(body.title)));
  const created = await s.services.create({ ...body, slug } as never);
  res.status(201).json({ success: true, data: created });
}
export async function updateService(req: Request, res: Response): Promise<void> {
  const updated = await svc(req).services.update(id(req), req.body);
  if (!updated) throw AppError.notFound('Service not found');
  res.json({ success: true, data: updated });
}
export async function deleteService(req: Request, res: Response): Promise<void> {
  if (!(await svc(req).services.delete(id(req)))) throw AppError.notFound('Service not found');
  res.json({ success: true, data: null });
}

/* ============================== PORTFOLIO =============================== */

export async function listPortfolio(req: Request, res: Response): Promise<void> {
  res.json({ success: true, data: await svc(req).portfolio.list(isAdmin(req)) });
}
export async function getPortfolio(req: Request, res: Response): Promise<void> {
  const s = svc(req);
  const key = param(req, 'slug') || param(req, 'id');
  const found = (await s.portfolio.findBySlug(key)) ?? (await s.portfolio.findById(key));
  if (!found) throw AppError.notFound('Case study not found');
  if (!found.published && !isAdmin(req)) throw AppError.notFound('Case study not found');
  res.json({ success: true, data: found });
}
export async function createPortfolio(req: Request, res: Response): Promise<void> {
  const s = svc(req);
  const body = req.body as Record<string, unknown>;
  const slug = (body.slug as string | undefined) ?? (await s.uniquePortfolioSlug(String(body.title)));
  const created = await s.portfolio.create({ ...body, slug } as never);
  res.status(201).json({ success: true, data: created });
}
export async function updatePortfolio(req: Request, res: Response): Promise<void> {
  const updated = await svc(req).portfolio.update(id(req), req.body);
  if (!updated) throw AppError.notFound('Case study not found');
  res.json({ success: true, data: updated });
}
export async function deletePortfolio(req: Request, res: Response): Promise<void> {
  if (!(await svc(req).portfolio.delete(id(req)))) throw AppError.notFound('Case study not found');
  res.json({ success: true, data: null });
}

/* ============================= TESTIMONIALS ============================= */

export async function listTestimonials(req: Request, res: Response): Promise<void> {
  res.json({ success: true, data: await svc(req).testimonials.list(isAdmin(req)) });
}
export async function getTestimonial(req: Request, res: Response): Promise<void> {
  const found = await svc(req).testimonials.findById(id(req));
  if (!found) throw AppError.notFound('Testimonial not found');
  res.json({ success: true, data: found });
}
export async function createTestimonial(req: Request, res: Response): Promise<void> {
  const created = await svc(req).testimonials.create(req.body);
  res.status(201).json({ success: true, data: created });
}
export async function updateTestimonial(req: Request, res: Response): Promise<void> {
  const updated = await svc(req).testimonials.update(id(req), req.body);
  if (!updated) throw AppError.notFound('Testimonial not found');
  res.json({ success: true, data: updated });
}
export async function deleteTestimonial(req: Request, res: Response): Promise<void> {
  if (!(await svc(req).testimonials.delete(id(req)))) throw AppError.notFound('Testimonial not found');
  res.json({ success: true, data: null });
}

/* ================================= TEAM ================================= */

export async function listTeam(req: Request, res: Response): Promise<void> {
  res.json({ success: true, data: await svc(req).team.list(isAdmin(req)) });
}
export async function getTeamMember(req: Request, res: Response): Promise<void> {
  const found = await svc(req).team.findById(id(req));
  if (!found) throw AppError.notFound('Team member not found');
  res.json({ success: true, data: found });
}
export async function createTeamMember(req: Request, res: Response): Promise<void> {
  const created = await svc(req).team.create(req.body);
  res.status(201).json({ success: true, data: created });
}
export async function updateTeamMember(req: Request, res: Response): Promise<void> {
  const updated = await svc(req).team.update(id(req), req.body);
  if (!updated) throw AppError.notFound('Team member not found');
  res.json({ success: true, data: updated });
}
export async function deleteTeamMember(req: Request, res: Response): Promise<void> {
  if (!(await svc(req).team.delete(id(req)))) throw AppError.notFound('Team member not found');
  res.json({ success: true, data: null });
}

/* ================================= POSTS ================================ */

export async function listPosts(req: Request, res: Response): Promise<void> {
  res.json({ success: true, data: await svc(req).posts.list(isAdmin(req)) });
}
export async function getPost(req: Request, res: Response): Promise<void> {
  const key = param(req, 'slug') || param(req, 'id');
  const found = (await svc(req).posts.findBySlug(key, isAdmin(req))) ?? (await svc(req).posts.findById(key));
  if (!found) throw AppError.notFound('Post not found');
  res.json({ success: true, data: found });
}
export async function createPost(req: Request, res: Response): Promise<void> {
  const s = svc(req);
  const body = req.body as Record<string, unknown>;
  const slug = (body.slug as string | undefined) ?? (await s.uniquePostSlug(String(body.title)));
  const created = await s.posts.create({ ...body, slug } as never);
  res.status(201).json({ success: true, data: created });
}
export async function updatePost(req: Request, res: Response): Promise<void> {
  const updated = await svc(req).posts.update(id(req), req.body);
  if (!updated) throw AppError.notFound('Post not found');
  res.json({ success: true, data: updated });
}
export async function deletePost(req: Request, res: Response): Promise<void> {
  if (!(await svc(req).posts.delete(id(req)))) throw AppError.notFound('Post not found');
  res.json({ success: true, data: null });
}

/* ================================= MEDIA ================================ */

export async function listMedia(req: Request, res: Response): Promise<void> {
  const repo = new MediaRepo(req.app.locals.db);
  res.json({ success: true, data: await repo.list() });
}

function isAdmin(req: Request): boolean {
  // admin/editor content routes set req.auth; public routes don't. Public callers see published only.
  return !!req.auth;
}
