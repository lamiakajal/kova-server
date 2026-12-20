import { z } from 'zod';

export const listAccountsQuerySchema = z.object({
  role: z.enum(['user', 'seller']).optional(),
  sellerStatus: z.enum(['pending', 'approved', 'rejected']).optional(),
  banned: z
    .enum(['true', 'false'])
    .optional()
    .transform((value) => (value === undefined ? undefined : value === 'true')),
  search: z.string().trim().max(100).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(12),
});

export const banSchema = z.object({ banned: z.boolean() });
