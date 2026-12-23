import { Router } from 'express';
import { adminUserRouter } from '../modules/admin/admin-user.routes.js';
import { authRouter } from '../modules/auth/auth.routes.js';
import { adminCategoryRouter } from '../modules/categories/category.admin.js';
import { categoryRouter } from '../modules/categories/category.routes.js';
import { healthRouter } from '../modules/health/health.routes.js';
import { listingRouter } from '../modules/listings/listing.routes.js';
import {
  adminListingRouter,
  sellerListingRouter,
} from '../modules/listings/listing.manage.routes.js';
import {
  adminOrderRouter,
  orderRouter,
  sellerOrderRouter,
} from '../modules/orders/order.routes.js';
import { adminMessageRouter, contactRouter } from '../modules/contact/contact.routes.js';
import { conciergeRouter } from '../modules/concierge/concierge.routes.js';
import { dashboardRouter } from '../modules/dashboard/dashboard.routes.js';
import { notificationRouter } from '../modules/notifications/notification.routes.js';
import {
  adminApplicationRouter,
  sellerApplicationRouter,
} from '../modules/seller-applications/application.routes.js';
import { adminReviewRouter, reviewRouter } from '../modules/reviews/review.routes.js';
import {
  adminTransactionRouter,
  paymentHistoryRouter,
} from '../modules/payments/payment.history.js';
import { sellerRouter } from '../modules/sellers/seller.routes.js';
import { uploadRouter } from '../modules/uploads/upload.routes.js';
import { wishlistRouter } from '../modules/wishlist/wishlist.routes.js';

export const apiRouter = Router();

apiRouter.use('/health', healthRouter);
apiRouter.use('/auth', authRouter);
apiRouter.use('/categories', categoryRouter);
apiRouter.use('/listings', listingRouter);
apiRouter.use('/uploads', uploadRouter);
apiRouter.use('/sellers', sellerRouter);
apiRouter.use('/notifications', notificationRouter);
apiRouter.use('/seller-applications', sellerApplicationRouter);
apiRouter.use('/seller/listings', sellerListingRouter);
apiRouter.use('/admin/seller-applications', adminApplicationRouter);
apiRouter.use('/admin/listings', adminListingRouter);
apiRouter.use('/orders', orderRouter);
apiRouter.use('/seller/orders', sellerOrderRouter);
apiRouter.use('/admin/orders', adminOrderRouter);
apiRouter.use('/reviews', reviewRouter);
apiRouter.use('/admin/reviews', adminReviewRouter);
apiRouter.use('/wishlist', wishlistRouter);
apiRouter.use('/dashboard', dashboardRouter);
apiRouter.use('/concierge', conciergeRouter);
apiRouter.use('/contact', contactRouter);
apiRouter.use('/admin/messages', adminMessageRouter);
apiRouter.use('/admin/users', adminUserRouter);
apiRouter.use('/admin/categories', adminCategoryRouter);
apiRouter.use('/admin/transactions', adminTransactionRouter);
apiRouter.use('/payments', paymentHistoryRouter);
