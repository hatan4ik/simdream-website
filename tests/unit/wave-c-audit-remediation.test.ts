import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { INCLUDED_TRIO_PICKER_COPY } from '@/lib/booking/client/included-trio-picker-copy';
import { MISSION_ADDONS_TRANSLATIONS, PROMO_45_TRANSLATIONS, translations } from '@/lib/i18n/translations';
import { isBasicEmailAddress } from '@/lib/utils';
import { ALL_LANGUAGES, FORBIDDEN_SCRIPTS } from './_support/i18n-helpers';
import { getReactHookHarness, wrapReactWithHookHarness } from './_support/react-hook-harness';

const hookHarness = getReactHookHarness();

afterEach(() => {
  hookHarness.reset();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  vi.doUnmock('react');
  vi.doUnmock('@/lib/i18n/use-namespace-copy');
  vi.resetModules();
});

describe('Wave C — namespace loader & client JSON inflight cache 4xx/5xx retry & abort signal', () => {
  it('does not retry on HTTP 404, retries once on 503, and passes a timeout signal', async () => {
    const nsMod = await import('@/lib/i18n/use-namespace-copy');
    nsMod.setNamespaceFallbackForTests(null);

    const fetchMock = vi.fn().mockResolvedValueOnce(new Response('not found', { status: 404 }));
    vi.stubGlobal('fetch', fetchMock);

    const res404 = await nsMod.fetchNamespaceCopy('contact', 'fr');
    expect(res404).toBeNull();
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const firstInit = fetchMock.mock.calls[0]?.[1] as RequestInit | undefined;
    expect(firstInit?.signal).toBeInstanceOf(AbortSignal);

    fetchMock
      .mockReset()
      .mockResolvedValueOnce(new Response('unavailable', { status: 503 }))
      .mockResolvedValueOnce(new Response(JSON.stringify({ ok: true }), { status: 200 }));

    const res503 = await nsMod.fetchNamespaceCopy('contact', 'es');
    expect(res503).toEqual({ ok: true });
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('deduplicates concurrent getOrFetch calls, retries once on TimeoutError, and skips retry on HTTP 4xx', async () => {
    const { createClientJsonInflightCache } = await import('@/lib/i18n/client-json-cache');
    const cache = createClientJsonInflightCache();

    let resolveFirst!: (res: Response) => void;
    const fetchMock = vi.fn().mockReturnValueOnce(new Promise<Response>((resolve) => { resolveFirst = resolve; }));
    vi.stubGlobal('fetch', fetchMock);

    const p1 = cache.getOrFetch<{ v: number }>('k1', '/data/test.json', { retry: true, timeoutMs: 500 });
    const p2 = cache.getOrFetch<{ v: number }>('k1', '/data/test.json', { retry: true, timeoutMs: 500 });
    expect(fetchMock).toHaveBeenCalledTimes(1);
    resolveFirst(new Response(JSON.stringify({ v: 1 }), { status: 200 }));
    expect(await Promise.all([p1, p2])).toEqual([{ v: 1 }, { v: 1 }]);

    fetchMock
      .mockReset()
      .mockRejectedValueOnce(new DOMException('timed out', 'TimeoutError'))
      .mockResolvedValueOnce(new Response(JSON.stringify({ v: 2 }), { status: 200 }));
    expect(await cache.getOrFetch<{ v: number }>('k2', '/data/retry.json', { retry: true, timeoutMs: 500 })).toEqual({ v: 2 });
    expect(fetchMock).toHaveBeenCalledTimes(2);

    fetchMock.mockReset().mockResolvedValueOnce(new Response('not found', { status: 404 }));
    expect(await cache.getOrFetch<{ v: number }>('k3', '/data/404.json', { retry: true, timeoutMs: 500 })).toBeNull();
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});

describe('Wave C — useContactUrlPrefill aerophobia empty-message guard', () => {
  it.each([
    { subject: 'aerophobia-byot', copy: { aerophobiaByotPrefill: 'BYOT help please' }, expected: 'BYOT help please' },
    { subject: 'aerophobia-track', copy: { aerophobiaTrackPrefill: 'Track info please' }, expected: 'Track info please' },
    { subject: 'aerophobia-byot', copy: null, expected: null },
    { subject: 'aerophobia-track', copy: { aerophobiaTrackPrefill: '' }, expected: null },
  ])('handles $subject with copy=$copy cleanly', async ({ subject, copy, expected }) => {
    hookHarness.reset();
    hookHarness.active = true;

    const scrollIntoView = vi.fn();
    vi.stubGlobal('window', {
      location: { search: `?subject=${subject}` },
      matchMedia: () => ({ matches: true }),
    });
    vi.stubGlobal('document', {
      getElementById: () => ({ scrollIntoView }),
    });
    vi.doMock('react', async () => wrapReactWithHookHarness(await vi.importActual<typeof import('react')>('react')));
    vi.doMock('@/lib/i18n/use-namespace-copy', () => ({
      fetchNamespaceCopy: vi.fn().mockResolvedValue(copy),
    }));

    const { LanguageProvider } = await import('@/lib/i18n/language-context');
    const { useContactUrlPrefill } = await import('@/components/contact/use-contact-url-prefill');
    const setFormData = vi.fn();
    const Probe = () => {
      useContactUrlPrefill(setFormData);
      return null;
    };

    hookHarness.beginRender();
    renderToStaticMarkup(
      React.createElement(LanguageProvider, {
        initialLanguage: 'en',
        initialBundle: { t: translations.en, promo45: PROMO_45_TRANSLATIONS.en, missionAddons: MISSION_ADDONS_TRANSLATIONS.en },
        children: React.createElement(Probe),
      })
    );
    hookHarness.flushChangedEffects();
    await new Promise((r) => setTimeout(r, 0));

    if (expected === null) {
      expect(setFormData).not.toHaveBeenCalled();
      expect(scrollIntoView).not.toHaveBeenCalled();
    } else {
      expect(setFormData).toHaveBeenCalledTimes(1);
      const updater = setFormData.mock.calls[0]![0] as (prev: { subject: string; message: string }) => {
        subject: string;
        message: string;
      };
      expect(updater({ subject: '', message: '' })).toEqual({
        subject: 'Aerophobia & CBT Consultation',
        message: expected,
      });
      expect(scrollIntoView).toHaveBeenCalledTimes(1);
    }
  });
});

describe('Wave C — shared email helper & route-picker error copy hygiene', () => {
  it('validates basic emails cleanly with RFC-5321 length cap', () => {
    expect(isBasicEmailAddress('pilot@example.com')).toBe(true);
    expect(isBasicEmailAddress('  pilot@example.com  ')).toBe(true);
    expect(isBasicEmailAddress('')).toBe(false);
    expect(isBasicEmailAddress('not-an-email')).toBe(false);
    expect(isBasicEmailAddress(`${'a'.repeat(250)}@b.co`)).toBe(false);
  });

  it('keeps INCLUDED_TRIO_PICKER_COPY.loadError clean across all 7 locales', () => {
    for (const lang of ALL_LANGUAGES) {
      const value = INCLUDED_TRIO_PICKER_COPY[lang].loadError;
      expect(value.trim().length, `${lang}: empty`).toBeGreaterThan(0);
      expect(value, `${lang}: wix leak`).not.toMatch(/\bwix\b/i);
      expect(value, `${lang}: Eastern Arabic-Indic digit`).not.toMatch(/[\u0660-\u0669]/);
      for (const { pattern, name } of FORBIDDEN_SCRIPTS[lang]) {
        expect(pattern.test(value), `${lang}: ${name}`).toBe(false);
      }
    }
  });
});
