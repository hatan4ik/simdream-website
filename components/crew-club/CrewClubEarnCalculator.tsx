'use client';

import { useState } from 'react';
import Link from 'next/link';
import { Calculator, Info, Zap } from 'lucide-react';
import { useLocalizedInternalHref } from '@/components/layout/navbar/use-localized-internal-href';
import { BidiText } from '@/components/ui/BidiText';
import { buttonClassName } from '@/components/ui/Button';
import { SIMULATOR_PACKAGES } from '@/lib/catalog/flight-catalog';
import { SUBSCRIPTION_PASSES_META } from '@/lib/data/subscription-passes-meta';
import { useLanguage } from '@/lib/i18n/language-context';
import { useNamespaceCopyForLanguage } from '@/lib/i18n/use-namespace-copy';
import {
  calculateFlightCreditsEarn,
  calculatePlanOrderCreditsEarn,
  DIRECT_REDEEM_POINTS_PER_ILS,
  isEligibleLoyaltyPackage,
} from '@/lib/loyalty/loyalty-rules';
import {
  POINTS_GUIDE_COPY_HE,
  type PointsGuideCalculatorCopy,
  type PointsGuideCopy,
} from '@/lib/loyalty/points-guide-he';
import { formatCrewNumber } from './format-crew-date';

type CalculatorOptionId = keyof PointsGuideCalculatorCopy['optionLabels'];

interface CalculatorOptionSpec {
  id: CalculatorOptionId;
  kind: 'flight' | 'track';
  catalogId: string;
  priceIls: number;
  eligible: boolean;
  bookHref: string;
}

function buildCalculatorOptions(): readonly CalculatorOptionSpec[] {
  const pkg = (id: string) => SIMULATOR_PACKAGES.find((item) => item.id === id);
  const track = (id: string) => SUBSCRIPTION_PASSES_META.find((item) => item.id === id);

  const flightEntries: Array<[CalculatorOptionId, string]> = [
    ['discovery30', 'pkg-discovery-30'],
    ['daytime45', 'pkg-promo-45'],
    ['captain60', 'pkg-captain-60'],
    ['ultimate90', 'pkg-ultimate-90'],
    ['grand120', 'pkg-grand-120'],
    ['pro60', 'pkg-pro-60'],
    ['pro90', 'pkg-pro-90'],
    ['pro120', 'pkg-assessment-prep-120'],
  ];

  const trackEntries: Array<[CalculatorOptionId, string]> = [
    ['track5x60', 'flight-foundations-5x60'],
    ['track10x90', 'airline-readiness-10x90'],
  ];

  const options: CalculatorOptionSpec[] = [];
  for (const [id, pkgId] of flightEntries) {
    const found = pkg(pkgId);
    if (!found) continue;
    options.push({
      id,
      kind: 'flight',
      catalogId: found.id,
      priceIls: found.priceIls,
      eligible: isEligibleLoyaltyPackage(found.id),
      bookHref: `/book?package=${found.slug}`,
    });
  }
  for (const [id, trackId] of trackEntries) {
    const found = track(trackId);
    if (!found) continue;
    options.push({
      id,
      kind: 'track',
      catalogId: found.id,
      priceIls: found.priceIls,
      eligible: true,
      bookHref: `/subscriptions#${found.id}`,
    });
  }
  return options;
}

export const EARN_CALCULATOR_OPTIONS = buildCalculatorOptions();

