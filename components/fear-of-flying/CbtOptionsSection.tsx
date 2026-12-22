'use client';

import React from 'react';
import Link from 'next/link';
import { CalendarCheck, HeartHandshake, MessageCircle, Users } from 'lucide-react';
import { useLocalizedInternalHref } from '@/components/layout/navbar/use-localized-internal-href';
import { buttonClassName } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { FACILITY_INFO } from '@/lib/config/facility-info';
import { formatIls } from '@/lib/utils';
import type { FearCopy } from './fear-copy';

interface CbtOptionsSectionProps {
  copy: FearCopy;
}

export function CbtOptionsSection({ copy }: CbtOptionsSectionProps) {
  const localHref = useLocalizedInternalHref();
  const byotContactHref = localHref('/contact?subject=aerophobia-byot');
  const trackContactHref = localHref('/contact?subject=aerophobia-track');

  return (
    <section id="cbt-options" className="space-y-8 scroll-mt-24">
      <div className="text-center max-w-3xl mx-auto space-y-3">
        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-sky-500/15 border border-sky-500/40 text-xs font-mono text-sky-300 font-medium">
          <HeartHandshake className="w-3.5 h-3.5 text-sky-400" aria-hidden="true" />
          <span>{copy.optionsEyebrow}</span>
        </span>
        <h2 className="text-2xl sm:text-3xl font-bold text-white">{copy.optionsTitle}</h2>
        <p className="text-slate-300 text-sm sm:text-base leading-relaxed">{copy.optionsSubtitle}</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-stretch">
        {/* CARD 1: BRING YOUR OWN CBT THERAPIST (₪0 EXTRA) */}
        <Card className="p-6 sm:p-8 flex flex-col justify-between gap-6 border-emerald-500/30 sd-card-lift">
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/30 text-xs font-mono font-medium text-emerald-400">
                <Users className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>{copy.byotBadge}</span>
              </span>
              <bdi dir="ltr" className="text-xl font-mono font-bold tabular-nums text-emerald-400">
                {formatIls(0)}
              </bdi>
            </div>

            <div className="space-y-1.5">
              <h3 className="text-xl sm:text-2xl font-bold text-white">{copy.byotTitle}</h3>
              <p className="text-xs font-mono text-sky-300">{copy.byotPriceTag}</p>
            </div>

            <p className="text-sm sm:text-base text-slate-300 leading-relaxed">{copy.byotDesc}</p>
          </div>

          <div className="pt-4 border-t border-slate-800/80 space-y-3">
            <div className="text-xs font-mono font-semibold text-sky-300">{copy.byotClinicsLabel}</div>
            <div className="flex flex-wrap items-center gap-3">
              <a
                href={FACILITY_INFO.contact.whatsappHref}
                target="_blank"
                rel="noopener noreferrer"
                data-ui-control="button"
                data-button-variant="outline"
                className={buttonClassName('outline', 'md')}
              >
                <MessageCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>{copy.byotWhatsappCta}</span>
              </a>
              <Link
                href={byotContactHref}
                data-ui-control="button"
                data-button-variant="ghost"
                className={buttonClassName('ghost', 'md')}
              >
                {copy.byotContactCta}
              </Link>
            </div>
          </div>
        </Card>

        {/* CARD 2: 3-SESSION PROGRESSIVE EXPOSURE TRACK */}
        <Card className="p-6 sm:p-8 flex flex-col justify-between gap-6 border-sky-500/30 sd-card-lift">
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-sky-500/15 border border-sky-500/40 text-xs font-mono font-medium text-sky-300">
                <CalendarCheck className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>{copy.trackBadge}</span>
              </span>
            </div>

            <div className="space-y-1.5">
              <h3 className="text-xl sm:text-2xl font-bold text-white">{copy.trackTitle}</h3>
              <p className="text-xs font-mono text-sky-300">{copy.trackPriceTag}</p>
            </div>

            <p className="text-sm sm:text-base text-slate-300 leading-relaxed">{copy.trackDesc}</p>

            <ol className="space-y-2.5 list-none p-0 m-0">
              {copy.trackSessions.map((session) => (
                <li
                  key={session.label}
                  className="p-3.5 rounded-xl border border-slate-800 bg-slate-950/70 space-y-1"
                >
                  <div className="flex flex-wrap items-baseline gap-2">
                    <span className="text-xs font-mono font-semibold text-sky-400">{session.label}</span>
                    <span className="text-sm font-semibold text-white">{session.title}</span>
                  </div>
                  <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">{session.desc}</p>
                </li>
              ))}
            </ol>
          </div>

          <div className="pt-4 border-t border-slate-800/80 space-y-3">
            <p className="text-xs text-slate-400">{copy.trackNote}</p>
            <div className="flex flex-wrap items-center gap-3">
              <a
                href={FACILITY_INFO.contact.whatsappHref}
                target="_blank"
                rel="noopener noreferrer"
                data-ui-control="button"
                data-button-variant="outline"
                className={buttonClassName('outline', 'md')}
              >
                <MessageCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>{copy.trackWhatsappCta}</span>
              </a>
              <Link
                href={trackContactHref}
                data-ui-control="button"
                data-button-variant="ghost"
                className={buttonClassName('ghost', 'md')}
              >
                {copy.trackContactCta}
              </Link>
            </div>
          </div>
        </Card>
      </div>
    </section>
  );
}
