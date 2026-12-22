'use client';

import React from 'react';
import { CheckCircle2, Mail, Printer, User } from 'lucide-react';
import { useLanguage } from '@/lib/i18n/language-context';
import { VOUCHER_DELIVERY_COPY, type VoucherRecipientEmailError } from './voucher-delivery-copy';

interface VoucherDeliverySectionProps {
  deliveryMethod: 'direct' | 'print';
  onSelectDeliveryMethod: (method: 'direct' | 'print') => void;
  recipientName: string;
  onRecipientNameChange: (value: string) => void;
  recipientEmail: string;
  onRecipientEmailChange: (value: string) => void;
  recipientEmailError: VoucherRecipientEmailError;
  onRecipientEmailBlur: (e: React.FocusEvent<HTMLInputElement>) => void;
  senderEmail: string;
  onFieldBlur: (e: React.FocusEvent<HTMLInputElement>) => void;
}

/**
 * Delivery method toggle and recipient identity fields on `/gifts`.
 * Direct mode requires a validated recipient email with inline `aria-invalid`/`aria-describedby`.
 * Sender-only (`print`) mode hides the recipient email input and confirms delivery goes to the buyer.
 */
export function VoucherDeliverySection({
  deliveryMethod,
  onSelectDeliveryMethod,
  recipientName,
  onRecipientNameChange,
  recipientEmail,
  onRecipientEmailChange,
  recipientEmailError,
  onRecipientEmailBlur,
  senderEmail,
  onFieldBlur,
}: VoucherDeliverySectionProps) {
  const { t, language } = useLanguage();
  const copy = VOUCHER_DELIVERY_COPY[language] ?? VOUCHER_DELIVERY_COPY.en;
  const errorText =
    recipientEmailError === 'required'
      ? copy.recipientEmailRequiredError
      : recipientEmailError === 'invalid'
        ? copy.recipientEmailInvalidError
        : '';

  const hintId = 'voucher-recipient-email-hint';
  const errorId = 'voucher-recipient-email-error';
  const describedBy = [hintId, errorText ? errorId : undefined].filter(Boolean).join(' ');

  return (
    <>
      <div>
        <p className="text-xs font-medium text-slate-300 mb-2">{t.vouchers.deliveryModeLabel}</p>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <button
            type="button"
            data-testid="gift-delivery-direct"
            onClick={() => onSelectDeliveryMethod('direct')}
            aria-pressed={deliveryMethod === 'direct'}
            className={`p-3.5 rounded-xl border text-start transition-colors cursor-pointer ${
              deliveryMethod === 'direct'
                ? 'bg-sky-500/15 border-sky-500 text-white'
                : 'bg-slate-950/60 border-slate-800 text-slate-300 hover:border-slate-700'
            }`}
          >
            <span className="flex items-center gap-2 font-bold text-xs mb-1">
              <Mail className="w-3.5 h-3.5 text-sky-400 shrink-0" aria-hidden="true" />
              <span>{t.vouchers.deliveryDirectTitle}</span>
            </span>
            <span className="block text-xs leading-relaxed text-slate-400">{t.vouchers.deliveryDirectDesc}</span>
          </button>

          <button
            type="button"
            data-testid="gift-delivery-print"
            onClick={() => onSelectDeliveryMethod('print')}
            aria-pressed={deliveryMethod === 'print'}
            className={`p-3.5 rounded-xl border text-start transition-colors cursor-pointer ${
              deliveryMethod === 'print'
                ? 'bg-sky-500/15 border-sky-500 text-white'
                : 'bg-slate-950/60 border-slate-800 text-slate-300 hover:border-slate-700'
            }`}
          >
            <span className="flex items-center gap-2 font-bold text-xs mb-1">
              <Printer className="w-3.5 h-3.5 text-orange-400 shrink-0" aria-hidden="true" />
              <span>{t.vouchers.deliveryPrintTitle}</span>
            </span>
            <span className="block text-xs leading-relaxed text-slate-400">{t.vouchers.deliveryPrintDesc}</span>
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className={deliveryMethod === 'print' ? 'sm:col-span-2' : undefined}>
          <label htmlFor="voucher-recipient-name" className="block text-xs font-medium text-slate-300 mb-1.5">
            {t.vouchers.recipientNameLabel}
          </label>
          <div className="relative">
            <User className="w-4 h-4 text-slate-500 absolute start-3.5 top-1/2 -translate-y-1/2 pointer-events-none" aria-hidden="true" />
            <input
              id="voucher-recipient-name"
              name="recipientName"
              data-testid="gift-recipient-name"
              type="text"
              required
              autoComplete="section-recipient name"
              value={recipientName}
              onChange={(e) => onRecipientNameChange(e.target.value)}
              onBlur={onFieldBlur}
              placeholder={t.vouchers.recipientNamePlaceholder}
              className="w-full max-sm:min-h-11 ps-10 pe-4 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-white text-base sm:text-sm focus:outline-none focus:border-sky-500"
            />
          </div>
        </div>

        {deliveryMethod === 'direct' ? (
          <div>
            <label htmlFor="voucher-recipient-email" className="block text-xs font-medium text-slate-300 mb-1.5">
              {copy.recipientEmailDirectLabel}
            </label>
            <div className="relative">
              <Mail className="w-4 h-4 text-slate-500 absolute start-3.5 top-1/2 -translate-y-1/2 pointer-events-none" aria-hidden="true" />
              <input
                id="voucher-recipient-email"
                name="recipientEmail"
                data-testid="gift-recipient-email"
                type="email"
                required
                aria-invalid={recipientEmailError ? 'true' : undefined}
                aria-describedby={describedBy}
                autoComplete="section-recipient email"
                autoCorrect="off"
                autoCapitalize="off"
                spellCheck={false}
                value={recipientEmail}
                onChange={(e) => onRecipientEmailChange(e.target.value)}
                onBlur={onRecipientEmailBlur}
                placeholder={t.vouchers.recipientEmailPlaceholder}
                className={`w-full max-sm:min-h-11 ps-10 pe-4 rtl:pe-10 py-2.5 rounded-xl bg-slate-950 border text-white text-base sm:text-sm focus:outline-none text-start ${
                  recipientEmailError
                    ? 'border-red-500/70 focus:border-red-400'
                    : 'border-slate-800 focus:border-sky-500'
                }`}
                dir="ltr"
              />
            </div>
            <p id={hintId} className="text-xs leading-relaxed text-slate-400 mt-1">
              {copy.recipientEmailDirectHint}
            </p>
            <div aria-live="polite">
              {errorText && (
                <p id={errorId} data-testid="gift-recipient-email-error" className="text-xs font-semibold leading-relaxed text-red-300 mt-1">
                  {errorText}
                </p>
              )}
            </div>
          </div>
        ) : (
          <div
            data-testid="gift-sender-only-hint"
            className="sm:col-span-2 flex items-start gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3.5 py-2.5 text-xs leading-relaxed text-slate-200"
          >
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" aria-hidden="true" />
            <span>
              {copy.senderOnlyHint}
              {senderEmail.trim() && (
                <>
                  {' '}
                  {copy.senderOnlyHintWithEmailPrefix}
                  <bdi dir="ltr" className="font-mono font-semibold text-white">
                    {senderEmail.trim()}
                  </bdi>
                  .
                </>
              )}
            </span>
          </div>
        )}
      </div>
    </>
  );
}
