import type { AuthUser } from '../modules/auth/auth.types.js';
import { AppError } from './app-error.js';

/**
 * Ensures the caller owns a resource. Admins may act on any resource.
 * Prevents one account from reading or changing another account's data.
 */
export function assertOwnerOrAdmin(user: AuthUser, ownerId: string): void {
  if (user.role !== 'admin' && user.id !== ownerId) {
    throw AppError.forbidden('You can only access your own resources');
  }
}
