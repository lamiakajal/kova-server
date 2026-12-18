import type { Request, Response } from 'express';
import { z } from 'zod';
import { AppError } from '../../utils/app-error.js';
import { toObjectId } from '../../utils/object-id.js';
import {
  addToWishlist,
  getWishlistIds,
  getWishlistListings,
  removeFromWishlist,
} from './wishlist.repository.js';

const paramSchema = z.object({ listingId: z.string().regex(/^[a-f\d]{24}$/i, 'Invalid listing') });

function userId(req: Request) {
  if (!req.auth) throw AppError.unauthorized();
  return toObjectId(req.auth.id);
}

export async function listWishlist(req: Request, res: Response) {
  res.json({ success: true, data: { items: await getWishlistListings(userId(req)) } });
}

export async function listWishlistIds(req: Request, res: Response) {
  res.json({ success: true, data: { ids: await getWishlistIds(userId(req)) } });
}

export async function saveListing(req: Request, res: Response) {
  const { listingId } = paramSchema.parse(req.params);
  await addToWishlist(userId(req), listingId);
  res.json({ success: true, data: { listingId, saved: true } });
}

export async function unsaveListing(req: Request, res: Response) {
  const { listingId } = paramSchema.parse(req.params);
  await removeFromWishlist(userId(req), listingId);
  res.json({ success: true, data: { listingId, saved: false } });
}
