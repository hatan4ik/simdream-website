import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { GET as clientAddressDiagnosticGet } from '@/app/api/diagnostics/client-address/route';
import { clientAddressIsConfigured, shouldUseSharedRateLimit } from '@/lib/security/client-address';
import { clientAddressDiagnosticIsOpen, describeClientAddressHeaders } from '@/lib/security/client-address-diagnostic';
import { createFixedWindowLimiter } from '@/lib/security/fixed-window-limiter';
import {
  consumeRateLimit,
  rateLimitClientAddress,
  RateLimitUnavailableError,
  resetInMemoryRateLimitsForTests,
} from '@/lib/security/rate-limit';
import { throttleRequest } from '@/lib/security/throttle';
import { apiRequest } from '../support/http';

function stubRateLimitEnv(env: Record<string, string> = {}) {
  vi.stubEnv('NODE_ENV', env.NODE_ENV ?? 'test');
  vi.stubEnv('ALLOW_IN_MEMORY_STORE', env.ALLOW_IN_MEMORY_STORE ?? '');
  vi.stubEnv('NEXT_PUBLIC_SUPABASE_URL', env.NEXT_PUBLIC_SUPABASE_URL ?? '');
  vi.stubEnv('SUPABASE_SERVICE_ROLE_KEY', env.SUPABASE_SERVICE_ROLE_KEY ?? '');
  vi.stubEnv('SIMDREAM_TEST_RATE_LIMIT_BYPASS', env.SIMDREAM_TEST_RATE_LIMIT_BYPASS ?? '');
  vi.stubEnv('NEXT_DIST_DIR', env.NEXT_DIST_DIR ?? '');
  vi.stubEnv('VERCEL', env.VERCEL ?? '');
  vi.stubEnv('RATE_LIMIT_CLIENT_IP_HEADER', env.RATE_LIMIT_CLIENT_IP_HEADER ?? '');
  vi.stubEnv('RATE_LIMIT_TRUSTED_PROXY_HOPS', env.RATE_LIMIT_TRUSTED_PROXY_HOPS ?? '');
  resetInMemoryRateLimitsForTests();
}

function clientAddressFor(headers: Record<string, string>, env: Record<string, string> = {}) {
  stubRateLimitEnv(env);
  return rateLimitClientAddress(apiRequest('/api/vouchers', { headers }));
}

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
});

