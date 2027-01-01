import { readFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { NextRequest, NextResponse } from 'next/server';
import ts from 'typescript';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { z } from 'zod';
import * as apiCatchAll from '@/app/api/[...slug]/route';
import { POST as checkoutPost } from '@/app/api/checkout/route';
import { POST as contactPost } from '@/app/api/contact/route';
import { POST as groundSchoolPost } from '@/app/api/ground-school/inquiries/route';
import { GET as getPackages } from '@/app/api/packages/route';
import * as apiRoot from '@/app/api/route';
import { HoneypotField } from '@/components/ui/HoneypotField';
import {
  getBearerToken,
  isAuthorizedLoyaltyCronRequest,
  requireAuthenticatedUser,
  requireVerifiedMember,
} from '@/lib/auth/request-auth';
import { collectAllowedDevOrigins, LOOPBACK_DEV_ORIGINS } from '@/lib/config/allowed-dev-origins.mjs';
import { FACILITY_INFO } from '@/lib/config/facility-info';
import { handlePublicInquiry, withPrivateJsonPost } from '@/lib/http/api-route';
import { readJsonBody, type ReadJsonBodyResult } from '@/lib/http/read-json-body';
import { translations, type Language } from '@/lib/i18n/translations';
import { HONEYPOT_FIELD, isHoneypotFilled } from '@/lib/security/honeypot';
import { resetInMemoryRateLimitsForTests } from '@/lib/security/rate-limit';
import { isReceivingOrigin } from '@/lib/security/same-origin';
import {
  sendContactInquiryEmail,
  sendGroundSchoolInquiryEmail,
  sendWorkshopInquiryEmail,
} from '@/lib/sendgrid';
import * as memberAuth from '@/lib/wix/member-auth';
import { config as proxyConfig, proxy } from '@/proxy';
import { apiRequest, basicAuth, bearer } from '../support/http';
import { REPO_ROOT, location, parseSource, sourceFiles, walk } from './_support/source';
import { stubFetchRoutes } from './_support/fetch-stub';

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

// ---------------------------------------------------------------------------
// Same-origin, CSRF & Edge proxy guards
// ---------------------------------------------------------------------------

describe('same-origin, CSRF & edge proxy guards', () => {
  const canonicalHost = 'headless-ciwstxzqhgf-hatan4ik-1408.wix-site-host.com';
  const REQUEST_LANGUAGE_HEADER = 'x-simdream-locale';

  it.each([
    ['same-site preview Origin', `https://9prbxd-${canonicalHost}`, 'same-site', undefined, false],
    ['missing sec-fetch-site preview Origin', `https://9prbxd-${canonicalHost}`, undefined, undefined, false],
    ['same-origin Wix preview Origin', `https://9prbxd-${canonicalHost}`, 'same-origin', undefined, true],
    ['HTTP downgrade', `http://9prbxd-${canonicalHost}`, 'same-origin', undefined, false],
    ['explicit port', `https://9prbxd-${canonicalHost}:8443`, 'same-origin', undefined, false],
    ['prefix too short (<4)', `https://ab-${canonicalHost}`, 'same-origin', undefined, false],
    ['dot inside prefix', `https://a.b-${canonicalHost}`, 'same-origin', undefined, false],
    ['prefix too long (>16)', `https://12345678901234567-${canonicalHost}`, 'same-origin', undefined, false],
    ['malformed NEXT_PUBLIC_APP_URL', 'https://evil.example', 'same-origin', 'not-a-valid-url', false],
  ])('isReceivingOrigin (%s) -> %s', (_label, origin, fetchSite, appUrl, expected) => {
    if (appUrl !== undefined) vi.stubEnv('NEXT_PUBLIC_APP_URL', appUrl);
    const headers: Record<string, string> = { host: canonicalHost, origin };
    if (fetchSite) headers['sec-fetch-site'] = fetchSite;
    expect(isReceivingOrigin(new Request(`https://${canonicalHost}/api/bookings`, { method: 'POST', headers }), origin)).toBe(expected);
  });

  it.each([
    ['no referer', undefined],
    ['same-site www', 'https://www.simdream.co.il/gifts'],
    ['simdream.aero', 'https://simdream.aero/'],
    ['google.com', 'https://www.google.com/'],
    ['google.co.il', 'https://www.google.co.il/'],
    ['facebook', 'https://l.facebook.com/'],
    ['whatsapp', 'https://whatsapp.com/'],
    ['wix preview host', 'https://9prbxd-headless-ciwstxzqhgf-hatan4ik-1408.wix-site-host.com/gifts'],
  ] as const)('allows protected media Referer (%s) with X-Robots-Tag: noai, noimageai', async (_label, referer) => {
    const allowedMedia = await proxy(
      new NextRequest('https://www.simdream.co.il/gift-cards/skyline.jpg', {
        headers: { host: 'www.simdream.co.il', ...(referer ? { referer } : {}) },
      })
    );
    expect(allowedMedia.status).toBe(200);
    expect(allowedMedia.headers.get('x-robots-tag')).toBe('noai, noimageai');
  });

  it.each([
    ['foreign referer', 'https://copycat-competitor.example/clone'],
    ['malformed referer', 'not-a-valid-url'],
    ['google.evil.com', 'https://google.evil.com/search'],
    ['google.com.copycat.io', 'https://google.com.copycat.io/page'],
    ['evil-simdream.co.il', 'https://evil-simdream.co.il/page'],
    ['simdream.co.il.evil.com', 'https://simdream.co.il.evil.com/page'],
    ['copycat.wix-site-host.com', 'https://copycat.wix-site-host.com/page'],
  ] as const)('blocks hotlinking for %s with 403 no-store', async (_label, referer) => {
    const blocked = await proxy(
      new NextRequest('https://www.simdream.co.il/media/cockpit/alpine-approach.webp', {
        headers: { host: 'www.simdream.co.il', referer },
      })
    );
    expect(blocked.status).toBe(403);
    expect(blocked.headers.get('cache-control')).toBe('no-store');
  });

  it.each([
    'http://localhost:3000/gifts',
    'http://127.0.0.1:3000/gifts',
    'http://[::1]:3000/gifts',
  ])('allows loopback Referer %s in dev and rejects in prod', async (loopbackReferer) => {
    vi.stubEnv('NODE_ENV', 'development');
    expect(
      (await proxy(new NextRequest('https://www.simdream.co.il/media/cockpit/alpine-approach.webp', { headers: { host: 'www.simdream.co.il', referer: loopbackReferer } }))).status
    ).toBe(200);
    vi.stubEnv('NODE_ENV', 'production');
    expect(
      (await proxy(new NextRequest('https://www.simdream.co.il/media/cockpit/alpine-approach.webp', { headers: { host: 'www.simdream.co.il', referer: loopbackReferer } }))).status
    ).toBe(403);
  });

  it('enforces POST /api/checkout CSRF (403) & Content-Type (415), proxy locale/CSP/noindex, /api 404s, and /api/packages Cache-Control', async () => {
    expect((await checkoutPost(new Request('https://simdream.co.il/api/checkout', { method: 'POST', headers: { Origin: 'https://evil.example', 'Content-Type': 'application/json' }, body: '{}' }))).status).toBe(403);
    expect((await checkoutPost(new Request('https://simdream.co.il/api/checkout', { method: 'POST', headers: { 'Content-Type': 'text/plain' }, body: '{}' }))).status).toBe(415);

    const forgedRes = await proxy(new NextRequest('https://simdream.co.il/experiences', { headers: { [REQUEST_LANGUAGE_HEADER]: 'en', 'x-simdream-locale-mark': 'forged-token' } }));
    expect(forgedRes.headers.get(`x-middleware-request-${REQUEST_LANGUAGE_HEADER}`)).toBeNull();

    const pass1 = await proxy(new NextRequest('https://simdream.co.il/en'));
    const pass1Locale = pass1.headers.get(`x-middleware-request-${REQUEST_LANGUAGE_HEADER}`);
    const pass1Mark = pass1.headers.get('x-middleware-request-x-simdream-locale-mark');
    expect(pass1Locale).toBe('en');
    expect(pass1Mark).toBeTruthy();
    const pass2 = await proxy(new NextRequest('https://simdream.co.il/', { headers: { [REQUEST_LANGUAGE_HEADER]: pass1Locale!, 'x-simdream-locale-mark': pass1Mark! } }));
    expect(pass2.headers.get(`x-middleware-request-${REQUEST_LANGUAGE_HEADER}`)).toBe('en');

    const giftsRewrite = await proxy(new NextRequest('https://simdream.co.il/en/gifts?package=captain-60'));
    expect(giftsRewrite.headers.get('x-middleware-rewrite')).toBe('https://simdream.co.il/gifts?package=captain-60');

    const previewRes = await proxy(new NextRequest('https://headless-preview.wix-site-host.com/en/book', { headers: { host: 'headless-preview.wix-site-host.com' } }));
    expect(previewRes.headers.get('x-robots-tag')).toBe('noindex, nofollow, noarchive');
    expect(previewRes.headers.get('x-simdream-release')).toMatch(/^v\d+\.\d+\.\d+/);
    const prodBookRes = await proxy(new NextRequest('https://simdream.co.il/book', { headers: { host: 'simdream.co.il' } }));
    expect(prodBookRes.headers.get('x-robots-tag')).toBeNull();
    expect(prodBookRes.headers.get('x-simdream-release')).toMatch(/^v\d+\.\d+\.\d+/);

    // /post/<lang>/* sets x-simdream-locale + internal mark without rewriting the canonical URL (#4)
    for (const [postUrl, expectedLang] of [
      ['https://simdream.co.il/post/en/aircraft-systems-guide', 'en'],
      ['https://simdream.co.il/post/ar/aircraft-systems-guide', 'ar'],
      ['https://simdream.co.il/post/EN/aircraft-systems-guide', 'en'],
    ] as const) {
      const postRes = await proxy(new NextRequest(postUrl, { headers: { host: 'simdream.co.il' } }));
      expect(postRes.headers.get(`x-middleware-request-${REQUEST_LANGUAGE_HEADER}`), postUrl).toBe(expectedLang);
      expect(postRes.headers.get('x-middleware-request-x-simdream-locale-mark'), postUrl).toBeTruthy();
      expect(postRes.headers.get('x-middleware-rewrite'), postUrl).toBeNull();
    }
    const hePostRes = await proxy(new NextRequest('https://simdream.co.il/post/aircraft-systems-guide', { headers: { host: 'simdream.co.il' } }));
    expect(hePostRes.headers.get(`x-middleware-request-${REQUEST_LANGUAGE_HEADER}`)).toBeNull();
    expect(hePostRes.headers.get('x-middleware-rewrite')).toBeNull();

    // Lazy locale-mark initialization (zero module-scope crypto.randomUUID() for Cloudflare workerd) (#9)
    const proxySource = readFileSync(path.join(REPO_ROOT, 'proxy.ts'), 'utf8');
    expect(proxySource).not.toMatch(/^const\s+PROXY_INSTANCE_LOCALE_MARK\s*=\s*crypto\.randomUUID\(\)/m);

    for (const redeemUrl of ['https://simdream.co.il/r/SDGC-60-TEST1234', 'https://simdream.co.il/en/r/SDGC-60-TEST1234']) {
      const redeemRes = await proxy(new NextRequest(redeemUrl, { headers: { host: 'simdream.co.il' } }));
      expect(redeemRes.headers.get('cache-control')).toBe('private, no-store');
      expect(redeemRes.headers.get('referrer-policy')).toBe('no-referrer');
      expect(redeemRes.headers.get('x-robots-tag')).toBe('noindex, nofollow, noarchive');
    }

    const bookCodeRes = await proxy(new NextRequest('https://simdream.co.il/book?code=SDGC-60-TEST1234', { headers: { host: 'simdream.co.il' } }));
    expect(bookCodeRes.headers.get('cache-control')).toBe('private, no-store');
    expect(bookCodeRes.headers.get('referrer-policy')).toBe('no-referrer');
    expect(bookCodeRes.headers.get('x-robots-tag')).toBeNull();

    const apiRes = await proxy(new NextRequest('https://simdream.co.il/en/api/my-bookings'));
    expect(apiRes.status).toBe(404);
    expect(apiRes.headers.get('cache-control')).toBe('no-store');
    expect(apiRes.headers.get('x-middleware-rewrite')).toBeNull();
    expect(await apiRes.json()).toEqual({ error: 'Not found.' });
    expect(proxyConfig.matcher[0].source).not.toContain('(?:en|ru|fr|ar|es|de)/api');

    const pageRes = await proxy(new NextRequest('https://simdream.co.il/book', { headers: { 'x-simdream-locale': 'ru', 'x-simdream-locale-mark': 'fake-mark' } }));
    expect(pageRes.headers.get('content-security-policy')).toContain("script-src 'self'");
    expect(pageRes.headers.get('content-security-policy')).not.toContain("'unsafe-eval'");

    expect(apiRoot.dynamic).toBe('force-dynamic');
    for (const handler of [apiRoot, apiCatchAll]) {
      for (const method of ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'HEAD', 'OPTIONS'] as const) {
        const res = handler[method]();
        expect(res.status).toBe(404);
        expect(res.headers.get('cache-control')).toBe('no-store');
        expect(await res.json()).toEqual({ error: 'Not found.' });
      }
    }

    const listRes = await getPackages(new Request('https://simdream.co.il/api/packages'));
    expect(listRes.status).toBe(200);
    expect(listRes.headers.get('cache-control')).toBe('public, s-maxage=300, stale-while-revalidate=3600');
    const missingRes = await getPackages(new Request('https://simdream.co.il/api/packages?slug=does-not-exist'));
    expect(missingRes.status).toBe(404);
    expect(missingRes.headers.get('cache-control')).toBe('no-store');

    // /brand/* emits X-Robots-Tag: noai, noimageai without blocking foreign Referers.
    const brandRes = await proxy(
      new NextRequest('https://www.simdream.co.il/brand/simdream-logo.svg', {
        headers: { host: 'www.simdream.co.il', referer: 'https://partner-press.example/article' },
      })
    );
    expect(brandRes.status).toBe(200);
    expect(brandRes.headers.get('x-robots-tag')).toBe('noai, noimageai');

    // noIndexPreview host takes precedence over X-Robots-Tag: noai, noimageai on protected media paths.
    const previewMedia = await proxy(
      new NextRequest('https://9prbxd-headless-ciwstxzqhgf-hatan4ik-1408.wix-site-host.com/brand/simdream-logo.svg', {
        headers: { host: '9prbxd-headless-ciwstxzqhgf-hatan4ik-1408.wix-site-host.com' },
      })
    );
    expect(previewMedia.status).toBe(200);
    expect(previewMedia.headers.get('x-robots-tag')).toBe('noindex, nofollow, noarchive');

    // GET /api/packages enforces per-IP rate limiting (packages-read-ip: 120/1m) against bulk scraping.
    resetInMemoryRateLimitsForTests();
    for (let i = 0; i < 120; i++) {
      expect((await getPackages(new Request('https://simdream.co.il/api/packages', { headers: { 'x-forwarded-for': '203.0.113.77' } }))).status).toBe(200);
    }
    const throttledPackages = await getPackages(new Request('https://simdream.co.il/api/packages', { headers: { 'x-forwarded-for': '203.0.113.77' } }));
    expect(throttledPackages.status).toBe(429);
    expect(throttledPackages.headers.get('cache-control')).toBe('no-store');
  });
});

