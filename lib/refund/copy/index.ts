import type { Language } from '@/lib/i18n/languages';
import { HE } from './he';
import refundLocalesIntl from './locales-intl.json' with { type: 'json' };
import type { RefundCopy } from './refund-copy-types';

export type { RefundCopy } from './refund-copy-types';
export { loadRefundCopy } from './loader';

const intl = refundLocalesIntl as Record<Exclude<Language, 'he'>, RefundCopy>;

/** Form copy per language. Resolve with `refundCopyFor(language)`; English is the fallback. */
export const REFUND_COPY: Record<Language, RefundCopy> = {
  he: HE,
  en: intl.en,
  ru: intl.ru,
  fr: intl.fr,
  ar: intl.ar,
  es: intl.es,
  de: intl.de,
};

export function refundCopyFor(language: Language): RefundCopy {
  return REFUND_COPY[language] || REFUND_COPY.en;
}
