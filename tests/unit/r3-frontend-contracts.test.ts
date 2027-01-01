import { readFileSync } from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { BrandLogo } from '@/components/brand/BrandLogo';
import { PRO_COPY } from '@/components/pro/pro-copy';
import { ProTracksAndBridgeSection } from '@/components/pro/ProTracksAndBridgeSection';
import { VoucherDeliverySection } from '@/components/vouchers/VoucherDeliverySection';
import { GiftVouchersView } from '@/components/vouchers/GiftVouchersView';
import { WorkshopInquiryForm } from '@/components/workshops/WorkshopInquiryForm';
import { WorldTour80Section } from '@/components/world-tour/WorldTour80Section';
import { TRACK_CHECKOUT_UI_COPY } from '@/components/subscriptions/track-checkout-copy';
import { WORLD_TOUR_80_COPY } from '@/lib/data/world-tour-80-copy';
import { SUBSCRIPTION_PASSES_NAMESPACE_COPY } from '@/lib/data/subscription-passes-namespace';
import { getSubscriptionPassMetaFinancials, PRO_SUBSCRIPTION_PASSES_META } from '@/lib/data/subscription-passes-meta';
import { translations } from '@/lib/i18n/translations';
import { renderInLanguage } from './_support/i18n-helpers';
import { REPO_ROOT } from './_support/source';

vi.mock('next/image', () => ({
  default: (props: Record<string, unknown>) => React.createElement('img', props),
}));

vi.mock('react', async (importOriginal) => {
  const { wrapReactWithHookHarness } = await import('./_support/react-hook-harness');
  return wrapReactWithHookHarness(await importOriginal<typeof import('react')>());
});

vi.mock('@/lib/i18n/language-context', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/i18n/language-context')>();
  return {
    ...actual,
    useLanguage: () => actual.useLanguage(),
  };
});

import { getReactHookHarness } from './_support/react-hook-harness';

const THEME_BOOTSTRAP_SRC = readFileSync(path.join(REPO_ROOT, 'public/theme-bootstrap.js'), 'utf8');
const hookHarness = getReactHookHarness();

function runThemeBootstrap(
  storage: Record<string, string | null> | 'throw',
  opts: { prefersDark?: boolean; hour?: number } = {}
) {
  const attrs: Record<string, string> = {};
  const metas: Record<string, Record<string, string>> = {
    'meta[name="color-scheme"]': {},
    'meta[name="theme-color"]': {},
  };
  const sandbox = {
    localStorage: {
      getItem: (key: string) => {
        if (storage === 'throw') throw new Error('SecurityError');
        return storage[key] ?? null;
      },
    },
    window: {
      matchMedia: () => ({ matches: Boolean(opts.prefersDark) }),
    },
    Date: class {
      getHours() {
        return opts.hour ?? 12;
      }
    },
    document: {
      documentElement: {
        setAttribute: (k: string, v: string) => { attrs[k] = v; },
        removeAttribute: (k: string) => { delete attrs[k]; },
      },
      querySelector: (selector: string) =>
        metas[selector] ? { setAttribute: (k: string, v: string) => { metas[selector]![k] = v; } } : null,
    },
  };
  vm.runInNewContext(THEME_BOOTSTRAP_SRC, sandbox);
  return { attrs, colorScheme: metas['meta[name="color-scheme"]']!.content, themeColor: metas['meta[name="theme-color"]']!.content };
}

afterEach(() => {
  hookHarness.reset();
  vi.restoreAllMocks();
});

