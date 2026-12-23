import { ObjectId, type Filter } from 'mongodb';
import type { ListListingsQuery, ListingSort } from './listing.schema.js';
import { PUBLIC_LISTING_STATUSES, type ListingDocument } from './listing.types.js';

/** Escapes user input so it can be embedded safely in a regular expression. */
export function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

interface FilterOptions {
  /** Resolved category id for the `category` slug in the query, if any. */
  categoryId?: ObjectId;
}

/**
 * Translates the validated query string into MongoDB query operators.
 * Only publicly visible listings are ever matched.
 */
export function buildListingFilter(
  query: Pick<
    ListListingsQuery,
    'search' | 'location' | 'minPrice' | 'maxPrice' | 'condition' | 'seller'
  >,
  { categoryId }: FilterOptions = {},
): Filter<ListingDocument> {
  const filter: Filter<ListingDocument> = {
    status: { $in: PUBLIC_LISTING_STATUSES },
  };

  const and: Filter<ListingDocument>[] = [];

  if (query.search) {
    // Every word must appear in the title or the description.
    for (const word of query.search.split(/\s+/).filter(Boolean)) {
      const pattern = new RegExp(escapeRegex(word), 'i');
      and.push({ $or: [{ title: pattern }, { description: pattern }] });
    }
  }

  if (categoryId) filter.categoryId = categoryId;
  if (query.seller) filter.sellerId = new ObjectId(query.seller);

  if (query.location) {
    filter.location = new RegExp(escapeRegex(query.location), 'i');
  }

  if (query.condition.length > 0) {
    filter.condition = { $in: query.condition };
  }

  if (query.minPrice !== undefined || query.maxPrice !== undefined) {
    filter.price = {
      ...(query.minPrice !== undefined && { $gte: query.minPrice }),
      ...(query.maxPrice !== undefined && { $lte: query.maxPrice }),
    };
  }

  if (and.length > 0) filter.$and = and;

  return filter;
}

/** `_id` is always included so pagination stays stable when values tie. */
export function buildListingSort(sort: ListingSort): Record<string, 1 | -1> {
  switch (sort) {
    case 'price_asc':
      return { price: 1, _id: -1 };
    case 'price_desc':
      return { price: -1, _id: -1 };
    case 'popular':
      return { views: -1, createdAt: -1, _id: -1 };
    default:
      return { createdAt: -1, _id: -1 };
  }
}
