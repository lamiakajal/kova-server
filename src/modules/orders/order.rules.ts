import type { OrderStatus, PaymentStatus } from './order.types.js';

interface OrderState {
  status: OrderStatus;
  paymentStatus: PaymentStatus;
}

/** Order lifecycle rules, kept pure so they are easy to test and reuse. */
export const canShip = (order: OrderState) =>
  order.status === 'confirmed' && order.paymentStatus === 'paid';

export const canMarkDelivered = (order: OrderState) =>
  order.status === 'shipped' && order.paymentStatus === 'paid';

/** Buyers can only abandon an order they have not paid for. */
export const canCancelUnpaid = (order: OrderState) =>
  order.status === 'pending' && order.paymentStatus === 'unpaid';

export const canRefund = (order: OrderState) =>
  order.paymentStatus === 'paid' && ['confirmed', 'shipped', 'delivered'].includes(order.status);

/** Converts a dollar amount to the integer cents Stripe expects. */
export const toCents = (amount: number) => Math.round(amount * 100);

export function buildTransactionId(now = Date.now(), random = Math.random()): string {
  const suffix = Math.floor(random * 36 ** 6)
    .toString(36)
    .toUpperCase()
    .padStart(6, '0');
  return `KOVA-${now.toString(36).toUpperCase()}-${suffix}`;
}

interface SessionLike {
  payment_status: string;
  amount_total: number | null;
  currency: string | null;
}

/** A completed session only counts if it was paid and matches the amount stored in our database. */
export function sessionMatchesOrder(
  session: SessionLike,
  order: { amount: number; currency: string },
) {
  return (
    session.payment_status === 'paid' &&
    session.amount_total === toCents(order.amount) &&
    session.currency?.toLowerCase() === order.currency.toLowerCase()
  );
}
