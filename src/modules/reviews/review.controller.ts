import type { Request, Response } from 'express';
import { AppError } from '../../utils/app-error.js';
import { toObjectId } from '../../utils/object-id.js';
import { objectIdParamSchema } from '../listings/listing.schema.js';
import {
  createReview,
  deleteReview,
  listMyReviews,
  listReviewsForAdmin,
  listSellerReviews,
  listTestimonials,
} from './review.repository.js';
import {
  adminReviewsQuerySchema,
  createReviewSchema,
  listReviewsQuerySchema,
  testimonialsQuerySchema,
} from './review.schema.js';

function userId(req: Request) {
  if (!req.auth) throw AppError.unauthorized();
  return toObjectId(req.auth.id);
}

export async function submitReview(req: Request, res: Response) {
  const input = createReviewSchema.parse(req.body);
  const id = await createReview(userId(req), input);
  res.status(201).json({ success: true, data: { id } });
}

export async function getMyReviews(req: Request, res: Response) {
  const { page, limit } = listReviewsQuerySchema.parse(req.query);
  res.json({ success: true, data: await listMyReviews(userId(req), page, limit) });
}

export async function getSellerReviews(req: Request, res: Response) {
  const { id } = objectIdParamSchema.parse(req.params);
  const { page, limit } = listReviewsQuerySchema.parse(req.query);
  res.json({ success: true, data: await listSellerReviews(toObjectId(id), page, limit) });
}

export async function getTestimonials(req: Request, res: Response) {
  const { limit } = testimonialsQuerySchema.parse(req.query);
  res.json({ success: true, data: { items: await listTestimonials(limit) } });
}

export async function getAdminReviews(req: Request, res: Response) {
  const { page, limit, rating } = adminReviewsQuerySchema.parse(req.query);
  res.json({ success: true, data: await listReviewsForAdmin(page, limit, rating) });
}

export async function removeReview(req: Request, res: Response) {
  const { id } = objectIdParamSchema.parse(req.params);
  await deleteReview(id);
  res.json({ success: true, data: { id } });
}