describe('public/theme-bootstrap.js pre-paint contracts', () => {
  it.each([
    [{ simdream_ui_theme: null, simdream_cockpit_tone: null }, { prefersDark: false, hour: 12 }, { 'data-ui': 'brand', 'data-look': 'studio' }, 'light', '#ffffff'],
    [{ simdream_ui_theme: null, simdream_cockpit_tone: null }, { prefersDark: true, hour: 12 }, { 'data-ui': 'cockpit', 'data-cockpit-tone': 'squadron' }, 'dark', '#102547'],
    [{ simdream_ui_theme: null, simdream_cockpit_tone: null }, { prefersDark: false, hour: 21 }, { 'data-ui': 'cockpit', 'data-cockpit-tone': 'squadron' }, 'dark', '#102547'],
    [{ simdream_ui_theme: null, simdream_cockpit_tone: null }, { prefersDark: false, hour: 4 }, { 'data-ui': 'cockpit', 'data-cockpit-tone': 'squadron' }, 'dark', '#102547'],
    [{ simdream_ui_theme: 'brand', simdream_cockpit_tone: 'cobalt' }, { prefersDark: true, hour: 22 }, { 'data-ui': 'brand' }, 'light', '#f8fafc'],
    [{ simdream_ui_theme: 'studio', simdream_cockpit_tone: null }, { prefersDark: true, hour: 22 }, { 'data-ui': 'brand', 'data-look': 'studio' }, 'light', '#ffffff'],
    [{ simdream_ui_theme: 'cockpit', simdream_cockpit_tone: null }, { prefersDark: false, hour: 12 }, { 'data-ui': 'cockpit', 'data-cockpit-tone': 'squadron' }, 'dark', '#102547'],
    [{ simdream_ui_theme: 'cockpit', simdream_cockpit_tone: 'classic' }, { prefersDark: false, hour: 12 }, { 'data-ui': 'cockpit', 'data-cockpit-tone': 'squadron' }, 'dark', '#102547'],
    [{ simdream_ui_theme: 'cockpit', simdream_cockpit_tone: 'cobalt' }, { prefersDark: false, hour: 12 }, { 'data-ui': 'cockpit', 'data-cockpit-tone': 'cobalt' }, 'dark', '#0C1A33'],
    [{ simdream_ui_theme: 'cockpit', simdream_cockpit_tone: 'squadron' }, { prefersDark: false, hour: 12 }, { 'data-ui': 'cockpit', 'data-cockpit-tone': 'squadron' }, 'dark', '#102547'],
    [{ simdream_ui_theme: 'cockpit', simdream_cockpit_tone: 'invalid' }, { prefersDark: false, hour: 12 }, { 'data-ui': 'cockpit', 'data-cockpit-tone': 'squadron' }, 'dark', '#102547'],
  ])('applies attributes and meta tags for %j (%j)', (storage, opts, expectedAttrs, expectedScheme, expectedColor) => {
    const result = runThemeBootstrap(storage, opts);
    expect(result.attrs).toEqual(expectedAttrs);
    expect(result.colorScheme).toBe(expectedScheme);
    expect(result.themeColor).toBe(expectedColor);
  });

  it('swallows localStorage exceptions without crashing', () => {
    expect(runThemeBootstrap('throw').attrs).toEqual({});
  });

  it('restores non-default saved accessibility preferences pre-paint and ignores corrupt JSON', () => {
    const applied = runThemeBootstrap(
      {
        simdream_ui_theme: 'studio',
        simdream_a11y_prefs: JSON.stringify({
          textScale: 'lg',
          contrast: 'high',
          reduceMotion: true,
          underlineLinks: false,
          readableSpacing: true,
          focusHighlight: true,
        }),
      },
      { prefersDark: false, hour: 12 }
    );
    expect(applied.attrs).toEqual({
      'data-ui': 'brand',
      'data-look': 'studio',
      'data-a11y-text': 'lg',
      'data-a11y-contrast': 'high',
      'data-a11y-motion': 'reduce',
      'data-a11y-spacing': 'wide',
      'data-a11y-focus': 'strong',
    });

    const corrupt = runThemeBootstrap(
      { simdream_ui_theme: 'studio', simdream_a11y_prefs: '{invalid' },
      { prefersDark: false, hour: 12 }
    );
    expect(corrupt.attrs).toEqual({ 'data-ui': 'brand', 'data-look': 'studio' });
  });
});

describe('BrandLogo & chrome loading contracts', () => {
  it('renders official simdream-logo.webp at 540x74 with optional loading="eager"', () => {
    const defaultHtml = renderToStaticMarkup(React.createElement(BrandLogo));
    expect(defaultHtml).toContain('src="/brand/simdream-logo.webp"');
    expect(defaultHtml).toContain('width="540"');
    expect(defaultHtml).toContain('height="74"');
    expect(defaultHtml).not.toContain('loading="eager"');

    const eagerHtml = renderToStaticMarkup(React.createElement(BrandLogo, { loading: 'eager' }));
    expect(eagerHtml).toContain('loading="eager"');

    const navbarSrc = readFileSync(path.join(REPO_ROOT, 'components/layout/Navbar.tsx'), 'utf8');
    const footerSrc = readFileSync(path.join(REPO_ROOT, 'components/layout/Footer.tsx'), 'utf8');
    expect(navbarSrc).toContain('<BrandLogo loading="eager"');
    expect(footerSrc).toContain('<BrandLogo className="h-7 w-auto" />');
  });
});

describe('/gifts sticky bar & RTL input padding contracts', () => {
  it('omits double safe-area bottom padding and shows localized Gift Card title in card mode', () => {
    hookHarness.active = true;
    hookHarness.states.set(0, 'card');
    const html = renderInLanguage('en', React.createElement(GiftVouchersView));
    const stickyMatch = /data-testid="gift-sticky-bar"[\s\S]*?<\/div>/.exec(html)?.[0] ?? '';
    expect(stickyMatch).toBeTruthy();
    expect(stickyMatch).not.toContain('pb-[max(');
    expect(stickyMatch).toContain(translations.en.vouchers.cardOptionTitle);
    expect(stickyMatch).not.toContain(translations.en.vouchers.giftTeaserBadge);
  });

  it('sets symmetrical rtl:ps-4 rtl:pe-10 on dir="ltr" recipient email input', () => {
    const html = renderInLanguage(
      'he',
      React.createElement(VoucherDeliverySection, {
        deliveryMethod: 'direct',
        onSelectDeliveryMethod: vi.fn(),
        recipientName: '',
        onRecipientNameChange: vi.fn(),
        recipientEmail: '',
        onRecipientEmailChange: vi.fn(),
        recipientEmailError: null,
        onRecipientEmailBlur: vi.fn(),
        senderEmail: '',
        onFieldBlur: vi.fn(),
      })
    );
    expect(html).toContain('ps-10 pe-4 rtl:ps-4 rtl:pe-10');
  });
});

