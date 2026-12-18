import { Router } from 'express';
import { asyncHandler } from '../../utils/async-handler.js';
import { authenticate, authorize, requireApprovedSeller } from '../auth/auth.guards.js';
import {
  createSellerListing,
  deleteSellerListing,
  featureAdminListing,
  getSellerListing,
  listListingsForAdmin,
  listSellerListings,
  moderateAdminListing,
  updateSellerListing,
} from './listing.manage.controller.js';

/** Listings owned by the signed-in, approved seller. */
export const sellerListingRouter = Router();
sellerListingRouter.use(authenticate, requireApprovedSeller);
sellerListingRouter.get('/', asyncHandler(listSellerListings));
sellerListingRouter.post('/', asyncHandler(createSellerListing));
sellerListingRouter.get('/:id', asyncHandler(getSellerListing));
sellerListingRouter.put('/:id', asyncHandler(updateSellerListing));
sellerListingRouter.delete('/:id', asyncHandler(deleteSellerListing));

/** Platform-wide listing moderation for administrators. */
export const adminListingRouter = Router();
adminListingRouter.use(authenticate, authorize('admin'));
adminListingRouter.get('/', asyncHandler(listListingsForAdmin));
adminListingRouter.patch('/:id/status', asyncHandler(moderateAdminListing));
adminListingRouter.patch('/:id/featured', asyncHandler(featureAdminListing));
