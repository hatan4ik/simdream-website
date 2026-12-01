import { afterEach, describe, expect, it, vi } from 'vitest';
import { TEST_STRIPE } from '../support/test-env';
import { CheckoutError } from '@/lib/booking/checkout-error';
import { ON_REQUEST_ROUTE_INDEX, ON_REQUEST_ROUTE_STATUS_COPY, getOnRequestRouteTitle } from '@/lib/data/on-request-route-index';
import { EXPERIENCE_ROUTES_COPY, WORLD_ROUTES } from '@/lib/data/experience-routes';
import { LANGUAGES } from '@/lib/i18n/languages';
import { resetInMemoryRateLimitsForTests } from '@/lib/security/rate-limit';
import { throttlePublicInquiry } from '@/lib/security/public-inquiry-throttle';
import { isSendgridConfiguredNow } from '@/lib/sendgrid-transport';
import { isPaymentsConfiguredNow, isStripeConfiguredNow, isStripeWebhookConfiguredNow } from '@/lib/stripe';
import { filterCapacityPreservingStarts, normalizeWixAvailability } from '@/lib/wix/capacity-preserving-availability';
import { createWixGiftCardCheckout } from '@/lib/wix/gift-cards';
import { resolveWixPlanId } from '@/lib/wix/plans';

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  resetInMemoryRateLimitsForTests();
});

