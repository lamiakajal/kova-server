import { Router } from 'express';
import { authRouter } from '../modules/auth/auth.routes.js';
import { categoryRouter } from '../modules/categories/category.routes.js';
import { healthRouter } from '../modules/health/health.routes.js';
import { listingRouter } from '../modules/listings/listing.routes.js';

export const apiRouter = Router();

apiRouter.use('/health', healthRouter);
apiRouter.use('/auth', authRouter);
apiRouter.use('/categories', categoryRouter);
apiRouter.use('/listings', listingRouter);
