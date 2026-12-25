'use client';

import React, { Suspense, useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname, useSearchParams } from 'next/navigation';
import { BrandLogo } from '@/components/brand/BrandLogo';
import { useLanguage, type Language } from '@/lib/i18n/language-context';
import { stripLocalePrefix } from '@/lib/i18n/locale-routing';
import { getCrewClubNavLabel } from '@/lib/loyalty/nav-label';
import { getOffersNavLabel } from '@/lib/offers/nav-label';
import { getWorldTourNavLabel } from '@/lib/data/world-tour-nav-label';
import {
  CompactNavActions,
  DesktopNavActions,
  DesktopNavPanel,
  DesktopNavTriggers,
  MobileNavigation,
  buildAboutLinks,
  buildNavigationGroups,
  buildNavigationLinks,
  useNavbarMenus,
} from './navbar/index';
import { useLocalizedInternalHref } from './navbar/use-localized-internal-href';

const PRIMARY_NAV_LABELS: Readonly<Record<Language, string>> = {
  he: 'ניווט ראשי',
  en: 'Primary navigation',
  ru: 'Основная навигация',
  fr: 'Navigation principale',
  ar: 'التنقل الرئيسي',
  es: 'Navegación principal',
  de: 'Hauptnavigation',
};

/**
 * A compact, Apple-inspired navigation model: clear categories with a full-width detail
 * panel on larger screens. The actual labels and destinations stay in the i18n dictionary.
 *
 * This file only orchestrates: the destinations come from `navbar/navigation-model.ts`, every open/close
 * and keyboard rule from `useNavbarMenus`, and each visible part is its own component under `navbar/`
 * (see `navbar/index.ts` and docs/modules/navbar-modular.md). The import says `./navbar/index` on purpose:
 * on a case-insensitive file system (macOS, Windows) a bare `./navbar` would resolve to this very file.
 */
function NavbarSearchSync({ onChange }: { onChange: (search: string) => void }) {
  const searchParams = useSearchParams();
  const search = searchParams.toString();
  useEffect(() => {
    onChange(search);
  }, [search, onChange]);
  return null;
}

export function Navbar() {
  const pathname = usePathname();
  const [search, setSearch] = useState('');
  const { t, isRTL, language } = useLanguage();
  const normalizedPathname = stripLocalePrefix(pathname ?? '/');
  const localHref = useLocalizedInternalHref();
  const menus = useNavbarMenus({ pathname: normalizedPathname, isRTL });
  const offersLabel = getOffersNavLabel(language);
  const crewClubLabel = getCrewClubNavLabel(language);
  const worldTourLabel = getWorldTourNavLabel(language);
  const navigationGroups = buildNavigationGroups(t, offersLabel, crewClubLabel, worldTourLabel);

  React.useEffect(() => {
    const header = document.querySelector<HTMLElement>('header[data-site-chrome]');
    if (!header) return;
    const sync = () => {
      const height = Math.ceil(header.getBoundingClientRect().height);
      if (height > 0) {
        document.documentElement.style.setProperty('--site-chrome-offset', `${height + 8}px`);
      }
    };
    sync();
    if (typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(sync);
    observer.observe(header);
    return () => observer.disconnect();
  }, []);

  return (
    <nav
      ref={menus.navbarRef}
      data-site-navbar
      aria-label={PRIMARY_NAV_LABELS[language] ?? PRIMARY_NAV_LABELS.en}
      className="relative bg-slate-950/85 backdrop-blur-lg border-b border-slate-800/80"
      onMouseLeave={menus.desktop.onPointerExit}
    >
      {/* Same 80rem column as the utility bar and the page content, so on a wide Mac screen the logo,
          menu and actions sit together in the middle instead of at the far screen edges. */}
      <div data-site-navbar-inner className="max-w-7xl mx-auto px-3 min-[380px]:px-4 sm:px-6 lg:px-8">
        <div data-site-navbar-row className="flex items-center justify-between gap-2 sm:gap-3 h-16">
          {/* The header shows the brand image alone, with no tagline beneath it in any language
              (AGENTS.md §1). The link's accessible name comes from the logo's alt text. */}
          {/* The logo is the one element that yields when the row is too tight (a 360px phone with a
              long short Book label): it scales down proportionally instead of pushing the menu
              trigger off screen. With room to spare nothing changes, so no layout shifts by a pixel. */}
          <Link href={localHref('/')} className="flex items-center group min-w-0 shrink">
            <BrandLogo loading="eager" className="h-6 sm:h-7 w-auto min-w-0 object-contain group-hover:opacity-90 transition-opacity" />
          </Link>

          <DesktopNavTriggers groups={navigationGroups} pathname={normalizedPathname} search={search} menu={menus.desktop} />
          <div className="flex items-center gap-1.5 shrink-0">
            <DesktopNavActions menus={menus} />
            <CompactNavActions menu={menus.mobile} />
          </div>
        </div>
      </div>

      <Suspense fallback={null}>
        <NavbarSearchSync onChange={setSearch} />
      </Suspense>
      <DesktopNavPanel groups={navigationGroups} pathname={normalizedPathname} search={search} menu={menus.desktop} />
      <MobileNavigation
        links={buildNavigationLinks(t, offersLabel, crewClubLabel, worldTourLabel)}
        aboutLinks={buildAboutLinks(t)}
        pathname={normalizedPathname}
        search={search}
        menu={menus.mobile}
      />
    </nav>
  );
}