describe('rate-limit boundary', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-11-01T10:00:00Z') });
  });

  it('limits only the matching scope and subject, then resets at the next window', async () => {
    stubRateLimitEnv();
    const rule = { scope: 'unit-voucher', subject: '203.0.113.7', limit: 2, windowSeconds: 60 };

    await expect(consumeRateLimit(rule)).resolves.toMatchObject({ allowed: true });
    await expect(consumeRateLimit(rule)).resolves.toMatchObject({ allowed: true });
    await expect(consumeRateLimit(rule)).resolves.toMatchObject({ allowed: false, retryAfterSeconds: 60 });
    await expect(consumeRateLimit({ ...rule, subject: '203.0.113.8' })).resolves.toMatchObject({ allowed: true });

    vi.advanceTimersByTime(60_000);
    await expect(consumeRateLimit(rule)).resolves.toMatchObject({ allowed: true });
  });

  it('normalizes only valid forwarded client addresses and never stores a raw value', () => {
    stubRateLimitEnv();
    expect(rateLimitClientAddress(apiRequest('/api/vouchers', { headers: { 'x-forwarded-for': '203.0.113.7, 10.0.0.1' } }))).toBe('10.0.0.1');
    expect(rateLimitClientAddress(apiRequest('/api/vouchers', { headers: { 'x-forwarded-for': '2001:DB8::1' } }))).toBe('2001:db8::1');
    expect(rateLimitClientAddress(apiRequest('/api/vouchers', { headers: { 'x-forwarded-for': 'attacker.example' } }))).toBe('unknown-client');
  });

  it('enforces limits in production using the bounded in-isolate limiter without requiring a database', async () => {
    stubRateLimitEnv({ NODE_ENV: 'production' });
    const rule = { scope: 'production-check', subject: '203.0.113.7', limit: 1, windowSeconds: 60 };
    await expect(consumeRateLimit(rule)).resolves.toMatchObject({ allowed: true });
    await expect(consumeRateLimit(rule)).resolves.toMatchObject({ allowed: false, retryAfterSeconds: 60 });
  });

  it('cannot bypass rate limiting unless all browser-sandbox markers are present', async () => {
    stubRateLimitEnv({ SIMDREAM_TEST_RATE_LIMIT_BYPASS: 'true' });
    const rule = { scope: 'bypass-check', subject: '203.0.113.7', limit: 1, windowSeconds: 60 };
    await expect(consumeRateLimit(rule)).resolves.toMatchObject({ allowed: true });
    await expect(consumeRateLimit(rule)).resolves.toMatchObject({ allowed: false });
  });

  it.each([
    ['empty scope', { scope: '', subject: '203.0.113.7', limit: 1, windowSeconds: 60 }],
    ['non-positive limit', { scope: 'bad-limit', subject: '203.0.113.7', limit: 0, windowSeconds: 60 }],
    ['window above 24h', { scope: 'bad-window', subject: '203.0.113.7', limit: 1, windowSeconds: 86_401 }],
  ])('rejects invalid rate-limit rule (%s) with RateLimitUnavailableError', async (_label, rule) => {
    stubRateLimitEnv();
    await expect(consumeRateLimit(rule)).rejects.toBeInstanceOf(RateLimitUnavailableError);
  });

  it('evicts the oldest scope once 65 distinct scopes are consumed so scope #1 resets on re-entry', async () => {
    stubRateLimitEnv();
    const firstRule = { scope: 'evict-scope-0', subject: '203.0.113.7', limit: 1, windowSeconds: 600 };
    expect((await consumeRateLimit(firstRule)).allowed).toBe(true);
    expect((await consumeRateLimit(firstRule)).allowed).toBe(false);

    for (let i = 1; i <= 64; i += 1) {
      expect((await consumeRateLimit({ scope: `evict-scope-${i}`, subject: '203.0.113.7', limit: 1, windowSeconds: 600 })).allowed).toBe(true);
    }
    // Scope 64 is still tracked, while scope 0 was evicted as the 65th scope entered.
    expect((await consumeRateLimit({ scope: 'evict-scope-64', subject: '203.0.113.7', limit: 1, windowSeconds: 600 })).allowed).toBe(false);
    expect((await consumeRateLimit(firstRule)).allowed).toBe(true);
  });
});

