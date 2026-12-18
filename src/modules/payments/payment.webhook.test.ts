import assert from 'node:assert/strict';
import type { Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { after, before, describe, it } from 'node:test';
import Stripe from 'stripe';

const WEBHOOK_SECRET = 'whsec_test_secret_for_unit_tests';

let server: Server;
let baseUrl: string;
const stripe = new Stripe('sk_test_unit_tests_only');

before(async () => {
  process.env.NODE_ENV = 'test';
  process.env.CLIENT_URL = 'http://localhost:3000';
  process.env.MONGODB_URI = 'mongodb://localhost:27017';
  process.env.JWKS_URL = 'http://localhost:3000/api/auth/jwks';
  process.env.JWT_ISSUER = 'http://localhost:3000';
  process.env.JWT_AUDIENCE = 'http://localhost:3000';
  process.env.STRIPE_SECRET_KEY = 'sk_test_unit_tests_only';
  process.env.STRIPE_WEBHOOK_SECRET = WEBHOOK_SECRET;

  const { createApp } = await import('../../app.js');
  server = createApp().listen(0);
  baseUrl = `http://localhost:${(server.address() as AddressInfo).port}`;
});

after(() => {
  server.close();
});

function signedRequest(payload: string, secret = WEBHOOK_SECRET) {
  const header = stripe.webhooks.generateTestHeaderString({ payload, secret });
  return fetch(`${baseUrl}/api/v1/payments/webhook`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'stripe-signature': header },
    body: payload,
  });
}

describe('stripe webhook', () => {
  it('rejects requests without a signature', async () => {
    const response = await fetch(`${baseUrl}/api/v1/payments/webhook`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: '{}',
    });
    assert.equal(response.status, 400);
  });

  it('rejects a payload signed with the wrong secret', async () => {
    const response = await signedRequest('{"id":"evt_1","type":"ping"}', 'whsec_someone_else');
    assert.equal(response.status, 400);
  });

  it('rejects a payload that was altered after signing', async () => {
    const payload = '{"id":"evt_1","type":"ping"}';
    const header = stripe.webhooks.generateTestHeaderString({ payload, secret: WEBHOOK_SECRET });
    const response = await fetch(`${baseUrl}/api/v1/payments/webhook`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'stripe-signature': header },
      body: payload.replace('ping', 'pong'),
    });
    assert.equal(response.status, 400);
  });

  it('acknowledges a correctly signed event it does not act on', async () => {
    const payload = JSON.stringify({
      id: 'evt_2',
      object: 'event',
      type: 'customer.created',
      data: { object: {} },
    });
    const response = await signedRequest(payload);
    assert.equal(response.status, 200);
    assert.deepEqual(await response.json(), { received: true });
  });

  it('ignores completed sessions that carry no valid order reference', async () => {
    const payload = JSON.stringify({
      id: 'evt_3',
      object: 'event',
      type: 'checkout.session.completed',
      data: {
        object: { id: 'cs_test_1', object: 'checkout.session', metadata: { orderId: 'not-an-id' } },
      },
    });
    const response = await signedRequest(payload);
    assert.equal(response.status, 200);
  });
});
