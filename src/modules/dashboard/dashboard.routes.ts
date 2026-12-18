import { Router } from 'express';
import { AppError } from '../../utils/app-error.js';
import { asyncHandler } from '../../utils/async-handler.js';
import { toObjectId } from '../../utils/object-id.js';
import { authenticate, authorize } from '../auth/auth.guards.js';
import { getBuyerOverview } from './dashboard.repository.js';

export const dashboardRouter = Router();

dashboardRouter.get(
  '/buyer',
  authenticate,
  authorize('user', 'seller'),
  asyncHandler(async (req, res) => {
    if (!req.auth) throw AppError.unauthorized();
    res.json({ success: true, data: await getBuyerOverview(toObjectId(req.auth.id)) });
  }),
);
