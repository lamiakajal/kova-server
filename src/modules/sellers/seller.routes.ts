import { Router } from 'express';
import { ObjectId } from 'mongodb';
import { getDatabase } from '../../config/database.js';
import { AppError } from '../../utils/app-error.js';
import { asyncHandler } from '../../utils/async-handler.js';
import { PUBLIC_LISTING_STATUSES } from '../listings/listing.types.js';
import { objectIdParamSchema } from '../listings/listing.schema.js';
import { getSellerRating } from '../reviews/review.repository.js';

export const sellerRouter = Router();

/** Public seller profile: only fields that are safe to show to everyone. */
sellerRouter.get(
  '/:id',
  asyncHandler(async (req, res) => {
    const { id } = objectIdParamSchema.parse(req.params);
    const sellerId = new ObjectId(id);
    const db = getDatabase();

    const seller = await db.collection('users').findOne(
      { _id: sellerId, role: 'seller', sellerStatus: 'approved', isBanned: { $ne: true } },
      {
        projection: { name: 1, businessName: 1, businessDescription: 1, image: 1, createdAt: 1 },
      },
    );
    if (!seller) throw AppError.notFound('Seller not found');

    const [rating, listingCount] = await Promise.all([
      getSellerRating(sellerId),
      db.collection('listings').countDocuments({
        sellerId,
        status: { $in: PUBLIC_LISTING_STATUSES },
      }),
    ]);

    res.json({
      success: true,
      data: {
        id,
        name: seller.name,
        businessName: seller.businessName ?? null,
        businessDescription: seller.businessDescription ?? null,
        image: seller.image ?? null,
        memberSince: seller.createdAt ?? null,
        verified: true,
        rating,
        listingCount,
      },
    });
  }),
);
