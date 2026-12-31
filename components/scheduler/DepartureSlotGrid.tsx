'use client';

import React from 'react';
import { Check, Clock } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { SKELETON_CLASS } from '@/components/ui/skeleton';
import type { FlightSlot, SimulatorPackage } from '@/types';
import { formatCurrency } from '@/lib/utils';
import { useLanguage } from '@/lib/i18n/language-context';
import { useBookingSchedulerCopy } from '@/lib/i18n/use-booking-scheduler-copy';
import { SLOT_PERIODS, type PackageOption, type SlotPeriod } from '@/lib/scheduler/availability-view-model';
import { addMinutesToTime, packagePriceForSlot } from '@/lib/scheduler/mission-calculator';

interface DepartureSlotGridProps {
  variant: 'wizard' | 'storefront';
  loading: boolean;
  slotsLoadFailed: boolean;
  onRetrySlots?: () => void;
  openSlotCount: number;
  slotsByPeriod: Record<SlotPeriod, FlightSlot[]>;
  periodLabels: Record<SlotPeriod, string>;
  selectedPackage: SimulatorPackage;
  selectedSlot: FlightSlot | null;
  onSelectSlot: (slot: FlightSlot) => void;
  effectiveSlotDurationMinutes?: number;
  effectiveSlotPriceIls?: number;
  recommendedLabel: string;
  /** Storefront slot subtitle formatter (e.g. "Up to 120m"). Omit to render wizard time range. */
  formatSlotSubtitle?: (slot: FlightSlot, slotDuration: number) => string;
  noSlotsTitle: string;
  noSlotsHint?: string;
  /** Present when `pkg-promo-45` is viewed on an ineligible Wed–Sat date. */
  promoIneligible?: {
    title: string;
    hint: string;
    jumpLabel: string;
    targetDate: string;
    beyondHorizon: boolean;
  };
  checkNextDayLabel: string;
  nextDay: { date: string; beyondHorizon: boolean };
  onSelectDate: (date: string) => void;
  zeroSlotAlternatives: readonly PackageOption[];
  formatAlternativeLabel: (option: PackageOption) => string;
  onSelectPackage: (pkg: SimulatorPackage) => void;
  onClearDurationAddons?: () => void;
  /** Optional footer rendered below the slot grid when departures are available. */
  footer?: React.ReactNode;
}

/**
 * Shared departure slot grid, loading skeleton, error/retry alert, and zero-slot recovery
 * rendered by both the Guided Wizard (`KantorovichCalendarScheduler`) and Express Shop
 * (`StorefrontDepartureSection`).
 */
