import { afterEach, describe, expect, it, vi } from 'vitest';
import { readFileSync } from 'node:fs';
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
