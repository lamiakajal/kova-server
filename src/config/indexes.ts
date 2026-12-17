import { getDatabase } from './database.js';

/** Creates the indexes that back the public listing queries. Safe to run on every start. */
export async function ensureIndexes(): Promise<void> {
  const db = getDatabase();

  await Promise.all([
    db.collection('categories').createIndex({ slug: 1 }, { unique: true }),
    db
      .collection('listings')
      .createIndexes([
        { key: { status: 1, createdAt: -1 } },
        { key: { status: 1, price: 1 } },
        { key: { status: 1, views: -1 } },
        { key: { categoryId: 1, status: 1 } },
        { key: { isFeatured: 1, status: 1, createdAt: -1 } },
        { key: { sellerId: 1, createdAt: -1 } },
      ]),
  ]);
}
