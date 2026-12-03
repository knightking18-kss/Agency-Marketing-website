import type { Request, Response } from 'express';
import { sha256 } from '../lib/crypto.ts';
import { env } from '../config/env.ts';
import { LeadService, type LeadInput } from '../services/leadService.ts';
import { honeypotTriggered } from '../middleware/spam.ts';
import type { BrandEnquiry, CreatorApplication, ContactInput } from '../validation/leads.ts';

function ipHash(req: Request): string | null {
  const ip = req.ip;
  if (!ip) return null;
  return sha256(`${env.AUTH_SECRET}:${ip}`);
}

function meta(req: Request) {
  return { ipHash: ipHash(req), userAgent: req.header('user-agent') ?? null };
}

function service(req: Request): LeadService {
  return new LeadService(req.app.locals.db, req.app.locals.mailer);
}

/** Silently accept honeypot submissions without storing anything. */
function okSilent(res: Response): void {
  res.status(201).json({ success: true, data: null });
}

export async function createBrandEnquiry(req: Request, res: Response): Promise<void> {
  if (honeypotTriggered(req)) return okSilent(res);
  const b = req.body as BrandEnquiry;
  const input: LeadInput = {
    source: 'brand_enquiry',
    name: b.company,
    company: b.company,
    email: b.email,
    message: b.brief,
    data: { campaignType: b.campaignType, budget: b.budget, brief: b.brief },
  };
  const lead = await service(req).createLead(input, meta(req));
  res.status(201).json({ success: true, data: lead });
}

export async function createCreatorApplication(req: Request, res: Response): Promise<void> {
  if (honeypotTriggered(req)) return okSilent(res);
  const b = req.body as CreatorApplication;
  const input: LeadInput = {
    source: 'creator_application',
    name: b.name,
    email: b.email,
    phone: b.phone,
    message: b.portfolio ? `Portfolio: ${b.portfolio}` : null,
    data: {
      instagram: b.instagram,
      followers: b.followers,
      category: b.category,
      city: b.city,
      phone: b.phone,
      portfolio: b.portfolio ?? null,
    },
  };
  const lead = await service(req).createLead(input, meta(req));
  res.status(201).json({ success: true, data: lead });
}

export async function createContactLead(req: Request, res: Response): Promise<void> {
  if (honeypotTriggered(req)) return okSilent(res);
  const b = req.body as ContactInput;
  const input: LeadInput = {
    source: 'contact',
    name: b.name,
    company: b.company ?? null,
    email: b.email,
    phone: b.phone ?? null,
    message: b.message,
  };
  const lead = await service(req).createLead(input, meta(req));
  res.status(201).json({ success: true, data: lead });
}

