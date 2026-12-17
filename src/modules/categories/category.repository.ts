import { getDatabase } from '../../config/database.js';
import { PUBLIC_LISTING_STATUSES } from '../listings/listing.types.js';
import type { CategoryDto } from './category.types.js';

const categories = () => getDatabase().collection('categories');

const categoryStages = [
  {
    $lookup: {
      from: 'listings',
      let: { categoryId: '$_id' },
      pipeline: [
        {
          $match: {
            $expr: { $eq: ['$categoryId', '$$categoryId'] },
            status: { $in: PUBLIC_LISTING_STATUSES },
          },
        },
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
      listingCount: { $ifNull: [{ $arrayElemAt: ['$counts.count', 0] }, 0] },
    },
  },
];

export async function findActiveCategories(): Promise<CategoryDto[]> {
  const items = await categories()
    .aggregate([{ $match: { isActive: true } }, { $sort: { name: 1 } }, ...categoryStages])
    .toArray();

  return items as CategoryDto[];
}

export async function findCategoryBySlug(slug: string): Promise<CategoryDto | null> {
  const [item] = await categories()
    .aggregate([{ $match: { slug, isActive: true } }, ...categoryStages])
    .toArray();

  return (item as CategoryDto | undefined) ?? null;
}
