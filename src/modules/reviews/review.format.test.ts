import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { maskName, roundRating } from './review.format.js';
import { createReviewSchema } from './review.schema.js';

describe('maskName', () => {
  it('keeps the first name and the last initial', () => {
    assert.equal(maskName('Ada Lovelace'), 'Ada L.');
    assert.equal(maskName('  mary  jane   watson '), 'mary W.');
  });

  it('handles single names and empty values', () => {
    assert.equal(maskName('Plato'), 'Plato');
    assert.equal(maskName(''), 'Kova member');
    assert.equal(maskName(null), 'Kova member');
  });
});

describe('roundRating', () => {
  it('rounds to one decimal and handles no reviews', () => {
    assert.equal(roundRating(14, 3), 4.7);
    assert.equal(roundRating(5, 1), 5);
    assert.equal(roundRating(0, 0), null);
  });
});

describe('createReviewSchema', () => {
  const orderId = 'a'.repeat(24);

  it('accepts a rating with or without a comment', () => {
    assert.equal(createReviewSchema.parse({ orderId, rating: '5' }).rating, 5);
    assert.equal(
      createReviewSchema.parse({ orderId, rating: 4, comment: '  Great  ' }).comment,
      'Great',
    );
    assert.equal(
      createReviewSchema.parse({ orderId, rating: 4, comment: '   ' }).comment,
      undefined,
    );
  });

  it('rejects out of range or fractional ratings and bad ids', () => {
    assert.throws(() => createReviewSchema.parse({ orderId, rating: 0 }));
    assert.throws(() => createReviewSchema.parse({ orderId, rating: 6 }));
    assert.throws(() => createReviewSchema.parse({ orderId, rating: 3.5 }));
    assert.throws(() => createReviewSchema.parse({ orderId: 'nope', rating: 5 }));
  });
});
