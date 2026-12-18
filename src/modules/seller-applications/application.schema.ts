import { z } from 'zod';

export const applicationStatuses = ['pending', 'approved', 'rejected'] as const;

export const createApplicationSchema = z.object({
  businessName: z.string().trim().min(2, 'Enter your business name').max(120),
  businessDescription: z
    .string()
    .trim()
    .min(20, 'Describe what you sell in at least 20 characters')
    .max(1000),
  document: z.object({
    // Uploaded as a private asset under the documents folder.
    publicId: z.string().regex(/^kova\/documents\/[\w-]+$/, 'Invalid document reference'),
    format: z.enum(['jpg', 'jpeg', 'png', 'webp', 'pdf']),
  }),
});

export const listApplicationsQuerySchema = z.object({
  status: z.enum(applicationStatuses).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(15),
});

export const decisionSchema = z.object({
  decision: z.enum(['approve', 'reject']),
  note: z.string().trim().max(500).optional(),
});