// ---------------------------------------------------------------------------
// Dev server allowedDevOrigins & JSON-LD injection sink guard
// ---------------------------------------------------------------------------

const LAN_RANGES = ['192.168.*.*', '10.*.*.*', '172.*.*.*', '100.*.*.*'];
const TUNNEL_DOMAINS = ['**.ngrok-free.app', '**.ngrok.io', '**.trycloudflare.com', '**.loca.lt', '**.ts.net'];
const PRODUCTION_DOMAINS = ['simdream.co.il', '**.simdream.co.il'];

function machineOrigins(): string[] {
  const addresses = Object.values(os.networkInterfaces()).flatMap((entries) =>
    (entries ?? []).filter((entry) => entry.family === 'IPv4').map((entry) => entry.address)
  );
  return [os.hostname(), os.hostname().toLowerCase(), ...addresses].filter(Boolean);
}

function isJsonStringifyCall(node: ts.Node): boolean {
  return (
    ts.isCallExpression(node) &&
    ts.isPropertyAccessExpression(node.expression) &&
    ts.isIdentifier(node.expression.expression) &&
    node.expression.expression.text === 'JSON' &&
    node.expression.name.text === 'stringify'
  );
}

function stringifySinks(file: string, text = readFileSync(file, 'utf8')): string[] {
  if (!text.includes('dangerouslySetInnerHTML')) return [];
  const sinks: string[] = [];
  walk(parseSource(file, text), (node) => {
    if (!ts.isJsxAttribute(node) || node.name.getText() !== 'dangerouslySetInnerHTML') return;
    let found = false;
    walk(node, (child) => { if (isJsonStringifyCall(child)) found = true; });
    if (found) sinks.push(location(node));
  });
  return sinks;
}

