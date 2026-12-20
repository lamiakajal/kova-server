import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { AppError } from '../../utils/app-error.js';
import type { CategoryDto } from '../categories/category.types.js';
import type { ListingDto, PaginatedListings } from '../listings/listing.types.js';
import { chatRequestSchema } from './concierge.schema.js';
import { runConcierge } from './concierge.service.js';
import { toSearchQuery } from './concierge.tools.js';
import { createGeminiCaller, type GeminiRequest, type GeminiResponse } from './gemini.client.js';

const listing = {
  id: 'a'.repeat(24),
  title: 'Refurbished iPhone 13',
  description: 'Midnight colour with a fresh battery and the original box. '.repeat(5),
  images: ['https://res.cloudinary.com/demo/image/upload/phone.jpg'],
  price: 410,
  condition: 'refurbished',
  location: 'Toronto, Canada',
  status: 'approved',
  isFeatured: true,
  views: 10,
  rejectionReason: null,
  createdAt: new Date().toISOString(),
  category: { id: 'c1', name: 'Electronics', slug: 'electronics' },
  seller: {
    id: 's1',
    name: 'Private Seller',
    businessName: 'Secret Shop',
    image: null,
    verified: true,
    memberSince: null,
  },
} as unknown as ListingDto;

const categories: CategoryDto[] = [
  {
    id: 'c1',
    name: 'Electronics',
    slug: 'electronics',
    description: '',
    image: '',
    listingCount: 4,
  },
];

function makeDeps(responses: GeminiResponse[], onSearch?: (query: unknown) => void) {
  const requests: GeminiRequest[] = [];
  let call = 0;

  return {
    requests,
    deps: {
      callModel: async (request: GeminiRequest) => {
        requests.push(JSON.parse(JSON.stringify(request)));
        return responses[Math.min(call++, responses.length - 1)]!;
      },
      searchListings: async (query: unknown): Promise<PaginatedListings> => {
        onSearch?.(query);
        return { items: [listing], pagination: { page: 1, limit: 6, total: 1, totalPages: 1 } };
      },
      listCategories: async () => categories,
    },
  };
}

const textResponse = (text: string): GeminiResponse => ({
  candidates: [{ content: { role: 'model', parts: [{ text }] } }],
});

const callResponse = (name: string, args: Record<string, unknown>): GeminiResponse => ({
  candidates: [{ content: { role: 'model', parts: [{ functionCall: { name, args } }] } }],
});

describe('runConcierge', () => {
  it('searches real listings through a tool call and returns cards from the database', async () => {
    let captured: Record<string, unknown> = {};
    const { deps, requests } = makeDeps(
      [
        callResponse('search_listings', {
          query: 'iphone',
          maxPrice: 500,
          condition: ['used', 'refurbished'],
        }),
        textResponse('The Refurbished iPhone 13 at $410 fits your budget.'),
      ],
      (query) => (captured = query as Record<string, unknown>),
    );

    const result = await runConcierge(
      [{ role: 'user', content: 'I need a used iPhone under $500' }],
      deps,
    );

    assert.equal(result.reply, 'The Refurbished iPhone 13 at $410 fits your budget.');
    assert.equal(captured.search, 'iphone');
    assert.equal(captured.maxPrice, 500);
    assert.deepEqual(captured.condition, ['used', 'refurbished']);
    assert.equal(captured.limit, 6);

    assert.equal(result.listings.length, 1);
    assert.equal(result.listings[0]?.id, listing.id);
    assert.equal(result.listings[0]?.image, listing.images[0]);

    // The model only ever sees safe fields: no seller, no images, trimmed description.
    const toolReply = JSON.stringify(requests[1]?.contents.at(-1));
    assert.ok(toolReply.includes('Refurbished iPhone 13'));
    assert.ok(!toolReply.includes('Secret Shop'));
    assert.ok(!toolReply.includes('cloudinary'));
  });

  it('answers FAQs without searching', async () => {
    const { deps } = makeDeps([textResponse('You pay securely through Stripe.')]);
    const result = await runConcierge([{ role: 'user', content: 'How do payments work?' }], deps);
    assert.equal(result.reply, 'You pay securely through Stripe.');
    assert.deepEqual(result.listings, []);
  });

  it('tells the model when its filters are invalid instead of querying the database', async () => {
    let searched = false;
    const { deps, requests } = makeDeps(
      [
        callResponse('search_listings', { sort: 'cheapest-ever', minPrice: 5 }),
        textResponse('Let me try again.'),
      ],
      () => (searched = true),
    );

    await runConcierge([{ role: 'user', content: 'cheap stuff' }], deps);
    assert.equal(searched, false);
    assert.ok(JSON.stringify(requests[1]?.contents.at(-1)).includes('not valid'));
  });

  it('falls back politely when the model returns nothing', async () => {
    const { deps } = makeDeps([{ candidates: [] }]);
    const result = await runConcierge([{ role: 'user', content: 'hello' }], deps);
    assert.match(result.reply, /could not put an answer together/);
  });

  it('stops looping on tool calls and withdraws the tools on the final round', async () => {
    const requestsSeen: GeminiRequest[] = [];
    const deps = {
      callModel: async (request: GeminiRequest) => {
        requestsSeen.push(request);
        return request.tools
          ? callResponse('list_categories', {})
          : textResponse('Here is what I found.');
      },
      searchListings: async (): Promise<PaginatedListings> => ({
        items: [],
        pagination: { page: 1, limit: 6, total: 0, totalPages: 0 },
      }),
      listCategories: async () => categories,
    };

    const result = await runConcierge([{ role: 'user', content: 'what do you have' }], deps);
    assert.equal(result.reply, 'Here is what I found.');
    assert.equal(requestsSeen.length, 4);
    assert.equal(requestsSeen.at(-1)?.tools, undefined);
  });

  it('keeps going if a tool throws', async () => {
    const { deps } = makeDeps([
      callResponse('search_listings', { query: 'x' }),
      textResponse('Something went wrong with search.'),
    ]);
    deps.searchListings = async () => {
      throw new Error('database down');
    };
    const result = await runConcierge([{ role: 'user', content: 'find x' }], deps);
    assert.equal(result.reply, 'Something went wrong with search.');
    assert.deepEqual(result.listings, []);
  });
});

