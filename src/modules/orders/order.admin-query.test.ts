import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { adminOrdersQuerySchema } from './order.schema.js';

describe('adminOrdersQuerySchema', () => {
  it('accepts a date range', () => {
    const result = adminOrdersQuerySchema.parse({ from: '2026-12-01', to: '2026-12-22' });
    assert.equal(result.from, '2026-12-01');
    assert.equal(result.to, '2026-12-22');
  });

  it('rejects dates that are not YYYY-MM-DD', () => {
    assert.equal(adminOrdersQuerySchema.safeParse({ from: '22/12/2026' }).success, false);
    assert.equal(adminOrdersQuerySchema.safeParse({ to: 'yesterday' }).success, false);
  });
});
