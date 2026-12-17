import { Router } from 'express';
import { asyncHandler } from '../../utils/async-handler.js';
import { getCategory, listCategories } from './category.controller.js';

export const categoryRouter = Router();

categoryRouter.get('/', asyncHandler(listCategories));
categoryRouter.get('/:slug', asyncHandler(getCategory));
