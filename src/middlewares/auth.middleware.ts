import type { NextFunction, Request, RequestHandler, Response } from 'express';
import type { AuthUser, Role } from '../modules/auth/auth.types.js';
import { AppError } from '../utils/app-error.js';

export interface AuthDependencies {
  /** Validates the token and resolves to the account id it was issued for. */
  verifyToken: (token: string) => Promise<string>;
  /** Loads the current account state from the database. */
  findUserById: (id: string) => Promise<AuthUser | null>;
}

function readBearerToken(req: Request): string | null {
  const header = req.headers.authorization;
  if (!header) return null;

  const [scheme, token] = header.split(' ');
  return scheme?.toLowerCase() === 'bearer' && token ? token : null;
}

export function createAuthMiddleware({ verifyToken, findUserById }: AuthDependencies) {
  /** Requires a valid bearer token and attaches the current account to `req.auth`. */
  const authenticate: RequestHandler = async (req, _res, next) => {
    try {
      const token = readBearerToken(req);
      if (!token) throw AppError.unauthorized('Missing authentication token');

      let userId: string;
      try {
        userId = await verifyToken(token);
      } catch {
        throw AppError.unauthorized('Invalid or expired authentication token');
      }

      const user = await findUserById(userId);
      if (!user) throw AppError.unauthorized('Account no longer exists');
      if (user.isBanned) throw AppError.forbidden('This account has been suspended');

      req.auth = user;
      next();
    } catch (error) {
      next(error);
    }
  };

  /** Allows only the listed roles. Must run after `authenticate`. */
  const authorize =
    (...allowed: Role[]): RequestHandler =>
    (req: Request, _res: Response, next: NextFunction) => {
      if (!req.auth) return next(AppError.unauthorized());
      if (!allowed.includes(req.auth.role)) return next(AppError.forbidden());
      next();
    };

  /** Seller-only APIs: the account must be a seller whose application has been approved. */
  const requireApprovedSeller: RequestHandler = (req, _res, next) => {
    if (!req.auth) return next(AppError.unauthorized());
    if (req.auth.role !== 'seller') return next(AppError.forbidden('Seller account required'));
    if (req.auth.sellerStatus !== 'approved') {
      return next(AppError.forbidden('Your seller application has not been approved yet'));
    }
    next();
  };

  return { authenticate, authorize, requireApprovedSeller };
}
