import { describe, expect, it } from 'vitest';
import {
  loadPrivacyHe,
  loadRulesCoreHe,
  loadRulesExtraHe,
  memoLoad,
} from '@/lib/legal/loaders';
import {
  loadPrivacyIntl,
  loadRulesCoreIntl,
  loadRulesExtraIntl,
} from '@/lib/legal/loaders-intl';
import type { LegalIntlLanguage } from '@/lib/legal/types';
import { PRIVACY, RULES_CORE, RULES_EXTRA } from './_support/legal-fixtures';

const INTL: readonly LegalIntlLanguage[] = ['en', 'ru', 'fr', 'ar', 'es', 'de'];

describe('Hebrew loaders (server-reachable)', () => {
  it('resolve to the Hebrew bodies', async () => {
    expect(await loadRulesCoreHe()).toBe(RULES_CORE.he);
    expect(await loadRulesExtraHe()).toBe(RULES_EXTRA.he);
    expect(await loadPrivacyHe()).toBe(PRIVACY.he);
  });

  it('share one promise per document, so React use() reads a stable thenable', () => {
    expect(loadRulesCoreHe()).toBe(loadRulesCoreHe());
    expect(loadRulesExtraHe()).toBe(loadRulesExtraHe());
    expect(loadPrivacyHe()).toBe(loadPrivacyHe());
  });
});

describe('client-only loaders (English, Russian, French, Arabic, Spanish, German)', () => {
  it.each(INTL)('resolve rules clauses 1 to 12 and appendix in %s', async (language) => {
    expect(await loadRulesCoreIntl(language)).toBe(RULES_CORE[language]);
    expect(loadRulesCoreIntl(language)).toBe(loadRulesCoreIntl(language));
  });

  it.each(INTL)('resolve the rules extras and the privacy policy in %s', async (language) => {
    expect(await loadRulesExtraIntl(language)).toBe(RULES_EXTRA[language]);
    expect(await loadPrivacyIntl(language)).toBe(PRIVACY[language]);
    expect(loadRulesExtraIntl(language)).toBe(loadRulesExtraIntl(language));
    expect(loadPrivacyIntl(language)).toBe(loadPrivacyIntl(language));
  });
});

describe('memoLoad', () => {
  it('forgets a failed load so the next call retries', async () => {
    let attempts = 0;
    const loader = () => {
      attempts += 1;
      return attempts === 1 ? Promise.reject(new Error('offline')) : Promise.resolve({ default: 'ok' });
    };
    await expect(memoLoad('test:retry', loader)).rejects.toThrow('offline');
    await expect(memoLoad('test:retry', loader)).resolves.toBe('ok');
    expect(attempts).toBe(2);
  });
});
