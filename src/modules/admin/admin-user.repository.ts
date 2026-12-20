import { ObjectId, type Document, type Filter } from 'mongodb';
import { getDatabase } from '../../config/database.js';
import { AppError } from '../../utils/app-error.js';
import { escapeRegex } from '../listings/listing.query.js';
import { PUBLIC_LISTING_STATUSES } from '../listings/listing.types.js';
import { createNotification } from '../notifications/notification.repository.js';
import { findBuyerOrders, findSellerOrders } from '../orders/order.repository.js';

const users = () => getDatabase().collection('users');
const listings = () => getDatabase().collection('listings');

interface ListOptions {
  role?: 'user' | 'seller';
  sellerStatus?: 'pending' | 'approved' | 'rejected';
  banned?: boolean;
  search?: string;
  page: number;
  limit: number;
}

/** Accounts for the admin tables, with activity counts joined in. Passwords never leave the database. */
export async function listAccounts({
  role,
  sellerStatus,
  banned,
  search,
  page,
  limit,
}: ListOptions) {
  const match: Filter<Document> = { role: role ?? { $in: ['user', 'seller'] } };
  if (sellerStatus) match.sellerStatus = sellerStatus;
  if (banned !== undefined) match.isBanned = banned ? true : { $ne: true };
  if (search) {
    const pattern = new RegExp(escapeRegex(search), 'i');
    match.$or = [{ name: pattern }, { email: pattern }];
  }

  const [result] = await users()
    .aggregate([
      { $match: match },
      {
        $facet: {
          items: [
            { $sort: { createdAt: -1, _id: -1 } },
            { $skip: (page - 1) * limit },
            { $limit: limit },
            {
              $lookup: {
                from: 'orders',
                let: { id: '$_id' },
                pipeline: [
                  {
                    $match: {
                      $expr: { $eq: ['$buyerId', '$$id'] },
                      paymentStatus: { $in: ['paid', 'refunded'] },
                    },
                  },
                  { $count: 'count' },
                ],
                as: 'purchases',
              },
            },
            {
              $lookup: {
                from: 'listings',
                let: { id: '$_id' },
                pipeline: [
                  {
                    $match: {
                      $expr: { $eq: ['$sellerId', '$$id'] },
                      status: { $nin: ['removed'] },
                    },
                  },
                  { $count: 'count' },
                ],
                as: 'listingCounts',
              },
            },
            {
              $lookup: {
                from: 'orders',
                let: { id: '$_id' },
                pipeline: [
                  { $match: { $expr: { $eq: ['$sellerId', '$$id'] }, paymentStatus: 'paid' } },
                  { $group: { _id: null, sales: { $sum: 1 }, revenue: { $sum: '$amount' } } },
                ],
                as: 'salesTotals',
              },
            },
            {
              $project: {
                _id: 0,
                id: { $toString: '$_id' },
                name: 1,
                email: 1,
                image: { $ifNull: ['$image', null] },
                role: 1,
                sellerStatus: { $ifNull: ['$sellerStatus', null] },
                businessName: { $ifNull: ['$businessName', null] },
                isBanned: { $eq: ['$isBanned', true] },
                createdAt: 1,
                purchases: { $ifNull: [{ $arrayElemAt: ['$purchases.count', 0] }, 0] },
                listings: { $ifNull: [{ $arrayElemAt: ['$listingCounts.count', 0] }, 0] },
                sales: { $ifNull: [{ $arrayElemAt: ['$salesTotals.sales', 0] }, 0] },
                revenue: { $ifNull: [{ $arrayElemAt: ['$salesTotals.revenue', 0] }, 0] },
              },
            },
          ],
          total: [{ $count: 'count' }],
        },
      },
    ])
    .toArray();

  const total: number = result?.total?.[0]?.count ?? 0;
  return {
    items: result?.items ?? [],
    pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
  };
}

export async function getAccountDetails(id: string) {
  const account = await users().findOne({ _id: new ObjectId(id) });
  if (!account || account.role === 'admin') throw AppError.notFound('Account not found');

  const accountId = account._id as ObjectId;
  const [purchases, sales, listingCount] = await Promise.all([
    findBuyerOrders(accountId, { page: 1, limit: 8 }),
    account.role === 'seller' ? findSellerOrders(accountId, { page: 1, limit: 8 }) : null,
    listings().countDocuments({ sellerId: accountId, status: { $ne: 'removed' } }),
  ]);

  return {
    user: {
      id,
      name: account.name as string,
      email: account.email as string,
      image: (account.image as string | null) ?? null,
      phone: (account.phone as string | null) ?? null,
      address: (account.address as string | null) ?? null,
      role: account.role as string,
      sellerStatus: (account.sellerStatus as string | null) ?? null,
      businessName: (account.businessName as string | null) ?? null,
      isBanned: account.isBanned === true,
      createdAt: account.createdAt as Date,
    },
    listingCount,
    purchases: purchases.items,
    sales: sales?.items ?? [],
  };
}

/**
 * Bans or restores an account. A banned seller's live listings are hidden, and come back on restore.
 * Administrators cannot be banned, and nobody can ban themselves.
 */
export async function setBanned(adminId: string, id: string, banned: boolean) {
  if (adminId === id) throw AppError.badRequest('You cannot change your own account');

  const target = await users().findOne({ _id: new ObjectId(id) });
  if (!target) throw AppError.notFound('Account not found');
  if (target.role === 'admin') throw AppError.forbidden('Administrator accounts cannot be banned');

  await users().updateOne(
    { _id: target._id },
    { $set: { isBanned: banned, updatedAt: new Date() } },
  );

  if (target.role === 'seller') {
    const now = new Date();
    if (banned) {
      await listings().updateMany(
        { sellerId: target._id, status: { $in: PUBLIC_LISTING_STATUSES } },
        { $set: { status: 'suspended', isFeatured: false, updatedAt: now } },
      );
    } else {
      await listings().updateMany(
        { sellerId: target._id, status: 'suspended' },
        { $set: { status: 'approved', updatedAt: now } },
      );
    }
  }
}

/** Gives an existing buyer seller access straight away, recording it for the audit trail. */
export async function promoteToSeller(adminId: string, id: string) {
  const target = await users().findOne({ _id: new ObjectId(id) });
  if (!target) throw AppError.notFound('Account not found');
  if (target.role === 'admin') throw AppError.forbidden();
  if (target.role === 'seller' && target.sellerStatus === 'approved') {
    throw AppError.conflict('This account is already an approved seller');
  }

  const now = new Date();
  await users().updateOne(
    { _id: target._id },
    { $set: { role: 'seller', sellerStatus: 'approved', updatedAt: now } },
  );

  await getDatabase()
    .collection('sellerApplications')
    .insertOne({
      userId: target._id,
      businessName: target.businessName ?? target.name,
      businessDescription: target.businessDescription ?? '',
      nidOrDocument: null,
      source: 'admin',
      status: 'approved',
      reviewedBy: new ObjectId(adminId),
      reviewedAt: now,
      note: 'Promoted by an administrator',
      createdAt: now,
    });

  await createNotification({
    userId: target._id,
    type: 'seller_approved',
    title: 'You are now a seller',
    message: 'An administrator approved your account. You can create listings now.',
    link: '/dashboard/seller',
  });
}
