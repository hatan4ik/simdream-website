import type { LocalizedRecord } from '@/lib/i18n/translations';
import type { FearCopy } from './fear-copy-types';
import { FEAR_COPY_AR } from './copy/ar';
import { FEAR_COPY_DE } from './copy/de';
import { FEAR_COPY_EN } from './copy/en';
import { FEAR_COPY_ES } from './copy/es';
import { FEAR_COPY_FR } from './copy/fr';
import { FEAR_COPY_HE } from './copy/he';
import { FEAR_COPY_RU } from './copy/ru';

export type { FearCopy } from './fear-copy-types';

/**
 * 7-locale Fear of Flying copy (CBT & Graduated Exposure).
 * Emitted to `public/data/i18n/ns/fear-of-flying/<lang>.json` by `npm run i18n:generate`.
 * Client components must NEVER import runtime values from this module — only `import type`.
 */
export const FEAR_COPY: LocalizedRecord<FearCopy> = {
  en: FEAR_COPY_EN,
  he: FEAR_COPY_HE,
  ru: FEAR_COPY_RU,
  fr: FEAR_COPY_FR,
  ar: FEAR_COPY_AR,
  es: FEAR_COPY_ES,
  de: FEAR_COPY_DE,
};
