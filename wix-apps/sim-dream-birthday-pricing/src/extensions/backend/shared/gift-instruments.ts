/**
 * Gift Card and Flight Gift Certificate catalog identifiers shared with SimDream's
 * Wix eCommerce Validations SPI (`coupon-validation.ts`). Kept in 1:1 parity with
 * `lib/wix/catalog.ts` (`tests/unit/wix-cli-app-parity.test.ts`).
 */
export const WIX_GIFT_CARDS_APP_ID = 'd80111c5-a0f4-47a8-b63a-65b54d774a27';
export const WIX_GIFT_CARD_PRODUCT_ID = '07209324-1536-4ca3-aad2-d8782d04398a';

export const WIX_GIFT_CERTIFICATE_PRODUCT_IDS: Readonly<Record<string, string>> = {
  'pkg-discovery-30': '43a9d7c7-3bf2-47bb-97d8-3ad543c54d4c', // gitleaks:allow public Wix Stores DIGITAL product UUID
  'pkg-captain-60': '2f9d8866-1a6a-4f61-874f-65213e72ffe6', // gitleaks:allow public Wix Stores DIGITAL product UUID
  'pkg-ultimate-90': '210f779f-08ad-4808-b5fe-49331cd73de1', // gitleaks:allow public Wix Stores DIGITAL product UUID
  'pkg-grand-120': '21924d56-c238-4dc7-adbb-ddf15cb467ac', // gitleaks:allow public Wix Stores DIGITAL product UUID
};

export const GIFT_INSTRUMENT_PRODUCT_IDS: ReadonlySet<string> = new Set([
  WIX_GIFT_CARD_PRODUCT_ID,
  ...Object.values(WIX_GIFT_CERTIFICATE_PRODUCT_IDS),
]);
