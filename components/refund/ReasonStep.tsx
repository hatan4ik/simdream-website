import React from 'react';
import { REFUND_FIELD_LIMITS, type RefundCopy } from '@/lib/refund';
import { fillTemplate } from '@/lib/utils';
import { ChoiceCard } from './ChoiceCard';
import { FormField, inputClassName } from './FormField';
import type { RefundForm } from './use-refund-form';

/** Step 2: why the customer asks, optional §14C1 protected-consumer check, and free-text details. */
export function ReasonStep({ form, copy, idBase }: { form: RefundForm; copy: RefundCopy; idBase: string }) {
  const { values, setField, errors, reasons } = form;
  const reasonError = errors.reason ? copy.errors.reason : undefined;
  const extendedRightHintId = `${idBase}-extended-right-hint`;

  return (
    <div className="space-y-6">
      <fieldset className="space-y-3" aria-describedby={reasonError ? `${idBase}-reason-error` : undefined}>
        <legend className="text-sm font-semibold text-slate-200">{copy.reason.legend}</legend>
        <div className="grid gap-3">
          {reasons.map((reason, index) => (
            <ChoiceCard
              key={reason}
              name={`${idBase}-reason`}
              value={reason}
              checked={values.reason === reason}
              onSelect={() => setField('reason', reason)}
              title={copy.reason.options[reason].title}
              hint={copy.reason.options[reason].hint}
              invalid={Boolean(reasonError) && index === 0}
            />
          ))}
        </div>
        {reasonError && (
          <p id={`${idBase}-reason-error`} className="text-sm font-medium text-red-300">
            {reasonError}
          </p>
        )}
      </fieldset>

      {values.purchaseChannel === 'distance' && values.productKind !== 'corporate_b2b' && (
        <div className="space-y-3 rounded-xl border border-slate-800 bg-slate-950/40 p-4">
          <label className="flex min-h-11 cursor-pointer items-start gap-3">
            <input
              type="checkbox"
              name="extendedConsumerRight"
              data-testid="refund-extended-right"
              checked={values.extendedConsumerRight}
              aria-describedby={extendedRightHintId}
              onChange={(event) => setField('extendedConsumerRight', event.target.checked)}
              className="mt-1 h-5 w-5 shrink-0 accent-sky-500"
            />
            <span className="min-w-0 space-y-1">
              <span className="block text-sm font-semibold text-white">{copy.reason.extendedRightLabel}</span>
              <span id={extendedRightHintId} className="block text-xs leading-relaxed text-slate-400">
                {copy.reason.extendedRightHint}
              </span>
            </span>
          </label>
          {values.extendedConsumerRight && (
            <label className="flex min-h-11 cursor-pointer items-start gap-3 border-t border-slate-800/80 ps-8 pt-3">
              <input
                type="checkbox"
                name="hadStaffConversation"
                data-testid="refund-had-conversation"
                checked={values.hadStaffConversation}
                onChange={(event) => setField('hadStaffConversation', event.target.checked)}
                className="mt-1 h-5 w-5 shrink-0 accent-sky-500"
              />
              <span className="min-w-0 space-y-1">
                <span className="block text-sm font-semibold text-white">{copy.reason.hadStaffConversationLabel}</span>
                <span className="block text-xs leading-relaxed text-slate-400">
                  {copy.reason.hadStaffConversationHint}
                </span>
              </span>
            </label>
          )}
        </div>
      )}

      {values.purchaseChannel === 'in_person' && values.productKind !== 'corporate_b2b' && (
        <div className="rounded-xl border border-slate-800 bg-slate-950/40 p-4">
          <label className="flex min-h-11 cursor-pointer items-start gap-3">
            <input
              type="checkbox"
              name="paidWithGiftVoucher"
              data-testid="refund-paid-with-voucher"
              checked={values.paidWithGiftVoucher}
              onChange={(event) => setField('paidWithGiftVoucher', event.target.checked)}
              className="mt-1 h-5 w-5 shrink-0 accent-sky-500"
            />
            <span className="min-w-0 space-y-1">
              <span className="block text-sm font-semibold text-white">{copy.reason.paidWithGiftVoucherLabel}</span>
              <span className="block text-xs leading-relaxed text-slate-400">
                {copy.reason.paidWithGiftVoucherHint}
              </span>
            </span>
          </label>
        </div>
      )}

      <FormField id={`${idBase}-message`} label={copy.reason.messageLabel} optional={copy.labels.optional} hint={copy.reason.messageHint}>
        {({ id, describedBy }) => (
          <>
            <textarea
              id={id}
              name="message"
              rows={5}
              maxLength={REFUND_FIELD_LIMITS.messageMax}
              aria-describedby={describedBy}
              value={values.message}
              onChange={(event) => setField('message', event.target.value)}
              className={inputClassName}
            />
            <p className="text-xs text-slate-400">
              {fillTemplate(copy.reason.messageCount, { count: values.message.length, max: REFUND_FIELD_LIMITS.messageMax })}
            </p>
          </>
        )}
      </FormField>
    </div>
  );
}
