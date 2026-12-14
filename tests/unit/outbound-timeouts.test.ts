import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createWixMockRouter, jsonResponse, makeGoogleReview, stubManagedWixEnv } from './_support/wix-mock-harness';

const VALID_MEMBER_TOKEN = 'wix-member-token.' + 'x'.repeat(96);
const timeoutError = () => new DOMException('The operation was aborted due to timeout', 'TimeoutError');

beforeEach(() => { vi.stubEnv('NEXT_PUBLIC_WIX_CLIENT_ID', 'test-client-id'); });

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe('wixPost', () => {
  it('applies read deadline signal to OAuth and REST, omits signal for writes, and maps timeouts (read & OAuth stall) to 504 WixApiError', async () => {
    const spy = vi.spyOn(AbortSignal, 'timeout');
    const { createWixClient, resetWixClientForTests, WixApiError, wixPost } = await import('@/lib/wix/client');

    // Read with deadline
    resetWixClientForTests();
    const readWix = createWixMockRouter({ oauthToken: 'anon-token-1', fallback: () => jsonResponse({ ok: true }) });
    await wixPost('https://www.wixapis.com/x', { a: 1 }, { timeoutMs: 8_000 });
    expect(spy).toHaveBeenCalledWith(8_000);
    expect(readWix.calls).toHaveLength(2);
    expect(readWix.calls[0]?.signal).toBeInstanceOf(AbortSignal);
    expect(readWix.calls[1]?.signal).toBeInstanceOf(AbortSignal);

    // Write without deadline
    resetWixClientForTests();
    const writeWix = createWixMockRouter({ oauthToken: 'anon-token-2', fallback: () => jsonResponse({ ok: true }) });
    await wixPost('https://www.wixapis.com/x', { a: 1 });
    expect(writeWix.calls[0]?.signal).toBeUndefined();
    expect(writeWix.calls[1]?.signal).toBeUndefined();

    // Timed-out read -> 504
    resetWixClientForTests();
    createWixMockRouter({ oauthToken: 'anon-token-3', fallback: () => { throw timeoutError(); } });
    await expect(wixPost('https://www.wixapis.com/x', {}, { timeoutMs: 8_000 })).rejects.toSatisfy((e: unknown) => e instanceof WixApiError && e.status === 504);

    // Stalled /oauth2/token -> 504
    const hangingFetch = vi.fn((_url: RequestInfo | URL, init?: RequestInit) =>
      new Promise<Response>((_res, reject) => {
        if (init?.signal?.aborted) { reject(init.signal.reason ?? timeoutError()); return; }
        init?.signal?.addEventListener('abort', () => reject(init.signal?.reason ?? timeoutError()), { once: true });
      })
    );
    vi.stubGlobal('fetch', hangingFetch);
    await expect(
      wixPost('https://www.wixapis.com/bookings/v2/availability/query', {}, { client: createWixClient(), timeoutMs: 40 })
    ).rejects.toSatisfy((e: unknown) => e instanceof WixApiError && e.status === 504);
    expect(hangingFetch).toHaveBeenCalledWith(expect.stringContaining('/oauth2/token'), expect.objectContaining({ signal: expect.any(AbortSignal) }));
  });

  it('caches anonymous visitor tokens across reads, isolates createWixClient(), and retries once on cached 401', async () => {
    let tokenSeq = 0;
    let firstApiCall = true;
    createWixMockRouter({
      oauthToken: () => ({ access_token: `anon-token-${++tokenSeq}`, expires_in: 3600 }),
      fallback: (c) => {
        if (c.pathname.endsWith('/retry-test') && firstApiCall) {
          firstApiCall = false;
          return new Response('unauthorized', { status: 401 });
        }
        return jsonResponse({ auth: c.headers.authorization });
      },
    });
    const { createWixClient, resetWixClientForTests, warmWixVisitorAuth, wixPost } = await import('@/lib/wix/client');
    resetWixClientForTests();

    await warmWixVisitorAuth(8_000);
    expect((await wixPost<{ auth: string }>('https://www.wixapis.com/read-1', {})).auth).toBe('anon-token-1');
    expect((await wixPost<{ auth: string }>('https://www.wixapis.com/read-2', {})).auth).toBe('anon-token-1');
    expect(tokenSeq).toBe(1);

    const scoped = createWixClient();
    expect((await wixPost<{ auth: string }>('https://www.wixapis.com/cart', {}, { client: scoped })).auth).toBe('anon-token-2');
    expect((await wixPost<{ auth: string }>('https://www.wixapis.com/cart-2', {}, { client: scoped })).auth).toBe('anon-token-2');
    expect(tokenSeq).toBe(2);

    expect((await wixPost<{ auth: string }>('https://www.wixapis.com/retry-test', {})).auth).toBe('anon-token-3');
    expect(tokenSeq).toBe(3);
  });
});

