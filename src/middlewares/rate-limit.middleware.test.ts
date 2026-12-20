import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import type { NextFunction, Request, Response } from 'express';
import { AppError } from '../utils/app-error.js';
import { createRateLimiter } from './rate-limit.middleware.js';

function hit(limiter: ReturnType<typeof createRateLimiter>, ip: string) {
  return new Promise<unknown>((resolve) => {
    const res = { setHeader: () => undefined } as unknown as Response;
    limiter({ ip } as Request, res, ((error?: unknown) => resolve(error)) as NextFunction);
  });
}

describe('createRateLimiter', () => {
  it('allows requests up to the limit and then blocks them', async () => {
    const limiter = createRateLimiter({ windowMs: 60_000, max: 2 });
    assert.equal(await hit(limiter, '1.1.1.1'), undefined);
    assert.equal(await hit(limiter, '1.1.1.1'), undefined);
    const blocked = await hit(limiter, '1.1.1.1');
    assert.ok(blocked instanceof AppError);
    assert.equal(blocked.statusCode, 429);
  });

  it('counts each client separately', async () => {
    const limiter = createRateLimiter({ windowMs: 60_000, max: 1 });
    assert.equal(await hit(limiter, '1.1.1.1'), undefined);
    assert.equal(await hit(limiter, '2.2.2.2'), undefined);
  });

  it('starts a fresh window after the old one expires', async () => {
    const limiter = createRateLimiter({ windowMs: 20, max: 1 });
    assert.equal(await hit(limiter, '3.3.3.3'), undefined);
    assert.ok((await hit(limiter, '3.3.3.3')) instanceof AppError);
    await new Promise((resolve) => setTimeout(resolve, 30));
    assert.equal(await hit(limiter, '3.3.3.3'), undefined);
  });
});
