import { z } from 'zod';

export const contactSchema = z.object({
  name: z.string().trim().min(2, 'Enter your name').max(80),
  email: z.email('Enter a valid email address').max(120),
  subject: z.string().trim().min(3, 'Enter a subject').max(120),
  message: z.string().trim().min(10, 'Please write at least 10 characters').max(2000),
  // Hidden field real visitors never fill in. Bots usually do.
  website: z.string().max(200).optional(),
});

export const listMessagesQuerySchema = z.object({
  status: z.enum(['new', 'read']).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(12),
});

export const messageStatusSchema = z.object({ status: z.enum(['new', 'read']) });
