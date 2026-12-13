import { vi } from 'vitest';
import type { VerifiedMemberIdentity } from '@/lib/auth/member-ownership';
import { CONSENT_VERSION, LEGAL_DOCUMENT_VERSION } from '@/lib/legal/versions';
import { generateKantorovichSlots } from '@/lib/scheduler/kantorovich-engine';
import { IN_MEMORY_STORE_ENV, SANDBOX_ENV } from './test-env';

/** Sunday 1 Nov 2026, 08:00 Israel time: before opening, so every slot that day is still in the future. */
export const DEFAULT_TEST_NOW = '2026-11-01T08:00:00+02:00';

export interface LoadAppOptions {
  /** Frozen wall clock (Date only; timers stay real). `null` keeps the real clock. */
  now?: string | null;
  /** Extra or overriding environment, applied after the sandbox. `NODE_ENV: 'production'` selects production rules. */
  env?: Record<string, string>;
  /** Bearer token → verified member identity, replacing Wix member token lookups. */
  members?: Record<string, VerifiedMemberIdentity>;
}

/**
 * Loads the application's server modules with a frozen clock and sandboxed environment.
 */
export async function loadApp(options: LoadAppOptions = {}) {
  vi.resetModules();
  vi.doUnmock('@/lib/auth/request-auth');

  if (options.now !== null) {
    vi.useFakeTimers({ toFake: ['Date'], now: new Date(options.now ?? DEFAULT_TEST_NOW) });
  }

  const env = {
    ...SANDBOX_ENV,
    ...IN_MEMORY_STORE_ENV,
    ...options.env,
  };
  for (const [name, value] of Object.entries(env)) vi.stubEnv(name, value);

  const members = options.members;
  if (members) {
    vi.doMock('@/lib/auth/request-auth', async (importOriginal) => {
      const actual = await importOriginal<typeof import('@/lib/auth/request-auth')>();
      const requireAuthenticatedUser = async (request: Request) => {
        const header = request.headers.get('authorization') ?? '';
        const token = header.startsWith('Bearer ') ? header.slice('Bearer '.length).trim() : '';
        const found = members[token];
        return found ? { ...found, provider: 'wix' as const } : null;
      };
      return {
        ...actual,
        requireAuthenticatedUser,
        requireVerifiedMember: (
          request: Request,
          messages: Parameters<typeof actual.requireVerifiedMember>[1]
        ) => actual.requireVerifiedMember(request, messages, requireAuthenticatedUser),
      };
    });
  }

  const [seed, reviewsCache] = await Promise.all([
    import('@/lib/catalog/flight-catalog'),
    import('@/lib/reviews/google-reviews-cache'),
  ]);
  reviewsCache.resetGoogleReviewsCacheForTests();

  return {
    seed,
    /** Clears this app's in-memory rate-limit counters. */
    resetRateLimits: async () => (await import('@/lib/security/rate-limit')).resetInMemoryRateLimitsForTests(),
    routes: {
      checkout: () => import('@/app/api/checkout/route'),
      loyaltyAccount: () => import('@/app/api/loyalty/account/route'),
      loyaltyReferral: () => import('@/app/api/loyalty/referral/route'),
      wixLoyaltyHealth: () => import('@/app/api/wix/loyalty/health/route'),
      myBookings: () => import('@/app/api/my-bookings/route'),
      packages: () => import('@/app/api/packages/route'),
      reviews: () => import('@/app/api/reviews/route'),
      slots: () => import('@/app/api/slots/route'),
      workshops: () => import('@/app/api/workshops/route'),
      groundSchoolInquiries: () => import('@/app/api/ground-school/inquiries/route'),
      blog: () => import('@/app/api/blog/route'),
    },
  };
}

export type TestApp = Awaited<ReturnType<typeof loadApp>>;

/** First open departure for a package duration on a date, discovered from the real scheduler. */
export async function findOpenSlot(_app: TestApp, date: string, durationMinutes: number) {
  const slots = generateKantorovichSlots(date, durationMinutes, []);
  const open = slots.find((slot) => slot.available);
  if (!open) throw new Error(`No open ${durationMinutes}m slot on ${date}`);
  return open;
}

/** Checkout confirmation given, in the page language the buyer read it in. */
export function validConsentBody(language = 'en') {
  return {
    rulesAccepted: true as const,
    legalVersion: LEGAL_DOCUMENT_VERSION,
    consentVersion: CONSENT_VERSION,
    language,
    acceptedAt: '2026-11-01T08:00:00.000Z',
  };
}

/** A valid gift voucher checkout body; override any field per test. */
export function voucherCheckoutBody(overrides: Record<string, unknown> = {}) {
  return {
    kind: 'voucher',
    amountIls: 500,
    recipientName: 'Gift Recipient',
    recipientEmail: 'recipient@example.test',
    senderName: 'Gift Sender',
    senderEmail: 'sender@example.test',
    senderPhone: '+972501234567',
    personalMessage: 'Enjoy the flight',
    consent: validConsentBody(),
    ...overrides,
  };
}
