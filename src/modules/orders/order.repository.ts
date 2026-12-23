import { ObjectId, type Document, type Filter } from 'mongodb';
import { getDatabase } from '../../config/database.js';
import { AppError } from '../../utils/app-error.js';
import { escapeRegex } from '../listings/listing.query.js';
import type { OrderDto, PaymentStatus, OrderStatus } from './order.types.js';

export const orders = () => getDatabase().collection('orders');
export const payments = () => getDatabase().collection('payments');

/** Joins people and the payment record, and shapes the public order response. */
const orderStages: Document[] = [
  { $lookup: { from: 'users', localField: 'buyerId', foreignField: '_id', as: 'buyer' } },
  { $unwind: { path: '$buyer', preserveNullAndEmptyArrays: true } },
  { $lookup: { from: 'users', localField: 'sellerId', foreignField: '_id', as: 'seller' } },
  { $unwind: { path: '$seller', preserveNullAndEmptyArrays: true } },
  { $lookup: { from: 'payments', localField: '_id', foreignField: 'orderId', as: 'payments' } },
  { $lookup: { from: 'reviews', localField: '_id', foreignField: 'orderId', as: 'reviews' } },
  {
    $project: {
      _id: 0,
      id: { $toString: '$_id' },
      status: 1,
      paymentStatus: 1,
      amount: 1,
      currency: 1,
      createdAt: 1,
      updatedAt: 1,
      shippingAddress: { $ifNull: ['$shippingAddress', null] },
      listing: {
        id: { $toString: '$listingId' },
        title: '$listingSnapshot.title',
        image: { $ifNull: ['$listingSnapshot.image', null] },
        condition: '$listingSnapshot.condition',
        location: '$listingSnapshot.location',
      },
      buyer: {
        $cond: [
          { $ifNull: ['$buyer._id', false] },
          { id: { $toString: '$buyer._id' }, name: '$buyer.name' },
          null,
        ],
      },
      seller: {
        $cond: [
          { $ifNull: ['$seller._id', false] },
          {
            id: { $toString: '$seller._id' },
            name: '$seller.name',
            businessName: { $ifNull: ['$seller.businessName', null] },
          },
          null,
        ],
      },
      payment: {
        $let: {
          vars: { first: { $arrayElemAt: ['$payments', 0] } },
          in: {
            $cond: [
              { $ifNull: ['$$first._id', false] },
              {
                transactionId: '$$first.transactionId',
                method: { $ifNull: ['$$first.method', null] },
              },
              null,
            ],
          },
        },
      },
      timeline: { $ifNull: ['$timeline', []] },
      review: {
        $let: {
          vars: { first: { $arrayElemAt: ['$reviews', 0] } },
          in: {
            $cond: [
              { $ifNull: ['$$first._id', false] },
              {
                rating: '$$first.rating',
                comment: '$$first.comment',
                createdAt: '$$first.createdAt',
              },
              null,
            ],
          },
        },
      },
    },
  },
];

async function paginate(match: Filter<Document>, page: number, limit: number) {
  const [result] = await orders()
    .aggregate([
      { $match: match },
      {
        $facet: {
          items: [
            { $sort: { createdAt: -1, _id: -1 } },
            { $skip: (page - 1) * limit },
            { $limit: limit },
            ...orderStages,
          ],
          total: [{ $count: 'count' }],
        },
      },
    ])
    .toArray();

  const total: number = result?.total?.[0]?.count ?? 0;
  return {
    items: (result?.items ?? []) as OrderDto[],
    pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
  };
}

/** Buyers also see unpaid checkouts so they can resume them. */
export function findBuyerOrders(
  buyerId: ObjectId,
  o: { status?: OrderStatus; page: number; limit: number },
) {
  const match: Filter<Document> = { buyerId };
  if (o.status) match.status = o.status;
  return paginate(match, o.page, o.limit);
}

/** Sellers only see orders that were actually paid. */
export function findSellerOrders(
  sellerId: ObjectId,
  o: { status?: OrderStatus; page: number; limit: number },
) {
  const match: Filter<Document> = { sellerId, paymentStatus: { $in: ['paid', 'refunded'] } };
  if (o.status) match.status = o.status;
  return paginate(match, o.page, o.limit);
}

export async function findAdminOrders(o: {
  status?: OrderStatus;
  paymentStatus?: PaymentStatus;
  search?: string;
  from?: string;
  to?: string;
  page: number;
  limit: number;
}) {
  const match: Filter<Document> = {};
  if (o.status) match.status = o.status;
  if (o.paymentStatus) match.paymentStatus = o.paymentStatus;

  if (o.from || o.to) {
    match.createdAt = {
      ...(o.from && { $gte: new Date(`${o.from}T00:00:00.000Z`) }),
      ...(o.to && { $lte: new Date(`${o.to}T23:59:59.999Z`) }),
    };
  }

  if (o.search) {
    const pattern = new RegExp(escapeRegex(o.search), 'i');
    const or: Filter<Document>[] = [{ 'listingSnapshot.title': pattern }];
    if (/^[a-f\d]{24}$/i.test(o.search)) or.push({ _id: new ObjectId(o.search) });

    // Also match the buyer or the seller by name or email.
    const people = await getDatabase()
      .collection('users')
      .find({ $or: [{ name: pattern }, { email: pattern }] }, { projection: { _id: 1 } })
      .limit(50)
      .toArray();
    if (people.length > 0) {
      const ids = people.map((person) => person._id);
      or.push({ buyerId: { $in: ids } }, { sellerId: { $in: ids } });
    }
    match.$or = or;
  }

  return paginate(match, o.page, o.limit);
}

/** Returns an order the caller is allowed to see, or 404 so ids cannot be probed. */
export async function findOrderForParticipant(
  id: string,
  user: { id: string; role: string },
): Promise<OrderDto> {
  const base: Filter<Document> = { _id: new ObjectId(id) };
  if (user.role !== 'admin') {
    const userId = new ObjectId(user.id);
    base.$or = [
      { buyerId: userId },
      { sellerId: userId, paymentStatus: { $in: ['paid', 'refunded'] } },
    ];
  }

  const [item] = await orders()
    .aggregate([{ $match: base }, ...orderStages])
    .toArray();
  if (!item) throw AppError.notFound('Order not found');
  return item as OrderDto;
}
