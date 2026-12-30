'use client';

import type { ReactNode } from 'react';
import { ChevronDown } from 'lucide-react';
import { BidiText } from '@/components/ui/BidiText';
import { cn } from '@/lib/utils';

interface ConsentAgreementProps {
  /** DOM id of the checkbox (focused when confirmation is missing). */
  id: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
  /** The visible label: text with real links. */
  label: ReactNode;
  /** The accessible name of the checkbox. */
  ariaLabel: string;
  /** Plain summary under the label (collapsible); also the checkbox's accessible description. */
  summary: string;
  /** Single-line micro-anchor shown right under the checkbox row while collapsed. */
  metaHint: string;
  /** Localized toggle label for expanding the full statutory & safety summary. */
  detailsToggle: string;
  /**
   * Inline error, tied to the checkbox with `aria-describedby`. The page's live region (the booking error
   * alert) announces the same failure once on submit, so this text is not a second alert.
   */
  error: string;
}

/**
 * Slim mandatory checkout confirmation: a single clean checkbox row, a 1-line micro-anchor,
 * a collapsible disclosure holding the full statutory & safety summary verbatim, and an inline
 * error. Unchecked by default and never `required` natively: the page validates on submit, so
 * the error is localized, announced, and focused.
 */
export function ConsentAgreement({
  id,
  checked,
  onChange,
  label,
  ariaLabel,
  summary,
  metaHint,
  detailsToggle,
  error,
}: ConsentAgreementProps) {
  const summaryId = `${id}-summary`;
  const errorId = `${id}-error`;
  const described = [summaryId, error ? errorId : undefined].filter(Boolean).join(' ');
  return (
    <div
      data-consent-agreement="rules"
      data-consent-state={checked ? 'checked' : error ? 'error' : 'idle'}
      className={cn(
        'max-lg:scroll-mb-[calc(var(--consent-banner-offset,0px)+6rem)] lg:scroll-mb-[var(--consent-banner-offset,0px)] rounded-xl border px-3 py-2.5 space-y-1 transition-colors',
        checked
          ? 'border-sky-500/40 bg-sky-500/5'
          : error
            ? 'border-red-500/60 bg-red-950/40'
            : 'border-slate-700 bg-slate-950/50'
      )}
    >
      <label htmlFor={id} className="flex min-h-11 cursor-pointer items-start gap-2.5">
        <input
          id={id}
          type="checkbox"
          checked={checked}
          onChange={(event) => onChange(event.target.checked)}
          aria-label={ariaLabel}
          aria-describedby={described}
          aria-invalid={error ? true : undefined}
          aria-required="true"
          className="max-lg:scroll-mb-[calc(var(--consent-banner-offset,0px)+6rem)] lg:scroll-mb-[var(--consent-banner-offset,0px)] mt-1 size-5 shrink-0 cursor-pointer accent-sky-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-950"
        />
        <span className="min-w-0 flex-1 text-sm font-medium leading-snug text-white">{label}</span>
      </label>

      <details className="group ps-7">
        <summary className="flex min-h-9 cursor-pointer list-none flex-wrap items-center gap-x-2 gap-y-0.5 text-xs leading-snug text-slate-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 rounded-sm [&::-webkit-details-marker]:hidden">
          <span>
            <BidiText text={metaHint} />
          </span>
          <span className="inline-flex items-center gap-0.5 font-medium text-sky-400 hover:text-sky-300">
            <span>{detailsToggle}</span>
            <ChevronDown
              className="h-3.5 w-3.5 shrink-0 transition-transform motion-reduce:transition-none group-open:rotate-180"
              aria-hidden="true"
            />
          </span>
        </summary>
        <p id={summaryId} className="mt-2 border-t border-slate-800/70 pt-2 text-xs leading-relaxed text-slate-300">
          {summary}
        </p>
      </details>

      {error && (
        <p id={errorId} data-consent-error className="ps-7 pt-1 text-xs font-semibold leading-relaxed text-red-300">
          {error}
        </p>
      )}
    </div>
  );
}
