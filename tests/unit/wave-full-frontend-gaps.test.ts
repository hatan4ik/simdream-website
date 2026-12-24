import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { CONTACT_COPY_HE } from '@/components/contact/contact-copy-he';
import { translations } from '@/lib/i18n/translations';
import { findEl, getReactHookHarness, wrapReactWithHookHarness, type TestReactElement } from './_support/react-hook-harness';

const hookHarness = getReactHookHarness();

afterEach(() => {
  hookHarness.reset();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  vi.doUnmock('react');
  vi.doUnmock('@/lib/i18n/language-context');
  vi.doUnmock('@/lib/i18n/use-namespace-copy');
  vi.doUnmock('@/components/layout/navbar/use-localized-internal-href');
  vi.doUnmock('next/headers');
  vi.doUnmock('@/lib/security/throttle');
  vi.doUnmock('@/lib/seo/request-locale');
  vi.doUnmock('@/lib/wix/gift-certificate-redeem-route');
  vi.resetModules();
});

describe('Wave Full PR B — frontend & redeem edge gaps', () => {
  it('ArrivalRoutePlanner switches walking -> transit when clearing customOrigin on a >2km preset', async () => {
    hookHarness.reset();
    hookHarness.active = true;
    vi.doMock('react', async () => wrapReactWithHookHarness(await vi.importActual<typeof import('react')>('react')));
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

    // 1) Select >2km preset (ben-gurion-llbg, 14.5 km)
    let tree = renderPlanner();
    const bgnPreset = findEl(
      tree,
      (el) => el.type === 'button' && JSON.stringify(el.props?.children ?? '').includes('Ben Gurion')
    );
    expect(bgnPreset, 'Ben Gurion preset button').toBeTruthy();
    (bgnPreset!.props!.onClick as () => void)();

    // 2) Type a custom origin so walking mode becomes enabled, then switch to walking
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

    // 3) Clearing customOrigin while activeDistanceKm > 2 && travelMode === 'walking' must flip back to transit
    const clearInput = findEl(tree, (el) => el.type === 'input' && el.props?.id === 'custom-origin-input');
    (clearInput!.props!.onChange as (e: { target: { value: string } }) => void)({ target: { value: '   ' } });

    tree = renderPlanner();
    expect(getModeButton(tree, CONTACT_COPY_HE.modes.transit)?.props?.['aria-pressed']).toBe(true);
    expect(getModeButton(tree, CONTACT_COPY_HE.modes.walking)?.props?.['aria-pressed']).toBe(false);
    expect(getModeButton(tree, CONTACT_COPY_HE.modes.walking)?.props?.disabled).toBe(true);

    const mapsLink = findEl(tree, (el) => el.type === 'a' && String(el.props?.href ?? '').includes('travelmode='));
    expect(mapsLink?.props?.href).toContain('travelmode=transit');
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
});
