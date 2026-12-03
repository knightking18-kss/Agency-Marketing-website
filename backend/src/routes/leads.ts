import { Router } from 'express';
import { validate } from '../middleware/validate.ts';
import { publicLimiter } from '../middleware/rateLimit.ts';
import { honeypot, captchaProtection } from '../middleware/spam.ts';
import { BrandEnquirySchema, CreatorApplicationSchema, ContactSchema } from '../validation/leads.ts';
import { createBrandEnquiry, createCreatorApplication, createContactLead } from '../controllers/leadController.ts';

export const leadsRouter = Router();

// Public form endpoints. Rate-limited + honeypot + optional CAPTCHA + strict server-side validation.
const guards = [publicLimiter, honeypot, captchaProtection];

// Contact / lead form API
leadsRouter.post('/leads', ...guards, validate(ContactSchema), createContactLead);
leadsRouter.post('/contact', ...guards, validate(ContactSchema), createContactLead);

// Backwards-compatible aliases for the existing frontend (payloads unchanged).
leadsRouter.post('/brand-enquiries', ...guards, validate(BrandEnquirySchema), createBrandEnquiry);
leadsRouter.post('/creator-applications', ...guards, validate(CreatorApplicationSchema), createCreatorApplication);
