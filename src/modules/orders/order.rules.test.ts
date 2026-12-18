import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  buildTransactionId,
  canCancelUnpaid,
  canMarkDelivered,
  canRefund,
  canShip,
  sessionMatchesOrder,
  toCents,
} from './order.rules.js';
import { checkoutSchema } from './order.schema.js';

describe('order lifecycle rules', () => {
  it('only ships paid, confirmed orders', () => {
    assert.equal(canShip({ status: 'confirmed', paymentStatus: 'paid' }), true);
    assert.equal(canShip({ status: 'pending', paymentStatus: 'unpaid' }), false);
    assert.equal(canShip({ status: 'shipped', paymentStatus: 'paid' }), false);
  });

  it('only lets buyers confirm delivery after shipping', () => {
    assert.equal(canMarkDelivered({ status: 'shipped', paymentStatus: 'paid' }), true);
    assert.equal(canMarkDelivered({ status: 'confirmed', paymentStatus: 'paid' }), false);
    assert.equal(canMarkDelivered({ status: 'delivered', paymentStatus: 'paid' }), false);
  });

  it('only cancels unpaid pending orders', () => {
    assert.equal(canCancelUnpaid({ status: 'pending', paymentStatus: 'unpaid' }), true);
    assert.equal(canCancelUnpaid({ status: 'confirmed', paymentStatus: 'paid' }), false);
  });

  it('only refunds paid orders that are not already closed', () => {
    assert.equal(canRefund({ status: 'confirmed', paymentStatus: 'paid' }), true);
    assert.equal(canRefund({ status: 'delivered', paymentStatus: 'paid' }), true);
    assert.equal(canRefund({ status: 'refunded', paymentStatus: 'refunded' }), false);
    assert.equal(canRefund({ status: 'pending', paymentStatus: 'unpaid' }), false);
  });
});

describe('money handling', () => {
  it('converts dollars to cents without floating point drift', () => {
    assert.equal(toCents(19.99), 1999);
    assert.equal(toCents(0.1 + 0.2), 30);
    assert.equal(toCents(11800), 1180000);
  });

  it('only accepts paid sessions that match the stored amount and currency', () => {
    const order = { amount: 240.5, currency: 'usd' };
    assert.equal(
      sessionMatchesOrder({ payment_status: 'paid', amount_total: 24050, currency: 'usd' }, order),
      true,
    );
    assert.equal(
      sessionMatchesOrder({ payment_status: 'paid', amount_total: 100, currency: 'usd' }, order),
      false,
    );
    assert.equal(
      sessionMatchesOrder(
        { payment_status: 'unpaid', amount_total: 24050, currency: 'usd' },
        order,
      ),
      false,
    );
    assert.equal(
      sessionMatchesOrder({ payment_status: 'paid', amount_total: 24050, currency: 'eur' }, order),
      false,
    );
  });

  it('builds unique, well-formed transaction ids', () => {
    const a = buildTransactionId(1_700_000_000_000, 0.123);
    const b = buildTransactionId(1_700_000_000_000, 0.456);
    assert.match(a, /^KOVA-[0-9A-Z]+-[0-9A-Z]{6}$/);
    assert.notEqual(a, b);
  });
});

describe('checkoutSchema', () => {
  const valid = {
    listingId: 'a'.repeat(24),
    shippingAddress: {
      fullName: 'Ada Lovelace',
      phone: '+44 20 7946 0958',
      line1: '10 Downing Street',
      city: 'London',
      postalCode: 'SW1A 2AA',
      country: 'United Kingdom',
    },
  };

  it('accepts a complete address', () => {
    assert.doesNotThrow(() => checkoutSchema.parse(valid));
  });

  it('rejects missing or malformed fields and ignores a client supplied price', () => {
    assert.throws(() => checkoutSchema.parse({ ...valid, listingId: 'x' }));
    assert.throws(() =>
      checkoutSchema.parse({
        ...valid,
        shippingAddress: { ...valid.shippingAddress, phone: 'abc' },
      }),
    );
    assert.throws(() =>
      checkoutSchema.parse({ ...valid, shippingAddress: { ...valid.shippingAddress, city: '' } }),
    );
    const parsed = checkoutSchema.parse({ ...valid, amount: 1 }) as Record<string, unknown>;
    assert.equal('amount' in parsed, false);
  });
});
