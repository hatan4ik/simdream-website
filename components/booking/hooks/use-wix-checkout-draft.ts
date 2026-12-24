'use client';

import { useRef, useState } from 'react';
import type { FlightSlot } from '@/types';
import {
  buildWixCheckoutDraftKey,
  pickActiveWixCheckoutDraft,
  prepareWixCheckoutDraft,
  WixDraftPrepareError,
  type WixBirthdayClaimPilot,
  type WixCheckoutDraftState,
} from '@/lib/booking/client';
import { normalizeWixEmail, normalizeWixPhone, splitWixContactName } from '@/lib/wix/checkout-prefill';

interface UseWixCheckoutDraftArgs {
  packageId: string;
  selectedDate: string;
  selectedSlot: FlightSlot | null;
  pilotName: string;
  pilotEmail: string;
  pilotPhone: string;
  notes: string;
  birthdayValue: string;
  birthdayDiscountApplied?: boolean;
  loyaltyRedeemIls?: number;
  loyaltyUpgradeId?: string;
  addonIds?: readonly string[];
  requestedRouteId?: string;
  selectedAdventureId?: string;
  /** Gets a short-lived server proof, bound to the booking's pilot contact, right before Wix creates the booking. */
  createBirthdayPricingClaim?: (pilot: WixBirthdayClaimPilot) => Promise<{ fieldId: string; token: string } | null>;
  messages: {
    errorSelectSlot: string;
    paymentStartFailed: string;
    errorFullNameRequired: string;
    errorValidEmailRequired: string;
    errorValidPhoneRequired: string;
  };
}

/**
 * The unpaid, visitor-owned Wix cart ("draft") that a native Wix checkout and a Wix coupon or Gift
 * Card share. A draft is valid only for the exact package, date, departure and pilot data it was
 * created for: `activeDraft` is the stored draft while it still matches, otherwise null and a fresh
 * cart is prepared on demand by `ensureDraft`.
 */
export function useWixCheckoutDraft(args: UseWixCheckoutDraftArgs) {
  const {
    packageId,
    selectedDate,
    selectedSlot,
    pilotName,
    pilotEmail,
    pilotPhone,
    notes,
    birthdayValue,
    birthdayDiscountApplied,
    loyaltyRedeemIls,
    loyaltyUpgradeId,
    addonIds,
    requestedRouteId,
    selectedAdventureId,
    createBirthdayPricingClaim,
    messages,
  } = args;
  const [draft, setDraft] = useState<WixCheckoutDraftState | null>(null);
  const inFlightRef = useRef<{ key: string; promise: Promise<WixCheckoutDraftState> } | null>(null);

  const draftKey = buildWixCheckoutDraftKey({
    packageId,
    selectedDate,
    slotId: selectedSlot?.id,
    pilotName,
    pilotEmail,
    pilotPhone,
    notes,
    birthdayValue,
    birthdayDiscountApplied,
    loyaltyRedeemIls,
    loyaltyUpgradeId,
    addonIds,
    requestedRouteId,
    selectedAdventureId,
  });
  const activeDraft = pickActiveWixCheckoutDraft(draft, draftKey);

  const prepareDraft = async (): Promise<WixCheckoutDraftState> => {
    if (inFlightRef.current?.key === draftKey) {
      return inFlightRef.current.promise;
    }
    let run: Promise<WixCheckoutDraftState> | undefined;
    run = (async () => {
      if (!selectedSlot) throw new Error(messages.errorSelectSlot);
      // Validate contact details before minting any pricing-provider claim / loyalty hold.
      if (!splitWixContactName(pilotName, true)) {
        throw new WixDraftPrepareError(messages.errorFullNameRequired);
      }
      if (!normalizeWixEmail(pilotEmail)) {
        throw new WixDraftPrepareError(messages.errorValidEmailRequired);
      }
      if (!normalizeWixPhone(pilotPhone)) {
        throw new WixDraftPrepareError(messages.errorValidPhoneRequired);
      }
      // The claim is bound to the same email and phone the Wix booking below carries.
      const birthdayPricingClaim = await createBirthdayPricingClaim?.({ email: pilotEmail, phone: pilotPhone });
      const prepared = await prepareWixCheckoutDraft({
        inputKey: draftKey,
        packageId,
        bookingDate: selectedDate,
        startTime: selectedSlot.startTime,
        pilotName,
        pilotEmail,
        pilotPhone,
        pilotBirthDate: birthdayValue || undefined,
        notes,
        addonIds,
        birthdayPricingClaim,
        paymentStartFailed: messages.paymentStartFailed,
      });
      if (run && inFlightRef.current?.promise === run) {
        setDraft(prepared);
      }
      return prepared;
    })();
    inFlightRef.current = { key: draftKey, promise: run };
    try {
      return await run;
    } finally {
      if (run && inFlightRef.current?.promise === run) {
        inFlightRef.current = null;
      }
    }
  };

  const ensureDraft = async (): Promise<WixCheckoutDraftState> => activeDraft ?? prepareDraft();

  return { draft, setDraft, activeDraft, ensureDraft };
}

export type WixCheckoutDraftHandle = ReturnType<typeof useWixCheckoutDraft>;
