'use client';

import {
  CONSENT_COPY_HE,
  CONSENT_LINKS,
  GIFT_CONSENT_LINKS,
  splitConsentLabel,
  type ConsentCopy,
  type ConsentRulesBlock,
} from '@/lib/legal/consent-copy-he';
import { useLanguage } from '@/lib/i18n/language-context';
import type { Language } from '@/lib/i18n/languages';
import { useNamespaceCopy } from '@/lib/i18n/use-namespace-copy';
import { useBookingSchedulerCopy } from '@/lib/i18n/use-booking-scheduler-copy';
import { useLocalizedInternalHref } from '@/components/layout/navbar/use-localized-internal-href';
import { ConsentAgreement } from './ConsentAgreement';
import type { BookingConsent } from './hooks';

interface ConsentBlockProps {
  consent: BookingConsent;
  variant?: 'booking' | 'gift';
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

/**
 * The single mandatory checkout confirmation before payment (Chapter 21): links the terms,
 * the Chapter 4 cancellation & refund policy, and the privacy policy. Starts unchecked.
 * Copy hydrates on demand via the `legal-consent` JSON namespace (Hebrew inline default).
 */
const OPENS_IN_NEW_TAB_FALLBACK: Record<Language, string> = {
  he: 'נפתח בלשונית חדשה',
  en: 'opens in a new tab',
  ru: 'откроется в новой вкладке',
  fr: 's’ouvre dans un nouvel onglet',
  ar: 'يفتح في علامة تبويب جديدة',
  es: 'se abre en una nueva pestaña',
  de: 'öffnet in einem neuen Tab',
};

export function ConsentBlock({
  consent,
  variant = 'booking',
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
        ? OPENS_IN_NEW_TAB_FALLBACK[activeLanguage]
        : schedulerCopy.extras.opensInNewTab;

  const isGift = variant === 'gift';
  const block = isGift ? copy.gift : copy.rules;
  const links = isGift ? GIFT_CONSENT_LINKS : CONSENT_LINKS;
  const intro = isGift ? copy.gift.intro : copy.intro;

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

      <p className="text-[11px] leading-relaxed text-slate-400">{copy.recordNote}</p>
    </fieldset>
  );
}
