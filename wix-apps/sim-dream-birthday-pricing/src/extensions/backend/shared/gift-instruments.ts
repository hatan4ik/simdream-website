/**
 * Gift Card and Flight Gift Certificate catalog identifiers shared with SimDream's
 * Wix eCommerce Validations SPI (`coupon-validation.ts`). Kept in 1:1 parity with
 * `lib/wix/catalog.ts` (`tests/unit/wix-cli-app-parity.test.ts`).
 */
export const WIX_GIFT_CARDS_APP_ID = 'd80111c5-a0f4-47a8-b63a-65b54d774a27';
export const WIX_GIFT_CARD_PRODUCT_ID = '07209324-1536-4ca3-aad2-d8782d04398a';

export const WIX_GIFT_CERTIFICATE_PRODUCT_IDS: Readonly<Record<string, string>> = {
  'pkg-discovery-30': '5cca9ecb-4633-4d34-bea0-3a5f90881f02', // gitleaks:allow public Wix Stores product UUID
  'pkg-captain-60': '435c6bf6-5812-48a1-abed-29ae63e5b1a8', // gitleaks:allow public Wix Stores product UUID
  'pkg-ultimate-90': '479401f5-6d44-4a5d-9923-7a5862aebd55', // gitleaks:allow public Wix Stores product UUID
  'pkg-grand-120': '42f462fc-6fbd-48f9-a656-10e44e101d10', // gitleaks:allow public Wix Stores product UUID
};

export const GIFT_INSTRUMENT_PRODUCT_IDS: ReadonlySet<string> = new Set([
  WIX_GIFT_CARD_PRODUCT_ID,
  ...Object.values(WIX_GIFT_CERTIFICATE_PRODUCT_IDS),
]);
