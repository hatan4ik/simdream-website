import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { CONTACT_COPY_HE } from '@/components/contact/contact-copy-he';
import { INCLUDED_TRIO_PICKER_COPY } from '@/lib/booking/client/included-trio-picker-copy';
import { MISSION_ADDONS_TRANSLATIONS, PROMO_45_TRANSLATIONS, translations } from '@/lib/i18n/translations';
import { isBasicEmailAddress } from '@/lib/utils';
import { stubFetchRoutes, stubFetchSequence } from './_support/fetch-stub';
import { ALL_LANGUAGES, findCopyHygieneViolations } from './_support/i18n-helpers';
import { findEl, withMockedReact, type TestReactElement } from './_support/react-hook-harness';

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  vi.doUnmock('next/headers');
  vi.doUnmock('@/lib/security/throttle');
  vi.doUnmock('@/lib/seo/request-locale');
  vi.doUnmock('@/lib/wix/gift-certificate-redeem-route');
  vi.doUnmock('@/lib/i18n/use-namespace-copy');
  vi.resetModules();
});

describe('Frontend, redeem & namespace loader edge gaps', () => {
  it('ArrivalRoutePlanner switches walking -> transit when clearing customOrigin on a >2km preset', async () => {
    await withMockedReact(async ({ harness: hookHarness }) => {
      vi.doMock('@/lib/i18n/language-context', () => ({ useLanguage: () => ({ t: translations.en, language: 'en' }) }));
      vi.doMock('@/lib/i18n/use-namespace-copy', () => ({ useNamespaceCopy: () => CONTACT_COPY_HE }));
      vi.doMock('@/components/layout/navbar/use-localized-internal-href', () => ({ useLocalizedInternalHref: () => (p: string) => `/en${p}` }));

      const { ArrivalRoutePlanner } = await import('@/components/contact/ArrivalRoutePlanner');
      const renderPlanner = () => {
        hookHarness.beginRender();
        return ArrivalRoutePlanner({ initialLanguage: 'en', initialCopy: CONTACT_COPY_HE });
      };
      const getModeButton = (tree: unknown, label: string) =>
        findEl(tree, (el) => el.type === 'button' && JSON.stringify(el.props?.children ?? '').includes(label));

      let tree = renderPlanner();
      const bgnPreset = findEl(
        tree,
        (el) => el.type === 'button' && JSON.stringify(el.props?.children ?? '').includes('Ben Gurion')
      );
      expect(bgnPreset, 'Ben Gurion preset button').toBeTruthy();
      (bgnPreset!.props!.onClick as () => void)();

      tree = renderPlanner();
      const originInput = findEl(tree, (el) => el.type === 'input' && el.props?.id === 'custom-origin-input');
      expect(originInput, 'customOrigin input').toBeTruthy();
      (originInput!.props!.onChange as (e: { target: { value: string } }) => void)({ target: { value: 'Azrieli Center' } });

      tree = renderPlanner();
      const walkingBtn = getModeButton(tree, CONTACT_COPY_HE.modes.walking);
      expect(walkingBtn?.props?.disabled).toBe(false);
      (walkingBtn!.props!.onClick as () => void)();

      tree = renderPlanner();
      expect(getModeButton(tree, CONTACT_COPY_HE.modes.walking)?.props?.['aria-pressed']).toBe(true);

      const clearInput = findEl(tree, (el) => el.type === 'input' && el.props?.id === 'custom-origin-input');
      (clearInput!.props!.onChange as (e: { target: { value: string } }) => void)({ target: { value: '   ' } });

      tree = renderPlanner();
      expect(getModeButton(tree, CONTACT_COPY_HE.modes.transit)?.props?.['aria-pressed']).toBe(true);
      expect(getModeButton(tree, CONTACT_COPY_HE.modes.walking)?.props?.['aria-pressed']).toBe(false);
      expect(getModeButton(tree, CONTACT_COPY_HE.modes.walking)?.props?.disabled).toBe(true);

      const mapsLink = findEl(tree, (el) => el.type === 'a' && String(el.props?.href ?? '').includes('travelmode='));
      expect(mapsLink?.props?.href).toContain('travelmode=transit');
    }, {
      unmock: [
        '@/lib/i18n/language-context',
        '@/lib/i18n/use-namespace-copy',
        '@/components/layout/navbar/use-localized-internal-href',
      ],
    });
  });

  it('GiftCertificateRedeemPage renders unavailableTitle and retryHref to /r/SDGC-60-DOWN when resolution is unavailable', async () => {
    vi.doMock('next/headers', () => ({ headers: async () => new Headers() }));
    vi.doMock('@/lib/security/throttle', () => ({ checkRateLimitScope: async () => ({ allowed: true }) }));
    vi.doMock('@/lib/seo/request-locale', () => ({ resolveRequestLanguage: async () => 'en' }));
    vi.doMock('@/lib/wix/gift-certificate-redeem-route', () => ({
      resolveGiftCertificateRedeemRedirect: async () => ({ action: 'unavailable', code: 'SDGC-60-DOWN' }),
    }));

    const { default: GiftCertificateRedeemPage } = await import('@/app/(public)/r/[code]/page');
    const element = (await GiftCertificateRedeemPage({ params: Promise.resolve({ code: 'SDGC-60-DOWN' }) })) as TestReactElement;
    const html = renderToStaticMarkup(element as React.ReactElement);

    expect(html).toContain('Verification Temporarily Unavailable');
    expect(html).toContain('SDGC-60-DOWN');
    expect(html).toContain('href="/en/r/SDGC-60-DOWN"');
    expect(html).toContain('Try Again');
  });

  it('does not retry namespace fetch on 404, retries once on 503, and passes a timeout signal', async () => {
    const nsMod = await import('@/lib/i18n/use-namespace-copy');
    nsMod.setNamespaceFallbackForTests(null);

    const fetch404 = stubFetchRoutes([], () => new Response('not found', { status: 404 }));
    expect(await nsMod.fetchNamespaceCopy('contact', 'fr')).toBeNull();
    expect(fetch404.spy).toHaveBeenCalledTimes(1);
    expect(fetch404.calls[0]?.init?.signal).toBeInstanceOf(AbortSignal);

    const fetch503 = stubFetchSequence([
      new Response('unavailable', { status: 503 }),
      new Response(JSON.stringify({ ok: true }), { status: 200 }),
    ]);
    expect(await nsMod.fetchNamespaceCopy('contact', 'es')).toEqual({ ok: true });
    expect(fetch503.spy).toHaveBeenCalledTimes(2);
  });

  it('deduplicates concurrent client JSON cache calls, retries once on TimeoutError, and skips retry on 4xx', async () => {
    const { createClientJsonInflightCache } = await import('@/lib/i18n/client-json-cache');
    const cache = createClientJsonInflightCache();

    let resolveFirst!: (res: Response) => void;
    const inflight = stubFetchSequence([() => new Promise<Response>((resolve) => { resolveFirst = resolve; })]);
    const p1 = cache.getOrFetch<{ v: number }>('k1', '/data/test.json', { retry: true, timeoutMs: 500 });
    const p2 = cache.getOrFetch<{ v: number }>('k1', '/data/test.json', { retry: true, timeoutMs: 500 });
    expect(inflight.spy).toHaveBeenCalledTimes(1);
    resolveFirst(new Response(JSON.stringify({ v: 1 }), { status: 200 }));
    expect(await Promise.all([p1, p2])).toEqual([{ v: 1 }, { v: 1 }]);

    const retryStub = stubFetchSequence([
      new DOMException('timed out', 'TimeoutError'),
      new Response(JSON.stringify({ v: 2 }), { status: 200 }),
    ]);
    expect(await cache.getOrFetch<{ v: number }>('k2', '/data/retry.json', { retry: true, timeoutMs: 500 })).toEqual({ v: 2 });
    expect(retryStub.spy).toHaveBeenCalledTimes(2);

    const notFoundStub = stubFetchSequence([new Response('not found', { status: 404 })]);
    expect(await cache.getOrFetch<{ v: number }>('k3', '/data/404.json', { retry: true, timeoutMs: 500 })).toBeNull();
    expect(notFoundStub.spy).toHaveBeenCalledTimes(1);
  });

  it.each([
    { subject: 'aerophobia-byot', copy: { aerophobiaByotPrefill: 'BYOT help please' }, expected: 'BYOT help please' },
    { subject: 'aerophobia-track', copy: { aerophobiaTrackPrefill: 'Track info please' }, expected: 'Track info please' },
    { subject: 'aerophobia-byot', copy: null, expected: null },
    { subject: 'aerophobia-track', copy: { aerophobiaTrackPrefill: '' }, expected: null },
  ])('useContactUrlPrefill handles $subject with copy=$copy cleanly', async ({ subject, copy, expected }) => {
    const scrollIntoView = vi.fn();
    vi.stubGlobal('window', { location: { search: `?subject=${subject}` }, matchMedia: () => ({ matches: true }) });
    vi.stubGlobal('document', { getElementById: () => ({ scrollIntoView }) });
    await withMockedReact(async ({ harness }) => {
      vi.doMock('@/lib/i18n/use-namespace-copy', () => ({ fetchNamespaceCopy: vi.fn().mockResolvedValue(copy) }));
      const { LanguageProvider } = await import('@/lib/i18n/language-context');
      const { useContactUrlPrefill } = await import('@/components/contact/use-contact-url-prefill');
      const setFormData = vi.fn();
      const Probe = () => { useContactUrlPrefill(setFormData); return null; };

      harness.beginRender();
      renderToStaticMarkup(
        React.createElement(LanguageProvider, {
          initialLanguage: 'en',
          initialBundle: { t: translations.en, promo45: PROMO_45_TRANSLATIONS.en, missionAddons: MISSION_ADDONS_TRANSLATIONS.en },
          children: React.createElement(Probe),
        })
      );
      harness.flushChangedEffects();
      await new Promise((r) => setTimeout(r, 0));

      if (expected === null) {
        expect(setFormData).not.toHaveBeenCalled();
        expect(scrollIntoView).not.toHaveBeenCalled();
      } else {
        expect(setFormData).toHaveBeenCalledTimes(1);
        const updater = setFormData.mock.calls[0]![0] as (prev: { subject: string; message: string }) => { subject: string; message: string };
        expect(updater({ subject: '', message: '' })).toEqual({ subject: 'Aerophobia & CBT Consultation', message: expected });
        expect(scrollIntoView).toHaveBeenCalledTimes(1);
      }
    }, { unmock: ['@/lib/i18n/use-namespace-copy'] });
  });

  it('validates basic emails cleanly and keeps INCLUDED_TRIO_PICKER_COPY.loadError clean across all 7 locales', () => {
    expect(isBasicEmailAddress('pilot@example.com')).toBe(true);
    expect(isBasicEmailAddress('  pilot@example.com  ')).toBe(true);
    expect(isBasicEmailAddress('')).toBe(false);
    expect(isBasicEmailAddress('not-an-email')).toBe(false);
    expect(isBasicEmailAddress(`${'a'.repeat(250)}@b.co`)).toBe(false);

    for (const lang of ALL_LANGUAGES) {
      const value = INCLUDED_TRIO_PICKER_COPY[lang].loadError;
      expect(value.trim().length, `${lang}: empty`).toBeGreaterThan(0);
      expect(findCopyHygieneViolations(lang, value), lang).toEqual([]);
    }
  });
});
