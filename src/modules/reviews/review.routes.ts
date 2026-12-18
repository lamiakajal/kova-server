import { Router } from 'express';
import { asyncHandler } from '../../utils/async-handler.js';
import { authenticate, authorize } from '../auth/auth.guards.js';
import {
  getAdminReviews,
  getMyReviews,
  getSellerReviews,
  getTestimonials,
  removeReview,
  submitReview,
} from './review.controller.js';

export const reviewRouter = Router();

// Public: social proof for the home page and seller profiles.
reviewRouter.get('/testimonials', asyncHandler(getTestimonials));
reviewRouter.get('/seller/:id', asyncHandler(getSellerReviews));

reviewRouter.post('/', authenticate, authorize('user', 'seller'), asyncHandler(submitReview));
reviewRouter.get('/mine', authenticate, authorize('user', 'seller'), asyncHandler(getMyReviews));

export const adminReviewRouter = Router();
adminReviewRouter.use(authenticate, authorize('admin'));
adminReviewRouter.get('/', asyncHandler(getAdminReviews));
adminReviewRouter.delete('/:id', asyncHandler(removeReview));
