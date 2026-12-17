import type { Request, Response } from 'express';
import { z } from 'zod';
import { AppError } from '../../utils/app-error.js';
import { findActiveCategories, findCategoryBySlug } from './category.repository.js';

const slugParamSchema = z.object({
  slug: z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'Invalid category slug'),
});

export async function listCategories(_req: Request, res: Response) {
  const items = await findActiveCategories();
  res.json({ success: true, data: { items } });
}

export async function getCategory(req: Request, res: Response) {
  const { slug } = slugParamSchema.parse(req.params);

  const category = await findCategoryBySlug(slug);
  if (!category) throw AppError.notFound('Category not found');

  res.json({ success: true, data: category });
}
