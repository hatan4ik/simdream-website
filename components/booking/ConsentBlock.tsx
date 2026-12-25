'use client';

import { useState } from 'react';
import { ChevronDown } from 'lucide-react';
import {
  CONSENT_COPY_HE,
  CONSENT_LINKS,
  GIFT_CONSENT_LINKS,
  splitConsentLabel,
  type ConsentCopy,
  type ConsentMediaReleaseBlock,
  type ConsentRulesBlock,
} from '@/lib/legal/consent-copy-he';
import { LEGAL_PATHS } from '@/lib/legal/anchors';
import { useLanguage } from '@/lib/i18n/language-context';
import type { Language } from '@/lib/i18n/languages';
import { OPENS_IN_NEW_TAB_LABELS } from '@/lib/i18n/opens-in-new-tab';
import { useNamespaceCopy } from '@/lib/i18n/use-namespace-copy';
import { useBookingSchedulerCopy } from '@/lib/i18n/use-booking-scheduler-copy';
import { useLocalizedInternalHref } from '@/components/layout/navbar/use-localized-internal-href';
import { cn } from '@/lib/utils';
import { ConsentAgreement } from './ConsentAgreement';
import type { BookingConsent } from './hooks';

export type ConsentBlockConsent = Pick<BookingConsent, 'id' | 'checked' | 'error' | 'setRules' | 'validate'> &
  Partial<Pick<BookingConsent, 'mediaReleaseId' | 'mediaReleaseChecked' | 'setMediaRelease'>>;

interface ConsentBlockProps {
  consent: ConsentBlockConsent;
  variant?: 'booking' | 'gift';
  /** Shows the separate, strictly optional Chapter 15 promotional filming & media release checkbox. */
  showOptionalMediaRelease?: boolean;
  initialLanguage?: Language;
  initialCopy?: ConsentCopy;
  initialOpensInNewTab?: string;
}

/**
 * The checkout consent checkbox label with its real links (terms, cancellation & refund policy
 * or voucher terms, and privacy policy). Commercial filming consent is strictly separate and
 * optional (Clauses 15.3–15.6). Each link opens in a new tab so the draft stays in this tab,
 * and says so to screen readers.
 */
function ConsentRulesLabel({
  copy,
  links,
  newTabHint,
}: {
  copy: ConsentRulesBlock;
  links: typeof CONSENT_LINKS;
  newTabHint: string;
}) {
  const localHref = useLocalizedInternalHref();
  return (
    <>
      {splitConsentLabel(copy).map((part, index) =>
        part.type === 'text' ? (
          <span key={index}>{part.text}</span>
        ) : (
          <a
            key={index}
            href={localHref(links[part.key])}
            target="_blank"
            rel="noopener noreferrer"
            data-consent-link={part.key}
            className="inline-block py-1 font-semibold text-sky-400 underline underline-offset-2 hover:text-sky-300 focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 rounded-sm"
          >
            {part.text}
            <span className="sr-only"> ({newTabHint})</span>
          </a>
        )
      )}
    </>
  );
}

