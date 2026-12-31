'use client';

import React, { useRef, useState } from 'react';
import { useStickyBarOffset } from '@/components/booking/hooks/use-sticky-bar-offset';
import { ShieldCheck } from 'lucide-react';
import { PackageInclusionsDialog } from '@/components/scheduler/PackageInclusionsDialog';
import { useLocalizedInternalHref } from '@/components/layout/navbar/use-localized-internal-href';
import { BidiText } from '@/components/ui/BidiText';
import type { MissionLockedSummary } from '@/components/scheduler/PackageSelectorStrip';
import { StorefrontAddonsSection } from '@/components/scheduler/StorefrontAddonsSection';
import { IncludedWorldTrioPicker } from '@/components/booking/IncludedWorldTrioPicker';
import { StorefrontBuyBox } from '@/components/scheduler/StorefrontBuyBox';
import { StorefrontDepartureSection } from '@/components/scheduler/StorefrontDepartureSection';
import { StorefrontPackagesSection } from '@/components/scheduler/StorefrontPackagesSection';
import { useSchedulerViewModel } from '@/components/scheduler/hooks';
import type { BookingVoucher, PilotDetails } from '@/components/booking/hooks';
import type { FlightAddon, FlightSlot, MissionManifestCalculation, SimulatorPackage } from '@/types';
import { formatCurrency } from '@/lib/utils';
import { useLanguage } from '@/lib/i18n/language-context';
import { formatCalendarDate } from '@/lib/i18n/calendar-presentation';
import { useBookingSchedulerCopy } from '@/lib/i18n/use-booking-scheduler-copy';
import type { DurationAvailability } from '@/lib/scheduler/availability-view-model';
import type { SlotAdjustment } from '@/lib/booking/client';

interface AmazonFlightStorefrontProps {
  selectedDate: string;
  /** Hydration-safe Israel business date supplied by the booking page. */
  calendarTodayYmd: string;
  onSelectDate: (date: string) => void;
  selectedPackage: SimulatorPackage;
  packages: SimulatorPackage[];
  onSelectPackage: (pkg: SimulatorPackage) => void;
  slots: FlightSlot[];
  selectedSlot: FlightSlot | null;
  slotAdjustment?: SlotAdjustment | null;
  onSelectSlot: (slot: FlightSlot) => void;
  durationAvailability: DurationAvailability;
  loadingSlots: boolean;
  isSwitchingGrid?: boolean;
  /** The last slots request failed; show a load error with a retry instead of a sold-out day. */
  slotsLoadFailed?: boolean;
  onRetrySlots?: () => void;
  addons: FlightAddon[];
  selectedAddons: string[];
  selectedIncludedRouteId?: string | null;
  onSelectIncludedRoute?: (routeId: string | null) => void;
  onToggleAddon: (addonId: string) => void;
  onSetAddons: (addonIds: string[]) => void;
  onClearDurationAddons?: () => void;
  manifest: MissionManifestCalculation;
  // Pilot Form State
  pilot: PilotDetails;
  // Voucher State
  voucher?: BookingVoucher;
  // Submit
  isSubmitting: boolean;
  checkoutError?: string;
  onSubmitBooking: (e: React.FormEvent) => void;
  /** Guest-checkout or signed-in notice, rendered under the checkout button. */
  accountNotice?: React.ReactNode;
  /** Active Wix subscription redemption uses Wix-hosted Bookings checkout. */
  subscriptionCheckout?: { notice: string; cta: string };
  // Shared checkout modules from components/booking (the guided steps render the same nodes).
  /** Mandatory pilot fields (birthday), after the experience level. */
  extraFields?: React.ReactNode;
  /** Mandatory confirmations (consent), above the submit button. */
  agreements?: React.ReactNode;
  /** Extra discount rows (birthday), under the voucher row of the manifest. */
  extraDiscountLines?: React.ReactNode;
  /** Collapses the package selector when arriving from a bookable World Trio CTA. */
  missionLockedSummary?: MissionLockedSummary | null;
}

