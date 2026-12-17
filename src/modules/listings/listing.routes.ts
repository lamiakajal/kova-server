import { Router } from 'express';
import { asyncHandler } from '../../utils/async-handler.js';
import { getListing, listFeaturedListings, listListings } from './listing.controller.js';

export const listingRouter = Router();

listingRouter.get('/', asyncHandler(listListings));
// Must be registered before `/:id` so "featured" is not treated as an id.
listingRouter.get('/featured', asyncHandler(listFeaturedListings));
listingRouter.get('/:id', asyncHandler(getListing));
