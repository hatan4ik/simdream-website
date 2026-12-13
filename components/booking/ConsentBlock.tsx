'use client';

import { getConsentCopy } from '@/lib/legal';
import { getCheckoutExtrasCopy } from '@/lib/booking/client';
import { useLanguage } from '@/lib/i18n/language-context';
import { ConsentAgreement } from './ConsentAgreement';
import { ConsentRulesLabel } from './ConsentRulesLabel';
import type { BookingConsent } from './hooks';

interface ConsentBlockProps {
  consent: BookingConsent;
}

/**
 * The single mandatory checkout confirmation before payment (rules clause 15): links the rules,
 * the clause 13 refund-by-form rule, the privacy policy, and the clause 14 media release and
 * waiver of claims. Starts unchecked. Copy comes from `CONSENT_COPY` in `lib/legal`.
 */
export function ConsentBlock({ consent }: ConsentBlockProps) {
  const { language } = useLanguage();
  const copy = getConsentCopy(language);
  const { opensInNewTab } = getCheckoutExtrasCopy(language);

  return (
    <fieldset data-consent-block className="min-w-0 space-y-3 border-0 p-0">
      <legend className="mb-1 p-0 text-sm font-bold text-white">{copy.heading}</legend>
      <p className="text-xs leading-relaxed text-slate-300">{copy.intro}</p>

      <ConsentAgreement
        kind="rules"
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
