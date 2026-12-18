import { ObjectId, type Document } from 'mongodb';
import { getDatabase } from '../../config/database.js';
import { AppError } from '../../utils/app-error.js';
import { createNotification } from '../notifications/notification.repository.js';
import { maskName, roundRating } from './review.format.js';

const reviews = () => getDatabase().collection('reviews');
const orders = () => getDatabase().collection('orders');

export interface ReviewInput {
  orderId: string;
  rating: number;
  comment?: string;
}

/** A buyer can review a delivered order exactly once. */
export async function createReview(reviewerId: ObjectId, input: ReviewInput) {
  const order = await orders().findOne({ _id: new ObjectId(input.orderId), buyerId: reviewerId });
  if (!order) throw AppError.notFound('Order not found');
  if (order.status !== 'delivered') {
    throw AppError.conflict('You can only review an order after it has been delivered');
  }

  try {
    const result = await reviews().insertOne({
      orderId: order._id,
      reviewerId,
      sellerId: order.sellerId,
      listingId: order.listingId,
      rating: input.rating,
      comment: input.comment ?? '',
      createdAt: new Date(),
    });

    await createNotification({
      userId: order.sellerId as ObjectId,
      type: 'review_received',
      title: `You received a ${input.rating}-star review`,
      message: `A buyer reviewed "${order.listingSnapshot?.title}".`,
      link: '/dashboard/seller/sales',
    });

    return result.insertedId.toString();
  } catch (error) {
    // The unique index on orderId is the final guard against duplicate reviews.
    if ((error as { code?: number }).code === 11000) {
      throw AppError.conflict('You have already reviewed this order');
    }
    throw error;
  }
}

async function paginate(pipeline: Document[], page: number, limit: number) {
  const [result] = await reviews()
    .aggregate([
      ...pipeline,
      {
        $facet: {
          items: [
            { $sort: { createdAt: -1, _id: -1 } },
            { $skip: (page - 1) * limit },
            { $limit: limit },
          ],
          total: [{ $count: 'count' }],
        },
      },
    ])
    .toArray();

  const total: number = result?.total?.[0]?.count ?? 0;
  return {
    items: (result?.items ?? []) as Document[],
    pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
  };
}

const joinStages: Document[] = [
  { $lookup: { from: 'users', localField: 'reviewerId', foreignField: '_id', as: 'reviewer' } },
  { $unwind: { path: '$reviewer', preserveNullAndEmptyArrays: true } },
  { $lookup: { from: 'orders', localField: 'orderId', foreignField: '_id', as: 'order' } },
  { $unwind: { path: '$order', preserveNullAndEmptyArrays: true } },
];

/** Reviews written by one buyer, with the item they bought. */
export async function listMyReviews(reviewerId: ObjectId, page: number, limit: number) {
  const data = await paginate([{ $match: { reviewerId } }], page, limit);

  const items = await reviews()
    .aggregate([
      { $match: { _id: { $in: data.items.map((item) => item._id as ObjectId) } } },
      { $sort: { createdAt: -1, _id: -1 } },
      { $lookup: { from: 'orders', localField: 'orderId', foreignField: '_id', as: 'order' } },
      { $unwind: { path: '$order', preserveNullAndEmptyArrays: true } },
      {
        $project: {
          _id: 0,
          id: { $toString: '$_id' },
          rating: 1,
          comment: 1,
          createdAt: 1,
          orderId: { $toString: '$orderId' },
          listing: {
            id: { $toString: '$listingId' },
            title: '$order.listingSnapshot.title',
            image: { $ifNull: ['$order.listingSnapshot.image', null] },
          },
        },
      },
    ])
    .toArray();

  return { items, pagination: data.pagination };
}

/** Public reviews for a seller, with reviewer names shortened. */
export async function listSellerReviews(sellerId: ObjectId, page: number, limit: number) {
  const data = await paginate([{ $match: { sellerId } }], page, limit);

  const rows = await reviews()
    .aggregate([
      { $match: { _id: { $in: data.items.map((item) => item._id as ObjectId) } } },
      { $sort: { createdAt: -1, _id: -1 } },
      ...joinStages,
      {
        $project: {
          _id: 0,
          id: { $toString: '$_id' },
          rating: 1,
          comment: 1,
          createdAt: 1,
          reviewerName: '$reviewer.name',
          listingTitle: '$order.listingSnapshot.title',
        },
      },
    ])
    .toArray();

  return {
    items: rows.map(({ reviewerName, ...rest }) => ({ ...rest, reviewer: maskName(reviewerName) })),
    pagination: data.pagination,
  };
}

export async function getSellerRating(sellerId: ObjectId) {
  const [row] = await reviews()
    .aggregate([
      { $match: { sellerId } },
      { $group: { _id: null, total: { $sum: '$rating' }, count: { $sum: 1 } } },
    ])
    .toArray();

  const count: number = row?.count ?? 0;
  return { average: roundRating(row?.total ?? 0, count), count };
}

/** Real, recent, positive reviews with a written comment, for the home page. */
export async function listTestimonials(limit: number) {
  const rows = await reviews()
    .aggregate([
      {
        $match: {
          rating: { $gte: 4 },
          $expr: { $gte: [{ $strLenCP: { $ifNull: ['$comment', ''] } }, 20] },
        },
      },
      { $sort: { createdAt: -1, _id: -1 } },
      { $limit: limit },
      ...joinStages,
      {
        $project: {
          _id: 0,
          id: { $toString: '$_id' },
          rating: 1,
          comment: 1,
          createdAt: 1,
          reviewerName: '$reviewer.name',
          listingTitle: '$order.listingSnapshot.title',
        },
      },
    ])
    .toArray();

  return rows.map(({ reviewerName, ...rest }) => ({ ...rest, reviewer: maskName(reviewerName) }));
}

export async function listReviewsForAdmin(page: number, limit: number, rating?: number) {
  const data = await paginate(rating ? [{ $match: { rating } }] : [], page, limit);

  const rows = await reviews()
    .aggregate([
      { $match: { _id: { $in: data.items.map((item) => item._id as ObjectId) } } },
      { $sort: { createdAt: -1, _id: -1 } },
      ...joinStages,
      { $lookup: { from: 'users', localField: 'sellerId', foreignField: '_id', as: 'seller' } },
      { $unwind: { path: '$seller', preserveNullAndEmptyArrays: true } },
      {
        $project: {
          _id: 0,
          id: { $toString: '$_id' },
          rating: 1,
          comment: 1,
          createdAt: 1,
          reviewer: { id: { $toString: '$reviewer._id' }, name: '$reviewer.name' },
          seller: {
            id: { $toString: '$seller._id' },
            name: { $ifNull: ['$seller.businessName', '$seller.name'] },
          },
          listingTitle: '$order.listingSnapshot.title',
        },
      },
    ])
    .toArray();

  return { items: rows, pagination: data.pagination };
}

export async function deleteReview(id: string): Promise<void> {
  const result = await reviews().deleteOne({ _id: new ObjectId(id) });
  if (result.deletedCount === 0) throw AppError.notFound('Review not found');
}
