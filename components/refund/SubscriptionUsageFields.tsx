import React from 'react';
import {
  REFUND_POLICY,
  SUBSCRIPTION_AUDIENCES,
  SUBSCRIPTION_MINUTES_BY_AUDIENCE,
  type RefundCopy,
  type SubscriptionSessionMinutes,
} from '@/lib/refund';
import { fillTemplate, formatIls } from '@/lib/utils';
import { ChoiceCard } from './ChoiceCard';
import { FormField, inputClassName } from './FormField';
import type { RefundForm } from './use-refund-form';

interface SubscriptionUsageFieldsProps {
  form: RefundForm;
  copy: RefundCopy;
  idBase: string;
  usedSessionsError?: string;
}

/** Renders a localized duration/rate template with numeric & currency tokens isolated in `<bdi dir="ltr">`. */
export function formatDurationOptionNodes(template: string, minutes: number, rate: string): React.ReactNode {
  return template.split(/(\{minutes\}|\{rate\})/).map((part, idx) => {
    if (part === '{minutes}') {
      return (
        <bdi key={idx} dir="ltr">
          {minutes}
        </bdi>
      );
    }
    if (part === '{rate}') {
      return (
        <bdi key={idx} dir="ltr">
          {rate}
        </bdi>
      );
    }
    return <React.Fragment key={idx}>{part}</React.Fragment>;
  });
}

/**
 * Chapter 7 (Clauses 7.3–7.6) subscription pro-rata calculator inputs:
 * track tier (Consumer vs PRO), session duration, and sessions already used.
 */
export function SubscriptionUsageFields({
  form,
  copy,
  idBase,
  usedSessionsError,
}: SubscriptionUsageFieldsProps) {
  const { values, setField } = form;
  const subCopy = copy.order.subscription;
  const minutesOptions = SUBSCRIPTION_MINUTES_BY_AUDIENCE[values.subscriptionAudience];
  const priceTable =
    values.subscriptionAudience === 'pro'
      ? REFUND_POLICY.subscription.proFullSessionPriceIls
      : REFUND_POLICY.subscription.fullSessionPriceIls;

  return (
    <fieldset
      data-testid="refund-subscription-fields"
      className="space-y-4 rounded-xl border border-slate-800 bg-slate-950/40 p-4 sm:p-5"
    >
      <legend className="text-sm font-semibold text-slate-200">{subCopy.legend}</legend>

      <div className="space-y-2">
        <p className="text-xs font-semibold text-slate-300">{subCopy.audienceLabel}</p>
        <div className="grid gap-3 sm:grid-cols-2">
          {SUBSCRIPTION_AUDIENCES.map((audience) => {
            const rates =
              audience === 'pro'
                ? REFUND_POLICY.subscription.proFullSessionPriceIls
                : REFUND_POLICY.subscription.fullSessionPriceIls;
            const hint = SUBSCRIPTION_MINUTES_BY_AUDIENCE[audience].map((m, index) => (
              <React.Fragment key={m}>
                {index > 0 ? ' · ' : null}
                {formatDurationOptionNodes(subCopy.durationOption, m, formatIls(rates[m]))}
              </React.Fragment>
            ));
            return (
              <ChoiceCard
                key={audience}
                name={`${idBase}-sub-audience`}
                value={audience}
                testId={`refund-sub-audience-${audience}`}
                checked={values.subscriptionAudience === audience}
                onSelect={() => setField('subscriptionAudience', audience)}
                title={subCopy.audiences[audience]}
                hint={hint}
              />
            );
          })}
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <FormField id={`${idBase}-sub-minutes`} label={subCopy.durationLabel}>
          {({ id, describedBy }) => (
            <select
              id={id}
              name="subscriptionMinutes"
              data-testid="refund-sub-minutes"
              aria-describedby={describedBy}
              value={String(values.subscriptionMinutes)}
              onChange={(event) =>
                setField('subscriptionMinutes', Number(event.target.value) as SubscriptionSessionMinutes)
              }
              className={inputClassName}
            >
              {minutesOptions.map((minutes) => (
                <option key={minutes} value={String(minutes)}>
                  {fillTemplate(subCopy.durationOption, {
                    minutes,
                    rate: formatIls(priceTable[minutes]),
                  })}
                </option>
              ))}
            </select>
          )}
        </FormField>

        <FormField
          id={`${idBase}-sub-used`}
          label={subCopy.usedSessionsLabel}
          hint={subCopy.usedSessionsHint}
          error={usedSessionsError}
        >
          {({ id, describedBy, invalid }) => (
            <input
              id={id}
              name="subscriptionUsedSessions"
              data-testid="refund-sub-used"
              type="text"
              dir="ltr"
              inputMode="numeric"
              autoComplete="off"
              maxLength={2}
              aria-invalid={invalid}
              aria-describedby={describedBy}
              value={values.subscriptionUsedSessions}
              onChange={(event) => setField('subscriptionUsedSessions', event.target.value)}
              className={inputClassName}
            />
          )}
        </FormField>
      </div>
    </fieldset>
  );
}
