'use client';

import React, { useEffect, useId, useRef } from 'react';
import { AlertCircle, CheckCircle2, Info } from 'lucide-react';
import type { Language } from '@/lib/i18n/languages';
import { useLanguage } from '@/lib/i18n/language-context';
import { useNamespaceCopy } from '@/lib/i18n/use-namespace-copy';
import { formatRefundIls } from '@/lib/refund';
import { HE as REFUND_COPY_HE } from '@/lib/refund/copy/he';
import type { RefundCopy } from '@/lib/refund/copy/refund-copy-types';
import { fillTemplate } from '@/lib/utils';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { ExpectationPanel } from './ExpectationPanel';
import { OrderStep } from './OrderStep';
import { ReasonStep } from './ReasonStep';
import { RefundStepper } from './RefundStepper';
import { RefundSuccess } from './RefundSuccess';
import { RefundUnavailable } from './RefundUnavailable';
import { ReviewStep } from './ReviewStep';
import { useRefundForm } from './use-refund-form';

interface RefundRequestViewProps {
  initialLanguage?: Language;
  initialCopy?: RefundCopy;
  includeHeader?: boolean;
}

/**
 * The refund request page body: three steps (your order, what happened, review and send), a live
 * Section 4 eligibility & net refund panel, and an honest success or unavailable ending.
 * The page is unlisted: nothing in the navigation or the sitemap points here.
 */
export function RefundRequestView({
  initialLanguage,
  initialCopy,
  includeHeader = false,
}: RefundRequestViewProps = {}) {
  const { language } = useLanguage();
  const copy = useNamespaceCopy(
    'refund',
    initialCopy ? (initialLanguage ?? 'he') : 'he',
    initialCopy ?? REFUND_COPY_HE
  );
  const form = useRefundForm(language);
  const idBase = useId();
  const formRef = useRef<HTMLFormElement>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const firstRender = useRef(true);
  const { step, errors, banner, submit, lookupState } = form;
  const hasErrors = Object.values(errors).some(Boolean);
  const showingRescheduleGuide = step === 1 && form.values.intent === 'reschedule';

  // A new step starts at its heading, so keyboard and screen-reader users land at the top of it.
  useEffect(() => {
    if (firstRender.current) {
      firstRender.current = false;
      return;
    }
    headingRef.current?.focus();
  }, [step]);

  // A failed Continue or Send moves focus to the first field that needs attention.
  useEffect(() => {
    if (form.focusTick === 0) return;
    formRef.current?.querySelector<HTMLElement>('[aria-invalid="true"], [data-invalid="true"]')?.focus();
  }, [form.focusTick]);

  const header = includeHeader ? (
    <header className="max-w-3xl space-y-3">
      <Badge variant="sky">{copy.header.eyebrow}</Badge>
      <h1 className="text-4xl font-bold tracking-tight text-white sm:text-5xl">{copy.header.title}</h1>
      <p className="text-lg leading-relaxed text-slate-300">{copy.header.intro}</p>
    </header>
  ) : null;

  if (submit.phase === 'done') {
    return (
      <>
        {header}
        <RefundSuccess receipt={submit.receipt} values={form.values} copy={copy} language={language} onAnother={form.reset} />
      </>
    );
  }
  if (submit.phase === 'unavailable') {
    return (
      <>
        {header}
        <RefundUnavailable copy={copy} onBack={form.backToForm} />
      </>
    );
  }

  const titles = [copy.order.title, copy.reason.title, copy.review.title];
  const intros = [copy.order.intro, copy.reason.intro, copy.review.intro];
  const sending = submit.phase === 'sending';
  const bannerText = banner ? copy.errors[banner] : null;
  const isVerified = lookupState.status === 'matched';

  return (
    <>
      {header}
      <form
        ref={formRef}
        noValidate
        data-refund-form
        onSubmit={(event) => {
          event.preventDefault();
          if (showingRescheduleGuide) return;
          if (step === 3) void form.send();
          else form.goNext();
        }}
        className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_22rem] lg:items-start"
      >
        <div className="space-y-6 rounded-2xl border border-slate-800 bg-slate-900/60 p-6 sm:p-8">
          <RefundStepper step={step} copy={copy} />

          <div className="space-y-2">
            <h2 ref={headingRef} tabIndex={-1} className="text-2xl font-bold text-white focus:outline-none">
              {titles[step - 1]}
            </h2>
            <p className="text-slate-300">{intros[step - 1]}</p>
          </div>

          {(hasErrors || bannerText) && !showingRescheduleGuide && (
            <p role="alert" className="flex items-start gap-2 rounded-lg border border-red-500/30 bg-red-950/40 p-3 text-sm font-medium text-red-300">
              <AlertCircle aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{bannerText ?? copy.errors.fixFields}</span>
            </p>
          )}

          {step > 1 && (
            <div
              role="status"
              data-refund-verification={isVerified ? 'verified' : 'unverified'}
              className={
                isVerified
                  ? 'flex items-start gap-3 rounded-xl border border-emerald-500/40 bg-emerald-950/20 p-4'
                  : 'flex items-start gap-3 rounded-xl border border-sky-500/40 bg-sky-950/20 p-4'
              }
            >
              {isVerified ? (
                <CheckCircle2 aria-hidden="true" className="mt-0.5 h-5 w-5 shrink-0 text-emerald-400" />
              ) : (
                <Info aria-hidden="true" className="mt-0.5 h-5 w-5 shrink-0 text-sky-400" />
              )}
              <div className="space-y-1 text-sm">
                <p className="font-semibold text-white">
                  {isVerified ? copy.verification.verifiedTitle : copy.verification.unverifiedTitle}
                </p>
                <p className="text-slate-300">
                  {isVerified && lookupState.status === 'matched'
                    ? fillTemplate(copy.verification.verifiedBody, {
                        details: `#${lookupState.orderNumber} · ${formatRefundIls(lookupState.paidIls)}`,
                      })
                    : copy.verification.unverifiedBody}
                </p>
              </div>
            </div>
          )}

          {step === 1 && <OrderStep form={form} copy={copy} idBase={idBase} />}
          {step === 2 && <ReasonStep form={form} copy={copy} idBase={idBase} />}
          {step === 3 && <ReviewStep form={form} copy={copy} language={language} idBase={idBase} />}

          {!showingRescheduleGuide && (
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-800 pt-6">
              {step > 1 ? (
                <Button type="button" variant="secondary" data-testid="refund-back" onClick={form.goBack} disabled={sending}>
                  {copy.actions.back}
                </Button>
              ) : (
                <span />
              )}
              <Button type="submit" variant="primary" size="lg" data-testid={step === 3 ? 'refund-submit' : 'refund-next'} isLoading={sending}>
                {sending ? copy.actions.sending : step === 3 ? copy.actions.send : copy.actions.continue}
              </Button>
            </div>
          )}
        </div>

        <div className="space-y-4 lg:sticky lg:top-28">
          <ExpectationPanel evaluation={form.evaluation} copy={copy} language={language} idBase={idBase} />
        </div>
      </form>
    </>
  );
}
