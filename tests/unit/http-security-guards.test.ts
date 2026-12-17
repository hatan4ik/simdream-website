import { readFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { NextRequest, NextResponse } from 'next/server';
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
  const canonicalHost = 'headless-ciwstxzqhgf-hatan4ik-1408.wix-site-host.com';

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('rejects cross-subdomain same-site preview Origin while allowing same-origin Wix preview Origin', () => {
    const previewOrigin = `https://9prbxd-${canonicalHost}`;

    const sameSiteReq = new Request(`https://${canonicalHost}/api/bookings`, {
      method: 'PATCH',
      headers: { host: canonicalHost, origin: previewOrigin, 'sec-fetch-site': 'same-site' },
    });
    expect(isReceivingOrigin(sameSiteReq, previewOrigin)).toBe(false);

    const noFetchSiteReq = new Request(`https://${canonicalHost}/api/bookings`, {
      method: 'PATCH',
      headers: { host: canonicalHost, origin: previewOrigin },
    });
    expect(isReceivingOrigin(noFetchSiteReq, previewOrigin)).toBe(false);

    const sameOriginReq = new Request(`https://${canonicalHost}/api/subscriptions/checkout`, {
      method: 'POST',
      headers: { host: canonicalHost, origin: previewOrigin, 'sec-fetch-site': 'same-origin' },
    });
    expect(isReceivingOrigin(sameOriginReq, previewOrigin)).toBe(true);
  });

  it.each([
    ['HTTP downgrade', `http://9prbxd-${canonicalHost}`, undefined],
    ['explicit port', `https://9prbxd-${canonicalHost}:8443`, undefined],
    ['prefix too short (<4)', `https://ab-${canonicalHost}`, undefined],
    ['dot inside prefix', `https://a.b-${canonicalHost}`, undefined],
    ['prefix too long (>16)', `https://12345678901234567-${canonicalHost}`, undefined],
    ['malformed NEXT_PUBLIC_APP_URL', 'https://evil.example', 'not-a-valid-url'],
  ])('rejects malformed Wix preview origin (%s) even with sec-fetch-site: same-origin', (_label, origin, appUrl) => {
    if (appUrl !== undefined) vi.stubEnv('NEXT_PUBLIC_APP_URL', appUrl);
    const req = new Request(`https://${canonicalHost}/api/bookings`, {
      method: 'POST',
      headers: { host: canonicalHost, origin, 'sec-fetch-site': 'same-origin' },
    });
    expect(isReceivingOrigin(req, origin)).toBe(false);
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

// ---------------------------------------------------------------------------
// Shared route wrappers: withPrivateJsonPost & handlePublicInquiry
// ---------------------------------------------------------------------------

describe('lib/http/api-route wrappers', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
  });

  it('enforces withPrivateJsonPost guard order and forces private, no-store on 403/413/415/400/429', async () => {
    const { z } = await import('zod');
    const { withPrivateJsonPost } = await import('@/lib/http/api-route');
    const { resetInMemoryRateLimitsForTests } = await import('@/lib/security/rate-limit');
    resetInMemoryRateLimitsForTests();

    const schema = z.object({ code: z.string().min(1) });
    const post = (headers: Record<string, string>, body = '{"code":"OK"}') =>
      new Request('https://simdream.co.il/api/test', { method: 'POST', headers, body });

    // 1. rejectCrossOrigin runs first -> 403 + private, no-store (never calls checkReady/handler)
    const readySpy = vi.fn(() => null);
    const handlerSpy = vi.fn(async ({ json }: { json: (b: unknown, s?: number) => NextResponse }) => json({ ok: true }));
    const res403 = await withPrivateJsonPost(
      post({ Origin: 'https://evil.example', 'Content-Type': 'text/plain' }),
      { scope: 'birthday-claim-ip', tooManyMessage: 'Slow down', schema, invalidBodyMessage: 'Bad body', checkReady: readySpy },
      handlerSpy
    );
    expect(res403.status).toBe(403);
    expect(res403.headers.get('cache-control')).toBe('private, no-store');
    expect(readySpy).not.toHaveBeenCalled();

    // 2. requireVerifiedMember runs before checkReady (missing Bearer -> 401, checkReady skipped)
    const res401 = await withPrivateJsonPost(
      post({ Origin: 'https://simdream.co.il', 'Content-Type': 'text/plain', 'x-forwarded-for': '198.51.100.11' }),
      {
        scope: 'birthday-claim-ip',
        tooManyMessage: 'Slow down',
        schema,
        invalidBodyMessage: 'Bad body',
        auth: { logContext: 'test', unavailableError: 'down', unverifiedError: 'unauth' },
        checkReady: readySpy,
      },
      handlerSpy
    );
    expect(res401.status).toBe(401);
    expect(res401.headers.get('cache-control')).toBe('private, no-store');
    expect(readySpy).not.toHaveBeenCalled();

    // 3. checkReady runs before readJsonBody (non-JSON still hits checkReady 503)
    const res503 = await withPrivateJsonPost(
      post({ Origin: 'https://simdream.co.il', 'Content-Type': 'text/plain', 'x-forwarded-for': '198.51.100.12' }),
      {
        scope: 'birthday-claim-ip',
        tooManyMessage: 'Slow down',
        schema,
        invalidBodyMessage: 'Bad body',
        checkReady: () => NextResponse.json({ error: 'Not ready' }, { status: 503, headers: { 'Cache-Control': 'private, no-store' } }),
      },
      handlerSpy
    );
    expect(res503.status).toBe(503);

    // 4. readJsonBody 415 (Content-Type) & 413 (maxBytes), then schema.safeParse 400 — all forced private, no-store
    const res415 = await withPrivateJsonPost(
      post({ Origin: 'https://simdream.co.il', 'Content-Type': 'text/plain', 'x-forwarded-for': '198.51.100.13' }),
      { scope: 'birthday-claim-ip', tooManyMessage: 'Slow down', schema, invalidBodyMessage: 'Bad body' },
      handlerSpy
    );
    expect(res415.status).toBe(415);
    expect(res415.headers.get('cache-control')).toBe('private, no-store');

    const res413 = await withPrivateJsonPost(
      post({ Origin: 'https://simdream.co.il', 'Content-Type': 'application/json', 'x-forwarded-for': '198.51.100.14' }, JSON.stringify({ code: 'x'.repeat(200) })),
      { scope: 'birthday-claim-ip', tooManyMessage: 'Slow down', maxBytes: 64, schema, invalidBodyMessage: 'Bad body' },
      handlerSpy
    );
    expect(res413.status).toBe(413);
    expect(res413.headers.get('cache-control')).toBe('private, no-store');

    const res400 = await withPrivateJsonPost(
      post({ Origin: 'https://simdream.co.il', 'Content-Type': 'application/json', 'x-forwarded-for': '198.51.100.15' }, JSON.stringify({ code: '' })),
      { scope: 'birthday-claim-ip', tooManyMessage: 'Slow down', schema, invalidBodyMessage: 'Bad body' },
      handlerSpy
    );
    expect(res400.status).toBe(400);
    expect(res400.headers.get('cache-control')).toBe('private, no-store');
    expect(await res400.json()).toEqual({ error: 'Bad body' });

    // 5. throttleRequest runs before requireVerifiedMember (exhaust contact-inquiry-ip=5, 6th hits 429 before auth)
    for (let i = 0; i < 5; i++) {
      const ok = await withPrivateJsonPost(
        post({ Origin: 'https://simdream.co.il', 'Content-Type': 'application/json', 'x-forwarded-for': '198.51.100.20' }),
        { scope: 'contact-inquiry-ip', tooManyMessage: 'Throttled', schema, invalidBodyMessage: 'Bad body' },
        handlerSpy
      );
      expect(ok.status).toBe(200);
    }
    const res429 = await withPrivateJsonPost(
      post({ Origin: 'https://simdream.co.il', 'Content-Type': 'text/plain', 'x-forwarded-for': '198.51.100.20' }),
      {
        scope: 'contact-inquiry-ip',
        tooManyMessage: 'Throttled',
        schema,
        invalidBodyMessage: 'Bad body',
        auth: { logContext: 'test', unavailableError: 'down', unverifiedError: 'unauth' },
        checkReady: readySpy,
      },
      handlerSpy
    );
    expect(res429.status).toBe(429);
    expect(res429.headers.get('cache-control')).toBe('private, no-store');
    expect(readySpy).not.toHaveBeenCalled();
  });

  it('handlePublicInquiry short-circuits honeypot before throttle and maps both { success: false } and thrown errors to 503', async () => {
    const { z } = await import('zod');
    const { handlePublicInquiry } = await import('@/lib/http/api-route');
    const { resetInMemoryRateLimitsForTests } = await import('@/lib/security/rate-limit');
    resetInMemoryRateLimitsForTests();

    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const errSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    const deliver = vi.fn(async () => ({ success: true }));
    const config = {
      maxBytes: 4096,
      schema: z.object({ email: z.string().email() }),
      scope: 'contact-inquiry-ip' as const,
      tooManyMessage: 'Too many',
      unavailableMessage: 'Down',
      rateLimitErrorLog: 'rl-err',
      deliveryErrorMessage: 'Could not deliver',
      deliveryErrorLog: 'deliver-err',
      honeypotWarnLog: 'honeypot-hit',
      acceptResponse: () => NextResponse.json({ ok: true }, { status: 200, headers: { 'Cache-Control': 'no-store' } }),
      deliver,
    };

    const req = (body: Record<string, unknown>, ip = '198.51.100.30') =>
      new Request('https://simdream.co.il/api/contact', {
        method: 'POST',
        headers: { Origin: 'https://simdream.co.il', 'Content-Type': 'application/json', 'x-forwarded-for': ip },
        body: JSON.stringify(body),
      });

    const { HONEYPOT_FIELD } = await import('@/lib/security/honeypot');

    // Honeypot short-circuits before validation & throttle (6 spam hits never burn the 5/hr budget)
    for (let i = 0; i < 6; i++) {
      const res = await handlePublicInquiry(req({ email: 'not-even-valid', [HONEYPOT_FIELD]: 'spam-bot' }), config);
      expect(res.status).toBe(200);
    }
    expect(deliver).not.toHaveBeenCalled();
    expect(warnSpy).toHaveBeenCalledWith('honeypot-hit');

    // A genuine inquiry from the same IP still passes throttle and reaches deliver()
    const okRes = await handlePublicInquiry(req({ email: 'pilot@example.com' }), config);
    expect(okRes.status).toBe(200);
    expect(deliver).toHaveBeenCalledTimes(1);

    // Non-throwing { success: false } -> 503 with fixed message & no-store
    deliver.mockResolvedValueOnce({ success: false });
    const falseRes = await handlePublicInquiry(req({ email: 'pilot@example.com' }, '198.51.100.31'), config);
    expect(falseRes.status).toBe(503);
    expect(falseRes.headers.get('cache-control')).toBe('no-store');
    expect(await falseRes.json()).toEqual({ error: 'Could not deliver' });

    // Thrown error -> 503 with fixed message (never leaks thrown message)
    deliver.mockRejectedValueOnce(new Error('SECRET_PII_ECHO pilot@example.com'));
    const throwRes = await handlePublicInquiry(req({ email: 'pilot@example.com' }, '198.51.100.32'), config);
    expect(throwRes.status).toBe(503);
    expect(throwRes.headers.get('cache-control')).toBe('no-store');
    expect(await throwRes.json()).toEqual({ error: 'Could not deliver' });
    expect(errSpy).toHaveBeenCalledTimes(2);
  });
});

