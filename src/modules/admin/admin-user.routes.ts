import { Router } from 'express';
import { AppError } from '../../utils/app-error.js';
import { asyncHandler } from '../../utils/async-handler.js';
import { authenticate, authorize } from '../auth/auth.guards.js';
import { objectIdParamSchema } from '../listings/listing.schema.js';
import {
  getAccountDetails,
  listAccounts,
  promoteToSeller,
  setBanned,
} from './admin-user.repository.js';
import { banSchema, listAccountsQuerySchema } from './admin-user.schema.js';

export const adminUserRouter = Router();
adminUserRouter.use(authenticate, authorize('admin'));

adminUserRouter.get(
  '/',
  asyncHandler(async (req, res) => {
    const query = listAccountsQuerySchema.parse(req.query);
    res.json({ success: true, data: await listAccounts(query) });
  }),
);

adminUserRouter.get(
  '/:id',
  asyncHandler(async (req, res) => {
    const { id } = objectIdParamSchema.parse(req.params);
    res.json({ success: true, data: await getAccountDetails(id) });
  }),
);

adminUserRouter.patch(
  '/:id/ban',
  asyncHandler(async (req, res) => {
    if (!req.auth) throw AppError.unauthorized();
    const { id } = objectIdParamSchema.parse(req.params);
    const { banned } = banSchema.parse(req.body);
    await setBanned(req.auth.id, id, banned);
    res.json({ success: true, data: { id, banned } });
  }),
);

adminUserRouter.post(
  '/:id/promote',
  asyncHandler(async (req, res) => {
    if (!req.auth) throw AppError.unauthorized();
    const { id } = objectIdParamSchema.parse(req.params);
    await promoteToSeller(req.auth.id, id);
    res.json({ success: true, data: { id, role: 'seller' } });
  }),
);
