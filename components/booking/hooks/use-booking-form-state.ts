'use client';

import { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import type { FlightAddon, FlightSlot, SimulatorPackage } from '@/types';
import { useCustomerContactSeed } from '@/lib/customer/customer-draft';
import { useNamespaceCopy } from '@/lib/i18n/use-namespace-copy';
import { CONSENT_COPY_HE } from '@/lib/legal/consent-copy-he';
import {
  STEP_DATE_SLOT,
  STEP_PILOT,
  normalizeStep,
} from '@/lib/booking/client';
import { calculateMissionManifest } from '@/lib/scheduler/mission-calculator';

/**
 * The wizard's current step. A noise-free booking has no add-ons step, so landing on step 2 (for
 * example after switching to a PRO package) moves on to the pilot manifest.
 */
export function useBookingStep(isNoiseFreeBooking: boolean) {
  const [currentStep, setCurrentStep] = useState<number>(STEP_DATE_SLOT);
  const previousStepRef = useRef<number>(STEP_DATE_SLOT);

  useEffect(() => {
    const normalized = normalizeStep(currentStep, isNoiseFreeBooking);
    if (normalized !== currentStep) {
      setCurrentStep(STEP_PILOT);
      return;
    }
    if (previousStepRef.current !== currentStep) {
      previousStepRef.current = currentStep;
      window.scrollTo({ top: 0, behavior: 'auto' });
    }
  }, [isNoiseFreeBooking, currentStep]);

  return { currentStep, setCurrentStep };
}

interface UseBookingManifestArgs {
  activePackage: SimulatorPackage;
  selectedSlot: FlightSlot | null;
  selectedAddons: string[];
  scopedAddons: FlightAddon[];
}

/**
 * The canonical single-source-of-truth mission manifest (duration, window, itemized add-ons and
 * price) for every step of the page. A voucher discount only changes `discountIls` and `totalIls`,
 * never `subtotalIls`, so call it with 0 to get the amount a voucher is verified against.
 */
export function useBookingManifest(
  { activePackage, selectedSlot, selectedAddons, scopedAddons }: UseBookingManifestArgs,
  voucherDiscountIls: number
) {
  return useMemo(
    () =>
      calculateMissionManifest({
        pkg: activePackage,
        slot: selectedSlot,
        selectedAddonIds: selectedAddons,
        availableAddons: scopedAddons,
        voucherDiscountIls,
      }),
    [activePackage, selectedSlot, selectedAddons, scopedAddons, voucherDiscountIls]
  );
}

/**
 * The Pilot Manifest text fields (name, email, phone, special requests). Inherits previously
 * entered tab contact details and authenticated member profile fields (`fullName`, `email`,
 * `phone`) once, without overwriting what the visitor already typed, and shares edits across pages.
 *
 * SEAM: a feature that collects more pilot data (a birthday, consent) keeps its own state in its
 * own hook and is wired in the page, rather than growing this one.
 */
export function usePilotDetails() {
  const [pilotName, setPilotNameState] = useState<string>('');
  const [pilotEmail, setPilotEmailState] = useState<string>('');
  const [pilotPhone, setPilotPhoneState] = useState<string>('');
  const [notes, setNotes] = useState<string>('');

  const { updateCustomerDraft } = useCustomerContactSeed((contact) => {
    setPilotNameState((current) => current || contact.fullName);
    setPilotEmailState((current) => current || contact.email);
    setPilotPhoneState((current) => current || contact.phone);
  });

  const setPilotName = useCallback(
    (value: string) => {
      setPilotNameState(value);
      updateCustomerDraft({ fullName: value });
    },
    [updateCustomerDraft]
  );

  const setPilotEmail = useCallback(
    (value: string) => {
      setPilotEmailState(value);
      updateCustomerDraft({ email: value });
    },
    [updateCustomerDraft]
  );

  const setPilotPhone = useCallback(
    (value: string) => {
      setPilotPhoneState(value);
      updateCustomerDraft({ phone: value });
    },
    [updateCustomerDraft]
  );

  return { pilotName, setPilotName, pilotEmail, setPilotEmail, pilotPhone, setPilotPhone, notes, setNotes };
}

export type PilotDetails = ReturnType<typeof usePilotDetails>;

/**
 * The single mandatory checkout confirmation (Terms of Service, Cancellation & Refund Policy in
 * Chapter 4, and Privacy Policy; promotional photography consent is separate and optional under
 * Chapter 15, Clauses 15.3–15.6). Starts unchecked. The error stays hidden until the visitor
 * tries to submit; a failed `validate()` shows it, moves focus to the checkbox and returns the
 * localized message for the page's live region.
 */
export function useBookingConsent(variant: 'booking' | 'gift' = 'booking') {
  const baseId = useId();
  const id = `${baseId}-consent-rules`;
  const mediaReleaseId = `${baseId}-consent-media`;
  const [checked, setChecked] = useState(false);
  const [mediaReleaseChecked, setMediaReleaseChecked] = useState(false);
  const checkedRef = useRef(false);
  const [showError, setShowError] = useState(false);
  const copy = useNamespaceCopy('legal-consent', 'he', CONSENT_COPY_HE);
  const errorMessage = variant === 'gift' ? copy.gift.error : copy.rules.error;

  const error = showError && !checked ? errorMessage : '';

  /** Returns the localized error message if mandatory confirmation is missing, or null when accepted. */
  const validate = (moveFocus: boolean): string | null => {
    if (checkedRef.current) return null;
    setShowError(true);
    if (moveFocus && typeof document !== 'undefined') document.getElementById(id)?.focus();
    return errorMessage;
  };

  const setRules = useCallback((nextChecked: boolean) => {
    checkedRef.current = nextChecked;
    setChecked(nextChecked);
    if (nextChecked) setShowError(false);
  }, []);

  const setMediaRelease = useCallback((nextChecked: boolean) => {
    setMediaReleaseChecked(nextChecked);
  }, []);

  return {
    id,
    checked,
    error,
    setRules,
    validate,
    mediaReleaseId,
    mediaReleaseChecked,
    setMediaRelease,
  };
}

export interface BookingConsent {
  id: string;
  checked: boolean;
  error: string;
  setRules: (nextChecked: boolean) => void;
  validate: (moveFocus: boolean) => string | null;
  mediaReleaseId?: string;
  mediaReleaseChecked?: boolean;
  setMediaRelease?: (nextChecked: boolean) => void;
}