export function AmazonFlightStorefront({
  selectedDate,
  calendarTodayYmd,
  onSelectDate,
  selectedPackage,
  packages,
  onSelectPackage,
  slots,
  selectedSlot,
  slotAdjustment = null,
  onSelectSlot,
  durationAvailability,
  loadingSlots,
  isSwitchingGrid = false,
  slotsLoadFailed = false,
  onRetrySlots,
  addons,
  selectedAddons,
  selectedIncludedRouteId = null,
  onSelectIncludedRoute,
  onToggleAddon,
  onSetAddons,
  onClearDurationAddons,
  manifest,
  pilot,
  voucher,
  isSubmitting,
  checkoutError,
  onSubmitBooking,
  accountNotice,
  subscriptionCheckout,
  extraFields,
  agreements,
  extraDiscountLines,
  missionLockedSummary = null,
}: AmazonFlightStorefrontProps) {
  const { t, language, isRTL } = useLanguage();
  const stickyBarRef = useStickyBarOffset<HTMLDivElement>();
  const localHref = useLocalizedInternalHref();
  const recreationalScopeNotice =
    selectedPackage.category === 'recreational'
      ? {
          text: t.experiences.recreationalScopeNote,
          linkLabel: t.experiences.recreationalScopeLink,
          href: localHref('/pro#experience-vs-pro'),
        }
      : null;
  const {
    blueprint: bpCopy,
    calendar: calendarCopy,
    addons: addonCopy,
    express: expressCopy,
    step1: stepCopy,
    upgradePromo: promoCopy,
    getPackageIdentity,
  } = useBookingSchedulerCopy();
  const selectedIdentity = getPackageIdentity(selectedPackage.id, selectedPackage.title);
  const packagesActionLabel =
    selectedPackage.category === 'training'
      ? calendarCopy.chooseTrainingDuration
      : selectedPackage.category === 'fear_of_flying'
        ? calendarCopy.reviewFlightDetails
        : calendarCopy.customizeFlight;
  const [blueprintPackage, setBlueprintPackage] = useState<SimulatorPackage | null>(null);
  const slotsContainerRef = useRef<HTMLDivElement>(null);
  const packagesSectionRef = useRef<HTMLElement>(null);
  const buyBoxFormRef = useRef<HTMLFormElement>(null);

  // Availability, calendar and zero-slot recovery are shared with the guided wizard (AGENTS.md §4.4).
  // One card per package: a sold-out package stays listed (rule 1), the selection stays the visitor's
  // (rule 2), and the departure grid lists open slots only, grouped Morning, Afternoon, Evening (rule 3).
  const viewModel = useSchedulerViewModel({
    selectedDate,
    calendarTodayYmd,
    language,
    onSelectDate,
    slots,
    packages,
    selectedPackage,
    durationAvailability,
    layout: 'per-package',
    selectedAddonIds: selectedAddons,
    addons,
  });

  const scrollToSlotsPanel = () => {
    slotsContainerRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  };

  const scrollToPackagesSection = () => {
    packagesSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const scrollToBuyBox = () => {
    const prefersReducedMotion =
      typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    buyBoxFormRef.current?.scrollIntoView({ behavior: prefersReducedMotion ? 'auto' : 'smooth', block: 'start' });
  };

  const {
    cleanPackageTitle,
    baseDurationMinutes,
    totalDurationMinutes,
    effectiveEndTime,
    maxAvailableMinutes,
    basePriceIls,
    totalIls,
  } = manifest;
  const isPromoActive = Boolean(manifest.upgradePromo?.isPromoActive);
  const effectivePackageId =
    isPromoActive && manifest.upgradePromo ? manifest.upgradePromo.effectivePackageId : selectedPackage.id;
  const effectiveIdentity = getPackageIdentity(effectivePackageId, cleanPackageTitle);
  const heroTitle = isPromoActive ? effectiveIdentity.name : cleanPackageTitle;
  const heroPriceIls =
    isPromoActive && manifest.upgradePromo ? manifest.upgradePromo.effectiveTierPriceIls : basePriceIls;
  const heroDurationMinutes =
    isPromoActive && manifest.upgradePromo ? manifest.upgradePromo.effectiveDurationMinutes : baseDurationMinutes;
  const effectiveSlotPriceIls = isPromoActive || manifest.addonsPriceIls > 0 ? manifest.subtotalIls : undefined;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-start">
      {/* LEFT 8 COLUMNS: AMAZON-STYLE PRODUCT CONFIGURATOR & FLIGHT CATALOG */}
      <div className="lg:col-span-8 min-w-0 space-y-4 sm:space-y-5">
        {/* PRODUCT HERO BAR (Amazon Product Header + Aviation Telemetry).
            Compact on purpose: the title, a one-line summary and the base price, so the departure
            calendar below starts inside the first desktop screen. */}
        <div className="p-4 sm:p-5 rounded-2xl border border-slate-800 bg-slate-900/80 space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md bg-sky-500/15 border border-sky-500/40 text-sky-300 text-xs font-medium">
                <ShieldCheck className="w-3.5 h-3.5 text-sky-400 shrink-0" aria-hidden="true" />
                <span>{expressCopy.heroBadgePrimary}</span>
                <span className="hidden sm:inline">{expressCopy.heroBadgeSecondary}</span>
              </span>
            </div>
            <span className="hidden sm:inline-flex text-xs font-mono text-emerald-400 bg-emerald-500/10 border border-emerald-500/25 px-2.5 py-0.5 rounded-full">
              <BidiText text={expressCopy.heroSpecsPill} />
            </span>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4">
            <div className="min-w-0">
              <h1 className="text-xl sm:text-2xl font-bold text-white tracking-tight">
                {heroTitle}
              </h1>
              <p className="text-xs sm:text-sm text-slate-300 mt-0.5 leading-relaxed line-clamp-2 lg:line-clamp-1">
                {selectedPackage.shortDesc}
              </p>
            </div>
            <div className="shrink-0 flex sm:flex-col items-baseline sm:items-end justify-between gap-2 sm:gap-0.5 bg-slate-950/80 border border-slate-800 px-3.5 py-2 rounded-xl">
              <span className="text-xs text-slate-400">{calendarCopy.basePackagePrice}</span>
              <div className="flex items-baseline gap-2">
                {isPromoActive && manifest.upgradePromo && manifest.upgradePromo.savingsIls > 0 && (
                  <bdi dir="ltr" className="text-xs line-through font-mono tabular-nums text-slate-400">
                    {formatCurrency(manifest.upgradePromo.strikeOutAnchorSubtotalIls)}
                  </bdi>
                )}
                <bdi dir="ltr" className="text-xl sm:text-2xl font-bold font-mono tabular-nums text-white">
                  {formatCurrency(heroPriceIls)}
                </bdi>
                <span className="text-xs font-mono tabular-nums text-sky-400 font-semibold">
                  / <bdi dir="ltr">{calendarCopy.minutes(heroDurationMinutes)}</bdi>
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* SECTION 1: DEPARTURE DATE & RUNWAY TIME SLOT */}
        <StorefrontDepartureSection
          selectedDate={selectedDate}
          calendarTodayYmd={calendarTodayYmd}
          viewModel={viewModel}
          selectedPackage={selectedPackage}
          selectedSlot={selectedSlot}
          effectiveSlotPriceIls={effectiveSlotPriceIls}
          onSelectSlot={onSelectSlot}
          onSelectPackage={onSelectPackage}
          onClearDurationAddons={onClearDurationAddons}
          loadingSlots={loadingSlots}
          slotsLoadFailed={slotsLoadFailed}
          onRetrySlots={onRetrySlots}
          cleanPackageTitle={heroTitle}
          effectiveEndTime={effectiveEndTime}
          maxAvailableMinutes={maxAvailableMinutes}
          totalDurationMinutes={totalDurationMinutes}
          totalIls={totalIls}
          packagesActionLabel={packagesActionLabel}
          calendarCopy={calendarCopy}
          slotsContainerRef={slotsContainerRef}
          onScrollToSlots={scrollToSlotsPanel}
          onScrollToPackages={scrollToPackagesSection}
          onScrollToBuyBox={scrollToBuyBox}
        />

        {/* SECTION 2: BASE FLIGHT PACKAGE */}
        <StorefrontPackagesSection
          packagesSectionRef={packagesSectionRef}
          selectedDate={selectedDate}
          selectedPackage={selectedPackage}
          visiblePackages={viewModel.packageOptions}
          onSelectPackage={onSelectPackage}
          onOpenBlueprint={setBlueprintPackage}
          calendarCopy={calendarCopy}
          whatIncludedBtn={bpCopy.whatIncludedBtn}
          language={language}
          isRTL={isRTL}
          missionLockedSummary={missionLockedSummary}
          scopeNotice={recreationalScopeNotice}
        />

        {/* SECTION 3 & 4: INCLUDED WORLD TRIOS, QUICK COMBOS & CATEGORIZED ADD-ON MARKETPLACE */}
        {onSelectIncludedRoute && selectedPackage.category === 'recreational' && (
          <IncludedWorldTrioPicker
            effectiveDurationMinutes={totalDurationMinutes}
            selectedRouteId={selectedIncludedRouteId}
            onSelectRoute={onSelectIncludedRoute}
          />
        )}

        <StorefrontAddonsSection
          quickCombos={expressCopy.quickCombos}
          selectedPackage={selectedPackage}
          selectedSlot={selectedSlot}
          slotAdjustment={slotAdjustment}
          durationAvailability={durationAvailability}
          addons={addons}
          selectedAddons={selectedAddons}
          onToggleAddon={onToggleAddon}
          onSetAddons={onSetAddons}
          manifest={manifest}
          addonCopy={addonCopy}
          expressCopy={expressCopy}
          stepCopy={stepCopy}
          promoCopy={promoCopy}
          onScrollToSlots={scrollToSlotsPanel}
        />

        {/* STICKY MOBILE FLIGHT SUMMARY & QUICK-JUMP BAR (Parks above the Buy Box on scroll) */}
        <div ref={stickyBarRef} className="lg:hidden sticky bottom-safe-area-3 z-30 p-3.5 rounded-2xl border border-sky-500/40 bg-slate-950/95 backdrop-blur-md shadow-xl flex items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 text-xs font-mono tabular-nums text-slate-300 truncate">
              <bdi dir="ltr" className="font-semibold text-sky-400">
                {expressCopy.minutesCompact(totalDurationMinutes)}
              </bdi>
              <span aria-hidden="true">•</span>
              <span className="truncate">{formatCalendarDate(selectedDate, language)}</span>
              {selectedSlot?.available && (
                <>
                  <span aria-hidden="true">•</span>
                  <bdi dir="ltr" className="text-sky-400 font-semibold shrink-0">
                    {selectedSlot.startTime}
                  </bdi>
                </>
              )}
            </div>
            <bdi dir="ltr" className="text-base font-mono font-bold tabular-nums text-emerald-400 leading-tight block">
              {formatCurrency(totalIls)}
            </bdi>
          </div>
          <button
            type="button"
            onClick={selectedSlot?.available ? scrollToBuyBox : scrollToSlotsPanel}
            className="shrink-0 px-4 py-2.5 rounded-xl bg-sky-500 hover:bg-sky-400 text-slate-950 font-mono text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 touch-manipulation cursor-pointer"
          >
            {selectedSlot?.available ? calendarCopy.jumpToCheckout : calendarCopy.jumpToTimes}
          </button>
        </div>
      </div>

      {/* RIGHT 4 COLUMNS: STICKY EXPRESS "BUY BOX" & EXPRESS PILOT CHECKOUT */}
      <StorefrontBuyBox
        buyBoxFormRef={buyBoxFormRef}
        selectedDate={selectedDate}
        selectedPackage={selectedPackage}
        selectedSlot={selectedSlot}
        slotAdjustment={slotAdjustment}
        onChangeSlotTime={scrollToSlotsPanel}
        manifest={manifest}
        expressCopy={expressCopy}
        stepCopy={stepCopy}
        promoCopy={promoCopy}
        onToggleAddon={onToggleAddon}
        onSelectPackage={onSelectPackage}
        pilot={pilot}
        voucher={voucher}
        isSwitchingGrid={isSwitchingGrid}
        isSubmitting={isSubmitting}
        checkoutError={checkoutError}
        onSubmitBooking={onSubmitBooking}
        accountNotice={accountNotice}
        subscriptionCheckout={subscriptionCheckout}
        extraFields={extraFields}
        agreements={agreements}
        extraDiscountLines={extraDiscountLines}
      />

      {/* MISSION BLUEPRINT / WHAT'S INCLUDED INTERACTIVE MODAL DIALOG */}
      {blueprintPackage && (
        <PackageInclusionsDialog
          pkg={blueprintPackage}
          copy={bpCopy}
          isRTL={isRTL}
          onClose={() => setBlueprintPackage(null)}
          onSelect={onSelectPackage}
          overlayClassName="bg-slate-950/80 backdrop-blur-md items-center justify-center p-4 px-safe-area-4 pb-safe-area-4"
          panelClassName="relative max-w-2xl w-full rounded-2xl border border-sky-500/40 bg-slate-900 shadow-2xl p-6 sm:p-8 space-y-6 max-h-[90dvh] overflow-y-auto overscroll-contain text-start"
          selectButtonClassName="w-full sm:w-auto"
        />
      )}
    </div>
  );
}
