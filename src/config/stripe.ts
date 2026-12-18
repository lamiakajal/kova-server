import Stripe from 'stripe';
import { env } from './env.js';
import { AppError } from '../utils/app-error.js';

let client: Stripe | null = null;

/** Returns the Stripe client, or fails clearly when payments are not configured. */
export function getStripe(): Stripe {
  if (!env.STRIPE_SECRET_KEY) {
    throw new AppError(503, 'Payments are not configured', 'PAYMENTS_UNAVAILABLE');
  }
  client ??= new Stripe(env.STRIPE_SECRET_KEY);
  return client;
}
