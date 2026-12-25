'use client';

import React from 'react';
import Link from 'next/link';
import { ChevronDown, Menu, X } from 'lucide-react';
import { buttonClassName } from '@/components/ui/Button';
import { useLanguage } from '@/lib/i18n/language-context';
import { CockpitToneSwitcher } from '../CockpitToneSwitcher';
import { UiThemeSwitcher } from '../UiThemeSwitcher';
import { WhatsAppAction } from '../WhatsAppAction';
import { isNavGroupActive, type NavigationGroup } from './navigation-model';
import { useLocalizedInternalHref } from './use-localized-internal-href';
import type { NavbarDesktopMenu, NavbarMenus, NavbarMobileMenu } from './use-navbar-menus';
import { UserMenu } from './UserMenu';

/**
 * The header's primary action. The desktop actions carry the full label; the phone and tablet cluster the
 * short one (`nav.bookFlightShort`, which Russian shortens so the row still fits at 360px).
 */
function NavBookLink({ compact = false }: { compact?: boolean }) {
  const { t } = useLanguage();
  const localHref = useLocalizedInternalHref();
  return (
    <Link
      href={localHref('/book')}
      data-ui-control="button"
      data-button-variant="primary"
      className={buttonClassName('primary', 'sm', compact ? 'min-h-11 px-3' : 'min-h-11 whitespace-nowrap')}
    >
      {compact ? t.nav.bookFlightShort : t.nav.bookFlight}
    </Link>
  );
}

/**
 * Tablet and desktop actions (from md): theme and tone switches, the account menu and Book. Focusing or
 * pressing anything here dismisses an open flyout, so the two never stack.
 */
export function DesktopNavActions({ menus }: { menus: Pick<NavbarMenus, 'desktop' | 'user'> }) {
  return (
    <div
      data-navbar-actions
      className="hidden md:flex shrink-0 items-center gap-1.5"
      onFocus={menus.desktop.dismiss}
      onPointerDown={menus.desktop.dismiss}
    >
      <UiThemeSwitcher variant="compact" />
      <CockpitToneSwitcher variant="compact" />
      <UserMenu menu={menus.user} />
      <NavBookLink />
    </div>
  );
}

/** Tablet and phone navigation stays deliberately simple and touch-first. */
export function CompactNavActions({ menu }: { menu: NavbarMobileMenu }) {
  const { t } = useLanguage();
  return (
    <div className="flex items-center gap-1.5 xl:hidden">
      <div className="flex items-center gap-1.5 md:hidden">
        <div className="hidden sm:flex items-center gap-1.5">
          <UiThemeSwitcher variant="compact" />
          <CockpitToneSwitcher variant="compact" />
        </div>
        {/* From 360px WhatsApp lives beside Book, between the logo and the menu, which frees the
            top bar for the reviews, the social icons and the language selector. On narrower
            screens (no room beside Book) and from md up it stays in the top bar. */}
        <span className="hidden min-[360px]:contents">
          <WhatsAppAction placement="navbar" />
        </span>
        <NavBookLink compact />
      </div>
      <button
        ref={menu.triggerRef}
        type="button"
        onClick={menu.toggle}
        aria-label={menu.open ? t.nav.closeMenu : t.nav.openMenu}
        aria-expanded={menu.open}
        aria-controls="mobile-navigation"
        data-mobile-menu-trigger
        className={`min-w-12 min-h-12 inline-flex items-center justify-center rounded-full border transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 touch-manipulation cursor-pointer ${
          menu.open
            ? 'border-sky-400 bg-sky-500/20 text-white'
            : 'border-slate-700 bg-slate-900/80 text-slate-100 hover:border-slate-500 hover:bg-slate-800 hover:text-white'
        }`}
      >
        {menu.open ? <X className="w-5 h-5" aria-hidden="true" /> : <Menu className="w-5 h-5" aria-hidden="true" />}
      </button>
    </div>
  );
}

/** Large layouts retain quiet top-level choices; each exposes a deliberate full-width panel (DesktopNavPanel). */
export function DesktopNavTriggers({
  groups,
  pathname,
  search,
  menu,
}: {
  groups: NavigationGroup[];
  pathname: string;
  search?: string;
  menu: NavbarDesktopMenu;
}) {
  return (
    <div className="hidden xl:flex flex-1 min-w-0 items-center justify-center gap-0.5">
      {groups.map((group) => {
        const isOpen = menu.activeId === group.id;
        return (
          <button
            key={group.id}
            ref={menu.registerTrigger(group.id)}
            type="button"
            data-navbar-menu-trigger
            aria-haspopup="menu"
            aria-expanded={isOpen}
            aria-controls={menu.panelId(group.id)}
            onMouseEnter={() => menu.hoverTrigger(group.id)}
            onClick={() => menu.clickTrigger(group.id)}
            onKeyDown={(event) => menu.onTriggerKeyDown(event, group.id)}
            className={`inline-flex min-h-11 items-center gap-1 px-3 text-sm leading-tight font-medium transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-900 ${
              isNavGroupActive(group, pathname, search) || isOpen ? 'text-sky-400' : 'text-slate-300 hover:text-white'
            }`}
          >
            <span>{group.label}</span>
            <ChevronDown className={`h-3.5 w-3.5 transition-transform ${isOpen ? 'rotate-180' : ''}`} aria-hidden="true" />
          </button>
        );
      })}
    </div>
  );
}
