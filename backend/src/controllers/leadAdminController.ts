import type { Request, Response } from 'express';
import { LeadRepo, type LeadFilter } from '../repositories/leadRepo.ts';
import { param } from '../middleware/validate.ts';
import { AppError } from '../lib/httpError.ts';
import { toCsv } from '../lib/csv.ts';
import type { LeadStatus } from '../models/index.ts';

function repo(req: Request) {
  return new LeadRepo(req.app.locals.db);
}

export async function listLeads(req: Request, res: Response): Promise<void> {
  const filter = req.query as unknown as LeadFilter;
  const result = await repo(req).list(filter);
  res.json({
    success: true,
    data: result.items,
    meta: { total: result.total, page: result.page, pageSize: result.pageSize, totalPages: result.totalPages },
  });
}

export async function getLead(req: Request, res: Response): Promise<void> {
  const lead = await repo(req).findById(param(req, 'id'));
  if (!lead) throw AppError.notFound('Lead not found');
  res.json({ success: true, data: lead });
}

export async function updateLeadStatus(req: Request, res: Response): Promise<void> {
  const status = (req.body as { status: LeadStatus }).status;
  const updated = await repo(req).updateStatus(param(req, 'id'), status);
  if (!updated) throw AppError.notFound('Lead not found');
  res.json({ success: true, data: updated });
}

export async function exportLeadsCsv(req: Request, res: Response): Promise<void> {
  const filter = req.query as unknown as LeadFilter;
  const leads = await repo(req).listAllForExport(filter);
  const headers = [
    'id',
    'source',
    'status',
    'name',
    'company',
    'email',
    'phone',
    'message',
    'createdAt',
    'updatedAt',
    'data',
  ];
  const rows = leads.map((l) => [
    l.id,
    l.source,
    l.status,
    l.name ?? '',
    l.company ?? '',
    l.email,
    l.phone ?? '',
    l.message ?? '',
    l.createdAt,
    l.updatedAt,
    JSON.stringify(l.data),
  ]);
  const csv = toCsv(headers, rows);
  const filename = `leads-${new Date().toISOString().slice(0, 10)}.csv`;
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.send(csv);
}
