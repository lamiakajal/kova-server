import type { ObjectId } from 'mongodb';
import { getDatabase } from '../../config/database.js';
import { findBuyerOrders } from '../orders/order.repository.js';
import { listMyReviews } from '../reviews/review.repository.js';
import { getWishlistIds } from '../wishlist/wishlist.repository.js';

/** Overview numbers for a buyer. Totals come from one aggregation, never from the browser. */
export async function getBuyerOverview(userId: ObjectId) {
  const [totals, wishlistIds, recentOrders, recentReviews] = await Promise.all([
    getDatabase()
      .collection('orders')
      .aggregate([
        { $match: { buyerId: userId, paymentStatus: { $in: ['paid', 'refunded'] } } },
        {
          $group: {
            _id: null,
            totalOrders: { $sum: 1 },
            // Refunded orders count as orders but not as money spent.
            totalSpent: { $sum: { $cond: [{ $eq: ['$paymentStatus', 'paid'] }, '$amount', 0] } },
          },
        },
      ])
      .toArray(),
    getWishlistIds(userId),
    findBuyerOrders(userId, { page: 1, limit: 5 }),
    listMyReviews(userId, 1, 3),
  ]);

  return {
    totalOrders: (totals[0]?.totalOrders as number | undefined) ?? 0,
    totalSpent: (totals[0]?.totalSpent as number | undefined) ?? 0,
    wishlistCount: wishlistIds.length,
    recentOrders: recentOrders.items,
    recentReviews: recentReviews.items,
  };
}