export function computeEarnCalculatorResult(
  option: CalculatorOptionSpec,
  withinCurrencyWindow: boolean
): { points: number; checkoutIls: number; stretchIls: number; stretchKind: 'track' | 'perk' | 'none' } {
  const points =
    option.kind === 'track'
      ? calculatePlanOrderCreditsEarn({ paidAmountIls: option.priceIls, hasAnyDiscountApplied: false })
      : calculateFlightCreditsEarn({
          packageId: option.catalogId,
          paidAmountIls: option.priceIls,
          rankId: 'cadet',
          withinCurrencyWindow,
          hasAnyDiscountApplied: false,
        });

  const checkoutIls = Math.floor(points / DIRECT_REDEEM_POINTS_PER_ILS);

  if (points >= 5200) return { points, checkoutIls, stretchIls: 800, stretchKind: 'track' };
  if (points >= 4200) return { points, checkoutIls, stretchIls: 650, stretchKind: 'track' };
  if (points >= 2700) return { points, checkoutIls, stretchIls: 400, stretchKind: 'track' };
  if (points >= 1500) return { points, checkoutIls, stretchIls: 200, stretchKind: 'track' };
  if (points >= 900) return { points, checkoutIls, stretchIls: 200, stretchKind: 'perk' };
  if (points >= 450) return { points, checkoutIls, stretchIls: 90, stretchKind: 'perk' };
  return { points, checkoutIls, stretchIls: 0, stretchKind: 'none' };
}

