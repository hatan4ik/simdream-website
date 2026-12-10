'use client';

import React from 'react';
import Link from 'next/link';
import { Award, Calendar, Gift, LogOut, Plane } from 'lucide-react';
import { useLocalizedInternalHref } from '@/components/layout/navbar/use-localized-internal-href';
import { useAuth } from '@/lib/auth/auth-context';
import { useLanguage } from '@/lib/i18n/language-context';

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  const { user, logout } = useAuth();
  const { t, isRTL } = useLanguage();
  const localHref = useLocalizedInternalHref();
  const nav = t.member.dashboardNav;

  return (
    <div className="flex-1 bg-aviation-darkest py-8 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto w-full">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-start">
        {/* Pilot Sidebar: compact header + horizontal pill nav on phones/tablets, full vertical sidebar on lg+ */}
        <aside className="lg:col-span-3 lg:sticky lg:top-24 rounded-2xl border border-slate-800 bg-slate-900/70 p-4 lg:p-6 space-y-3 lg:space-y-6">
          {/* Pilot Profile Summary */}
          <div className="flex items-center gap-3 border-b border-slate-800 pb-3 lg:pb-4">
            <div className="w-10 h-10 lg:w-12 lg:h-12 shrink-0 rounded-xl bg-sky-500/20 border border-sky-400/40 text-sky-400 flex items-center justify-center font-bold text-lg">
              <Plane className="w-5 h-5 lg:w-6 lg:h-6 -rotate-45" />
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                <p className="font-bold text-white text-sm truncate">
                  {user ? user.fullName || t.member.dashboard.defaultPilotName : nav.guestName}
                </p>
                {user && (
                  <span className="inline-block lg:hidden text-xs text-emerald-400 font-medium">
                    &bull; {nav.statusActiveFlyer}
                  </span>
                )}
              </div>
              {user?.email ? (
                // Truncate the LTR element itself so a long address keeps its start and loses its tail in he/ar too.
                <p dir="ltr" className={`text-xs font-mono text-slate-400 truncate ${isRTL ? 'text-right' : ''}`}>
                  {user.email}
                </p>
              ) : (
                <p className="text-xs text-slate-400 truncate">{nav.signInPrompt}</p>
              )}
              {user && (
                <span className="hidden lg:inline-block mt-1 text-xs text-emerald-400 font-medium">
                  &bull; {nav.statusActiveFlyer}
                </span>
              )}
            </div>
          </div>

          {/* Navigation */}
          <nav
            aria-label={nav.logbook}
            data-dashboard-nav=""
            className="flex flex-wrap items-center gap-2 lg:block lg:space-y-1 text-xs"
          >
            {user && (
              <Link
                href={localHref('/dashboard')}
                aria-current="page"
                className="flex items-center gap-2 px-3 py-2 lg:py-2.5 rounded-full lg:rounded-lg bg-sky-500/10 text-sky-400 font-semibold min-h-[40px] lg:min-h-0"
              >
                <Award className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>{nav.logbook}</span>
              </Link>
            )}

            <Link
              href={localHref('/book')}
              className="flex items-center gap-2 px-3 py-2 lg:py-2.5 rounded-full lg:rounded-lg bg-slate-950/60 lg:bg-transparent border border-slate-800 lg:border-0 text-slate-300 hover:text-white hover:bg-slate-800 transition-colors min-h-[40px] lg:min-h-0"
            >
              <Calendar className="w-4 h-4 text-sky-400 shrink-0" aria-hidden="true" />
              <span>{nav.bookNewMission}</span>
            </Link>

            <Link
              href={localHref('/vouchers')}
              className="flex items-center gap-2 px-3 py-2 lg:py-2.5 rounded-full lg:rounded-lg bg-slate-950/60 lg:bg-transparent border border-slate-800 lg:border-0 text-slate-300 hover:text-white hover:bg-slate-800 transition-colors min-h-[40px] lg:min-h-0"
            >
              <Gift className="w-4 h-4 text-sky-400 shrink-0" aria-hidden="true" />
              <span>{nav.voucherPortal}</span>
            </Link>

            {user && (
              <button
                type="button"
                onClick={logout}
                className="lg:hidden flex items-center gap-2 px-3 py-2 rounded-full bg-slate-950/60 border border-slate-800 text-red-400 hover:bg-slate-800 text-xs transition-colors min-h-[40px]"
              >
                <LogOut className="w-3.5 h-3.5 shrink-0 rtl:rotate-180" />
                <span>{nav.signOut}</span>
              </button>
            )}
          </nav>

          {user && (
            <div className="hidden lg:block pt-4 border-t border-slate-800">
              <button
                type="button"
                onClick={logout}
                className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-red-400 hover:bg-slate-800 text-xs text-start transition-colors"
              >
                <LogOut className="w-3.5 h-3.5 shrink-0 rtl:rotate-180" />
                <span>{nav.signOut}</span>
              </button>
            </div>
          )}
        </aside>

        {/* Dashboard Content Area */}
        <div className="lg:col-span-9">{children}</div>
      </div>
    </div>
  );
}
