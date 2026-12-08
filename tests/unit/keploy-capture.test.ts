import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  KEPLOY_INGEST_ENDPOINT,
  buildKeployCaptureConfig,
  isAllowedKeployHost,
  isKeployCaptureEnabled,
} from '@/lib/testing/keploy-capture';

describe('Keploy UI capture configuration', () => {
  const originalIngestKey = process.env.NEXT_PUBLIC_KEPLOY_INGEST_KEY;
  const originalEnableFlag = process.env.ENABLE_KEPLOY_CAPTURE;

  afterEach(() => {
    if (originalIngestKey === undefined) delete process.env.NEXT_PUBLIC_KEPLOY_INGEST_KEY;
    else process.env.NEXT_PUBLIC_KEPLOY_INGEST_KEY = originalIngestKey;
    if (originalEnableFlag === undefined) delete process.env.ENABLE_KEPLOY_CAPTURE;
    else process.env.ENABLE_KEPLOY_CAPTURE = originalEnableFlag;
    vi.resetModules();
  });
  it('permits only local and staging/preview hosts, never production simdream.co.il', () => {
    expect(isAllowedKeployHost('localhost')).toBe(true);
    expect(isAllowedKeployHost('127.0.0.1')).toBe(true);
    expect(isAllowedKeployHost('::1')).toBe(true);
    expect(isAllowedKeployHost('headless-ciwstxzqhgf-hatan4ik-1408.wix-site-host.com')).toBe(true);
    expect(isAllowedKeployHost('simdream-preview.vercel.app')).toBe(true);

    expect(isAllowedKeployHost('simdream.co.il')).toBe(false);
    expect(isAllowedKeployHost('www.simdream.co.il')).toBe(false);
    expect(isAllowedKeployHost('wix-site-host.com')).toBe(false);
    expect(isAllowedKeployHost('evil.example.com')).toBe(false);
    expect(isAllowedKeployHost('')).toBe(false);
  });

  it('activates only when NEXT_PUBLIC_KEPLOY_INGEST_KEY is non-empty', () => {
    expect(isKeployCaptureEnabled({})).toBe(false);
    expect(isKeployCaptureEnabled({ NEXT_PUBLIC_KEPLOY_INGEST_KEY: '   ' })).toBe(false);
    expect(isKeployCaptureEnabled({ NEXT_PUBLIC_KEPLOY_INGEST_KEY: 'kui_test_key' })).toBe(true);
  });

  it('configures balanced field masking and SimDream PII scrubbing patterns', () => {
    const config = buildKeployCaptureConfig('  kui_test_key  ');

    expect(config.endpoint).toBe(KEPLOY_INGEST_ENDPOINT);
    expect(config.apiKey).toBe('kui_test_key');
    expect(config.privacyMode).toBe('balanced');
    expect(config.honorPrivacySignals).toBe(true);
    expect(config.privacy?.blockSelectors).toContain('[data-keploy-block]');
    expect(config.privacy?.sensitiveHeaders).toContain('x-wix-client-id');

    const patterns = config.privacy?.piiPatterns ?? [];
    const voucher = patterns.find((p) => p.name === 'simdream-voucher-code');
    const email = patterns.find((p) => p.name === 'email-address');
    const phone = patterns.find((p) => p.name === 'israeli-phone');

    expect(voucher?.pattern.test('SD-VOUCH-ABC123456')).toBe(true);
    expect(email?.pattern.test('pilot@example.com')).toBe(true);
    expect(phone?.pattern.test('+972555071307')).toBe(true);
    expect(phone?.pattern.test('055-507-1307')).toBe(true);
  });

  it('aliases @keploy/capture-sdk to the disabled stub in next.config.mjs unless both ingest key and ENABLE_KEPLOY_CAPTURE=true are set', async () => {
    process.env.NEXT_PUBLIC_KEPLOY_INGEST_KEY = 'kui_test_key';
    process.env.ENABLE_KEPLOY_CAPTURE = '';
    vi.resetModules();
    const keyOnly = (await import('../../next.config.mjs')).default;
    expect(keyOnly.turbopack?.resolveAlias).toEqual({
      '@keploy/capture-sdk': './lib/testing/keploy-capture-disabled.ts',
    });

    process.env.NEXT_PUBLIC_KEPLOY_INGEST_KEY = '';
    process.env.ENABLE_KEPLOY_CAPTURE = 'true';
    vi.resetModules();
    const flagOnly = (await import('../../next.config.mjs')).default;
    expect(flagOnly.turbopack?.resolveAlias).toEqual({
      '@keploy/capture-sdk': './lib/testing/keploy-capture-disabled.ts',
    });

    process.env.NEXT_PUBLIC_KEPLOY_INGEST_KEY = 'kui_test_key';
    process.env.ENABLE_KEPLOY_CAPTURE = 'true';
    vi.resetModules();
    const bothEnabled = (await import('../../next.config.mjs')).default;
    expect(bothEnabled.turbopack?.resolveAlias).toBeUndefined();
  });
});