describe('allowedDevOrigins & JSON-LD sink guards', () => {
  it('allows only loopback by default, requires exact "true" opt-in, reads process.env, and matches .env.example', () => {
    expect(LOOPBACK_DEV_ORIGINS).toEqual(['127.0.0.1', 'localhost', '[::1]']);
    expect(collectAllowedDevOrigins({})).toEqual([...LOOPBACK_DEV_ORIGINS]);
    for (const value of ['', 'false', '0', '1', 'yes', 'TRUE', ' true', 'true ']) {
      expect(collectAllowedDevOrigins({ DEV_ALLOW_REMOTE_ORIGINS: value }), JSON.stringify(value)).toEqual([...LOOPBACK_DEV_ORIGINS]);
    }
    const defaultOrigins = collectAllowedDevOrigins({});
    const remote = [...LAN_RANGES, ...TUNNEL_DOMAINS, ...PRODUCTION_DOMAINS, ...machineOrigins()].filter((o) => !LOOPBACK_DEV_ORIGINS.includes(o));
    expect(remote.length).toBeGreaterThan(0);
    for (const origin of remote) expect(defaultOrigins, origin).not.toContain(origin);

    const broad = collectAllowedDevOrigins({ DEV_ALLOW_REMOTE_ORIGINS: 'true' });
    for (const expected of [...LOOPBACK_DEV_ORIGINS, ...LAN_RANGES, ...TUNNEL_DOMAINS, ...PRODUCTION_DOMAINS, ...machineOrigins()]) {
      expect(broad, expected).toContain(expected);
    }
    expect(new Set(broad).size).toBe(broad.length);

    vi.stubEnv('DEV_ALLOW_REMOTE_ORIGINS', '');
    expect(collectAllowedDevOrigins()).toEqual([...LOOPBACK_DEV_ORIGINS]);
    vi.stubEnv('DEV_ALLOW_REMOTE_ORIGINS', 'true');
    expect(collectAllowedDevOrigins()).toContain('192.168.*.*');
    expect(readFileSync(path.join(REPO_ROOT, '.env.example'), 'utf8')).toMatch(/^DEV_ALLOW_REMOTE_ORIGINS=$/m);
  });

  it('wires allowedDevOrigins into next.config.mjs in both closed and open states', async () => {
    vi.stubEnv('DEV_ALLOW_REMOTE_ORIGINS', '');
    expect(((await import('../../next.config.mjs')).default as { allowedDevOrigins: string[] }).allowedDevOrigins).toEqual([...LOOPBACK_DEV_ORIGINS]);

    vi.stubEnv('DEV_ALLOW_REMOTE_ORIGINS', 'true');
    vi.resetModules();
    expect(((await import('../../next.config.mjs')).default as { allowedDevOrigins: string[] }).allowedDevOrigins).toEqual(
      expect.arrayContaining([...LOOPBACK_DEV_ORIGINS, ...LAN_RANGES, ...TUNNEL_DOMAINS])
    );
  });

  it('flags bare/hand-rolled JSON.stringify in dangerouslySetInnerHTML and finds zero sinks in app/ or components/', () => {
    const file = path.join(REPO_ROOT, 'components/__guard-fixture__.tsx');
    expect(stringifySinks(file, `export const A = () => <script dangerouslySetInnerHTML={{ __html: JSON.stringify(x) }} />;`)).toHaveLength(1);
    expect(stringifySinks(file, `export const B = () => <script dangerouslySetInnerHTML={{ __html: JSON.stringify(x).replace(/</g, '\\\\u003c') }} />;`)).toHaveLength(1);
    expect(stringifySinks(file, `export const C = () => <script dangerouslySetInnerHTML={{ __html: serializeJsonLd(x) }} />;`)).toEqual([]);
    expect(stringifySinks(file, `export const D = () => <script>{JSON.stringify(x)}</script>;`)).toEqual([]);
    expect(sourceFiles('components', 'app').flatMap((f) => stringifySinks(f)), 'use serializeJsonLd()').toEqual([]);
  });
});

