import { Router } from 'express';
import {
  listServices,
  getService,
  listPortfolio,
  getPortfolio,
  listTestimonials,
  getTestimonial,
  listTeam,
  getTeamMember,
  listPosts,
  getPost,
} from '../controllers/contentController.ts';

/** Public read-only content API (published only). */
export const contentRouter = Router();

contentRouter.get('/services', listServices);
contentRouter.get('/services/:slug', getService);
contentRouter.get('/portfolio', listPortfolio);
contentRouter.get('/portfolio/:slug', getPortfolio);
// alias used by frontend wording
contentRouter.get('/case-studies', listPortfolio);
contentRouter.get('/case-studies/:slug', getPortfolio);
contentRouter.get('/testimonials', listTestimonials);
contentRouter.get('/testimonials/:id', getTestimonial);
contentRouter.get('/team', listTeam);
contentRouter.get('/team/:id', getTeamMember);
contentRouter.get('/posts', listPosts);
contentRouter.get('/posts/:slug', getPost);
// alias for blog
contentRouter.get('/blog', listPosts);
contentRouter.get('/blog/:slug', getPost);
