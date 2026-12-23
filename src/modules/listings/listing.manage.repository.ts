import { ObjectId, type Document, type Filter } from 'mongodb';
import { getDatabase } from '../../config/database.js';
import { AppError } from '../../utils/app-error.js';
import { createNotification } from '../notifications/notification.repository.js';
import { escapeRegex } from './listing.query.js';
import type { ListingInput } from './listing.input.schema.js';
import { detailStages } from './listing.repository.js';
import type { ListingDto } from './listing.types.js';

const listings = () => getDatabase().collection('listings');
const orders = () => getDatabase().collection('orders');

/** Orders that still tie up a listing: anything not cancelled or refunded. */
const hasLiveOrders = async (listingId: ObjectId) =>
  (await orders().countDocuments(
    { listingId, status: { $nin: ['cancelled', 'refunded'] } },
    { limit: 1 },
  )) > 0;

const hasAnyOrders = async (listingId: ObjectId) =>
  (await orders().countDocuments({ listingId }, { limit: 1 })) > 0;

async function assertActiveCategory(categoryId: string) {
  const category = await getDatabase()
    .collection('categories')
    .findOne({ _id: new ObjectId(categoryId), isActive: true }, { projection: { _id: 1 } });
  if (!category) throw AppError.badRequest('Choose a valid category');
}

async function paginate(match: Filter<Document>, sort: Document, page: number, limit: number) {
  const [result] = await listings()
    .aggregate([
      { $match: match },
      {
        $facet: {
          items: [
            { $sort: sort },
            { $skip: (page - 1) * limit },
            { $limit: limit },
            ...detailStages,
          ],
          total: [{ $count: 'count' }],
        },
      },
    ])
    .toArray();

  const total: number = result?.total?.[0]?.count ?? 0;
  return {
    items: (result?.items ?? []) as ListingDto[],
    pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
  };
}

/* ------------------------------ Seller actions ----------------------------- */

export async function createListing(sellerId: ObjectId, input: ListingInput) {
  await assertActiveCategory(input.categoryId);

  const now = new Date();
  const result = await listings().insertOne({
    title: input.title,
    description: input.description,
    images: input.images,
    price: input.price,
    categoryId: new ObjectId(input.categoryId),
    condition: input.condition,
    location: input.location,
    sellerId,
    status: 'pending',
    isFeatured: false,
    views: 0,
    createdAt: now,
    updatedAt: now,
  });

  return result.insertedId.toString();
}

export function findSellerListings(
  sellerId: ObjectId,
  options: { status?: string; page: number; limit: number },
) {
  const match: Filter<Document> = { sellerId, status: { $ne: 'removed' } };
  if (options.status) match.status = options.status;
  return paginate(match, { createdAt: -1, _id: -1 }, options.page, options.limit);
}

export async function findSellerListing(sellerId: ObjectId, id: string) {
  const [item] = await listings()
    .aggregate([
      { $match: { _id: new ObjectId(id), sellerId, status: { $ne: 'removed' } } },
      ...detailStages,
    ])
    .toArray();
  if (!item) throw AppError.notFound('Listing not found');
  return item as ListingDto;
}

export async function updateListing(sellerId: ObjectId, id: string, input: ListingInput) {
  const listingId = new ObjectId(id);
  const current = await listings().findOne({ _id: listingId, sellerId });
  if (!current || current.status === 'removed') throw AppError.notFound('Listing not found');
  if (current.status === 'sold') throw AppError.conflict('A sold listing cannot be edited');

  await assertActiveCategory(input.categoryId);

  const categoryId = new ObjectId(input.categoryId);
  const pricingChanged =
    current.price !== input.price ||
    current.condition !== input.condition ||
    !categoryId.equals(current.categoryId as ObjectId);

  // Buyers have committed to the price, condition and category they saw.
  if (pricingChanged && (await hasLiveOrders(listingId))) {
    throw AppError.conflict(
      'This listing has active orders, so its price, condition and category cannot change',
    );
  }

  await listings().updateOne(
    { _id: listingId, sellerId },
    {
      $set: {
        title: input.title,
        description: input.description,
        images: input.images,
        price: input.price,
        categoryId,
        condition: input.condition,
        location: input.location,
        // Edited listings are reviewed again before going back on the marketplace.
        status: 'pending',
        isFeatured: false,
        updatedAt: new Date(),
      },
      $unset: { rejectionReason: '' },
    },
  );
}

