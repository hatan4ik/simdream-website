'use client';

import React from 'react';
import Link from 'next/link';
import { Award, LogOut, User } from 'lucide-react';
import { useLanguage } from '@/lib/i18n/language-context';
import type { NavbarUserMenu } from './use-navbar-menus';
import { useNavbarMember } from './use-navbar-member';
import { useLocalizedInternalHref } from './use-localized-internal-href';

/** The account button and its dropdown (tablet and desktop; phones get the same links at the top of the drawer). */
export function UserMenu({ menu }: { menu: NavbarUserMenu }) {
  const { t } = useLanguage();
  const localHref = useLocalizedInternalHref();
  const { user, logout, memberName } = useNavbarMember();

  return (
    <div className="relative">
      <button
        ref={menu.triggerRef}
        type="button"
        data-user-menu-trigger
        onClick={menu.toggle}
        onKeyDown={menu.onTriggerKeyDown}
        aria-haspopup="menu"
        aria-expanded={menu.open}
        aria-controls={menu.menuId}
        className="flex min-h-11 min-w-11 items-center justify-center gap-1.5 rounded-full text-slate-300 transition-colors hover:bg-slate-800 hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-900 touch-manipulation cursor-pointer"
      >
        <span className="w-2 h-2 rounded-full bg-sky-400" aria-hidden="true" />
        <User className="w-4 h-4" aria-hidden="true" />
        {user && (
          <span data-member-name className="hidden lg:block max-w-36 truncate text-sm font-medium text-slate-100">
            {memberName}
          </span>
        )}
        <span className={user ? 'sr-only lg:hidden' : 'sr-only'}>{user ? memberName : t.nav.pilotLogin}</span>
      </button>

      {menu.open && (
        <div
          ref={menu.menuRef}
          id={menu.menuId}
          role="menu"
          aria-label={user ? memberName : t.nav.pilotLogin}
          onKeyDown={menu.onMenuKeyDown}
          className="absolute right-0 rtl:right-auto rtl:left-0 mt-2 w-60 rounded-xl border border-slate-800 bg-slate-900 shadow-2xl py-2 z-50 text-xs"
        >
          <div className="px-3 py-2 border-b border-slate-800">
            <p className="text-xs text-slate-400 font-mono">{user ? t.member.dashboard.secureBadge : t.nav.pilotLogin}</p>
            <p data-member-name className="font-semibold text-white truncate">{user ? memberName : t.nav.pilotLogin}</p>
            {user?.email && user.email !== memberName && <p className="mt-0.5 truncate text-slate-400" dir="ltr">{user.email}</p>}
            {user && (
              <span className="inline-block mt-1 px-1.5 py-0.5 rounded bg-sky-500/10 text-sky-400 font-mono text-xs">
                {t.member.dashboard.pilotInCommandBadge}
              </span>
            )}
          </div>

          <Link
            href={localHref(user ? '/dashboard' : '/login')}
            role="menuitem"
            onClick={() => menu.close()}
            className="flex items-center gap-2 px-3 py-2 text-slate-300 hover:text-white hover:bg-slate-800 focus:outline-none focus-visible:bg-slate-800"
          >
            <Award className="w-4 h-4 text-sky-400" aria-hidden="true" />
            <span>{user ? t.nav.logbook : t.nav.pilotLogin}</span>
          </Link>

          {user && (
            <div className="border-t border-slate-800 mt-1 pt-1">
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  logout();
                  menu.close();
                }}
                className="w-full flex items-center gap-2 px-3 py-2 text-red-400 hover:bg-slate-800 text-start focus:outline-none focus-visible:bg-slate-800"
              >
                <LogOut className="w-3.5 h-3.5 rtl:rotate-180" aria-hidden="true" />
                <span>{t.nav.logout}</span>
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
