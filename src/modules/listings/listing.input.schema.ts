import { z } from 'zod';
import { listingConditions } from './listing.types.js';

/** Only images that were uploaded to our own Cloudinary account are accepted. */
export function isCloudinaryImageUrl(value: string, cloudName: string | undefined): boolean {
  if (!cloudName) return false;
  try {
    const url = new URL(value);
    return (
      url.protocol === 'https:' &&
      url.hostname === 'res.cloudinary.com' &&
      url.pathname.startsWith(`/${cloudName}/image/upload/`)
    );
  } catch {
    return false;
  }
}

export function buildListingInputSchema(cloudName: string | undefined) {
  return z.object({
    title: z.string().trim().min(3, 'Title must be at least 3 characters').max(120),
    description: z.string().trim().min(20, 'Description must be at least 20 characters').max(5000),
    price: z.coerce
      .number()
      .min(1, 'Price must be at least 1')
      .max(10_000_000, 'Price is too high')
      .refine((value) => Number.isFinite(value) && Math.round(value * 100) === value * 100, {
        message: 'Price can have at most two decimal places',
      }),
    categoryId: z.string().regex(/^[a-f\d]{24}$/i, 'Choose a category'),
    condition: z.enum(listingConditions),
    location: z.string().trim().min(2, 'Enter a location').max(100),
    images: z
      .array(
        z.string().refine((value) => isCloudinaryImageUrl(value, cloudName), {
          message: 'Images must be uploaded through Kova',
        }),
      )
      .min(1, 'Add at least one image')
      .max(6, 'You can add up to 6 images'),
  });
}

export type ListingInput = z.infer<ReturnType<typeof buildListingInputSchema>>;

export const sellerListingsQuerySchema = z.object({
  status: z.enum(['pending', 'approved', 'rejected', 'sold', 'active']).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(10),
});

export const adminListingsQuerySchema = z.object({
  status: z.enum(['pending', 'approved', 'rejected', 'sold', 'active']).optional(),
  search: z.string().trim().max(100).optional(),
  sellerId: z
    .string()
    .regex(/^[a-f\d]{24}$/i, 'Invalid seller')
    .optional(),
  sort: z.enum(['newest', 'oldest', 'price_asc', 'price_desc']).default('newest'),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(12),
});

export const moderationSchema = z.object({
  status: z.enum(['approved', 'rejected']),
  reason: z.string().trim().max(500).optional(),
});

export const featuredSchema = z.object({ isFeatured: z.boolean() });
