import React from 'react';
import Link from 'next/link';
import {
  REFUND_POLICY,
  formatSessionDate,
  hasSessionFields,
  type RefundCopy,
} from '@/lib/refund';
import { formatIls } from '@/lib/utils';
import { HoneypotField } from '@/components/ui/HoneypotField';
import { useLocalizedInternalHref } from '@/components/layout/navbar/use-localized-internal-href';
import type { Language } from '@/lib/i18n/translations';
import { HONEYPOT_FIELD } from '@/lib/security/honeypot';
import { formatDurationOptionNodes } from './SubscriptionUsageFields';
import type { RefundForm } from './use-refund-form';

interface ReviewStepProps {
  form: RefundForm;
  copy: RefundCopy;
  language: Language;
  idBase: string;
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="grid gap-1 py-3 sm:grid-cols-[10rem_minmax(0,1fr)] sm:gap-4">
      <dt className="text-sm font-semibold text-slate-400">{label}</dt>
      <dd className="min-w-0 break-words text-sm text-white">{children}</dd>
    </div>
  );
}

/** Step 3: a summary to check, the two declarations, and the honeypot only a script fills. */
export function ReviewStep({ form, copy, language, idBase }: ReviewStepProps) {
  const localHref = useLocalizedInternalHref();
  const { values, setField, errors, lookupState, evaluation } = form;
  const isVerified = lookupState.status === 'matched';
  const netRefund = evaluation?.amounts.estimatedNetRefundIls ?? evaluation?.amounts.subscription?.refundIls;
  const subRates =
    values.subscriptionAudience === 'pro'
      ? REFUND_POLICY.subscription.proFullSessionPriceIls
      : REFUND_POLICY.subscription.fullSessionPriceIls;
  const subRateIls = subRates[values.subscriptionMinutes];
  const declaredUsedSessions = values.subscriptionUsedSessions.trim();

  const declaration = (field: 'acceptedTruth' | 'acceptedRules', label: React.ReactNode) => (
    <div className="space-y-1">
      <label className="flex min-h-11 cursor-pointer items-start gap-3 py-2">
        <input
          type="checkbox"
          name={field}
          checked={values[field]}
          aria-required="true"
          aria-invalid={Boolean(errors[field])}
          aria-describedby={errors[field] ? `${idBase}-${field}-error` : undefined}
          onChange={(event) => setField(field, event.target.checked)}
          className="mt-0.5 h-5 w-5 shrink-0 accent-sky-500"
        />
        <span className="text-sm leading-relaxed text-slate-200">{label}</span>
      </label>
      {errors[field] && (
        <p id={`${idBase}-${field}-error`} className="ps-8 text-sm font-medium text-red-300">
          {copy.errors.declaration}
        </p>
      )}
    </div>
  );

  return (
    <div className="space-y-6">
      <dl className="divide-y divide-slate-800 rounded-xl border border-slate-800 bg-slate-950/40 px-4">
        <Row label={copy.review.summary.productKind}>{copy.order.kinds[values.productKind].title}</Row>
        <Row label={copy.review.summary.order}>
          <bdi dir="ltr" className="inline-block font-mono">
            {values.orderReference.trim() || copy.review.summary.sessionUnknown}
          </bdi>
        </Row>
        <Row label={copy.review.summary.channel}>{copy.order.channels[values.purchaseChannel].title}</Row>
        {values.orderDate && (
          <Row label={copy.review.summary.orderDate}>{formatSessionDate(language, values.orderDate)}</Row>
        )}
        {values.extendedConsumerRight && values.hadStaffConversation && values.purchaseChannel === 'distance' && (
          <Row label={copy.review.summary.extendedRight}>{copy.review.summary.extendedRightYes}</Row>
        )}
        {values.productKind === 'subscription' && (
          <Row label={copy.review.summary.subscriptionUsage}>
            <span>{copy.order.subscription.audiences[values.subscriptionAudience]}</span>
            {' · '}
            {subRateIls !== undefined ? (
              formatDurationOptionNodes(
                copy.order.subscription.durationOption,
                values.subscriptionMinutes,
                formatIls(subRateIls)
              )
            ) : (
              <bdi dir="ltr">{values.subscriptionMinutes}</bdi>
            )}
            {' · '}
            {declaredUsedSessions !== '' ? (
              <bdi dir="ltr" className="font-mono">
                {declaredUsedSessions}
              </bdi>
            ) : (
              <span>{copy.review.summary.sessionUnknown}</span>
            )}
          </Row>
        )}
        {netRefund !== undefined && (
          <Row label={copy.review.summary.estimatedRefund}>
            <bdi dir="ltr" className="font-mono font-semibold">
              {formatIls(netRefund)}
            </bdi>
          </Row>
        )}
        <Row label={copy.review.summary.contact}>
          <span className="block">{values.name}</span>
          <bdi dir="ltr" className="block rtl:text-right">
            {values.email}
          </bdi>
          <bdi dir="ltr" className="block rtl:text-right">
            {values.phone}
          </bdi>
        </Row>
        {hasSessionFields(values.productKind) && (
          <Row label={copy.review.summary.session}>
            {values.sessionDate ? (
              <>
                <span>{formatSessionDate(language, values.sessionDate)}</span>
                {values.sessionTime && (
                  <>
                    {' '}
                    <bdi dir="ltr">{values.sessionTime}</bdi>
                  </>
                )}
              </>
            ) : (
              copy.review.summary.sessionUnknown
            )}
          </Row>
        )}
        <Row label={copy.review.summary.reason}>{values.reason ? copy.reason.options[values.reason].title : ''}</Row>
        <Row label={copy.review.summary.check}>
          {isVerified ? copy.review.summary.checkVerified : copy.review.summary.checkUnverified}
        </Row>
        {values.message && <Row label={copy.reason.messageLabel}>{values.message}</Row>}
      </dl>

      <div className="space-y-1">
        {declaration('acceptedTruth', copy.review.truth)}
        {declaration(
          'acceptedRules',
          <>
            {copy.review.rules}{' '}
            <Link href={localHref(REFUND_POLICY.rulesPath)} target="_blank" rel="noopener noreferrer" className="font-semibold text-sky-400 underline underline-offset-2">
              {copy.review.rulesLink}
              <span className="sr-only"> {copy.labels.newTab}</span>
            </Link>
            {' · '}
            <Link href={localHref(REFUND_POLICY.privacyPath)} target="_blank" rel="noopener noreferrer" className="font-semibold text-sky-400 underline underline-offset-2">
              {copy.review.privacyLink}
              <span className="sr-only"> {copy.labels.newTab}</span>
            </Link>
          </>
        )}
      </div>

      <HoneypotField
        label={copy.review.honeypotLabel}
        value={values[HONEYPOT_FIELD]}
        onChange={(value) => setField(HONEYPOT_FIELD, value)}
      />
    </div>
  );
}
