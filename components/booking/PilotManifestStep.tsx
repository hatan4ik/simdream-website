'use client';

import type { FormEvent, ReactNode } from 'react';
import { ChevronLeft } from 'lucide-react';
import type { FlightAddon, FlightSlot, MissionManifestCalculation, SimulatorPackage } from '@/types';
import { Button } from '@/components/ui/Button';
import { useLanguage } from '@/lib/i18n/language-context';
import type { SlotAdjustment } from '@/lib/booking/client';
import { CheckoutSubmit } from './CheckoutSubmit';
import { OrderSummary } from './OrderSummary';
import { PilotManifestForm } from './PilotManifestForm';
import { SlotAdjustmentBanner } from './SlotAdjustmentBanner';
import { VoucherRedeem } from './VoucherRedeem';
import type { BookingVoucher, PilotDetails } from './hooks';

interface PilotManifestStepProps {
  /** Unique prefix for element ids (the page's `useId()`). */
  formId: string;
  onSubmit: (event: FormEvent) => void;
  pilot: PilotDetails;
  isWixSubscriptionRedemption: boolean;
  packageId?: string;
  manifest: MissionManifestCalculation;
  selectedDate: string;
  selectedSlot: FlightSlot | null;
  slotAdjustment?: SlotAdjustment | null;
  onChangeSlotTime?: () => void;
  isSwitchingGrid?: boolean;
  selectedAddonIds: string[];
  /** The localized catalog the selected add-on ids are resolved against. */
  addons: FlightAddon[];
  /** Optional handler to remove an add-on directly from the summary. */
  onRemoveAddon?: (addonId: string) => void;
  /** Optional escape hatch for Mission-Locked World Trio buyers to add Step-2 upgrades. */
  onOpenAddons?: () => void;
  /** Optional 1-click package switch when a scanned Gift Certificate targets another duration. */
  onSwitchPackage?: (pkg: SimulatorPackage) => void;
  voucher: BookingVoucher;
  canUseWixNativeCheckout: boolean;
  /** The payable total shown in the summary and on the button. */
  displayTotalAmount: number;
  isSubmitting: boolean;
  /** Present while redeeming a Wix subscription. */
  subscriptionCheckout?: { cta: string };
  onBack: () => void;

  // ---- SEAMS for feature modules (all optional; nothing renders when omitted) ----
  /** Extra pilot fields, rendered after "special requests" in the pilot form column. */
  extraFields?: ReactNode;
  /** Mandatory agreements (for example consent), rendered inside the summary card directly above the submit button. */
  agreements?: ReactNode;
  /** Extra discount rows (for example a birthday discount), rendered under the voucher line in the order summary. */
  extraDiscountLines?: ReactNode;
}

/**
 * STEP 3 ("Pilot in Command Details"): the pilot manifest form on one side, the order summary with
 * the redeem area, agreements and submit button on the other. This is the `<form>` that submits the
 * booking.
 */
export function PilotManifestStep({
  formId,
  onSubmit,
  pilot,
  isWixSubscriptionRedemption,
  packageId,
  manifest,
  selectedDate,
  selectedSlot,
  slotAdjustment = null,
  onChangeSlotTime,
  isSwitchingGrid = false,
  selectedAddonIds,
  addons,
  onRemoveAddon,
  onOpenAddons,
  onSwitchPackage,
  voucher,
  canUseWixNativeCheckout,
  displayTotalAmount,
  isSubmitting,
  subscriptionCheckout,
  onBack,
  extraFields,
  agreements,
  extraDiscountLines,
}: PilotManifestStepProps) {
  const { t, isRTL } = useLanguage();

  return (
    <form onSubmit={onSubmit} className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start max-w-6xl mx-auto">
      <PilotManifestForm
        formId={formId}
        pilot={pilot}
        isWixSubscriptionRedemption={isWixSubscriptionRedemption}
        extraFields={extraFields}
      />

      <div className="lg:col-span-5 space-y-6 lg:sticky lg:top-[var(--site-chrome-offset)]">
        <SlotAdjustmentBanner adjustment={slotAdjustment} onChangeTime={onChangeSlotTime} />
        <OrderSummary
          packageId={packageId}
          manifest={manifest}
          selectedDate={selectedDate}
          selectedSlot={selectedSlot}
          selectedAddonIds={selectedAddonIds}
          addons={addons}
          onRemoveAddon={onRemoveAddon}
          onOpenAddons={onOpenAddons}
          discount={{
            amountIls: voucher.voucherDiscount,
            label: voucher.appliedCodeLabel,
            code: voucher.appliedCodeDisplay,
          }}
          totalIls={displayTotalAmount}
          extraDiscountLines={extraDiscountLines}
          redeem={
            <VoucherRedeem
              formId={formId}
              voucher={voucher}
              canUseWixNativeCheckout={canUseWixNativeCheckout}
              onSwitchPackage={onSwitchPackage}
            />
          }
        >
          {agreements}
          <CheckoutSubmit
            isSubmitting={isSubmitting}
            disabled={isSwitchingGrid || voucher.isVerifyingVoucher}
            totalIls={displayTotalAmount}
            canUseWixNativeCheckout={canUseWixNativeCheckout}
            subscriptionCheckout={subscriptionCheckout}
          />
        </OrderSummary>

        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={onBack}
          className="text-xs"
        >
          <ChevronLeft className={`w-3.5 h-3.5 ${isRTL ? 'rotate-180' : ''}`} />
          <span>{t.booking.back}</span>
        </Button>
      </div>
    </form>
  );
}
