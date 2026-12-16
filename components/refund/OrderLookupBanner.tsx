import React from 'react';
import { CheckCircle2, Info } from 'lucide-react';
import type { RefundCopy } from '@/lib/refund';
import { fillTemplate } from '@/lib/utils';
import type { OrderLookupState } from './refund-form-types';

/** Inline status feedback after clicking "Check eligibility & refund amount" in Step 1. */
export function OrderLookupBanner({ lookupState, copy }: { lookupState: OrderLookupState; copy: RefundCopy }) {
  if (lookupState.status === 'need_both') {
    return (
      <p role="status" data-refund-lookup="need_both" className="rounded-lg border border-amber-500/40 bg-amber-950/40 p-3 text-sm text-amber-300">
        {copy.order.checkNeedBoth}
      </p>
    );
  }
  if (lookupState.status === 'matched') {
    return (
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
    );
  }
  if (lookupState.status === 'not_found' || lookupState.status === 'unavailable') {
    return (
      <p
        role="status"
        data-refund-lookup={lookupState.status}
        className="flex items-start gap-2 rounded-lg border border-sky-500/40 bg-sky-950/20 p-3 text-sm text-slate-200"
      >
        <Info aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0 text-sky-400" />
        <span>{lookupState.status === 'not_found' ? copy.order.lookupNotFound : copy.order.lookupUnavailable}</span>
      </p>
    );
  }
  return null;
}
