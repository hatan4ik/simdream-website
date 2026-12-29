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
import { HOME_ROUTE_GATE_MEDIA } from '@/lib/media/home-editorial-media';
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
  /** Readouts of an anchor card, with the colour of each value. */
  readouts?: readonly HomeReadout[];
  readoutColors?: readonly string[];
  media?: { readonly imageSrc: string; readonly width: number; readonly height: number };
}

const ACCENT_STYLES: Record<RouteCardItem['accent'], { colorClass: string; badgeClass: string }> = {
  sky: {
    colorClass: 'text-sky-400 bg-sky-500/10 border-sky-500/30 group-hover:bg-sky-500/20',
    badgeClass: 'text-sky-400 bg-sky-500/10 border-sky-500/20',
  },
  amber: {
    colorClass: 'text-amber-400 bg-amber-500/10 border-amber-500/30 group-hover:bg-amber-500/20',
    badgeClass: 'text-amber-400 bg-amber-500/10 border-amber-500/20',
  },
  emerald: {
    colorClass: 'text-emerald-400 bg-emerald-500/10 border-emerald-500/30 group-hover:bg-emerald-500/20',
    badgeClass: 'text-emerald-400 bg-emerald-500/10 border-emerald-500/20',
  },
};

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

  // Source order is reading order: each group is its anchor, then its two secondary routes.
  const routeGroups: { id: string; anchor: RouteCardItem; secondary: RouteCardItem[] }[] = [
    {
      id: 'consumer',
      anchor: {
        href: '/experiences',
        badge: rg.experiencesBadge,
        title: rg.experiencesTitle,
        desc: rg.experiencesDesc,
        cta: rg.experiencesCta,
        icon: Compass,
        accent: 'sky',
        readouts: readouts.experiences,
        readoutColors: ['text-sky-300', 'text-emerald-400', 'text-white', 'text-amber-400'],
        media: HOME_ROUTE_GATE_MEDIA.experiences,
      },
      secondary: [
        {
          href: '/gifts',
          badge: rg.vouchersBadge,
          title: rg.vouchersTitle,
          desc: rg.vouchersDesc,
          cta: rg.vouchersCta,
          icon: Gift,
          accent: 'amber',
        },
        {
          href: '/subscriptions',
          badge: rg.subscriptionsBadge,
          title: rg.subscriptionsTitle,
          desc: rg.subscriptionsDesc,
          cta: rg.subscriptionsCta,
          icon: Route,
          accent: 'sky',
        },
      ],
    },
    {
      id: 'specialist',
      anchor: {
        href: '/pro',
        badge: rg.proBadge,
        title: rg.proTitle,
        desc: rg.proDesc,
        cta: rg.proCta,
        icon: GraduationCap,
        accent: 'sky',
        readouts: readouts.pro,
        readoutColors: ['text-sky-300', 'text-emerald-400', 'text-white', 'text-sky-400'],
        media: HOME_ROUTE_GATE_MEDIA.pro,
      },
      secondary: [
        {
          href: '/fear-of-flying',
          badge: rg.fearOfFlyingBadge,
          title: rg.fearOfFlyingTitle,
          desc: rg.fearOfFlyingDesc,
          cta: rg.fearOfFlyingCta,
          icon: HeartPulse,
          accent: 'emerald',
        },
        {
          href: '/workshops',
          badge: rg.workshopsBadge,
          title: rg.workshopsTitle,
          desc: rg.workshopsDesc,
          cta: rg.workshopsCta,
          icon: Briefcase,
          accent: 'amber',
        },
      ],
    },
  ];

  const renderRouteCard = (item: RouteCardItem, variant: 'anchor' | 'secondary') => {
    const isAnchor = variant === 'anchor';
    const Icon = item.icon;
    const accentStyle = ACCENT_STYLES[item.accent];
    return (
      <Link
        href={localHref(item.href)}
        data-route-card={variant}
        data-testid={`home-route-${item.href.slice(1)}`}
        className="group block focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 rounded-2xl sd-card-lift h-full"
      >
        <Card
          borderAccent={item.accent}
          className={`h-full flex flex-col justify-between transition-colors duration-200 group-hover:border-slate-700 ${
            isAnchor ? 'p-6 sm:p-8 relative overflow-hidden' : 'p-6'
          }`}
        >
          {isAnchor && item.media && (
            <div
              data-route-anchor-media={item.href.slice(1)}
              className="-mx-6 -mt-6 sm:-mx-8 sm:-mt-8 mb-6 overflow-hidden border-b border-slate-800 aspect-[16/7]"
            >
              <img
                src={item.media.imageSrc}
                alt=""
                aria-hidden="true"
                width={item.media.width}
                height={item.media.height}
                loading="lazy"
                decoding="async"
                className="h-full w-full object-cover object-center"
              />
            </div>
          )}

          <div className={isAnchor ? 'flex flex-1 flex-col gap-6 relative z-10' : 'space-y-4'}>
            <div className="flex items-center justify-between">
              <div
                className={`border flex items-center justify-center transition-colors ${
                  isAnchor ? 'w-14 h-14 rounded-2xl' : 'w-12 h-12 rounded-xl'
                } ${accentStyle.colorClass}`}
              >
                <Icon className={isAnchor ? 'w-7 h-7' : 'w-6 h-6'} aria-hidden="true" />
              </div>
              <span
                className={`text-xs font-medium border rounded-full ${
                  isAnchor ? 'px-3 py-1' : 'px-2.5 py-1'
                } ${accentStyle.badgeClass}`}
              >
                {item.badge}
              </span>
            </div>

            {isAnchor ? (
              <div className="space-y-3">
                <h3 className="text-xl sm:text-2xl font-bold text-white group-hover:text-sky-300 transition-colors tracking-tight leading-snug">
                  {item.title}
                </h3>
                <p className="text-slate-300 text-sm sm:text-base xl:text-lg leading-relaxed max-w-xl">
                  {item.desc}
                </p>
              </div>
            ) : (
              <>
                <h3 className="text-xl font-bold text-white group-hover:text-sky-300 transition-colors">
                  {item.title}
                </h3>
                <p className="text-slate-400 text-sm leading-relaxed">
                  {item.desc}
                </p>
              </>
            )}

            {/* Instrument-style readouts (home-readouts-copy.ts): labels and words are copy in the page
                language; codes (designations and numbers) are the same everywhere and stay left-to-right
                (AGENTS.md §5.3). Text wraps instead of being cut off; a 2 x 2 block from `lg`; `mt-auto`
                rests the panel on the link row when the card is stretched to the pair's height. */}
            {isAnchor && item.readouts && (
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

          <div
            className={`border-t border-slate-800 flex items-center justify-between font-semibold text-sky-400 group-hover:text-sky-300 ${
              isAnchor ? 'pt-6 mt-6 text-sm relative z-10' : 'pt-4 mt-4 text-xs'
            }`}
          >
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
              <div className="md:col-span-2 lg:col-span-7 lg:row-span-2">{renderRouteCard(group.anchor, 'anchor')}</div>
              {group.secondary.map((item) => (
                <div key={item.href} className="lg:col-span-5">
                  {renderRouteCard(item, 'secondary')}
                </div>
              ))}
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
