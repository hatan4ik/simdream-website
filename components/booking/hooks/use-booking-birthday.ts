'use client';

import { useCallback, useEffect, useId, useMemo, useState } from 'react';
import { getBirthdayPackageEligibility } from '@/lib/discounts/birthday';
import { useCustomerDraft } from '@/lib/customer/customer-draft';
import { useBookingSchedulerCopy } from '@/lib/i18n/use-booking-scheduler-copy';
import { useServerBirthdayPricingEnabled } from '../ServerIsraelToday';
import {
  birthdayDateBounds,
  birthdayStatusKind,
  evaluateBirthdayField,
  requestWixBirthdayPricingClaim,
  resolveBirthdayPathMode,
  type WixBirthdayClaimPilot,
} from '@/lib/booking/client';

interface UseBookingBirthdayArgs {
  packageId: string;
  /** The flight date of the chosen slot: it, not the booking date, decides the offer. */
  flightDate: string;
  /** Registry subtotal in whole shekels, before any voucher. */
  subtotalIls: number;
  /** `/api/slots` reported a live Wix Bookings calendar: the Wix-hosted checkout cannot enforce the offer. */
  wixAuthoritative: boolean;
  /** Native pricing applies only to the supported one-service Wix checkout. */
  canUseWixNativeCheckout?: boolean;
  isWixSubscriptionRedemption: boolean;
  /** Auto-suppresses the birthday discount (e.g. active `SDGC-*` Flight Gift Certificate) while keeping age 10+ validation. */
  suppressDiscount?: boolean;
}

/**
 * The mandatory Pilot in Command date of birth. It validates and previews the birthday offer with the same
 * engine the server decides with (`resolveBookingBirthday`); the discount shown here is a presentation
 * figure, the server recomputes it from the slot's date. The year of birth is never kept anywhere but this
 * state, and never leaves it except in the checkout request.
 */
