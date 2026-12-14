'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import {
  Building2,
  Check,
  Copy,
  Flame,
  HeartPulse,
  LifeBuoy,
  Shield,
  ShieldAlert,
  ShieldCheck,
  Users,
} from 'lucide-react';
import { BidiText } from '@/components/ui/BidiText';
import { useLocalizedInternalHref } from '@/components/layout/navbar/use-localized-internal-href';
import { buttonClassName } from '@/components/ui/Button';
import type { Language } from '@/lib/i18n/languages';
import { useNamespaceCopyForLanguage } from '@/lib/i18n/use-namespace-copy';
import { formatIls } from '@/lib/offers/format';
import { fillTemplate } from '@/lib/utils';
import type { SaluteHeroesOffer } from '@/lib/offers/offers-data';
import { OFFERS_NAMESPACE_COPY_HE } from '@/lib/offers/offers-he';
import type { SaluteHeroesGroupId } from '@/lib/offers/salute-heroes-copy';

type IconComponent = React.ComponentType<{ className?: string; 'aria-hidden'?: boolean | 'true' | 'false' }>;

const GROUP_ICONS: Record<SaluteHeroesGroupId, IconComponent> = {
  idf: Shield,
  police: ShieldAlert,
  fire: Flame,
  mda: HeartPulse,
  zaka: LifeBuoy,
  prison: Building2,
  rapid_response: Users,
};

interface SaluteHeroesSectionProps {
  language: Language;
  offer: SaluteHeroesOffer;
}

/**
 * Full-width "Saluting Our Heroes" (`BRAVO15`) section on `/offers`.
 * Strictly scoped to the 90-minute Captains' Challenge (`pkg-ultimate-90`) from the registry.
 */
export function SaluteHeroesSection({ language, offer }: SaluteHeroesSectionProps) {
  const localHref = useLocalizedInternalHref();
  const copy = useNamespaceCopyForLanguage('offers', language, 'he', OFFERS_NAMESPACE_COPY_HE).saluteHeroes;
  const [copied, setCopied] = useState(false);
  const copyTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
    };
  }, []);

  const handleCopyCode = async () => {
    try {
      await navigator.clipboard.writeText(offer.couponCode);
      setCopied(true);
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
      copyTimerRef.current = window.setTimeout(() => {
        setCopied(false);
        copyTimerRef.current = null;
      }, 2500);
    } catch {
      setCopied(false);
    }
  };

  const templateValues = {
    percent: offer.discountPercent,
    minutes: offer.durationMinutes,
    price: formatIls(offer.priceIls),
  };
  const badgeText = fillTemplate(copy.badge, templateValues);
  const titleText = fillTemplate(copy.title, templateValues);
  const bodyText = fillTemplate(copy.body, templateValues);
  const bookCtaText = fillTemplate(copy.bookCta, templateValues);
  const finePrintText = fillTemplate(copy.finePrint, templateValues);

  const bookHref = localHref(`/book?package=${offer.slug}&voucher=${offer.couponCode}`);

  return (
    <section
      id="heroes"
      aria-labelledby="offers-heroes-title"
      data-offers-salute-heroes
      className="scroll-mt-28 rounded-2xl border border-slate-800 bg-slate-900/60 p-6 sm:p-8 space-y-6 sd-panel-lift"
    >
      <div className="space-y-3 max-w-3xl">
        <div className="inline-flex items-center gap-2 rounded-full border border-orange-500/30 bg-orange-500/10 px-3 py-1 text-xs font-medium text-orange-400">
          <ShieldCheck className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>
            <BidiText text={badgeText} />
          </span>
        </div>
        <h2 id="offers-heroes-title" className="text-2xl sm:text-3xl font-bold text-white leading-[1.2]">
          <BidiText text={titleText} />
        </h2>
        <p className="text-sm sm:text-base text-slate-300 leading-relaxed">
          <BidiText text={bodyText} />
        </p>
      </div>

      <div className="space-y-3">
        <p className="text-xs font-medium text-slate-400">{copy.groupsHeading}</p>
        <ul className="flex flex-wrap gap-2">
          {copy.groups.map((group) => {
            const Icon = GROUP_ICONS[group.id];
            return (
              <li
                key={group.id}
                className="inline-flex max-w-full items-center gap-2 rounded-full border border-slate-800 bg-slate-950/60 px-3.5 py-2 text-sm text-slate-200"
              >
                <Icon className="h-4 w-4 shrink-0 text-sky-400" aria-hidden="true" />
                <span>
                  <BidiText text={group.label} />
                </span>
              </li>
            );
          })}
        </ul>
      </div>

      <p className="text-sm text-slate-300 leading-relaxed">
        <BidiText text={copy.closing} />
      </p>

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-xl border border-sky-500/25 bg-slate-950/60 p-4">
        <div className="flex flex-wrap items-center gap-3">
          <span className="text-xs font-medium text-slate-400">{copy.codeLabel}</span>
          <code
            dir="ltr"
            data-salute-heroes-code
            className="rounded-lg border border-sky-500/30 bg-sky-500/10 px-3 py-1.5 font-mono text-base font-bold tracking-wider text-sky-300"
          >
            {offer.couponCode}
          </code>
          <button
            type="button"
            onClick={handleCopyCode}
            data-ui-control="button"
            data-button-variant="secondary"
            className={buttonClassName('secondary', 'sm', 'inline-flex items-center gap-1.5')}
          >
            {copied ? (
              <>
                <Check className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>{copy.copiedLabel}</span>
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>{copy.copyCodeCta}</span>
              </>
            )}
          </button>
          <span className="sr-only" role="status" aria-live="polite">
            {copied ? copy.copiedLabel : ''}
          </span>
        </div>

        <Link
          href={bookHref}
          data-ui-control="button"
          data-button-variant="primary"
          className={buttonClassName('primary', 'md', 'shrink-0 self-start sm:self-center')}
        >
          {bookCtaText}
        </Link>
      </div>

      <p className="text-xs text-slate-400 leading-relaxed">
        <BidiText text={finePrintText} />
      </p>
    </section>
  );
}
