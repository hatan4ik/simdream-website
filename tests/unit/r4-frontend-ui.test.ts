import { readFileSync } from 'node:fs';
import path from 'node:path';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ExperiencesCategoryBar } from '@/components/experiences/ExperiencesCategoryBar';
import { HomeFeaturedPackages } from '@/components/home/HomeFeaturedPackages';
import { DesktopNavPanel } from '@/components/layout/navbar/DesktopNavPanel';
import { buildNavigationGroups } from '@/components/layout/navbar/navigation-model';
import { MemberVouchersTracker } from '@/components/crew-club/MemberVouchersTracker';
import { MemberVoucherConverter } from '@/components/crew-club/MemberVoucherConverter';
import { WingmanInviteComposer } from '@/components/crew-club/WingmanInviteComposer';
import { BoardingPassCertificate } from '@/components/vouchers/BoardingPassCertificate';
import { GiftDesignSwatchGroup } from '@/components/vouchers/GiftDesignSwatchGroup';
import { getWorldTourNavLabel, getWorldTourQuickJumpLabels } from '@/lib/data/world-tour-nav-label';
import { LanguageProvider } from '@/lib/i18n/language-context';
import { OPENS_IN_NEW_TAB_LABELS } from '@/lib/i18n/opens-in-new-tab';
import { translations, type Language } from '@/lib/i18n/translations';
import { getCrewClubNavLabel } from '@/lib/loyalty/nav-label';
import { CREW_CLUB_PHASE2_COPY_HE } from '@/lib/loyalty/phase2-copy/he';
import { getOffersNavLabel } from '@/lib/offers/nav-label';
import { ALL_LANGUAGES } from './_support/i18n-helpers';
import { stubFetchRoutes, stubFetchSequence } from './_support/fetch-stub';
import { findEl, getReactHookHarness, wrapReactWithHookHarness } from './_support/react-hook-harness';
import { REPO_ROOT } from './_support/source';

const hookHarness = getReactHookHarness();

function renderInLanguage(language: Language, element: React.ReactElement): string {
  return renderToStaticMarkup(
    React.createElement(LanguageProvider, { initialLanguage: language, children: element })
  );
}

afterEach(() => {
  hookHarness.reset();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  vi.doUnmock('react');
  vi.resetModules();
});

