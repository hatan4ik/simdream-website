'use client';

import React, { useRef, useState } from 'react';
import { Zap } from 'lucide-react';
import { PackageInclusionsDialog } from '@/components/scheduler/PackageInclusionsDialog';
import { StorefrontAddonsSection, type QuickComboPreset } from '@/components/scheduler/StorefrontAddonsSection';
import { StorefrontBuyBox } from '@/components/scheduler/StorefrontBuyBox';
import { StorefrontDepartureSection } from '@/components/scheduler/StorefrontDepartureSection';
import { StorefrontPackagesSection } from '@/components/scheduler/StorefrontPackagesSection';
import { useSchedulerViewModel } from '@/components/scheduler/hooks';
import { STOREFRONT_ADDON_COPY, STOREFRONT_CALENDAR_COPY } from './storefront-copy';
import type { BookingVoucher } from '@/components/booking/hooks';
import type { FlightAddon, FlightSlot, MissionManifestCalculation, SimulatorPackage } from '@/types';
import { formatCurrency } from '@/lib/utils';
import { useLanguage } from '@/lib/i18n/language-context';
import { formatCalendarDate } from '@/lib/i18n/calendar-presentation';
import type { DurationAvailability } from '@/lib/scheduler/availability-view-model';
import { getPackageIdentity, SCHEDULER_STEP1_COPY } from '@/lib/scheduler/package-selector-copy';
import { getUpgradePromoCopy, type SlotAdjustment } from '@/lib/booking/client';
import { BOOKING_BLUEPRINT_COPY } from '@/lib/i18n/booking-blueprint-copy';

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
  onToggleAddon: (addonId: string) => void;
  onSetAddons: (addonIds: string[]) => void;
  onClearDurationAddons?: () => void;
  manifest: MissionManifestCalculation;
  // Pilot Form State
  pilotName: string;
  onChangePilotName: (val: string) => void;
  pilotEmail: string;
  onChangePilotEmail: (val: string) => void;
  pilotPhone: string;
  onChangePilotPhone: (val: string) => void;
  notes: string;
  onChangeNotes: (val: string) => void;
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
}