describe('Wix member & Google reads deadlines', () => {
  it('enforces 5s member auth deadline, 8s member calendar deadline, and single OAuth warm-up before member fan-out', async () => {
    const spy = vi.spyOn(AbortSignal, 'timeout');
    const authWix = createWixMockRouter({ membersMy: () => { throw timeoutError(); } });
    const { getWixMemberIdentity, WixMemberAuthUnavailableError } = await import('@/lib/wix/member-auth');
    await expect(getWixMemberIdentity(VALID_MEMBER_TOKEN)).rejects.toBeInstanceOf(WixMemberAuthUnavailableError);
    expect(spy).toHaveBeenCalledWith(5_000);
    expect(authWix.calls[0]?.signal).toBeInstanceOf(AbortSignal);

    const calWix = createWixMockRouter({ fallback: () => jsonResponse({ events: [] }) });
    const { listWixMemberBookings } = await import('@/lib/wix/member-bookings');
    await listWixMemberBookings(VALID_MEMBER_TOKEN, new Date('2026-11-10T12:00:00Z'));
    expect(spy).toHaveBeenCalledWith(8_000);
    for (const c of calWix.calls) expect(c.signal).toBeInstanceOf(AbortSignal);

    vi.stubEnv('WIX_BOOKINGS_READ_API_KEY', '');
    stubManagedWixEnv();
    const { resetWixBookingsReaderAuthForTests } = await import('@/lib/wix/bookings-reader');
    resetWixBookingsReaderAuthForTests();
    const fanoutWix = createWixMockRouter({
      oauthToken: 'managed-token-once',
      extendedBookings: { extendedBookings: [], pagingMetadata: { hasNext: false } },
      fallback: () => jsonResponse({ events: [] }),
    });
    await listWixMemberBookings(VALID_MEMBER_TOKEN, new Date('2026-11-10T12:00:00Z'), {
      id: 'member-1', contactId: 'contact-1', email: 'Pilot@Example.com', emailVerified: true,
    });
    expect(fanoutWix.callsFor('/oauth2/token')).toHaveLength(1);
    resetWixBookingsReaderAuthForTests();
  });

  it('asks Google Places and Cloud Translation with a deadline', async () => {
    const { fetchNewestGoogleReviews } = await import('@/lib/reviews/google-reviews-source');
    const fetchImpl = vi.fn(async (url: string | URL | Request, _init?: RequestInit) =>
      String(url).includes('translate')
        ? jsonResponse({ data: { translations: [{ translatedText: 'translated', detectedSourceLanguage: 'en' }] } })
        : jsonResponse({ status: 'OK', result: { rating: 5, user_ratings_total: 1, reviews: [makeGoogleReview({ author_name: 'A', text: 'Great', time: 1_700_000_000, original_language: 'he' })] } })
    );
    await fetchNewestGoogleReviews({ key: 'k', fetchImpl });
    expect(fetchImpl.mock.calls.length).toBeGreaterThan(1);
    for (const call of fetchImpl.mock.calls) expect(call[1]?.signal).toBeInstanceOf(AbortSignal);
  });
});

