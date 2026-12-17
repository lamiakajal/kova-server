import { ObjectId } from 'mongodb';
import { getDatabase } from '../../config/database.js';
import {
  roles,
  sellerStatuses,
  type AuthUser,
  type Role,
  type SellerStatus,
} from '../auth/auth.types.js';

/** Better Auth stores ids as ObjectIds by default; fall back to the raw string otherwise. */
function toDocumentId(id: string) {
  return ObjectId.isValid(id) ? new ObjectId(id) : id;
}

const isRole = (value: unknown): value is Role => roles.includes(value as Role);
const isSellerStatus = (value: unknown): value is SellerStatus =>
  sellerStatuses.includes(value as SellerStatus);

/** Loads the current account state so role, ban and seller status are never read from a stale token. */
export async function findAuthUserById(id: string): Promise<AuthUser | null> {
  const document = await getDatabase()
    .collection('users')
    // The driver's filter type does not model the mixed ObjectId/string ids.
    .findOne({ $or: [{ _id: toDocumentId(id) }, { _id: id }, { id }] } as never);

  if (!document) return null;

  return {
    id,
    email: String(document.email ?? ''),
    name: String(document.name ?? ''),
    role: isRole(document.role) ? document.role : 'user',
    sellerStatus: isSellerStatus(document.sellerStatus) ? document.sellerStatus : null,
    isBanned: document.isBanned === true,
  };
}
