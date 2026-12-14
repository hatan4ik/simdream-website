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
