import { ObjectId, type Document } from 'mongodb';
import { getDatabase } from '../../config/database.js';
import { buildListingFilter, buildListingSort } from './listing.query.js';
import type { ListListingsQuery } from './listing.schema.js';
import {
  PUBLIC_LISTING_STATUSES,
  type ListingDto,
  type PaginatedListings,
} from './listing.types.js';

const listings = () => getDatabase().collection('listings');

/** Joins category and public seller details, and shapes the response. */
export const detailStages: Document[] = [
  {
    $lookup: {
      from: 'categories',
      localField: 'categoryId',
      foreignField: '_id',
      as: 'category',
    },
  },
  { $unwind: { path: '$category', preserveNullAndEmptyArrays: true } },
  {
    $lookup: {
      from: 'users',
      localField: 'sellerId',
      foreignField: '_id',
      as: 'seller',
    },
  },
  { $unwind: { path: '$seller', preserveNullAndEmptyArrays: true } },
  {
    $project: {
      _id: 0,
      id: { $toString: '$_id' },
      title: 1,
      description: 1,
      images: 1,
      price: 1,
      condition: 1,
      location: 1,
      status: 1,
      isFeatured: 1,
      views: 1,
      rejectionReason: { $ifNull: ['$rejectionReason', null] },
      createdAt: 1,
      category: {
        $cond: [
          { $ifNull: ['$category._id', false] },
          {
            id: { $toString: '$category._id' },
            name: '$category.name',
            slug: '$category.slug',
          },
          null,
        ],
      },
      // Only public seller fields are exposed.
      seller: {
        $cond: [
          { $ifNull: ['$seller._id', false] },
          {
            id: { $toString: '$seller._id' },
            name: '$seller.name',
            businessName: { $ifNull: ['$seller.businessName', null] },
            image: { $ifNull: ['$seller.image', null] },
            verified: { $eq: ['$seller.sellerStatus', 'approved'] },
            memberSince: { $ifNull: ['$seller.createdAt', null] },
          },
          null,
        ],
      },
    },
  },
];

async function findCategoryIdBySlug(slug: string): Promise<ObjectId | null> {
  const category = await getDatabase()
    .collection('categories')
    .findOne({ slug, isActive: true }, { projection: { _id: 1 } });
  return category ? (category._id as ObjectId) : null;
}

export async function searchListings(query: ListListingsQuery): Promise<PaginatedListings> {
  const { page, limit, sort } = query;

  let categoryId: ObjectId | undefined;
  if (query.category) {
    const resolved = await findCategoryIdBySlug(query.category);
    if (!resolved) {
      return { items: [], pagination: { page, limit, total: 0, totalPages: 0 } };
    }
    categoryId = resolved;
  }

  const filter = buildListingFilter(query, { categoryId });

  const [result] = await listings()
    .aggregate([
      { $match: filter },
      {
        $facet: {
          items: [
            { $sort: buildListingSort(sort) },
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

export async function findFeaturedListings(limit: number): Promise<ListingDto[]> {
  const items = await listings()
    .aggregate([
      { $match: { status: { $in: PUBLIC_LISTING_STATUSES }, isFeatured: true } },
      { $sort: { createdAt: -1, _id: -1 } },
      { $limit: limit },
      ...detailStages,
    ])
    .toArray();

  return items as ListingDto[];
}

export async function findPublicListingById(id: string): Promise<ListingDto | null> {
  const [item] = await listings()
    .aggregate([
      { $match: { _id: new ObjectId(id), status: { $in: PUBLIC_LISTING_STATUSES } } },
      ...detailStages,
    ])
    .toArray();

  return (item as ListingDto | undefined) ?? null;
}

/** Records a page view. Returns false when the listing is not public. */
export async function incrementListingViews(id: string): Promise<boolean> {
  const result = await listings().updateOne(
    { _id: new ObjectId(id), status: { $in: PUBLIC_LISTING_STATUSES } },
    { $inc: { views: 1 } },
  );
  return result.matchedCount > 0;
}
