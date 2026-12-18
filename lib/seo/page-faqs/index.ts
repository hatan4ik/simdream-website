import type { Language } from '@/lib/i18n/languages';
import { PAGE_FAQS_COPY_AR } from './ar';
import { PAGE_FAQS_COPY_DE } from './de';
import { PAGE_FAQS_COPY_EN } from './en';
import { PAGE_FAQS_COPY_ES } from './es';
import { PAGE_FAQS_COPY_FR } from './fr';
import { PAGE_FAQS_COPY_HE } from './he';
import { PAGE_FAQS_COPY_RU } from './ru';
import type { PageFaqKey, PageFaqSectionCopy, PageFaqsNamespaceCopy } from './types';

export type { PageFaqKey, PageFaqSectionCopy, PageFaqsNamespaceCopy };

/**
 * 7-locale direct-answer AEO FAQ registry emitted to
 * `public/data/i18n/ns/page-faqs/<lang>.json` by `npm run i18n:generate`.
 *
 * Client views must never import runtime values from this barrel; consume the SSR slice
 * from `getServerNamespaceCopy('page-faqs', initialLanguage)` with `PAGE_FAQS_COPY_HE`
 * (`./he`) only as the Hebrew inline default where needed.
 */
export const PAGE_FAQS_COPY: Readonly<Record<Language, PageFaqsNamespaceCopy>> = {
  he: PAGE_FAQS_COPY_HE,
  en: PAGE_FAQS_COPY_EN,
  ru: PAGE_FAQS_COPY_RU,
  fr: PAGE_FAQS_COPY_FR,
  ar: PAGE_FAQS_COPY_AR,
  es: PAGE_FAQS_COPY_ES,
  de: PAGE_FAQS_COPY_DE,
};
