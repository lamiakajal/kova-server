import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { countsByKey, fillMonths, lastMonths, startOfRange } from './stats.utils.js';

describe('lastMonths', () => {
  it('lists months oldest first and crosses year boundaries', () => {
    assert.deepEqual(lastMonths(4, new Date(Date.UTC(2026, 1, 15))), [
      '2025-11',
      '2025-12',
      '2026-01',
      '2026-02',
    ]);
  });

  it('returns a single month when asked for one', () => {
    assert.deepEqual(lastMonths(1, new Date(Date.UTC(2026, 11, 31))), ['2026-12']);
  });
});

describe('startOfRange', () => {
  it('points at the first day of the oldest month', () => {
    assert.equal(
      startOfRange(3, new Date(Date.UTC(2026, 4, 20))).toISOString(),
      '2026-03-01T00:00:00.000Z',
    );
  });
});

describe('fillMonths', () => {
  it('adds zero rows for months without activity and keeps existing values', () => {
    const rows = [{ _id: '2026-02', orders: 3, revenue: 120.5 }];
    const filled = fillMonths(rows, ['2026-01', '2026-02', '2026-03'], ['orders', 'revenue']);
    assert.deepEqual(filled, [
      { month: '2026-01', orders: 0, revenue: 0 },
      { month: '2026-02', orders: 3, revenue: 120.5 },
      { month: '2026-03', orders: 0, revenue: 0 },
    ]);
  });
});

describe('countsByKey', () => {
  it('turns grouped rows into a lookup object', () => {
    assert.deepEqual(
      countsByKey([
        { _id: 'approved', count: 2 },
        { _id: 'pending', count: 5 },
      ]),
      {
        approved: 2,
        pending: 5,
      },
    );
  });
});