describe('trusted client address for rate limiting', () => {
  it('ignores spoofed leftmost x-forwarded-for and non-Vercel x-vercel-forwarded-for', () => {
    for (const spoofed of ['198.51.100.1', '198.51.100.2', '2001:db8::99', 'attacker.example']) {
      expect(clientAddressFor({ 'x-forwarded-for': `${spoofed}, 203.0.113.7` })).toBe('203.0.113.7');
    }
    expect(clientAddressFor({ 'x-forwarded-for': '203.0.113.7' })).toBe('203.0.113.7');

    for (const spoofed of ['198.51.100.1', '198.51.100.2', '198.51.100.3']) {
      expect(clientAddressFor({ 'x-vercel-forwarded-for': spoofed, 'x-forwarded-for': '203.0.113.7' })).toBe('203.0.113.7');
    }
    expect(clientAddressFor({ 'x-vercel-forwarded-for': '198.51.100.1' })).toBe('unknown-client');
  });

  it('reads only x-vercel-forwarded-for on Vercel or the configured header', () => {
    const onVercel = { VERCEL: '1' };
    expect(clientAddressFor({ 'x-vercel-forwarded-for': '203.0.113.9', 'x-forwarded-for': '198.51.100.1, 198.51.100.2' }, onVercel)).toBe('203.0.113.9');
    expect(clientAddressFor({ 'x-forwarded-for': '198.51.100.2' }, onVercel)).toBe('unknown-client');

    const cloudflare = { RATE_LIMIT_CLIENT_IP_HEADER: 'cf-connecting-ip', VERCEL: '1' };
    const otherHeaders = { 'x-vercel-forwarded-for': '198.51.100.3', 'x-forwarded-for': '198.51.100.4', 'x-real-ip': '198.51.100.5' };
    expect(clientAddressFor({ 'cf-connecting-ip': '203.0.113.10', ...otherHeaders }, cloudflare)).toBe('203.0.113.10');
    expect(clientAddressFor(otherHeaders, cloudflare)).toBe('unknown-client');
    expect(clientAddressFor({ 'cf-connecting-ip': '203.0.113.10' }, { RATE_LIMIT_CLIENT_IP_HEADER: ' CF-Connecting-IP ' })).toBe('203.0.113.10');
    expect(clientAddressFor({ 'x-real-ip': '203.0.113.11', 'x-forwarded-for': '198.51.100.4' }, { RATE_LIMIT_CLIENT_IP_HEADER: 'x-real-ip' })).toBe('203.0.113.11');
    expect(
      clientAddressFor({ 'x-forwarded-for': '198.51.100.6, 203.0.113.12', 'x-vercel-forwarded-for': '198.51.100.7' }, { RATE_LIMIT_CLIENT_IP_HEADER: 'x-forwarded-for', VERCEL: '1' })
    ).toBe('203.0.113.12');
  });

  it('counts trusted proxy hops from the right of x-forwarded-for and falls back on invalid config or malformed headers', () => {
    const twoHops = { RATE_LIMIT_TRUSTED_PROXY_HOPS: '2' };
    expect(clientAddressFor({ 'x-forwarded-for': '198.51.100.1, 203.0.113.7, 10.0.0.1' }, twoHops)).toBe('203.0.113.7');
    expect(clientAddressFor({ 'x-forwarded-for': '10.0.0.1' }, twoHops)).toBe('unknown-client');
    expect(clientAddressFor({ 'x-forwarded-for': '198.51.100.1, 198.51.100.2, 203.0.113.7, 10.0.0.2, 10.0.0.1' }, { RATE_LIMIT_TRUSTED_PROXY_HOPS: '4' })).toBe('198.51.100.2');
    expect(clientAddressFor({ 'x-real-ip': '203.0.113.11' }, { RATE_LIMIT_CLIENT_IP_HEADER: 'x-real-ip', RATE_LIMIT_TRUSTED_PROXY_HOPS: '3' })).toBe('203.0.113.11');

    const headers = { 'cf-connecting-ip': '198.51.100.8', 'true-client-ip': '198.51.100.9', 'x-forwarded-for': '198.51.100.1, 203.0.113.7' };
    for (const header of ['true-client-ip', 'x-client-ip', 'cf-connecting-ip, x-forwarded-for', 'forwarded', '   ']) {
      expect(clientAddressFor(headers, { RATE_LIMIT_CLIENT_IP_HEADER: header })).toBe('203.0.113.7');
    }
    expect(clientAddressFor({ ...headers, 'x-vercel-forwarded-for': '203.0.113.9' }, { RATE_LIMIT_CLIENT_IP_HEADER: 'true-client-ip', VERCEL: '1' })).toBe('203.0.113.9');

    const chain = { 'x-forwarded-for': '198.51.100.1, 203.0.113.7, 10.0.0.1' };
    for (const hops of ['0', '6', '-1', '1.5', '2x', 'two', ' ']) {
      expect(clientAddressFor(chain, { RATE_LIMIT_TRUSTED_PROXY_HOPS: hops })).toBe('10.0.0.1');
    }
    expect(clientAddressFor(chain, { RATE_LIMIT_TRUSTED_PROXY_HOPS: ' 2 ' })).toBe('203.0.113.7');

    for (const value of ['attacker.example', '[2001:db8::1]', '203.0.113.7,', '203.0.113.7 ; 10.0.0.1', 'unknown', '1'.repeat(65)]) {
      expect(clientAddressFor({ 'x-forwarded-for': value })).toBe('unknown-client');
    }
    expect(clientAddressFor({})).toBe('unknown-client');
    expect(clientAddressFor({ 'cf-connecting-ip': '203.0.113.7, 198.51.100.1' }, { RATE_LIMIT_CLIENT_IP_HEADER: 'cf-connecting-ip' })).toBe('unknown-client');
    expect(clientAddressFor({ 'x-vercel-forwarded-for': 'spoofed' }, { VERCEL: '1' })).toBe('unknown-client');
  });
});

