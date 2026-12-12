/**
 * Shared Wix Data CMS collection and Contacts V4 extended-field schema definitions
 * for SimDream promo, voucher, Wingman referral, and Gift Card traceability.
 *
 * Intentionally omits `server-only` so both Next.js server modules (`lib/wix/*`)
 * and Node CLI scripts (`scripts/wix-provision.ts`, `scripts/wix-backend-blueprint.ts`)
 * import from a single source of truth.
 */

export const PROMO_LEDGER_COLLECTION_ID = 'PromoAndReferralLedger' as const;

export const PROMO_CONTACT_FIELD_NAMES = {
  referredBy: 'Referred By',
  wingmanCodeIssued: 'Wingman Code Issued',
  wingmanStatus: 'Wingman Status',
  lastPromoUsed: 'Last Promo / Voucher Used',
  lastGiftCardUsed: 'Last Gift Card Used',
} as const;

export const PROMO_CONTACT_EXTENDED_FIELD_NAME_LIST = [
  PROMO_CONTACT_FIELD_NAMES.referredBy,
  PROMO_CONTACT_FIELD_NAMES.wingmanCodeIssued,
  PROMO_CONTACT_FIELD_NAMES.wingmanStatus,
  PROMO_CONTACT_FIELD_NAMES.lastPromoUsed,
  PROMO_CONTACT_FIELD_NAMES.lastGiftCardUsed,
] as const;

export const PROMO_LEDGER_COLLECTION_PAYLOAD = {
  collection: {
    id: PROMO_LEDGER_COLLECTION_ID,
    displayName: 'Promo & Referral Ledger',
    displayField: 'code',
    permissions: { read: 'ADMIN', insert: 'ADMIN', update: 'ADMIN', remove: 'ADMIN' },
    fields: [
      { key: 'code', displayName: 'Code / Masked Gift Card', type: 'TEXT' },
      { key: 'instrumentKind', displayName: 'Instrument Kind', type: 'TEXT' },
      { key: 'status', displayName: 'Status', type: 'TEXT' },
      { key: 'customerContactId', displayName: 'Customer Contact ID', type: 'TEXT' },
      { key: 'customerEmail', displayName: 'Customer Email', type: 'TEXT' },
      { key: 'customerPhone', displayName: 'Customer Phone', type: 'TEXT' },
      { key: 'customerName', displayName: 'Customer Name', type: 'TEXT' },
      { key: 'referrerContactId', displayName: 'Referrer Contact ID', type: 'TEXT' },
      { key: 'referrerEmail', displayName: 'Referrer Email', type: 'TEXT' },
      { key: 'orderId', displayName: 'Wix Order ID', type: 'TEXT' },
      { key: 'orderNumber', displayName: 'Order Number', type: 'TEXT' },
      { key: 'bookingId', displayName: 'Booking ID', type: 'TEXT' },
      { key: 'giftCardCode', displayName: 'Gift Card (Masked)', type: 'TEXT' },
      { key: 'giftCardPaymentId', displayName: 'Gift Card Payment ID', type: 'TEXT' },
      { key: 'discountIls', displayName: 'Discount (ILS)', type: 'NUMBER' },
      { key: 'giftCardPaidIls', displayName: 'Gift Card Paid (ILS)', type: 'NUMBER' },
      { key: 'orderTotalIls', displayName: 'Order Total (ILS)', type: 'NUMBER' },
      { key: 'payoutGiftCardId', displayName: 'Referrer Payout Gift Card ID', type: 'TEXT' },
      { key: 'claimedAt', displayName: 'Claimed / Issued At', type: 'DATETIME' },
      { key: 'redeemedAt', displayName: 'Redeemed At', type: 'DATETIME' },
      { key: 'settledAt', displayName: 'Payout Settled At', type: 'DATETIME' },
      { key: 'reversedAt', displayName: 'Reversed At', type: 'DATETIME' },
      { key: 'notes', displayName: 'Audit Notes', type: 'TEXT' },
    ],
  },
} as const;
