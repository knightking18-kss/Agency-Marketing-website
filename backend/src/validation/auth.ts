import { z } from 'zod';

export const LoginSchema = z.object({
  email: z
    .email()
    .max(254)
    .transform((s) => s.trim().toLowerCase()),
  password: z.string().min(1).max(200),
});

export const ChangePasswordSchema = z.object({
  currentPassword: z.string().min(1).max(200),
  newPassword: z.string().min(12, 'Password must be at least 12 characters').max(200),
});

export const CreateUserSchema = z.object({
  email: z
    .email()
    .max(254)
    .transform((s) => s.trim().toLowerCase()),
  name: z.string().trim().min(1).max(200),
  password: z.string().min(12, 'Password must be at least 12 characters').max(200),
  role: z.enum(['admin', 'editor']),
});

export const UpdateUserSchema = z.object({
  name: z.string().trim().min(1).max(200).optional(),
  role: z.enum(['admin', 'editor']).optional(),
  disabled: z.boolean().optional(),
  password: z.string().min(12).max(200).optional(),
});

// ---- newsletter ----
export const NewsletterSubscribeSchema = z.object({
  email: z
    .email()
    .max(254)
    .transform((s) => s.trim().toLowerCase()),
  source: z.string().trim().max(120).optional(),
  captchaToken: z.string().optional(),
});

export const TokenQuerySchema = z.object({ token: z.string().min(1).max(512) });

// ---- analytics ----
export const AnalyticsEventSchema = z.object({
  name: z.string().trim().min(1).max(64),
  path: z.string().max(512).optional(),
  props: z.record(z.string(), z.unknown()).optional(),
});