describe('clientAddressIsConfigured & shared fallback', () => {
  it.each([
    [{ RATE_LIMIT_CLIENT_IP_HEADER: 'cf-connecting-ip' }, true],
    [{ RATE_LIMIT_CLIENT_IP_HEADER: ' X-Forwarded-For ' }, true],
    [{ VERCEL: '1' }, true],
    [{}, false],
    [{ RATE_LIMIT_CLIENT_IP_HEADER: '' }, false],
    [{ RATE_LIMIT_CLIENT_IP_HEADER: 'x-client-ip' }, false],
    [{ VERCEL: '0' }, false],
  ])('clientAddressIsConfigured(%j) -> %s', (env, expected) => {
    expect(clientAddressIsConfigured(env)).toBe(expected);
  });

  it('widens rate limits to shared ceiling in unconfigured production and collapses spoofed x-forwarded-for', () => {
    expect(shouldUseSharedRateLimit('203.0.113.10', { NODE_ENV: 'production' })).toBe(true);
    expect(shouldUseSharedRateLimit('203.0.113.10', { NODE_ENV: 'production', RATE_LIMIT_CLIENT_IP_HEADER: 'cf-connecting-ip' })).toBe(false);
    expect(shouldUseSharedRateLimit('unknown-client', { NODE_ENV: 'test' })).toBe(true);
    expect(shouldUseSharedRateLimit('203.0.113.10', { NODE_ENV: 'test' })).toBe(false);

    stubRateLimitEnv({ NODE_ENV: 'production' });
    expect(rateLimitClientAddress(new Request('https://simdream.co.il/api/contact', { headers: { 'x-forwarded-for': '203.0.113.1' } }))).toBe('unknown-client');
    expect(rateLimitClientAddress(new Request('https://simdream.co.il/api/contact', { headers: { 'x-forwarded-for': '203.0.113.2' } }))).toBe('unknown-client');
  });
});

describe('fixed-window limiter, per-scope isolation, and public inquiry fallback', () => {
  it('enforces fixed-window limits, evicts oldest/expired buckets at cap, and clears cleanly', async () => {
    let nowMs = Date.UTC(2026, 10, 15, 12, 0, 0);
    const limiter = createFixedWindowLimiter({ maxBuckets: 2, now: () => nowMs });
    const rule = (subject: string) => ({ scope: 'test-scope', subject, limit: 1, windowSeconds: 60 });

    expect(limiter.size()).toBe(0);
    await expect(limiter.consume(rule('a'))).resolves.toEqual({ allowed: true, retryAfterSeconds: 60 });
    await expect(limiter.consume(rule('a'))).resolves.toEqual({ allowed: false, retryAfterSeconds: 60 });
    await limiter.consume(rule('b'));
    await limiter.consume(rule('c'));
    expect(limiter.size()).toBe(2);
    // 'c' kept; 'a' was oldest and evicted, so it starts fresh
    await expect(limiter.consume(rule('c'))).resolves.toMatchObject({ allowed: false });
    await expect(limiter.consume(rule('a'))).resolves.toMatchObject({ allowed: true });
    expect(limiter.size()).toBe(2);

    nowMs += 60_000;
    await limiter.consume({ ...rule('d'), windowSeconds: 3_600 });
    expect(limiter.size()).toBe(1);
    await limiter.consume({ ...rule('e'), windowSeconds: 3_600 });
    expect(limiter.size()).toBe(2);
    limiter.clear();
    expect(limiter.size()).toBe(0);
  });

  it('isolates per-scope maps so high-cardinality slot reads cannot evict voucher limits', async () => {
    stubRateLimitEnv();
    const voucherRule = { scope: 'wix-voucher-verify-code', subject: 'CODE123', limit: 1, windowSeconds: 600 };
    expect((await consumeRateLimit(voucherRule)).allowed).toBe(true);
    expect((await consumeRateLimit(voucherRule)).allowed).toBe(false);

    for (let i = 0; i < 2_050; i += 1) {
      await consumeRateLimit({ scope: 'wix-slots-read-ip', subject: `198.51.100.${i}`, limit: 100, windowSeconds: 600 });
    }
    expect((await consumeRateLimit(voucherRule)).allowed).toBe(false);
  });

  it('applies shared fallback ceiling instead of single-IP limit for unknown-client on throttleRequest', async () => {
    stubRateLimitEnv();
    for (let i = 0; i < 30; i += 1) {
      expect(await throttleRequest(new Request('https://simdream.co.il/api/contact', { method: 'POST' }), 'contact-inquiry-ip')).toBeNull();
    }
    expect((await throttleRequest(new Request('https://simdream.co.il/api/contact', { method: 'POST' }), 'contact-inquiry-ip'))?.status).toBe(429);
  });
});

// ---------------------------------------------------------------------------
// Client address diagnostic & /api/diagnostics/client-address
// ---------------------------------------------------------------------------

