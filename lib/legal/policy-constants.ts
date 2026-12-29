/**
 * Statutory cancellation, rescheduling, voucher validity, and subscription refund constants
 * aligned with the 2026.12 Terms (Chapters 4, 6 and 7) and Israeli Consumer Protection Law.
 *
 * Pinned in `tests/unit/legal.test.ts`; the refund request form, checkout consent summary, and
 * `lib/seo/llms-txt.ts` read from here so every surface quotes identical terms.
 */

/** Clause 4.2–4.5: distance-selling statutory cancellation window (days from order or disclosure). */
export const REFUND_WINDOW_DAYS = 14;

/** Clause 4.3 (§14C(d)(2)): leisure distance bookings require notice more than 7 non-rest days before the session. */
export const REFUND_LEISURE_MIN_NON_REST_DAYS = 7;

/** Clause 4.6 (Reg. 2(3)): on-premises leisure purchases require notice at least 14 non-rest days before the session. */
export const REFUND_IN_PERSON_LEISURE_MIN_NON_REST_DAYS = 14;

/** Reg. 2(3) (2010 Regulations): on-premises courses/classes require notice at least 14 non-rest days before course start. */
export const REFUND_COURSE_IN_PERSON_MIN_NON_REST_DAYS = 14;

/** Reg. 2 (2010 Regulations): on-premises statutory cancellation applies only to transactions exceeding ₪50. */
export const REFUND_IN_PERSON_MIN_AMOUNT_ILS = 50;

/** Clause 4.5 (§14C(c)(2)): non-leisure / PRO one-off services require at least 2 non-rest days notice. */
export const REFUND_MIN_BUSINESS_DAYS_BEFORE_SESSION = 2;

/** Clause 4.10 (§14E(b)): statutory change-of-mind cancellation fee percentage (lower of 5% or ₪100). */
export const CANCELLATION_FEE_PERCENT = 5;

/** Clause 4.10 (§14E(b)): statutory change-of-mind cancellation fee cap in NIS. */
export const CANCELLATION_FEE_CAP_ILS = 100;

/** Clause 4.20 (§14C1): extended statutory cancellation window (months) for protected consumer groups. */
export const EXTENDED_REFUND_WINDOW_MONTHS = 4;

/** Clause 4.12: free rescheduling requires a request at least 24 hours before the session. */
export const FREE_RESCHEDULE_NOTICE_HOURS = 24;

/** Clause 4.13: rescheduling with less than 24 hours notice costs ₪150, subject to availability. */
export const RESCHEDULE_FEE_ILS = 150;

/** Clause 6.3(a): statutory minimum validity (years) for specific-service flight gift certificates (> ₪50). */
export const SPECIFIC_VOUCHER_MIN_VALIDITY_YEARS = 2;

/** Clause 6.3(b): statutory minimum validity (years) for monetary-value digital gift cards. */
export const MONETARY_GIFT_CARD_MIN_VALIDITY_YEARS = 5;

/**
 * Clause 7.4: reference single-session rates (minutes to shekels) used to estimate pro-rata
 * subscription refunds for already-delivered sessions alongside live catalog prices.
 */
export const SUBSCRIPTION_REFUND_USED_SESSION_RATE_ILS = {
  30: 450,
  60: 690,
  90: 890,
} as const;
