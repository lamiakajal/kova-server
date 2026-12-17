import type { Request, Response } from 'express';
import { AppError } from '../../utils/app-error.js';
import {
  featuredQuerySchema,
  listListingsQuerySchema,
  objectIdParamSchema,
} from './listing.schema.js';
import {
  findFeaturedListings,
  findPublicListingById,
  incrementListingViews,
  searchListings,
} from './listing.repository.js';

export async function listListings(req: Request, res: Response) {
  const query = listListingsQuerySchema.parse(req.query);
  const result = await searchListings(query);

  res.json({ success: true, data: result });
}

export async function listFeaturedListings(req: Request, res: Response) {
  const { limit } = featuredQuerySchema.parse(req.query);
  const items = await findFeaturedListings(limit);

  res.json({ success: true, data: { items } });
}

export async function getListing(req: Request, res: Response) {
  const { id } = objectIdParamSchema.parse(req.params);

  const listing = await findPublicListingById(id);
  if (!listing) throw AppError.notFound('Listing not found');

  await incrementListingViews(id);

  res.json({ success: true, data: { ...listing, views: listing.views + 1 } });
}