describe('client-address diagnostic', () => {
  const VISITOR = '203.0.113.7';
  const PROXY = '198.51.100.20';
  const SPOOF = '192.0.2.99';
  const NOW = new Date('2026-11-27T12:00:00Z');
  const describe_ = (init: Record<string, string>, env: Record<string, string> = {}, probe: { expected?: string; spoof?: string } = {}) =>
    describeClientAddressHeaders(new Headers(init), env, { expected: probe.expected ?? null, spoof: probe.spoof ?? null });

  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(NOW);
  });

  it('reports header presence/positions, spoof placement, configured resolution, blank headers, and never echoes raw addresses', () => {
    const report = describe_({ 'cf-connecting-ip': VISITOR });
    expect(Object.keys(report).sort()).toEqual([
      'configured', 'expectationUsable', 'headers', 'resolved', 'resolvedFrom', 'resolvedIsSpoof', 'resolvedMatchesExpected', 'spoofUsable',
    ]);
    expect(Object.keys(report.headers).sort()).toEqual(['cf-connecting-ip', 'x-forwarded-for', 'x-real-ip', 'x-vercel-forwarded-for']);
    expect(report.headers['cf-connecting-ip']).toMatchObject({ present: true, entries: 1, validAddress: true });
    expect(report.headers['x-real-ip']).toEqual({
      present: false, entries: 0, validAddress: false, matchesExpected: null, expectedEntryFromRight: null, spoofEntryFromRight: null,
    });

    const expectedReport = describe_({ 'cf-connecting-ip': VISITOR, 'x-real-ip': PROXY }, {}, { expected: VISITOR });
    expect(expectedReport.headers['cf-connecting-ip'].matchesExpected).toBe(true);
    expect(expectedReport.headers['x-real-ip'].matchesExpected).toBe(false);

    expect(describe_({ 'x-forwarded-for': `${SPOOF}, ${VISITOR}, ${PROXY}` }, {}, { expected: VISITOR, spoof: SPOOF }).headers['x-forwarded-for']).toEqual({
      present: true, entries: 3, validAddress: true, matchesExpected: false, expectedEntryFromRight: 2, spoofEntryFromRight: 3,
    });

    const singleSpoof = describe_(
      { 'cf-connecting-ip': VISITOR, 'x-real-ip': SPOOF, 'x-forwarded-for': `${SPOOF}, ${VISITOR}` },
      { RATE_LIMIT_CLIENT_IP_HEADER: 'x-real-ip' },
      { expected: VISITOR, spoof: SPOOF }
    );
    expect(singleSpoof.headers['cf-connecting-ip']).toMatchObject({ matchesExpected: true, spoofEntryFromRight: null });
    expect(singleSpoof.headers['x-real-ip']).toMatchObject({ matchesExpected: false, spoofEntryFromRight: 1 });
    expect(singleSpoof).toMatchObject({ resolved: 'address', resolvedMatchesExpected: false, resolvedIsSpoof: true });

    const joined = describe_({ 'x-forwarded-for': `${SPOOF}, ${VISITOR}, ${SPOOF}`, 'cf-connecting-ip': `${VISITOR}, ${SPOOF}` }, {}, { expected: VISITOR, spoof: SPOOF });
    expect(joined.headers['x-forwarded-for']).toMatchObject({ entries: 3, expectedEntryFromRight: 2, spoofEntryFromRight: 1 });
    expect(joined.headers['cf-connecting-ip']).toMatchObject({ entries: 2, validAddress: false, matchesExpected: false, spoofEntryFromRight: 1 });
    expect(joined.resolvedIsSpoof).toBe(true);

    const invalid = describe_({ 'cf-connecting-ip': `${SPOOF}, ${VISITOR}`, 'x-real-ip': 'proxy.internal' });
    expect(invalid.headers['cf-connecting-ip']).toMatchObject({ entries: 2, validAddress: false });
    expect(invalid.headers['x-real-ip']).toMatchObject({ entries: 1, validAddress: false });

    expect(describe_({ 'x-forwarded-for': `${VISITOR}, ${PROXY}` }, {}, { expected: VISITOR })).toMatchObject({ configured: false, resolvedFrom: 'x-forwarded-for', resolved: 'address', resolvedMatchesExpected: false });
    expect(describe_({ 'cf-connecting-ip': VISITOR }, { RATE_LIMIT_CLIENT_IP_HEADER: 'CF-Connecting-IP' }, { expected: VISITOR })).toMatchObject({ configured: true, resolvedFrom: 'cf-connecting-ip', resolved: 'address', resolvedMatchesExpected: true, resolvedIsSpoof: null });
    expect(describe_({}, { RATE_LIMIT_CLIENT_IP_HEADER: 'cf-connecting-ip' }, { expected: VISITOR })).toMatchObject({ resolved: 'unknown-client', resolvedMatchesExpected: false });
    expect(describe_({ 'x-forwarded-for': `${SPOOF}, ${VISITOR}, ${PROXY}` }, { RATE_LIMIT_CLIENT_IP_HEADER: 'x-forwarded-for', RATE_LIMIT_TRUSTED_PROXY_HOPS: '2' }, { expected: VISITOR, spoof: SPOOF })).toMatchObject({ resolvedMatchesExpected: true, resolvedIsSpoof: false });

    const badProbes = describe_({ 'cf-connecting-ip': VISITOR }, {}, { expected: 'not an address', spoof: '<script>' });
    expect(badProbes).toMatchObject({ expectationUsable: false, spoofUsable: false, resolvedMatchesExpected: null, resolvedIsSpoof: null });
    expect(badProbes.headers['cf-connecting-ip']).toMatchObject({ matchesExpected: null, spoofEntryFromRight: null });

    const serialized = JSON.stringify(describe_({ 'cf-connecting-ip': VISITOR, 'x-forwarded-for': `${SPOOF}, ${PROXY}`, 'x-real-ip': 'proxy.internal', 'x-vercel-forwarded-for': PROXY }, { RATE_LIMIT_CLIENT_IP_HEADER: 'cf-connecting-ip' }, { expected: VISITOR, spoof: SPOOF }));
    for (const value of [VISITOR, PROXY, SPOOF, 'proxy.internal']) expect(serialized).not.toContain(value);

    const blank = describe_({ 'x-forwarded-for': '   ' });
    expect(blank.headers['x-forwarded-for']).toMatchObject({ entries: 0, validAddress: false });
  });

  it('gates clientAddressDiagnosticIsOpen and GET /api/diagnostics/client-address to a 48h UTC window', async () => {
    const open = (value: string | undefined) => clientAddressDiagnosticIsOpen({ CLIENT_ADDRESS_DIAGNOSTIC_UNTIL: value }, NOW);
    expect([open('2026-11-27T13:00:00Z'), open('2026-11-29T12:00:00Z')]).toEqual([true, true]);
    for (const closed of [undefined, '', '1', 'true', ' 2026-11-27T13:00:00Z', '2026-11-27', '2026-11-27T13:00:00', '2026-11-27T13:00:00+02:00', 'tomorrow', '2026-11-27T12:00:00Z', '2026-11-27T11:59:59Z', '2026-11-29T12:00:01Z', '2099-01-01T00:00:00Z']) {
      expect(open(closed), String(closed)).toBe(false);
    }

    const req = (init: Record<string, string> = {}) => new Request('https://staging.example.test/api/diagnostics/client-address', { headers: init });
    for (const value of [undefined, '', '1', '2026-11-27T11:00:00Z', '2099-01-01T00:00:00Z']) {
      vi.stubEnv('CLIENT_ADDRESS_DIAGNOSTIC_UNTIL', value as string);
      const response = await clientAddressDiagnosticGet(req({ 'cf-connecting-ip': VISITOR }));
      expect(response.status, String(value)).toBe(404);
      expect(response.headers.get('cache-control')).toBe('no-store');
      expect(await response.text()).toBe('');
    }

    vi.stubEnv('CLIENT_ADDRESS_DIAGNOSTIC_UNTIL', '2026-11-27T13:00:00Z');
    const response = await clientAddressDiagnosticGet(req({ 'cf-connecting-ip': VISITOR, 'x-real-ip': SPOOF, 'x-diagnostic-expect': VISITOR, 'x-diagnostic-spoof': SPOOF }));
    expect(response.status).toBe(200);
    expect(response.headers.get('cache-control')).toBe('no-store');
    const text = await response.text();
    expect(text).not.toContain(VISITOR);
    expect(text).not.toContain(SPOOF);
    expect(JSON.parse(text)).toMatchObject({
      expectationUsable: true, spoofUsable: true,
      headers: { 'cf-connecting-ip': { present: true, matchesExpected: true }, 'x-real-ip': { spoofEntryFromRight: 1 } },
    });
  });
});
