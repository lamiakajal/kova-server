export const orderStatuses = [
  'pending',
  'confirmed',
  'shipped',
  'delivered',
  'cancelled',
  'refunded',
] as const;
export type OrderStatus = (typeof orderStatuses)[number];

export const paymentStatuses = ['unpaid', 'paid', 'failed', 'refunded'] as const;
export type PaymentStatus = (typeof paymentStatuses)[number];

export interface ShippingAddress {
  fullName: string;
  phone: string;
  line1: string;
  line2?: string;
  city: string;
  state?: string;
  postalCode: string;
  country: string;
}

export interface TimelineEntry {
  status: OrderStatus | 'paid';
  label: string;
  at: Date;
}

export interface OrderDto {
  id: string;
  status: OrderStatus;
  paymentStatus: PaymentStatus;
  amount: number;
  currency: string;
  listing: {
    id: string;
    title: string;
    image: string | null;
    condition?: string;
    location?: string;
  };
  buyer: { id: string; name: string } | null;
  seller: { id: string; name: string; businessName: string | null } | null;
  shippingAddress: ShippingAddress | null;
  payment: { transactionId: string; method: string | null } | null;
  timeline: { status: string; label: string; at: string }[];
  review: { rating: number; comment: string; createdAt: string } | null;
  createdAt: string;
  updatedAt: string;
}
