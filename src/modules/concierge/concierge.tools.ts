import { listListingsQuerySchema } from '../listings/listing.schema.js';
import type { ListingDto, PaginatedListings } from '../listings/listing.types.js';
import type { CategoryDto } from '../categories/category.types.js';

/** What the model is allowed to see about a listing. No seller details, no contact information. */
export interface SafeListing {
  id: string;
  title: string;
  price: number;
  condition: string;
  location: string;
  category: string | null;
  description: string;
}

/** What the chat window needs to draw a card. */
export interface ListingCard {
  id: string;
  title: string;
  price: number;
  condition: string;
  location: string;
  category: string | null;
  image: string | null;
}

export const toSafeListing = (listing: ListingDto): SafeListing => ({
  id: listing.id,
  title: listing.title,
  price: listing.price,
  condition: listing.condition,
  location: listing.location,
  category: listing.category?.name ?? null,
  description: listing.description.slice(0, 160),
});

export const toListingCard = (listing: ListingDto): ListingCard => ({
  id: listing.id,
  title: listing.title,
  price: listing.price,
  condition: listing.condition,
  location: listing.location,
  category: listing.category?.name ?? null,
  image: listing.images[0] ?? null,
});

export const toolDeclarations = [
  {
    functionDeclarations: [
      {
        name: 'search_listings',
        description:
          'Search live, approved Kova listings. Use it whenever the visitor wants to find, compare or price products. Prices are in USD.',
        parameters: {
          type: 'OBJECT',
          properties: {
            query: {
              type: 'STRING',
              description: 'Keywords such as "iphone" or "walnut sideboard".',
            },
            category: {
              type: 'STRING',
              description: 'Category slug, e.g. "electronics" or "home-appliances".',
            },
            minPrice: { type: 'NUMBER', description: 'Minimum price in USD.' },
            maxPrice: { type: 'NUMBER', description: 'Maximum price in USD.' },
            condition: {
              type: 'ARRAY',
              items: { type: 'STRING', enum: ['new', 'like-new', 'used', 'refurbished'] },
              description: 'Acceptable conditions.',
            },
            location: {
              type: 'STRING',
              description: 'City or country, e.g. "Lisbon" or "Canada".',
            },
            sort: {
              type: 'STRING',
              enum: ['newest', 'price_asc', 'price_desc', 'popular'],
              description: 'Result order. Use price_asc for cheapest first.',
            },
          },
        },
      },
      {
        name: 'list_categories',
        description:
          'List the active categories on Kova with their slugs and how many listings each has.',
        parameters: { type: 'OBJECT', properties: {} },
      },
    ],
  },
];

const text = (value: unknown) =>
  typeof value === 'string' && value.trim() ? value.trim().slice(0, 100) : undefined;
const price = (value: unknown) =>
  typeof value === 'number' && Number.isFinite(value) && value >= 0 ? String(value) : undefined;

/** Turns model-supplied arguments into a validated listing query. Anything unexpected is dropped. */
export function toSearchQuery(args: Record<string, unknown>) {
  const conditions = Array.isArray(args.condition)
    ? args.condition.filter((value): value is string => typeof value === 'string')
    : [];

  return listListingsQuerySchema.safeParse({
    search: text(args.query),
    category: text(args.category),
    location: text(args.location),
    minPrice: price(args.minPrice),
    maxPrice: price(args.maxPrice),
    condition: conditions.join(','),
    sort: typeof args.sort === 'string' ? args.sort : undefined,
    page: '1',
    limit: '6',
  });
}

export interface ToolDeps {
  searchListings: (
    query: ReturnType<typeof listListingsQuerySchema.parse>,
  ) => Promise<PaginatedListings>;
  listCategories: () => Promise<CategoryDto[]>;
}

export interface ToolResult {
  response: Record<string, unknown>;
  /** Listings found by this call, kept so the chat can show cards. */
  listings?: ListingDto[];
}

export async function executeTool(
  name: string,
  args: Record<string, unknown>,
  deps: ToolDeps,
): Promise<ToolResult> {
  if (name === 'search_listings') {
    const parsed = toSearchQuery(args);
    if (!parsed.success) {
      return { response: { error: 'Those filters were not valid. Try simpler search terms.' } };
    }

    const result = await deps.searchListings(parsed.data);
    return {
      response: {
        totalMatches: result.pagination.total,
        listings: result.items.map(toSafeListing),
      },
      listings: result.items,
    };
  }

  if (name === 'list_categories') {
    const categories = await deps.listCategories();
    return {
      response: {
        categories: categories.map((category) => ({
          name: category.name,
          slug: category.slug,
          listings: category.listingCount,
        })),
      },
    };
  }

  return { response: { error: `Unknown tool: ${name}` } };
}
