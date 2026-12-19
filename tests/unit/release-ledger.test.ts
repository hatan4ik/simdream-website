import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { assertHttpsWixUrl } from '@/scripts/record-wix-release';
import { checkSecurityHeaders } from '../../scripts/staging-suites/live-api-and-routes.mjs';
import {
  STAGING_ORIGIN,
  assertStagingUrl,
  isProductionOrigin,
  resolveStagingBaseUrl,
} from '../../scripts/staging-suites/shared.mjs';
import { REPO_ROOT } from './_support/source';

afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

// ---------------------------------------------------------------------------
// scripts/record-wix-release.ts — deployed origin validation
// ---------------------------------------------------------------------------

describe('assertHttpsWixUrl (scripts/record-wix-release.ts)', () => {
  it.each([
    [STAGING_ORIGIN, STAGING_ORIGIN],
    ['https://abc123-headless-ciwstxzqhgf-hatan4ik-1408.wix-site-host.com/', 'https://abc123-headless-ciwstxzqhgf-hatan4ik-1408.wix-site-host.com'],
    ['https://simdream.co.il', 'https://simdream.co.il'],
    ['https://www.simdream.co.il/', 'https://www.simdream.co.il'],
    ['https://WWW.SIMDREAM.CO.IL', 'https://www.simdream.co.il'],
  ])('accepts %s -> %s', (input, expected) => {
    expect(assertHttpsWixUrl(input)).toBe(expected);
  });

  it.each([
    'http://simdream.co.il',
    'http://www.simdream.co.il',
    'https://simdream.co.il/book',
    'https://simdream.co.il/?x=1',
    'https://simdream.co.il/#top',
    'https://simdream.co.il:8443',
    'https://user@simdream.co.il',
    'https://evil-simdream.co.il',
    'https://simdream.co.il.evil.com',
    'https://wix-site-host.com',
    'https://.wix-site-host.com',
    'https://example.com',
  ])('rejects disallowed or malformed origin %s', (input) => {
    expect(() => assertHttpsWixUrl(input)).toThrow();
  });
});

// ---------------------------------------------------------------------------
// scripts/staging-suites/shared.mjs — host-aware staging & production guards
// ---------------------------------------------------------------------------

describe('staging-suites host guards (scripts/staging-suites/shared.mjs)', () => {
  it('identifies only exact HTTPS simdream.co.il origins as production', () => {
    expect(isProductionOrigin('https://simdream.co.il')).toBe(true);
    expect(isProductionOrigin('https://www.simdream.co.il/')).toBe(true);
    expect(isProductionOrigin('https://WWW.SIMDREAM.CO.IL/en/book')).toBe(true);
    expect(isProductionOrigin('http://simdream.co.il')).toBe(false);
    expect(isProductionOrigin(STAGING_ORIGIN)).toBe(false);
    expect(isProductionOrigin('https://staging.simdream.co.il')).toBe(false);
    expect(isProductionOrigin('not-a-url')).toBe(false);
    expect(isProductionOrigin('')).toBe(false);
  });

  it('defaults to staging and refuses production unless ALLOW_PROD_VERIFY=1', () => {
    vi.stubEnv('ALLOW_PROD_VERIFY', '');
    expect(assertStagingUrl()).toBe(STAGING_ORIGIN);
    expect(assertStagingUrl(STAGING_ORIGIN)).toBe(STAGING_ORIGIN);
    expect(() => assertStagingUrl('https://simdream.co.il')).toThrow(/ALLOW_PROD_VERIFY=1/);
    expect(() => assertStagingUrl('https://www.simdream.co.il')).toThrow(/ALLOW_PROD_VERIFY=1/);

    vi.stubEnv('ALLOW_PROD_VERIFY', 'true');
    expect(() => assertStagingUrl('https://simdream.co.il')).toThrow(/ALLOW_PROD_VERIFY=1/);
  });

  it('allows exact HTTPS production origins when ALLOW_PROD_VERIFY=1 while refusing foreign origins', () => {
    vi.stubEnv('ALLOW_PROD_VERIFY', '1');
    expect(assertStagingUrl('https://simdream.co.il')).toBe('https://simdream.co.il');
    expect(assertStagingUrl('https://www.simdream.co.il/')).toBe('https://www.simdream.co.il');
    expect(() => assertStagingUrl('http://simdream.co.il')).toThrow(/only the staging site/);
    expect(() => assertStagingUrl('https://example.com')).toThrow(/only the staging site/);
    expect(() => assertStagingUrl('https://other-site.wix-site-host.com')).toThrow(/only the staging site/);
  });

  it('keeps resolveStagingBaseUrl locked to staging even if ALLOW_PROD_VERIFY=1 is exported', () => {
    vi.stubEnv('ALLOW_PROD_VERIFY', '1');
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const exitSpy = vi.spyOn(process, 'exit').mockImplementation((() => {
      throw new Error('process.exit');
    }) as never);

    expect(resolveStagingBaseUrl(STAGING_ORIGIN)).toBe(STAGING_ORIGIN);
    expect(() => resolveStagingBaseUrl('https://www.simdream.co.il')).toThrow('process.exit');
    expect(exitSpy).toHaveBeenCalledWith(2);
    expect(errorSpy).toHaveBeenCalledWith(expect.stringContaining('Refusing to run against production'));
  });
});

// ---------------------------------------------------------------------------
// scripts/staging-suites/live-api-and-routes.mjs — host-aware checkSecurityHeaders
// ---------------------------------------------------------------------------

