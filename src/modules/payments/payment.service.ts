import { ObjectId } from 'mongodb';
import type Stripe from 'stripe';
import { getDatabase } from '../../config/database.js';
import { env } from '../../config/env.js';
import { getStripe } from '../../config/stripe.js';
import { AppError } from '../../utils/app-error.js';
import { PUBLIC_LISTING_STATUSES } from '../listings/listing.types.js';
import { createNotification } from '../notifications/notification.repository.js';
import { orders, payments } from '../orders/order.repository.js';
import { buildTransactionId, sessionMatchesOrder, toCents } from '../orders/order.rules.js';
import type { ShippingAddress } from '../orders/order.types.js';

const listings = () => getDatabase().collection('listings');
const users = () => getDatabase().collection('users');

const CHECKOUT_WINDOW_SECONDS = 30 * 60;

/* ------------------------------ Checkout start ----------------------------- */

interface CheckoutInput {
  buyer: { id: string; email: string };
  listingId: string;
  shippingAddress: ShippingAddress;
}

/**
 * Creates (or resumes) an order and a Stripe Checkout Session.
 * The amount always comes from the database, never from the browser.
 */
export async function startCheckout({ buyer, listingId, shippingAddress }: CheckoutInput) {
  const stripe = getStripe();
  const buyerId = new ObjectId(buyer.id);

  const listing = await listings().findOne({
    _id: new ObjectId(listingId),
    status: { $in: PUBLIC_LISTING_STATUSES },
  });
  if (!listing) throw AppError.notFound('This listing is no longer available');
  if ((listing.sellerId as ObjectId).equals(buyerId)) {
    throw AppError.forbidden('You cannot buy your own listing');
  }

  const seller = await users().findOne({ _id: listing.sellerId });
  if (!seller || seller.isBanned === true || seller.sellerStatus !== 'approved') {
    throw AppError.conflict('This seller is not available right now');
  }

  const now = new Date();
  const snapshot = {
    title: listing.title as string,
    image: (listing.images as string[])[0] ?? null,
    condition: listing.condition as string,
    location: listing.location as string,
  };

  // Resume an unfinished checkout instead of creating duplicate orders.
  let order = await orders().findOne({
    buyerId,
    listingId: listing._id,
    status: 'pending',
    paymentStatus: 'unpaid',
  });

  if (order) {
    await orders().updateOne(
      { _id: order._id },
      {
        $set: {
          amount: listing.price,
          shippingAddress,
          listingSnapshot: snapshot,
          updatedAt: now,
        },
      },
    );
    // Only one session per order may stay open, or two payments could succeed.
    if (order.stripeSessionId) {
      await stripe.checkout.sessions.expire(order.stripeSessionId as string).catch(() => undefined);
    }
  } else {
    const inserted = await orders().insertOne({
      buyerId,
      sellerId: listing.sellerId,
      listingId: listing._id,
      amount: listing.price,
      currency: 'usd',
      status: 'pending',
      paymentStatus: 'unpaid',
      shippingAddress,
      listingSnapshot: snapshot,
      timeline: [{ status: 'pending', label: 'Order placed', at: now }],
      createdAt: now,
      updatedAt: now,
    });
    order = await orders().findOne({ _id: inserted.insertedId });
  }

  if (!order) throw new AppError(500, 'Could not create the order');

  const session = await stripe.checkout.sessions.create({
    mode: 'payment',
    client_reference_id: order._id.toString(),
    customer_email: buyer.email,
    metadata: { orderId: order._id.toString() },
    payment_intent_data: { metadata: { orderId: order._id.toString() } },
    expires_at: Math.floor(Date.now() / 1000) + CHECKOUT_WINDOW_SECONDS,
    line_items: [
      {
        quantity: 1,
        price_data: {
          currency: 'usd',
          unit_amount: toCents(listing.price as number),
          product_data: {
            name: snapshot.title,
            ...(snapshot.image?.startsWith('https://') && { images: [snapshot.image] }),
          },
        },
      },
    ],
    success_url: `${env.CLIENT_URL}/checkout/success?order=${order._id.toString()}`,
    cancel_url: `${env.CLIENT_URL}/checkout/cancel?order=${order._id.toString()}`,
  });

  await orders().updateOne({ _id: order._id }, { $set: { stripeSessionId: session.id } });

  await payments().updateOne(
    { orderId: order._id },
    {
      $set: { amount: listing.price, status: 'pending', stripeSessionId: session.id },
      $setOnInsert: {
        orderId: order._id,
        transactionId: buildTransactionId(),
        method: 'card',
        gatewayResponse: null,
        createdAt: now,
      },
    },
    { upsert: true },
  );

  if (!session.url) throw new AppError(502, 'Could not start the payment session');

  return { orderId: order._id.toString(), url: session.url };
}

/* ------------------------------ Fulfilment -------------------------------- */

