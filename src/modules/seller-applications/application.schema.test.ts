import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { createApplicationSchema, decisionSchema } from './application.schema.js';

const valid = {
  businessName: 'North Street Vintage',
  businessDescription: 'Restored furniture and books sourced across Portugal.',
  document: { publicId: 'kova/documents/abc123', format: 'pdf' },
};

describe('createApplicationSchema', () => {
  it('accepts a complete application', () => {
    assert.doesNotThrow(() => createApplicationSchema.parse(valid));
  });

  it('only accepts documents from the documents folder', () => {
    assert.throws(() =>
      createApplicationSchema.parse({
        ...valid,
        document: { publicId: 'kova/listings/abc', format: 'jpg' },
      }),
    );
    assert.throws(() =>
      createApplicationSchema.parse({
        ...valid,
        document: { publicId: 'kova/documents/../x', format: 'jpg' },
      }),
    );
  });

  it('rejects short descriptions and unsupported formats', () => {
    assert.throws(() =>
      createApplicationSchema.parse({ ...valid, businessDescription: 'too short' }),
    );
    assert.throws(() =>
      createApplicationSchema.parse({
        ...valid,
        document: { publicId: 'kova/documents/a', format: 'exe' },
      }),
    );
  });
});

describe('decisionSchema', () => {
  it('only allows approve or reject', () => {
    assert.doesNotThrow(() => decisionSchema.parse({ decision: 'approve' }));
    assert.doesNotThrow(() =>
      decisionSchema.parse({ decision: 'reject', note: 'Blurry document' }),
    );
    assert.throws(() => decisionSchema.parse({ decision: 'maybe' }));
  });
});
