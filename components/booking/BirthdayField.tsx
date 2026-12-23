'use client';

import { Info } from 'lucide-react';
import { BirthdayOfferLink } from '@/components/offers/BirthdayOfferLink';
import { useLanguage } from '@/lib/i18n/language-context';
import { useBookingSchedulerCopy } from '@/lib/i18n/use-booking-scheduler-copy';
import { BirthdayStatus } from './BirthdayCheckoutParts';
import { computePilotAgeYears, MINOR_GUIDANCE_COPY } from './minor-guidance-copy';
import { FIELD_CONTROL, FIELD_LABEL, STOREFRONT_FIELD_CONTROL, STOREFRONT_FIELD_LABEL } from './pilot-field-styles';
import type { BookingBirthday } from './hooks';

interface BirthdayFieldProps {
  birthday: BookingBirthday;
  /** `storefront` is the compact Express Shop buy box; `wizard` is the guided step. Same field, same rules. */
  variant?: 'wizard' | 'storefront';
}

/**
 * The mandatory Pilot in Command date of birth, with the link to the Offers page. A native date control:
 * one field with the platform's own picker and keyboard entry, `autocomplete="bday"`, the engine's age
 * bounds as `min`/`max`, a left-to-right value inside right-to-left pages. It is never natively `required`:
 * the page validates on submit so the error is localized, announced and focused (`useBookingBirthday`).
 */
export function BirthdayField({ birthday, variant = 'wizard' }: BirthdayFieldProps) {
  const { language } = useLanguage();
  const { extras, birthday: copy } = useBookingSchedulerCopy();
  const { id, value, setValue, onBlur, bounds, errorText, mode } = birthday;
  const hintId = `${id}-hint`;
  const errorId = `${id}-error`;
  const minorNoteId = `${id}-minor-note`;
  const statusId = `${id}-status`;
  const storefront = variant === 'storefront';
  const hint = mode === 'subscription' ? extras.birthdayNotStored : copy.fieldHint;
  const referenceDate = bounds?.max
    ? `${Number(bounds.max.slice(0, 4)) + 10}${bounds.max.slice(4)}`
    : '';
  const pilotAge = value && referenceDate ? computePilotAgeYears(value, referenceDate) : null;
  const showMinorAccompaniment = !errorText && pilotAge !== null && pilotAge >= 10 && pilotAge <= 15;
  const minorGuidance = MINOR_GUIDANCE_COPY[language] ?? MINOR_GUIDANCE_COPY.en;

  return (
    <div className={storefront ? 'space-y-1.5 pt-1' : 'space-y-1.5'} data-birthday-field data-birthday-mode={mode}>
      <label htmlFor={id} className={storefront ? STOREFRONT_FIELD_LABEL : FIELD_LABEL}>
        {copy.fieldLabel}
        {storefront && ' *'}
      </label>
      <input
        id={id}
        name="pilotBirthDate"
        data-testid="booking-pilot-dob"
        type="date"
        value={value}
        min={bounds?.min}
        max={bounds?.max}
        autoComplete="bday"
        dir="ltr"
        onChange={(event) => setValue(event.target.value)}
        onBlur={onBlur}
        aria-required="true"
        aria-invalid={errorText ? true : undefined}
        aria-describedby={[
          hintId,
          errorText ? errorId : undefined,
          showMinorAccompaniment ? minorNoteId : undefined,
          statusId,
        ]
          .filter(Boolean)
          .join(' ')}
        className={`${storefront ? STOREFRONT_FIELD_CONTROL : FIELD_CONTROL} text-left rtl:text-right`}
      />
      <p id={hintId} className="text-xs leading-relaxed text-slate-400">
        {hint}
      </p>
      {/* A polite live region that is always present: `<10` errors announce immediately and other invalid dates on blur.
          On submit the page's booking error alert announces the same failure. */}
      <div aria-live="polite" data-birthday-error-region>
        {errorText && (
          <p id={errorId} className="text-xs font-semibold leading-relaxed text-red-300">
            {errorText}
          </p>
        )}
      </div>
      <div aria-live="polite" data-minor-accompaniment-region>
        {showMinorAccompaniment && (
          <p
            id={minorNoteId}
            data-testid="booking-minor-accompaniment-note"
            className="flex items-start gap-2 rounded-lg border border-sky-500/30 bg-sky-500/10 p-2.5 text-xs leading-relaxed text-slate-200"
          >
            <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-sky-400" aria-hidden="true" />
            <span>{minorGuidance.minorAccompanimentReminder}</span>
          </p>
        )}
      </div>
      <BirthdayStatus id={statusId} birthday={birthday} />
      <BirthdayOfferLink />
    </div>
  );
}
