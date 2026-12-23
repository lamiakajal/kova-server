import { z } from 'zod';
import { orderStatuses, paymentStatuses } from './order.types.js';

export const shippingAddressSchema = z.object({
  fullName: z.string().trim().min(2, 'Enter the recipient name').max(100),
  phone: z
    .string()
    .trim()
    .min(6, 'Enter a phone number')
    .max(30)
    .regex(/^[\d\s()+-]+$/, 'Phone can only contain digits, spaces and + - ( )'),
  line1: z.string().trim().min(3, 'Enter the street address').max(150),
  line2: z
    .string()
    .trim()
    .max(150)
    .optional()
    .transform((value) => value || undefined),
  city: z.string().trim().min(2, 'Enter the city').max(80),
  state: z
    .string()
    .trim()
    .max(80)
    .optional()
    .transform((value) => value || undefined),
  postalCode: z.string().trim().min(2, 'Enter the postal code').max(20),
  country: z.string().trim().min(2, 'Enter the country').max(80),
});

export const checkoutSchema = z.object({
  listingId: z.string().regex(/^[a-f\d]{24}$/i, 'Invalid listing'),
  shippingAddress: shippingAddressSchema,
});

export const listOrdersQuerySchema = z.object({
  status: z.enum(orderStatuses).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(10),
});

export const adminOrdersQuerySchema = listOrdersQuerySchema.extend({
  paymentStatus: z.enum(paymentStatuses).optional(),
  search: z.string().trim().max(100).optional(),
  // Inclusive date range on the order date, as YYYY-MM-DD.
  from: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'Use the format YYYY-MM-DD')
    .optional(),
  to: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'Use the format YYYY-MM-DD')
    .optional(),
});

export const refundSchema = z.object({
  reason: z.string().trim().max(300).optional(),
});