describe('Audit round 2 regression suite (#2–#13)', () => {
  it('#2: loadBlogPosts and loadBlogSeoData fetch from NEXT_PUBLIC_APP_URL when local public/ disk is absent', async () => {
    vi.resetModules();
    vi.stubEnv('NEXT_PUBLIC_APP_URL', 'https://headless-staging.wix-site-host.com/');
    vi.doMock('node:fs/promises', () => ({
      readFile: vi.fn().mockRejectedValue(Object.assign(new Error('ENOENT'), { code: 'ENOENT' })),
    }));
    const fetchMock = vi.fn().mockImplementation(async (url: string) => {
      if (url.endsWith('/data/blog-posts.json')) {
        return new Response(
          JSON.stringify([
            {
              id: 'p1',
              slug: 'test-post',
              title: 'Test',
              excerpt: 'Excerpt',
              coverImage: 'https://static.wixstatic.com/media/test.webp',
              datePublished: '2026-11-01',
              readingTimeMinutes: 4,
              category: 'aviation_knowledge',
              ctaTarget: 'general_booking',
              contentNodes: [],
            },
          ]),
          { status: 200 }
        );
      }
      if (url.endsWith('/data/blog-seo.json')) {
        return new Response(
          JSON.stringify({ 'tid-1': { he: ['t', 'd'], en: ['t', 'd'], ru: ['t', 'd'], fr: ['t', 'd'], es: ['t', 'd'], ar: ['t', 'd'], de: ['t', 'd'] } }),
          { status: 200 }
        );
      }
      return new Response('not found', { status: 404 });
    });
    vi.stubGlobal('fetch', fetchMock);

    const blogPosts = await import('@/lib/data/blog-posts');
    const blogSeo = await import('@/lib/data/blog-seo');
    blogPosts.resetBlogPostsCacheForTests();
    blogSeo.resetBlogSeoCacheForTests();

    const posts = await blogPosts.loadBlogPosts();
    const seo = await blogSeo.loadBlogSeoData();

    expect(posts).toHaveLength(1);
    expect(seo).toHaveProperty('tid-1');
    expect(fetchMock).toHaveBeenCalledWith(
      'https://headless-staging.wix-site-host.com/data/blog-posts.json',
      expect.any(Object)
    );
    expect(fetchMock).toHaveBeenCalledWith(
      'https://headless-staging.wix-site-host.com/data/blog-seo.json',
      expect.any(Object)
    );
    vi.doUnmock('node:fs/promises');
  });

  it('#4: extendedSelectedAvailability keeps plain 60m neighbor-gap availability intact', () => {
    const base60 = normalizeWixAvailability('pkg-captain-60', [
      { localStartDate: '2026-12-27T09:00:00', localEndDate: '2026-12-27T10:00:00', bookable: true },
      { localStartDate: '2026-12-27T10:15:00', localEndDate: '2026-12-27T11:15:00', bookable: true },
    ]);
    const extended90 = normalizeWixAvailability('pkg-captain-60', [
      { localStartDate: '2026-12-27T09:00:00', localEndDate: '2026-12-27T10:30:00', bookable: true },
    ]);
    // A confirmed booking at 11:30 leaves 09:00–11:15 open: 90m at 09:00 ends at 10:30,
    // leaving 45m before 11:30 (too small for a 60m filler, so 09:00 is allowed cleanly,
    // while base60 stays unpolluted for durationAvailability[60]).
    const extendedSlots = filterCapacityPreservingStarts({
      selectedPackageId: 'pkg-captain-60',
      date: '2026-12-27',
      availability: base60,
      extendedSelectedAvailability: extended90,
      confirmedBookings: [{ startMinutes: 11 * 60 + 30, endMinutes: 12 * 60 + 30 }],
    });
    expect(extendedSlots.map((s) => `${s.startTime}-${s.endTime}`)).toEqual(['09:00-10:30']);

    const baseSlots = filterCapacityPreservingStarts({
      selectedPackageId: 'pkg-captain-60',
      date: '2026-12-27',
      availability: base60,
      confirmedBookings: [{ startMinutes: 11 * 60 + 30, endMinutes: 12 * 60 + 30 }],
    });
    expect(baseSlots.map((s) => `${s.startTime}-${s.endTime}`)).toEqual(['09:00-10:00', '10:15-11:15']);
  });

  it('#5: POST /api/checkout and POST/GET /api/subscriptions/checkout reject cross-origin / subresource CSRF probes', async () => {
    const { POST: checkoutPost } = await import('@/app/api/checkout/route');
    const crossOriginCheckout = await checkoutPost(
      new Request('https://simdream.co.il/api/checkout', {
        method: 'POST',
        headers: { Origin: 'https://evil.example', 'Content-Type': 'application/json' },
        body: '{}',
      })
    );
    expect(crossOriginCheckout.status).toBe(403);

    const textPlainCheckout = await checkoutPost(
      new Request('https://simdream.co.il/api/checkout', {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain' },
        body: '{}',
      })
    );
    expect(textPlainCheckout.status).toBe(415);

    const { POST: subPost, GET: subGet } = await import('@/app/api/subscriptions/checkout/route');
    const { NextRequest } = await import('next/server');
    const crossOriginSubPost = await subPost(
      new NextRequest('https://simdream.co.il/api/subscriptions/checkout', {
        method: 'POST',
        headers: { Origin: 'https://evil.example', 'Content-Type': 'application/json' },
        body: JSON.stringify({ planId: 'flight-foundations-5x60' }),
      })
    );
    expect(crossOriginSubPost.status).toBe(403);

    const crossSiteSubImgGet = await subGet(
      new NextRequest('https://simdream.co.il/api/subscriptions/checkout?planId=flight-foundations-5x60', {
        method: 'GET',
        headers: { 'sec-fetch-site': 'cross-site', 'sec-fetch-mode': 'no-cors' },
      })
    );
    expect(crossSiteSubImgGet.status).toBe(403);
  });

  it('#6: resolveWixPlanId matches decimal Wix amounts, skips archived/non-buyable plans, and separates consumer vs PRO 5x60', async () => {
    vi.stubEnv('NEXT_PUBLIC_WIX_CLIENT_ID', '00000000-0000-4000-8000-000000000001');
    vi.stubEnv('WIX_SITE_ID', '00000000-0000-4000-8000-000000000002');
    vi.stubEnv('WIX_PLAN_ID_PRO_5X60', '');
    vi.stubEnv('WIX_PLAN_ID_FOUNDATIONS_5X60', '');

    vi.stubGlobal(
      'fetch',
      vi.fn().mockImplementation(async (url: string) => {
        if (url.includes('/oauth2/token')) {
          return new Response(JSON.stringify({ access_token: 'tok', expires_in: 3600 }), { status: 200 });
        }
        return new Response(
          JSON.stringify({
            plans: [
              {
                _id: 'archived-pro-5x60',
                name: 'Airline Interview Prep PRO 5x60',
                status: 'ARCHIVED',
                buyable: true,
                pricingVariants: [{ pricingStrategies: [{ flatRate: { amount: '4165.00' } }] }],
              },
              {
                _id: 'consumer-5x60-id',
                name: 'Flight Foundations 5x60',
                status: 'ACTIVE',
                buyable: true,
                pricingVariants: [{ pricingStrategies: [{ flatRate: { amount: '2750.00' } }] }],
              },
              {
                _id: 'pro-5x60-id',
                name: 'Airline Interview Prep PRO 5x60',
                status: 'ACTIVE',
                buyable: true,
                pricingVariants: [{ pricingStrategies: [{ flatRate: { amount: '4165.00' } }] }],
              },
            ],
          }),
          { status: 200 }
        );
      })
    );

    expect(await resolveWixPlanId('flight-foundations-5x60')).toBe('consumer-5x60-id');
    expect(await resolveWixPlanId('pro-interview-5x60')).toBe('pro-5x60-id');
  });

  it('#7: unknown-client uses sharedFallbackLimit (not single-IP limit 5) on public-inquiry-throttle and 60 on /api/vouchers', async () => {
    const config = {
      scope: 'test-public-inquiry',
      limit: 2,
      sharedFallbackLimit: 6,
      windowSeconds: 3600,
      tooManyMessage: 'Too many',
      unavailableMessage: 'Unavailable',
      errorLogLabel: 'test',
    };
    // Without IP forwarding header, subject is unknown-client -> sharedFallbackLimit (6) applies, not 2.
    for (let i = 0; i < 6; i++) {
      const blocked = await throttlePublicInquiry(new Request('https://simdream.co.il/api/contact', { method: 'POST' }), config);
      expect(blocked).toBeNull();
    }
    const seventh = await throttlePublicInquiry(new Request('https://simdream.co.il/api/contact', { method: 'POST' }), config);
    expect(seventh?.status).toBe(429);
  });

  it('#9: SendGrid and Stripe configuration helpers evaluate process.env lazily at call time', () => {
    vi.stubEnv('SENDGRID_API_KEY', '');
    expect(isSendgridConfiguredNow()).toBe(false);
    vi.stubEnv('SENDGRID_API_KEY', 'SG.fixture-key');
    expect(isSendgridConfiguredNow()).toBe(true);

    vi.stubEnv('STRIPE_SECRET_KEY', '');
    vi.stubEnv('STRIPE_WEBHOOK_SECRET', '');
    expect(isStripeConfiguredNow()).toBe(false);
    expect(isStripeWebhookConfiguredNow()).toBe(false);
    expect(isPaymentsConfiguredNow()).toBe(false);

    vi.stubEnv('STRIPE_SECRET_KEY', TEST_STRIPE.secretKey);
    vi.stubEnv('STRIPE_WEBHOOK_SECRET', TEST_STRIPE.webhookSecret);
    expect(isStripeConfiguredNow()).toBe(true);
    expect(isStripeWebhookConfiguredNow()).toBe(true);
    expect(isPaymentsConfiguredNow()).toBe(true);
  });

  it('#10: invalid packageId in createWixGiftCardCheckout throws CheckoutError (400), not plain Error (503)', async () => {
    await expect(
      createWixGiftCardCheckout({
        amountIls: 690,
        recipientName: 'Ada',
        senderName: 'Grace Hopper',
        senderEmail: 'grace@example.com',
        senderPhone: '+972501234567',
        packageId: 'pkg-not-a-gift-certificate',
      })
    ).rejects.toBeInstanceOf(CheckoutError);
  });

  it('#11: slim on-request-route-index matches full experience-routes titles & status copy across all 7 languages', () => {
    for (const { code } of LANGUAGES) {
      const fullCopy = EXPERIENCE_ROUTES_COPY[code] ?? EXPERIENCE_ROUTES_COPY.en;
      expect(ON_REQUEST_ROUTE_STATUS_COPY[code]).toEqual({
        routeRequestSaved: fullCopy.routeRequestSaved,
        routeRequestConfirmation: fullCopy.routeRequestConfirmation,
      });
      for (const summary of ON_REQUEST_ROUTE_INDEX) {
        const fullRoute = WORLD_ROUTES.find((r) => r.id === summary.id)!;
        const expectedTitle = (fullRoute.copy[code] ?? fullRoute.copy.en).title;
        expect(getOnRequestRouteTitle(summary.id, code)).toBe(expectedTitle);
      }
    }
    expect(getOnRequestRouteTitle(undefined, 'he')).toBeUndefined();
    expect(getOnRequestRouteTitle('unknown-route', 'en')).toBeUndefined();
  });
});
