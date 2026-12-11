/**
 * Public entry of the booking page's browser-side logic: pure rules plus the small I/O adapters the
 * `/book` flow calls (checkout requests, Wix cart operations). No React lives here; the React hooks
 * are in `components/booking/hooks`.
 */
export { formatBookingTemplate } from './booking-format';
export { buildSlotsApiUrl } from './slots-api';
export {
  DEFAULT_PACKAGE_SLUG,
  isWixSubscriptionRequested,
  mergeRequestedAddonIds,
  parseRequestedAddonIds,
  requestedPackageSlug,
  resolvePackageSlug,
  type SearchParamsReader,
} from './url-intent';
export {
  appendWixMissionSummaryToNote,
  buildWixCheckoutDraftKey,
  buildWixMissionNotes,
  pickActiveWixCheckoutDraft,
  presentManifestWithDraft,
  resolveWixBookingTarget,
  type WixCheckoutCodeKind,
  type WixCheckoutDraftInputs,
  type WixCheckoutDraftState,
} from './wix-checkout-draft';
export { resolveCheckoutMode } from './checkout-mode';
export {
  computeRequiredMissionMinutes,
  extractSlotList,
  filterMissionCompatibleSlots,
  findNearestCompatibleSlot,
  resolveScheduleDurationMinutes,
  resolveSlotsState,
  selectDepartureAfterLoad,
  type SlotAdjustment,
  type SlotsApiPayload,
} from './slot-selection';
export { resolveAddonToggle } from './addon-selection';
export {
  STEP_ADDONS,
  STEP_DATE_SLOT,
  STEP_PILOT,
  normalizeStep,
  stepAfterSlot,
  stepBeforePilot,
  stepsFor,
} from './booking-steps';
export { findBookingBlocker } from './checkout-request';
export { startWixSubscriptionCheckout, type WixSubscriptionBookingCopy } from './submit-wix-subscription';
export {
  WixDraftPrepareError,
  applyCouponToDraft,
  applyGiftCardToDraft,
  getWixCheckoutUrl,
  prepareWixCheckoutDraft,
  recordNoteOnWixDraft,
  removeAppliedCodeFromDraft,
} from './wix-checkout-cart';
export {
  birthdayDateBounds,
  birthdayStatusKind,
  evaluateBirthdayField,
  resolveBirthdayDiscountBaseIls,
  resolveBirthdayPathMode,
  type BirthdayFieldInputs,
  type BirthdayStatusKind,
} from './birthday-field';
export {
  requestWixBirthdayPricingClaim,
  wixBirthdayClaimRequestBody,
  WixBirthdayClaimContactError,
  type WixBirthdayClaimPilot,
} from './wix-birthday-claim';
export {
  clearWixLoyaltyClaimCache,
  LOYALTY_CLAIM_REUSE_MS,
  requestWixLoyaltyPricingClaim,
  type WixLoyaltyPricingClaimResult,
} from './wix-loyalty-claim';
export { firstMissingConsent, type ConsentField } from './consent-state';
export { buildWixConsentNote, WIX_CART_NOTE_MAX_LENGTH } from './wix-consent-note';
export { CHECKOUT_EXTRAS_COPY, getCheckoutExtrasCopy } from './extras-copy';
export { getUpgradePromoCopy, type UpgradePromoCopy } from './upgrade-promo-copy';
