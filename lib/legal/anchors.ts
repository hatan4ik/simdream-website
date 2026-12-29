/**
 * Stable anchors of the legal pages. Other modules (checkout consent, the refund form, the footer)
 * link here instead of retyping paths, and `tests/unit/legal.test.ts` checks that every
 * anchor names a section that really renders.
 */

/** DOM ids of the 24 rules chapters (2026.12 Terms + Chapter 24 SimDream Crew Club), in page order. */
export const RULES_SECTIONS = [
  { id: 'definitions', number: '1' },
  { id: 'principles', number: '2' },
  { id: 'booking', number: '3' },
  { id: 'changes', number: '4' },
  { id: 'refunds', number: '5' },
  { id: 'vouchers', number: '6' },
  { id: 'subscriptions', number: '7' },
  { id: 'pro-services', number: '8' },
  { id: 'fear-of-flying', number: '9' },
  { id: 'corporate', number: '10' },
  { id: 'safety', number: '11' },
  { id: 'medical', number: '12' },
  { id: 'liability', number: '13' },
  { id: 'intellectual-property', number: '14' },
  { id: 'media-release', number: '15' },
  { id: 'promotions', number: '16' },
  { id: 'website', number: '17' },
  { id: 'privacy-appendix', number: '18' },
  { id: 'accessibility', number: '19' },
  { id: 'force-majeure', number: '20' },
  { id: 'consent', number: '21' },
  { id: 'disputes', number: '22' },
  { id: 'amendments', number: '23' },
  { id: 'loyalty', number: '24' },
] as const;

export type RulesSectionId = (typeof RULES_SECTIONS)[number]['id'];

/** Chapters 1 to 23 come from the 2026.12 Terms JSON; Chapter 24 (Crew Club) from the per-language extras. */
export const RULES_EXTRA_SECTION_IDS = ['loyalty'] as const;

export const LEGAL_PATHS = {
  rules: '/rules',
  refunds: '/rules#changes',
  vouchers: '/rules#vouchers',
  mediaRelease: '/rules#media-release',
  intellectualProperty: '/rules#intellectual-property',
  consent: '/rules#consent',
  loyalty: '/rules#loyalty',
  privacyPolicy: '/privacy-policy',
  /** Dedicated online cancellation link (§14ט(ב)(4)): surfaced in Footer & Chapter 4, kept noindex/nofollow. */
  refundForm: '/refund',
} as const;
