export const roles = ['admin', 'user', 'seller'] as const;
export type Role = (typeof roles)[number];

export const sellerStatuses = ['pending', 'approved', 'rejected'] as const;
export type SellerStatus = (typeof sellerStatuses)[number];

/** The authenticated account attached to a request once a token is verified. */
export interface AuthUser {
  id: string;
  email: string;
  name: string;
  role: Role;
  sellerStatus: SellerStatus | null;
  isBanned: boolean;
}
