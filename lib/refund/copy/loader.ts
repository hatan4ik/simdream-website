import type { Language } from '@/lib/i18n/languages';
import { fetchNamespaceCopy } from '@/lib/i18n/use-namespace-copy';
import { HE } from './he';
import type { RefundCopy } from './refund-copy-types';

const cache = new Map<Language, RefundCopy>([['he', HE]]);

/** Lazy per-locale loader backed by `/data/i18n/ns/refund/<lang>.json` (keeps non-Hebrew out of Worker). */
export const loadRefundCopy = Object.assign(
  async (language: Language): Promise<RefundCopy> => {
    const cached = cache.get(language);
    if (cached !== undefined) return cached;
    const fetched = await fetchNamespaceCopy('refund', language);
    if (fetched) {
      cache.set(language, fetched);
      return fetched;
    }
    return HE;
  },
  {
    getCached: (language: Language): RefundCopy | undefined => cache.get(language),
  }
);
