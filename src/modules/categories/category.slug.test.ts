import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { slugify } from './category.slug.js';

describe('slugify', () => {
  it('lowercases and joins words with hyphens', () => {
    assert.equal(slugify('Home Appliances'), 'home-appliances');
  });

  it('spells out ampersands and drops punctuation', () => {
    assert.equal(slugify('Art & Collectibles!'), 'art-and-collectibles');
  });

  it('removes accents and trims separators', () => {
    assert.equal(slugify('  Café  Décor '), 'cafe-decor');
  });

  it('returns an empty string when nothing usable remains', () => {
    assert.equal(slugify('!!!'), '');
  });
});
