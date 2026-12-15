import React from 'react';
import { CheckCircle2, Info, Search } from 'lucide-react';
import {
  REFUND_POLICY,
  REFUND_PRODUCT_KINDS,
  REFUND_PURCHASE_CHANNELS,
  hasSessionFields,
  type FieldErrorCode,
  type RefundCopy,
} from '@/lib/refund';
import { fillTemplate } from '@/lib/utils';
import { Button } from '@/components/ui/Button';
import { ChoiceCard } from './ChoiceCard';
import { ContactLinks } from './ContactLinks';
import { FormField, inputClassName, withLtrTokens } from './FormField';
import type { RefundForm } from './use-refund-form';

interface StepProps {
  form: RefundForm;
  copy: RefundCopy;
  idBase: string;
}

type ErrorField =
  | 'orderReference'
  | 'orderDate'
  | 'paidIls'
  | 'email'
  | 'name'
  | 'phone'
  | 'sessionDate'
  | 'sessionTime';

function errorText(copy: RefundCopy, field: ErrorField, code: FieldErrorCode | undefined): string | undefined {
  if (!code) return undefined;
  if (code === 'required') return copy.errors.required;
  const byField: Record<ErrorField, string> = {
    orderReference: copy.errors.reference,
    orderDate: copy.errors.date,
    paidIls: copy.errors.paidIls,
    email: copy.errors.email,
    name: copy.errors.required,
    phone: copy.errors.phone,
    sessionDate: copy.errors.date,
    sessionTime: copy.errors.time,
  };
  return byField[field];
}