describe('checkSecurityHeaders (scripts/staging-suites/live-api-and-routes.mjs)', () => {
  const BASE_HEADERS = {
    'x-content-type-options': 'nosniff',
    'x-frame-options': 'DENY',
    'strict-transport-security': 'max-age=63072000; includeSubDomains',
    'content-security-policy': "default-src 'self'; frame-ancestors 'none'; connect-src 'self' https://www.wixapis.com",
    'x-simdream-release': 'v1.97.0',
  };

  function makeHelpers(headers: Record<string, string>) {
    const recorded: Array<{ group: string; name: string; ok: boolean; detail: string }> = [];
    return {
      recorded,
      helpers: {
        cookieHeader: 'simdream_smoke=1',
        pauseMs: 0,
        sleep: async () => undefined,
        requestGet: async () => ({ status: () => 200, headers: () => headers }),
        record: (group: string, name: string, ok: boolean, detail: string) => {
          recorded.push({ group, name, ok, detail });
        },
      },
    };
  }

  it('requires noindex on preview/staging hosts', async () => {
    const pass = makeHelpers({ ...BASE_HEADERS, 'x-robots-tag': 'noindex, nofollow' });
    await checkSecurityHeaders(STAGING_ORIGIN, {}, pass.helpers);
    expect(pass.recorded).toEqual([
      expect.objectContaining({ group: 'headers', name: 'CSP, nosniff, DENY, noindex, HSTS', ok: true }),
    ]);

    const fail = makeHelpers({ ...BASE_HEADERS });
    await checkSecurityHeaders(STAGING_ORIGIN, {}, fail.helpers);
    expect(fail.recorded).toEqual([
      expect.objectContaining({ group: 'headers', name: 'CSP, nosniff, DENY, noindex, HSTS', ok: false }),
    ]);
  });

  it.each(['https://simdream.co.il', 'https://www.simdream.co.il'])(
    'forbids noindex on production host %s',
    async (prodOrigin) => {
      const pass = makeHelpers({ ...BASE_HEADERS });
      await checkSecurityHeaders(prodOrigin, {}, pass.helpers);
      expect(pass.recorded).toEqual([
        expect.objectContaining({
          group: 'headers',
          name: 'CSP, nosniff, DENY, indexable (no noindex), HSTS',
          ok: true,
        }),
      ]);

      const leakedNoindex = makeHelpers({ ...BASE_HEADERS, 'x-robots-tag': 'noindex, nofollow' });
      await checkSecurityHeaders(prodOrigin, {}, leakedNoindex.helpers);
      expect(leakedNoindex.recorded).toEqual([
        expect.objectContaining({
          group: 'headers',
          name: 'CSP, nosniff, DENY, indexable (no noindex), HSTS',
          ok: false,
        }),
      ]);
    }
  );
});

// ---------------------------------------------------------------------------
// Cutover workflow, deploy smoke script & .env.example contracts
// ---------------------------------------------------------------------------

describe('cutover workflows, deploy smoke script & .env.example', () => {
  it('wix-release.yml extracts staging and production URLs with POSIX ERE and passes site_url + ALLOW_PROD_VERIFY', () => {
    const workflow = readFileSync(path.join(REPO_ROOT, '.github/workflows/wix-release.yml'), 'utf8');
    const regexMatch = workflow.match(/grep -Eo '([^']+)'/);
    expect(regexMatch).not.toBeNull();
    const pattern = regexMatch![1];

    for (const [sample, expected] of [
      [`Published at ${STAGING_ORIGIN}`, STAGING_ORIGIN],
      ['Published at https://simdream.co.il/', 'https://simdream.co.il'],
      ['Published at https://www.simdream.co.il/en', 'https://www.simdream.co.il'],
    ] as const) {
      const result = spawnSync('grep', ['-Eo', pattern], { input: `${sample}\n`, encoding: 'utf8' });
      expect(result.status, sample).toBe(0);
      expect(result.stdout.trim()).toBe(expected);
    }

    expect(workflow).toContain('site_url: ${{ steps.wix.outputs.url }}');
    expect(workflow).toContain('STAGING_BASE_URL: ${{ needs.publish.outputs.site_url }}');
    expect(workflow).toContain('ALLOW_PROD_VERIFY:');
  });

  it('loyalty-maintenance.yml parameterizes target origin via vars.WIX_LOYALTY_SITE_URL with staging fallback', () => {
    const workflow = readFileSync(path.join(REPO_ROOT, '.github/workflows/loyalty-maintenance.yml'), 'utf8');
    expect(workflow).toContain(`vars.WIX_LOYALTY_SITE_URL || '${STAGING_ORIGIN}'`);
  });

  it('scripts/wix-deploy-smoke.sh passes bash -n and probes GET /api/offers/capabilities', () => {
    const smokePath = path.join(REPO_ROOT, 'scripts/wix-deploy-smoke.sh');
    const check = spawnSync('bash', ['-n', smokePath], { encoding: 'utf8' });
    expect(check.status, check.stderr).toBe(0);
    const content = readFileSync(smokePath, 'utf8');
    expect(content).toContain('/api/offers/capabilities');
    expect(content).toContain('birthdayDiscountEnforceable');
  });

  it('.env.example documents SIMDREAM_SITE_ORIGIN and clarifies /api/wix/loyalty/reconcile-holds', () => {
    const envExample = readFileSync(path.join(REPO_ROOT, '.env.example'), 'utf8');
    expect(envExample).toMatch(/^SIMDREAM_SITE_ORIGIN=$/m);
    expect(envExample).toContain('/api/wix/loyalty/reconcile-holds');
    expect(envExample).toContain('/api/loyalty/account');
  });
});
