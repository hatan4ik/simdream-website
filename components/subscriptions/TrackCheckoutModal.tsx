'use client';

import React, { useId } from 'react';
import Link from 'next/link';
import { ArrowRight, Loader2, ShieldAlert, X } from 'lucide-react';
import { ConsentBlock } from '@/components/booking/ConsentBlock';
import type { BookingConsent } from '@/components/booking/hooks';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import type { SubscriptionPassMeta } from '@/lib/data/subscription-passes-meta';
import type { Language } from '@/lib/i18n/languages';
import type { ConsentCopy } from '@/lib/legal/consent-copy-he';
import { MODAL_SHELL, useNativeModal } from '@/lib/ui/use-native-modal';
import { formatCurrency } from '@/lib/utils';
import { TRACK_CHECKOUT_UI_COPY } from './track-checkout-copy';

export interface TrackCheckoutTarget {
  pass: Pick<SubscriptionPassMeta, 'id' | 'audience' | 'sessions' | 'sessionMinutes' | 'priceIls'>;
  title: string;
}

interface TrackCheckoutModalProps {
  target: TrackCheckoutTarget | null;
  language: Language;
  initialLanguage?: Language;
  initialConsentCopy?: ConsentCopy;
  isRTL: boolean;
  consent: BookingConsent;
  isPending: boolean;
  localHref: (path: string) => string;
  onClose: () => void;
  onConfirm: (pass: Pick<SubscriptionPassMeta, 'id' | 'audience'>) => void;
}

function TrackCheckoutModalInner({
  target,
  language,
  initialLanguage,
  initialConsentCopy,
  isRTL,
  consent,
  isPending,
  localHref,
  onClose,
  onConfirm,
}: Omit<TrackCheckoutModalProps, 'target'> & { target: TrackCheckoutTarget }) {
  const titleId = useId();
  const { dialogRef, requestClose, lightDismissPointerDown, lightDismiss } = useNativeModal(onClose);
  const copy = TRACK_CHECKOUT_UI_COPY[language] ?? TRACK_CHECKOUT_UI_COPY.en;
  const { pass, title } = target;
  const perSessionIls = Math.round(pass.priceIls / pass.sessions);
  const isPro = pass.audience === 'pro';

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      data-track-checkout-modal={pass.id}
      className={`${MODAL_SHELL} items-center justify-center bg-slate-950/80 backdrop-blur-sm p-4`}
      onPointerDown={lightDismissPointerDown}
      onClick={(event) => {
        event.stopPropagation();
        lightDismiss(event);
      }}
    >
      <div
        dir={isRTL ? 'rtl' : 'ltr'}
        className="w-full max-w-xl max-h-[90dvh] overflow-y-auto rounded-2xl border border-slate-700 bg-slate-900 p-5 sm:p-6 shadow-2xl space-y-5 text-start"
      >
        <div className="flex items-start justify-between gap-4">
          <div className="space-y-1.5 min-w-0">
            <Badge variant={isPro ? 'amber' : 'sky'}>
              <bdi dir="ltr" className="tabular-nums">
                {pass.sessions} × {pass.sessionMinutes}
              </bdi>
              {isPro ? ' PRO' : ''}
            </Badge>
            <h1 id={titleId} className="text-lg sm:text-xl font-bold text-white leading-snug">
              {copy.modalTitle}
            </h1>
            <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">{copy.modalSubtitle}</p>
          </div>
          <button
            type="button"
            onClick={requestClose}
            aria-label={copy.closeLabel}
            className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-slate-700 bg-slate-800/80 text-slate-300 hover:text-white hover:border-slate-600 focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-400"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        {/* Selected track summary */}
        <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-4 flex flex-wrap items-baseline justify-between gap-3">
          <div className="min-w-0">
            <p className="text-sm sm:text-base font-bold text-white">{title}</p>
            <p className="text-xs text-slate-400 tabular-nums mt-0.5">
              <bdi dir="ltr">{formatCurrency(perSessionIls)}</bdi> / {copy.perSessionPrefix}
            </p>
          </div>
          <span className="text-2xl font-bold tabular-nums text-white">
            <bdi dir="ltr">{formatCurrency(pass.priceIls)}</bdi>
          </span>
        </div>

        {/* Consumer-only pre-purchase scope reminder */}
        {!isPro && (
          <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-3.5 text-xs leading-relaxed text-slate-200 flex items-start gap-2.5">
            <ShieldAlert className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" aria-hidden="true" />
            <div className="space-y-1">
              <p>{copy.consumerModalNotice}</p>
              <Link
                href={localHref('/pro#pro-tracks')}
                onClick={requestClose}
                className="inline-flex items-center gap-1 font-semibold text-amber-300 hover:opacity-85 transition-opacity underline underline-offset-2"
              >
                <span>{copy.scopeProCta}</span>
                <ArrowRight className={`w-3.5 h-3.5 ${isRTL ? 'rotate-180' : ''}`} aria-hidden="true" />
              </Link>
            </div>
          </div>
        )}

        {/* Mandatory unchecked Terms / Cancellation / Privacy consent */}
        <ConsentBlock
          consent={consent}
          initialLanguage={initialLanguage}
          initialCopy={initialConsentCopy}
        />

        <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2.5 pt-2 border-t border-slate-800">
          <Button type="button" variant="secondary" onClick={requestClose} disabled={isPending}>
            {copy.cancelBtn}
          </Button>
          <Button
            type="button"
            variant="primary"
            onClick={() => onConfirm(pass)}
            disabled={isPending}
            data-action="confirm-track-checkout"
          >
            {isPending ? (
              <span className="inline-flex items-center gap-2">
                <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                <span>{copy.redirecting}</span>
              </span>
            ) : (
              <span className="inline-flex items-center gap-2">
                <span>{copy.continueToPayment}</span>
                <ArrowRight className={`w-4 h-4 ${isRTL ? 'rotate-180' : ''}`} aria-hidden="true" />
              </span>
            )}
          </Button>
        </div>
      </div>
    </dialog>
  );
}

/**
 * On-demand native `<dialog>` confirmation modal for Flight Track checkout.
 * Keeps marketing pages (`/pro`, `/subscriptions`, `/experiences`) clutter-free while
 * capturing mandatory unchecked consent immediately before external Wix payment redirect.
 */
export function TrackCheckoutModal(props: TrackCheckoutModalProps) {
  if (!props.target) return null;
  return <TrackCheckoutModalInner {...props} target={props.target} />;
}