/** Step 1: intent selector (cancel vs. reschedule), transaction details, invoice lookup, and contact info. */
export function OrderStep({ form, copy, idBase }: StepProps) {
  const { values, setField, errors, lookupState, checkEligibility } = form;
  const e = (field: ErrorField) => errorText(copy, field, errors[field]);
  const policyNumbers = {
    hours: REFUND_POLICY.freeReschedule.minHoursBeforeSession,
    fee: REFUND_POLICY.rescheduleFee.amountIls,
  };

  return (
    <div className="space-y-6">
      <fieldset className="space-y-3">
        <legend className="text-sm font-semibold text-slate-200">{copy.order.intentLegend}</legend>
        <div className="grid gap-3 sm:grid-cols-2">
          <ChoiceCard
            name={`${idBase}-intent`}
            value="cancel"
            testId="refund-intent-cancel"
            checked={values.intent === 'cancel'}
            onSelect={() => setField('intent', 'cancel')}
            title={copy.order.intents.cancel.title}
            hint={copy.order.intents.cancel.hint}
          />
          <ChoiceCard
            name={`${idBase}-intent`}
            value="reschedule"
            testId="refund-intent-reschedule"
            checked={values.intent === 'reschedule'}
            onSelect={() => setField('intent', 'reschedule')}
            title={copy.order.intents.reschedule.title}
            hint={fillTemplate(copy.order.intents.reschedule.hint, policyNumbers)}
          />
        </div>
      </fieldset>

      {values.intent === 'reschedule' ? (
        <section
          data-testid="refund-reschedule-card"
          className="space-y-4 rounded-xl border border-sky-500/40 bg-sky-950/20 p-5"
        >
          <h3 className="text-lg font-bold text-white">{copy.order.rescheduleGuide.title}</h3>
          <ul className="list-disc space-y-2 ps-5 text-sm leading-relaxed text-slate-200">
            <li>{fillTemplate(copy.order.rescheduleGuide.freeRule, policyNumbers)}</li>
            <li>{fillTemplate(copy.order.rescheduleGuide.feeRule, policyNumbers)}</li>
          </ul>
          <div className="space-y-2 pt-1">
            <p className="text-sm font-semibold text-white">{copy.order.rescheduleGuide.contactTitle}</p>
            <ContactLinks copy={copy} />
          </div>
          <div className="border-t border-slate-800 pt-4">
            <Button
              type="button"
              variant="secondary"
              data-testid="refund-switch-to-cancel"
              onClick={() => setField('intent', 'cancel')}
            >
              {copy.order.rescheduleGuide.switchToCancel}
            </Button>
          </div>
        </section>
      ) : (
        <>
          <fieldset className="space-y-3">
            <legend className="text-sm font-semibold text-slate-200">{copy.order.kindLegend}</legend>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {REFUND_PRODUCT_KINDS.map((kind) => (
                <ChoiceCard
                  key={kind}
                  name={`${idBase}-kind`}
                  value={kind}
                  testId={`refund-kind-${kind}`}
                  checked={values.productKind === kind}
                  onSelect={() => setField('productKind', kind)}
                  title={copy.order.kinds[kind].title}
                  hint={copy.order.kinds[kind].hint}
                />
              ))}
            </div>
          </fieldset>

          <div className="space-y-4 rounded-xl border border-slate-800 bg-slate-950/40 p-4 sm:p-5">
            <FormField
              id={`${idBase}-reference`}
              label={copy.order.referenceLabel}
              hint={withLtrTokens(copy.order.referenceHints[values.productKind])}
              error={e('orderReference')}
            >
              {({ id, describedBy, invalid }) => (
                <input
                  id={id}
                  data-testid="refund-order-ref"
                  type="text"
                  dir="ltr"
                  autoComplete="off"
                  autoCapitalize="characters"
                  spellCheck={false}
                  maxLength={64}
                  aria-required="true"
                  aria-invalid={invalid}
                  aria-describedby={describedBy}
                  value={values.orderReference}
                  onChange={(event) => setField('orderReference', event.target.value)}
                  className={inputClassName}
                />
              )}
            </FormField>

            <div className="grid gap-4 sm:grid-cols-2">
              <FormField
                id={`${idBase}-order-date`}
                label={copy.order.orderDateLabel}
                optional={copy.labels.optional}
                hint={copy.order.orderDateHint}
                error={e('orderDate')}
              >
                {({ id, describedBy, invalid }) => (
                  <input
                    id={id}
                    data-testid="refund-order-date"
                    type="date"
                    dir="ltr"
                    aria-invalid={invalid}
                    aria-describedby={describedBy}
                    value={values.orderDate}
                    onChange={(event) => setField('orderDate', event.target.value)}
                    className={inputClassName}
                  />
                )}
              </FormField>

              <FormField
                id={`${idBase}-paid-ils`}
                label={copy.order.paidIlsLabel}
                optional={copy.labels.optional}
                hint={copy.order.paidIlsHint}
                error={e('paidIls')}
              >
                {({ id, describedBy, invalid }) => (
                  <input
                    id={id}
                    data-testid="refund-paid-ils"
                    type="text"
                    dir="ltr"
                    inputMode="decimal"
                    autoComplete="off"
                    placeholder="690"
                    maxLength={12}
                    aria-invalid={invalid}
                    aria-describedby={describedBy}
                    value={values.paidIls}
                    onChange={(event) => setField('paidIls', event.target.value)}
                    className={inputClassName}
                  />
                )}
              </FormField>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <Button
                type="button"
                variant="secondary"
                data-testid="refund-check-eligibility"
                isLoading={lookupState.status === 'checking'}
                onClick={() => void checkEligibility()}
              >
                <Search aria-hidden="true" className="h-4 w-4" />
                {lookupState.status === 'checking' ? copy.order.checkingButton : copy.order.checkButton}
              </Button>
            </div>

            {lookupState.status === 'need_both' && (
              <p role="status" data-refund-lookup="need_both" className="rounded-lg border border-amber-500/40 bg-amber-950/40 p-3 text-sm text-amber-300">
                {copy.order.checkNeedBoth}
              </p>
            )}
            {lookupState.status === 'matched' && (
              <p
                role="status"
                data-refund-lookup="matched"
                className={
                  lookupState.alreadyCanceled
                    ? 'flex items-start gap-2 rounded-lg border border-amber-500/40 bg-amber-950/40 p-3 text-sm text-amber-300'
                    : 'flex items-start gap-2 rounded-lg border border-emerald-500/40 bg-emerald-950/20 p-3 text-sm text-emerald-300'
                }
              >
                <CheckCircle2 aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0" />
                <span>
                  {fillTemplate(
                    lookupState.alreadyCanceled ? copy.order.lookupAlreadyCanceled : copy.order.lookupMatched,
                    { orderNumber: lookupState.orderNumber }
                  )}
                </span>
              </p>
            )}
            {(lookupState.status === 'not_found' || lookupState.status === 'unavailable') && (
              <p
                role="status"
                data-refund-lookup={lookupState.status}
                className="flex items-start gap-2 rounded-lg border border-sky-500/40 bg-sky-950/20 p-3 text-sm text-slate-200"
              >
                <Info aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0 text-sky-400" />
                <span>
                  {lookupState.status === 'not_found' ? copy.order.lookupNotFound : copy.order.lookupUnavailable}
                </span>
              </p>
            )}
          </div>

          <fieldset className="space-y-3">
            <legend className="text-sm font-semibold text-slate-200">{copy.order.channelLegend}</legend>
            <div className="grid gap-3 sm:grid-cols-2">
              {REFUND_PURCHASE_CHANNELS.map((channel) => (
                <ChoiceCard
                  key={channel}
                  name={`${idBase}-channel`}
                  value={channel}
                  testId={`refund-channel-${channel}`}
                  checked={values.purchaseChannel === channel}
                  onSelect={() => setField('purchaseChannel', channel)}
                  title={copy.order.channels[channel].title}
                  hint={copy.order.channels[channel].hint}
                />
              ))}
            </div>
          </fieldset>

          {hasSessionFields(values.productKind) && (
            <div className="grid gap-6 sm:grid-cols-2">
              <FormField
                id={`${idBase}-session-date`}
                label={copy.order.sessionDateLabel}
                optional={copy.labels.optional}
                hint={copy.order.sessionHint}
                error={e('sessionDate')}
              >
                {({ id, describedBy, invalid }) => (
                  <input
                    id={id}
                    data-testid="refund-session-date"
                    type="date"
                    dir="ltr"
                    aria-invalid={invalid}
                    aria-describedby={describedBy}
                    value={values.sessionDate}
                    onChange={(event) => setField('sessionDate', event.target.value)}
                    className={inputClassName}
                  />
                )}
              </FormField>
              <FormField
                id={`${idBase}-session-time`}
                label={copy.order.sessionTimeLabel}
                optional={copy.labels.optional}
                error={e('sessionTime')}
              >
                {({ id, describedBy, invalid }) => (
                  <input
                    id={id}
                    data-testid="refund-session-time"
                    type="time"
                    dir="ltr"
                    aria-invalid={invalid}
                    aria-describedby={describedBy}
                    value={values.sessionTime}
                    onChange={(event) => setField('sessionTime', event.target.value)}
                    className={inputClassName}
                  />
                )}
              </FormField>
            </div>
          )}

          <div className="grid gap-6 sm:grid-cols-2">
            <FormField id={`${idBase}-email`} label={copy.order.emailLabel} hint={copy.order.emailHint} error={e('email')}>
              {({ id, describedBy, invalid }) => (
                <input
                  id={id}
                  name="email"
                  data-testid="refund-email"
                  type="email"
                  dir="ltr"
                  inputMode="email"
                  autoComplete="email"
                  maxLength={254}
                  aria-required="true"
                  aria-invalid={invalid}
                  aria-describedby={describedBy}
                  value={values.email}
                  onChange={(event) => setField('email', event.target.value)}
                  className={inputClassName}
                />
              )}
            </FormField>
            <FormField id={`${idBase}-name`} label={copy.order.nameLabel} error={e('name')}>
              {({ id, describedBy, invalid }) => (
                <input
                  id={id}
                  name="name"
                  data-testid="refund-name"
                  type="text"
                  autoComplete="name"
                  maxLength={120}
                  aria-required="true"
                  aria-invalid={invalid}
                  aria-describedby={describedBy}
                  value={values.name}
                  onChange={(event) => setField('name', event.target.value)}
                  className={inputClassName}
                />
              )}
            </FormField>
            <FormField id={`${idBase}-phone`} label={copy.order.phoneLabel} hint={copy.order.phoneHint} error={e('phone')}>
              {({ id, describedBy, invalid }) => (
                <input
                  id={id}
                  name="phone"
                  data-testid="refund-phone"
                  type="tel"
                  dir="ltr"
                  inputMode="tel"
                  autoComplete="tel"
                  maxLength={32}
                  aria-required="true"
                  aria-invalid={invalid}
                  aria-describedby={describedBy}
                  value={values.phone}
                  onChange={(event) => setField('phone', event.target.value)}
                  className={inputClassName}
                />
              )}
            </FormField>
          </div>
        </>
      )}
    </div>
  );
}