async function refundIntent(paymentIntentId: string | null | undefined, reason: string) {
  if (!paymentIntentId) return;
  try {
    await getStripe().refunds.create({
      payment_intent: paymentIntentId,
      metadata: { reason },
    });
  } catch (error) {
    // A refund that already exists is fine; anything else needs a human to look.
    console.error('Refund failed for', paymentIntentId, error);
  }
}

function paymentIntentIdOf(session: Stripe.Checkout.Session): string | null {
  const intent = session.payment_intent;
  return typeof intent === 'string' ? intent : (intent?.id ?? null);
}

/**
 * Turns a paid Checkout Session into a confirmed order. Safe to call any number of
 * times for the same session (webhook retries, the success page and the webhook racing).
 */
export async function fulfillCheckoutSession(session: Stripe.Checkout.Session): Promise<void> {
  const orderId = session.metadata?.orderId;
  if (!orderId || !ObjectId.isValid(orderId)) return;

  const order = await orders().findOne({ _id: new ObjectId(orderId) });
  if (!order) return;

  const intentId = paymentIntentIdOf(session);

  // Never trust the browser or the session alone: it must be paid and match our stored amount.
  if (!sessionMatchesOrder(session, order as never)) {
    if (session.payment_status === 'paid') {
      await refundIntent(intentId, 'amount_mismatch');
      await payments().updateOne({ orderId: order._id }, { $set: { status: 'failed' } });
    }
    return;
  }

  // The same session was already processed.
  if (order.paymentStatus === 'paid' && order.stripeSessionId === session.id) return;

  // A second payment for an order that is already paid is returned to the buyer.
  if (order.paymentStatus === 'paid' || order.status === 'cancelled') {
    await refundIntent(intentId, 'duplicate_payment');
    return;
  }

  const now = new Date();

  // Claim the order atomically so concurrent callers cannot both succeed.
  const claimed = await orders().updateOne(
    { _id: order._id, paymentStatus: 'unpaid', status: 'pending' },
    {
      $set: {
        paymentStatus: 'paid',
        status: 'confirmed',
        stripeSessionId: session.id,
        stripePaymentIntentId: intentId,
        paidAt: now,
        updatedAt: now,
      },
      $push: {
        timeline: {
          $each: [
            { status: 'paid', label: 'Payment received', at: now },
            { status: 'confirmed', label: 'Order confirmed', at: now },
          ],
        },
      } as never,
    },
  );
  if (claimed.modifiedCount === 0) return;

  // Reserve the listing; if someone else bought it first, give the money back.
  const reserved = await listings().updateOne(
    { _id: order.listingId, status: { $in: PUBLIC_LISTING_STATUSES } },
    { $set: { status: 'sold', isFeatured: false, soldAt: now, updatedAt: now } },
  );

  if (reserved.matchedCount === 0) {
    await orders().updateOne(
      { _id: order._id },
      {
        $set: { status: 'refunded', paymentStatus: 'refunded', updatedAt: now },
        $push: {
          timeline: {
            status: 'refunded',
            label: 'Refunded: item was no longer available',
            at: now,
          },
        } as never,
      },
    );
    await payments().updateOne({ orderId: order._id }, { $set: { status: 'refunded' } });
    await refundIntent(intentId, 'listing_unavailable');
    await createNotification({
      userId: order.buyerId as ObjectId,
      type: 'order_refunded',
      title: 'Your payment was refunded',
      message: `"${order.listingSnapshot?.title}" sold to another buyer first, so you were not charged.`,
      link: `/dashboard/orders/${order._id.toString()}`,
    });
    return;
  }

  await payments().updateOne(
    { orderId: order._id },
    {
      $set: {
        status: 'paid',
        method: session.payment_method_types?.[0] ?? 'card',
        stripePaymentIntentId: intentId,
        gatewayResponse: {
          sessionId: session.id,
          paymentIntent: intentId,
          paymentStatus: session.payment_status,
          amountTotal: session.amount_total,
          currency: session.currency,
          customerEmail: session.customer_details?.email ?? null,
        },
        paidAt: now,
      },
    },
  );

  // Other open checkouts for this listing can no longer succeed.
  const rivals = await orders()
    .find({
      listingId: order.listingId,
      _id: { $ne: order._id },
      status: 'pending',
      paymentStatus: 'unpaid',
    })
    .toArray();
  for (const rival of rivals) {
    if (rival.stripeSessionId) {
      await getStripe()
        .checkout.sessions.expire(rival.stripeSessionId as string)
        .catch(() => undefined);
    }
    await orders().updateOne(
      { _id: rival._id },
      {
        $set: { status: 'cancelled', updatedAt: now },
        $push: {
          timeline: { status: 'cancelled', label: 'Cancelled: item sold', at: now },
        } as never,
      },
    );
  }

  await Promise.all([
    createNotification({
      userId: order.sellerId as ObjectId,
      type: 'order_placed',
      title: 'You have a new order',
      message: `"${order.listingSnapshot?.title}" was purchased. Please ship it soon.`,
      link: '/dashboard/seller/sales',
    }),
    createNotification({
      userId: order.buyerId as ObjectId,
      type: 'payment_success',
      title: 'Payment successful',
      message: `Your order for "${order.listingSnapshot?.title}" is confirmed.`,
      link: `/dashboard/orders/${order._id.toString()}`,
    }),
  ]);
}

