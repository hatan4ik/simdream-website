import { createLocaleLoader } from '@/lib/i18n/create-locale-loader';
import { HE } from './he';
import type { RefundCopy } from './refund-copy-types';

/** Lazy per-locale loader for client components so the browser only downloads the active language. */
export const loadRefundCopy = createLocaleLoader<RefundCopy>(
  {
    he: async () => HE,
    en: () => import('./en').then((m) => m.EN),
    ru: () => import('./ru').then((m) => m.RU),
    fr: () => import('./fr').then((m) => m.FR),
    ar: () => import('./ar').then((m) => m.AR),
    es: () => import('./es').then((m) => m.ES),
    de: () => import('./de').then((m) => m.DE),
  },
  { he: HE }
);
