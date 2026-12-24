'use client';

import React, { useState } from 'react';
import { useLanguage } from '@/lib/i18n/language-context';
import {
  VOUCHER_FIELD_ERRORS_COPY,
  validateVoucherSenderEmail,
  validateVoucherSenderName,
  validateVoucherSenderPhone,
} from './voucher-field-errors-copy';

interface VoucherSenderFieldsProps {
  senderName: string;
  onSenderNameChange: (value: string) => void;
  senderEmail: string;
  onSenderEmailChange: (value: string) => void;
  senderPhone: string;
  onSenderPhoneChange: (value: string) => void;
  onFieldBlur: (e: React.FocusEvent<HTMLInputElement>) => void;
}

const INPUT_BASE_CLASS =
  'w-full max-sm:min-h-11 px-4 py-2.5 rounded-xl bg-slate-950 border text-white text-base sm:text-sm focus:outline-none';
const INPUT_OK_CLASS = 'border-slate-800 focus:border-sky-500';
const INPUT_ERR_CLASS = 'border-red-500/70 focus:border-red-400';

/** Buyer (sender) contact inputs collected on `/gifts` and forwarded to Hosted Checkout. */
export function VoucherSenderFields({
  senderName,
  onSenderNameChange,
  senderEmail,
  onSenderEmailChange,
  senderPhone,
  onSenderPhoneChange,
  onFieldBlur,
}: VoucherSenderFieldsProps) {
  const { t, language } = useLanguage();
  const copy = VOUCHER_FIELD_ERRORS_COPY[language] ?? VOUCHER_FIELD_ERRORS_COPY.en;
  const [touched, setTouched] = useState({ name: false, email: false, phone: false });

  const nameError = touched.name && !validateVoucherSenderName(senderName) ? copy.senderNameRequired : '';
  const emailError = touched.email && !validateVoucherSenderEmail(senderEmail) ? copy.senderEmailInvalid : '';
  const phoneError = touched.phone && !validateVoucherSenderPhone(senderPhone) ? copy.senderPhoneInvalid : '';

  const nameErrorId = 'voucher-sender-name-error';
  const emailErrorId = 'voucher-sender-email-error';
  const phoneErrorId = 'voucher-sender-phone-error';

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
      <div>
        <label htmlFor="voucher-sender-name" className="block text-xs font-medium text-slate-300 mb-1.5">
          {t.vouchers.senderNameLabel}
        </label>
        <input
          id="voucher-sender-name"
          name="senderName"
          data-testid="gift-buyer-name"
          type="text"
          required
          aria-invalid={nameError ? 'true' : undefined}
          aria-describedby={nameError ? nameErrorId : undefined}
          autoComplete="name"
          value={senderName}
          onChange={(e) => onSenderNameChange(e.target.value)}
          onBlur={(e) => {
            onFieldBlur(e);
            setTouched((prev) => ({ ...prev, name: true }));
          }}
          placeholder={t.vouchers.senderNamePlaceholder}
          className={`${INPUT_BASE_CLASS} ${nameError ? INPUT_ERR_CLASS : INPUT_OK_CLASS}`}
        />
        <div aria-live="polite">
          {nameError && (
            <p id={nameErrorId} data-testid="gift-buyer-name-error" className="text-xs font-semibold leading-relaxed text-red-300 mt-1">
              {nameError}
            </p>
          )}
        </div>
      </div>
      <div>
        <label htmlFor="voucher-sender-email" className="block text-xs font-medium text-slate-300 mb-1.5">
          {t.vouchers.senderEmailLabel}
        </label>
        <input
          id="voucher-sender-email"
          name="senderEmail"
          data-testid="gift-buyer-email"
          type="email"
          required
          aria-invalid={emailError ? 'true' : undefined}
          aria-describedby={emailError ? emailErrorId : undefined}
          autoComplete="email"
          autoCorrect="off"
          autoCapitalize="off"
          spellCheck={false}
          value={senderEmail}
          onChange={(e) => onSenderEmailChange(e.target.value)}
          onBlur={(e) => {
            onFieldBlur(e);
            if (e.currentTarget.value.trim() !== '') {
              setTouched((prev) => ({ ...prev, email: true }));
            }
          }}
          placeholder={t.vouchers.senderEmailPlaceholder}
          className={`${INPUT_BASE_CLASS} ${emailError ? INPUT_ERR_CLASS : INPUT_OK_CLASS}`}
          dir="ltr"
        />
        <div aria-live="polite">
          {emailError && (
            <p id={emailErrorId} data-testid="gift-buyer-email-error" className="text-xs font-semibold leading-relaxed text-red-300 mt-1">
              {emailError}
            </p>
          )}
        </div>
      </div>
      <div className="sm:col-span-2">
        <label htmlFor="voucher-sender-phone" className="block text-xs font-medium text-slate-300 mb-1.5">
          {t.vouchers.senderPhoneLabel}
        </label>
        <input
          id="voucher-sender-phone"
          name="senderPhone"
          data-testid="gift-buyer-phone"
          type="tel"
          inputMode="tel"
          required
          aria-invalid={phoneError ? 'true' : undefined}
          aria-describedby={phoneError ? phoneErrorId : undefined}
          autoComplete="tel"
          value={senderPhone}
          onChange={(e) => onSenderPhoneChange(e.target.value)}
          onBlur={(e) => {
            onFieldBlur(e);
            if (e.currentTarget.value.trim() !== '') {
              setTouched((prev) => ({ ...prev, phone: true }));
            }
          }}
          placeholder={t.vouchers.senderPhonePlaceholder}
          className={`${INPUT_BASE_CLASS} ${phoneError ? INPUT_ERR_CLASS : INPUT_OK_CLASS} text-start`}
          dir="ltr"
        />
        <div aria-live="polite">
          {phoneError && (
            <p id={phoneErrorId} data-testid="gift-buyer-phone-error" className="text-xs font-semibold leading-relaxed text-red-300 mt-1">
              {phoneError}
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