// ---------------------------------------------------------------------------
// SendGrid inquiry mailers (HTML escaping, recipient fallback & fail-closed)
// ---------------------------------------------------------------------------

describe('lib/sendgrid inquiry mailers', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
  });

  it('escapes HTML across contact, workshop, and ground-school emails, applies recipient fallback, and fails closed on errors', async () => {
    const { sendContactInquiryEmail, sendGroundSchoolInquiryEmail, sendWorkshopInquiryEmail } = await import('@/lib/sendgrid');
    const { FACILITY_INFO } = await import('@/lib/config/facility-info');
    const errSpy = vi.spyOn(console, 'error').mockImplementation(() => {});

    // Unconfigured SendGrid fails closed without calling fetch
    vi.stubEnv('SENDGRID_API_KEY', '');
    const fetchSpy = vi.fn();
    vi.stubGlobal('fetch', fetchSpy);
    expect(await sendContactInquiryEmail({ name: 'A', email: 'a@b.test', phone: '', subject: 'Hi', message: 'Body' })).toEqual({
      success: false,
      message: 'Contact delivery is unavailable.',
    });
    expect(
      await sendWorkshopInquiryEmail({ companyName: 'Co', contactName: 'A', email: 'a@b.test', phone: '+972501234567', teamSize: 6, primaryGoal: 'leadership' })
    ).toEqual({ success: false, message: 'Workshop inquiry email delivery is unavailable.' });
    expect(
      await sendGroundSchoolInquiryEmail({ fullName: 'A', email: 'a@b.test', phone: '+972501234567', pathway: 'faa', modality: 'hybrid' })
    ).toEqual({ success: false, message: 'Ground School inquiry email delivery is unavailable.' });
    expect(fetchSpy).not.toHaveBeenCalled();

    // Configured SendGrid: verify HTML escaping, recipient env override vs FACILITY_INFO fallback, and newlines -> <br>
    vi.stubEnv('SENDGRID_API_KEY', 'SG.simdream-fake-key-value');
    vi.stubEnv('SENDGRID_FROM_EMAIL', 'ops@simdream.co.il');
    vi.stubEnv('CONTACT_INQUIRY_RECIPIENT', '  dispatch-override@simdream.co.il  ');
    const sentPayloads: Array<{ personalizations: Array<{ to: Array<{ email: string }> }>; content: Array<{ type: string; value: string }> }> = [];
    vi.stubGlobal(
      'fetch',
      vi.fn(async (_url: RequestInfo | URL, init?: RequestInit) => {
        sentPayloads.push(JSON.parse(String(init?.body)));
        return new Response('', { status: 202 });
      })
    );

    const xss = '<script>alert("x")&\'y\'</script>\nLine 2';
    expect(
      await sendContactInquiryEmail({ name: xss, email: 'a@b.test', phone: '', subject: 'Sub <tag>', message: xss })
    ).toEqual({ success: true, message: 'Contact inquiry delivered.' });
    expect(sentPayloads[0]?.personalizations[0]?.to[0]?.email).toBe('dispatch-override@simdream.co.il');
    const contactHtml = sentPayloads[0]?.content.find((c) => c.type === 'text/html')?.value ?? '';
    expect(contactHtml).toContain('&lt;script&gt;alert(&quot;x&quot;)&amp;&#039;y&#039;&lt;/script&gt;');
    expect(contactHtml).toContain('<br>Line 2');
    expect(contactHtml).not.toContain('<script>');
    expect(contactHtml).toContain('Not supplied');

    // Empty CONTACT_INQUIRY_RECIPIENT falls back to FACILITY_INFO.contact.email
    vi.stubEnv('CONTACT_INQUIRY_RECIPIENT', '   ');
    expect(
      await sendWorkshopInquiryEmail({
        companyName: 'Acme & <Co>',
        contactName: 'Dana "Ops"',
        email: 'dana@acme.test',
        phone: '+972501234567',
        teamSize: 12,
        primaryGoal: 'leadership',
      })
    ).toEqual({ success: true, message: 'Workshop inquiry delivered.' });
    expect(sentPayloads[1]?.personalizations[0]?.to[0]?.email).toBe(FACILITY_INFO.contact.email);
    const workshopHtml = sentPayloads[1]?.content.find((c) => c.type === 'text/html')?.value ?? '';
    expect(workshopHtml).toContain('Acme &amp; &lt;Co&gt;');
    expect(workshopHtml).toContain('Dana &quot;Ops&quot;');
    expect(workshopHtml).toContain('Flexible');

    expect(
      await sendGroundSchoolInquiryEmail({
        fullName: 'Pilot <737>',
        email: 'pilot@acme.test',
        phone: '+972501234567',
        pathway: 'easa',
        modality: 'online',
        focusTopics: 'METAR & <TAF>\nOral prep',
      })
    ).toEqual({ success: true, message: 'Ground School inquiry delivered.' });
    const gsHtml = sentPayloads[2]?.content.find((c) => c.type === 'text/html')?.value ?? '';
    expect(gsHtml).toContain('Pilot &lt;737&gt;');
    expect(gsHtml).toContain('METAR &amp; &lt;TAF&gt;<br>Oral prep');

    // Upstream SendGrid error fails closed with { success: false } across all 3 mailers
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response('sendgrid down', { status: 502 })));
    expect(await sendContactInquiryEmail({ name: 'A', email: 'a@b.test', phone: '+972501234567', subject: 'Hi', message: 'Body' })).toEqual({
      success: false,
      message: 'Contact delivery failed.',
    });
    expect(
      await sendWorkshopInquiryEmail({ companyName: 'Co', contactName: 'A', email: 'a@b.test', phone: '+972501234567', teamSize: 6, targetDate: '2026-12-20', primaryGoal: 'leadership', message: 'Notes' })
    ).toEqual({ success: false, message: 'Workshop inquiry email delivery failed.' });
    expect(
      await sendGroundSchoolInquiryEmail({ fullName: 'A', email: 'a@b.test', phone: '+972501234567', pathway: 'faa', modality: 'in_person' })
    ).toEqual({ success: false, message: 'Ground School inquiry email delivery failed.' });
    expect(errSpy).toHaveBeenCalled();
  });
});
