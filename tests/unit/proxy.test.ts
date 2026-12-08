import { NextRequest } from 'next/server';
import { describe, expect, it } from 'vitest';
import { config as proxyConfig, proxy } from '@/proxy';
import * as apiRoot from '@/app/api/route';
import * as apiCatchAll from '@/app/api/[...slug]/route';
import { GET as getPackages } from '@/app/api/packages/route';

const REQUEST_LANGUAGE_HEADER = 'x-simdream-locale';

describe('proxy locale rewriting, CSP, and preview indexing headers', () => {
  it('strips forged x-simdream-locale on root URLs while preserving its own locale rewrite pass', async () => {
    const forged = new NextRequest('https://simdream.co.il/experiences', {
      headers: {
        [REQUEST_LANGUAGE_HEADER]: 'en',
        'x-simdream-locale-mark': 'forged-token',
      },
    });
    const forgedRes = await proxy(forged);
    expect(forgedRes.headers.get(`x-middleware-request-${REQUEST_LANGUAGE_HEADER}`)).toBeNull();

    // Simulate Next.js pass 1 (/en -> /) followed by pass 2 (/) with the rewritten request headers.
    const pass1Res = await proxy(new NextRequest('https://simdream.co.il/en'));
    const pass1Locale = pass1Res.headers.get(`x-middleware-request-${REQUEST_LANGUAGE_HEADER}`);
    const pass1Mark = pass1Res.headers.get('x-middleware-request-x-simdream-locale-mark');
    expect(pass1Locale).toBe('en');
    expect(pass1Mark).toBeTruthy();

    const pass2Res = await proxy(
      new NextRequest('https://simdream.co.il/', {
        headers: {
          [REQUEST_LANGUAGE_HEADER]: pass1Locale!,
          'x-simdream-locale-mark': pass1Mark!,
        },
      })
    );
    expect(pass2Res.headers.get(`x-middleware-request-${REQUEST_LANGUAGE_HEADER}`)).toBe('en');
  });

  it('sets X-Robots-Tag noindex on *.wix-site-host.com previews and omits it on simdream.co.il', async () => {
    const previewRes = await proxy(
      new NextRequest('https://headless-preview.wix-site-host.com/en/book', {
        headers: { host: 'headless-preview.wix-site-host.com' },
      })
    );
    expect(previewRes.headers.get('x-robots-tag')).toBe('noindex, nofollow, noarchive');

    const prodRes = await proxy(
      new NextRequest('https://simdream.co.il/book', {
        headers: { host: 'simdream.co.il' },
      })
    );
    expect(prodRes.headers.get('x-robots-tag')).toBeNull();
  });

  it('returns JSON 404 for /{lang}/api/* without rewriting onto /api/* and emits strict script-src CSP on pages', async () => {
    const apiRes = await proxy(new NextRequest('https://simdream.co.il/en/api/my-bookings'));
    expect(apiRes.status).toBe(404);
    expect(apiRes.headers.get('cache-control')).toBe('no-store');
    expect(apiRes.headers.get('x-middleware-rewrite')).toBeNull();
    expect(await apiRes.json()).toEqual({ error: 'Not found.' });
    expect(proxyConfig.matcher[0].source).not.toContain('(?:en|ru|fr|ar|es|de)/api');

    const forged = new NextRequest('https://simdream.co.il/book', {
      headers: { 'x-simdream-locale': 'ru', 'x-simdream-locale-mark': 'fake-mark' },
    });
    const pageRes = await proxy(forged);
    expect(pageRes.headers.get('content-security-policy')).toContain("script-src 'self'");
    expect(pageRes.headers.get('content-security-policy')).not.toContain("'unsafe-eval'");
  });

  it('returns JSON 404 with no-store from both /api and /api/[...slug] for every HTTP method', async () => {
    expect(apiRoot.dynamic).toBe('force-dynamic');
    for (const handler of [apiRoot, apiCatchAll]) {
      for (const method of ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'HEAD', 'OPTIONS'] as const) {
        const response = handler[method]();
        expect(response.status).toBe(404);
        expect(response.headers.get('cache-control')).toBe('no-store');
        expect(await response.json()).toEqual({ error: 'Not found.' });
      }
    }
  });

  it('sets public CDN Cache-Control headers on GET /api/packages responses and no-store on 404', async () => {
    const listRes = await getPackages(new Request('https://simdream.co.il/api/packages'));
    expect(listRes.status).toBe(200);
    expect(listRes.headers.get('cache-control')).toBe('public, s-maxage=300, stale-while-revalidate=3600');

    const missingRes = await getPackages(new Request('https://simdream.co.il/api/packages?slug=does-not-exist'));
    expect(missingRes.status).toBe(404);
    expect(missingRes.headers.get('cache-control')).toBe('no-store');
  });
});