// ---------------------------------------------------------------------------
// Shared route wrappers (withPrivateJsonPost, handlePublicInquiry) & SendGrid mailers
// ---------------------------------------------------------------------------

describe('lib/http/api-route wrappers & lib/sendgrid inquiry mailers', () => {
  it.each([
    ['cross-origin (403)', { Origin: 'https://evil.example', 'Content-Type': 'text/plain' }, '{"code":"OK"}', { hasReady: true, readyReturns: null }, 403, true],
    ['not ready (503)', { Origin: 'https://simdream.co.il', 'Content-Type': 'text/plain', 'x-forwarded-for': '198.51.100.12' }, '{"code":"OK"}', { hasReady: true, readyReturns: 503 }, 503, false],
    ['wrong content-type (415)', { Origin: 'https://simdream.co.il', 'Content-Type': 'text/plain', 'x-forwarded-for': '198.51.100.13' }, '{"code":"OK"}', {}, 415, false],
    ['oversized body (413)', { Origin: 'https://simdream.co.il', 'Content-Type': 'application/json', 'x-forwarded-for': '198.51.100.14' }, JSON.stringify({ code: 'x'.repeat(200) }), { maxBytes: 64 }, 413, false],
    ['invalid schema (400)', { Origin: 'https://simdream.co.il', 'Content-Type': 'application/json', 'x-forwarded-for': '198.51.100.15' }, JSON.stringify({ code: '' }), {}, 400, false],
  ] as const)('withPrivateJsonPost enforces %s with private, no-store', async (_label, headers, body, cfg, expectedStatus, expectReadySkipped) => {
    resetInMemoryRateLimitsForTests();
    const schema = z.object({ code: z.string().min(1) });
    const readySpy = vi.fn(() =>
      'readyReturns' in cfg && cfg.readyReturns === 503
        ? NextResponse.json({ error: 'Not ready' }, { status: 503, headers: { 'Cache-Control': 'private, no-store' } })
        : null
    );
    const handlerSpy = vi.fn(async ({ json }: { json: (b: unknown, s?: number) => NextResponse }) => json({ ok: true }));
    const res = await withPrivateJsonPost(
      new Request('https://simdream.co.il/api/test', { method: 'POST', headers, body }),
      {
        scope: 'birthday-claim-ip',
        tooManyMessage: 'Slow down',
        schema,
        invalidBodyMessage: 'Bad body',
        ...('hasReady' in cfg && cfg.hasReady ? { checkReady: readySpy } : {}),
        ...('maxBytes' in cfg ? { maxBytes: cfg.maxBytes } : {}),
      },
      handlerSpy
    );
    expect(res.status).toBe(expectedStatus);
    expect(res.headers.get('cache-control')).toBe('private, no-store');
    if (expectedStatus === 400) expect(await res.json()).toEqual({ error: 'Bad body' });
    if (expectReadySkipped) expect(readySpy).not.toHaveBeenCalled();
  });

  it('enforces withPrivateJsonPost auth (401) and rate-limit (429) before checkReady', async () => {
    resetInMemoryRateLimitsForTests();
    const schema = z.object({ code: z.string().min(1) });
    const post = (headers: Record<string, string>, body = '{"code":"OK"}') =>
      new Request('https://simdream.co.il/api/test', { method: 'POST', headers, body });
    const readySpy = vi.fn(() => null);
    const handlerSpy = vi.fn(async ({ json }: { json: (b: unknown, s?: number) => NextResponse }) => json({ ok: true }));
    const auth = { logContext: 'test', unavailableError: 'down', unverifiedError: 'unauth' };
    const baseOpts = { scope: 'birthday-claim-ip' as const, tooManyMessage: 'Slow down', schema, invalidBodyMessage: 'Bad body' };
    const res401 = await withPrivateJsonPost(
      post({ Origin: 'https://simdream.co.il', 'Content-Type': 'text/plain', 'x-forwarded-for': '198.51.100.11' }),
      { ...baseOpts, auth, checkReady: readySpy },
      handlerSpy
    );
    expect(res401.status).toBe(401);
    expect(res401.headers.get('cache-control')).toBe('private, no-store');
    expect(readySpy).not.toHaveBeenCalled();

    for (let i = 0; i < 5; i++) {
      expect((await withPrivateJsonPost(post({ Origin: 'https://simdream.co.il', 'Content-Type': 'application/json', 'x-forwarded-for': '198.51.100.20' }), { scope: 'contact-inquiry-ip', tooManyMessage: 'Throttled', schema, invalidBodyMessage: 'Bad body' }, handlerSpy)).status).toBe(200);
    }
    const res429 = await withPrivateJsonPost(
      post({ Origin: 'https://simdream.co.il', 'Content-Type': 'text/plain', 'x-forwarded-for': '198.51.100.20' }),
      { scope: 'contact-inquiry-ip', tooManyMessage: 'Throttled', schema, invalidBodyMessage: 'Bad body', auth, checkReady: readySpy },
      handlerSpy
    );
    expect(res429.status).toBe(429);
    expect(res429.headers.get('cache-control')).toBe('private, no-store');
    expect(readySpy).not.toHaveBeenCalled();
  });

  it('handlePublicInquiry short-circuits honeypot before throttle and maps { success: false } / throws to 503', async () => {
    resetInMemoryRateLimitsForTests();
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const errSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    const deliver = vi.fn(async () => ({ success: true }));
    const config = {
      maxBytes: 4096, schema: z.object({ email: z.string().email() }), scope: 'contact-inquiry-ip' as const,
      tooManyMessage: 'Too many', unavailableMessage: 'Down', rateLimitErrorLog: 'rl-err',
      deliveryErrorMessage: 'Could not deliver', deliveryErrorLog: 'deliver-err', honeypotWarnLog: 'honeypot-hit',
      acceptResponse: () => NextResponse.json({ ok: true }, { status: 200, headers: { 'Cache-Control': 'no-store' } }),
      deliver,
    };
    const req = (body: Record<string, unknown>, ip = '198.51.100.30') =>
      new Request('https://simdream.co.il/api/contact', { method: 'POST', headers: { Origin: 'https://simdream.co.il', 'Content-Type': 'application/json', 'x-forwarded-for': ip }, body: JSON.stringify(body) });

    for (let i = 0; i < 6; i++) expect((await handlePublicInquiry(req({ email: 'not-even-valid', [HONEYPOT_FIELD]: 'spam-bot' }), config)).status).toBe(200);
    expect(deliver).not.toHaveBeenCalled();
    expect(warnSpy).toHaveBeenCalledWith('honeypot-hit');

    expect((await handlePublicInquiry(req({ email: 'pilot@example.com' }), config)).status).toBe(200);
    expect(deliver).toHaveBeenCalledTimes(1);

    deliver.mockResolvedValueOnce({ success: false }).mockRejectedValueOnce(new Error('SECRET_PII_ECHO pilot@example.com'));
    for (const ip of ['198.51.100.31', '198.51.100.32']) {
      const res = await handlePublicInquiry(req({ email: 'pilot@example.com' }, ip), config);
      expect(res.status).toBe(503);
      expect(res.headers.get('cache-control')).toBe('no-store');
      expect(await res.json()).toEqual({ error: 'Could not deliver' });
    }
    expect(errSpy).toHaveBeenCalledTimes(2);
  });

  it('escapes HTML across contact/workshop/ground-school mailers, applies recipient fallback, and fails closed on errors', async () => {
    const errSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    vi.stubEnv('SENDGRID_API_KEY', '');
    const fetchStub = stubFetchRoutes([]);
    expect(await sendContactInquiryEmail({ name: 'A', email: 'a@b.test', phone: '', subject: 'Hi', message: 'Body' })).toEqual({ success: false, message: 'Contact delivery is unavailable.' });
    expect(await sendWorkshopInquiryEmail({ companyName: 'Co', contactName: 'A', email: 'a@b.test', phone: '+972501234567', teamSize: 6, primaryGoal: 'leadership' })).toEqual({ success: false, message: 'Workshop inquiry email delivery is unavailable.' });
    expect(await sendGroundSchoolInquiryEmail({ fullName: 'A', email: 'a@b.test', phone: '+972501234567', pathway: 'faa', modality: 'hybrid' })).toEqual({ success: false, message: 'Ground School inquiry email delivery is unavailable.' });
    expect(fetchStub.spy).not.toHaveBeenCalled();

    vi.stubEnv('SENDGRID_API_KEY', 'SG.simdream-fake-key-value');
    vi.stubEnv('SENDGRID_FROM_EMAIL', 'ops@simdream.co.il');
    vi.stubEnv('CONTACT_INQUIRY_RECIPIENT', '  dispatch-override@simdream.co.il  ');
    const sentPayloads: Array<{ personalizations: Array<{ to: Array<{ email: string }> }>; content: Array<{ type: string; value: string }> }> = [];
    stubFetchRoutes([], (_url, init) => { sentPayloads.push(JSON.parse(String(init?.body))); return new Response('', { status: 202 }); });

    const xss = '<script>alert("x")&\'y\'</script>\nLine 2';
    expect(await sendContactInquiryEmail({ name: xss, email: 'a@b.test', phone: '', subject: 'Sub <tag>', message: xss })).toEqual({ success: true, message: 'Contact inquiry delivered.' });
    expect(sentPayloads[0]?.personalizations[0]?.to[0]?.email).toBe('dispatch-override@simdream.co.il');
    const contactHtml = sentPayloads[0]?.content.find((c) => c.type === 'text/html')?.value ?? '';
    expect(contactHtml).toContain('&lt;script&gt;alert(&quot;x&quot;)&amp;&#039;y&#039;&lt;/script&gt;');
    expect(contactHtml).toContain('<br>Line 2');
    expect(contactHtml).not.toContain('<script>');
    expect(contactHtml).toContain('Not supplied');

    vi.stubEnv('CONTACT_INQUIRY_RECIPIENT', '   ');
    expect(await sendWorkshopInquiryEmail({ companyName: 'Acme & <Co>', contactName: 'Dana "Ops"', email: 'dana@acme.test', phone: '+972501234567', teamSize: 12, primaryGoal: 'leadership' })).toEqual({ success: true, message: 'Workshop inquiry delivered.' });
    expect(sentPayloads[1]?.personalizations[0]?.to[0]?.email).toBe(FACILITY_INFO.contact.email);
    const workshopHtml = sentPayloads[1]?.content.find((c) => c.type === 'text/html')?.value ?? '';
    expect(workshopHtml).toContain('Acme &amp; &lt;Co&gt;');
    expect(workshopHtml).toContain('Dana &quot;Ops&quot;');
    expect(workshopHtml).toContain('Flexible');

    expect(await sendGroundSchoolInquiryEmail({ fullName: 'Pilot <737>', email: 'pilot@acme.test', phone: '+972501234567', pathway: 'easa', modality: 'online', focusTopics: 'METAR & <TAF>\nOral prep' })).toEqual({ success: true, message: 'Ground School inquiry delivered.' });
    const gsHtml = sentPayloads[2]?.content.find((c) => c.type === 'text/html')?.value ?? '';
    expect(gsHtml).toContain('Pilot &lt;737&gt;');
    expect(gsHtml).toContain('METAR &amp; &lt;TAF&gt;<br>Oral prep');

    stubFetchRoutes([], () => new Response('sendgrid down', { status: 502 }));
    expect(await sendContactInquiryEmail({ name: 'A', email: 'a@b.test', phone: '+972501234567', subject: 'Hi', message: 'Body' })).toEqual({ success: false, message: 'Contact delivery failed.' });
    expect(await sendWorkshopInquiryEmail({ companyName: 'Co', contactName: 'A', email: 'a@b.test', phone: '+972501234567', teamSize: 6, targetDate: '2026-12-20', primaryGoal: 'leadership', message: 'Notes' })).toEqual({ success: false, message: 'Workshop inquiry email delivery failed.' });
    expect(await sendGroundSchoolInquiryEmail({ fullName: 'A', email: 'a@b.test', phone: '+972501234567', pathway: 'faa', modality: 'in_person' })).toEqual({ success: false, message: 'Ground School inquiry email delivery failed.' });
    expect(errSpy).toHaveBeenCalled();
  });
});

