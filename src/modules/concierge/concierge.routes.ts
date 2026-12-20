import { Router } from 'express';
import { env } from '../../config/env.js';
import { createRateLimiter } from '../../middlewares/rate-limit.middleware.js';
import { AppError } from '../../utils/app-error.js';
import { asyncHandler } from '../../utils/async-handler.js';
import { findActiveCategories } from '../categories/category.repository.js';
import { searchListings } from '../listings/listing.repository.js';
import { chatRequestSchema } from './concierge.schema.js';
import { runConcierge } from './concierge.service.js';
import { createGeminiCaller } from './gemini.client.js';

export const conciergeRouter = Router();

// The endpoint is public, so keep it from being used as a free AI proxy.
const limiter = createRateLimiter({
  windowMs: 60_000,
  max: 15,
  message: 'You are sending messages very quickly. Please wait a moment.',
});

conciergeRouter.post(
  '/chat',
  limiter,
  asyncHandler(async (req, res) => {
    if (!env.GEMINI_API_KEY) {
      throw new AppError(503, 'The assistant is not available right now.', 'AI_UNAVAILABLE');
    }

    const { messages } = chatRequestSchema.parse(req.body);

    const result = await runConcierge(messages, {
      callModel: createGeminiCaller({ apiKey: env.GEMINI_API_KEY, model: env.GEMINI_MODEL }),
      searchListings,
      listCategories: findActiveCategories,
    });

    res.json({ success: true, data: result });
  }),
);
