import { afterEach, describe, expect, it, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { NextRequest } from 'next/server';
import { formatCurrency } from '@/lib/utils';
import { BLOG_CTA_COPY, BLOG_CTA_WHATSAPP_LABELS } from '@/components/blog/blog-cta-copy';
const ALL_LANGUAGES = ['he', 'en', 'ru', 'fr', 'ar', 'es', 'de'] as const;

const VALID_MEMBER_TOKEN = 'wix-member-token.' + 'x'.repeat(96);

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe('Round-9 Must Fix regressions (#1–#8)', () => {
  it('#1: keeps a confirmed rebooking on the same slot even when an earlier cancelled booking precedes it', async () => {
    vi.stubEnv('WIX_BOOKINGS_READ_API_KEY', 'wix-read-key-test');
    vi.stubEnv('WIX_SITE_ID', '317b0c6d-6608-499a-bb3c-b1c37650e460');

    const cancelledOld = {
      booking: {
        id: 'booking-cancelled-old',
        status: 'CANCELED',
        startDate: '2026-12-10T10:00:00.000Z',
        endDate: '2026-12-10T11:00:00.000Z',
        contactDetails: { contactId: 'c-1', email: 'hatan4ik@gmail.com' },
      },
    };
    const confirmedRebook = {
      booking: {
        id: 'booking-confirmed-rebook',
        status: 'CONFIRMED',
        startDate: '2026-12-10T10:00:00.000Z',
        endDate: '2026-12-10T11:00:00.000Z',
        contactDetails: { contactId: 'c-1', email: 'hatan4ik@gmail.com' },
      },
    };
    const fetchMock = vi.fn().mockImplementation((input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes('/bookings-reader/v2/extended-bookings/query')) {
        return Promise.resolve(Response.json({ extendedBookings: [cancelledOld, confirmedRebook] }));
      }
      return Promise.resolve(Response.json({ events: [] }));
    });
    vi.stubGlobal('fetch', fetchMock);

    const { listWixMemberBookings } = await import('@/lib/wix/member-bookings');
    const bookings = await listWixMemberBookings(VALID_MEMBER_TOKEN, new Date('2026-12-04T00:00:00Z'), {
      id: 'm-1',
      contactId: 'c-1',
      email: 'hatan4ik@gmail.com',
      emailVerified: true,
    });

    expect(bookings.map((b) => [b.id, b.status])).toEqual([
      ['booking-cancelled-old', 'cancelled'],
      ['booking-confirmed-rebook', 'confirmed'],
    ]);
  });

  it('#2: excludes CREATED drafts in Wix Bookings Reader filter and follows cursor pagination past page 1', async () => {
    vi.stubEnv('WIX_BOOKINGS_READ_API_KEY', 'wix-read-key-test');
    vi.stubEnv('WIX_SITE_ID', '317b0c6d-6608-499a-bb3c-b1c37650e460');

    const page1Booking = {
      booking: {
        id: 'booking-page-1',
        status: 'CONFIRMED',
        startDate: '2026-12-10T10:00:00.000Z',
        endDate: '2026-12-10T11:00:00.000Z',
        contactDetails: { email: 'repeat@example.com' },
      },
    };
    const page2Booking = {
      booking: {
        id: 'booking-page-2',
        status: 'CONFIRMED',
        startDate: '2026-12-11T10:00:00.000Z',
        endDate: '2026-12-11T11:00:00.000Z',
        contactDetails: { email: 'repeat@example.com' },
      },
    };

    const requestBodies: unknown[] = [];
    const fetchMock = vi.fn().mockImplementation((input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      if (url.includes('/bookings-reader/v2/extended-bookings/query')) {
        const body = JSON.parse(String(init?.body ?? '{}')) as {
          query?: { filter?: unknown; cursorPaging?: { cursor?: string } };
        };
        requestBodies.push(body);
        if (body.query?.cursorPaging?.cursor === 'cursor-page-2') {
          return Promise.resolve(
            Response.json({ extendedBookings: [page2Booking], pagingMetadata: { hasNext: false } })
          );
        }
        return Promise.resolve(
          Response.json({
            extendedBookings: [page1Booking],
            pagingMetadata: { hasNext: true, cursors: { next: 'cursor-page-2' } },
          })
        );
      }
      return Promise.resolve(Response.json({ events: [] }));
    });
    vi.stubGlobal('fetch', fetchMock);

    const { listWixMemberBookings } = await import('@/lib/wix/member-bookings');
    const bookings = await listWixMemberBookings(VALID_MEMBER_TOKEN, new Date('2026-12-04T00:00:00Z'), {
      id: 'm-repeat',
      email: 'repeat@example.com',
      emailVerified: true,
    });

    expect(bookings.map((b) => b.id)).toEqual(['booking-page-1', 'booking-page-2']);
    const firstQuery = requestBodies[0] as { query?: { filter?: { $and?: unknown[] } } };
    expect(firstQuery.query?.filter?.$and).toContainEqual({ 'booking.status': { $ne: 'CREATED' } });
  });

  it('#4: formatCurrency preserves fractional agorot on 15% coupons so Subtotal - Discount = Total', () => {
    expect(formatCurrency(690)).toContain('690');
    expect(formatCurrency(690)).not.toContain('.00');
    expect(formatCurrency(103.5)).toContain('103.50');
    expect(formatCurrency(586.5)).toContain('586.50');
  });

  it('#6: listWixBlogPosts local fallback strips contentNodes to avoid shipping 463 KB of article bodies', async () => {
    vi.stubEnv('WIX_API_KEY', '');
    vi.stubEnv('NEXT_PUBLIC_WIX_CLIENT_ID', '');
    const { listWixBlogPosts } = await import('@/lib/wix/blog');
    const posts = await listWixBlogPosts({ language: 'he' });
    expect(posts.length).toBeGreaterThan(0);
    for (const post of posts) {
      expect(post.contentNodes).toEqual([]);
      expect(post.canonicalPath).toMatch(/^\/post\//);
    }
  });

  it('#7 & #8: Blog dates pin timeZone UTC and BlogConversionCta satisfies Button contract in all 7 languages', () => {
    const blogCardSrc = readFileSync('components/blog/BlogCard.tsx', 'utf8');
    const blogPostViewSrc = readFileSync('components/blog/BlogPostPageView.tsx', 'utf8');
    const blogCtaSrc = readFileSync('components/blog/BlogConversionCta.tsx', 'utf8');

    expect(blogCardSrc).toContain("timeZone: 'UTC'");
    expect(blogPostViewSrc).toContain("timeZone: 'UTC'");
    expect(blogCtaSrc).toContain('data-ui-control="button"');
    expect(blogCtaSrc).toContain('data-button-variant="primary"');
    expect(blogCtaSrc).toContain('data-button-variant="secondary"');

    for (const lang of ALL_LANGUAGES) {
      expect(BLOG_CTA_WHATSAPP_LABELS[lang].length).toBeGreaterThan(5);
      for (const target of ['pro', 'experiences', 'vouchers', 'fear_of_flying', 'general_booking'] as const) {
        expect(BLOG_CTA_COPY[lang][target].title.length).toBeGreaterThan(5);
        expect(BLOG_CTA_COPY[lang][target].buttonLabel.length).toBeGreaterThan(3);
      }
    }
  });
});

describe('Round-9 Should/Nice & Lean regressions (#9–#20)', () => {
  it('#9: maps PENDING bookings to pending and excludes WAITING_LIST and unknown statuses', async () => {
    vi.stubEnv('WIX_BOOKINGS_READ_API_KEY', 'wix-read-key-test');
    vi.stubEnv('WIX_SITE_ID', '317b0c6d-6608-499a-bb3c-b1c37650e460');

    const makeBooking = (id: string, status: string, hour: string) => ({
      booking: {
        id,
        status,
        startDate: `2026-12-12T${hour}:00:00.000Z`,
        endDate: `2026-12-12T${String(Number(hour) + 1).padStart(2, '0')}:00:00.000Z`,
        contactDetails: { email: 'pilot@example.com' },
      },
    });
    vi.stubGlobal(
      'fetch',
      vi.fn().mockImplementation((input: RequestInfo | URL) => {
        if (String(input).includes('/bookings-reader/v2/extended-bookings/query')) {
          return Promise.resolve(
            Response.json({
              extendedBookings: [
                makeBooking('b-pending', 'PENDING', '09'),
                makeBooking('b-waitlist', 'WAITING_LIST', '11'),
                makeBooking('b-created', 'CREATED', '13'),
                makeBooking('b-unknown', 'MYSTERY_STATE', '15'),
                makeBooking('b-confirmed', 'CONFIRMED', '17'),
              ],
            })
          );
        }
        return Promise.resolve(Response.json({ events: [] }));
      })
    );

    const { listWixMemberBookings } = await import('@/lib/wix/member-bookings');
    const bookings = await listWixMemberBookings(VALID_MEMBER_TOKEN, new Date('2026-12-04T00:00:00Z'), {
      id: 'm-1',
      email: 'pilot@example.com',
      emailVerified: true,
    });
    expect(bookings.map((b) => [b.id, b.status])).toEqual([
      ['b-pending', 'pending'],
      ['b-confirmed', 'confirmed'],
    ]);
  });

  it('#11: GET /api/subscriptions/checkout sets Cache-Control: private, no-store on JSON and error responses', async () => {
    vi.stubEnv('WIX_API_KEY', '');
    vi.stubEnv('NEXT_PUBLIC_WIX_CLIENT_ID', '');
    const { GET } = await import('@/app/api/subscriptions/checkout/route');

    const jsonRes = await GET(new NextRequest('https://simdream.co.il/api/subscriptions/checkout?plan=pack-5-60'));
    expect(jsonRes.headers.get('cache-control')).toBe('private, no-store');

    const badRes = await GET(new NextRequest('https://simdream.co.il/api/subscriptions/checkout?plan=invalid'));
    expect(badRes.status).toBe(400);
    expect(badRes.headers.get('cache-control')).toBe('private, no-store');
  });

  it('#13: computeWixMaxAvailableMinutes computes exact Wix clearance without 15m close-of-day undercount', async () => {
    const { computeWixMaxAvailableMinutes } = await import('@/lib/wix/availability-adapter');
    // 2099-05-10 is Sunday (open 09:00-24:00, closeMinutes = 1440).
    // Slot 22:00-23:00 (1320-1380) with no later bookings has 120m to close (not 105m).
    expect(
      computeWixMaxAvailableMinutes(
        '2099-05-10',
        { startMinutes: 22 * 60, endMinutes: 23 * 60, durationMinutes: 60 },
        []
      )
    ).toBe(120);
    // Slot 10:00-11:00 with next booking at 12:15 (735m) -> 735 - 15 - 600 = 120m clearance.
    expect(
      computeWixMaxAvailableMinutes(
        '2099-05-10',
        { startMinutes: 10 * 60, endMinutes: 11 * 60, durationMinutes: 60 },
        [{ startMinutes: 12 * 60 + 15, endMinutes: 13 * 60 + 15 }]
      )
    ).toBe(120);
  });

  it('#19: trims SendGrid API key newlines and selects WIX_GIFT_CARD_PRODUCT_ID over unrelated products', async () => {
    vi.stubEnv('SENDGRID_API_KEY', 'SG.test-key-with-newline\n');
    const fetchMock = vi.fn().mockResolvedValue(new Response(null, { status: 202 }));
    vi.stubGlobal('fetch', fetchMock);
    const { isSendgridConfiguredNow, sendSendgridMail } = await import('@/lib/sendgrid-transport');
    expect(isSendgridConfiguredNow()).toBe(true);
    await sendSendgridMail({
      to: 'pilot@example.com',
      from: 'support@simdream.co.il',
      subject: 'Test',
      html: '<p>Hi</p>',
    });
    expect(fetchMock).toHaveBeenCalledWith(
      expect.any(String),
      expect.objectContaining({
        headers: expect.objectContaining({ Authorization: 'Bearer SG.test-key-with-newline' }),
      })
    );

    vi.stubEnv('WIX_SITE_ID', '317b0c6d-6608-499a-bb3c-b1c37650e460');
    vi.stubEnv('NEXT_PUBLIC_WIX_CLIENT_ID', 'client-round9-gift-card');
    const { WIX_GIFT_CARD_PRODUCT_ID } = await import('@/lib/wix/catalog');
    const { resolveWixGiftCardVariant, resetWixGiftCardProductsCacheForTests } = await import('@/lib/wix/gift-cards');
    resetWixGiftCardProductsCacheForTests();
    vi.stubGlobal(
      'fetch',
      vi.fn().mockImplementation((input: RequestInfo | URL) => {
        if (String(input).includes('/oauth2/token')) {
          return Promise.resolve(Response.json({ access_token: 'visitor-tok', expires_in: 3600 }));
        }
        return Promise.resolve(
          Response.json({
            giftCardProducts: [
              {
                id: 'unrelated-card',
                name: 'Other Card',
                presetVariants: [{ id: 'wrong-v', price: { amount: '690', currency: 'ILS' } }],
              },
              {
                id: WIX_GIFT_CARD_PRODUCT_ID,
                name: 'SimDream Gift Card',
                presetVariants: [{ id: 'right-v', price: { amount: '690', currency: 'ILS' } }],
              },
            ],
          })
        );
      })
    );
    const resolved = await resolveWixGiftCardVariant({ amountIls: 690 });
    expect(resolved).toEqual({ productId: WIX_GIFT_CARD_PRODUCT_ID, variantId: 'right-v' });
    resetWixGiftCardProductsCacheForTests();
  });

  it('#10, #14, #18 & #20: guards logout refresh race, zero-duration addon query, 5m arrival notice, and media/blog/JSON-LD', async () => {
    const memberClientSrc = readFileSync('lib/wix/member-client.ts', 'utf8');
    const scheduleHookSrc = readFileSync('components/booking/hooks/use-booking-schedule.ts', 'utf8');
    const bookSuccessSrc = readFileSync('app/(public)/book/success/page.tsx', 'utf8');
    const mediaFrameSrc = readFileSync('components/ui/CockpitMediaFrame.tsx', 'utf8');
    const jsonLdSrc = readFileSync('components/seo/StructuredDataJsonLd.tsx', 'utf8');

    expect(memberClientSrc).toContain('sessionGeneration');
    expect(scheduleHookSrc).toContain('durationMinutes ?? 0) > 0');
    expect(bookSuccessSrc).toContain('FACILITY_INFO.requirements.arriveEarlyMinutes');
    expect(bookSuccessSrc).not.toContain('15 minutes before');
    expect(mediaFrameSrc).toContain('onPlay={');
    expect(mediaFrameSrc).toContain('onPause={');
    expect(jsonLdSrc).toContain('SITE_STRUCTURED_DATA_JSON');

    vi.stubEnv('WIX_SITE_ID', '317b0c6d-6608-499a-bb3c-b1c37650e460');
    vi.stubEnv('NEXT_PUBLIC_WIX_CLIENT_ID', 'client-round9-blog');
    let queryCalls = 0;
    const blogFetch = vi.fn().mockImplementation((input: RequestInfo | URL) => {
      if (String(input).includes('/oauth2/token')) {
        return Promise.resolve(Response.json({ access_token: 'visitor-tok', expires_in: 3600 }));
      }
      queryCalls += 1;
      return Promise.resolve(
        Response.json({
          posts: [
            {
              id: 'p1',
              slug: 'cached-post',
              title: 'Cached Post',
              language: 'en',
              firstPublishedDate: '2026-12-01T00:00:00.000Z',
            },
          ],
        })
      );
    });
    vi.stubGlobal('fetch', blogFetch);
    const { listWixBlogPosts, resetWixBlogListCacheForTests } = await import('@/lib/wix/blog');
    resetWixBlogListCacheForTests();
    const first = await listWixBlogPosts({ language: 'en' });
    const second = await listWixBlogPosts({ language: 'en' });
    expect(first).toHaveLength(1);
    expect(second).toHaveLength(1);
    expect(queryCalls).toBe(1);
    resetWixBlogListCacheForTests();
  });
});
