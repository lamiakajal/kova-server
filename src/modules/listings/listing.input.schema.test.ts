import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { buildListingInputSchema, isCloudinaryImageUrl } from './listing.input.schema.js';

const cloud = 'demo-cloud';
const validImage = `https://res.cloudinary.com/${cloud}/image/upload/v1/kova/listings/a.jpg`;

const valid = {
  title: 'Vintage film camera',
  description: 'A well kept camera with a leather strap and original lens cap.',
  price: '240.50',
  categoryId: 'a'.repeat(24),
  condition: 'used',
  location: 'Berlin, Germany',
  images: [validImage],
};

describe('isCloudinaryImageUrl', () => {
  it('accepts uploads from the configured account', () => {
    assert.equal(isCloudinaryImageUrl(validImage, cloud), true);
  });

  it('rejects other hosts, accounts and protocols', () => {
    assert.equal(isCloudinaryImageUrl('https://evil.example/a.jpg', cloud), false);
    assert.equal(
      isCloudinaryImageUrl(`https://res.cloudinary.com/other/image/upload/a.jpg`, cloud),
      false,
    );
    assert.equal(isCloudinaryImageUrl(validImage.replace('https', 'http'), cloud), false);
    assert.equal(isCloudinaryImageUrl('not a url', cloud), false);
    assert.equal(isCloudinaryImageUrl(validImage, undefined), false);
  });
});

describe('listing input schema', () => {
  const schema = buildListingInputSchema(cloud);

  it('parses a valid listing and coerces the price', () => {
    const parsed = schema.parse(valid);
    assert.equal(parsed.price, 240.5);
  });

  it('rejects bad prices', () => {
    assert.throws(() => schema.parse({ ...valid, price: '0' }));
    assert.throws(() => schema.parse({ ...valid, price: '-5' }));
    assert.throws(() => schema.parse({ ...valid, price: '10.999' }));
    assert.throws(() => schema.parse({ ...valid, price: 'abc' }));
  });

  it('requires between one and six uploaded images', () => {
    assert.throws(() => schema.parse({ ...valid, images: [] }));
    assert.throws(() => schema.parse({ ...valid, images: Array(7).fill(validImage) }));
    assert.throws(() => schema.parse({ ...valid, images: ['https://evil.example/a.jpg'] }));
  });

  it('rejects an invalid category or condition', () => {
    assert.throws(() => schema.parse({ ...valid, categoryId: 'nope' }));
    assert.throws(() => schema.parse({ ...valid, condition: 'broken' }));
  });
});
