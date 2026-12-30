'use client';

import { useEffect, useRef, useState } from 'react';
import { ChevronRight } from 'lucide-react';
import type { FlightAddon, FlightSlot, MissionManifestCalculation, SimulatorPackage } from '@/types';
import { Button } from '@/components/ui/Button';
import { NoiseFreeAddonsBanner } from '@/components/scheduler/FearOfFlyingCbtToggle';
import { KantorovichCalendarScheduler } from '@/components/scheduler/KantorovichCalendarScheduler';
import type { MissionLockedSummary } from '@/components/scheduler/PackageSelectorStrip';
import { formatBookingTemplate } from '@/lib/booking/client';
import { formatCalendarDate } from '@/lib/i18n/calendar-presentation';
import { useBookingSchedulerCopy } from '@/lib/i18n/use-booking-scheduler-copy';
import { CBT_THERAPIST_ADDON_ID } from '@/lib/scheduler/mission-calculator';
import { formatCurrency } from '@/lib/utils';
import { useLanguage } from '@/lib/i18n/language-context';
import { SUGGESTED_SLOT_COPY } from './suggested-slot-copy';
import type { BookingSchedule } from './hooks';

interface DateSlotStepProps {
  schedule: BookingSchedule;
  selectedPackage: SimulatorPackage;
  /** The packages offered for this kind of booking (PRO tiers, Fear of Flying, or recreational). */
  packages: SimulatorPackage[];
  onSelectPackage: (pkg: SimulatorPackage) => void;
  manifest: MissionManifestCalculation;
  selectedAddonIds?: readonly string[];
  addons?: readonly FlightAddon[];
  onToggleAddon?: (addonId: string) => void;
  onClearDurationAddons?: () => void;
  isNoiseFreeBooking: boolean;
  /** True when the flow skips Step 2 by default (noise-free OR preselected World Trio fast-track). */
  skipAddonsStep?: boolean;
  /** Collapses the package selector when arriving from a bookable World Trio CTA. */
  missionLockedSummary?: MissionLockedSummary | null;
  onContinue: () => void;
}

