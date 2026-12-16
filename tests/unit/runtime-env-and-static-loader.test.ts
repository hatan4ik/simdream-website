import path from 'node:path';
import fc from 'fast-check';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { hasUsableValue } from '@/lib/config/server-env';
import { createStaticJsonAssetCache, fetchStaticJsonFallback, resolveTrustedRequestOrigin } from '@/lib/data/static-json-loader';
import { apiRequest } from '../support/http';
import { CF_CONTEXT_SYMBOL as CF_SYMBOL, REPO_ROOT } from './_support/source';

/** `isProduction` is evaluated at import time, so cases that flip NODE_ENV re-import the module. */
async function loadServerEnv(env: Record<string, string>) {
  vi.resetModules();
  for (const [name, value] of Object.entries({ NODE_ENV: 'test', ...env })) vi.stubEnv(name, value);
  return import('@/lib/config/server-env');
}

const PLACEHOLDERS = ['your_', 'your-', 'example', 'placeholder', 'changeme', '...'];

afterEach(() => {
  delete (globalThis as Record<symbol, unknown>)[CF_SYMBOL];
  vi.doUnmock('next/headers');
  vi.resetModules();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

// ---------------------------------------------------------------------------
// Server environment & application origin
// ---------------------------------------------------------------------------

describe('server-env: hasUsableValue, isProduction & getApplicationOrigin', () => {
  it.each([
    ['undefined', undefined],
    ['an empty string', ''],
    ['whitespace', '   \t'],
    ['a your_ template', 'your_stripe_key'],
    ['a your- template', 'your-project-ref'],
    ['an example URL', 'https://example.com'],
    ['a placeholder', 'placeholder'],
    ['changeme', 'changeme'],
    ['an elided key', 'sk_live_...'],
  ])('hasUsableValue rejects %s', (_label, value) => {
    expect(hasUsableValue(value)).toBe(false);
  });

  it('hasUsableValue rejects any placeholder marker and accepts any non-blank non-placeholder value', () => {
    fc.assert(
      fc.property(fc.string(), fc.constantFrom(...PLACEHOLDERS), fc.string(), (before, marker, after) => {
        expect(hasUsableValue(before + marker + after)).toBe(false);
      })
    );
    fc.assert(
      fc.property(
        fc.string({ minLength: 1 }).filter((value) => value.trim() !== '' && !PLACEHOLDERS.some((marker) => value.includes(marker))),
        (value) => {
          expect(hasUsableValue(value)).toBe(true);
        }
      )
    );
  });

  it.each([
    ['production', true],
    ['test', false],
    ['development', false],
  ])('isProduction evaluates NODE_ENV=%s as %s', async (nodeEnv, expected) => {
    const { isProduction } = await loadServerEnv({ NODE_ENV: nodeEnv });
    expect(isProduction).toBe(expected);
  });

  it('enforces HTTPS and explicit configuration for getApplicationOrigin in production', async () => {
    const ok = await loadServerEnv({ NODE_ENV: 'production', NEXT_PUBLIC_APP_URL: 'https://www.simdream.co.il/he/book?x=1' });
    expect(ok.getApplicationOrigin()).toBe('https://www.simdream.co.il');

    const plainHttp = await loadServerEnv({ NODE_ENV: 'production', NEXT_PUBLIC_APP_URL: 'http://www.simdream.co.il' });
    expect(() => plainHttp.getApplicationOrigin()).toThrow('NEXT_PUBLIC_APP_URL must use HTTPS in production.');

    for (const url of ['', 'https://example.com']) {
      const missing = await loadServerEnv({ NODE_ENV: 'production', NEXT_PUBLIC_APP_URL: url });
      expect(() => missing.getApplicationOrigin(apiRequest('/api/checkout'))).toThrow('NEXT_PUBLIC_APP_URL must be configured in production.');
    }

    const spoofedEnv = await loadServerEnv({ NODE_ENV: 'production', NEXT_PUBLIC_APP_URL: '' });
    const spoofed = new Request('https://attacker.example/api/checkout', { headers: { host: 'attacker.example' } });
    expect(() => spoofedEnv.getApplicationOrigin(spoofed)).toThrow('NEXT_PUBLIC_APP_URL must be configured in production.');
  });

  it('accepts local HTTP, request origin fallback, and localhost:3000 outside production', async () => {
    const local = await loadServerEnv({ NEXT_PUBLIC_APP_URL: 'http://localhost:4000/path' });
    expect(local.getApplicationOrigin()).toBe('http://localhost:4000');

    const fallback = await loadServerEnv({ NEXT_PUBLIC_APP_URL: '' });
    expect(fallback.getApplicationOrigin(new Request('http://127.0.0.1:3201/api/checkout'))).toBe('http://127.0.0.1:3201');
    expect(fallback.getApplicationOrigin()).toBe('http://localhost:3000');
  });
});

// ---------------------------------------------------------------------------
// Static JSON loader SSRF allowlist & Cloudflare ASSETS / HTTP failover
// ---------------------------------------------------------------------------

describe('resolveTrustedRequestOrigin SSRF allowlist', () => {
  it('accepts exact SimDream production, staging, and preview hosts and rejects untrusted/malformed hosts', () => {
    expect(resolveTrustedRequestOrigin('simdream.co.il')).toBe('https://simdream.co.il');
    expect(resolveTrustedRequestOrigin('www.simdream.co.il')).toBe('https://www.simdream.co.il');
    expect(resolveTrustedRequestOrigin('headless-ciwstxzqhgf-hatan4ik-1408.wix-site-host.com')).toBe('https://headless-ciwstxzqhgf-hatan4ik-1408.wix-site-host.com');
    expect(resolveTrustedRequestOrigin('abc123-headless-ciwstxzqhgf-hatan4ik-1408.wix-site-host.com')).toBe('https://abc123-headless-ciwstxzqhgf-hatan4ik-1408.wix-site-host.com');
    expect(resolveTrustedRequestOrigin('Q6L18Q-headless-ciwstxzqhgf-hatan4ik-1408.wix-site-host.com:443')).toBe('https://q6l18q-headless-ciwstxzqhgf-hatan4ik-1408.wix-site-host.com');

    for (const bad of [
      'attacker-site.wix-site-host.com', 'evil-headless-other-site.wix-site-host.com',
      '-headless-ciwstxzqhgf-hatan4ik-1408.wix-site-host.com', 'a.headless-ciwstxzqhgf-hatan4ik-1408.wix-site-host.com',
      'headless-ciwstxzqhgf-hatan4ik-1408.wix-site-host.com.evil.test', 'user@www.simdream.co.il',
      'www.simdream.co.il/path', '', null,
    ]) {
      expect(resolveTrustedRequestOrigin(bad), String(bad)).toBeNull();
    }
  });

  it('rejects loopback hosts in production and rejects invalid ports in dev/test', () => {
    vi.stubEnv('NODE_ENV', 'production');
    for (const host of ['localhost:3000', '127.0.0.1:8080', 'localhost']) expect(resolveTrustedRequestOrigin(host)).toBeNull();

    vi.stubEnv('NODE_ENV', 'development');
    expect(resolveTrustedRequestOrigin('localhost:3000')).toBe('http://localhost:3000');
    expect(resolveTrustedRequestOrigin('127.0.0.1:8080', 'https')).toBe('https://127.0.0.1:8080');
    for (const bad of ['localhost:0', 'localhost:65536', '127.0.0.1:99999']) expect(resolveTrustedRequestOrigin(bad)).toBeNull();
  });
});

describe('fetchStaticJsonFallback hardening & failover', () => {
  it('prefers request host over x-forwarded-host, falls back when untrusted, and passes redirect: "error" without cache', async () => {
    vi.resetModules();
    vi.doMock('next/headers', () => ({
      headers: vi.fn().mockResolvedValue(new Headers({
        host: 'headless-ciwstxzqhgf-hatan4ik-1408.wix-site-host.com',
        'x-forwarded-host': 'abc123-headless-ciwstxzqhgf-hatan4ik-1408.wix-site-host.com',
      })),
    }));
    vi.stubEnv('NEXT_PUBLIC_APP_URL', 'https://www.simdream.co.il');
    const fetchMock = vi.fn(async (url: string, init?: RequestInit) => {
      expect(init?.redirect).toBe('error');
      expect(init?.cache).toBeUndefined();
      expect(init?.signal).toBeInstanceOf(AbortSignal);
      return url === 'https://headless-ciwstxzqhgf-hatan4ik-1408.wix-site-host.com/data/test.json'
        ? Response.json({ ok: true })
        : new Response('not found', { status: 404 });
    });
    vi.stubGlobal('fetch', fetchMock);
    const { fetchStaticJsonFallback: loadFresh } = await import('@/lib/data/static-json-loader');
    expect(await loadFresh<{ ok: boolean }>('/data/test.json', 'test')).toEqual({ ok: true });
    expect(fetchMock).toHaveBeenCalledTimes(1);

    vi.resetModules();
    vi.doMock('next/headers', () => ({
      headers: vi.fn().mockResolvedValue(new Headers({
        host: 'internal-edge.invalid',
        'x-forwarded-host': 'abc123-headless-ciwstxzqhgf-hatan4ik-1408.wix-site-host.com',
      })),
    }));
    vi.stubGlobal('fetch', vi.fn(async (url: string, init?: RequestInit) => {
      expect(init?.redirect).toBe('error');
      return url === 'https://abc123-headless-ciwstxzqhgf-hatan4ik-1408.wix-site-host.com/data/test.json'
        ? Response.json({ source: 'xfh' })
        : new Response('not found', { status: 404 });
    }));
    const { fetchStaticJsonFallback: loadXfh } = await import('@/lib/data/static-json-loader');
    expect(await loadXfh<{ source: string }>('data/test.json', 'test')).toEqual({ source: 'xfh' });
  });

  it('drains non-OK Cloudflare ASSETS body and fails over cleanly to HTTP on ASSETS 404 and throw', async () => {
    const cancelAssetsBody = vi.fn().mockResolvedValue(undefined);
    const assetsFetch = vi.fn()
      .mockResolvedValueOnce({ ok: false, status: 404, body: { cancel: cancelAssetsBody } } as unknown as Response)
      .mockRejectedValueOnce(new Error('ASSETS boom'));
    (globalThis as Record<symbol, unknown>)[CF_SYMBOL] = { env: { ASSETS: { fetch: assetsFetch } } };

    vi.stubEnv('NEXT_PUBLIC_APP_URL', 'https://headless-ciwstxzqhgf-hatan4ik-1408.wix-site-host.com');
    const cancelHttpBody = vi.fn().mockResolvedValue(undefined);
    const httpFetch = vi.fn()
      .mockResolvedValueOnce({ ok: false, status: 500, body: { cancel: cancelHttpBody } } as unknown as Response)
      .mockResolvedValueOnce(Response.json({ recovered: 'from-primary' }))
      .mockResolvedValueOnce(Response.json({ recovered: 'after-assets-throw' }));
    vi.stubGlobal('fetch', httpFetch);
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});

    expect(await fetchStaticJsonFallback<{ recovered: string }>('/data/test.json', 'test-tag')).toEqual({ recovered: 'from-primary' });
    expect(cancelAssetsBody).toHaveBeenCalledTimes(1);
    expect(cancelHttpBody).toHaveBeenCalledTimes(1);
    expect(httpFetch).toHaveBeenNthCalledWith(1, 'https://headless-ciwstxzqhgf-hatan4ik-1408.wix-site-host.com/data/test.json', expect.objectContaining({ redirect: 'error' }));
    expect(warnSpy).toHaveBeenCalledWith(expect.stringContaining('[test-tag] Cloudflare ASSETS returned HTTP 404'));

    expect(await fetchStaticJsonFallback<{ recovered: string }>('/data/test.json', 'test-tag')).toEqual({ recovered: 'after-assets-throw' });
    expect(warnSpy).toHaveBeenCalledWith(expect.stringContaining('[test-tag] Cloudflare ASSETS read failed'), 'ASSETS boom');

    // Non-Error throw in ASSETS & HTTP network throw returns null cleanly
    (globalThis as Record<symbol, unknown>)[CF_SYMBOL] = {
      env: { ASSETS: { fetch: vi.fn().mockRejectedValueOnce('raw-assets-err') } },
    };
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('network unreachable')));
    expect(await fetchStaticJsonFallback('/data/missing.json', 'test-tag')).toBeNull();
    expect(warnSpy).toHaveBeenCalledWith(expect.stringContaining('[test-tag] Cloudflare ASSETS read failed'), 'unknown');
    expect(warnSpy).toHaveBeenCalledWith(expect.stringContaining('[test-tag] HTTP asset fallback failed'), 'network unreachable');
  });

  it('createStaticJsonAssetCache supports loadSync caching/missing-file null, load disk+ASSETS fallback, and clear()', async () => {
    const cache = createStaticJsonAssetCache<Record<string, unknown>>('cache-test');
    const pkgPath = path.join(REPO_ROOT, 'package.json');
    const missingPath = path.join(REPO_ROOT, 'public/data/__does_not_exist__.json');

    // loadSync reads disk, returns cached reference on second call, returns null on ENOENT, and clears
    const first = cache.loadSync('pkg', pkgPath);
    expect(first?.name).toBe('simdream-website');
    expect(cache.loadSync('pkg', missingPath)).toBe(first);
    expect(cache.loadSync('missing', missingPath)).toBeNull();
    cache.clear();
    expect(cache.loadSync('pkg', missingPath)).toBeNull();

    // load() reads disk and caches; when disk fails, loads from ASSETS and caches; returns null when all fail
    const fromDisk = await cache.load({ key: 'pkg-async', diskPath: pkgPath, assetPath: '/data/pkg.json' });
    expect(fromDisk?.name).toBe('simdream-website');
    expect(await cache.load({ key: 'pkg-async', diskPath: missingPath, assetPath: '/data/pkg.json' })).toBe(fromDisk);

    const assetsFetch = vi.fn().mockResolvedValueOnce(Response.json({ from: 'assets' }));
    (globalThis as Record<symbol, unknown>)[CF_SYMBOL] = { env: { ASSETS: { fetch: assetsFetch } } };
    const fromAssets = await cache.load({ key: 'edge-1', diskPath: missingPath, assetPath: '/data/edge.json' });
    expect(fromAssets).toEqual({ from: 'assets' });
    expect(await cache.load({ key: 'edge-1', diskPath: missingPath, assetPath: '/data/edge.json' })).toBe(fromAssets);
    expect(assetsFetch).toHaveBeenCalledTimes(1);

    delete (globalThis as Record<symbol, unknown>)[CF_SYMBOL];
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue('offline'));
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    expect(await cache.load({ key: 'edge-miss', diskPath: missingPath, assetPath: '/data/miss.json' })).toBeNull();
  });
});
