'use client';

import type { FlightAddon, FlightSlot, MissionUpgradePromo, SimulatorPackage } from '@/types';
import type { WorldRouteMeta } from '@/lib/data/experience-routes-meta';
import type { BookingAdventureIntent } from './use-booking-url-intent';
import { buildWixMissionNotes, presentManifestWithDraft, resolveWixBookingTarget, type WixBirthdayClaimPilot } from '@/lib/booking/client';
import { wixServiceIdFor } from '@/lib/wix/catalog';
import type { translations } from '@/lib/i18n/translations';
import { useBookingManifest, type PilotDetails } from './use-booking-form-state';
import { useBookingVoucher } from './use-booking-voucher';
import { useWixCheckoutDraft } from './use-wix-checkout-draft';

interface UseBookingPricingArgs {
  manifestInput: {
    activePackage: SimulatorPackage;
    selectedSlot: FlightSlot | null;
    selectedAddons: string[];
    scopedAddons: FlightAddon[];
  };
  selectedDate: string;
  pilot: PilotDetails;
  activeRequestedRoute?: WorldRouteMeta;
  activeAdventure?: BookingAdventureIntent;
  initialVoucherCode: string;
  isWixSubscriptionRedemption: boolean;
  canUseWixNativeCheckout: boolean;
  /** Active promotional tier bump-up from the manifest, when 1–2 mission add-ons upgrade the tier. */
  upgradePromo?: MissionUpgradePromo;
  /** The birthday discount in whole shekels (0 on every path that cannot apply it). */
  birthday: {
    discountIls: number;
    /** Browser-memory birth date used only to invalidate an old Wix draft. */
    value: string;
    /** Server issue step for the opaque Wix pricing-provider claim, bound to the pilot's contact. */
    createWixBirthdayPricingClaim: (pilot: WixBirthdayClaimPilot) => Promise<{ fieldId: string; token: string } | null>;
  };
  /** Optional Crew Club Flight Credits offset (0 when disabled or not applied). */
  loyalty?: {
    discountIls: number;
    selectedUpgradeId?: string | null;
    createWixLoyaltyPricingClaim: (pilot: WixBirthdayClaimPilot) => Promise<{ fieldId: string; token: string } | null>;
  };
  copy: (typeof translations)['en']['booking'];
}

/**
 * Price, vouchers and the Wix cart. A local voucher must cover the subtotal less the birthday discount;
 * the manifest carries both reductions, so every total on the page (summary, buy box, button) agrees.
 * `displayTotalAmount` is the Wix cart's own calculated total while a Wix draft is active.
 */
export function useBookingPricing(args: UseBookingPricingArgs) {
  const { manifestInput, selectedDate, pilot, activeRequestedRoute, activeAdventure, upgradePromo, birthday, loyalty, copy } = args;
  const { activePackage, selectedSlot, selectedAddons, scopedAddons } = manifestInput;
  const loyaltyDiscountIls = loyalty?.discountIls ?? 0;
  const createPricingClaim = async (pilotContact: WixBirthdayClaimPilot) =>
    birthday.discountIls > 0
      ? birthday.createWixBirthdayPricingClaim(pilotContact)
      : loyaltyDiscountIls > 0 && loyalty
        ? loyalty.createWixLoyaltyPricingClaim(pilotContact)
        : null;
  const { packageId: wixPackageId, addonIds: wixPaidAddonIds } = resolveWixBookingTarget(
    activePackage.id,
    selectedAddons,
    upgradePromo,
    (id) => Boolean(wixServiceIdFor(id))
  );
  const adventureSummary = activeAdventure
    ? { id: activeAdventure.id, title: activeAdventure.title }
    : undefined;
  const bookingNotes = buildWixMissionNotes(
    pilot.notes,
    selectedAddons,
    activeRequestedRoute,
    scopedAddons,
    upgradePromo?.isPromoActive ? upgradePromo.effectiveDurationMinutes : undefined,
    adventureSummary
  );
  const wixDraft = useWixCheckoutDraft({
    packageId: wixPackageId,
    selectedDate,
    selectedSlot,
    pilotName: pilot.pilotName,
    pilotEmail: pilot.pilotEmail,
    pilotPhone: pilot.pilotPhone,
    notes: bookingNotes,
    birthdayValue: birthday.value,
    birthdayDiscountApplied: birthday.discountIls > 0,
    loyaltyRedeemIls: loyaltyDiscountIls,
    loyaltyUpgradeId: loyalty?.selectedUpgradeId ?? undefined,
    addonIds: wixPaidAddonIds,
    requestedRouteId: activeRequestedRoute?.id,
    selectedAdventureId: activeAdventure?.id,
    createBirthdayPricingClaim: createPricingClaim,
    messages: {
      errorSelectSlot: copy.errorSelectSlot,
      paymentStartFailed: copy.paymentStartFailed,
      errorFullNameRequired: copy.errorFullNameRequired,
      errorValidEmailRequired: copy.errorValidEmailRequired,
      errorValidPhoneRequired: copy.errorValidPhoneRequired,
    },
  });
  const voucher = useBookingVoucher({
    initialVoucherCode: args.initialVoucherCode,
    activePackageId: activePackage.id,
    isWixSubscriptionRedemption: args.isWixSubscriptionRedemption,
    canUseWixNativeCheckout: args.canUseWixNativeCheckout,
    birthdayDiscountApplied: birthday.discountIls > 0,
    loyaltyDiscountApplied: loyaltyDiscountIls > 0,
    pilotName: pilot.pilotName,
    pilotEmail: pilot.pilotEmail,
    pilotPhone: pilot.pilotPhone,
    draft: wixDraft,
    copy,
  });
  const manifest = useBookingManifest(manifestInput, voucher.voucherDiscount + birthday.discountIls + loyaltyDiscountIls);
  const { displayManifest, displayTotalAmount } = presentManifestWithDraft(manifest, wixDraft.activeDraft);
  return { wixDraft, voucher, manifest, displayManifest, displayTotalAmount };
}
