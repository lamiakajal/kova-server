import { Router } from 'express';
import { asyncHandler } from '../../utils/async-handler.js';
import { authenticate, authorize } from '../auth/auth.guards.js';
import {
  createApplication,
  getMyApplication,
  listApplicationsForAdmin,
  reviewApplication,
} from './application.controller.js';

/** Routes for people applying to become sellers. */
export const sellerApplicationRouter = Router();
sellerApplicationRouter.use(authenticate, authorize('user', 'seller'));
sellerApplicationRouter.post('/', asyncHandler(createApplication));
sellerApplicationRouter.get('/me', asyncHandler(getMyApplication));

/** Routes for administrators reviewing applications. */
export const adminApplicationRouter = Router();
adminApplicationRouter.use(authenticate, authorize('admin'));
adminApplicationRouter.get('/', asyncHandler(listApplicationsForAdmin));
adminApplicationRouter.patch('/:id', asyncHandler(reviewApplication));