function OptionalMediaReleaseAgreement({
  id,
  checked,
  onChange,
  copy,
  newTabHint,
}: {
  id: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
  copy: ConsentMediaReleaseBlock;
  newTabHint: string;
}) {
  const localHref = useLocalizedInternalHref();
  const [expanded, setExpanded] = useState(false);
  const summaryId = `${id}-summary`;
  const panelId = `${id}-fulltext`;

  return (
    <div
      data-consent-optional="media-release"
      data-consent-state={checked ? 'checked' : 'idle'}
      className={cn(
        'rounded-xl border p-3.5 space-y-2.5 transition-colors',
        checked ? 'border-emerald-500/40 bg-emerald-500/10' : 'border-slate-700 bg-slate-950/50'
      )}
    >
      <label htmlFor={id} className="flex min-h-11 cursor-pointer items-start gap-3">
        <input
          id={id}
          type="checkbox"
          checked={checked}
          onChange={(event) => onChange(event.target.checked)}
          aria-label={copy.ariaLabel}
          aria-describedby={summaryId}
          aria-required="false"
          className="mt-0.5 size-6 shrink-0 cursor-pointer accent-sky-500"
        />
        <span className="text-sm font-semibold leading-snug text-white">
          <span className="me-2 inline-flex items-center rounded-full border border-sky-500/30 bg-sky-500/10 px-2 py-0.5 text-[11px] font-semibold text-sky-300">
            {copy.optionalBadge}
          </span>
          <span>{copy.label}</span>
        </span>
      </label>
      <p id={summaryId} className="ps-9 text-xs leading-relaxed text-slate-300">
        {copy.summary}
      </p>
      <div className="ps-9 space-y-2">
        <button
          type="button"
          onClick={() => setExpanded((current) => !current)}
          aria-expanded={expanded}
          aria-controls={panelId}
          data-media-release-toggle
          className="inline-flex min-h-11 items-center gap-1.5 rounded-lg text-xs font-semibold text-sky-400 underline-offset-2 hover:text-sky-300 hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-400"
        >
          <span>{expanded ? copy.collapse : copy.expand}</span>
          <ChevronDown
            className={cn('h-4 w-4 transition-transform motion-reduce:transition-none', expanded && 'rotate-180')}
            aria-hidden="true"
          />
        </button>
        {expanded && (
          <div
            id={panelId}
            role="region"
            aria-label={copy.fullTextTitle}
            data-media-release-fulltext
            className="space-y-2.5 rounded-lg border border-slate-700 bg-slate-950/70 p-3.5 text-xs leading-relaxed text-slate-300"
          >
            <p className="font-bold text-white">{copy.fullTextTitle}</p>
            <ul className="list-disc space-y-1.5 ps-4">
              {copy.clauses.map((clause, index) => (
                <li key={index}>{clause}</li>
              ))}
            </ul>
            <a
              href={localHref(LEGAL_PATHS.mediaRelease)}
              target="_blank"
              rel="noopener noreferrer"
              data-media-release-link
              className="inline-block py-1 font-semibold text-sky-400 underline underline-offset-2 hover:text-sky-300 focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 rounded-sm"
            >
              {copy.linkChapter15}
              <span className="sr-only"> ({newTabHint})</span>
            </a>
          </div>
        )}
      </div>
    </div>
  );
}

/**
 * The single mandatory checkout confirmation before payment (Chapter 21): links the terms,
 * the Chapter 4 cancellation & refund policy, and the privacy policy. Starts unchecked.
 * When `showOptionalMediaRelease` is enabled on session checkouts (`/book`, `/ground-school`),
 * renders a separate, strictly optional Chapter 15 promotional filming & media release below it.
 * Copy hydrates on demand via the `legal-consent` JSON namespace (Hebrew inline default).
 */
export function ConsentBlock({
  consent,
  variant = 'booking',
  showOptionalMediaRelease = false,
  initialLanguage,
  initialCopy,
  initialOpensInNewTab,
}: ConsentBlockProps) {
  const { language } = useLanguage();
  const copy = useNamespaceCopy(
    'legal-consent',
    initialCopy ? (initialLanguage ?? 'he') : 'he',
    initialCopy ?? CONSENT_COPY_HE
  );
  const schedulerCopy = useBookingSchedulerCopy();
  const activeLanguage = initialLanguage && initialLanguage === language ? initialLanguage : language;
  const opensInNewTab =
    initialOpensInNewTab && (!initialLanguage || initialLanguage === language)
      ? initialOpensInNewTab
      : activeLanguage !== 'he'
        ? OPENS_IN_NEW_TAB_LABELS[activeLanguage]
        : schedulerCopy.extras.opensInNewTab;

  const isGift = variant === 'gift';
  const block = isGift ? copy.gift : copy.rules;
  const links = isGift ? GIFT_CONSENT_LINKS : CONSENT_LINKS;
  const intro = isGift ? copy.gift.intro : copy.intro;
  const showMediaRelease = showOptionalMediaRelease && !isGift && Boolean(copy.mediaRelease);

  return (
    <fieldset data-consent-block={variant} className="min-w-0 space-y-3 border-0 p-0">
      <legend className="mb-1 p-0 text-sm font-bold text-white">{copy.heading}</legend>
      <p className="text-xs leading-relaxed text-slate-300">{intro}</p>

      <ConsentAgreement
        id={consent.id}
        checked={consent.checked}
        onChange={consent.setRules}
        label={<ConsentRulesLabel copy={block} links={links} newTabHint={opensInNewTab} />}
        ariaLabel={block.ariaLabel}
        summary={block.summary}
        error={consent.error}
      />

      {showMediaRelease && (
        <OptionalMediaReleaseAgreement
          id={consent.mediaReleaseId ?? `${consent.id}-media`}
          checked={Boolean(consent.mediaReleaseChecked)}
          onChange={consent.setMediaRelease ?? (() => {})}
          copy={copy.mediaRelease}
          newTabHint={opensInNewTab}
        />
      )}

      <p className="text-[11px] leading-relaxed text-slate-400">{copy.recordNote}</p>
    </fieldset>
  );
}