/** STEP 1: Kantorovich calendar, mission selector and departure-slot scheduler, with the sticky action bar. */
export function DateSlotStep({
  schedule,
  selectedPackage,
  packages,
  onSelectPackage,
  manifest,
  selectedAddonIds,
  addons,
  onToggleAddon,
  onClearDurationAddons,
  isNoiseFreeBooking,
  skipAddonsStep = isNoiseFreeBooking,
  missionLockedSummary = null,
  onContinue,
}: DateSlotStepProps) {
  const { t, language, isRTL } = useLanguage();
  const { addons: addonCopy, getPackageIdentity } = useBookingSchedulerCopy();
  const suggestedCopy = SUGGESTED_SLOT_COPY[language] ?? SUGGESTED_SLOT_COPY.en;
  const stickyBarRef = useRef<HTMLDivElement>(null);
  const [manualSlotKey, setManualSlotKey] = useState<string | null>(null);

  useEffect(() => {
    const element = stickyBarRef.current;
    if (!element) return undefined;
    const root = document.documentElement;
    const publish = () => {
      root.style.setProperty('--booking-sticky-bar-offset', `${Math.ceil(element.getBoundingClientRect().height)}px`);
    };
    publish();
    const observer = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(publish) : null;
    observer?.observe(element);
    return () => {
      observer?.disconnect();
      root.style.setProperty('--booking-sticky-bar-offset', '0px');
    };
  }, []);

  const handleSelectSlot = (slot: FlightSlot) => {
    setManualSlotKey(`${slot.date}|${slot.id}`);
    schedule.setSelectedSlot(slot);
  };

  const handleJumpToSlots = () => {
    const section = document.getElementById('booking-departure-slots');
    if (!section) return;
    section.scrollIntoView({ behavior: 'smooth', block: 'start' });
    const target =
      section.querySelector<HTMLButtonElement>('button[aria-pressed="true"]:not([disabled])') ??
      section.querySelector<HTMLButtonElement>('button:not([disabled])');
    target?.focus({ preventScroll: true });
  };

  const cbtAddon =
    selectedPackage.category === 'fear_of_flying'
      ? addons?.find((addon) => addon.id === CBT_THERAPIST_ADDON_ID)
      : undefined;
  const { selectedSlot, selectedDate, loadingSlots } = schedule;
  const hasValidSelectedSlot =
    !loadingSlots && Boolean(selectedSlot && selectedSlot.available && selectedSlot.date === selectedDate);
  const isSuggestedSlot =
    hasValidSelectedSlot && selectedSlot != null && manualSlotKey !== `${selectedSlot.date}|${selectedSlot.id}`;
  const {
    baseDurationMinutes: baseDuration,
    addonsDurationMinutes: addonsDuration,
    totalDurationMinutes,
    effectiveEndTime,
    subtotalIls: subtotal,
    upgradePromo,
  } = manifest;
  const isPromoActive = Boolean(upgradePromo?.isPromoActive);
  const effectivePackageId = isPromoActive && upgradePromo ? upgradePromo.effectivePackageId : selectedPackage.id;
  const missionIdentity = getPackageIdentity(effectivePackageId, selectedPackage.title);

  return (
    <div className="space-y-8 max-w-6xl mx-auto min-w-0">
      <div className="text-center space-y-2">
        <h1 tabIndex={-1} className="text-3xl font-bold text-white focus:outline-none">{t.booking.step2Title}</h1>
        <p className="text-slate-400 text-sm">
          {t.booking.step2Subtitle}
        </p>
      </div>

      <KantorovichCalendarScheduler
        selectedDate={selectedDate}
        calendarTodayYmd={schedule.calendarTodayYmd}
        onSelectDate={schedule.setSelectedDate}
        selectedPackage={selectedPackage}
        packages={packages}
        onSelectPackage={onSelectPackage}
        slots={schedule.missionCompatibleSlots}
        selectedSlot={selectedSlot}
        onSelectSlot={handleSelectSlot}
        durationAvailability={schedule.durationAvailability}
        loading={schedule.loadingSlots}
        slotsLoadFailed={schedule.slotsLoadFailed}
        onRetrySlots={schedule.reloadSlots}
        effectiveSlotDurationMinutes={isPromoActive ? totalDurationMinutes : undefined}
        effectiveSlotPriceIls={isPromoActive || manifest.addonsPriceIls > 0 ? subtotal : undefined}
        selectedAddonIds={selectedAddonIds}
        addons={addons}
        onClearDurationAddons={onClearDurationAddons}
        missionLockedSummary={missionLockedSummary}
      />

      {cbtAddon && onToggleAddon && (
        <NoiseFreeAddonsBanner
          category={selectedPackage.category}
          addonCopy={addonCopy}
          cbtAddon={cbtAddon}
          cbtSelected={Boolean(selectedAddonIds?.includes(cbtAddon.id))}
          onToggleCbt={() => onToggleAddon(cbtAddon.id)}
        />
      )}

      {/* Sticky Mobile-First Action Bar */}
      <div
        ref={stickyBarRef}
        data-booking-sticky-bar
        className="sticky bottom-safe-area-3 z-30 flex flex-col gap-2 rounded-2xl border border-slate-800 bg-slate-950/95 p-2.5 shadow-2xl backdrop-blur-md sm:flex-row sm:items-center sm:justify-between sm:gap-3 sm:p-4"
      >
        <div className="min-w-0">
          {hasValidSelectedSlot && selectedSlot ? (
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
              <span className="text-xs sm:text-sm font-bold text-white truncate">
                {missionIdentity.name} · {totalDurationMinutes} {t.booking.minutesShort}
                {!isPromoActive && addonsDuration > 0
                  ? ` (${formatBookingTemplate(t.booking.baseAndAddons, { base: baseDuration, addons: addonsDuration })})`
                  : ''}{' '}
                • {formatCalendarDate(selectedDate, language)}
              </span>
              <span className="text-xs sm:text-sm font-mono font-semibold text-sky-400" dir="ltr">
                {selectedSlot.startTime}–{effectiveEndTime || selectedSlot.endTime}
              </span>
              {isSuggestedSlot && (
                <span
                  data-booking-suggested-badge
                  className="inline-flex items-center rounded-full border border-amber-500/40 bg-amber-500/15 px-2 py-0.5 text-xs font-semibold leading-tight text-amber-300"
                >
                  {suggestedCopy.suggestedBadge}
                </span>
              )}
              <span className="text-xs sm:text-sm font-mono font-bold text-emerald-400">
                ({formatCurrency(subtotal)})
              </span>
              <button
                type="button"
                data-booking-change-time
                onClick={handleJumpToSlots}
                className="inline-flex min-h-[32px] items-center rounded-lg px-2 text-xs font-semibold text-sky-300 underline underline-offset-2 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 touch-manipulation cursor-pointer"
              >
                {suggestedCopy.changeTime}
              </button>
            </div>
          ) : (
            <span className="text-xs text-slate-400">{t.booking.errorSelectSlot}</span>
          )}
        </div>

        <Button
          size="lg"
          disabled={!hasValidSelectedSlot}
          onClick={onContinue}
          className="w-full sm:w-auto sm:shrink-0"
        >
          <span>{skipAddonsStep ? t.booking.continueToPilot : t.booking.continueToAddons}</span>
          <ChevronRight className={`w-4 h-4 ${isRTL ? 'rotate-180' : ''}`} aria-hidden="true" />
        </Button>
      </div>
    </div>
  );
}