describe('globals.css navbar allowlist & daylight swatch ring contrast', () => {
  it('scopes the unified navbar chrome rule strictly to nav[data-site-navbar]', () => {
    const css = readFileSync(path.join(REPO_ROOT, 'app', 'globals.css'), 'utf8');
    expect(css).toContain('nav[data-site-navbar]');
    expect(css).not.toContain('nav:not([data-dashboard-nav])');
    expect(css).toMatch(/html\[data-ui="brand"\]\s+\[data-gift-swatch-selected\]\s*\{\s*--tw-ring-color:\s*var\(--color-sky-700\);/);
  });
});

describe('getWorldTourQuickJumpLabels', () => {
  it.each(ALL_LANGUAGES)('returns non-empty localized labels for %s', (language) => {
    const labels = getWorldTourQuickJumpLabels(language);
    expect(labels.worldRoutes.trim().length).toBeGreaterThan(0);
    expect(labels.worldTour.trim().length).toBeGreaterThan(0);
    expect(labels.charityRelay.trim().length).toBeGreaterThan(0);
  });

  it('falls back to English for an unknown locale', () => {
    expect(getWorldTourQuickJumpLabels('zz' as Language)).toEqual(getWorldTourQuickJumpLabels('en'));
  });
});

describe('ExperiencesCategoryBar', () => {
  const categories = [
    { id: 'all', label: 'All' },
    { id: 'recreational', label: 'Recreational' },
    { id: 'world-tour', label: '80-Day World Tour' },
  ] as const;

  it('marks active pill with aria-pressed, toggles quick-jump nav, and invokes onSelectCategory', () => {
    const onSelect = vi.fn();
    const withJump = ExperiencesCategoryBar({
      language: 'en',
      categories,
      selectedCategory: 'recreational',
      showQuickJump: true,
      onSelectCategory: onSelect,
    });
    const htmlWithJump = renderToStaticMarkup(withJump);
    expect(htmlWithJump).toContain('data-experiences-quick-jump');
    expect(htmlWithJump).toContain('focus-visible:ring-2');
    expect(htmlWithJump).toMatch(/data-experiences-category="recreational"[^>]*aria-pressed="true"/);
    expect(htmlWithJump).toMatch(/data-experiences-category="world-tour"[^>]*aria-pressed="false"/);

    const tourBtn = findEl(withJump, (el) => el.props?.['data-experiences-category'] === 'world-tour');
    expect(tourBtn).not.toBeNull();
    (tourBtn!.props!.onClick as () => void)();
    expect(onSelect).toHaveBeenCalledWith('world-tour');

    const htmlWithoutJump = renderToStaticMarkup(
      ExperiencesCategoryBar({
        language: 'en',
        categories,
        selectedCategory: 'world-tour',
        showQuickJump: false,
        onSelectCategory: onSelect,
      })
    );
    expect(htmlWithoutJump).not.toContain('data-experiences-quick-jump');
  });
});

describe('HomeFeaturedPackages category links', () => {
  it('links to /experiences?category=recreational and /experiences?category=world-tour', () => {
    const html = renderInLanguage('en', React.createElement(HomeFeaturedPackages));
    expect(html).toContain('href="/experiences?category=recreational"');
    expect(html).toContain('href="/experiences?category=world-tour"');
  });
});

describe('G201 opensNewTab hints & bidi polish', () => {
  it('includes opensNewTab inside MemberVouchersTracker WhatsApp aria-label and isolates sender name vs email', () => {
    const html = renderInLanguage(
      'he',
      React.createElement(MemberVouchersTracker, {
        language: 'he',
        memberEmail: 'pilot@example.com',
        vouchers: [{ id: 'v1', code: 'CREW-100', amountIls: 100, scope: 'flight', status: 'ACTIVE' }],
        giftCards: [
          {
            id: 'gc1',
            codeSuffix: '1234',
            initialValueIls: 500,
            balanceIls: 500,
            recipientEmail: 'pilot@example.com',
            senderName: 'נועם לוי',
            senderEmail: 'noam@example.com',
          },
          {
            id: 'gc2',
            codeSuffix: '5678',
            initialValueIls: 300,
            balanceIls: 300,
            recipientEmail: 'pilot@example.com',
            senderEmail: 'gift@example.com',
          },
        ],
      })
    );
    expect(html).toContain(`CREW-100, ${OPENS_IN_NEW_TAB_LABELS.he}`);
    expect(html).toContain('<bdi class="text-slate-300">נועם לוי</bdi>');
    expect(html).toContain('<bdi dir="ltr" class="text-slate-300">gift@example.com</bdi>');
  });

  it('appends sr-only opensNewTab hint to WingmanInviteComposer WhatsApp action', () => {
    const html = renderInLanguage(
      'en',
      React.createElement(WingmanInviteComposer, {
        language: 'en',
        shareUrl: 'https://simdream.co.il/?ref=abc',
        friendDiscountIls: 50,
      })
    );
    expect(html).toContain(`(${OPENS_IN_NEW_TAB_LABELS.en})`);
  });

  it('appends sr-only opensNewTab hint and aria-current="page" in DesktopNavPanel', () => {
    const groups = buildNavigationGroups(
      translations.en,
      getOffersNavLabel('en'),
      getCrewClubNavLabel('en'),
      getWorldTourNavLabel('en')
    );
    const baseMenu = {
      panelId: (id: string) => `panel-${id}`,
      registerTrigger: () => () => undefined,
      hoverTrigger: () => undefined,
      clickTrigger: () => undefined,
      onTriggerKeyDown: () => undefined,
      onPanelKeyDown: () => undefined,
      close: () => undefined,
      dismiss: () => undefined,
      onPointerExit: () => undefined,
    };

    const socialHtml = renderInLanguage(
      'en',
      React.createElement(DesktopNavPanel, {
        groups,
        pathname: '/',
        search: '',
        menu: { ...baseMenu, activeId: 'social' },
      })
    );
    expect(socialHtml).toContain(`(${OPENS_IN_NEW_TAB_LABELS.en})`);

    const expHtml = renderInLanguage(
      'en',
      React.createElement(DesktopNavPanel, {
        groups,
        pathname: '/experiences',
        search: 'category=world-tour',
        menu: { ...baseMenu, activeId: 'experiences' },
      })
    );
    expect(expHtml).toMatch(/<a[^>]*aria-current="page"[^>]*href="\/experiences\?category=world-tour"/);
    expect(expHtml).not.toMatch(/<a[^>]*aria-current="page"[^>]*href="\/experiences"/);
  });
});

describe('MemberSocialFollowCard handleClaim behavior', () => {
  async function loadCardWithHooks() {
    hookHarness.reset();
    hookHarness.active = true;
    vi.doMock('react', async () => wrapReactWithHookHarness(await vi.importActual<typeof import('react')>('react')));
    const mod = await import('@/components/crew-club/MemberSocialFollowCard');
    return mod.MemberSocialFollowCard;
  }

  function renderCard(
    Card: (props: React.ComponentProps<typeof import('@/components/crew-club/MemberSocialFollowCard').MemberSocialFollowCard>) => React.ReactElement,
    props: Partial<React.ComponentProps<typeof import('@/components/crew-club/MemberSocialFollowCard').MemberSocialFollowCard>> = {}
  ) {
    hookHarness.beginRender();
    return Card({
      language: 'he',
      transactions: [],
      getAuthHeaders: async () => ({ Authorization: 'Bearer tok' }),
      onSocialClaimed: vi.fn(),
      ...props,
    });
  }

  it('opens channel, handles popup blocker fallback, announces claimed status, and exposes opensNewTab + 44px touch target', async () => {
    const Card = await loadCardWithHooks();
    const openSpy = vi.fn(() => null);
    vi.stubGlobal('window', { open: openSpy });
    const fetchStub = stubFetchRoutes([], () => Response.json({ balanceIls: 15, pointsAwarded: 50 }));
    const onSocialClaimed = vi.fn();

    const initial = renderCard(Card, { onSocialClaimed });
    const initialHtml = renderToStaticMarkup(initial as React.ReactElement);
    expect(initialHtml).toContain(`(${OPENS_IN_NEW_TAB_LABELS.he})`);
    expect(initialHtml).toContain('min-h-[44px]');
    expect(initialHtml).toContain('role="status"');

    const igBtn = findEl(initial, (el) => el.props?.['data-crew-social-channel'] === 'instagram');
    expect(igBtn).not.toBeNull();
    (igBtn!.props!.onClick as () => void)();

    expect(openSpy).toHaveBeenCalledWith(expect.stringContaining('instagram.com'), '_blank', 'noopener,noreferrer');
    await vi.waitFor(() => {
      expect(fetchStub.spy).toHaveBeenCalledWith('/api/loyalty/claim-social', expect.objectContaining({ method: 'POST' }));
      expect(onSocialClaimed).toHaveBeenCalledWith('instagram', 15, 50);
    });

    const afterHtml = renderToStaticMarkup(renderCard(Card, { onSocialClaimed }) as React.ReactElement);
    expect(afterHtml).toContain('data-crew-social-popup-fallback="instagram"');
    expect(afterHtml).toContain(`Instagram: ${CREW_CLUB_PHASE2_COPY_HE.socialClaim.claimedBadge}`);
  });

  it('calls onUnauthorized on 401 and displays role="alert" on server or network error', async () => {
    const Card = await loadCardWithHooks();
    vi.stubGlobal('window', { open: vi.fn(() => ({})) });
    const onUnauthorized = vi.fn();
    stubFetchSequence([
      new Response('unauth', { status: 401 }),
      new Response('server error', { status: 500 }),
      new Error('offline'),
    ]);

    const el = renderCard(Card, { onUnauthorized });
    const igBtn = findEl(el, (node) => node.props?.['data-crew-social-channel'] === 'instagram');
    (igBtn!.props!.onClick as () => void)();
    await vi.waitFor(() => expect(onUnauthorized).toHaveBeenCalledTimes(1));

    const el2 = renderCard(Card, { onUnauthorized });
    (findEl(el2, (node) => node.props?.['data-crew-social-channel'] === 'instagram')!.props!.onClick as () => void)();
    await vi.waitFor(() => {
      const errHtml = renderToStaticMarkup(renderCard(Card, { onUnauthorized }) as React.ReactElement);
      expect(errHtml).toContain('role="alert"');
      expect(errHtml).toContain(CREW_CLUB_PHASE2_COPY_HE.socialClaim.errorMessage);
    });

    const el3 = renderCard(Card, { onUnauthorized });
    (findEl(el3, (node) => node.props?.['data-crew-social-channel'] === 'instagram')!.props!.onClick as () => void)();
    await vi.waitFor(() => {
      const netErrHtml = renderToStaticMarkup(renderCard(Card, { onUnauthorized }) as React.ReactElement);
      expect(netErrHtml).toContain('data-crew-social-claim-error');
    });
  });
});

describe('Round 5 frontend a11y, RTL & contrast contracts', () => {
  it('adds rtl:tracking-normal, aria-current, aria-hidden separators, and button styling in BlogPostPageView', () => {
    const src = readFileSync(path.join(REPO_ROOT, 'components/blog/BlogPostPageView.tsx'), 'utf8');
    expect((src.match(/uppercase tracking-wider rtl:tracking-normal/g) ?? []).length).toBeGreaterThanOrEqual(3);
    expect(src).toContain('aria-current="page"');
    expect(src).toContain('<span aria-hidden="true">/</span>');
    expect(src).toContain('categoryMeta.labelEn');
    expect(src).not.toContain('categoryMeta.labelHe');
    expect(src).toContain("buttonClassName('secondary', 'md')");
    expect(readFileSync(path.join(REPO_ROOT, 'components/blog/BlogContentRenderer.tsx'), 'utf8')).toContain(
      'scroll-mt-[var(--site-chrome-offset)]'
    );
    expect(readFileSync(path.join(REPO_ROOT, 'components/legal/shared/LegalPagePrimitives.tsx'), 'utf8')).toContain(
      'scroll-mt-[var(--site-chrome-offset)]'
    );
  });

  it('uses h3 inside WorldTrioDialogBody, restores focus on browseAllTrios, and drops English loading literals', () => {
    const dialogSrc = readFileSync(path.join(REPO_ROOT, 'components/experiences/WorldTrioDialogBody.tsx'), 'utf8');
    expect(dialogSrc).not.toContain('<h4');
    expect(dialogSrc).toContain('headingTag="h3"');
    expect(dialogSrc).toContain('titleRef.current?.focus()');
    expect(dialogSrc).not.toContain("?? 'World Trio'");
    expect(dialogSrc).not.toContain("?? 'Close'");
    const primitivesSrc = readFileSync(path.join(REPO_ROOT, 'components/experiences/WorldTrioPrimitives.tsx'), 'utf8');
    expect(primitivesSrc).toContain("headingTag?: 'h3' | 'h4'");
  });

  it('gates DashboardView empty states on !loadError and exposes aria-busy/status/bidi attributes', () => {
    const src = readFileSync(path.join(REPO_ROOT, 'components/dashboard/DashboardView.tsx'), 'utf8');
    expect(src).toContain('!loadError && upcomingBookings.length === 0');
    expect(src).toContain('!loadError && historyBookings.length === 0');
    expect(src).toContain('aria-busy={refreshing}');
    expect(src).toContain('disabled:cursor-not-allowed');
    expect(src).toContain('role="status" aria-live="polite"');
    expect(src).toContain('<bdi dir="ltr" className="text-xs font-mono text-sky-400 font-bold">{booking.bookingReference}</bdi>');
  });

  it('omits dangling aria-controls when gift-card form is closed and mirrors Send with rtl:-scale-x-100', () => {
    const html = renderInLanguage(
      'he',
      React.createElement(MemberVoucherConverter, {
        language: 'he',
        balanceIls: 2000,
        copy: {
          ...translations.he.member.dashboard,
          convertTitle: 'המרה',
          convertSubtitle: 'המרה לשובר',
          convertMinOrderHint: '',
          convertingLabel: 'ממיר...',
          convertError: 'שגיאה',
          convertedCodeTitle: 'קוד',
          copiedLabel: 'הועתק',
          copyCodeLabel: 'העתק',
          insufficientBalanceError: 'אין יתרה',
          rankNames: { cadet: 'צוער', first_officer: 'קצין ראשון', captain: 'קברניט' },
        } as unknown as import('@/lib/loyalty/member-copy/types').CrewClubDashboardCopy,
        onBalanceUpdated: vi.fn(),
      })
    );
    expect(html).not.toContain('aria-controls="crew-gc-form"');
    expect(html).toContain('rtl:-scale-x-100');
  });

  it('renders 7-locale t.contact.addressLine1 on BoardingPassCertificate and marks selected swatch', () => {
    for (const lang of ['he', 'fr', 'ar'] as const) {
      const certHtml = renderInLanguage(
        lang,
        React.createElement(BoardingPassCertificate, {
          designId: 'skyline',
          activeAmount: 690,
          activeTierObj: undefined,
          recipientName: 'Pilot',
          senderName: 'Sender',
          personalMessage: 'Enjoy',
          hidePrice: false,
        })
      );
      expect(certHtml, lang).toContain(translations[lang].contact.addressLine1.replace(/"/g, '&quot;'));
    }
    const swatchHtml = renderInLanguage(
      'en',
      React.createElement(GiftDesignSwatchGroup, {
        selectedId: 'skyline',
        onSelect: vi.fn(),
        ariaLabel: 'Design',
        dataAttribute: 'certificate',
      })
    );
    expect(swatchHtml).toContain('data-gift-swatch-selected=""');
  });
});

describe('Round 6 frontend a11y, focus-ring & contrast contracts', () => {
  it('enforces daylight focus-visible ring, tier/progress overrides, and Cockpit Night .sd-bc-tag backdrop', () => {
    const css = readFileSync(path.join(REPO_ROOT, 'app', 'globals.css'), 'utf8');
    expect(css).toMatch(/html\[data-ui="brand"\]\s+\.focus-visible\\:ring-sky-400:focus-visible\s*\{\s*--tw-ring-color:\s*var\(--color-sky-700\);/);
    expect(css).toMatch(/html\[data-ui="brand"\]\s+\[data-certificate-tier-selected\]\s*\{[^}]*--tw-ring-color:\s*var\(--color-sky-700\);/);
    expect(css).toMatch(/html\[data-ui="brand"\]\s+\[data-crew-club-panel\]\s+\[role="progressbar"\]\s*>\s*\.bg-sky-400\s*\{\s*background-color:\s*var\(--color-sky-700\);/);
    expect(css).toMatch(/html:not\(\[data-ui="brand"\]\)\s+\.sd-bc-tag\s*\{\s*background-color:\s*color-mix\(in srgb,\s*var\(--sd-chrome\)\s*88%,\s*transparent\);/);
    expect(css).toMatch(/\.sd-bc-cta\s*\{[^}]*padding-block:\s*0\.5rem;/);
  });

  it('keeps BlogIndexView search/chips accessible, BlogCard cover clickable without extra tab stop, and VoucherValueStep legible', () => {
    const indexSrc = readFileSync(path.join(REPO_ROOT, 'components/blog/BlogIndexView.tsx'), 'utf8');
    expect(indexSrc).not.toContain('focus:border-sky-500');
    expect(indexSrc).toContain('focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400');
    expect(indexSrc).toContain('max-sm:min-h-11');
    expect(indexSrc).toContain('<Compass className="w-4 h-4" aria-hidden="true" />');
    expect(indexSrc).toContain('<Loader2 className="w-3.5 h-3.5 animate-spin ms-2 text-slate-500" aria-hidden="true" />');
    expect(indexSrc).toContain('<BookOpen className="w-10 h-10 text-slate-500 mx-auto mb-3" aria-hidden="true" />');

    const cardSrc = readFileSync(path.join(REPO_ROOT, 'components/blog/BlogCard.tsx'), 'utf8');
    expect(cardSrc).toContain('<Link href={postUrl} tabIndex={-1} aria-hidden="true" className="block absolute inset-0">');

    const voucherSrc = readFileSync(path.join(REPO_ROOT, 'components/vouchers/VoucherValueStep.tsx'), 'utf8');
    expect(voucherSrc).toContain("data-certificate-tier-selected={isSelected ? '' : undefined}");
    expect(voucherSrc).not.toContain('text-[11px]');
  });

  it('gates MemberCrewClubPanel aria-controls on active tab and removes hardcoded English fallback in WixMemberSubscriptionPanel', () => {
    const crewSrc = readFileSync(path.join(REPO_ROOT, 'components/crew-club/MemberCrewClubPanel.tsx'), 'utf8');
    expect(crewSrc).toContain('aria-controls={selected ? `crew-panel-${id}` : undefined}');

    const wixSrc = readFileSync(path.join(REPO_ROOT, 'components/wix/WixMemberSubscriptionPanel.tsx'), 'utf8');
    expect(wixSrc).not.toContain('SimDream subscription');
    expect(wixSrc).toContain('title={displayName}');
    expect(wixSrc).toContain('<Button type="button" variant="outline" onClick={logout}>');
  });
});
