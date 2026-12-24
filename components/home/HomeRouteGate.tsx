'use client';

import React from 'react';
import Link from 'next/link';
import {
  Compass,
  GraduationCap,
  HeartPulse,
  Route,
  Briefcase,
  Gift,
  ArrowRight,
} from 'lucide-react';
import { Badge } from '@/components/ui/Badge';
import { Card } from '@/components/ui/Card';
import { useLanguage } from '@/lib/i18n/language-context';
import type { Language } from '@/lib/i18n/languages';
import { useNamespaceCopy } from '@/lib/i18n/use-namespace-copy';
import { useLocalizedInternalHref } from '@/components/layout/navbar/use-localized-internal-href';
import type { HomeReadout } from './home-readouts-copy';
import { HOME_READOUTS_NAMESPACE_COPY_HE, type HomeReadoutsNamespaceCopy } from './home-readouts-he';

interface RouteCardItem {
  href: string;
  badge: string;
  title: string;
  desc: string;
  cta: string;
  icon: React.ElementType;
  accent: 'sky' | 'amber' | 'emerald';
  colorClass: string;
  badgeClass: string;
  /** Readouts of an anchor card, with the colour of each value. */
  readouts?: readonly HomeReadout[];
  readoutColors?: readonly string[];
}

interface HomeRouteGateProps {
  initialLanguage?: Language;
  initialHomeReadoutsCopy?: HomeReadoutsNamespaceCopy;
}

