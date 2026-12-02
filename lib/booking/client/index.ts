/**
 * Public entry of the booking page's browser-side logic: pure rules plus the small I/O adapters the
 * `/book` flow calls (checkout requests, Wix cart operations). No React lives here; the React hooks
 * are in `components/booking/hooks`.
 */
export { formatBookingTemplate } from './booking-format';
export { buildSlotsApiUrl, type SlotsApiUrlInput } from './slots-api';
export {
  DEFAULT_PACKAGE_SLUG,
  PACKAGE_SLUG_ALIASES,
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
  type WixMissionSummaryRoute,
} from './wix-checkout-draft';
export { resolveCheckoutMode, type CheckoutMode, type CheckoutModeInputs } from './checkout-mode';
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
  type SlotsState,
} from './slot-selection';
export { resolveAddonToggle, type AddonToggleInputs, type AddonToggleResult } from './addon-selection';
export {
  STEP_ADDONS,
  STEP_DATE_SLOT,
  STEP_PILOT,
  normalizeStep,
  stepAfterSlot,
  stepBeforePilot,
  stepsFor,
  type BookingStepDescriptor,
  type BookingStepLabelKey,
} from './booking-steps';
export {
  buildLocalCheckoutBody,
  findBookingBlocker,
  type BookingBlocker,
  type BookingBlockerInputs,
  type LocalCheckoutInputs,
} from './checkout-request';
export { startLocalCheckout, type LocalCheckoutMessages } from './submit-local-checkout';
export {
  startWixSubscriptionCheckout,
  type WixSubscriptionBookingCopy,
  type WixSubscriptionCheckoutInput,
} from './submit-wix-subscription';
export {
  WixDraftPrepareError,
  applyCouponToDraft,
  applyGiftCardToDraft,
  getWixCheckoutUrl,
  prepareWixCheckoutDraft,
  recordNoteOnWixDraft,
  removeAppliedCodeFromDraft,
  type CouponApplication,
  type GiftCardApplication,
  type PrepareWixDraftInput,
} from './wix-checkout-cart';
export {
  birthdayDateBounds,
  birthdayStatusKind,
  evaluateBirthdayField,
  resolveBirthdayDiscountBaseIls,
  resolveBirthdayPathMode,
  type BirthdayFieldErrorKey,
  type BirthdayFieldInputs,
  type BirthdayFieldState,
  type BirthdayPathMode,
  type BirthdayStatusKind,
} from './birthday-field';
export {
  requestWixBirthdayPricingClaim,
  wixBirthdayClaimRequestBody,
  WixBirthdayClaimContactError,
  type WixBirthdayClaimPilot,
  type WixBirthdayClaimRequestInput,
} from './wix-birthday-claim';
export {
  buildCheckoutExtraPayload,
  buildConsentPayload,
  firstMissingConsent,
  type ConsentChoices,
  type ConsentField,
  type ConsentPayload,
} from './consent-state';
export { buildWixConsentNote, WIX_CART_NOTE_MAX_LENGTH, type WixConsentNoteInput } from './wix-consent-note';
export { CHECKOUT_EXTRAS_COPY, getCheckoutExtrasCopy, type CheckoutExtrasCopy } from './extras-copy';
export { UPGRADE_PROMO_COPY, getUpgradePromoCopy, type UpgradePromoCopy } from './upgrade-promo-copy';
