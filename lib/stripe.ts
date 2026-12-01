import { NextResponse } from 'next/server';
import Stripe from 'stripe';
import { hasUsableValue, isProduction } from '@/lib/config/server-env';

function configuredStripeSecretKey(): string {
  const key = process.env.STRIPE_SECRET_KEY || '';
  return hasUsableValue(key) && key.startsWith('sk_') && (!isProduction || key.startsWith('sk_live_')) ? key : '';
}

function configuredStripeWebhookSecret(): string {
  const secret = process.env.STRIPE_WEBHOOK_SECRET || '';
  return hasUsableValue(secret) && secret.startsWith('whsec_') ? secret : '';
}

export function isStripeConfiguredNow(): boolean {
  return Boolean(configuredStripeSecretKey());
}

export function isStripeWebhookConfiguredNow(): boolean {
  return Boolean(configuredStripeWebhookSecret());
}

/**
 * Online sales require both a real API key and a real webhook signing secret:
 * without a verified webhook a payment can never be confirmed server-side.
 */
export function isPaymentsConfiguredNow(): boolean {
  return isStripeConfiguredNow() && isStripeWebhookConfiguredNow();
}

export const isStripeConfigured = isStripeConfiguredNow();
export const isStripeWebhookConfigured = isStripeWebhookConfiguredNow();
export const isPaymentsConfigured = isPaymentsConfiguredNow();

export const PAYMENTS_DISABLED_MESSAGE =
  'Online payments are temporarily unavailable. Please contact us to book.';

let cachedStripeKey = '';
let cachedStripeClient: Stripe | null = null;

export function getStripeClient(): Stripe | null {
  const key = configuredStripeSecretKey();
  if (!key) return null;
  if (cachedStripeClient && cachedStripeKey === key) return cachedStripeClient;
  cachedStripeKey = key;
  cachedStripeClient = new Stripe(key, {
    apiVersion: '2026-11-18.endive',
  });
  return cachedStripeClient;
}

export const stripe = getStripeClient();

/**
 * Returns a 503 response when online payments are not fully configured,
 * or `null` when the caller may proceed.
 */
export function requirePaymentsEnabled(): NextResponse | null {
  if (isPaymentsConfiguredNow()) return null;
  return NextResponse.json({ error: PAYMENTS_DISABLED_MESSAGE }, { status: 503 });
}

/**
 * Verifies the Stripe signature and parses the event. Throws if the webhook is
 * not configured or the signature is invalid; unsigned payloads are never trusted.
 */
export function constructStripeWebhookEvent(payload: string, signature: string): Stripe.Event {
  const client = getStripeClient();
  const webhookSecret = configuredStripeWebhookSecret();
  if (!client || !webhookSecret) {
    throw new Error('Stripe webhook is not configured');
  }
  return client.webhooks.constructEvent(payload, signature, webhookSecret);
}

export interface CreateCheckoutParams {
  bookingId?: string;
  voucherId?: string;
  title: string;
  description: string;
  amountIls: number;
  customerEmail: string;
  successUrl: string;
  cancelUrl: string;
}

export interface HostedCheckoutSession {
  url: string;
  sessionId: string;
  /** When Stripe stops accepting payment on this session (ISO time). */
  expiresAt: string;
}

export async function createCheckoutSession(params: CreateCheckoutParams): Promise<HostedCheckoutSession> {
  const client = getStripeClient();
  if (!isPaymentsConfiguredNow() || !client) {
    throw new Error(PAYMENTS_DISABLED_MESSAGE);
  }

  const session = await client.checkout.sessions.create({
    line_items: [
      {
        price_data: {
          currency: 'ils',
          product_data: {
            name: params.title,
            description: params.description,
          },
          unit_amount: Math.round(params.amountIls * 100), // Stripe uses minor currency units (agorot/cents)
        },
        quantity: 1,
      },
    ],
    mode: 'payment',
    // Pending inventory is released by signed session-expired events. Stripe
    // requires an expiry between 30 minutes and 24 hours from creation.
    expires_at: Math.floor(Date.now() / 1000) + 30 * 60,
    customer_email: params.customerEmail,
    success_url: params.successUrl,
    cancel_url: params.cancelUrl,
    metadata: {
      bookingId: params.bookingId || '',
      voucherId: params.voucherId || '',
    },
  });

  if (!session.url) {
    throw new Error('Stripe did not return a checkout URL');
  }

  return {
    url: session.url,
    sessionId: session.id,
    expiresAt: new Date(session.expires_at * 1000).toISOString(),
  };
}

/**
 * Closes an open Checkout Session so it can no longer be paid, and reports how it ended. A session
 * that is already expired or complete is left as it is: Stripe refuses to expire it, and its status
 * says which. Any other failure (including a session that is still open) throws the original error.
 */
export async function expireCheckoutSession(sessionId: string): Promise<'expired' | 'complete'> {
  const client = getStripeClient();
  if (!isPaymentsConfiguredNow() || !client) {
    throw new Error(PAYMENTS_DISABLED_MESSAGE);
  }
  try {
    await client.checkout.sessions.expire(sessionId);
    return 'expired';
  } catch (error) {
    const current = await client.checkout.sessions.retrieve(sessionId).catch(() => null);
    if (current?.status === 'expired') return 'expired';
    if (current?.status === 'complete') return 'complete';
    throw error;
  }
}
