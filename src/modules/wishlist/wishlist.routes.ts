import { Router } from 'express';
import { asyncHandler } from '../../utils/async-handler.js';
import { authenticate, authorize } from '../auth/auth.guards.js';
import {
  listWishlist,
  listWishlistIds,
  saveListing,
  unsaveListing,
} from './wishlist.controller.js';

export const wishlistRouter = Router();

wishlistRouter.use(authenticate, authorize('user', 'seller'));
wishlistRouter.get('/', asyncHandler(listWishlist));
wishlistRouter.get('/ids', asyncHandler(listWishlistIds));
wishlistRouter.put('/:listingId', asyncHandler(saveListing));
wishlistRouter.delete('/:listingId', asyncHandler(unsaveListing));