describe('WorkshopInquiryForm contracts', () => {
  it('renders RTL padding on email/phone, aria-hidden icons, bdi on success email, and preserves dirty message on prefill', () => {
    // 1. Default form HTML
    const formHtml = renderInLanguage('he', React.createElement(WorkshopInquiryForm));
    expect((formHtml.match(/ps-10 pe-4 rtl:ps-4 rtl:pe-10/g) ?? []).length).toBe(2);

    // 2. Error banner icon is aria-hidden
    hookHarness.active = true;
    hookHarness.beginRender();
    hookHarness.states.set(3, 'Server error');
    const errHtml = renderInLanguage('en', React.createElement(WorkshopInquiryForm));
    expect(errHtml).toMatch(/role="alert"[\s\S]*?aria-hidden="true"/);

    // 3. Success banner wraps email in <bdi dir="ltr"> with aria-hidden check icon
    hookHarness.reset();
    hookHarness.active = true;
    hookHarness.states.set(0, {
      companyName: 'SimTest',
      contactName: 'Noa',
      email: 'noa@example.com',
      phone: '050-123-4567',
      teamSize: '10',
      targetDate: '',
      primaryGoal: 'high_stress_decision_making',
      message: '',
      website: '',
    });
    hookHarness.states.set(2, true);
    const successHtml = renderInLanguage('he', React.createElement(WorkshopInquiryForm));
    expect(successHtml).toContain('<bdi dir="ltr">noa@example.com</bdi>');
    expect(successHtml).toMatch(/role="status"[\s\S]*?aria-hidden="true"/);

    // 4. selectedFormat prefill updates untouched message, preserves custom dirty message
    hookHarness.reset();
    hookHarness.active = true;
    const renderForm = (selectedFormat: 'half-day' | 'full-day', selectionKey: number) => {
      hookHarness.beginRender();
      renderInLanguage('en', React.createElement(WorkshopInquiryForm as React.FC<{ selectedFormat?: 'half-day' | 'full-day'; selectionKey?: number }>, { selectedFormat, selectionKey }));
      hookHarness.flushChangedEffects();
      return hookHarness.states.get(0) as { teamSize: string; message: string };
    };
    const enWorkshops = translations.en.workshops;
    expect(renderForm('half-day', 1)).toMatchObject({
      teamSize: '10',
      message: `${enWorkshops.mod1Title} (${enWorkshops.mod1Badge})`,
    });
    // Switching format when still matching auto-prefill updates it
    expect(renderForm('full-day', 2)).toMatchObject({
      teamSize: '12',
      message: `${enWorkshops.mod2Title} (${enWorkshops.mod2Badge})`,
    });
    // Once the user edits message, subsequent format selection updates teamSize but preserves message
    const current = hookHarness.states.get(0) as Record<string, string>;
    hookHarness.states.set(0, { ...current, message: 'Custom team notes' });
    expect(renderForm('half-day', 3)).toMatchObject({
      teamSize: '10',
      message: 'Custom team notes',
    });
  });
});

describe('PRO Russian plural & WorldTour80 localized minutes contracts', () => {
  it('uses PRO_COPY.ru.proTracksSessionsFewLabel for 3-session Russian PRO tracks', () => {
    const proTracks = PRO_SUBSCRIPTION_PASSES_META.map((sourcePass) => ({
      sourcePass,
      localizedCopy: SUBSCRIPTION_PASSES_NAMESPACE_COPY.ru.passes[sourcePass.id],
      financials: getSubscriptionPassMetaFinancials(sourcePass),
      baseDiscountPercent: 10,
    }));
    const html = renderInLanguage(
      'ru',
      React.createElement(ProTracksAndBridgeSection, {
        copy: PRO_COPY.ru,
        checkoutCopy: TRACK_CHECKOUT_UI_COPY.ru,
        language: 'ru',
        isRTL: false,
        localHref: (p) => `/ru${p}`,
        proTracks,
        pendingPassId: null,
        consent: { id: 'c', checked: false, error: '', setRules: vi.fn(), validate: () => null },
        onBuyTrack: vi.fn(),
      })
    );
    expect(html).toContain(PRO_COPY.ru.proTracksSessionsFewLabel!);
  });

  it('renders localized minutes unit on WorldTour80Section instead of hardcoded "m"', () => {
    for (const lang of ['en', 'he', 'ru'] as const) {
      const html = renderInLanguage(
        lang,
        React.createElement(WorldTour80Section, {
          language: lang,
          initialLanguage: lang,
          initialCopy: WORLD_TOUR_80_COPY[lang],
          initialPassesCopy: SUBSCRIPTION_PASSES_NAMESPACE_COPY[lang],
          isRTL: lang === 'he',
          localHref: (p) => `/${lang}${p}`,
          pendingPassId: null,
          onSelectTrack: vi.fn(),
        })
      );
      expect(html).toContain(`120 ${translations[lang].booking.minutesShort}`);
      expect(html).not.toContain('>120m<');
    }
  });
});
