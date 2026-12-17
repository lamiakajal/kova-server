import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import type { NextFunction, Request, Response } from 'express';
import type { AuthUser } from '../modules/auth/auth.types.js';
import { AppError } from '../utils/app-error.js';
import { assertOwnerOrAdmin } from '../utils/ownership.js';
import { createAuthMiddleware } from './auth.middleware.js';

const baseUser: AuthUser = {
  id: 'user-1',
  email: 'buyer@example.com',
  name: 'Buyer',
  role: 'user',
  sellerStatus: null,
  isBanned: false,
};

function buildMiddleware(user: AuthUser | null, tokenIsValid = true) {
  return createAuthMiddleware({
    verifyToken: async (token) => {
      if (!tokenIsValid || token !== 'good-token') throw new Error('bad token');
      return 'user-1';
    },
    findUserById: async () => user,
  });
}

function run(
  handler: (req: Request, res: Response, next: NextFunction) => unknown,
  req: Partial<Request>,
) {
  return new Promise<unknown>((resolve) => {
    const next: NextFunction = (error?: unknown) => resolve(error);
    void handler(req as Request, {} as Response, next);
  });
}

const withToken = (token?: string): Partial<Request> => ({
  headers: token ? { authorization: `Bearer ${token}` } : {},
});

describe('authenticate', () => {
  it('rejects requests without a token', async () => {
    const { authenticate } = buildMiddleware(baseUser);
    const error = await run(authenticate, withToken());
    assert.ok(error instanceof AppError);
    assert.equal(error.statusCode, 401);
  });

  it('rejects an invalid token', async () => {
    const { authenticate } = buildMiddleware(baseUser);
    const error = await run(authenticate, withToken('forged'));
    assert.ok(error instanceof AppError);
    assert.equal(error.statusCode, 401);
  });

  it('rejects tokens for accounts that no longer exist', async () => {
    const { authenticate } = buildMiddleware(null);
    const error = await run(authenticate, withToken('good-token'));
    assert.ok(error instanceof AppError);
    assert.equal(error.statusCode, 401);
  });

  it('blocks banned accounts', async () => {
    const { authenticate } = buildMiddleware({ ...baseUser, isBanned: true });
    const error = await run(authenticate, withToken('good-token'));
    assert.ok(error instanceof AppError);
    assert.equal(error.statusCode, 403);
  });

  it('attaches the current account on success', async () => {
    const { authenticate } = buildMiddleware(baseUser);
    const req = withToken('good-token');
    const error = await run(authenticate, req);
    assert.equal(error, undefined);
    assert.equal(req.auth?.id, 'user-1');
  });
});

describe('authorize', () => {
  const { authorize } = buildMiddleware(baseUser);

  it('allows a listed role', async () => {
    const error = await run(authorize('user', 'seller'), { auth: baseUser });
    assert.equal(error, undefined);
  });

  it('forbids an unlisted role', async () => {
    const error = await run(authorize('admin'), { auth: baseUser });
    assert.ok(error instanceof AppError);
    assert.equal(error.statusCode, 403);
  });

  it('requires authentication first', async () => {
    const error = await run(authorize('admin'), {});
    assert.ok(error instanceof AppError);
    assert.equal(error.statusCode, 401);
  });
});

describe('requireApprovedSeller', () => {
  const { requireApprovedSeller } = buildMiddleware(baseUser);

  it('blocks pending sellers', async () => {
    const pending: AuthUser = { ...baseUser, role: 'seller', sellerStatus: 'pending' };
    const error = await run(requireApprovedSeller, { auth: pending });
    assert.ok(error instanceof AppError);
    assert.equal(error.statusCode, 403);
  });

  it('blocks buyers', async () => {
    const error = await run(requireApprovedSeller, { auth: baseUser });
    assert.ok(error instanceof AppError);
    assert.equal(error.statusCode, 403);
  });

  it('allows approved sellers', async () => {
    const approved: AuthUser = { ...baseUser, role: 'seller', sellerStatus: 'approved' };
    const error = await run(requireApprovedSeller, { auth: approved });
    assert.equal(error, undefined);
  });
});

describe('assertOwnerOrAdmin', () => {
  it('lets owners and admins through', () => {
    assert.doesNotThrow(() => assertOwnerOrAdmin(baseUser, 'user-1'));
    assert.doesNotThrow(() =>
      assertOwnerOrAdmin({ ...baseUser, id: 'a', role: 'admin' }, 'user-1'),
    );
  });

  it("blocks access to another account's resources", () => {
    assert.throws(() => assertOwnerOrAdmin(baseUser, 'someone-else'), AppError);
  });
});
