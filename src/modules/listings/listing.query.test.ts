import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { ObjectId } from 'mongodb';
import { buildListingFilter, buildListingSort, escapeRegex } from './listing.query.js';
import { listListingsQuerySchema } from './listing.schema.js';

const empty = {
  search: undefined,
  location: undefined,
  minPrice: undefined,
  maxPrice: undefined,
  condition: [],
};

describe('buildListingFilter', () => {
  it('only matches publicly visible listings', () => {
    const filter = buildListingFilter(empty);
    assert.deepEqual(filter.status, { $in: ['approved', 'active'] });
  });

  it('limits results to one seller when asked', () => {
    const seller = new ObjectId().toString();
    const filter = buildListingFilter({ ...empty, seller });
    assert.equal(String(filter.sellerId), seller);
    assert.equal(buildListingFilter(empty).sellerId, undefined);
  });

  it('rejects an invalid seller id in the query string', () => {
    assert.equal(listListingsQuerySchema.safeParse({ seller: 'nope' }).success, false);
  });

  it('applies price range operators', () => {
    const filter = buildListingFilter({ ...empty, minPrice: 50, maxPrice: 200 });
    assert.deepEqual(filter.price, { $gte: 50, $lte: 200 });
  });

  it('supports a one-sided price range', () => {
    assert.deepEqual(buildListingFilter({ ...empty, minPrice: 50 }).price, { $gte: 50 });
    assert.deepEqual(buildListingFilter({ ...empty, maxPrice: 80 }).price, { $lte: 80 });
  });

  it('filters by one or more conditions', () => {
    const filter = buildListingFilter({ ...empty, condition: ['used', 'like-new'] });
    assert.deepEqual(filter.condition, { $in: ['used', 'like-new'] });
  });

  it('filters by category id', () => {
    const categoryId = new ObjectId();
    assert.equal(buildListingFilter(empty, { categoryId }).categoryId, categoryId);
  });

  it('requires every search word in the title or description', () => {
    const filter = buildListingFilter({ ...empty, search: 'iphone 13' });
    assert.equal(filter.$and?.length, 2);
  });

  it('escapes regular expression characters in user input', () => {
    assert.equal(escapeRegex('a.b*c(d)'), 'a\\.b\\*c\\(d\\)');
    const filter = buildListingFilter({ ...empty, location: '.*' });
    assert.ok(filter.location instanceof RegExp);
    assert.equal(filter.location.test('Lisbon'), false);
  });
});

describe('buildListingSort', () => {
  it('maps each sort option and keeps a stable tiebreaker', () => {
    assert.deepEqual(buildListingSort('price_asc'), { price: 1, _id: -1 });
    assert.deepEqual(buildListingSort('price_desc'), { price: -1, _id: -1 });
    assert.equal(buildListingSort('popular').views, -1);
    assert.equal(buildListingSort('newest').createdAt, -1);
  });
});

describe('listListingsQuerySchema', () => {
  it('applies defaults', () => {
    const query = listListingsQuerySchema.parse({});
    assert.equal(query.page, 1);
    assert.equal(query.limit, 12);
    assert.equal(query.sort, 'newest');
    assert.deepEqual(query.condition, []);
  });

  it('parses prices and condition lists', () => {
    const query = listListingsQuerySchema.parse({
      minPrice: '10',
      maxPrice: '99',
      condition: 'used,new',
    });
    assert.equal(query.minPrice, 10);
    assert.equal(query.maxPrice, 99);
    assert.deepEqual(query.condition, ['used', 'new']);
  });

  it('rejects invalid input', () => {
    assert.throws(() => listListingsQuerySchema.parse({ sort: 'random' }));
    assert.throws(() => listListingsQuerySchema.parse({ condition: 'broken' }));
    assert.throws(() => listListingsQuerySchema.parse({ minPrice: '500', maxPrice: '10' }));
    assert.throws(() => listListingsQuerySchema.parse({ limit: '500' }));
    assert.throws(() => listListingsQuerySchema.parse({ minPrice: 'abc' }));
  });
});
