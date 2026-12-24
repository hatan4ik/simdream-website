'use client';

import type { ReactNode } from 'react';
import { Info } from 'lucide-react';
import { useLanguage } from '@/lib/i18n/language-context';
import type { PilotDetails } from './hooks';
import { MINOR_GUIDANCE_COPY } from './minor-guidance-copy';
import {
  FIELD_CONTROL,
  FIELD_LABEL,
  STOREFRONT_FIELD_CONTROL,
  STOREFRONT_FIELD_LABEL,
} from './pilot-field-styles';

const COMPACT_INPUT_CLS = `${STOREFRONT_FIELD_CONTROL} max-lg:scroll-mb-[calc(var(--consent-banner-offset,0px)+6rem)] lg:scroll-mb-[var(--consent-banner-offset,0px)] focus:border-sky-500`;
const COMPACT_NOTES_CLS =
  'max-lg:scroll-mb-[calc(var(--consent-banner-offset,0px)+6rem)] lg:scroll-mb-[var(--consent-banner-offset,0px)] w-full rounded-lg bg-slate-950 border border-slate-800 p-2.5 text-base sm:text-sm text-white focus:outline-none focus:border-sky-500';

interface PilotManifestFormProps {
  /** Unique prefix for the fields' element ids (e.g. `useId()` in the wizard, `"storefront"` in Express Shop). */
  formId: string;
  pilot: PilotDetails;
  /** A Wix subscription redemption collects no pilot details here; Wix verifies the member. */
  isWixSubscriptionRedemption: boolean;
  /** Compact buy-box layout for Express Shop (renders a `<fieldset>` with legend and compact spacing). */
  compact?: boolean;
  /** Legend heading shown in `compact` mode. */
  legend?: string;
  /**
   * SEAM for extra pilot fields (for example a birthday). Rendered directly under the email and phone
   * fields, in the same column. Fields added here are validated through
   * `extraValidation` and sent through `extraPayload` of `useBookingCheckout`.
   */
  extraFields?: ReactNode;
  /** Optional node rendered between `extraFields` and special requests (e.g. compact Express Shop voucher box). */
  afterExtraFields?: ReactNode;
}

/**
 * Shared pilot contact & special requests form used by both the Guided Wizard (`PilotManifestStep`)
 * and Express Shop (`StorefrontBuyBox`). Pure presentation over `usePilotDetails` state.
 */
export function PilotManifestForm({
  formId,
  pilot,
  isWixSubscriptionRedemption,
  compact = false,
  legend,
  extraFields,
  afterExtraFields,
}: PilotManifestFormProps) {
  const { t, language } = useLanguage();
  const { pilotName, setPilotName, pilotEmail, setPilotEmail, pilotPhone, setPilotPhone, notes, setNotes } = pilot;
  const minorGuidance = MINOR_GUIDANCE_COPY[language] ?? MINOR_GUIDANCE_COPY.en;

  const preContactNotice = !isWixSubscriptionRedemption ? (
    <p
      data-testid="booking-pre-contact-age-notice"
      className="flex items-start gap-2 rounded-lg border border-slate-700 bg-slate-950/60 px-3 py-2 text-xs leading-relaxed text-slate-300"
    >
      <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-sky-400" aria-hidden="true" />
      <span>{minorGuidance.preContactNotice}</span>
    </p>
  ) : null;

  const labelCls = compact ? STOREFRONT_FIELD_LABEL : FIELD_LABEL;
  const inputCls = compact ? COMPACT_INPUT_CLS : FIELD_CONTROL;
  const fieldSpace = compact ? 'space-y-1' : 'space-y-1.5';
  const notesId = compact ? `${formId}-notes` : `${formId}-special-requests`;

  const nameField = (
    <div className={compact ? fieldSpace : `${fieldSpace} sm:col-span-2`}>
      <label htmlFor={`${formId}-pilot-name`} className={labelCls}>
        {t.booking.pilotName}
      </label>
      <input
        id={`${formId}-pilot-name`}
        name="pilotName"
        data-testid="booking-pilot-name"
        type="text"
        autoComplete="name"
        required={!isWixSubscriptionRedemption}
        value={pilotName}
        onChange={(e) => setPilotName(e.target.value)}
        placeholder={t.booking.pilotNamePlaceholder}
        className={inputCls}
      />
    </div>
  );

  const emailField = (
    <div className={fieldSpace}>
      <label htmlFor={`${formId}-pilot-email`} className={labelCls}>
        {t.booking.pilotEmail}
      </label>
      <input
        id={`${formId}-pilot-email`}
        name="pilotEmail"
        data-testid="booking-pilot-email"
        type="email"
        autoComplete="email"
        autoCorrect="off"
        autoCapitalize="off"
        spellCheck={false}
        required={!isWixSubscriptionRedemption}
        dir="ltr"
        value={pilotEmail}
        onChange={(e) => setPilotEmail(e.target.value)}
        placeholder={compact ? 'captain@example.com' : 'pilot@example.com'}
        className={`${inputCls} text-left rtl:text-right`}
      />
    </div>
  );

  const phoneField = (
    <div className={fieldSpace}>
      <label htmlFor={`${formId}-pilot-phone`} className={labelCls}>
        {t.booking.pilotPhone}
      </label>
      <input
        id={`${formId}-pilot-phone`}
        name="pilotPhone"
        data-testid="booking-pilot-phone"
        type="tel"
        inputMode="tel"
        autoComplete="tel"
        required={!isWixSubscriptionRedemption}
        value={pilotPhone}
        onChange={(e) => setPilotPhone(e.target.value)}
        placeholder="+972-54-123-4567"
        dir="ltr"
        className={`${inputCls} text-left rtl:text-right`}
      />
    </div>
  );

  const notesField = (
    <div className={compact ? 'space-y-1 pt-1' : 'space-y-1.5'}>
      <label htmlFor={notesId} className={compact ? 'block text-xs font-medium text-slate-400' : FIELD_LABEL}>
        {t.booking.specialRequests}
      </label>
      <textarea
        id={notesId}
        name="notes"
        rows={2}
        maxLength={500}
        value={notes}
        onChange={(e) => setNotes(e.target.value)}
        placeholder={t.booking.specialRequestsPlaceholder}
        className={compact ? COMPACT_NOTES_CLS : FIELD_CONTROL}
      />
    </div>
  );

  if (compact) {
    return (
      <fieldset className="space-y-3 pt-3 border-t border-slate-800">
        {legend && <legend className="text-xs text-sky-400 font-semibold mb-1">{legend}</legend>}
        {preContactNotice}
        {nameField}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-3">
          {emailField}
          {phoneField}
        </div>
        {extraFields}
        {afterExtraFields}
        {notesField}
      </fieldset>
    );
  }

  return (
    <div className="lg:col-span-7 space-y-6">
      <div className="space-y-1 border-b border-slate-800 pb-4">
        <h1 tabIndex={-1} className="text-2xl font-bold text-white focus:outline-none">{t.booking.step4Title}</h1>
        <p className="text-xs text-slate-400">{t.booking.step4Subtitle}</p>
      </div>

      {preContactNotice}

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        {nameField}
        {emailField}
        {phoneField}
      </div>

      {extraFields}
      {afterExtraFields}
      {notesField}
    </div>
  );
}
