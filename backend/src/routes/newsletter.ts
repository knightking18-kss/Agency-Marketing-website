import { Router } from 'express';
import { validate } from '../middleware/validate.ts';
import { publicLimiter } from '../middleware/rateLimit.ts';
import { honeypot, captchaProtection } from '../middleware/spam.ts';
import { NewsletterSubscribeSchema } from '../validation/auth.ts';
import { subscribe, confirm, unsubscribe } from '../controllers/newsletterController.ts';

export const newsletterRouter = Router();

newsletterRouter.post(
  '/subscribe',
  publicLimiter,
  honeypot,
  captchaProtection,
  validate(NewsletterSubscribeSchema),
  subscribe,
);
// confirmation link from email (GET) — token in query
newsletterRouter.get('/confirm', confirm);
// unsubscribe: one-click POST (RFC 8058 List-Unsubscribe-Post) + GET link
newsletterRouter.post('/unsubscribe', unsubscribe);
newsletterRouter.get('/unsubscribe', unsubscribe);
