'use client';

import { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import type { FlightAddon, FlightSlot, SimulatorPackage } from '@/types';
import { useCustomerContactSeed } from '@/lib/customer/customer-draft';
import { useLanguage } from '@/lib/i18n/language-context';
import { getConsentCopy } from '@/lib/legal';
import {
  STEP_DATE_SLOT,
  STEP_PILOT,
  firstMissingConsent,
  normalizeStep,
  type ConsentField,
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
 * The two mandatory checkout confirmations (rules, refund-by-form rule and privacy policy; media release
 * and waiver of claims). Both start unchecked. Errors stay hidden until the visitor tries to submit; a
 * failed `validate()` shows them, moves focus to the first missing box and returns the localized message
 * for the page's live region. The server rejects a booking without both anyway (`POST /api/checkout`).
 */
export function useBookingConsent() {
  const { language } = useLanguage();
  const baseId = useId();
  const ids: Record<ConsentField, string> = { rules: `${baseId}-consent-rules`, media: `${baseId}-consent-media` };
  const [choices, setChoices] = useState({ rules: false, media: false });
  const [showErrors, setShowErrors] = useState(false);
  const copy = getConsentCopy(language);

  const errors: Record<ConsentField, string> = {
    rules: showErrors && !choices.rules ? copy.rules.error : '',
    media: showErrors && !choices.media ? copy.media.error : '',
  };

  /** Returns the message of the first missing confirmation, or null when both are given. */
  const validate = (moveFocus: boolean): string | null => {
    const missing = firstMissingConsent(choices);
    if (!missing) return null;
    setShowErrors(true);
    if (moveFocus) document.getElementById(ids[missing])?.focus();
    return missing === 'rules' ? copy.rules.error : copy.media.error;
  };

  return {
    ids,
    choices,
    errors,
    setRules: (value: boolean) => setChoices((current) => ({ ...current, rules: value })),
    setMedia: (value: boolean) => setChoices((current) => ({ ...current, media: value })),
    validate,
  };
}

export type BookingConsent = ReturnType<typeof useBookingConsent>;
