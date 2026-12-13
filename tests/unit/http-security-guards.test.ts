import { readFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { NextRequest } from 'next/server';
import ts from 'typescript';
import { afterEach, describe, expect, it, vi } from 'vitest';
import * as apiCatchAll from '@/app/api/[...slug]/route';
import { GET as getPackages } from '@/app/api/packages/route';
import * as apiRoot from '@/app/api/route';
import { collectAllowedDevOrigins, LOOPBACK_DEV_ORIGINS } from '@/lib/config/allowed-dev-origins.mjs';
import { isReceivingOrigin } from '@/lib/security/same-origin';
import { config as proxyConfig, proxy } from '@/proxy';
import { REPO_ROOT, location, parseSource, sourceFiles, walk } from './_support/source';

// ---------------------------------------------------------------------------
// Same-origin & checkout CSRF enforcement
// ---------------------------------------------------------------------------

describe('isReceivingOrigin', () => {
  it('rejects cross-subdomain same-site preview Origin while allowing same-origin Wix preview Origin', () => {
    const canonicalHost = 'headless-ciwstxzqhgf-hatan4ik-1408.wix-site-host.com';
    const previewOrigin = `https://9prbxd-${canonicalHost}`;

    const sameSiteReq = new Request(`https://${canonicalHost}/api/bookings`, {
      method: 'PATCH',
      headers: {
        host: canonicalHost,
        origin: previewOrigin,
        'sec-fetch-site': 'same-site',
      },
    });
    expect(isReceivingOrigin(sameSiteReq, previewOrigin)).toBe(false);

    const noFetchSiteReq = new Request(`https://${canonicalHost}/api/bookings`, {
      method: 'PATCH',
      headers: {
        host: canonicalHost,
        origin: previewOrigin,
      },
    });
    expect(isReceivingOrigin(noFetchSiteReq, previewOrigin)).toBe(false);

    const sameOriginReq = new Request(`https://${canonicalHost}/api/subscriptions/checkout`, {
      method: 'POST',
      headers: {
        host: canonicalHost,
        origin: previewOrigin,
        'sec-fetch-site': 'same-origin',
      },
    });
    expect(isReceivingOrigin(sameOriginReq, previewOrigin)).toBe(true);
  });
});

describe('POST /api/checkout CSRF and content-type enforcement', () => {
  it('rejects cross-origin and text/plain POST probes', async () => {
    const { POST } = await import('@/app/api/checkout/route');

    const crossOrigin = await POST(
      new Request('https://simdream.co.il/api/checkout', {
        method: 'POST',
        headers: { Origin: 'https://evil.example', 'Content-Type': 'application/json' },
        body: '{}',
      })
    );
    expect(crossOrigin.status).toBe(403);

    const textPlain = await POST(
      new Request('https://simdream.co.il/api/checkout', {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain' },
        body: '{}',
      })
    );
    expect(textPlain.status).toBe(415);
  });
});

// ---------------------------------------------------------------------------
// Edge proxy: locale rewriting, CSP, preview indexing, and /api catch-alls
// ---------------------------------------------------------------------------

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

// ---------------------------------------------------------------------------
// Dev server allowedDevOrigins guard
// ---------------------------------------------------------------------------

/** Every non-loopback origin the broad list names, by kind. */
const LAN_RANGES = ['192.168.*.*', '10.*.*.*', '172.*.*.*', '100.*.*.*'];
const TUNNEL_DOMAINS = ['**.ngrok-free.app', '**.ngrok.io', '**.trycloudflare.com', '**.loca.lt', '**.ts.net'];
const PRODUCTION_DOMAINS = ['simdream.co.il', '**.simdream.co.il'];

function machineOrigins(): string[] {
  const addresses = Object.values(os.networkInterfaces()).flatMap((entries) =>
    (entries ?? []).filter((entry) => entry.family === 'IPv4').map((entry) => entry.address)
  );
  return [os.hostname(), os.hostname().toLowerCase(), ...addresses].filter(Boolean);
}

describe('allowedDevOrigins', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.resetModules();
  });

  it('lets only loopback origins reach the dev server by default', () => {
    expect(LOOPBACK_DEV_ORIGINS).toEqual(['127.0.0.1', 'localhost', '[::1]']);
    expect(collectAllowedDevOrigins({})).toEqual([...LOOPBACK_DEV_ORIGINS]);
  });

  it('treats anything but the exact value "true" as no opt-in', () => {
    for (const value of ['', 'false', '0', '1', 'yes', 'TRUE', ' true', 'true ']) {
      expect(collectAllowedDevOrigins({ DEV_ALLOW_REMOTE_ORIGINS: value }), JSON.stringify(value)).toEqual([...LOOPBACK_DEV_ORIGINS]);
    }
  });

  it('adds no LAN range, tunnel domain, production domain, hostname or interface address by default', () => {
    const origins = collectAllowedDevOrigins({});
    // The loopback interface's own address (127.0.0.1) is one of the machine's interface addresses.
    const remote = [...LAN_RANGES, ...TUNNEL_DOMAINS, ...PRODUCTION_DOMAINS, ...machineOrigins()].filter(
      (origin) => !LOOPBACK_DEV_ORIGINS.includes(origin)
    );
    expect(remote.length).toBeGreaterThan(0);
    for (const origin of remote) expect(origins, origin).not.toContain(origin);
  });

  it('returns the broad list, loopback included, only with DEV_ALLOW_REMOTE_ORIGINS=true', () => {
    const origins = collectAllowedDevOrigins({ DEV_ALLOW_REMOTE_ORIGINS: 'true' });

    for (const expected of [...LOOPBACK_DEV_ORIGINS, ...LAN_RANGES, ...TUNNEL_DOMAINS, ...PRODUCTION_DOMAINS, ...machineOrigins()]) {
      expect(origins, expected).toContain(expected);
    }
    expect(new Set(origins).size, 'no duplicates').toBe(origins.length);
  });

  it('reads the flag from the process environment when none is passed', () => {
    vi.stubEnv('DEV_ALLOW_REMOTE_ORIGINS', '');
    expect(collectAllowedDevOrigins()).toEqual([...LOOPBACK_DEV_ORIGINS]);
    vi.stubEnv('DEV_ALLOW_REMOTE_ORIGINS', 'true');
    expect(collectAllowedDevOrigins()).toContain('192.168.*.*');
  });

  it('is what next.config.mjs hands to Next, in both states', async () => {
    vi.stubEnv('DEV_ALLOW_REMOTE_ORIGINS', '');
    vi.resetModules();
    const closed = (await import('../../next.config.mjs')).default as { allowedDevOrigins: string[] };
    expect(closed.allowedDevOrigins).toEqual([...LOOPBACK_DEV_ORIGINS]);

    vi.stubEnv('DEV_ALLOW_REMOTE_ORIGINS', 'true');
    vi.resetModules();
    const open = (await import('../../next.config.mjs')).default as { allowedDevOrigins: string[] };
    expect(open.allowedDevOrigins).toEqual(expect.arrayContaining([...LOOPBACK_DEV_ORIGINS, ...LAN_RANGES, ...TUNNEL_DOMAINS]));
  });

  it('documents the flag in .env.example (off by default)', () => {
    const envExample = readFileSync(path.join(REPO_ROOT, '.env.example'), 'utf8');
    expect(envExample).toMatch(/^DEV_ALLOW_REMOTE_ORIGINS=$/m);
  });
});