/** Marks an order as abandoned when its Checkout Session expires unpaid. */
export async function handleExpiredSession(session: Stripe.Checkout.Session): Promise<void> {
  const orderId = session.metadata?.orderId;
  if (!orderId || !ObjectId.isValid(orderId)) return;

  const now = new Date();
  const result = await orders().updateOne(
    {
      _id: new ObjectId(orderId),
      paymentStatus: 'unpaid',
      status: 'pending',
      stripeSessionId: session.id,
    },
    {
      $set: { status: 'cancelled', paymentStatus: 'failed', updatedAt: now },
      $push: { timeline: { status: 'cancelled', label: 'Checkout expired', at: now } } as never,
    },
  );
  if (result.modifiedCount > 0) {
    await payments().updateOne({ orderId: new ObjectId(orderId) }, { $set: { status: 'failed' } });
  }
}

/**
 * Called by the success page: asks Stripe directly for the session and fulfils it.
 * This makes payments work even if the webhook is delayed or not running locally.
 */
export async function syncOrderPayment(orderId: string, buyerId: string) {
  const order = await orders().findOne({
    _id: new ObjectId(orderId),
    buyerId: new ObjectId(buyerId),
  });
  if (!order) throw AppError.notFound('Order not found');

  if (order.paymentStatus !== 'paid' && order.stripeSessionId) {
    const session = await getStripe().checkout.sessions.retrieve(order.stripeSessionId as string);
    if (session.payment_status === 'paid') {
      await fulfillCheckoutSession(session);
    }
  }

  const fresh = await orders().findOne(
    { _id: order._id },
    { projection: { status: 1, paymentStatus: 1 } },
  );
  return { status: fresh?.status as string, paymentStatus: fresh?.paymentStatus as string };
}

/** Releases an unpaid checkout the buyer walked away from. */
export async function abandonUnpaidOrder(orderId: string, buyerId: string) {
  const order = await orders().findOne({
    _id: new ObjectId(orderId),
    buyerId: new ObjectId(buyerId),
  });
  if (!order) throw AppError.notFound('Order not found');
  if (order.status !== 'pending' || order.paymentStatus !== 'unpaid') {
    throw AppError.conflict('Only unpaid orders can be cancelled');
  }

  if (order.stripeSessionId) {
    await getStripe()
      .checkout.sessions.expire(order.stripeSessionId as string)
      .catch(() => undefined);
  }

  const now = new Date();
  await orders().updateOne(
    { _id: order._id, status: 'pending', paymentStatus: 'unpaid' },
    {
      $set: { status: 'cancelled', updatedAt: now },
      $push: { timeline: { status: 'cancelled', label: 'Cancelled by buyer', at: now } } as never,
    },
  );
  await payments().updateOne({ orderId: order._id }, { $set: { status: 'failed' } });
}

/** Admin refund: returns the money through Stripe and puts the item back on sale. */
export async function refundOrder(orderId: string, reason?: string) {
  const order = await orders().findOne({ _id: new ObjectId(orderId) });
  if (!order) throw AppError.notFound('Order not found');
  if (
    order.paymentStatus !== 'paid' ||
    !['confirmed', 'shipped', 'delivered'].includes(order.status as string)
  ) {
    throw AppError.conflict('This order cannot be refunded');
  }
  if (!order.stripePaymentIntentId) {
    throw AppError.conflict('This order has no payment to refund');
  }

  await getStripe().refunds.create({
    payment_intent: order.stripePaymentIntentId as string,
    metadata: { orderId, reason: reason ?? 'admin_refund' },
  });

  const now = new Date();
  await orders().updateOne(
    { _id: order._id },
    {
      $set: { status: 'refunded', paymentStatus: 'refunded', updatedAt: now },
      $push: { timeline: { status: 'refunded', label: 'Refunded', at: now } } as never,
    },
  );
  await payments().updateOne(
    { orderId: order._id },
    { $set: { status: 'refunded', refundedAt: now } },
  );

  // The item never reached the buyer, so it can be sold again.
  await listings().updateOne(
    { _id: order.listingId, status: 'sold' },
    { $set: { status: 'approved', updatedAt: now }, $unset: { soldAt: '' } },
  );

  const message = `"${order.listingSnapshot?.title}" was refunded.${reason ? ` Reason: ${reason}` : ''}`;
  await Promise.all([
    createNotification({
      userId: order.buyerId as ObjectId,
      type: 'order_refunded',
      title: 'Your order was refunded',
      message,
      link: `/dashboard/orders/${orderId}`,
    }),
    createNotification({
      userId: order.sellerId as ObjectId,
      type: 'order_refunded',
      title: 'An order was refunded',
      message,
      link: '/dashboard/seller/sales',
    }),
  ]);
}
