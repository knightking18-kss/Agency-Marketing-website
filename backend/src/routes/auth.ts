import { Router } from 'express';
import { validate } from '../middleware/validate.ts';
import { loginLimiter, adminLimiter } from '../middleware/rateLimit.ts';
import { requireAuth, csrfProtection } from '../middleware/auth.ts';
import { LoginSchema, ChangePasswordSchema } from '../validation/auth.ts';
import { login, logout, me, changePassword } from '../controllers/authController.ts';

export const authRouter = Router();

// Login is rate-limited (failed attempts) and not behind existing session.
authRouter.post('/login', loginLimiter, validate(LoginSchema), login);
authRouter.post('/logout', requireAuth, csrfProtection, logout);
authRouter.get('/me', requireAuth, me);
authRouter.post('/password', requireAuth, adminLimiter, csrfProtection, validate(ChangePasswordSchema), changePassword);