/**
 * Listings that have orders are retired rather than erased, so order history
 * keeps pointing at real data.
 */
export async function deleteListing(
  sellerId: ObjectId,
  id: string,
): Promise<'deleted' | 'archived'> {
  const listingId = new ObjectId(id);
  const current = await listings().findOne({ _id: listingId, sellerId });
  if (!current || current.status === 'removed') throw AppError.notFound('Listing not found');

  if (await hasLiveOrders(listingId)) {
    throw AppError.conflict('This listing has active orders and cannot be deleted yet');
  }

  if (await hasAnyOrders(listingId)) {
    await listings().updateOne(
      { _id: listingId },
      { $set: { status: 'removed', isFeatured: false, updatedAt: new Date() } },
    );
    return 'archived';
  }

  await listings().deleteOne({ _id: listingId });
  return 'deleted';
}

/* ------------------------------ Admin actions ------------------------------ */

export function adminFindListings(options: {
  status?: string;
  search?: string;
  sellerId?: string;
  sort: 'newest' | 'oldest' | 'price_asc' | 'price_desc';
  page: number;
  limit: number;
}) {
  const match: Filter<Document> = { status: { $ne: 'removed' } };
  if (options.status) match.status = options.status;
  if (options.sellerId) match.sellerId = new ObjectId(options.sellerId);
  if (options.search) {
    const pattern = new RegExp(escapeRegex(options.search), 'i');
    match.$or = [{ title: pattern }, { description: pattern }];
  }

  const sorts: Record<string, Document> = {
    newest: { createdAt: -1, _id: -1 },
    oldest: { createdAt: 1, _id: 1 },
    price_asc: { price: 1, _id: -1 },
    price_desc: { price: -1, _id: -1 },
  };

  return paginate(match, sorts[options.sort] ?? sorts.newest!, options.page, options.limit);
}

export async function adminCountListingsByStatus() {
  const rows = await listings()
    .aggregate([
      { $match: { status: { $ne: 'removed' } } },
      { $group: { _id: '$status', count: { $sum: 1 } } },
    ])
    .toArray();
  const counts: Record<string, number> = {};
  for (const row of rows) counts[row._id as string] = row.count;
  return counts;
}

export async function moderateListing(
  id: string,
  status: 'approved' | 'rejected',
  reason?: string,
) {
  const listingId = new ObjectId(id);
  const current = await listings().findOne({ _id: listingId });
  if (!current || current.status === 'removed') throw AppError.notFound('Listing not found');
  if (current.status === 'sold') throw AppError.conflict('A sold listing cannot be moderated');

  await listings().updateOne(
    { _id: listingId },
    {
      $set: {
        status,
        updatedAt: new Date(),
        ...(status === 'rejected' && { isFeatured: false, rejectionReason: reason ?? null }),
      },
      ...(status === 'approved' && { $unset: { rejectionReason: '' } }),
    },
  );

  const approved = status === 'approved';
  await createNotification({
    userId: current.sellerId as ObjectId,
    type: approved ? 'listing_approved' : 'listing_rejected',
    title: approved ? 'Your listing was approved' : 'Your listing was not approved',
    message: approved
      ? `"${current.title}" is now live on the marketplace.`
      : (reason ?? `"${current.title}" did not meet our listing guidelines.`),
    link: '/dashboard/seller/listings',
  });
}

export async function setListingFeatured(id: string, isFeatured: boolean) {
  const result = await listings().updateOne(
    {
      _id: new ObjectId(id),
      // Only live listings can be promoted.
      ...(isFeatured && { status: { $in: ['approved', 'active'] } }),
    },
    { $set: { isFeatured, updatedAt: new Date() } },
  );
  if (result.matchedCount === 0) {
    throw AppError.conflict('Only approved listings can be featured');
  }
}
