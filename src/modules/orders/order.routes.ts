import { Router } from 'express';
import { asyncHandler } from '../../utils/async-handler.js';
import { authenticate, authorize, requireApprovedSeller } from '../auth/auth.guards.js';
import {
  cancelOrder,
  checkout,
  confirmPayment,
  deliverOrder,
  getOrder,
  listMyOrders,
  listOrdersForAdmin,
  listSales,
  refundAdminOrder,
  shipOrder,
} from './order.controller.js';

/** Orders as seen by the buyer (users and sellers can both buy). */
export const orderRouter = Router();
orderRouter.use(authenticate);
orderRouter.post('/checkout', authorize('user', 'seller'), asyncHandler(checkout));
orderRouter.get('/', authorize('user', 'seller'), asyncHandler(listMyOrders));
// Shared detail view: buyer, seller of the order, or an admin. Access is checked in the query.
orderRouter.get('/:id', asyncHandler(getOrder));
orderRouter.post('/:id/confirm', authorize('user', 'seller'), asyncHandler(confirmPayment));
orderRouter.post('/:id/deliver', authorize('user', 'seller'), asyncHandler(deliverOrder));
orderRouter.post('/:id/cancel', authorize('user', 'seller'), asyncHandler(cancelOrder));

/** Orders received by an approved seller. */
export const sellerOrderRouter = Router();
sellerOrderRouter.use(authenticate, requireApprovedSeller);
sellerOrderRouter.get('/', asyncHandler(listSales));
sellerOrderRouter.post('/:id/ship', asyncHandler(shipOrder));

/** Platform-wide order management. */
export const adminOrderRouter = Router();
adminOrderRouter.use(authenticate, authorize('admin'));
adminOrderRouter.get('/', asyncHandler(listOrdersForAdmin));
adminOrderRouter.post('/:id/refund', asyncHandler(refundAdminOrder));