// ---------------------------------------------------------------------------
// JSON-LD injection sink guard
// ---------------------------------------------------------------------------

function isJsonStringifyCall(node: ts.Node): boolean {
  return (
    ts.isCallExpression(node) &&
    ts.isPropertyAccessExpression(node.expression) &&
    ts.isIdentifier(node.expression.expression) &&
    node.expression.expression.text === 'JSON' &&
    node.expression.name.text === 'stringify'
  );
}

/**
 * Locations of every `dangerouslySetInnerHTML` whose value runs `JSON.stringify` itself. A bare
 * `JSON.stringify` leaves `</script>` intact, so a string that comes from outside the repo (a live
 * Wix Blog title, for instance) can close the JSON-LD script early and inject markup. JSON-LD goes
 * through `serializeJsonLd()`, which escapes `<`.
 */
function stringifySinks(file: string, text = readFileSync(file, 'utf8')): string[] {
  if (!text.includes('dangerouslySetInnerHTML')) return [];
  const sinks: string[] = [];
  walk(parseSource(file, text), (node) => {
    if (!ts.isJsxAttribute(node) || node.name.getText() !== 'dangerouslySetInnerHTML') return;
    let found = false;
    walk(node, (child) => {
      if (isJsonStringifyCall(child)) found = true;
    });
    if (found) sinks.push(location(node));
  });
  return sinks;
}

describe('JSON-LD injection sink guard', () => {
  it('flags a bare JSON.stringify passed to dangerouslySetInnerHTML, including a hand-rolled escape', () => {
    const file = path.join(REPO_ROOT, 'components/__guard-fixture__.tsx');
    const bare = `export const A = () => <script dangerouslySetInnerHTML={{ __html: JSON.stringify(x) }} />;`;
    const handRolled = `export const B = () => <script dangerouslySetInnerHTML={{ __html: JSON.stringify(x).replace(/</g, '\\\\u003c') }} />;`;
    const safe = `export const C = () => <script dangerouslySetInnerHTML={{ __html: serializeJsonLd(x) }} />;`;
    const unrelated = `export const D = () => <script>{JSON.stringify(x)}</script>;`;

    expect(stringifySinks(file, bare)).toHaveLength(1);
    expect(stringifySinks(file, handRolled)).toHaveLength(1);
    expect(stringifySinks(file, safe)).toEqual([]);
    expect(stringifySinks(file, unrelated)).toEqual([]);
  });

  it('finds no component or route that passes JSON.stringify straight to dangerouslySetInnerHTML', () => {
    const sinks = sourceFiles('components', 'app').flatMap((file) => stringifySinks(file));
    expect(sinks, 'use serializeJsonLd() from lib/seo/structured-data for JSON-LD scripts').toEqual([]);
  });
});
