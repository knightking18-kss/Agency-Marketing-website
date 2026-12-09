import { z } from 'zod';

const optStr = (max: number) => z.string().trim().max(max).nullable().optional();
const boolish = z.preprocess((v) => v === true || v === 1 || v === '1' || v === 'true', z.boolean()).optional();
const slug = z
  .string()
  .trim()
  .toLowerCase()
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'Invalid slug')
  .max(80);

// services
export const ServiceInputSchema = z.object({
  slug: slug.optional(),
  title: z.string().trim().min(1).max(200),
  description: z.string().trim().min(1).max(2000),
  icon: optStr(200),
  position: z.coerce.number().int().optional(),
  published: boolish,
});
export const ServiceUpdateSchema = ServiceInputSchema.partial();

// portfolio
export const PortfolioInputSchema = z.object({
  slug: slug.optional(),
  title: z.string().trim().min(1).max(200),
  brand: optStr(200),
  category: optStr(120),
  summary: optStr(2000),
  body: optStr(50_000),
  imageUrl: optStr(2048),
  imageAlt: optStr(500),
  results: z.array(z.string().max(500)).max(50).optional(),
  position: z.coerce.number().int().optional(),
  published: boolish,
});
export const PortfolioUpdateSchema = PortfolioInputSchema.partial();

// testimonials
export const TestimonialInputSchema = z.object({
  authorName: z.string().trim().min(1).max(200),
  authorRole: optStr(200),
  authorCompany: optStr(200),
  quote: z.string().trim().min(1).max(5000),
  avatarUrl: optStr(2048),
  rating: z.coerce.number().int().min(1).max(5).nullable().optional(),
  position: z.coerce.number().int().optional(),
  published: boolish,
});
export const TestimonialUpdateSchema = TestimonialInputSchema.partial();

// team
export const TeamInputSchema = z.object({
  name: z.string().trim().min(1).max(200),
  role: optStr(200),
  bio: optStr(5000),
  photoUrl: optStr(2048),
  email: z
    .email()
    .max(254)
    .nullable()
    .optional()
    .or(z.literal(''))
    .transform((s) => (s ? s : null)),
  position: z.coerce.number().int().optional(),
  published: boolish,
});
export const TeamUpdateSchema = TeamInputSchema.partial();

// posts
export const PostInputSchema = z.object({
  slug: slug.optional(),
  title: z.string().trim().min(1).max(300),
  excerpt: optStr(2000),
  body: optStr(100_000),
  coverImageUrl: optStr(2048),
  authorName: optStr(200),
  status: z.enum(['draft', 'published']).optional(),
  publishedAt: z.string().nullable().optional(),
});
export const PostUpdateSchema = PostInputSchema.partial();

export const IdParamSchema = z.object({ id: z.string().min(1).max(100) });
export const SlugParamSchema = z.object({ slug: z.string().min(1).max(200) });
