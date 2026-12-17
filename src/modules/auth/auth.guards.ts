import { createAuthMiddleware } from '../../middlewares/auth.middleware.js';
import { findAuthUserById } from '../users/user.repository.js';
import { verifyAccessToken } from './token.service.js';

/** Application-wide guards wired to the real token verifier and user store. */
export const { authenticate, authorize, requireApprovedSeller } = createAuthMiddleware({
  verifyToken: verifyAccessToken,
  findUserById: findAuthUserById,
});
