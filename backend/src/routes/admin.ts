import { Router } from 'express';
import multer from 'multer';
import { validate, param } from '../middleware/validate.ts';
import { requireAuth, requireRole, requireAdmin, csrfProtection } from '../middleware/auth.ts';
import { adminLimiter } from '../middleware/rateLimit.ts';
import { env } from '../config/env.ts';
import { AppError } from '../lib/httpError.ts';

// content controllers
import * as c from '../controllers/contentController.ts';
// lead admin
import * as leads from '../controllers/leadAdminController.ts';
// users
import * as users from '../controllers/userController.ts';
// media
import { uploadMedia, deleteMedia } from '../controllers/mediaController.ts';
// newsletter
import { listSubscribers } from '../controllers/newsletterController.ts';
// analytics
import { summary as analyticsSummary } from '../controllers/analyticsController.ts';

// schemas
import { UpdateLeadStatusSchema, LeadFilterSchema } from '../validation/leads.ts';
import { CreateUserSchema, UpdateUserSchema } from '../validation/auth.ts';
import {
  ServiceInputSchema,
  ServiceUpdateSchema,
  PortfolioInputSchema,
  PortfolioUpdateSchema,
  TestimonialInputSchema,
  TestimonialUpdateSchema,
  TeamInputSchema,
  TeamUpdateSchema,
  PostInputSchema,
  PostUpdateSchema,
  IdParamSchema,
} from '../validation/content.ts';

export const adminRouter = Router();

// Everything under /api/admin requires auth + CSRF + rate limiting.
adminRouter.use(requireAuth, adminLimiter, csrfProtection);

const editor = requireRole('editor', 'admin');
const admin = requireAdmin;

/* ------------------------------ leads (admin) ------------------------------ */
adminRouter.get('/leads', admin, validate(LeadFilterSchema, 'query'), leads.listLeads);
adminRouter.get('/leads/export.csv', admin, validate(LeadFilterSchema, 'query'), leads.exportLeadsCsv);
adminRouter.get('/leads/:id', admin, validate(IdParamSchema, 'params'), leads.getLead);
adminRouter.patch(
  '/leads/:id',
  admin,
  validate(IdParamSchema, 'params'),
  validate(UpdateLeadStatusSchema),
  leads.updateLeadStatus,
);

/* ------------------------------- users (admin) ------------------------------ */
adminRouter.get('/users', admin, users.listUsers);
adminRouter.post('/users', admin, validate(CreateUserSchema), users.createUser);
adminRouter.patch('/users/:id', admin, validate(UpdateUserSchema), users.updateUser);
adminRouter.delete('/users/:id', admin, users.deleteUser);

/* ------------------------------ content (editor+) -------------------------- */
// services
adminRouter.get('/services', editor, c.listServices);
adminRouter.post('/services', editor, validate(ServiceInputSchema), c.createService);
adminRouter.get('/services/:id', editor, c.getService);
adminRouter.patch('/services/:id', editor, validate(ServiceUpdateSchema), c.updateService);
adminRouter.delete('/services/:id', editor, c.deleteService);

// portfolio / case studies
adminRouter.get('/portfolio', editor, c.listPortfolio);
adminRouter.post('/portfolio', editor, validate(PortfolioInputSchema), c.createPortfolio);
adminRouter.get('/portfolio/:id', editor, c.getPortfolio);
adminRouter.patch('/portfolio/:id', editor, validate(PortfolioUpdateSchema), c.updatePortfolio);
adminRouter.delete('/portfolio/:id', editor, c.deletePortfolio);
adminRouter.get('/case-studies', editor, c.listPortfolio);
adminRouter.post('/case-studies', editor, validate(PortfolioInputSchema), c.createPortfolio);

// testimonials
adminRouter.get('/testimonials', editor, c.listTestimonials);
adminRouter.post('/testimonials', editor, validate(TestimonialInputSchema), c.createTestimonial);
adminRouter.get('/testimonials/:id', editor, c.getTestimonial);
adminRouter.patch('/testimonials/:id', editor, validate(TestimonialUpdateSchema), c.updateTestimonial);
adminRouter.delete('/testimonials/:id', editor, c.deleteTestimonial);

// team
adminRouter.get('/team', editor, c.listTeam);
adminRouter.post('/team', editor, validate(TeamInputSchema), c.createTeamMember);
adminRouter.get('/team/:id', editor, c.getTeamMember);
adminRouter.patch('/team/:id', editor, validate(TeamUpdateSchema), c.updateTeamMember);
adminRouter.delete('/team/:id', editor, c.deleteTeamMember);

// posts / blog
adminRouter.get('/posts', editor, c.listPosts);
adminRouter.post('/posts', editor, validate(PostInputSchema), c.createPost);
adminRouter.get('/posts/:id', editor, c.getPost);
adminRouter.patch('/posts/:id', editor, validate(PostUpdateSchema), c.updatePost);
adminRouter.delete('/posts/:id', editor, c.deletePost);

/* -------------------------------- media ----------------------------------- */
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: env.UPLOAD_MAX_BYTES, files: 1 },
  fileFilter: (_req, file, cb) => {
    if (!['image/jpeg', 'image/png', 'image/webp', 'image/avif', 'image/gif'].includes(file.mimetype)) {
      return cb(new AppError(415, 'UNSUPPORTED_MEDIA_TYPE', `Unsupported file type: ${file.mimetype}`));
    }
    cb(null, true);
  },
});

adminRouter.get('/media', editor, c.listMedia);
adminRouter.post('/media', editor, upload.single('file'), uploadMedia);
adminRouter.delete('/media/:id', editor, deleteMedia);

/* ------------------------------ newsletter -------------------------------- */
adminRouter.get('/newsletter/subscribers', admin, listSubscribers);

/* ------------------------------- analytics -------------------------------- */
adminRouter.get('/analytics/summary', admin, analyticsSummary);

// silence unused
void param;
