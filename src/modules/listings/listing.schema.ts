import { z } from 'zod';
import { listingConditions } from './listing.types.js';

export const listingSorts = ['newest', 'price_asc', 'price_desc', 'popular'] as const;
export type ListingSort = (typeof listingSorts)[number];

const optionalText = z
  .string()
  .trim()
  .max(100)
  .optional()
  .transform((value) => (value ? value : undefined));

const optionalPrice = z
  .string()
  .trim()
  .optional()
  .transform((value) => (value === undefined || value === '' ? undefined : Number(value)))
  .pipe(z.number().min(0).max(1_000_000_000).optional());

export const listListingsQuerySchema = z
  .object({
    search: optionalText,
    category: optionalText,
    location: optionalText,
    // A seller's id, used by the public seller profile page.
    seller: z
      .string()
      .regex(/^[a-f\d]{24}$/i, 'Invalid seller')
      .optional(),
    minPrice: optionalPrice,
    maxPrice: optionalPrice,
    // Comma separated list, e.g. `used,like-new`
    condition: z
      .string()
      .optional()
      .transform((value) =>
        value
          ? value
              .split(',')
              .map((part) => part.trim())
              .filter(Boolean)
          : [],
      )
      .pipe(z.array(z.enum(listingConditions))),
    sort: z.enum(listingSorts).default('newest'),
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(48).default(12),
  })
  .refine(
    (query) =>
      query.minPrice === undefined ||
      query.maxPrice === undefined ||
      query.minPrice <= query.maxPrice,
    { message: 'minPrice cannot be greater than maxPrice', path: ['minPrice'] },
  );

export type ListListingsQuery = z.infer<typeof listListingsQuerySchema>;

export const featuredQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(24).default(8),
});

export const objectIdParamSchema = z.object({
  id: z.string().regex(/^[a-f\d]{24}$/i, 'Invalid id'),
});