const QUICK_COMBOS: QuickComboPreset[] = [
  {
    id: 'combo-eu-captain',
    badge: 'MOST POPULAR',
    title: 'Cold & Dark Startup + Classical EU Trio',
    subtitle: 'Power up the 737 MAX from a dark cockpit (+30m) & fly Heathrow, CDG & Schiphol (+40m)',
    addonIds: ['addon-cold-dark', 'addon-classical-eu'],
  },
  {
    id: 'combo-extreme-ops',
    badge: 'PRO PILOT',
    title: 'Crosswind/IFR Storm + Extreme World Approaches',
    subtitle: 'Battle live gusts & low-visibility ILS (+30m) plus Paro, Hong Kong Kai Tak & Innsbruck (+25m)',
    addonIds: ['addon-xwind-ifr', 'addon-extreme-airports'],
  },
  {
    id: 'combo-med-guest',
    badge: 'SHARED FLIGHT',
    title: 'Mediterranean Islands Trio + Extra Cockpit Guest',
    subtitle: 'Corfu, Skiathos & Nice approaches (+40m), shared with one additional cockpit observer',
    addonIds: ['addon-med-islands', 'addon-extra-seat'],
  },
];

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
  onToggleAddon,
  onSetAddons,
  onClearDurationAddons,
  manifest,
  pilotName,
  onChangePilotName,
  pilotEmail,
  onChangePilotEmail,
  pilotPhone,
  onChangePilotPhone,
  notes,
  onChangeNotes,
  voucher,
  isSubmitting,
  checkoutError,
  onSubmitBooking,
  accountNotice,
  subscriptionCheckout,
  extraFields,
  agreements,
  extraDiscountLines,
}: AmazonFlightStorefrontProps) {
  const { language, isRTL } = useLanguage();
  const bpCopy = BOOKING_BLUEPRINT_COPY[language] || BOOKING_BLUEPRINT_COPY.en;
  const calendarCopy = STOREFRONT_CALENDAR_COPY[language] || STOREFRONT_CALENDAR_COPY.en;
  const addonCopy = STOREFRONT_ADDON_COPY[language] || STOREFRONT_ADDON_COPY.en;
  const stepCopy = SCHEDULER_STEP1_COPY[language] || SCHEDULER_STEP1_COPY.en;
  const promoCopy = getUpgradePromoCopy(language);
  const selectedIdentity = getPackageIdentity(selectedPackage.id, language, selectedPackage.title);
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
    buyBoxFormRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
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

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-start">
      {/* LEFT 8 COLUMNS: AMAZON-STYLE PRODUCT CONFIGURATOR & FLIGHT CATALOG */}
      <div className="lg:col-span-8 min-w-0 space-y-4 sm:space-y-5">
        {/* PRODUCT HERO BAR (Amazon Product Header + Aviation Telemetry).
            Compact on purpose: the title, a one-line summary and the base price, so the departure
            calendar below starts inside the first desktop screen. */}
        <div className="p-4 sm:p-5 rounded-2xl border border-slate-800 bg-gradient-to-br from-slate-900/95 via-slate-900/80 to-slate-950 shadow-xl space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md bg-amber-500/15 border border-amber-500/40 text-amber-300 text-[10px] sm:text-[11px] font-mono font-bold uppercase tracking-wider">
                <Zap className="w-3 h-3 fill-amber-400 text-amber-400 shrink-0" />
                <span>PRIME FLIGHT DECK</span>
                <span className="hidden sm:inline">• INSTANT CONFIRMATION</span>
              </span>
            </div>
            <span className="hidden sm:inline-flex text-[11px] font-mono text-emerald-400 bg-emerald-500/10 border border-emerald-500/25 px-2.5 py-0.5 rounded-full">
              ● 1:1 Scale Boeing 737 MAX-8 • Tel Aviv (Gershon Shatz 36) • Age 10+
            </span>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4">
            <div className="min-w-0">
              <h1 className="text-xl sm:text-2xl font-black text-white tracking-tight">
                {cleanPackageTitle}
              </h1>
              <p className="text-xs sm:text-sm text-slate-300 mt-0.5 leading-relaxed line-clamp-2 lg:line-clamp-1">
                {selectedPackage.shortDesc}
              </p>
            </div>
            <div className="shrink-0 flex sm:flex-col items-baseline sm:items-end justify-between gap-2 sm:gap-0.5 bg-slate-950/80 border border-slate-800 px-3.5 py-2 rounded-xl">
              <span className="text-[10px] font-mono uppercase text-slate-400">{calendarCopy.basePackagePrice}</span>
              <div className="flex items-baseline gap-2">
                <span className="text-xl sm:text-2xl font-black font-mono text-white">
                  {formatCurrency(basePriceIls)}
                </span>
                <span className="text-xs font-mono text-sky-400 font-bold">
                  / {calendarCopy.minutes(baseDurationMinutes)}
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
          selectedSlot={selectedSlot}
          onSelectSlot={onSelectSlot}
          onSelectPackage={onSelectPackage}
          onClearDurationAddons={onClearDurationAddons}
          loadingSlots={loadingSlots}
          slotsLoadFailed={slotsLoadFailed}
          onRetrySlots={onRetrySlots}
          cleanPackageTitle={cleanPackageTitle}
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
          selectedIdentityName={selectedIdentity.name}
          totalDurationMinutes={totalDurationMinutes}
          visiblePackages={viewModel.packageOptions}
          onSelectPackage={onSelectPackage}
          onOpenBlueprint={setBlueprintPackage}
          calendarCopy={calendarCopy}
          whatIncludedBtn={bpCopy.whatIncludedBtn}
          language={language}
          isRTL={isRTL}
        />

        {/* SECTION 3 & 4: QUICK COMBOS & CATEGORIZED ADD-ON MARKETPLACE */}
        <StorefrontAddonsSection
          quickCombos={QUICK_COMBOS}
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
          stepCopy={stepCopy}
          promoCopy={promoCopy}
          onScrollToSlots={scrollToSlotsPanel}
        />

        {/* STICKY MOBILE FLIGHT SUMMARY & QUICK-JUMP BAR (Parks above the Buy Box on scroll) */}
        <div className="lg:hidden sticky bottom-safe-area-3 z-30 p-3.5 rounded-2xl border border-amber-500/40 bg-slate-950/95 backdrop-blur-md shadow-2xl flex items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 text-[11px] font-mono text-slate-300 truncate">
              <span className="font-bold text-sky-400">{totalDurationMinutes}m</span>
              <span>•</span>
              <span className="truncate">{formatCalendarDate(selectedDate, language)}</span>
              {selectedSlot?.available && (
                <bdi dir="ltr" className="text-amber-400 font-bold shrink-0">
                  • {selectedSlot.startTime}
                </bdi>
              )}
            </div>
            <div className="text-base font-mono font-black text-emerald-400 leading-tight">
              {formatCurrency(totalIls)}
            </div>
          </div>
          <button
            type="button"
            onClick={selectedSlot?.available ? scrollToBuyBox : scrollToSlotsPanel}
            className="shrink-0 px-4 py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-mono text-xs font-black shadow-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300 touch-manipulation cursor-pointer"
          >
            {selectedSlot?.available ? calendarCopy.jumpToCheckout : calendarCopy.jumpToTimes}
          </button>
        </div>
      </div>

      {/* RIGHT 4 COLUMNS: STICKY AMAZON "BUY BOX" & EXPRESS PILOT CHECKOUT */}
      <StorefrontBuyBox
        buyBoxFormRef={buyBoxFormRef}
        selectedDate={selectedDate}
        selectedPackage={selectedPackage}
        selectedSlot={selectedSlot}
        manifest={manifest}
        stepCopy={stepCopy}
        promoCopy={promoCopy}
        onToggleAddon={onToggleAddon}
        pilotName={pilotName}
        onChangePilotName={onChangePilotName}
        pilotEmail={pilotEmail}
        onChangePilotEmail={onChangePilotEmail}
        pilotPhone={pilotPhone}
        onChangePilotPhone={onChangePilotPhone}
        notes={notes}
        onChangeNotes={onChangeNotes}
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
          panelClassName="relative max-w-2xl w-full rounded-2xl border-2 border-sky-500/40 bg-slate-900 shadow-2xl p-6 sm:p-8 space-y-6 max-h-[90vh] overflow-y-auto"
          selectButtonClassName="w-full sm:w-auto font-black bg-amber-400 hover:bg-amber-300 text-slate-950 px-6"
        />
      )}
    </div>
  );
}
