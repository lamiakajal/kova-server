import type { Request, Response } from 'express';
import type Stripe from 'stripe';
import { env } from '../../config/env.js';
import { getStripe } from '../../config/stripe.js';
import { fulfillCheckoutSession, handleExpiredSession } from './payment.service.js';

/**
 * Receives Stripe events. The body must be the raw request payload so the signature
 * can be verified; the route is mounted before the JSON parser.
 */
export async function handleStripeWebhook(req: Request, res: Response) {
  const signature = req.headers['stripe-signature'];

  if (!env.STRIPE_WEBHOOK_SECRET || typeof signature !== 'string') {
    res
      .status(400)
      .json({ success: false, error: { code: 'BAD_REQUEST', message: 'Missing signature' } });
    return;
  }

  let event: Stripe.Event;
  try {
    event = getStripe().webhooks.constructEvent(
      req.body as Buffer,
      signature,
      env.STRIPE_WEBHOOK_SECRET,
    );
  } catch {
    res
      .status(400)
      .json({ success: false, error: { code: 'BAD_SIGNATURE', message: 'Invalid signature' } });
    return;
  }

  try {
    switch (event.type) {
      case 'checkout.session.completed':
      case 'checkout.session.async_payment_succeeded':
        await fulfillCheckoutSession(event.data.object);
        break;
      case 'checkout.session.expired':
      case 'checkout.session.async_payment_failed':
        await handleExpiredSession(event.data.object);
        break;
      default:
        break;
    }
    res.json({ received: true });
  } catch (error) {
    // A non-2xx answer makes Stripe retry later, which is what we want for transient failures.
    console.error('Webhook processing failed:', error);
    res
      .status(500)
      .json({ success: false, error: { code: 'WEBHOOK_FAILED', message: 'Processing failed' } });
  }
}
