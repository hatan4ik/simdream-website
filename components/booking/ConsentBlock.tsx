'use client';

import { CONSENT_LINKS, getConsentCopy, splitConsentLabel, type ConsentCopy } from '@/lib/legal';
import { useLanguage } from '@/lib/i18n/language-context';
import { useBookingSchedulerCopy } from '@/lib/i18n/use-booking-scheduler-copy';
import { useLocalizedInternalHref } from '@/components/layout/navbar/use-localized-internal-href';
import { ConsentAgreement } from './ConsentAgreement';
import type { BookingConsent } from './hooks';

interface ConsentBlockProps {
  consent: BookingConsent;
}

/**
 * The checkout consent checkbox label with its real links (rules, refund-by-form rule, privacy policy,
 * and clause 14 media release). Each link opens in a new tab so the booking draft stays in this tab,
 * and says so to screen readers.
 */
function ConsentRulesLabel({ copy, newTabHint }: { copy: ConsentCopy['rules']; newTabHint: string }) {
  const localHref = useLocalizedInternalHref();
  return (
    <>
      {splitConsentLabel(copy).map((part, index) =>
        part.type === 'text' ? (
          <span key={index}>{part.text}</span>
        ) : (
          <a
            key={index}
            href={localHref(CONSENT_LINKS[part.key])}
            target="_blank"
            rel="noopener noreferrer"
            data-consent-link={part.key}
            className="font-semibold text-sky-400 underline underline-offset-2 hover:text-sky-300 focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 rounded-sm"
          >
            {part.text}
            <span className="sr-only"> ({newTabHint})</span>
          </a>
        )
      )}
    </>
  );
}

/**
 * The single mandatory checkout confirmation before payment (rules clause 15): links the rules,
 * the clause 13 refund-by-form rule, the privacy policy, and the clause 14 media release and
 * waiver of claims. Starts unchecked. Copy comes from `CONSENT_COPY` in `lib/legal`.
 */
export function ConsentBlock({ consent }: ConsentBlockProps) {
  const { language } = useLanguage();
  const copy = getConsentCopy(language);
  const { opensInNewTab } = useBookingSchedulerCopy().extras;

  return (
    <fieldset data-consent-block className="min-w-0 space-y-3 border-0 p-0">
      <legend className="mb-1 p-0 text-sm font-bold text-white">{copy.heading}</legend>
      <p className="text-xs leading-relaxed text-slate-300">{copy.intro}</p>

      <ConsentAgreement
        id={consent.id}
        checked={consent.checked}
        onChange={consent.setRules}
        label={<ConsentRulesLabel copy={copy.rules} newTabHint={opensInNewTab} />}
        ariaLabel={copy.rules.ariaLabel}
        summary={copy.rules.summary}
        error={consent.error}
      />

      <p className="text-[11px] leading-relaxed text-slate-400">{copy.recordNote}</p>
    </fieldset>
  );
}
