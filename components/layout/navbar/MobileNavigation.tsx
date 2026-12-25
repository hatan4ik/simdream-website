'use client';

import React from 'react';
import Link from 'next/link';
import { LogOut, User } from 'lucide-react';
import { useLanguage } from '@/lib/i18n/language-context';
import { CockpitToneSwitcher } from '../CockpitToneSwitcher';
import { UiThemeSwitcher } from '../UiThemeSwitcher';
import { MobileAboutGroup } from './MobileAboutGroup';
import { isNavPathActive, type NavigationLink } from './navigation-model';
import type { NavbarMobileMenu } from './use-navbar-menus';
import { useNavbarMember } from './use-navbar-member';
import { useLocalizedInternalHref } from './use-localized-internal-href';

type MobileNavigationProps = {
  /** The flat list of destinations. */
  links: NavigationLink[];
  /** The links inside the "About" disclosure. */
  aboutLinks: NavigationLink[];
  pathname: string;
  search?: string;
  menu: NavbarMobileMenu;
};

/**
 * The phone and tablet drawer (`#mobile-navigation`, below xl): the member entry, the destinations,
 * the "About" group, and the interface switches. Rendered while `menu.open`.
 */
export function MobileNavigation({ links, aboutLinks, pathname, search, menu }: MobileNavigationProps) {
  const { t } = useLanguage();
  const localHref = useLocalizedInternalHref();
  const { user, logout, memberName } = useNavbarMember();
  if (!menu.open) return null;

  return (
    <div
      id="mobile-navigation"
      data-mobile-navigation
      className="xl:hidden absolute inset-x-0 top-full z-[70] max-h-[calc(100svh-8rem)] overflow-y-auto overscroll-contain border-t border-slate-700 bg-slate-950/98 px-4 pt-3 pb-safe-area-4 space-y-3 shadow-2xl backdrop-blur-xl"
    >
      <div className="rounded-xl border border-sky-500/20 bg-sky-500/5">
        <Link
          href={localHref(user ? '/dashboard' : '/login')}
          onClick={() => menu.close()}
          className="flex min-h-14 items-center gap-3 rounded-xl px-3 py-2 text-slate-100 hover:bg-sky-500/10 focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-400"
        >
          <span className={`h-2.5 w-2.5 shrink-0 rounded-full ${user ? 'bg-sky-400' : 'bg-slate-500'}`} aria-hidden="true" />
          <User className="h-4 w-4 shrink-0 text-sky-400" aria-hidden="true" />
          <span className="min-w-0 flex-1">
            <span data-member-name className="block truncate text-sm font-semibold">{user ? memberName : t.nav.pilotLogin}</span>
            {user && (
              <span className="block truncate text-xs text-slate-400">
                {user.email && user.email !== memberName ? (
                  <span dir="ltr">{user.email}</span>
                ) : (
                  t.nav.logbook
                )}
              </span>
            )}
          </span>
        </Link>
        {user && (
          <div className="border-t border-sky-500/20 px-1.5 py-1.5">
            <button
              type="button"
              data-mobile-logout-button
              onClick={() => {
                logout();
                menu.close();
              }}
              className="flex min-h-11 w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm font-medium text-red-400 hover:bg-slate-900 focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 touch-manipulation cursor-pointer text-start"
            >
              <LogOut className="h-4 w-4 shrink-0 rtl:rotate-180" aria-hidden="true" />
              <span>{t.nav.logout}</span>
            </button>
          </div>
        )}
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-1.5">
        {links.map((link) => {
          const isActive = isNavPathActive(pathname, link.href, search);
          return (
            <Link
              key={link.href}
              href={localHref(link.href)}
              aria-current={isActive ? 'page' : undefined}
              onClick={() => menu.close()}
              className={`flex items-center min-h-12 px-3 py-3 rounded-xl text-base font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 ${
                isActive ? 'text-sky-400 bg-sky-500/10' : 'text-slate-300 hover:bg-slate-900'
              }`}
            >
              {link.name}
            </Link>
          );
        })}
      </div>

      <MobileAboutGroup links={aboutLinks} menu={menu} />

      <div className="pt-2 border-t border-slate-800 space-y-2.5">
        <UiThemeSwitcher variant="full" />
        <CockpitToneSwitcher variant="full" />
      </div>
    </div>
  );
}