describe('toSearchQuery', () => {
  it('drops unknown or badly typed arguments instead of passing them on', () => {
    const parsed = toSearchQuery({
      query: ['x'],
      minPrice: '10',
      maxPrice: -3,
      condition: ['used', 5],
      sort: 'popular',
    });
    assert.equal(parsed.success, true);
    if (parsed.success) {
      assert.equal(parsed.data.search, undefined);
      assert.equal(parsed.data.minPrice, undefined);
      assert.equal(parsed.data.maxPrice, undefined);
      assert.deepEqual(parsed.data.condition, ['used']);
      assert.equal(parsed.data.sort, 'popular');
    }
  });

  it('rejects a price range that is backwards', () => {
    assert.equal(toSearchQuery({ minPrice: 500, maxPrice: 100 }).success, false);
  });
});

describe('chatRequestSchema', () => {
  it('requires the last message to come from the visitor', () => {
    assert.doesNotThrow(() =>
      chatRequestSchema.parse({ messages: [{ role: 'user', content: 'hi' }] }),
    );
    assert.throws(() =>
      chatRequestSchema.parse({ messages: [{ role: 'assistant', content: 'hi' }] }),
    );
  });

  it('limits length and history size', () => {
    assert.throws(() =>
      chatRequestSchema.parse({ messages: [{ role: 'user', content: 'x'.repeat(1001) }] }),
    );
    const many = Array.from({ length: 13 }, () => ({ role: 'user', content: 'hi' }));
    assert.throws(() => chatRequestSchema.parse({ messages: many }));
    assert.throws(() => chatRequestSchema.parse({ messages: [] }));
  });
});

describe('createGeminiCaller', () => {
  const request: GeminiRequest = { systemInstruction: { parts: [{ text: 's' }] }, contents: [] };

  it('sends the key in a header, not in the URL', async () => {
    let url = '';
    let headers: Record<string, string> = {};
    const caller = createGeminiCaller({
      apiKey: 'secret-key',
      model: 'gemini-test',
      fetchImpl: (async (input: RequestInfo | URL, init?: RequestInit) => {
        url = String(input);
        headers = init?.headers as Record<string, string>;
        return new Response(JSON.stringify({ candidates: [] }), { status: 200 });
      }) as typeof fetch,
    });

    await caller(request);
    assert.ok(url.includes('gemini-test:generateContent'));
    assert.ok(!url.includes('secret-key'));
    assert.equal(headers['x-goog-api-key'], 'secret-key');
  });

  it('maps provider failures to friendly errors', async () => {
    const failing = (status: number) =>
      createGeminiCaller({
        apiKey: 'k',
        model: 'm',
        fetchImpl: (async () => new Response('boom', { status })) as typeof fetch,
      });

    await assert.rejects(
      failing(429)(request),
      (error: unknown) => error instanceof AppError && error.statusCode === 429,
    );
    await assert.rejects(
      failing(500)(request),
      (error: unknown) => error instanceof AppError && error.statusCode === 502,
    );
  });
});
