import { z } from 'zod';
import { GIFT_CARD_DESIGNS, MIN_GIFT_VOUCHER_AMOUNT_ILS, type GiftCardDesignId } from '@/lib/catalog/gift-card-designs';
import type { SupportedLanguage } from '@/lib/i18n/translations';
import { CONSENT_VERSION, LEGAL_DOCUMENT_VERSION } from '@/lib/legal/versions';
import { isCalendarDate } from '@/lib/utils';

export { isCalendarDate };

/** Converts blank strings (`""` / whitespace-only) to `undefined` for Zod `z.preprocess`; leaves other values intact. */
export const blankToUndefined = (value: unknown): unknown =>
  typeof value === 'string' && value.trim() === '' ? undefined : value;

/** The only balances a flexible Gift Card is sold at: one per card design. There is no custom amount. */
const GIFT_CARD_AMOUNTS_ILS = new Set<number>(GIFT_CARD_DESIGNS.map((design) => design.amountIls));

export const isoDate = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Use YYYY-MM-DD.')
  .refine(isCalendarDate, 'Use a real calendar date (YYYY-MM-DD).');
// Shekel amounts with agora (0.01) precision; finer amounts would leave unspendable dust.
const money = z.number().finite().nonnegative().max(100_000).multipleOf(0.01, 'Use at most two decimal places.');
const safeText = (max: number) => z.string().trim().min(1).max(max);
const phone = z.string().trim().min(6).max(32);
const giftCardDesignIds = GIFT_CARD_DESIGNS.map((design) => design.id) as unknown as [
  GiftCardDesignId,
  ...GiftCardDesignId[],
];

/** The seven page languages a consent can be given in (`tests/unit/validation.test.ts` pins this to `LANGUAGES`). */
export const CHECKOUT_CONSENT_LANGUAGES = ['he', 'en', 'ru', 'fr', 'ar', 'es', 'de'] as const satisfies readonly SupportedLanguage[];

/**
 * The single mandatory checkout confirmation (Terms of Service `/rules`, Cancellation & Refund
 * Policy `/rules#changes`, and Privacy Policy `/privacy-policy` under Chapter 21; filming/media
 * consent is separate and optional under Chapter 15, Clauses 15.3–15.6).
 */
export const voucherConsentSchema = z.object({
  rulesAccepted: z.literal(
    true,
    'Accept the Terms of Service, Cancellation & Refund Policy, and Privacy Policy to continue.'
  ),
  mediaReleaseAccepted: z.boolean().optional(),
  legalVersion: z.literal(LEGAL_DOCUMENT_VERSION),
  consentVersion: z.literal(CONSENT_VERSION),
  language: z.enum(CHECKOUT_CONSENT_LANGUAGES),
  acceptedAt: z.iso.datetime({ offset: true }),
});

export type VoucherCheckoutConsent = z.infer<typeof voucherConsentSchema>;

export const voucherCheckoutSchema = z.object({
  kind: z.literal('voucher'),
  deliveryMethod: z.enum(['direct', 'print']).optional(),
  amountIls: money.min(MIN_GIFT_VOUCHER_AMOUNT_ILS),
  recipientName: safeText(120),
  // Required when deliveryMethod is 'direct'; blank in sender-only ('print') mode.
  recipientEmail: z.preprocess(
    (value) => (typeof value === 'string' ? value.trim() : value),
    z.union([z.literal(''), z.email().max(254)]).optional()
  ),
  senderName: safeText(120),
  senderEmail: z.string().trim().email().max(254),
  senderPhone: phone,
  senderBirthDate: isoDate.optional(),
  personalMessage: z.string().trim().max(1_500).default(''),
  packageId: z.string().trim().max(80).optional(),
  // A card design is a closed registry value, never customer-controlled markup or a media URL.
  giftCardDesignId: z.enum(giftCardDesignIds).optional(),
  // Optional flight-certificate boarding pass theme and surprise hide-price preference.
  certificateDesignId: z.enum(giftCardDesignIds).optional(),
  hidePrice: z.boolean().optional(),
  consent: voucherConsentSchema,
}).refine((command) => Boolean(command.packageId) || GIFT_CARD_AMOUNTS_ILS.has(command.amountIls), {
  // A named certificate takes its price from the catalogue; a Gift Card must be one of the preset balances.
  path: ['amountIls'],
  message: 'Choose one of the Gift Card balances.',
}).refine(
  (command) => command.deliveryMethod !== 'direct' || Boolean(command.recipientEmail?.trim()),
  {
    path: ['recipientEmail'],
    message: 'Enter a valid recipient email for direct delivery.',
  }
);

export const workshopInquirySchema = z.object({
  companyName: safeText(160),
  contactName: safeText(120),
  email: z.string().trim().email().max(254),
  phone: z.string().trim().min(6).max(32),
  teamSize: z.number().int().min(1).max(500),
  targetDate: isoDate.optional(),
  primaryGoal: z.enum(['leadership', 'team_communication', 'high_stress_decision_making', 'vip_incentive']),
  message: z.string().trim().max(2_000).optional(),
});

/** Public Dispatch inquiry. Keep this independent from B2B workshop lead fields. */
export const contactInquirySchema = z.object({
  name: safeText(120),
  email: z.string().trim().email().max(254),
  phone: z.string().trim().max(32).optional().default(''),
  subject: safeText(160),
  message: safeText(2_000),
});

/** Public course-detail request. This intentionally has no price, payment or cohort-capacity field. */
export const groundSchoolInquirySchema = z.object({
  courseId: z.enum(['ppl', 'ifr', 'cpl', 'ppl-oral']).default('ppl'),
  fullName: safeText(120),
  email: z.string().trim().email().max(254),
  phone: z.string().trim().min(6).max(32),
  pathway: z.enum(['faa', 'easa', 'exploring']),
  modality: z.enum(['online', 'in_person', 'hybrid']),
  focusTopics: z.string().trim().max(2_000).optional(),
  consent: z.literal(true),
});

/** Ground School registration & tuition checkout request (authoritative ILS price lives in Wix Stores). */
export const groundSchoolCheckoutSchema = z.object({
  courseId: z.enum(['ppl', 'ifr', 'cpl', 'ppl-oral']).default('ppl'),
  fullName: safeText(120),
  email: z.string().trim().email().max(254),
  phone: phone,
  birthDate: isoDate.optional(),
  pathway: z.enum(['faa', 'easa', 'exploring']),
  modality: z.enum(['online', 'in_person', 'hybrid']),
  consent: voucherConsentSchema,
});

export type GroundSchoolCheckoutCommand = z.infer<typeof groundSchoolCheckoutSchema>;

export function validationError(error: z.ZodError): { error: string; fields: Record<string, string> } {
  const fields: Record<string, string> = {};
  for (const issue of error.issues) {
    const path = issue.path.join('.') || 'request';
    fields[path] = issue.message;
  }
  return { error: 'Invalid request.', fields };
}
