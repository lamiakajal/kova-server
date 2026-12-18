import { ObjectId } from 'mongodb';
import { AppError } from '../../utils/app-error.js';
import { createNotification } from '../notifications/notification.repository.js';
import { orders } from './order.repository.js';
import { canMarkDelivered, canShip } from './order.rules.js';
import type { OrderStatus, PaymentStatus } from './order.types.js';

/** Seller hands the parcel over. Only paid, confirmed orders can ship. */
export async function markShipped(orderId: string, sellerId: string) {
  const order = await orders().findOne({
    _id: new ObjectId(orderId),
    sellerId: new ObjectId(sellerId),
  });
  if (!order) throw AppError.notFound('Order not found');
  if (!canShip(order as unknown as { status: OrderStatus; paymentStatus: PaymentStatus })) {
    throw AppError.conflict('This order cannot be marked as shipped');
  }

  const now = new Date();
  const result = await orders().updateOne(
    { _id: order._id, status: 'confirmed', paymentStatus: 'paid' },
    {
      $set: { status: 'shipped', shippedAt: now, updatedAt: now },
      $push: { timeline: { status: 'shipped', label: 'Shipped by seller', at: now } } as never,
    },
  );
  if (result.modifiedCount === 0) throw AppError.conflict('This order cannot be marked as shipped');

  await createNotification({
    userId: order.buyerId as ObjectId,
    type: 'order_shipped',
    title: 'Your order has shipped',
    message: `"${order.listingSnapshot?.title}" is on its way.`,
    link: `/dashboard/orders/${orderId}`,
  });
}

/** Buyer confirms receipt. This is what unlocks reviews. */
export async function markDelivered(orderId: string, buyerId: string) {
  const order = await orders().findOne({
    _id: new ObjectId(orderId),
    buyerId: new ObjectId(buyerId),
  });
  if (!order) throw AppError.notFound('Order not found');
  if (
    !canMarkDelivered(order as unknown as { status: OrderStatus; paymentStatus: PaymentStatus })
  ) {
    throw AppError.conflict('This order cannot be marked as delivered yet');
  }

  const now = new Date();
  const result = await orders().updateOne(
    { _id: order._id, status: 'shipped', paymentStatus: 'paid' },
    {
      $set: { status: 'delivered', deliveredAt: now, updatedAt: now },
      $push: { timeline: { status: 'delivered', label: 'Delivered', at: now } } as never,
    },
  );
  if (result.modifiedCount === 0)
    throw AppError.conflict('This order cannot be marked as delivered yet');

  await createNotification({
    userId: order.sellerId as ObjectId,
    type: 'order_delivered',
    title: 'Order delivered',
    message: `The buyer confirmed delivery of "${order.listingSnapshot?.title}".`,
    link: '/dashboard/seller/sales',
  });
}
