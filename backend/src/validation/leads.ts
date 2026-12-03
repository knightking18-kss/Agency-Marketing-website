import { z } from 'zod';

const email = z
  .email()
  .max(254)
  .transform((s) => s.trim().toLowerCase());
const trimmed = (max: number) => z.string().trim().min(1).max(max);
const optionalTrimmed = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .optional()
    .or(z.literal(''))
    .transform((s) => (s ? s : undefined));

// ---- public form schemas ----

export const BrandEnquirySchema = z.object({
  company: trimmed(200),
  email,
  campaignType: trimmed(120),
  budget: trimmed(120),
  brief: trimmed(5000),
  captchaToken: z.string().optional(),
});

export const CreatorApplicationSchema = z.object({
  name: trimmed(200),
  instagram: trimmed(120),
  followers: z.union([z.string().trim().min(1).max(40), z.number()]).transform((v) => String(v)),
  category: trimmed(120),
  city: trimmed(120),
  email,
  phone: trimmed(60),
  portfolio: z
    .string()
    .trim()
    .url()
    .max(2048)
    .or(z.literal(''))
    .optional()
    .transform((s) => (s ? s : undefined)),
  captchaToken: z.string().optional(),
});

export const ContactSchema = z.object({
  name: trimmed(200),
  email,
  message: trimmed(5000),
  company: optionalTrimmed(200),
  phone: optionalTrimmed(60),
  captchaToken: z.string().optional(),
});

// ---- admin lead schema ----

export const LEAD_STATUSES = ['new', 'contacted', 'qualified', 'won', 'lost', 'spam'] as const;
export const UpdateLeadStatusSchema = z.object({ status: z.enum(LEAD_STATUSES) });

export const LeadFilterSchema = z.object({
  status: z.enum(LEAD_STATUSES).optional(),
  source: z.enum(['brand_enquiry', 'creator_application', 'contact']).optional(),
  search: z.string().trim().max(200).optional(),
  from: z.string().optional(),
  to: z.string().optional(),
  page: z.coerce.number().int().min(1).optional(),
  pageSize: z.coerce.number().int().min(1).max(100).optional(),
  sort: z.enum(['created_at', 'updated_at', 'email', 'status']).optional(),
  order: z.enum(['asc', 'desc']).optional(),
});

export type BrandEnquiry = z.infer<typeof BrandEnquirySchema>;
export type CreatorApplication = z.infer<typeof CreatorApplicationSchema>;
export type ContactInput = z.infer<typeof ContactSchema>;
