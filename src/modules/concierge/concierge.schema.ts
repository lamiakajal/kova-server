import { z } from 'zod';

export const chatRequestSchema = z.object({
  messages: z
    .array(
      z.object({
        role: z.enum(['user', 'assistant']),
        content: z.string().trim().min(1).max(1000),
      }),
    )
    .min(1)
    .max(12)
    .refine((messages) => messages[messages.length - 1]?.role === 'user', {
      message: 'The last message must come from the visitor',
    }),
});
