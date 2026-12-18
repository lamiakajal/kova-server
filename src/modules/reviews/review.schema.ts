import { z } from 'zod';

export const createReviewSchema = z.object({
  orderId: z.string().regex(/^[a-f\d]{24}$/i, 'Invalid order'),
  rating: z.coerce.number().int().min(1, 'Choose a rating').max(5),
  comment: z
    .string()
    .trim()
    .max(1000, 'Keep your review under 1000 characters')
    .optional()
    .transform((value) => value || undefined),
});

export const listReviewsQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(10),
});

export const testimonialsQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(12).default(6),
});

export const adminReviewsQuerySchema = listReviewsQuerySchema.extend({
  rating: z.coerce.number().int().min(1).max(5).optional(),
});