export function CrewClubEarnCalculator({ guideCopy }: { guideCopy?: PointsGuideCopy } = {}) {
  const { language } = useLanguage();
  const localHref = useLocalizedInternalHref();
  const guide = useNamespaceCopyForLanguage(
    'points-guide',
    language,
    guideCopy ? undefined : 'he',
    guideCopy ?? POINTS_GUIDE_COPY_HE
  );
  const calc = guide.calculator;

  const [selectedId, setSelectedId] = useState<CalculatorOptionId>('captain60');
  const [return90d, setReturn90d] = useState(false);

  const selected = EARN_CALCULATOR_OPTIONS.find((item) => item.id === selectedId) ?? EARN_CALCULATOR_OPTIONS[2];
  const canToggle2x = selected.kind === 'flight' && selected.eligible;
  const effective2x = canToggle2x && return90d;
  const result = computeEarnCalculatorResult(selected, effective2x);

  const stretchHint =
    result.stretchKind === 'track'
      ? calc.stretchTrackHint
      : result.stretchKind === 'perk'
        ? calc.stretchPerkHint
        : calc.minRedeemHint;

  return (
    <div
      className="rounded-2xl border border-sky-500/25 bg-slate-900/80 p-5 sm:p-6 space-y-5 sd-panel-lift"
      data-crew-earn-calculator
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-sky-500/20 bg-sky-500/10 text-sky-400">
            <Calculator className="h-4 w-4" aria-hidden="true" />
          </div>
          <div>
            <h3 className="text-base sm:text-lg font-bold text-white leading-snug">
              <BidiText text={calc.title} />
            </h3>
            <p className="text-xs text-slate-400">
              <BidiText text={calc.chooseLabel} />
            </p>
          </div>
        </div>

        <button
          type="button"
          role="switch"
          aria-checked={effective2x}
          disabled={!canToggle2x}
          onClick={() => setReturn90d((prev) => !prev)}
          data-crew-calc-2x-toggle
          className={`inline-flex min-h-[44px] items-center justify-between sm:justify-start gap-2.5 rounded-xl border px-3.5 py-2 text-xs font-semibold transition-colors disabled:opacity-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 ${
            effective2x
              ? 'border-orange-500/30 bg-orange-500/10 text-orange-400'
              : 'border-slate-700 bg-slate-950/60 text-slate-300 hover:border-sky-400'
          }`}
        >
          <span className="inline-flex items-center gap-1.5">
            <Zap className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span><BidiText text={calc.returnToggleLabel} /></span>
          </span>
          <span
            aria-hidden="true"
            className={`inline-flex h-5 w-9 shrink-0 items-center rounded-full p-0.5 transition-colors ${
              effective2x ? 'bg-orange-500 justify-end' : 'bg-slate-700 justify-start'
            }`}
          >
            <span className="h-4 w-4 rounded-full bg-white" />
          </span>
        </button>
      </div>

      <div
        role="group"
        aria-label={calc.chooseLabel}
        className="flex flex-wrap gap-2"
        data-crew-calc-options
      >
        {EARN_CALCULATOR_OPTIONS.map((option) => {
          const active = option.id === selected.id;
          return (
            <button
              key={option.id}
              type="button"
              aria-pressed={active}
              onClick={() => setSelectedId(option.id)}
              data-crew-calc-option={option.id}
              className={`inline-flex min-h-[44px] items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 ${
                active
                  ? 'border-sky-500/30 bg-sky-500/15 text-sky-400'
                  : 'border-slate-700 bg-slate-950/60 text-slate-300 hover:border-sky-400 hover:text-white'
              }`}
            >
              <span><BidiText text={calc.optionLabels[option.id]} /></span>
              <span className="text-slate-400 font-mono tabular-nums whitespace-nowrap">
                <bdi dir="ltr">₪{formatCrewNumber(option.priceIls, language)}</bdi>
              </span>
            </button>
          );
        })}
      </div>

      <dl className="grid grid-cols-1 sm:grid-cols-3 gap-3" data-crew-calc-results>
        <div className="rounded-xl border border-slate-800 bg-slate-950/60 p-4 space-y-1">
          <dt className="text-xs font-medium text-slate-400"><BidiText text={calc.earnLabel} /></dt>
          <dd
            data-crew-calc-points
            className="text-2xl font-bold text-sky-400 tabular-nums whitespace-nowrap"
          >
            <bdi dir="ltr">{formatCrewNumber(result.points, language)}</bdi> {guide.ptsUnit}
          </dd>
          <p className="text-xs text-slate-400 leading-snug">
            <BidiText text={effective2x ? calc.returnToggleLabel : calc.returnToggleHint} />
          </p>
        </div>

        <div className="rounded-xl border border-slate-800 bg-slate-950/60 p-4 space-y-1">
          <dt className="text-xs font-medium text-slate-400"><BidiText text={calc.checkoutValueLabel} /></dt>
          <dd
            data-crew-calc-checkout-ils
            className="text-2xl font-bold text-white tabular-nums whitespace-nowrap"
          >
            <bdi dir="ltr">≈ ₪{formatCrewNumber(result.checkoutIls, language)}</bdi>
          </dd>
          <p className="text-xs text-slate-400 leading-snug">
            <BidiText text={calc.minRedeemHint} />
          </p>
        </div>

        <div className="rounded-xl border border-slate-800 bg-slate-950/60 p-4 space-y-1">
          <dt className="text-xs font-medium text-slate-400"><BidiText text={calc.stretchValueLabel} /></dt>
          <dd
            data-crew-calc-stretch-ils
            className="text-2xl font-bold text-emerald-400 tabular-nums whitespace-nowrap"
          >
            <bdi dir="ltr">₪{formatCrewNumber(result.stretchIls, language)}</bdi>
          </dd>
          <p className="text-xs text-slate-400 leading-snug">
            <BidiText text={stretchHint} />
          </p>
        </div>
      </dl>

      {(!selected.eligible || selected.kind === 'track') && (
        <p
          data-crew-calc-note
          className="flex items-start gap-2 rounded-xl border border-slate-800 bg-slate-950/60 px-3.5 py-2.5 text-xs text-slate-300 leading-relaxed"
        >
          <Info className="h-4 w-4 text-sky-400 shrink-0 mt-0.5" aria-hidden="true" />
          <span>
            <BidiText text={!selected.eligible ? calc.promo45ExcludedNote : calc.trackFlat1xNote} />
          </span>
        </p>
      )}

      <div className="flex flex-wrap items-center gap-3 pt-1">
        <Link
          href={localHref(selected.bookHref)}
          data-ui-control="button"
          data-button-variant="primary"
          className={buttonClassName('primary', 'md')}
        >
          {guide.ctaBook}
        </Link>
        <Link
          href={localHref('/dashboard')}
          data-ui-control="button"
          data-button-variant="outline"
          className={buttonClassName('outline', 'md')}
        >
          {guide.ctaDashboard}
        </Link>
      </div>
    </div>
  );
}
