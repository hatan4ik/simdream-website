import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

// A hung upstream must not hang the visitor: idempotent reads carry a deadline. Writes that create something
// (a cart, a Stripe session) deliberately do not, so a client-side abort can never orphan one.

const VALID_MEMBER_TOKEN = 'wix-member-token.' + 'x'.repeat(96);
const timeoutError = () => new DOMException('The operation was aborted due to timeout', 'TimeoutError');

beforeEach(() => {
  vi.stubEnv('NEXT_PUBLIC_WIX_CLIENT_ID', 'test-client-id');
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe('wixPost', () => {
  it('gives a read a deadline and passes the signal to both OAuth minting and the Wix REST request', async () => {
    const spy = vi.spyOn(AbortSignal, 'timeout');
    const fetchMock = vi.fn().mockImplementation(async (url: RequestInfo | URL) => {
      if (String(url).includes('/oauth2/token')) {
        return Response.json({ access_token: 'anon-token-1', expires_in: 3600 });
      }
      return Response.json({ ok: true });
    });
    vi.stubGlobal('fetch', fetchMock);
    const { wixPost, resetWixClientForTests } = await import('@/lib/wix/client');
    resetWixClientForTests();

    await wixPost('https://www.wixapis.com/x', { a: 1 }, { timeoutMs: 8_000 });

    expect(spy).toHaveBeenCalledWith(8_000);
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(fetchMock.mock.calls[0]?.[1]?.signal).toBeInstanceOf(AbortSignal);
    expect(fetchMock.mock.calls[1]?.[1]?.signal).toBeInstanceOf(AbortSignal);
  });

  it('adds no deadline unless the caller asks for one, so a write is never aborted on the client', async () => {
    const fetchMock = vi.fn().mockImplementation(async (url: RequestInfo | URL) => {
      if (String(url).includes('/oauth2/token')) {
        return Response.json({ access_token: 'anon-token-2', expires_in: 3600 });
      }
      return Response.json({ ok: true });
    });
    vi.stubGlobal('fetch', fetchMock);
    const { wixPost, resetWixClientForTests } = await import('@/lib/wix/client');
    resetWixClientForTests();

    await wixPost('https://www.wixapis.com/x', { a: 1 });

    expect(fetchMock.mock.calls[0]?.[1]?.signal).toBeUndefined();
    expect(fetchMock.mock.calls[1]?.[1]?.signal).toBeUndefined();
  });

  it('reports a timed-out read as a 504 WixApiError so callers treat it like any upstream failure', async () => {
    const fetchMock = vi.fn().mockImplementation(async (url: RequestInfo | URL) => {
      if (String(url).includes('/oauth2/token')) {
        return Response.json({ access_token: 'anon-token-3', expires_in: 3600 });
      }
      throw timeoutError();
    });
    vi.stubGlobal('fetch', fetchMock);
    const { wixPost, WixApiError, resetWixClientForTests } = await import('@/lib/wix/client');
    resetWixClientForTests();

    const failure: unknown = await wixPost('https://www.wixapis.com/x', {}, { timeoutMs: 8_000 }).catch((error: unknown) => error);

    expect(failure).toBeInstanceOf(WixApiError);
    expect((failure as InstanceType<typeof WixApiError>).status).toBe(504);
  });

  it('rejects with 504 WixApiError when /oauth2/token minting stalls past timeoutMs', async () => {
    const hangingFetch = vi.fn().mockImplementation((_url: RequestInfo | URL, init?: RequestInit) => {
      const signal = init?.signal;
      return new Promise<Response>((_resolve, reject) => {
        if (signal?.aborted) {
          reject(signal.reason ?? timeoutError());
          return;
        }
        signal?.addEventListener('abort', () => reject(signal.reason ?? timeoutError()), { once: true });
      });
    });
    vi.stubGlobal('fetch', hangingFetch);

    const { createWixClient, wixPost, WixApiError } = await import('@/lib/wix/client');
    const failure: unknown = await wixPost(
      'https://www.wixapis.com/bookings/v2/availability/query',
      {},
      { client: createWixClient(), timeoutMs: 40 }
    ).catch((error: unknown) => error);

    expect(failure).toBeInstanceOf(WixApiError);
    expect((failure as InstanceType<typeof WixApiError>).status).toBe(504);
    expect(hangingFetch).toHaveBeenCalledWith(
      expect.stringContaining('/oauth2/token'),
      expect.objectContaining({ signal: expect.any(AbortSignal) })
    );
  });

  it('caches anonymous visitor tokens across reads, isolates createWixClient(), and retries once on cached 401', async () => {
    let tokenSeq = 0;
    let firstApiCall = true;
    const fetchMock = vi.fn().mockImplementation(async (url: RequestInfo | URL, init?: RequestInit) => {
      const u = String(url);
      if (u.includes('/oauth2/token')) {
        tokenSeq += 1;
        return Response.json({ access_token: `anon-token-${tokenSeq}`, expires_in: 3600 });
      }
      const auth = new Headers(init?.headers).get('Authorization');
      if (u.endsWith('/retry-test') && firstApiCall) {
        firstApiCall = false;
        return new Response('unauthorized', { status: 401 });
      }
      return Response.json({ auth });
    });
    vi.stubGlobal('fetch', fetchMock);
    const { createWixClient, resetWixClientForTests, warmWixVisitorAuth, wixPost } = await import('@/lib/wix/client');
    resetWixClientForTests();

    await warmWixVisitorAuth(8_000);
    const first = await wixPost<{ auth: string }>('https://www.wixapis.com/read-1', {});
    const second = await wixPost<{ auth: string }>('https://www.wixapis.com/read-2', {});
    expect(first.auth).toBe('anon-token-1');
    expect(second.auth).toBe('anon-token-1');
    expect(tokenSeq).toBe(1);

    // Request-scoped client mints its own isolated token and reuses it only for its own calls.
    const scoped = createWixClient();
    const scopedA = await wixPost<{ auth: string }>('https://www.wixapis.com/cart', {}, { client: scoped });
    const scopedB = await wixPost<{ auth: string }>('https://www.wixapis.com/cart-2', {}, { client: scoped });
    expect(scopedA.auth).toBe('anon-token-2');
    expect(scopedB.auth).toBe('anon-token-2');
    expect(tokenSeq).toBe(2);

    // Cached shared token 401 triggers invalidation + single fresh retry.
    const retried = await wixPost<{ auth: string }>('https://www.wixapis.com/retry-test', {});
    expect(retried.auth).toBe('anon-token-3');
    expect(tokenSeq).toBe(3);
  });
});

describe('Wix member reads', () => {
  it('verifies a member token with a 5 s deadline and reports a timeout as unavailable', async () => {
    const spy = vi.spyOn(AbortSignal, 'timeout');
    const fetchMock = vi.fn().mockRejectedValue(timeoutError());
    vi.stubGlobal('fetch', fetchMock);
    const { getWixMemberIdentity, WixMemberAuthUnavailableError } = await import('@/lib/wix/member-auth');

    await expect(getWixMemberIdentity(VALID_MEMBER_TOKEN)).rejects.toBeInstanceOf(WixMemberAuthUnavailableError);

    expect(spy).toHaveBeenCalledWith(5_000);
    expect(fetchMock.mock.calls[0][1].signal).toBeInstanceOf(AbortSignal);
  });

  it('reads the member calendar with an 8 s deadline', async () => {
    const spy = vi.spyOn(AbortSignal, 'timeout');
    const fetchMock = vi.fn().mockImplementation(async () => Response.json({ events: [] }));
    vi.stubGlobal('fetch', fetchMock);
    const { listWixMemberBookings } = await import('@/lib/wix/member-bookings');

    await listWixMemberBookings(VALID_MEMBER_TOKEN, new Date('2026-11-10T12:00:00Z'));

    expect(spy).toHaveBeenCalledWith(8_000);
    for (const call of fetchMock.mock.calls) expect(call[1].signal).toBeInstanceOf(AbortSignal);
  });

  it('warms Managed App Bookings Reader auth once on cold start before fanning out member filter queries', async () => {
    vi.stubEnv('WIX_BOOKINGS_READ_API_KEY', '');
    vi.stubEnv('WIX_CLIENT_ID', 'managed-client-id');
    vi.stubEnv('WIX_CLIENT_SECRET', 'managed-client-secret');
    vi.stubEnv('WIX_CLIENT_INSTANCE_ID', 'managed-instance-id');
    const { resetWixBookingsReaderAuthForTests } = await import('@/lib/wix/bookings-reader');
    resetWixBookingsReaderAuthForTests();

    let tokenCalls = 0;
    const fetchMock = vi.fn().mockImplementation(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes('/oauth2/token')) {
        tokenCalls += 1;
        return Response.json({ access_token: 'managed-token-once', expires_in: 14400 });
      }
      if (url.includes('/bookings-reader/v2/extended-bookings/query')) {
        return Response.json({ extendedBookings: [], pagingMetadata: { hasNext: false } });
      }
      return Response.json({ events: [] });
    });
    vi.stubGlobal('fetch', fetchMock);

    const { listWixMemberBookings } = await import('@/lib/wix/member-bookings');
    await listWixMemberBookings(VALID_MEMBER_TOKEN, new Date('2026-11-10T12:00:00Z'), {
      id: 'member-1',
      contactId: 'contact-1',
      email: 'Pilot@Example.com',
      emailVerified: true,
    });

    expect(tokenCalls).toBe(1);
    resetWixBookingsReaderAuthForTests();
  });
});

describe('Google reads', () => {
  it('asks Google Places and Cloud Translation with a deadline', async () => {
    const { fetchNewestGoogleReviews } = await import('@/lib/reviews/google-reviews-source');
    const fetchImpl = vi.fn().mockImplementation(async (url: string) => {
      if (String(url).includes('translate')) {
        return Response.json({ data: { translations: [{ translatedText: 'translated', detectedSourceLanguage: 'en' }] } });
      }
      return Response.json({
        status: 'OK',
        result: {
          rating: 5,
          user_ratings_total: 1,
          reviews: [{ author_name: 'A', text: 'Great', rating: 5, time: 1_700_000_000, language: 'en', original_language: 'he' }],
        },
      });
    });

    await fetchNewestGoogleReviews({ key: 'k', fetchImpl });

    expect(fetchImpl.mock.calls.length).toBeGreaterThan(1);
    for (const call of fetchImpl.mock.calls) expect(call[1].signal).toBeInstanceOf(AbortSignal);
  });
});
