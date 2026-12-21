'use client';

import { useEffect, useId, useRef, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { useLanguage } from '@/lib/i18n/language-context';
import { useBookingSchedulerCopy } from '@/lib/i18n/use-booking-scheduler-copy';
import { isWixBrowserClientConfigured } from '@/lib/wix/member-client-config';
import { wixServiceIdFor } from '@/lib/wix/catalog';
import { isGiftCertificateCode } from '@/lib/catalog/gift-voucher-packages';
import { isMissionAddonCapReached } from '@/lib/scheduler/mission-upgrade-promo';
import {
  STEP_ADDONS, STEP_DATE_SLOT, STEP_PILOT,
  resolveCheckoutMode, stepAfterSlot, stepBeforePilot,
} from '@/lib/booking/client';
import {
  AddonsStep, BookingAccountNotice, BookingErrorAlert, BookingLoadingFallback, BookingStepper,
  BookingStorefrontView, BookingViewSwitcher, DateSlotStep, PilotManifestStep, RouteIntentBanner,
  WixSubscriptionBanner, useAddonControls, bookingExtraSlots, resolveWixPaidAddonIds, useBookingCheckout, useBookingExtras,
  useBookingManifest, useBookingPricing, useBookingSchedule, useBookingSelection, useBookingStep,
  useBookingUrlIntent, usePilotDetails, type BookingViewMode,
} from '@/components/booking';

/** `/book`: thin booking orchestrator wiring hooks, steps and pure rules (docs/MODULARITY.md). */
function BookContent() {
  const searchParams = useSearchParams();
  const { t, language, localizedPackages, localizedAddons } = useLanguage();
  const formId = useId();
  const { wixSubscription: wixSubscriptionCopy } = useBookingSchedulerCopy();
  const [bookingViewMode, setBookingViewMode] = useState<BookingViewMode>('wizard');
  const [addonsStepOpened, setAddonsStepOpened] = useState(false);
  const [hasCouponApplied, setHasCouponApplied] = useState(false);

  // Express Shop is desktop-only (>= 640px): reset to guided wizard whenever the viewport narrows.
  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return;
    const mediaQuery = window.matchMedia('(max-width: 639px)');
    const syncMobileWizard = (matches: boolean) => {
      if (matches) setBookingViewMode('wizard');
    };
    syncMobileWizard(mediaQuery.matches);
    const onChange = (event: MediaQueryListEvent) => syncMobileWizard(event.matches);
    mediaQuery.addEventListener('change', onChange);
    return () => mediaQuery.removeEventListener('change', onChange);
  }, []);

  const intent = useBookingUrlIntent(searchParams);
  const [hasGiftCertificateCode, setHasGiftCertificateCode] = useState(() =>
    isGiftCertificateCode(intent.initialVoucherCode)
  );
  const prevInitialCodeRef = useRef(intent.initialVoucherCode);
  const isIncomingGiftCert =
    intent.initialVoucherCode !== prevInitialCodeRef.current && isGiftCertificateCode(intent.initialVoucherCode);
  const selection = useBookingSelection({ searchParams, intent, localizedPackages, localizedAddons });
  const { activePackage, isNoiseFreeBooking, isWixSubscriptionRedemption, selectedAddons } = selection;
  const pilot = usePilotDetails();
  const schedule = useBookingSchedule({ selectedPackage: selection.selectedPackage, requiredMissionMinutes: selection.requiredMissionMinutes, selectedAddonIds: selection.selectedAddons });
  const { selectedDate, selectedSlot } = schedule;
  const { currentStep, setCurrentStep } = useBookingStep(isNoiseFreeBooking);
  const stepContainerRef = useRef<HTMLDivElement>(null);
  const prevStepRef = useRef<number | null>(null);

  useEffect(() => {
    if (!schedule.browserIsraelToday || bookingViewMode !== 'wizard') return;
    if (prevStepRef.current !== null && prevStepRef.current !== currentStep) {
      stepContainerRef.current?.querySelector<HTMLHeadingElement>('h1')?.focus({ preventScroll: false });
    }
    prevStepRef.current = currentStep;
  }, [currentStep, bookingViewMode, schedule.browserIsraelToday]);

  const manifestInput = { activePackage, selectedSlot, selectedAddons, scopedAddons: selection.scopedAddons };
  const { basePriceIls, subtotalIls, upgradePromo } = useBookingManifest(manifestInput, 0);
  const effectivePackageId = upgradePromo?.isPromoActive ? upgradePromo.effectivePackageId : activePackage.id;
  const { canUseWixNativeCheckout, requiresUnsupportedLocalCheckout } = resolveCheckoutMode({
    isWixSubscriptionRedemption,
    wixBookingsAuthoritative: schedule.wixBookingsAuthoritative,
    wixBookingFrontendActive: isWixBrowserClientConfigured(),
    effectivePackageWixMapped: Boolean(wixServiceIdFor(effectivePackageId)),
  });
  const wixPaidAddonIds = resolveWixPaidAddonIds(selectedAddons, upgradePromo);
  const extras = useBookingExtras({
    // The tier actually bought: a promo upgraded by add-ons is a normal 90/120 booking, not the Discounted Promotion.
    packageId: effectivePackageId,
    flightDate: selectedDate,
    subtotalIls,
    basePriceIls,
    effectiveTierPriceIls: upgradePromo?.isPromoActive ? upgradePromo.effectiveTierPriceIls : undefined,
    wixAuthoritative: schedule.wixBookingsAuthoritative,
    canUseWixNativeCheckout,
    isWixSubscriptionRedemption,
    selectedSlot,
    isNoiseFreeBooking,
    hasCouponApplied,
    selectedAddonIds: wixPaidAddonIds,
    pilotEmail: pilot.pilotEmail,
    pilotPhone: pilot.pilotPhone,
    suppressBirthdayDiscount: hasGiftCertificateCode || isIncomingGiftCert,
  });
  const { wixDraft, voucher, manifest, displayManifest, displayTotalAmount } = useBookingPricing({
    manifestInput,
    selectedDate,
    pilot,
    activeRequestedRoute: selection.activeRequestedRoute,
    activeAdventure: selection.activeAdventure,
    initialVoucherCode: intent.initialVoucherCode,
    isWixSubscriptionRedemption,
    canUseWixNativeCheckout,
    upgradePromo,
    birthday: extras.birthday,
    loyalty: extras.loyalty,
    copy: t.booking,
  });
  useEffect(() => {
    setHasCouponApplied(voucher.isCouponApplied);
  }, [voucher.isCouponApplied]);
  useEffect(() => {
    prevInitialCodeRef.current = intent.initialVoucherCode;
    setHasGiftCertificateCode(
      isGiftCertificateCode(voucher.voucherCode) || isGiftCertificateCode(voucher.appliedCouponCode ?? '')
    );
  }, [intent.initialVoucherCode, voucher.voucherCode, voucher.appliedCouponCode]);
  const checkout = useBookingCheckout({
    activePackage,
    selectedDate,
    selectedSlot,
    pilot,
    selectedAddons,
    addons: selection.scopedAddons,
    upgradePromo,
    activeRequestedRoute: selection.activeRequestedRoute,
    activeAdventure: selection.activeAdventure,
    isWixSubscriptionRedemption,
    canUseWixNativeCheckout,
    requiresUnsupportedLocalCheckout,
    voucher,
    wixDraft,
    wixSubscriptionCopy,
    language,
    copy: t.booking,
    birthdayDiscountApplied: extras.birthday.discountIls > 0,
    loyaltyDiscountApplied: extras.loyalty.discountIls > 0,
    onSlotMissing: () => {
      if (bookingViewMode === 'storefront') {
        document.getElementById('storefront-departure-section')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      } else {
        setCurrentStep(STEP_DATE_SLOT);
      }
    },
    extraValidation: extras.validate,
    wixCartNote: extras.wixCartNote,
  });
  const addonControls = useAddonControls({
    selectedAddons,
    setSelectedAddons: selection.setSelectedAddons,
    localizedAddons,
    scopedAddons: selection.scopedAddons,
    selectedSlot,
    packageCategory: activePackage.category,
    baseDurationMinutes: manifest.baseDurationMinutes,
    totalDurationMinutes: manifest.totalDurationMinutes,
    maxSlotMinutes: manifest.maxAvailableMinutes,
    durationAvailability: schedule.durationAvailability,
    isSwitchingGrid: schedule.isSwitchingGrid,
  });
  const subscriptionCheckout = isWixSubscriptionRedemption
    ? { notice: wixSubscriptionCopy.description, cta: wixSubscriptionCopy.checkoutLabel }
    : undefined;
  const skipAddonsStep = isNoiseFreeBooking || (selection.hasSelectedRouteAddon && !addonsStepOpened);
  const canOpenOptionalAddons = !isNoiseFreeBooking && selection.hasSelectedRouteAddon && !addonsStepOpened && !isMissionAddonCapReached(selectedAddons, selection.scopedAddons);
  const routeTitle =
    (intent.selectedRoute && intent.experiencesCopy?.routes[intent.selectedRoute.id]?.title) ||
    selection.selectedRouteAddon?.name;
  const missionLockedSummary = !isNoiseFreeBooking && selection.hasSelectedRouteAddon && routeTitle
    ? { title: routeTitle, minutes: manifest.totalDurationMinutes, priceIls: subtotalIls }
    : null;

  return (
    <div
      className="flex-1 w-full min-w-0 py-5 sm:py-6 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto space-y-4 sm:space-y-5"
      data-slots-state={schedule.slotsState}
    >
      <BookingViewSwitcher mode={bookingViewMode} onChange={setBookingViewMode} />

      <RouteIntentBanner
        selectedRoute={selection.activeRequestedRoute ?? intent.selectedRoute}
        requestedRoute={selection.activeRequestedRoute}
        selectedAdventure={intent.selectedAdventure}
        experiencesCopy={intent.experiencesCopy}
        selectedRouteAddon={selection.selectedRouteAddon}
        hasSelectedRouteAddon={selection.hasSelectedRouteAddon}
        isNoiseFreeBooking={isNoiseFreeBooking}
        upgradePromo={upgradePromo}
        totalDurationMinutes={manifest.totalDurationMinutes}
        subtotalIls={subtotalIls}
      />

      {checkout.bookingError && bookingViewMode === 'wizard' && <BookingErrorAlert message={checkout.bookingError} />}
      {bookingViewMode === 'wizard' && <BookingAccountNotice framed />}
      {isWixSubscriptionRedemption && <WixSubscriptionBanner copy={wixSubscriptionCopy} />}

      {!schedule.browserIsraelToday ? (
        <BookingLoadingFallback />
      ) : bookingViewMode === 'storefront' ? (
        <BookingStorefrontView
          selection={selection}
          schedule={schedule}
          pilot={pilot}
          voucher={voucher}
          checkout={checkout}
          addonControls={addonControls}
          displayManifest={displayManifest}
          extraSlots={bookingExtraSlots(extras, 'storefront')}
          subscriptionCheckout={subscriptionCheckout}
          missionLockedSummary={missionLockedSummary}
        />
      ) : (
        <>
          <BookingStepper isNoiseFreeBooking={skipAddonsStep} currentStep={currentStep} onSelectStep={setCurrentStep} />

          <div ref={stepContainerRef}>
          {currentStep === STEP_DATE_SLOT && (
            <DateSlotStep
              schedule={schedule}
              selectedPackage={activePackage}
              packages={selection.scopedPackages}
              onSelectPackage={selection.handleSelectPackage}
              manifest={manifest}
              selectedAddonIds={selectedAddons}
              addons={selection.scopedAddons}
              onToggleAddon={addonControls.toggleAddon}
              onClearDurationAddons={addonControls.clearDurationAddons}
              isNoiseFreeBooking={isNoiseFreeBooking}
              skipAddonsStep={skipAddonsStep}
              missionLockedSummary={missionLockedSummary}
              onContinue={() => setCurrentStep(stepAfterSlot(skipAddonsStep))}
            />
          )}

          {!isNoiseFreeBooking && currentStep === STEP_ADDONS && (
            <AddonsStep
              formId={formId}
              activePackage={activePackage}
              addons={selection.scopedAddons}
              selectedAddonIds={selectedAddons}
              selectedSlot={selectedSlot}
              slotAdjustment={schedule.slotAdjustment}
              durationAvailability={schedule.durationAvailability}
              manifest={manifest}
              selectedIncludedRouteId={selection.activeRequestedRoute?.id ?? null}
              onSelectIncludedRoute={selection.handleSelectIncludedRoute}
              onToggleAddon={addonControls.toggleAddon}
              onBack={() => setCurrentStep(STEP_DATE_SLOT)}
              onContinue={() => setCurrentStep(STEP_PILOT)}
            />
          )}

          {currentStep === STEP_PILOT && (
            <PilotManifestStep
              formId={formId}
              onSubmit={checkout.handleCompleteBooking}
              pilot={pilot}
              isWixSubscriptionRedemption={isWixSubscriptionRedemption}
              packageId={activePackage.id}
              manifest={manifest}
              selectedDate={selectedDate}
              selectedSlot={selectedSlot}
              slotAdjustment={schedule.slotAdjustment}
              onChangeSlotTime={() => setCurrentStep(STEP_DATE_SLOT)}
              isSwitchingGrid={schedule.isSwitchingGrid}
              selectedAddonIds={selectedAddons}
              addons={localizedAddons}
              onRemoveAddon={addonControls.toggleAddon}
              onOpenAddons={canOpenOptionalAddons ? () => { setAddonsStepOpened(true); setCurrentStep(STEP_ADDONS); } : undefined}
              onSwitchPackage={selection.handleSelectPackage}
              voucher={voucher}
              canUseWixNativeCheckout={canUseWixNativeCheckout}
              displayTotalAmount={displayTotalAmount}
              isSubmitting={checkout.isSubmitting}
              subscriptionCheckout={subscriptionCheckout}
              {...bookingExtraSlots(extras, 'wizard')}
              onBack={() => setCurrentStep(stepBeforePilot(skipAddonsStep))}
            />
          )}
          </div>
        </>
      )}
    </div>
  );
}

export default function BookPage() {
  // No Suspense boundary: layout's connection() makes this route per-request, keeping the frame on first paint.
  return <BookContent />;
}