export function HomeRouteGate({ initialLanguage, initialHomeReadoutsCopy }: HomeRouteGateProps = {}) {
  const { t, isRTL } = useLanguage();
  const localHref = useLocalizedInternalHref();
  const rg = t.routeGate;
  const readouts = useNamespaceCopy(
    'home-readouts',
    initialHomeReadoutsCopy ? (initialLanguage ?? 'he') : 'he',
    initialHomeReadoutsCopy ?? HOME_READOUTS_NAMESPACE_COPY_HE
  ).readouts;

  // Group 1, flights for everyone. Anchor: Consumer Flight Experiences
  const experiencesAnchor: RouteCardItem = {
    href: '/experiences',
    badge: rg.experiencesBadge,
    title: rg.experiencesTitle,
    desc: rg.experiencesDesc,
    cta: rg.experiencesCta,
    icon: Compass,
    accent: 'sky',
    colorClass: 'text-sky-400 bg-sky-500/10 border-sky-500/30 group-hover:bg-sky-500/20',
    badgeClass: 'text-sky-400 bg-sky-500/10 border-sky-500/20',
    readouts: readouts.experiences,
    readoutColors: ['text-sky-300', 'text-emerald-400', 'text-white', 'text-amber-400'],
  };

  // Group 1, secondary: Gifts & Gift Cards
  const vouchersCard: RouteCardItem = {
    href: '/gifts',
    badge: rg.vouchersBadge,
    title: rg.vouchersTitle,
    desc: rg.vouchersDesc,
    cta: rg.vouchersCta,
    icon: Gift,
    accent: 'amber',
    colorClass: 'text-amber-400 bg-amber-500/10 border-amber-500/30 group-hover:bg-amber-500/20',
    badgeClass: 'text-amber-400 bg-amber-500/10 border-amber-500/20',
  };

  // Group 1, secondary: Multi-Session Flight Tracks
  const subscriptionsCard: RouteCardItem = {
    href: '/subscriptions',
    badge: rg.subscriptionsBadge,
    title: rg.subscriptionsTitle,
    desc: rg.subscriptionsDesc,
    cta: rg.subscriptionsCta,
    icon: Route,
    accent: 'sky',
    colorClass: 'text-sky-400 bg-sky-500/10 border-sky-500/30 group-hover:bg-sky-500/20',
    badgeClass: 'text-sky-400 bg-sky-500/10 border-sky-500/20',
  };

  // Group 2, specialist programmes. Anchor: Professional Airline Assessment & Interview Prep
  const proAnchor: RouteCardItem = {
    href: '/pro',
    badge: rg.proBadge,
    title: rg.proTitle,
    desc: rg.proDesc,
    cta: rg.proCta,
    icon: GraduationCap,
    accent: 'sky',
    colorClass: 'text-sky-400 bg-sky-500/10 border-sky-500/30 group-hover:bg-sky-500/20',
    badgeClass: 'text-sky-400 bg-sky-500/10 border-sky-500/20',
    readouts: readouts.pro,
    readoutColors: ['text-sky-300', 'text-emerald-400', 'text-white', 'text-sky-400'],
  };

  // Group 2, secondary: Fear of Flying Coaching
  const fearOfFlyingCard: RouteCardItem = {
    href: '/fear-of-flying',
    badge: rg.fearOfFlyingBadge,
    title: rg.fearOfFlyingTitle,
    desc: rg.fearOfFlyingDesc,
    cta: rg.fearOfFlyingCta,
    icon: HeartPulse,
    accent: 'emerald',
    colorClass: 'text-emerald-400 bg-emerald-500/10 border-emerald-500/30 group-hover:bg-emerald-500/20',
    badgeClass: 'text-emerald-400 bg-emerald-500/10 border-emerald-500/20',
  };

  // Group 2, secondary: Corporate CRM & Leadership Workshops
  const workshopsCard: RouteCardItem = {
    href: '/workshops',
    badge: rg.workshopsBadge,
    title: rg.workshopsTitle,
    desc: rg.workshopsDesc,
    cta: rg.workshopsCta,
    icon: Briefcase,
    accent: 'amber',
    colorClass: 'text-amber-400 bg-amber-500/10 border-amber-500/30 group-hover:bg-amber-500/20',
    badgeClass: 'text-amber-400 bg-amber-500/10 border-amber-500/20',
  };

  // Source order is reading order: each group is its anchor, then its two secondary routes.
  const routeGroups = [
    { id: 'consumer', anchor: experiencesAnchor, secondary: [vouchersCard, subscriptionsCard] },
    { id: 'specialist', anchor: proAnchor, secondary: [fearOfFlyingCard, workshopsCard] },
  ];

  const renderAnchorCard = (item: RouteCardItem) => {
    const Icon = item.icon;
    return (
      <Link
        href={localHref(item.href)}
        data-route-card="anchor"
        data-testid={`home-route-${item.href.slice(1)}`}
        className="group block focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 rounded-2xl sd-card-lift h-full"
      >
        <Card
          borderAccent={item.accent}
          className="h-full flex flex-col justify-between p-6 sm:p-8 transition-colors duration-200 group-hover:border-slate-700 relative overflow-hidden"
        >
          {/* Subtle cockpit corner tint. The curve and the fade are physical, so both are mirrored for right-to-left pages. */}
          <div
            data-route-backdrop
            className="absolute top-0 end-0 w-64 h-64 bg-gradient-to-bl rtl:bg-gradient-to-br from-sky-500/5 to-transparent rounded-bl-full rtl:rounded-bl-none rtl:rounded-br-full pointer-events-none"
          />

          <div className="flex flex-1 flex-col gap-6 relative z-10">
            <div className="flex items-center justify-between">
              <div className={`w-14 h-14 rounded-2xl border flex items-center justify-center transition-colors ${item.colorClass}`}>
                <Icon className="w-7 h-7" aria-hidden="true" />
              </div>
              <span className={`text-xs font-medium border px-3 py-1 rounded-full ${item.badgeClass}`}>
                {item.badge}
              </span>
            </div>

            <div className="space-y-3">
              <h3 className="text-xl sm:text-2xl font-bold text-white group-hover:text-sky-300 transition-colors tracking-tight leading-snug">
                {item.title}
              </h3>
              <p className="text-slate-300 text-sm sm:text-base xl:text-lg leading-relaxed max-w-xl">
                {item.desc}
              </p>
            </div>

            {/* Instrument-style readouts (home-readouts-copy.ts): labels and words are copy in the page
                language; codes (designations and numbers) are the same everywhere and stay left-to-right
                (AGENTS.md §5.3). Text wraps instead of being cut off; a 2 x 2 block from `lg`; `mt-auto`
                rests the panel on the link row when the card is stretched to the pair's height. */}
            {item.readouts && (
              <div
                data-route-telemetry
                className="mt-auto grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-2 gap-2.5 lg:gap-x-6 lg:gap-y-4 p-3.5 lg:p-5 rounded-xl bg-slate-950/70 border border-slate-800/90 font-mono text-xs lg:text-sm"
              >
                {item.readouts.map((readout, index) => (
                  <div key={index} data-readout className="space-y-0.5">
                    <span
                      data-readout-label
                      className="text-slate-400 text-xs break-words block font-medium"
                    >
                      {readout.label}
                    </span>
                    <span
                      data-readout-value
                      className={`font-bold tabular-nums break-words block ${item.readoutColors?.[index] ?? 'text-white'}`}
                    >
                      {readout.valueIsCode ? <bdi dir="ltr">{readout.value}</bdi> : readout.value}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="pt-6 mt-6 border-t border-slate-800 flex items-center justify-between text-sm font-semibold text-sky-400 group-hover:text-sky-300 relative z-10">
            <span className="font-mono">{item.cta}</span>
            <ArrowRight className={`w-4 h-4 transition-transform duration-200 group-hover:translate-x-1 rtl:group-hover:-translate-x-1 ${isRTL ? 'rotate-180' : ''}`} aria-hidden="true" />
          </div>
        </Card>
      </Link>
    );
  };

  const renderSecondaryCard = (item: RouteCardItem) => {
    const Icon = item.icon;
    return (
      <Link
        href={localHref(item.href)}
        data-route-card="secondary"
        data-testid={`home-route-${item.href.slice(1)}`}
        className="group block focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 rounded-2xl sd-card-lift h-full"
      >
        <Card
          borderAccent={item.accent}
          className="h-full flex flex-col justify-between p-6 transition-colors duration-200 group-hover:border-slate-700"
        >
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <div className={`w-12 h-12 rounded-xl border flex items-center justify-center transition-colors ${item.colorClass}`}>
                <Icon className="w-6 h-6" aria-hidden="true" />
              </div>
              <span className={`text-xs font-medium border px-2.5 py-1 rounded-full ${item.badgeClass}`}>
                {item.badge}
              </span>
            </div>

            <h3 className="text-xl font-bold text-white group-hover:text-sky-300 transition-colors">
              {item.title}
            </h3>

            <p className="text-slate-400 text-sm leading-relaxed">
              {item.desc}
            </p>
          </div>

          <div className="pt-4 mt-4 border-t border-slate-800 flex items-center justify-between text-xs font-semibold text-sky-400 group-hover:text-sky-300">
            <span className="font-mono">{item.cta}</span>
            <ArrowRight className={`w-4 h-4 transition-transform duration-200 group-hover:translate-x-1 rtl:group-hover:-translate-x-1 ${isRTL ? 'rotate-180' : ''}`} aria-hidden="true" />
          </div>
        </Card>
      </Link>
    );
  };

  return (
    <section data-route-gate className="py-16 sm:py-24 px-4 sm:px-6 lg:px-8 bg-aviation-darkest border-t border-slate-900">
      <div className="max-w-7xl mx-auto space-y-12 sm:space-y-16">
        {/* Section Header */}
        <div className="text-center max-w-3xl mx-auto space-y-4">
          <Badge variant="sky">{rg.badge}</Badge>
          <h2 className="text-2xl sm:text-4xl font-bold tracking-tight text-white leading-[1.2]">
            {rg.title}
          </h2>
          <p className="text-slate-400 text-base sm:text-lg leading-relaxed">
            {rg.subtitle}
          </p>
        </div>

        {/* Two route groups. From `lg` each is a 12-column grid: the anchor leads (7 columns, both
            rows) and the two secondary routes stack beside it (5 columns). At `md` the anchor takes
            the full row above the pair; on phones everything is one column. */}
        <div className="space-y-8 sm:space-y-10">
          {routeGroups.map((group, index) => (
            <div
              key={group.id}
              data-route-group={group.id}
              className={`grid grid-cols-1 md:grid-cols-2 lg:grid-cols-12 lg:grid-rows-2 gap-6 ${
                index > 0 ? 'pt-8 sm:pt-10 border-t border-slate-800/60' : ''
              }`}
            >
              <div className="md:col-span-2 lg:col-span-7 lg:row-span-2">{renderAnchorCard(group.anchor)}</div>
              {group.secondary.map((item) => (
                <div key={item.href} className="lg:col-span-5">
                  {renderSecondaryCard(item)}
                </div>
              ))}
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
