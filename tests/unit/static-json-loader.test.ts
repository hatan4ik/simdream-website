import { afterEach, describe, expect, it, vi } from 'vitest';
import { fetchStaticJsonFallback, resolveTrustedRequestOrigin } from '@/lib/data/static-json-loader';

const CF_SYMBOL = Symbol.for('__cloudflare-context__');

afterEach(() => {
  delete (globalThis as Record<symbol, unknown>)[CF_SYMBOL];
  vi.doUnmock('next/headers');
  vi.resetModules();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe('resolveTrustedRequestOrigin SSRF allowlist', () => {
  it('accepts exact SimDream production, staging, and preview hosts', () => {
    expect(resolveTrustedRequestOrigin('simdream.co.il')).toBe('https://simdream.co.il');
    expect(resolveTrustedRequestOrigin('www.simdream.co.il')).toBe('https://www.simdream.co.il');
    expect(resolveTrustedRequestOrigin('headless-ciwstxzqhgf-hatan4ik-1408.wix-site-host.com')).toBe(
      'https://headless-ciwstxzqhgf-hatan4ik-1408.wix-site-host.com'
    );
    expect(resolveTrustedRequestOrigin('abc123-headless-ciwstxzqhgf-hatan4ik-1408.wix-site-host.com')).toBe(
      'https://abc123-headless-ciwstxzqhgf-hatan4ik-1408.wix-site-host.com'
    );
    expect(resolveTrustedRequestOrigin('Q6L18Q-headless-ciwstxzqhgf-hatan4ik-1408.wix-site-host.com:443')).toBe(
      'https://q6l18q-headless-ciwstxzqhgf-hatan4ik-1408.wix-site-host.com'
    );
  });

  it('rejects arbitrary third-party Wix preview hosts and malformed host headers', () => {
    expect(resolveTrustedRequestOrigin('attacker-site.wix-site-host.com')).toBeNull();
    expect(resolveTrustedRequestOrigin('evil-headless-other-site.wix-site-host.com')).toBeNull();
    expect(resolveTrustedRequestOrigin('-headless-ciwstxzqhgf-hatan4ik-1408.wix-site-host.com')).toBeNull();
    expect(resolveTrustedRequestOrigin('a.headless-ciwstxzqhgf-hatan4ik-1408.wix-site-host.com')).toBeNull();
    expect(resolveTrustedRequestOrigin('headless-ciwstxzqhgf-hatan4ik-1408.wix-site-host.com.evil.test')).toBeNull();
    expect(resolveTrustedRequestOrigin('user@www.simdream.co.il')).toBeNull();
    expect(resolveTrustedRequestOrigin('www.simdream.co.il/path')).toBeNull();
    expect(resolveTrustedRequestOrigin('')).toBeNull();
    expect(resolveTrustedRequestOrigin(null)).toBeNull();
  });

  it('rejects loopback hosts in production and rejects invalid ports in dev/test', () => {
    vi.stubEnv('NODE_ENV', 'production');
    expect(resolveTrustedRequestOrigin('localhost:3000')).toBeNull();
    expect(resolveTrustedRequestOrigin('127.0.0.1:8080')).toBeNull();
    expect(resolveTrustedRequestOrigin('localhost')).toBeNull();

    vi.stubEnv('NODE_ENV', 'development');
    expect(resolveTrustedRequestOrigin('localhost:3000')).toBe('http://localhost:3000');
    expect(resolveTrustedRequestOrigin('127.0.0.1:8080', 'https')).toBe('https://127.0.0.1:8080');
    expect(resolveTrustedRequestOrigin('localhost:0')).toBeNull();
    expect(resolveTrustedRequestOrigin('localhost:65536')).toBeNull();
    expect(resolveTrustedRequestOrigin('127.0.0.1:99999')).toBeNull();
  });
});

describe('fetchStaticJsonFallback hardening & failover', () => {
  it('prefers request host over x-forwarded-host and passes redirect: "error" without cache', async () => {
    vi.resetModules();
    vi.doMock('next/headers', () => ({
      headers: vi.fn().mockResolvedValue(
        new Headers({
          host: 'headless-ciwstxzqhgf-hatan4ik-1408.wix-site-host.com',
          'x-forwarded-host': 'abc123-headless-ciwstxzqhgf-hatan4ik-1408.wix-site-host.com',
        })
      ),
    }));
    vi.stubEnv('NEXT_PUBLIC_APP_URL', 'https://www.simdream.co.il');

    const fetchMock = vi.fn(async (url: string, init?: RequestInit) => {
      expect(init?.redirect).toBe('error');
      expect(init?.cache).toBeUndefined();
      expect(init?.signal).toBeInstanceOf(AbortSignal);
      if (url === 'https://headless-ciwstxzqhgf-hatan4ik-1408.wix-site-host.com/data/test.json') {
        return Response.json({ ok: true });
      }
      return new Response('not found', { status: 404 });
    });
    vi.stubGlobal('fetch', fetchMock);

    const { fetchStaticJsonFallback: loadFresh } = await import('@/lib/data/static-json-loader');
    expect(await loadFresh<{ ok: boolean }>('/data/test.json', 'test')).toEqual({ ok: true });
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock).toHaveBeenCalledWith(
      'https://headless-ciwstxzqhgf-hatan4ik-1408.wix-site-host.com/data/test.json',
      expect.objectContaining({ redirect: 'error' })
    );
  });

  it('falls back to x-forwarded-host when host is untrusted', async () => {
    vi.resetModules();
    vi.doMock('next/headers', () => ({
      headers: vi.fn().mockResolvedValue(
        new Headers({
          host: 'internal-edge.invalid',
          'x-forwarded-host': 'abc123-headless-ciwstxzqhgf-hatan4ik-1408.wix-site-host.com',
        })
      ),
    }));

    const fetchMock = vi.fn(async (url: string, init?: RequestInit) => {
      expect(init?.redirect).toBe('error');
      if (url === 'https://abc123-headless-ciwstxzqhgf-hatan4ik-1408.wix-site-host.com/data/test.json') {
        return Response.json({ source: 'xfh' });
      }
      return new Response('not found', { status: 404 });
    });
    vi.stubGlobal('fetch', fetchMock);

    const { fetchStaticJsonFallback: loadFresh } = await import('@/lib/data/static-json-loader');
    expect(await loadFresh<{ source: string }>('data/test.json', 'test')).toEqual({ source: 'xfh' });
  });

  it('drains non-OK Cloudflare ASSETS body and fails over cleanly to HTTP on ASSETS 404 and throw', async () => {
    const cancelAssetsBody = vi.fn().mockResolvedValue(undefined);
    const assets404 = {
      ok: false,
      status: 404,
      body: { cancel: cancelAssetsBody },
    } as unknown as Response;

    const assetsFetch = vi.fn().mockResolvedValueOnce(assets404).mockRejectedValueOnce(new Error('ASSETS boom'));
    (globalThis as Record<symbol, unknown>)[CF_SYMBOL] = { env: { ASSETS: { fetch: assetsFetch } } };

    vi.stubEnv('NEXT_PUBLIC_APP_URL', 'https://headless-ciwstxzqhgf-hatan4ik-1408.wix-site-host.com');
    const cancelHttpBody = vi.fn().mockResolvedValue(undefined);
    const http500 = {
      ok: false,
      status: 500,
      body: { cancel: cancelHttpBody },
    } as unknown as Response;

    const httpFetch = vi
      .fn()
      .mockResolvedValueOnce(http500)
      .mockResolvedValueOnce(Response.json({ recovered: 'from-primary' }))
      .mockResolvedValueOnce(Response.json({ recovered: 'after-assets-throw' }));
    vi.stubGlobal('fetch', httpFetch);
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});

    // 1. ASSETS returns 404 -> body cancelled -> first HTTP origin returns 500 -> body cancelled -> next origin succeeds
    expect(await fetchStaticJsonFallback<{ recovered: string }>('/data/test.json', 'test-tag')).toEqual({
      recovered: 'from-primary',
    });
    expect(cancelAssetsBody).toHaveBeenCalledTimes(1);
    expect(cancelHttpBody).toHaveBeenCalledTimes(1);
    expect(httpFetch).toHaveBeenNthCalledWith(
      1,
      'https://headless-ciwstxzqhgf-hatan4ik-1408.wix-site-host.com/data/test.json',
      expect.objectContaining({ redirect: 'error' })
    );
    expect(warnSpy).toHaveBeenCalledWith(expect.stringContaining('[test-tag] Cloudflare ASSETS returned HTTP 404'));

    // 2. ASSETS throws -> logs warning -> fails over to HTTP
    expect(await fetchStaticJsonFallback<{ recovered: string }>('/data/test.json', 'test-tag')).toEqual({
      recovered: 'after-assets-throw',
    });
    expect(warnSpy).toHaveBeenCalledWith(
      expect.stringContaining('[test-tag] Cloudflare ASSETS read failed'),
      'ASSETS boom'
    );
  });
});
