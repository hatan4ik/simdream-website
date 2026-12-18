'use client';

import { ChevronRight } from 'lucide-react';
import type { FlightAddon, MissionManifestCalculation, SimulatorPackage } from '@/types';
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
  const cbtAddon =
    selectedPackage.category === 'fear_of_flying'
      ? addons?.find((addon) => addon.id === CBT_THERAPIST_ADDON_ID)
      : undefined;
  const { selectedSlot, selectedDate, loadingSlots } = schedule;
  const hasValidSelectedSlot =
    !loadingSlots && Boolean(selectedSlot && selectedSlot.available && selectedSlot.date === selectedDate);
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
    <div className="space-y-8 max-w-5xl mx-auto">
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
        onSelectSlot={schedule.setSelectedSlot}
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
      <div className="sticky bottom-safe-area-3 z-30 flex flex-col gap-3 rounded-2xl border border-slate-800 bg-slate-950/95 p-3.5 shadow-2xl backdrop-blur-md sm:flex-row sm:items-center sm:justify-between sm:p-4">
        <div className="min-w-0">
          {hasValidSelectedSlot && selectedSlot ? (
            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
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
              <span className="text-xs sm:text-sm font-mono font-bold text-emerald-400">
                ({formatCurrency(subtotal)})
              </span>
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
