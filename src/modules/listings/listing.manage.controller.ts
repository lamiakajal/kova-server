import type { Request, Response } from 'express';
import { env } from '../../config/env.js';
import { AppError } from '../../utils/app-error.js';
import { toObjectId } from '../../utils/object-id.js';
import {
  adminListingsQuerySchema,
  buildListingInputSchema,
  featuredSchema,
  moderationSchema,
  sellerListingsQuerySchema,
} from './listing.input.schema.js';
import {
  adminCountListingsByStatus,
  adminFindListings,
  createListing,
  deleteListing,
  findSellerListing,
  findSellerListings,
  moderateListing,
  setListingFeatured,
  updateListing,
} from './listing.manage.repository.js';
import { objectIdParamSchema } from './listing.schema.js';

const inputSchema = () => buildListingInputSchema(env.CLOUDINARY_CLOUD_NAME);

function sellerId(req: Request) {
  if (!req.auth) throw AppError.unauthorized();
  return toObjectId(req.auth.id);
}

/* --------------------------------- Seller --------------------------------- */

export async function createSellerListing(req: Request, res: Response) {
  const input = inputSchema().parse(req.body);
  const id = await createListing(sellerId(req), input);
  res.status(201).json({ success: true, data: { id, status: 'pending' } });
}

export async function listSellerListings(req: Request, res: Response) {
  const query = sellerListingsQuerySchema.parse(req.query);
  const data = await findSellerListings(sellerId(req), query);
  res.json({ success: true, data });
}

export async function getSellerListing(req: Request, res: Response) {
  const { id } = objectIdParamSchema.parse(req.params);
  const data = await findSellerListing(sellerId(req), id);
  res.json({ success: true, data });
}

export async function updateSellerListing(req: Request, res: Response) {
  const { id } = objectIdParamSchema.parse(req.params);
  const input = inputSchema().parse(req.body);
  await updateListing(sellerId(req), id, input);
  res.json({ success: true, data: { id, status: 'pending' } });
}

export async function deleteSellerListing(req: Request, res: Response) {
  const { id } = objectIdParamSchema.parse(req.params);
  const outcome = await deleteListing(sellerId(req), id);
  res.json({ success: true, data: { id, outcome } });
}

/* ---------------------------------- Admin --------------------------------- */

export async function listListingsForAdmin(req: Request, res: Response) {
  const query = adminListingsQuerySchema.parse(req.query);
  const [data, counts] = await Promise.all([
    adminFindListings(query),
    adminCountListingsByStatus(),
  ]);
  res.json({ success: true, data: { ...data, counts } });
}

export async function moderateAdminListing(req: Request, res: Response) {
  const { id } = objectIdParamSchema.parse(req.params);
  const { status, reason } = moderationSchema.parse(req.body);
  await moderateListing(id, status, reason);
  res.json({ success: true, data: { id, status } });
}

export async function featureAdminListing(req: Request, res: Response) {
  const { id } = objectIdParamSchema.parse(req.params);
  const { isFeatured } = featuredSchema.parse(req.body);
  await setListingFeatured(id, isFeatured);
  res.json({ success: true, data: { id, isFeatured } });
}
