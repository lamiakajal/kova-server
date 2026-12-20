import { Router } from 'express';
import { ObjectId } from 'mongodb';
import { z } from 'zod';
import { getDatabase } from '../../config/database.js';
import { AppError } from '../../utils/app-error.js';
import { asyncHandler } from '../../utils/async-handler.js';
import { authenticate, authorize } from '../auth/auth.guards.js';
import { objectIdParamSchema } from '../listings/listing.schema.js';
import { slugify } from './category.slug.js';

const categories = () => getDatabase().collection('categories');

const categoryInputSchema = z.object({
  name: z.string().trim().min(2, 'Enter a name').max(60),
  description: z.string().trim().min(5, 'Enter a short description').max(300),
  // A Cloudinary upload or one of the bundled images.
  image: z
    .string()
    .trim()
    .max(500)
    .refine(
      (value) => value.startsWith('https://') || value.startsWith('/images/'),
      'Provide an image',
    ),
  isActive: z.boolean().default(true),
});

export const adminCategoryRouter = Router();
adminCategoryRouter.use(authenticate, authorize('admin'));

adminCategoryRouter.get(
  '/',
  asyncHandler(async (_req, res) => {
    const items = await categories()
      .aggregate([
        { $sort: { name: 1 } },
        {
          $lookup: {
            from: 'listings',
            let: { id: '$_id' },
            pipeline: [
              { $match: { $expr: { $eq: ['$categoryId', '$$id'] } } },
              { $count: 'count' },
            ],
            as: 'counts',
          },
        },
        {
          $project: {
            _id: 0,
            id: { $toString: '$_id' },
            name: 1,
            slug: 1,
            description: 1,
            image: 1,
            isActive: 1,
            createdAt: 1,
            listingCount: { $ifNull: [{ $arrayElemAt: ['$counts.count', 0] }, 0] },
          },
        },
      ])
      .toArray();

    res.json({ success: true, data: { items } });
  }),
);

adminCategoryRouter.post(
  '/',
  asyncHandler(async (req, res) => {
    const input = categoryInputSchema.parse(req.body);
    const slug = slugify(input.name);
    if (!slug) throw AppError.badRequest('Enter a name with letters or numbers');
    if (await categories().findOne({ slug }))
      throw AppError.conflict('A category with this name already exists');

    const result = await categories().insertOne({ ...input, slug, createdAt: new Date() });
    res.status(201).json({ success: true, data: { id: result.insertedId.toString(), slug } });
  }),
);

adminCategoryRouter.put(
  '/:id',
  asyncHandler(async (req, res) => {
    const { id } = objectIdParamSchema.parse(req.params);
    const input = categoryInputSchema.parse(req.body);

    // The slug stays fixed after creation so shared links keep working.
    const result = await categories().updateOne({ _id: new ObjectId(id) }, { $set: input });
    if (result.matchedCount === 0) throw AppError.notFound('Category not found');
    res.json({ success: true, data: { id } });
  }),
);

adminCategoryRouter.delete(
  '/:id',
  asyncHandler(async (req, res) => {
    const { id } = objectIdParamSchema.parse(req.params);
    const categoryId = new ObjectId(id);

    const attached = await getDatabase()
      .collection('listings')
      .countDocuments({ categoryId }, { limit: 1 });
    if (attached > 0) {
      throw AppError.conflict('This category has listings. Deactivate it instead of deleting it.');
    }

    const result = await categories().deleteOne({ _id: categoryId });
    if (result.deletedCount === 0) throw AppError.notFound('Category not found');
    res.json({ success: true, data: { id } });
  }),
);