export function DepartureSlotGrid({
  variant,
  loading,
  slotsLoadFailed,
  onRetrySlots,
  openSlotCount,
  slotsByPeriod,
  periodLabels,
  selectedPackage,
  selectedSlot,
  onSelectSlot,
  effectiveSlotDurationMinutes,
  effectiveSlotPriceIls,
  recommendedLabel,
  formatSlotSubtitle,
  noSlotsTitle,
  noSlotsHint,
  promoIneligible,
  checkNextDayLabel,
  nextDay,
  onSelectDate,
  zeroSlotAlternatives,
  formatAlternativeLabel,
  onSelectPackage,
  onClearDurationAddons,
  footer,
}: DepartureSlotGridProps) {
  const { t } = useLanguage();
  const { step1: stepCopy } = useBookingSchedulerCopy();
  const isWizard = variant === 'wizard';

  if (loading) {
    const placeholders = isWizard ? [1, 2, 3, 4, 5, 6, 7, 8] : [1, 2, 3, 4, 5, 6];
    return (
      <div
        aria-busy="true"
        className={isWizard ? 'grid grid-cols-2 sm:grid-cols-4 gap-2.5 py-4' : 'grid grid-cols-3 sm:grid-cols-6 gap-2'}
      >
        <span role="status" className="sr-only">
          {t.booking.loadingDepartures}
        </span>
        {placeholders.map((n) => (
          <div
            key={n}
            aria-hidden="true"
            className={
              isWizard
                ? `h-16 ${SKELETON_CLASS}`
                : `h-14 ${SKELETON_CLASS} border-slate-800/60`
            }
          />
        ))}
      </div>
    );
  }

  const nextDayButton = (
    <Button
      type="button"
      variant="outline"
      size="sm"
      data-testid="booking-next-day"
      disabled={nextDay.beyondHorizon}
      onClick={() => onSelectDate(nextDay.date)}
    >
      {checkNextDayLabel}
    </Button>
  );

  if (slotsLoadFailed) {
    return (
      <div
        data-wizard-slots-failed={isWizard ? '' : undefined}
        className={`p-6 ${isWizard ? 'rounded-xl' : 'rounded-2xl'} bg-slate-950/90 border border-red-500/30 text-center space-y-4`}
      >
        <div role="alert" className="space-y-1">
          <h3 className="text-sm sm:text-base font-bold text-white">{t.booking.slotsLoadError}</h3>
          <p className="text-sm sm:text-xs text-slate-400 max-w-md mx-auto">{t.booking.slotsLoadErrorHint}</p>
        </div>
        <div className="flex flex-wrap justify-center gap-2 pt-1">
          {onRetrySlots && (
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={onRetrySlots}
              className={isWizard ? undefined : 'font-mono text-xs'}
            >
              {t.booking.retryLoad}
            </Button>
          )}
          {nextDayButton}
        </div>
      </div>
    );
  }

  if (openSlotCount === 0) {
    const alternativeButtons = zeroSlotAlternatives.map((option) => (
      <Button
        key={option.pkg.id}
        type="button"
        variant="secondary"
        size="sm"
        data-wizard-try-duration={isWizard ? option.effectiveDurationMinutes : undefined}
        onClick={() => {
          if (option.requiresClearingDurationAddons) onClearDurationAddons?.();
          onSelectPackage(option.pkg);
        }}
        className={isWizard ? undefined : 'font-mono text-xs tabular-nums'}
      >
        {formatAlternativeLabel(option)}
      </Button>
    ));

    if (promoIneligible) {
      return (
        <div
          data-promo-ineligible="true"
          className={
            isWizard
              ? 'p-6 rounded-xl bg-slate-950/70 border border-sky-500/30 text-center space-y-4'
              : 'p-6 rounded-2xl bg-slate-950/90 border border-sky-500/30 text-center space-y-4'
          }
        >
          <div className="inline-flex items-center justify-center w-10 h-10 rounded-full bg-sky-500/10 text-sky-400 mx-auto">
            <Clock className="w-5 h-5" aria-hidden="true" />
          </div>
          <div className="space-y-1">
            <h3 className="text-sm sm:text-base font-bold text-white">{promoIneligible.title}</h3>
            <p className="text-sm sm:text-xs text-slate-400 max-w-md mx-auto">{promoIneligible.hint}</p>
          </div>
          <div className="flex flex-wrap justify-center gap-2 pt-1">
            <Button
              type="button"
              variant="secondary"
              size="sm"
              data-testid="promo-jump-next-day"
              disabled={promoIneligible.beyondHorizon}
              onClick={() => onSelectDate(promoIneligible.targetDate)}
            >
              {promoIneligible.jumpLabel}
            </Button>
            {alternativeButtons}
          </div>
        </div>
      );
    }

    return (
      <div
        className={
          isWizard
            ? 'p-6 rounded-xl bg-slate-950/70 border border-slate-800 text-center space-y-4'
            : 'p-6 rounded-2xl bg-slate-950/90 border border-amber-500/30 text-center space-y-4'
        }
      >
        {isWizard ? (
          <p className="text-sm text-slate-300">{noSlotsTitle}</p>
        ) : (
          <>
            <div className="inline-flex items-center justify-center w-10 h-10 rounded-full bg-amber-500/10 text-amber-400 mx-auto">
              <Clock className="w-5 h-5" aria-hidden="true" />
            </div>
            <div className="space-y-1">
              <h3 className="text-sm sm:text-base font-bold text-white">{noSlotsTitle}</h3>
              {noSlotsHint && <p className="text-sm sm:text-xs text-slate-400 max-w-md mx-auto">{noSlotsHint}</p>}
            </div>
          </>
        )}

        <div className={`flex flex-wrap justify-center gap-2${isWizard ? '' : ' pt-1'}`}>
          {isWizard ? (
            <>
              {nextDayButton}
              {alternativeButtons}
            </>
          ) : (
            <>
              {alternativeButtons}
              {nextDayButton}
            </>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className={isWizard ? 'space-y-5' : 'space-y-3'}>
      {SLOT_PERIODS.map((period) => {
        const periodSlots = slotsByPeriod[period];
        if (periodSlots.length === 0) return null;

        return (
          <div key={period} className={isWizard ? 'space-y-2.5' : 'space-y-1.5'}>
            {isWizard ? (
              <h3 className="text-xs font-medium text-slate-400">{periodLabels[period]}</h3>
            ) : (
              <div className="text-xs font-medium text-slate-400">{periodLabels[period]}</div>
            )}

            <div
              className={
                isWizard
                  ? 'grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2.5'
                  : 'grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2'
              }
            >
              {periodSlots.map((slot) => {
                const isSelected = selectedSlot?.id === slot.id;
                const isRecommended =
                  slot.smartRecommendation === 'optimal_150_pair' ||
                  slot.smartRecommendation === 'friday_30m_closer';
                const slotDuration = effectiveSlotDurationMinutes ?? selectedPackage.durationMinutes;
                const slotPrice = effectiveSlotPriceIls ?? packagePriceForSlot(selectedPackage, slot.isPrimeTime);

                const buttonClass = isWizard
                  ? `scroll-mb-56 relative min-h-[64px] px-3.5 py-3 rounded-xl border text-start transition-colors flex flex-col justify-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-950 ${
                      isSelected
                        ? 'border-sky-400 bg-sky-500/20 ring-2 ring-sky-400'
                        : isRecommended
                          ? 'border-emerald-500/60 bg-emerald-950/20 hover:border-emerald-400'
                          : 'border-slate-800 bg-slate-950/80 hover:border-slate-700'
                    }`
                  : `relative min-h-[64px] px-3 py-2.5 rounded-xl border text-start transition-colors flex flex-col justify-between gap-1 touch-manipulation select-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-950 ${
                      isSelected
                        ? 'border-sky-400 bg-sky-500/20 text-white ring-2 ring-sky-400 cursor-pointer'
                        : isRecommended
                          ? 'border-emerald-500/50 bg-emerald-950/20 hover:border-emerald-400 text-white cursor-pointer'
                          : 'border-slate-800 bg-slate-950/80 hover:border-sky-500/50 text-slate-200 cursor-pointer'
                    }`;

                return (
                  <button
                    key={slot.id}
                    type="button"
                    aria-pressed={isSelected}
                    onClick={() => onSelectSlot(slot)}
                    className={buttonClass}
                  >
                    {isRecommended && (
                      <span
                        className={`inline-flex items-center text-xs font-medium text-emerald-400${isWizard ? ' mb-0.5' : ''}`}
                      >
                        {recommendedLabel}
                      </span>
                    )}

                    <div className={`flex items-center justify-between w-full ${isWizard ? 'gap-1' : 'gap-1.5'}`}>
                      <bdi
                        className={
                          isWizard
                            ? 'text-base sm:text-lg font-bold text-white font-mono tabular-nums tracking-tight'
                            : 'font-mono text-sm font-bold tabular-nums'
                        }
                        dir="ltr"
                      >
                        {slot.startTime}
                      </bdi>

                      <div className={`flex items-center ${isWizard ? 'gap-1.5' : 'gap-1 shrink-0'}`}>
                        <bdi
                          dir="ltr"
                          className={`${isWizard ? 'text-sm' : 'text-xs'} font-mono font-semibold tabular-nums ${
                            isSelected ? 'text-sky-300' : 'text-emerald-400'
                          }`}
                        >
                          {formatCurrency(slotPrice)}
                        </bdi>
                        {isSelected && (
                          <span className="w-4 h-4 rounded-full bg-sky-400 text-slate-950 flex items-center justify-center shrink-0">
                            <Check className="w-3 h-3 stroke-[3]" aria-hidden="true" />
                          </span>
                        )}
                      </div>
                    </div>

                    {formatSlotSubtitle ? (
                      <div className="text-xs font-mono tabular-nums text-slate-400">
                        {formatSlotSubtitle(slot, slotDuration)}
                      </div>
                    ) : (
                      <span className="text-xs font-mono tabular-nums text-slate-400">
                        <bdi dir="ltr">
                          {slot.startTime} – {addMinutesToTime(slot.startTime, slotDuration)}
                        </bdi>{' '}
                        <span>({stepCopy.minutesShort(slotDuration)})</span>
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        );
      })}
      {footer}
    </div>
  );
}
