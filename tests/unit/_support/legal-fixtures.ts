import RULES_CORE_AR from '@/lib/legal/content/rules-core.ar.json';
import RULES_CORE_DE from '@/lib/legal/content/rules-core.de.json';
import RULES_CORE_EN from '@/lib/legal/content/rules-core.en.json';
import RULES_CORE_ES from '@/lib/legal/content/rules-core.es.json';
import RULES_CORE_FR from '@/lib/legal/content/rules-core.fr.json';
import RULES_CORE_HE from '@/lib/legal/content/rules-core.he.json';
import RULES_CORE_RU from '@/lib/legal/content/rules-core.ru.json';
import RULES_EXTRA_AR from '@/lib/legal/content/rules-extra.ar';
import RULES_EXTRA_DE from '@/lib/legal/content/rules-extra.de';
import RULES_EXTRA_EN from '@/lib/legal/content/rules-extra.en';
import RULES_EXTRA_ES from '@/lib/legal/content/rules-extra.es';
import RULES_EXTRA_FR from '@/lib/legal/content/rules-extra.fr';
import RULES_EXTRA_HE from '@/lib/legal/content/rules-extra.he';
import RULES_EXTRA_RU from '@/lib/legal/content/rules-extra.ru';
import PRIVACY_AR from '@/lib/legal/content/privacy.ar';
import PRIVACY_DE from '@/lib/legal/content/privacy.de';
import PRIVACY_EN from '@/lib/legal/content/privacy.en';
import PRIVACY_ES from '@/lib/legal/content/privacy.es';
import PRIVACY_FR from '@/lib/legal/content/privacy.fr';
import PRIVACY_HE from '@/lib/legal/content/privacy.he';
import PRIVACY_RU from '@/lib/legal/content/privacy.ru';
import type { LegalBody, LegalClause, LegalLanguage, PrivacyBody } from '@/lib/legal/types';

export const RULES_CORE: Record<LegalLanguage, LegalBody> = {
  he: RULES_CORE_HE as LegalBody,
  en: RULES_CORE_EN as LegalBody,
  ru: RULES_CORE_RU as LegalBody,
  fr: RULES_CORE_FR as LegalBody,
  ar: RULES_CORE_AR as LegalBody,
  es: RULES_CORE_ES as LegalBody,
  de: RULES_CORE_DE as LegalBody,
};

export const RULES_EXTRA: Record<LegalLanguage, LegalBody> = {
  he: RULES_EXTRA_HE,
  en: RULES_EXTRA_EN,
  ru: RULES_EXTRA_RU,
  fr: RULES_EXTRA_FR,
  ar: RULES_EXTRA_AR,
  es: RULES_EXTRA_ES,
  de: RULES_EXTRA_DE,
};

export const PRIVACY: Record<LegalLanguage, PrivacyBody> = {
  he: PRIVACY_HE,
  en: PRIVACY_EN,
  ru: PRIVACY_RU,
  fr: PRIVACY_FR,
  ar: PRIVACY_AR,
  es: PRIVACY_ES,
  de: PRIVACY_DE,
};

export function allClauses(body: LegalBody | PrivacyBody): LegalClause[] {
  return body.sections.flatMap((section) => [...section.clauses]);
}