describe('Wix pagination helpers (cursor & offset)', () => {
  afterEach(() => { vi.useRealTimers(); });

  it('checkDeadline allows page 0 and stops page > 0 with stopOnTimeout, else throws 504', async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-11-10T10:00:00.000Z'));
    const { paginateWixCursor } = await import('@/lib/wix/pagination');
    const { WixUpstreamError } = await import('@/lib/wix/managed-app-auth');

    const pages: number[] = [];
    const stopped = await paginateWixCursor({
      maxPages: 5,
      deadlineAtMs: Date.now() - 10,
      stopOnTimeout: true,
      fetchPage: async ({ page }) => {
        pages.push(page);
        return { items: [`p${page}`], hasNext: true, nextCursor: `c${page + 1}` };
      },
    });
    expect(pages).toEqual([0]);
    expect(stopped).toEqual({ items: ['p0'], truncated: true });

    await expect(
      paginateWixCursor({
        maxPages: 3,
        timeoutMs: 100,
        operation: 'Bookings read',
        fetchPage: async ({ page }) => {
          vi.advanceTimersByTime(150);
          return { items: [page], hasNext: true, nextCursor: 'next' };
        },
      })
    ).rejects.toSatisfy((e: unknown) => e instanceof WixUpstreamError && e.status === 504 && /Bookings read/.test(e.message));
  });

  it('paginateWixCursor handles blank nextCursor (strict 502 vs non-strict truncated), maxPages, and result.stop', async () => {
    const { paginateWixCursor } = await import('@/lib/wix/pagination');
    const { WixUpstreamError } = await import('@/lib/wix/managed-app-auth');

    // hasNext: true with blank nextCursor -> non-strict truncates, strict throws 502
    const blankNonStrict = await paginateWixCursor({
      maxPages: 3,
      strict: false,
      fetchPage: async () => ({ items: ['a'], hasNext: true, nextCursor: '   ' }),
    });
    expect(blankNonStrict).toEqual({ items: ['a'], truncated: true });

    await expect(
      paginateWixCursor({
        maxPages: 3,
        strict: true,
        onError: (status, msg) => new WixUpstreamError(`custom:${msg}`, status),
        fetchPage: async () => ({ items: ['a'], hasNext: true, nextCursor: '' }),
      })
    ).rejects.toSatisfy((e: unknown) => e instanceof WixUpstreamError && e.status === 502 && /custom:.*without a cursor/.test(e.message));

    // maxPages truncation: non-strict -> truncated: true; strict -> 502
    const maxNonStrict = await paginateWixCursor({
      maxPages: 2,
      fetchPage: async ({ page }) => ({ items: [page], hasNext: true, nextCursor: `c${page + 1}` }),
    });
    expect(maxNonStrict).toEqual({ items: [0, 1], truncated: true });

    await expect(
      paginateWixCursor({
        maxPages: 2,
        strict: true,
        fetchPage: async ({ page }) => ({ items: [page], hasNext: true, nextCursor: `c${page + 1}` }),
      })
    ).rejects.toSatisfy((e: unknown) => e instanceof WixUpstreamError && e.status === 502 && /2-page limit/.test(e.message));

    // result.stop: true ends early with truncated: false even when hasNext: true
    const stoppedEarly = await paginateWixCursor({
      maxPages: 5,
      strict: true,
      fetchPage: async ({ page }) => ({ items: [page], hasNext: true, nextCursor: 'c2', stop: page === 1 }),
    });
    expect(stoppedEarly).toEqual({ items: [0, 1], truncated: false });
  });

  it('paginateWixOffset compares advanceByCount vs page * pageSize, plus stop/truncation/timeout', async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-11-10T10:00:00.000Z'));
    const { paginateWixOffset } = await import('@/lib/wix/pagination');
    const { WixUpstreamError } = await import('@/lib/wix/managed-app-auth');

    const countOffsets: number[] = [];
    const byCount = await paginateWixOffset({
      maxPages: 4,
      pageSize: 10,
      advanceByCount: true,
      fetchPage: async ({ page, offset }) => {
        countOffsets.push(offset);
        return page === 0 ? { items: ['a', 'b'], hasMore: true } : { items: ['c'], hasMore: false };
      },
    });
    expect(countOffsets).toEqual([0, 2]);
    expect(byCount).toEqual({ items: ['a', 'b', 'c'], truncated: false });

    const fixedOffsets: number[] = [];
    const byPage = await paginateWixOffset({
      maxPages: 4,
      pageSize: 10,
      fetchPage: async ({ page, offset }) => {
        fixedOffsets.push(offset);
        return page === 0 ? { items: ['a', 'b'], hasMore: true } : { items: ['c'], hasMore: true, stop: true };
      },
    });
    expect(fixedOffsets).toEqual([0, 10]);
    expect(byPage).toEqual({ items: ['a', 'b', 'c'], truncated: false });

    const timedOut = await paginateWixOffset({
      maxPages: 3,
      pageSize: 5,
      timeoutMs: 50,
      stopOnTimeout: true,
      fetchPage: async ({ page }) => {
        vi.advanceTimersByTime(60);
        return { items: [page], hasMore: true };
      },
    });
    expect(timedOut).toEqual({ items: [0], truncated: true });

    await expect(
      paginateWixOffset({
        maxPages: 1,
        pageSize: 5,
        strict: true,
        fetchPage: async () => ({ items: ['x'], hasMore: true }),
      })
    ).rejects.toSatisfy((e: unknown) => e instanceof WixUpstreamError && e.status === 502);
  });
});

describe('sendgrid-transport', () => {
  it('evaluates SENDGRID_API_KEY lazily, strips subject newlines, and trims Authorization key', async () => {
    const { isSendgridConfiguredNow, sendSendgridMail } = await import('@/lib/sendgrid-transport');

    vi.stubEnv('SENDGRID_API_KEY', '');
    expect(isSendgridConfiguredNow()).toBe(false);
    vi.stubEnv('SENDGRID_API_KEY', 'SG.fixture-key');
    expect(isSendgridConfiguredNow()).toBe(true);

    vi.stubEnv('SENDGRID_API_KEY', 'SG.test-key-with-newline\n');
    const fetchMock = vi.fn().mockResolvedValue(new Response(null, { status: 202 }));
    vi.stubGlobal('fetch', fetchMock);
    expect(isSendgridConfiguredNow()).toBe(true);

    await sendSendgridMail({
      to: 'desk@simdream.co.il',
      from: 'info@simdream.co.il',
      subject: 'Workshop\r\nAcme\nAviation',
      html: '<p>Hello</p>',
    });

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0]!;
    expect(url).toEqual(expect.any(String));
    expect((init as RequestInit).headers).toEqual(
      expect.objectContaining({ Authorization: 'Bearer SG.test-key-with-newline' })
    );
    expect((JSON.parse(String((init as RequestInit).body)) as { subject: string }).subject).toBe('Workshop Acme Aviation');
  });
});