// ---------------------------------------------------------------------------
// Honeypot, readJsonBody & request auth guards (merged from request-guards.test.ts)
// ---------------------------------------------------------------------------

const LANGUAGES: Language[] = ['he', 'en', 'ru', 'fr', 'ar', 'es', 'de'];
const AUTOFILL_TOKENS = ['company', 'name', 'email', 'phone', 'tel', 'address', 'url', 'site', 'org', 'user', 'pass'];

describe('honeypot, readJsonBody & request-auth guards', () => {
  const PROBE_URL = 'http://localhost:3000/api/probe';
  const MAX = 64;
  const jsonRequest = (raw: string, headers: Record<string, string> = { 'content-type': 'application/json' }) =>
    new Request(PROBE_URL, { method: 'POST', headers, body: raw });
  const sourceRequest = (source: UnderlyingDefaultSource<Uint8Array>, extraHeaders: Record<string, string> = {}) =>
    new Request(PROBE_URL, { method: 'POST', headers: { 'content-type': 'application/json', ...extraHeaders }, body: new ReadableStream<Uint8Array>(source), duplex: 'half' } as RequestInit & { duplex: 'half' });
  const chunkedRequest = (chunks: Uint8Array[], onPull?: () => void, extraHeaders: Record<string, string> = {}) => {
    let index = 0;
    return sourceRequest({ pull(c) { onPull?.(); if (index < chunks.length) c.enqueue(chunks[index++]); else c.close(); } }, extraHeaders);
  };
  const failure = async (result: ReadJsonBodyResult) => {
    if (result.ok) throw new Error('expected body to be refused');
    return { status: result.response.status, cacheControl: result.response.headers.get('cache-control'), body: (await result.response.json()) as unknown };
  };

  it('validates honeypot detection, HoneypotField markup, 7-locale labels, and inquiry route absorption', async () => {
    const trap = (value: unknown) => ({ [HONEYPOT_FIELD]: value });
    expect(AUTOFILL_TOKENS.filter((token) => HONEYPOT_FIELD.toLowerCase().includes(token))).toEqual([]);
    expect(isHoneypotFilled(trap('https://spam.example'))).toBe(true);
    expect(isHoneypotFilled({ other: 'https://spam.example' })).toBe(false);
    expect(isHoneypotFilled({ other: 'x' }, 'other')).toBe(true);
    for (const empty of [{}, trap(''), trap(null), trap(undefined), null, undefined, HONEYPOT_FIELD, 7, true, [], [HONEYPOT_FIELD]]) expect(isHoneypotFilled(empty)).toBe(false);
    for (const val of [' ', '0', 'x', 0, 1, false, true, [], {}, ['a']]) expect(isHoneypotFilled(trap(val))).toBe(true);
    expect(isHoneypotFilled(JSON.parse(`{"__proto__":{"${HONEYPOT_FIELD}":"x"}}`))).toBe(false);

    const markup = renderToStaticMarkup(React.createElement(HoneypotField, { label: 'Leave this field empty', value: '', onChange: () => undefined }));
    const wrapperClasses = (/^<div aria-hidden="true" data-honeypot="" class="([^"]*)">/.exec(markup)?.[1] ?? '').split(' ');
    for (const req of ['absolute', 'h-px', 'w-px', 'overflow-hidden', 'whitespace-nowrap', '[clip-path:inset(50%)]']) expect(wrapperClasses).toContain(req);
    expect(wrapperClasses.filter((n) => /^-?(inset|start|end|left|right|top|bottom|m[trblxyse]?)(-|\[|$)/.test(n) || /\[-?\d{3,}px\]/.test(n))).toEqual([]);
    expect(wrapperClasses.filter((n) => ['hidden', 'invisible', 'collapse', 'sr-only'].includes(n))).toEqual([]);
    for (const attr of ['tabindex="-1"', 'autoComplete="off"', 'type="text"', `name="${HONEYPOT_FIELD}"`, 'data-1p-ignore="true"', 'data-lpignore="true"', 'data-bwignore="true"', 'data-form-type="other"', 'value=""']) expect(markup).toContain(attr);
    expect(markup).not.toMatch(/type="hidden"|\shidden(=|\s|>)|\sid=/);
    expect([...markup.matchAll(/>([^<]+)</g)].map((m) => m[1])).toEqual(['Leave this field empty']);

    for (const lang of LANGUAGES) {
      const label = translations[lang].workshops.honeypotLabel;
      expect(label.trim()).not.toBe('');
      if (lang !== 'en') expect(label).not.toBe(translations.en.workshops.honeypotLabel);
      expect(AUTOFILL_TOKENS.filter((t) => label.toLowerCase().includes(t))).toEqual([]);
    }

    expect((await contactPost(apiRequest('/api/contact', { body: { name: 'Bot', email: 'bot@spam.test', subject: 'Spam', message: 'Buy links', [HONEYPOT_FIELD]: 'filled-by-bot' } }))).status).toBe(202);
    expect((await groundSchoolPost(apiRequest('/api/ground-school/inquiries', { body: { fullName: 'Bot', email: 'bot@spam.test', phone: '+972501234567', pathway: 'faa', modality: 'hybrid', consent: true, [HONEYPOT_FIELD]: 'filled-by-bot' } }))).status).toBe(201);
  });

  it('readJsonBody parses valid JSON and rejects malformed payloads', async () => {
    const invalidJson = { status: 400, cacheControl: 'private, no-store', body: { error: 'Invalid JSON request body.' } };
    for (const [raw, expected] of [['{"a":1,"b":["x"]}', { a: 1, b: ['x'] }], ['null', null], ['[1,2]', [1, 2]]] as const) {
      expect(await readJsonBody(jsonRequest(raw), { maxBytes: MAX })).toEqual({ ok: true, body: expected });
    }
    const pad = MAX - '{"v":""}'.length;
    expect((await readJsonBody(jsonRequest(JSON.stringify({ v: 'x'.repeat(pad) })), { maxBytes: MAX })).ok).toBe(true);
    for (const raw of ['{', '', 'not json', '{"a":}']) expect(await failure(await readJsonBody(jsonRequest(raw), { maxBytes: MAX }))).toEqual(invalidJson);
  });

  it('readJsonBody enforces Content-Type when requireJsonContentType is enabled', async () => {
    const wrongType = { status: 415, cacheControl: 'private, no-store', body: { error: 'Send the request as application/json.' } };
    expect(await readJsonBody(jsonRequest('{"a":1}', {}), { maxBytes: MAX })).toEqual({ ok: true, body: { a: 1 } });
    for (const hdrs of [{}, { 'content-type': 'text/plain' }, { 'content-type': 'text/plain; x=application/json' }, { 'content-type': 'text/plain; charset=application/json' }, { 'content-type': 'application/json+extra' }, { 'content-type': 'application/x-www-form-urlencoded' }] as Array<Record<string, string>>) {
      expect(await failure(await readJsonBody(jsonRequest('{"a":1}', hdrs), { maxBytes: MAX, requireJsonContentType: true }))).toEqual(wrongType);
    }
    for (const type of ['application/json; charset=utf-8', 'Application/JSON']) {
      expect(await readJsonBody(jsonRequest('{"a":1}', { 'content-type': type }), { maxBytes: MAX, requireJsonContentType: true })).toEqual({ ok: true, body: { a: 1 } });
    }
    expect((await failure(await readJsonBody(jsonRequest('x'.repeat(MAX + 1), { 'content-type': 'text/plain' }), { maxBytes: MAX, requireJsonContentType: true }))).status).toBe(415);
  });

  it('readJsonBody enforces byte-exact, UTF-8, and chunked caps and cancels overflowing streams', async () => {
    const tooLarge = { status: 413, cacheControl: 'private, no-store', body: { error: 'Request body is too large.' } };
    const encoder = new TextEncoder();
    const pad = MAX - '{"v":""}'.length;
    const overByOne = JSON.stringify({ v: 'x'.repeat(pad + 1) });
    const declaredOver = chunkedRequest([new Uint8Array(4)], undefined, { 'content-length': String(MAX + 1) });
    expect(await failure(await readJsonBody(declaredOver, { maxBytes: MAX }))).toEqual(tooLarge);
    expect(declaredOver.bodyUsed).toBe(false);

    const over = JSON.stringify({ v: 'x'.repeat(MAX) });
    const multiByte = JSON.stringify({ v: 'é'.repeat(MAX / 2 - 3) });
    for (const req of [
      jsonRequest(over),
      jsonRequest(over, { 'content-type': 'application/json', 'content-length': '5' }),
      jsonRequest(over, { 'content-type': 'application/json', 'content-length': 'abc' }),
      jsonRequest(multiByte),
      jsonRequest(overByOne),
      chunkedRequest([encoder.encode(overByOne.slice(0, -1)), encoder.encode(overByOne.slice(-1))]),
    ]) {
      expect(await failure(await readJsonBody(req, { maxBytes: MAX }))).toEqual(tooLarge);
    }

    let pulls = 0; let cancelled = false; let sourcePulls = 0;
    const chunk = encoder.encode('x'.repeat(16));
    expect(await failure(await readJsonBody(chunkedRequest(Array.from({ length: 1_000 }, () => chunk), () => (pulls += 1)), { maxBytes: MAX }))).toEqual(tooLarge);
    expect(pulls).toBeLessThan(20);
    expect(await failure(await readJsonBody(sourceRequest({ pull(c) { sourcePulls += 1; c.enqueue(chunk); }, cancel() { cancelled = true; } }), { maxBytes: MAX }))).toEqual(tooLarge);
    expect(cancelled).toBe(true);
    expect(sourcePulls).toBeLessThan(20);
  });

  it('readJsonBody decodes split multi-byte UTF-8 sequences and maps broken streams to 400', async () => {
    const invalidJson = { status: 400, cacheControl: 'private, no-store', body: { error: 'Invalid JSON request body.' } };
    const encoder = new TextEncoder();
    const e = encoder.encode('é');
    const emoji = encoder.encode('😀');
    expect(await readJsonBody(chunkedRequest([encoder.encode('{"a":'), encoder.encode('"é"'), encoder.encode('}')]), { maxBytes: MAX })).toEqual({ ok: true, body: { a: 'é' } });
    expect(await readJsonBody(chunkedRequest([Uint8Array.from([...encoder.encode('{"a":"'), e[0]]), Uint8Array.from([e[1], ...encoder.encode('"}')])]), { maxBytes: MAX })).toEqual({ ok: true, body: { a: 'é' } });
    expect(await readJsonBody(chunkedRequest([Uint8Array.from([...encoder.encode('{"a":"'), emoji[0]]), Uint8Array.from([emoji[1], emoji[2]]), Uint8Array.from([emoji[3], ...encoder.encode('"}')])]), { maxBytes: MAX })).toEqual({ ok: true, body: { a: '😀' } });

    let sent = false;
    for (const broken of [
      sourceRequest({ pull(c) { c.error(new Error('connection reset')); } }),
      sourceRequest({ pull(c) { if (sent) c.error(new Error('connection reset')); else { sent = true; c.enqueue(encoder.encode('{"a":')); } } }),
    ]) {
      expect(await failure(await readJsonBody(broken, { maxBytes: MAX }))).toEqual(invalidJson);
    }
  });

  it('enforces Bearer parsing, requireAuthenticatedUser, cron auth, and requireVerifiedMember (401/403/503/200)', async () => {
    const spy = vi.spyOn(memberAuth, 'getWixMemberIdentity');
    for (const headers of [{}, { authorization: basicAuth('pilot', 'secret') }, { authorization: 'Bearer    ' }, { authorization: 'Bearer token with spaces' }] as Array<Record<string, string>>) {
      await expect(requireAuthenticatedUser(apiRequest('/api/my-bookings', { headers }))).resolves.toBeNull();
    }
    expect(spy).not.toHaveBeenCalled();

    const member1 = { id: 'wix-member-1', email: 'pilot@simdream.co.il', emailVerified: true, fullName: 'Capt. Ada', provider: 'wix' as const };
    const prodToken = `OauthNG.JWS.${'a'.repeat(20)}.${'b'.repeat(20)}.${'c'.repeat(20)}`;
    const token = 'lowercase-bearer-token-123';
    spy.mockResolvedValueOnce(null).mockResolvedValueOnce(member1).mockResolvedValueOnce({ ...member1, id: 'wix-member-2' });
    await expect(requireAuthenticatedUser(apiRequest('/api/my-bookings', { headers: bearer('forged-token') }))).resolves.toBeNull();
    vi.stubEnv('NODE_ENV', 'production');
    await expect(requireAuthenticatedUser(apiRequest('/api/my-bookings', { headers: bearer(prodToken) }))).resolves.toEqual(member1);
    expect(getBearerToken(apiRequest('/api/my-bookings', { headers: { authorization: `bearer ${token}` } }))).toBe(token);
    expect(getBearerToken(apiRequest('/api/my-bookings', { headers: { authorization: `BEARER   ${token}  ` } }))).toBe(token);
    await expect(requireAuthenticatedUser(apiRequest('/api/my-bookings', { headers: { authorization: `bearer ${token}` } }))).resolves.toMatchObject({ id: 'wix-member-2', provider: 'wix' });
    await expect(isAuthorizedLoyaltyCronRequest(apiRequest('/api/wix/loyalty/referrals/settle', { headers: { authorization: `bearer ${token}` } }), token)).resolves.toBe(true);

    const errSpy = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const messages = { logContext: 'Test auth failed', unavailableError: 'Service unavailable.', unverifiedError: 'Verify email first.' };
    const req = apiRequest('/api/loyalty/account');
    for (const [authFn, status, error] of [
      [async () => null, 401, 'Authentication required.'],
      [async () => ({ id: 'm1', email: 'pilot@example.com', emailVerified: false, provider: 'wix' as const }), 403, 'Verify email first.'],
      [async () => { throw new memberAuth.WixMemberAuthUnavailableError('wix down'); }, 503, 'Member authentication is temporarily unavailable.'],
      [async () => { throw new Error('boom'); }, 503, 'Service unavailable.'],
    ] as const) {
      const res = await requireVerifiedMember(req, messages, authFn);
      expect(res.ok).toBe(false);
      if (!res.ok) {
        expect(res.response.status).toBe(status);
        expect(res.response.headers.get('cache-control')).toBe('private, no-store');
        expect(await res.response.json()).toEqual({ error });
      }
    }
    expect(errSpy).toHaveBeenCalledTimes(1);
    const verifiedUser = { id: 'm2', contactId: 'c2', email: 'captain@example.com', emailVerified: true, provider: 'wix' as const };
    expect(await requireVerifiedMember(req, messages, async () => verifiedUser)).toEqual({ ok: true, user: verifiedUser });
  });
});
