/**
 * Public API of the legal module (rules, privacy policy, checkout consent).
 *
 * - Versions: `LEGAL_DOCUMENT_VERSION`, `CONSENT_VERSION`
 * - Checkout consent copy (seven languages) and link helpers
 * - Anchors and paths of the legal pages, and the refund terms as numbers
 * - Dynamic loaders for the long Hebrew clause text (one module per document)
 *
 * UI lives in `components/legal/`. Never import `./content/*` directly: use the loaders, so the
 * client bundle only carries the language it displays. The text in the other five languages is
 * client-only (`./loaders-intl`, reached through `next/dynamic` with `ssr: false`, never from this
 * index) so it stays out of the Wix worker: docs/modules/wix-bundle-diet.md. The page-only copy (`./page-copy`,
 * `./rules-headings`) is deliberately not exported here: it belongs to the `/rules` and
 * `/privacy-policy` pages and would only add weight to the checkout bundle.
 */
export { CONSENT_VERSION, LEGAL_DOCUMENT_VERSION } from './versions';
export {
  CONSENT_COPY,
  CONSENT_LINKS,
  getConsentCopy,
  splitConsentLabel,
} from './consent-copy';
export type { ConsentCopy } from './consent-copy';
export { LEGAL_PATHS, RULES_EXTRA_SECTION_IDS, RULES_SECTIONS } from './anchors';
export type { RulesSectionId } from './anchors';
export {
  CANCELLATION_FEE_CAP_ILS,
  CANCELLATION_FEE_PERCENT,
  EXTENDED_REFUND_WINDOW_MONTHS,
  FREE_RESCHEDULE_NOTICE_HOURS,
  MONETARY_GIFT_CARD_MIN_VALIDITY_YEARS,
  REFUND_LEISURE_MIN_NON_REST_DAYS,
  REFUND_MIN_BUSINESS_DAYS_BEFORE_SESSION,
  REFUND_WINDOW_DAYS,
  RESCHEDULE_FEE_ILS,
  SPECIFIC_VOUCHER_MIN_VALIDITY_YEARS,
  SUBSCRIPTION_REFUND_USED_SESSION_RATE_ILS,
} from './policy-constants';
export {
  loadPrivacyHe,
  loadRulesCoreHe,
  loadRulesExtraHe,
} from './loaders';
export type {
  LegalBody,
  LegalClause,
  LegalIntlLanguage,
  LegalLanguage,
  LegalSectionBody,
  PrivacyBody,
} from './types';
