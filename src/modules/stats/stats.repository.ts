import type { ObjectId } from 'mongodb';
import { getDatabase } from '../../config/database.js';
import { findSellerOrders } from '../orders/order.repository.js';
import { countsByKey, fillMonths, lastMonths, startOfRange } from './stats.utils.js';

const MONTHS = 12;
const db = () => getDatabase();

/** Groups documents by calendar month of a date field. */
const monthGroup = (dateField: string) => ({
  $dateToString: { format: '%Y-%m', date: `$${dateField}` },
});

/* --------------------------------- Seller --------------------------------- */

export async function getSellerOverview(sellerId: ObjectId) {
  const months = lastMonths(MONTHS);
  const since = startOfRange(MONTHS);

  const [listingRows, orderFacets, recentOrders] = await Promise.all([
    db()
      .collection('listings')
      .aggregate([
        { $match: { sellerId, status: { $ne: 'removed' } } },
        { $group: { _id: '$status', count: { $sum: 1 } } },
      ])
      .toArray(),
    db()
      .collection('orders')
      .aggregate([
        { $match: { sellerId, paymentStatus: { $in: ['paid', 'refunded'] } } },
        {
          $facet: {
            totals: [
              {
                $group: {
                  _id: null,
                  totalOrders: { $sum: 1 },
                  revenue: { $sum: { $cond: [{ $eq: ['$paymentStatus', 'paid'] }, '$amount', 0] } },
                  pendingShipments: { $sum: { $cond: [{ $eq: ['$status', 'confirmed'] }, 1, 0] } },
                },
              },
            ],
            monthly: [
              { $match: { createdAt: { $gte: since } } },
              {
                $group: {
                  _id: monthGroup('createdAt'),
                  orders: { $sum: 1 },
                  revenue: { $sum: { $cond: [{ $eq: ['$paymentStatus', 'paid'] }, '$amount', 0] } },
                },
              },
            ],
          },
        },
      ])
      .toArray(),
    findSellerOrders(sellerId, { page: 1, limit: 5 }),
  ]);

  const facet = orderFacets[0] ?? {};
  const totals = facet.totals?.[0];
  const listingCounts = countsByKey(listingRows as never);
  const totalListings = Object.values(listingCounts).reduce((sum, value) => sum + value, 0);

  return {
    listings: {
      total: totalListings,
      active: (listingCounts.approved ?? 0) + (listingCounts.active ?? 0),
      pending: listingCounts.pending ?? 0,
      sold: listingCounts.sold ?? 0,
      rejected: listingCounts.rejected ?? 0,
    },
    totalOrders: (totals?.totalOrders as number | undefined) ?? 0,
    revenue: (totals?.revenue as number | undefined) ?? 0,
    pendingShipments: (totals?.pendingShipments as number | undefined) ?? 0,
    monthly: fillMonths(facet.monthly ?? [], months, ['orders', 'revenue']),
    recentOrders: recentOrders.items,
  };
}

/* ---------------------------------- Admin --------------------------------- */

export async function getAdminOverview() {
  const months = lastMonths(MONTHS);
  const since = startOfRange(MONTHS);
  const paid = { paymentStatus: { $in: ['paid', 'refunded'] } };

  const [
    userRows,
    sellerRows,
    listingRows,
    orderFacets,
    listingMonthly,
    categoryRows,
    applicationFacets,
  ] = await Promise.all([
    db()
      .collection('users')
      .aggregate([{ $group: { _id: '$role', count: { $sum: 1 } } }])
      .toArray(),
    db()
      .collection('users')
      .aggregate([
        { $match: { role: 'seller' } },
        { $group: { _id: '$sellerStatus', count: { $sum: 1 } } },
      ])
      .toArray(),
    db()
      .collection('listings')
      .aggregate([
        { $match: { status: { $ne: 'removed' } } },
        { $group: { _id: '$status', count: { $sum: 1 } } },
      ])
      .toArray(),
    db()
      .collection('orders')
      .aggregate([
        { $match: paid },
        {
          $facet: {
            totals: [
              {
                $group: {
                  _id: null,
                  totalOrders: { $sum: 1 },
                  revenue: { $sum: { $cond: [{ $eq: ['$paymentStatus', 'paid'] }, '$amount', 0] } },
                },
              },
            ],
            monthly: [
              { $match: { createdAt: { $gte: since } } },
              {
                $group: {
                  _id: monthGroup('createdAt'),
                  orders: { $sum: 1 },
                  revenue: { $sum: { $cond: [{ $eq: ['$paymentStatus', 'paid'] }, '$amount', 0] } },
                },
              },
            ],
          },
        },
      ])
      .toArray(),
    db()
      .collection('listings')
      .aggregate([
        { $match: { createdAt: { $gte: since }, status: { $ne: 'removed' } } },
        { $group: { _id: monthGroup('createdAt'), listings: { $sum: 1 } } },
      ])
      .toArray(),
    db()
      .collection('listings')
      .aggregate([
        { $match: { status: { $ne: 'removed' } } },
        { $group: { _id: '$categoryId', count: { $sum: 1 } } },
        { $sort: { count: -1 } },
        { $limit: 6 },
        { $lookup: { from: 'categories', localField: '_id', foreignField: '_id', as: 'category' } },
        { $unwind: '$category' },
        { $project: { _id: 0, name: '$category.name', count: 1 } },
      ])
      .toArray(),
    db()
      .collection('sellerApplications')
      .aggregate([
        {
          $facet: {
            byStatus: [{ $group: { _id: '$status', count: { $sum: 1 } } }],
            monthly: [
              { $match: { reviewedAt: { $gte: since } } },
              {
                $group: {
                  _id: monthGroup('reviewedAt'),
                  approved: { $sum: { $cond: [{ $eq: ['$status', 'approved'] }, 1, 0] } },
                  rejected: { $sum: { $cond: [{ $eq: ['$status', 'rejected'] }, 1, 0] } },
                },
              },
            ],
          },
        },
      ])
      .toArray(),
  ]);

  const users = countsByKey(userRows as never);
  const sellers = countsByKey(sellerRows as never);
  const listings = countsByKey(listingRows as never);
  const orders = orderFacets[0] ?? {};
  const orderTotals = orders.totals?.[0];
  const applications = applicationFacets[0] ?? {};
  const applicationCounts = countsByKey((applications.byStatus ?? []) as never);

  const orderTrend = fillMonths(orders.monthly ?? [], months, ['orders', 'revenue']);
  const listingTrend = fillMonths(listingMonthly as never, months, ['listings']);

  return {
    totalUsers: users.user ?? 0,
    sellers: {
      pending: sellers.pending ?? 0,
      approved: sellers.approved ?? 0,
      rejected: sellers.rejected ?? 0,
    },
    listings: {
      total: Object.values(listings).reduce((sum, value) => sum + value, 0),
      active: (listings.approved ?? 0) + (listings.active ?? 0),
      pending: listings.pending ?? 0,
      sold: listings.sold ?? 0,
      rejected: listings.rejected ?? 0,
    },
    totalOrders: (orderTotals?.totalOrders as number | undefined) ?? 0,
    revenue: (orderTotals?.revenue as number | undefined) ?? 0,
    monthly: orderTrend.map((entry, index) => ({
      ...entry,
      listings: listingTrend[index]?.listings ?? 0,
    })),
    popularCategories: categoryRows,
    applications: {
      pending: applicationCounts.pending ?? 0,
      approved: applicationCounts.approved ?? 0,
      rejected: applicationCounts.rejected ?? 0,
      monthly: fillMonths(applications.monthly ?? [], months, ['approved', 'rejected']),
    },
  };
}
