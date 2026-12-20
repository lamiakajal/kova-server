import { Router } from 'express';
import type { ObjectId, Document } from 'mongodb';
import { z } from 'zod';
import { getDatabase } from '../../config/database.js';
import { AppError } from '../../utils/app-error.js';
import { asyncHandler } from '../../utils/async-handler.js';
import { toObjectId } from '../../utils/object-id.js';
import { authenticate, authorize } from '../auth/auth.guards.js';
import { escapeRegex } from '../listings/listing.query.js';
import { paymentStatuses } from '../orders/order.types.js';

const querySchema = z.object({
  status: z.enum(paymentStatuses).optional(),
  search: z.string().trim().max(100).optional(),
  as: z.enum(['buyer', 'seller']).default('buyer'),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(12),
});

interface HistoryScope {
  buyerId?: ObjectId;
  sellerId?: ObjectId;
}

async function findPayments(
  scope: HistoryScope,
  options: { status?: string; search?: string; page: number; limit: number },
) {
  const orderMatch: Document = {};
  if (scope.buyerId) orderMatch['order.buyerId'] = scope.buyerId;
  if (scope.sellerId) orderMatch['order.sellerId'] = scope.sellerId;

  const paymentMatch: Document = {};
  if (options.status) paymentMatch.status = options.status;
  if (options.search) {
    const pattern = new RegExp(escapeRegex(options.search), 'i');
    paymentMatch.$or = [{ transactionId: pattern }, { 'order.listingSnapshot.title': pattern }];
  }

  const [result] = await getDatabase()
    .collection('payments')
    .aggregate([
      { $lookup: { from: 'orders', localField: 'orderId', foreignField: '_id', as: 'order' } },
      { $unwind: '$order' },
      { $match: { ...orderMatch, ...paymentMatch } },
      {
        $facet: {
          items: [
            { $sort: { createdAt: -1, _id: -1 } },
            { $skip: (options.page - 1) * options.limit },
            { $limit: options.limit },
            {
              $lookup: {
                from: 'users',
                localField: 'order.buyerId',
                foreignField: '_id',
                as: 'buyer',
              },
            },
            { $unwind: { path: '$buyer', preserveNullAndEmptyArrays: true } },
            {
              $lookup: {
                from: 'users',
                localField: 'order.sellerId',
                foreignField: '_id',
                as: 'seller',
              },
            },
            { $unwind: { path: '$seller', preserveNullAndEmptyArrays: true } },
            {
              $project: {
                _id: 0,
                id: { $toString: '$_id' },
                transactionId: 1,
                orderId: { $toString: '$orderId' },
                amount: 1,
                method: { $ifNull: ['$method', null] },
                status: 1,
                createdAt: 1,
                paidAt: { $ifNull: ['$paidAt', null] },
                listingTitle: '$order.listingSnapshot.title',
                buyer: { id: { $toString: '$buyer._id' }, name: '$buyer.name' },
                seller: {
                  id: { $toString: '$seller._id' },
                  name: { $ifNull: ['$seller.businessName', '$seller.name'] },
                },
              },
            },
          ],
          total: [{ $count: 'count' }],
          totals: [
            {
              $group: {
                _id: '$status',
                amount: { $sum: '$amount' },
                count: { $sum: 1 },
              },
            },
          ],
        },
      },
    ])
    .toArray();

  const total: number = result?.total?.[0]?.count ?? 0;
  const byStatus: Record<string, { amount: number; count: number }> = {};
  for (const row of (result?.totals ?? []) as { _id: string; amount: number; count: number }[]) {
    byStatus[row._id] = { amount: row.amount, count: row.count };
  }

  return {
    items: result?.items ?? [],
    pagination: {
      page: options.page,
      limit: options.limit,
      total,
      totalPages: Math.ceil(total / options.limit),
    },
    summary: {
      paid: byStatus.paid?.amount ?? 0,
      refunded: byStatus.refunded?.amount ?? 0,
      pending: byStatus.pending?.count ?? 0,
    },
  };
}

/** A buyer's or seller's own payment history. */
export const paymentHistoryRouter = Router();
paymentHistoryRouter.get(
  '/mine',
  authenticate,
  authorize('user', 'seller'),
  asyncHandler(async (req, res) => {
    if (!req.auth) throw AppError.unauthorized();
    const { as, ...options } = querySchema.parse(req.query);
    const me = toObjectId(req.auth.id);

    if (as === 'seller' && !(req.auth.role === 'seller' && req.auth.sellerStatus === 'approved')) {
      throw AppError.forbidden('Seller account required');
    }

    res.json({
      success: true,
      data: await findPayments(as === 'seller' ? { sellerId: me } : { buyerId: me }, options),
    });
  }),
);

/** Every transaction on the platform. */
export const adminTransactionRouter = Router();
adminTransactionRouter.get(
  '/',
  authenticate,
  authorize('admin'),
  asyncHandler(async (req, res) => {
    const { status, search, page, limit } = querySchema.parse(req.query);
    res.json({ success: true, data: await findPayments({}, { status, search, page, limit }) });
  }),
);
