import type { RequestHandler } from 'express';
import { AppError } from '../utils/app-error.js';

interface RateLimitOptions {
  windowMs: number;
  max: number;
  message?: string;
}

/**
 * Small in-memory limiter, enough to stop a single client from hammering paid endpoints.
 * Counters live per server instance, which is fine for a single deployment.
 */
export function createRateLimiter({ windowMs, max, message }: RateLimitOptions): RequestHandler {
  const hits = new Map<string, { count: number; resetAt: number }>();

  // Drop expired entries now and then so the map cannot grow without bound.
  setInterval(() => {
    const now = Date.now();
    for (const [key, entry] of hits) if (entry.resetAt <= now) hits.delete(key);
  }, windowMs).unref();

  return (req, res, next) => {
    const key = req.ip ?? 'unknown';
    const now = Date.now();
    const entry = hits.get(key);

    if (!entry || entry.resetAt <= now) {
      hits.set(key, { count: 1, resetAt: now + windowMs });
      return next();
    }

    entry.count += 1;
    if (entry.count > max) {
      res.setHeader('Retry-After', String(Math.ceil((entry.resetAt - now) / 1000)));
      return next(
        new AppError(429, message ?? 'Too many requests. Please slow down.', 'RATE_LIMITED'),
      );
    }

    next();
  };
}
