import { Router } from 'express';
import { validate } from '../middleware/validate.ts';
import { publicLimiter } from '../middleware/rateLimit.ts';
import { AnalyticsEventSchema } from '../validation/auth.ts';
import { trackEvent } from '../controllers/analyticsController.ts';

export const analyticsRouter = Router();

analyticsRouter.post('/events', publicLimiter, validate(AnalyticsEventSchema), trackEvent);
