import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { contactSchema, listMessagesQuerySchema } from './contact.schema.js';

const valid = {
  name: 'Ada Lovelace',
  email: 'ada@example.com',
  subject: 'Question about shipping',
  message: 'Hello, could you tell me how shipping works for large items?',
};

describe('contactSchema', () => {
  it('accepts a complete message', () => {
    assert.doesNotThrow(() => contactSchema.parse(valid));
  });

  it('rejects missing or malformed fields', () => {
    assert.throws(() => contactSchema.parse({ ...valid, email: 'nope' }));
    assert.throws(() => contactSchema.parse({ ...valid, name: '' }));
    assert.throws(() => contactSchema.parse({ ...valid, message: 'short' }));
    assert.throws(() => contactSchema.parse({ ...valid, message: 'x'.repeat(2001) }));
  });

  it('keeps the honeypot field so the route can detect bots', () => {
    assert.equal(
      contactSchema.parse({ ...valid, website: 'http://spam.example' }).website,
      'http://spam.example',
    );
  });
});

describe('listMessagesQuerySchema', () => {
  it('applies defaults and validates the status filter', () => {
    assert.equal(listMessagesQuerySchema.parse({}).page, 1);
    assert.throws(() => listMessagesQuerySchema.parse({ status: 'archived' }));
  });
});
