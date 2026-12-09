import type { Language } from '@/lib/i18n/languages';
import { HE } from './he';
import type { RefundCopy } from './refund-copy-types';

const refundCopyCache = new Map<Language, RefundCopy>([['he', HE]]);

/** Lazy per-locale loader for client components so the browser only downloads the active language. */
export async function loadRefundCopy(language: Language): Promise<RefundCopy> {
  const cached = refundCopyCache.get(language);
  if (cached) return cached;

  let loaded: RefundCopy;
  switch (language) {
    case 'he':
      loaded = HE;
      break;
    case 'en':
      loaded = (await import('./en')).EN;
      break;
    case 'ru':
      loaded = (await import('./ru')).RU;
      break;
    case 'fr':
      loaded = (await import('./fr')).FR;
      break;
    case 'ar':
      loaded = (await import('./ar')).AR;
      break;
    case 'es':
      loaded = (await import('./es')).ES;
      break;
    case 'de':
      loaded = (await import('./de')).DE;
      break;
    default:
      loaded = (await import('./en')).EN;
      break;
  }

  refundCopyCache.set(language, loaded);
  return loaded;
}
