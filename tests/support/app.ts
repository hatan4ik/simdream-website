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
  /** Optional custom auth override (e.g., to inject auth errors or count auth calls without resetting modules). */
  authenticate?: (request: Request) => Promise<unknown>;
  /**
   * When `true`, skip `vi.resetModules()` and reuse the already-imported route/service modules
   * while still applying `vi.stubEnv`, frozen clock, member map updates, and clean rate-limit/cache resets.
   * Defaults to `false` (full module isolation).
   */
  reuseModules?: boolean;
}

interface CachedAppModules {
  seed: typeof import('@/lib/catalog/flight-catalog');
  reviewsCache: typeof import('@/lib/reviews/google-reviews-cache');
  rateLimit: typeof import('@/lib/security/rate-limit');
  membersMockInstalled: boolean;
}

let cachedAppModules: CachedAppModules | null = null;
let activeMembersMap: Record<string, VerifiedMemberIdentity> | null = null;
let activeAuthenticate: ((request: Request) => Promise<unknown>) | null = null;

function installDynamicMembersAuthMock(): void {
  vi.doMock('@/lib/auth/request-auth', async (importOriginal) => {
    const actual = await importOriginal<typeof import('@/lib/auth/request-auth')>();
    const requireAuthenticatedUser = async (request: Request) => {
      if (activeAuthenticate) return activeAuthenticate(request) as ReturnType<typeof actual.requireAuthenticatedUser>;
      if (!activeMembersMap) return actual.requireAuthenticatedUser(request);
      const header = request.headers.get('authorization') ?? '';
      const token = header.startsWith('Bearer ') ? header.slice('Bearer '.length).trim() : '';
      const found = activeMembersMap[token];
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

function buildRoutes() {
  return {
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
    groundSchoolCheckout: () => import('@/app/api/ground-school/checkout/route'),
    refundRequestsLookup: () => import('@/app/api/refund-requests/lookup/route'),
    blog: () => import('@/app/api/blog/route'),
  };
}

/**
 * Loads the application's server modules with a frozen clock and sandboxed environment.
 */
export async function loadApp(options: LoadAppOptions = {}) {
  const reuse = options.reuseModules === true;
  const reused = cachedAppModules;
  const needsFreshModules = !reuse || reused === null;

  activeMembersMap = options.members ?? null;
  activeAuthenticate = options.authenticate ?? null;

  if (options.now !== null) {
    vi.useFakeTimers({ toFake: ['Date'], now: new Date(options.now ?? DEFAULT_TEST_NOW) });
  }

  const env = {
    ...SANDBOX_ENV,
    ...IN_MEMORY_STORE_ENV,
    ...options.env,
  };
  for (const [name, value] of Object.entries(env)) vi.stubEnv(name, value);

  if (needsFreshModules) {
    cachedAppModules = null;
    vi.resetModules();
    vi.doUnmock('@/lib/auth/request-auth');
    if (options.members || options.authenticate || reuse) installDynamicMembersAuthMock();

    const [seed, reviewsCache, rateLimit] = await Promise.all([
      import('@/lib/catalog/flight-catalog'),
      import('@/lib/reviews/google-reviews-cache'),
      import('@/lib/security/rate-limit'),
    ]);
    if (reuse) {
      cachedAppModules = { seed, reviewsCache, rateLimit, membersMockInstalled: true };
    }
    reviewsCache.resetGoogleReviewsCacheForTests();
    rateLimit.resetInMemoryRateLimitsForTests();
    return {
      seed,
      /** Clears this app's in-memory rate-limit counters. */
      resetRateLimits: async () => (await import('@/lib/security/rate-limit')).resetInMemoryRateLimitsForTests(),
      routes: buildRoutes(),
    };
  }

  // Re-register the dynamic members mock so any route first imported in this test sees `activeMembersMap`
  // even after `vitest.setup.ts` calls `vi.doUnmock('@/lib/auth/request-auth')` in `afterEach`.
  if (reused.membersMockInstalled) installDynamicMembersAuthMock();
  reused.reviewsCache.resetGoogleReviewsCacheForTests();
  reused.rateLimit.resetInMemoryRateLimitsForTests();

  return {
    seed: reused.seed,
    /** Clears this app's in-memory rate-limit counters. */
    resetRateLimits: async () => {
      reused.rateLimit.resetInMemoryRateLimitsForTests();
    },
    routes: buildRoutes(),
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