export function useBookingBirthday(args: UseBookingBirthdayArgs) {
  const {
    packageId,
    flightDate,
    subtotalIls,
    wixAuthoritative,
    canUseWixNativeCheckout = false,
    isWixSubscriptionRedemption,
    suppressDiscount = false,
  } = args;
  const { birthday: copy } = useBookingSchedulerCopy();
  const { draft: customerDraft, updateCustomerDraft } = useCustomerDraft();
  const id = `${useId()}-pilot-birthday`;
  const [value, setValueState] = useState('');

  useEffect(() => {
    if (!customerDraft.birthDate) return;
    setValueState((current) => current || customerDraft.birthDate);
  }, [customerDraft.birthDate]);

  const setValue = useCallback(
    (nextValue: string) => {
      setValueState(nextValue);
      updateCustomerDraft({ birthDate: /^\d{4}-\d{2}-\d{2}$/.test(nextValue) ? nextValue : '' });
    },
    [updateCustomerDraft]
  );
  const [blurred, setBlurred] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [birthdayOptOut, setBirthdayOptOut] = useState(false);
  const serverBirthdayPricingEnabled = useServerBirthdayPricingEnabled();
  const [fetchedBirthdayPricingEnabled, setFetchedBirthdayPricingEnabled] = useState(false);

  // When rendered inside BookLayout, the server supplies the capability synchronously on
  // first paint (avoiding the async `/api/offers/capabilities` race). Fall back to the
  // client fetch only when rendered outside BookLayout (e.g. isolated unit tests).
  useEffect(() => {
    if (serverBirthdayPricingEnabled !== undefined) return;
    let disposed = false;
    if (!wixAuthoritative || !canUseWixNativeCheckout || isWixSubscriptionRedemption) {
      setFetchedBirthdayPricingEnabled(false);
      return () => {
        disposed = true;
      };
    }
    const controller = new AbortController();
    void fetch('/api/offers/capabilities', { cache: 'no-store', signal: controller.signal })
      .then(async (response) => {
        if (!response.ok) return false;
        const data: unknown = await response.json().catch(() => null);
        return Boolean(
          data &&
            typeof data === 'object' &&
            'wixBirthdayPricingProviderEnabled' in data &&
            (data as { wixBirthdayPricingProviderEnabled?: unknown }).wixBirthdayPricingProviderEnabled === true
        );
      })
      .catch((err: unknown) => {
        if (err instanceof Error && err.name === 'AbortError') return null;
        return false;
      })
      .then((enabled) => {
        if (!disposed && enabled !== null) setFetchedBirthdayPricingEnabled(enabled);
      });
    return () => {
      disposed = true;
      controller.abort();
    };
  }, [serverBirthdayPricingEnabled, wixAuthoritative, canUseWixNativeCheckout, isWixSubscriptionRedemption]);

  const wixBirthdayPricingProviderEnabled =
    serverBirthdayPricingEnabled ?? fetchedBirthdayPricingEnabled;

  const mode = resolveBirthdayPathMode({
    wixAuthoritative,
    wixBirthdayPricingProviderEnabled: canUseWixNativeCheckout && wixBirthdayPricingProviderEnabled,
    isWixSubscriptionRedemption,
  });
  const rawState = useMemo(
    () => evaluateBirthdayField({ value, packageId, flightDate, subtotalIls, mode }),
    [value, packageId, flightDate, subtotalIls, mode]
  );
  const suppressedByGiftCert = rawState.applied && suppressDiscount;
  const discountSuppressed = rawState.applied && (suppressDiscount || birthdayOptOut);
  const state = useMemo(
    () => (discountSuppressed ? { ...rawState, applied: false, discountIls: 0, percent: 0 } : rawState),
    [rawState, discountSuppressed]
  );
  const bounds = useMemo(() => birthdayDateBounds(flightDate), [flightDate]);

  const errorText =
    state.status === 'valid' || !state.error
      ? ''
      : state.error === 'required'
        ? copy.required
        : copy.errorText(state.error);
  // Report `<10` age immediately on entry (via aria-live), other invalid dates on blur/submit,
  // and missing required DOB only after a submit attempt.
  const showError =
    state.error === 'required'
      ? submitted
      : state.error === 'pilot_too_young' || blurred || submitted;
  const visibleError = showError ? errorText : '';

  /** Returns the message while the date is missing or unusable, or null. */
  const validate = (moveFocus: boolean): string | null => {
    if (state.status === 'valid') return null;
    setSubmitted(true);
    if (moveFocus) document.getElementById(id)?.focus();
    return errorText;
  };

  /**
   * Exchanges a qualifying browser-only birth date for an opaque, short-lived
   * claim bound to the pilot's email and phone, the contact the Wix booking then
   * carries. The full date is never written to Wix and the provider is still the
   * only party allowed to calculate the final amount.
   */
  const createWixBirthdayPricingClaim = async (
    pilot: WixBirthdayClaimPilot
  ): Promise<{ fieldId: string; token: string } | null> => {
    if (mode !== 'wix-pricing' || !state.applied) return null;
    return requestWixBirthdayPricingClaim(
      { packageId, birthDate: value, flightDate, pilotEmail: pilot.email, pilotPhone: pilot.phone },
      copy.pricingUnavailable
    );
  };

  return {
    id,
    value,
    setValue,
    onBlur: () => setBlurred(true),
    mode,
    state,
    statusKind: discountSuppressed ? ('opted_out' as const) : birthdayStatusKind(state),
    birthdayOptOut,
    setBirthdayOptOut,
    suppressedByGiftCert,
    bounds,
    /** Whole shekels taken off in the preview: 0 unless the active checkout can apply the offer. */
    discountIls: state.applied ? state.discountIls : 0,
    /** This booking could earn the discount (local checkout, package that may carry it), whatever the date. */
    discountPossible: (mode === 'local' || mode === 'wix-pricing') && getBirthdayPackageEligibility(packageId).applicable,
    errorText: visibleError,
    validate,
    createWixBirthdayPricingClaim,
  };
}

export type BookingBirthday = ReturnType<typeof useBookingBirthday>;
