import type { WixBirthdayPricingProviderConfig } from './birthday-pricing-config';
import { verifyPromotionClaimForSettlement } from './birthday-pricing-claim';
import { hasWixBookingsReaderCredentials, queryWixExtendedBookings } from './bookings-reader';
import { WIX_BOOKINGS_APP_ID } from './cart-v2-shared';
import {
  WIX_GIFT_CARD_PRODUCT_ID,
  WIX_GIFT_CARDS_APP_ID,
  WIX_GIFT_CERTIFICATE_PRODUCT_IDS,
  wixServiceIdFor,
} from './catalog';
import { emptyToUndefined as nonEmptyString, isRecord } from './schemas';

/**
 * Server-side Wix eCommerce Validations Service Plugin (`getValidationViolations`)
 * rule preventing a birthday-discounted booking from stacking with a Wix promo coupon
 * on Wix Hosted Checkout, and blocking promo coupons on Gift Cards / Flight Gift Certificates.
 * Native Wix Gift Cards remain allowed as payment tender.
 */
export const BIRTHDAY_COUPON_STACKING_VIOLATION_DESCRIPTION =
  'לא ניתן לשלב הטבת מועדון, מבצע יום או יום הולדת עם קוד קופון. יש להסיר את הקופון כדי להמשיך (ניתן לשלם בגיפט קארד). / Crew Club, Daytime Promo, and Birthday discounts cannot be combined with promo coupons. Remove the coupon code to continue (Gift Cards remain accepted).';
const GIFT_COUPON_STACKING_VIOLATION_DESCRIPTION =
  'לא ניתן להחיל קוד קופון על רכישת שובר טיסה או כרטיס מתנה. יש להסיר את הקופון כדי להמשיך. / Promo coupons cannot be applied to Gift Cards or Flight Gift Certificates. Remove the coupon code to continue.';
const DUPLICATE_LOYALTY_HOLD_VIOLATION_DESCRIPTION =
  'לא ניתן להשתמש באותו מימוש נקודות טיסה ליותר מהזמנה אחת בעגלה. יש להסיר את ההזמנה הכפולה או לבצע מימוש נפרד. / The same Flight Points redemption cannot be applied to multiple bookings in one cart. Remove the duplicate booking or create a separate redemption.';
const BRAVO15_SCOPE_VIOLATION_DESCRIPTION =
  'קוד BRAVO15 תקף אך ורק לחבילת אתגר הקברניטים (90 דקות). / Code BRAVO15 is valid exclusively for the 90-minute Captains’ Challenge package.';
const PRO_COUPON_VIOLATION_DESCRIPTION =
  'לא ניתן להחיל קוד קופון חווייתי על אימוני PRO או סדנאות חברה. / Recreational promo coupons cannot be applied to PRO pilot training or Corporate CRM sessions.';
const PRO_SERVICE_IDS: ReadonlySet<string> = new Set(
  (['pkg-pro-60', 'pkg-pro-90', 'pkg-assessment-prep-120'] as const)
    .map((id) => wixServiceIdFor(id))
    .filter((id): id is string => Boolean(id))
);
const CORPORATE_SERVICE_ID = wixServiceIdFor('pkg-corporate-crm');
const PRO_ALLOWED_COUPON_CODE_RE = /^(?:SDGC-|CREW-(?!PLAN-))/i;
const GIFT_INSTRUMENT_PRODUCT_IDS: ReadonlySet<string> = new Set([
  WIX_GIFT_CARD_PRODUCT_ID,
  ...Object.values(WIX_GIFT_CERTIFICATE_PRODUCT_IDS),
]);

export interface WixEcomValidationRequest {
  validationInfo?: Record<string, unknown>;
  sourceInfo?: Record<string, unknown>;
  [key: string]: unknown;
}

interface WixEcomValidationViolation {
  severity: 'ERROR';
  target: { other: { name: 'OTHER_DEFAULT' } };
  description: string;
}

interface WixEcomValidationResponse {
  violations: WixEcomValidationViolation[];
}

function collectCouponCodesFromDiscountArray(appliedDiscounts: unknown, out: Set<string>): void {
  if (!Array.isArray(appliedDiscounts)) return;
  for (const discount of appliedDiscounts) {
    if (!isRecord(discount)) continue;
    if (isRecord(discount.coupon)) {
      const code = nonEmptyString(discount.coupon.code);
      if (code) out.add(code.toUpperCase());
    }
  }
}

function extractAppliedCouponCodes(request: WixEcomValidationRequest): string[] {
  const codes = new Set<string>();
  for (const container of validationContainers(request)) {
    collectCouponCodesFromDiscountArray(container.appliedDiscounts, codes);
    if (isRecord(container.coupon)) {
      const code = nonEmptyString(container.coupon.code);
      if (code) codes.add(code.toUpperCase());
    } else if (typeof container.coupon === 'string' && container.coupon.trim()) {
      codes.add(container.coupon.trim().toUpperCase());
    }
    if (Array.isArray(container.coupons)) {
      for (const entry of container.coupons) {
        if (typeof entry === 'string' && entry.trim()) codes.add(entry.trim().toUpperCase());
        else if (isRecord(entry) && nonEmptyString(entry.code)) codes.add(nonEmptyString(entry.code)!.toUpperCase());
      }
    }
    if (Array.isArray(container.lineItems)) {
      for (const item of container.lineItems) {
        if (isRecord(item)) collectCouponCodesFromDiscountArray(item.appliedDiscounts, codes);
      }
    }
  }
  return [...codes];
}

function hasCouponObject(value: unknown): boolean {
  if (nonEmptyString(value)) return true;
  if (!isRecord(value)) return false;
  return Boolean(nonEmptyString(value.code) || nonEmptyString(value.id) || nonEmptyString(value._id) || nonEmptyString(value.name));
}

function hasOnlyLoyaltyDiscounts(request: WixEcomValidationRequest): boolean {
  let sawLoyalty = false;
  for (const container of validationContainers(request)) {
    if (hasCouponObject(container.coupon) || (Array.isArray(container.coupons) && container.coupons.some(hasCouponObject))) return false;
    const itemArrays = Array.isArray(container.lineItems) ? container.lineItems.map((i) => (isRecord(i) ? i.appliedDiscounts : null)) : [];
    for (const arr of [container.appliedDiscounts, ...itemArrays]) {
      if (!Array.isArray(arr)) continue;
      for (const discount of arr) {
        if (!isRecord(discount)) continue;
        const dtype = typeof discount.discountType === 'string' ? discount.discountType.toUpperCase() : '';
        if (dtype === 'LOYALTY' || isRecord(discount.loyalty)) sawLoyalty = true;
        else if (dtype === 'COUPON' || hasCouponObject(discount.coupon)) return false;
      }
    }
  }
  return sawLoyalty;
}

function appliedDiscountsHasCoupon(appliedDiscounts: unknown): boolean {
  if (!Array.isArray(appliedDiscounts)) return false;
  for (const discount of appliedDiscounts) {
    if (!isRecord(discount)) continue;
    const dtype = typeof discount.discountType === 'string' ? discount.discountType.toUpperCase() : '';
    if (dtype === 'COUPON' || dtype === 'LOYALTY') return true;
    if (hasCouponObject(discount.coupon)) return true;
    if (isRecord(discount.loyalty)) return true;
  }
  return false;
}

function containerHasCoupon(container: Record<string, unknown>): boolean {
  if (appliedDiscountsHasCoupon(container.appliedDiscounts)) return true;
  if (hasCouponObject(container.coupon)) return true;
  if (Array.isArray(container.coupons) && container.coupons.some(hasCouponObject)) return true;
  if (Array.isArray(container.lineItems)) {
    for (const item of container.lineItems) {
      if (isRecord(item) && appliedDiscountsHasCoupon(item.appliedDiscounts)) return true;
    }
  }
  return false;
}

/** Extracts a non-empty custom/additional field token by field ID from an array or keyed map. */
export function findClaimFieldValue(collection: unknown, fieldId: string): string | undefined {
  if (Array.isArray(collection)) {
    for (const entry of collection) {
      if (isRecord(entry) && (entry.id ?? entry._id ?? entry.fieldId ?? entry.key) === fieldId) {
        const value = nonEmptyString(entry.value);
        if (value) return value;
      }
    }
    return undefined;
  }
  if (!isRecord(collection)) return undefined;
  const direct = collection[fieldId];
  return nonEmptyString(direct) ?? (isRecord(direct) ? nonEmptyString(direct.value) : undefined);
}

/** Extracts a promotion claim token from any supported Wix Cart/Checkout/Order line-item field shape. */
export function extractLineItemClaimToken(item: unknown, claimFieldId: string | undefined): string | undefined {
  if (!claimFieldId || !isRecord(item)) return undefined;
  const top =
    findClaimFieldValue(item.additionalFields, claimFieldId) ??
    findClaimFieldValue(item.bookingAdditionalFields, claimFieldId) ??
    findClaimFieldValue(item.customFields, claimFieldId);
  if (top) return top;
  const opts = isRecord(item.catalogReference) && isRecord(item.catalogReference.options) ? item.catalogReference.options : null;
  if (!opts) return undefined;
  return (
    findClaimFieldValue(opts.customFields, claimFieldId) ??
    findClaimFieldValue(opts.additionalFields, claimFieldId) ??
    findClaimFieldValue(opts.bookingAdditionalFields, claimFieldId) ??
    findClaimFieldValue(opts, claimFieldId) ??
    (isRecord(opts.booking) ? findClaimFieldValue(opts.booking.additionalFields, claimFieldId) : undefined)
  );
}

function validationContainers(request: WixEcomValidationRequest): Record<string, unknown>[] {
  const containers: Record<string, unknown>[] = [];
  if (isRecord(request.validationInfo)) {
    containers.push(request.validationInfo);
    if (isRecord(request.validationInfo.cart)) containers.push(request.validationInfo.cart);
    if (isRecord(request.validationInfo.checkout)) containers.push(request.validationInfo.checkout);
  }
  containers.push(request);
  return containers;
}

function blockingViolationResponse(description = BIRTHDAY_COUPON_STACKING_VIOLATION_DESCRIPTION): WixEcomValidationResponse {
  return { violations: [{ severity: 'ERROR', target: { other: { name: 'OTHER_DEFAULT' } }, description }] };
}

function lineItemIsGiftInstrument(item: unknown): boolean {
  if (!isRecord(item) || !isRecord(item.catalogReference)) return false;
  const appId = nonEmptyString(item.catalogReference.appId);
  const catalogItemId = nonEmptyString(item.catalogReference.catalogItemId);
  return appId === WIX_GIFT_CARDS_APP_ID || Boolean(catalogItemId && GIFT_INSTRUMENT_PRODUCT_IDS.has(catalogItemId));
}

function hasAppliedCoupon(request: WixEcomValidationRequest): boolean {
  return validationContainers(request).some(containerHasCoupon);
}

export function evaluateBirthdayCouponViolations(
  request: WixEcomValidationRequest,
  config: Pick<WixBirthdayPricingProviderConfig, 'claimFieldId'>
): WixEcomValidationResponse {
  const containers = validationContainers(request);
  if (!containers.some(containerHasCoupon)) return { violations: [] };
  if (containers.some((c) => Array.isArray(c.lineItems) && c.lineItems.some(lineItemIsGiftInstrument))) {
    return blockingViolationResponse(GIFT_COUPON_STACKING_VIOLATION_DESCRIPTION);
  }
  const hasBirthdayClaim = containers.some(
    (c) => Array.isArray(c.lineItems) && c.lineItems.some((item) => Boolean(extractLineItemClaimToken(item, config.claimFieldId)))
  );
  return hasBirthdayClaim ? blockingViolationResponse() : { violations: [] };
}

function collectCartLineItems(request: WixEcomValidationRequest): unknown[] {
  const seen = new Set<unknown>();
  const items: unknown[] = [];
  for (const container of validationContainers(request)) {
    if (!Array.isArray(container.lineItems)) continue;
    for (const item of container.lineItems) {
      if (seen.has(item)) continue;
      seen.add(item);
      items.push(item);
    }
  }
  return items;
}

interface BookingLineItemEntry {
  bookingId: string;
  inlineToken?: string;
}

function extractBookingLineItemEntries(
  lineItems: readonly unknown[],
  claimFieldId: string | undefined
): BookingLineItemEntry[] {
  const entries: BookingLineItemEntry[] = [];
  for (const item of lineItems) {
    if (!isRecord(item) || !isRecord(item.catalogReference)) continue;
    if (nonEmptyString(item.catalogReference.appId) !== WIX_BOOKINGS_APP_ID) continue;
    const bookingId = nonEmptyString(item.catalogReference.catalogItemId);
    if (!bookingId) continue;
    entries.push({ bookingId, inlineToken: extractLineItemClaimToken(item, claimFieldId) });
  }
  return entries;
}

async function hasDuplicateLoyaltyHold(
  tokens: readonly string[],
  claimSecret: string | undefined
): Promise<boolean> {
  if (tokens.length <= 1) return false;
  const seenHoldIds = new Set<string>();
  for (const token of tokens) {
    if (!claimSecret) {
      console.warn('[wix:ecom-validations] Missing claim secret while verifying multi-booking claims; failing closed.');
      return true;
    }
    const verified = await verifyPromotionClaimForSettlement(token, claimSecret);
    if (!verified) {
      console.warn('[wix:ecom-validations] Non-empty booking claim failed verification during duplicate hold check; failing closed.');
      return true;
    }
    const holdId = verified.promoKind === 'loyalty' ? verified.holdId?.trim() : undefined;
    if (!holdId) continue;
    if (seenHoldIds.has(holdId)) return true;
    seenHoldIds.add(holdId);
  }
  return false;
}

/**
 * Evaluates coupon-stacking violations first synchronously from line items, checks for duplicate
 * loyalty `holdId` reuse across multi-booking carts (even with zero promo coupons applied), and
 * batch-queries Wix Bookings Reader V2 when booking-level `additionalFields` must be inspected.
 * Fails closed on lookup errors.
 */
export async function evaluateBirthdayCouponViolationsWithBookings(
  request: WixEcomValidationRequest,
  config: Pick<WixBirthdayPricingProviderConfig, 'claimFieldId'> &
    Partial<Pick<WixBirthdayPricingProviderConfig, 'claimSecret'>>
): Promise<WixEcomValidationResponse> {
  const syncResult = evaluateBirthdayCouponViolations(request, config);
  if (syncResult.violations.length > 0) return syncResult;

  const couponApplied = hasAppliedCoupon(request);
  const lineItems = collectCartLineItems(request);
  const inlineTokens = lineItems
    .map((item) => extractLineItemClaimToken(item, config.claimFieldId))
    .filter((token): token is string => Boolean(token));
  if (await hasDuplicateLoyaltyHold(inlineTokens, config.claimSecret)) {
    return blockingViolationResponse(DUPLICATE_LOYALTY_HOLD_VIOLATION_DESCRIPTION);
  }

  const bookingEntries = extractBookingLineItemEntries(lineItems, config.claimFieldId);
  const needsCouponBookingCheck = couponApplied && bookingEntries.length > 0;
  const needsDuplicateHoldCheck = bookingEntries.length > 1;
  if (!needsCouponBookingCheck && !needsDuplicateHoldCheck) return { violations: [] };

  const uniqueBookingIds = [...new Set(bookingEntries.map((entry) => entry.bookingId))];
  const fallbackDescription = needsCouponBookingCheck
    ? BIRTHDAY_COUPON_STACKING_VIOLATION_DESCRIPTION
    : DUPLICATE_LOYALTY_HOLD_VIOLATION_DESCRIPTION;
  if (!hasWixBookingsReaderCredentials()) {
    console.warn('[wix:ecom-validations] Bookings Reader credentials missing; failing closed.');
    return blockingViolationResponse(fallbackDescription);
  }

  try {
    const foundBookingIds = new Set<string>();
    const bookingTokenById = new Map<string, string>();
    const promo45ServiceId = wixServiceIdFor('pkg-promo-45');
    const ultimate90ServiceId = wixServiceIdFor('pkg-ultimate-90');
    const appliedCouponCodes = needsCouponBookingCheck ? extractAppliedCouponCodes(request) : [];
    const hasBravo15Coupon = appliedCouponCodes.includes('BRAVO15');
    const loyaltyOnlyDiscount = needsCouponBookingCheck && appliedCouponCodes.length === 0 && hasOnlyLoyaltyDiscounts(request);
    const blocksProCoupon =
      appliedCouponCodes.length > 0
        ? appliedCouponCodes.some((code) => !PRO_ALLOWED_COUPON_CODE_RE.test(code))
        : !loyaltyOnlyDiscount;
    const blocksCorporateCoupon =
      appliedCouponCodes.length === 0 || appliedCouponCodes.some((code) => !/^SDGC-/i.test(code));
    for (let i = 0; i < uniqueBookingIds.length; i += 100) {
      const { extendedBookings } = await queryWixExtendedBookings(
        { 'booking.id': { $in: uniqueBookingIds.slice(i, i + 100) } },
        100,
        1
      );
      for (const raw of extendedBookings) {
        if (!isRecord(raw) || !isRecord(raw.booking)) continue;
        const returnedId = nonEmptyString(raw.booking.id) ?? nonEmptyString(raw.booking._id);
        if (returnedId) foundBookingIds.add(returnedId);
        const token = findClaimFieldValue(raw.booking.additionalFields, config.claimFieldId);
        if (returnedId && token) bookingTokenById.set(returnedId, token);

        if (needsCouponBookingCheck) {
          const slotServiceId =
            isRecord(raw.booking.bookedEntity) && isRecord(raw.booking.bookedEntity.slot)
              ? nonEmptyString(raw.booking.bookedEntity.slot.serviceId)
              : undefined;
          if (promo45ServiceId && slotServiceId === promo45ServiceId) {
            return blockingViolationResponse();
          }
          if (hasBravo15Coupon && (!ultimate90ServiceId || !slotServiceId || slotServiceId !== ultimate90ServiceId)) {
            return blockingViolationResponse(BRAVO15_SCOPE_VIOLATION_DESCRIPTION);
          }
          if (
            slotServiceId &&
            ((PRO_SERVICE_IDS.has(slotServiceId) && blocksProCoupon) ||
              (CORPORATE_SERVICE_ID && slotServiceId === CORPORATE_SERVICE_ID && blocksCorporateCoupon))
          ) {
            return blockingViolationResponse(PRO_COUPON_VIOLATION_DESCRIPTION);
          }
          if (token) {
            if (config.claimSecret) {
              const verified = await verifyPromotionClaimForSettlement(token, config.claimSecret);
              if (verified) return blockingViolationResponse();
              console.warn(
                '[wix:ecom-validations] Non-empty booking claim field failed verification (secret rotated or invalid); failing closed.'
              );
              return blockingViolationResponse();
            }
            return blockingViolationResponse();
          }
        }
      }
    }
    if (uniqueBookingIds.some((id) => !foundBookingIds.has(id))) {
      console.warn('[wix:ecom-validations] Booking claim lookup omitted requested booking ID(s).');
      return blockingViolationResponse(fallbackDescription);
    }
    if (needsDuplicateHoldCheck) {
      const bookingTokens = bookingEntries
        .map((entry) => entry.inlineToken ?? bookingTokenById.get(entry.bookingId))
        .filter((token): token is string => Boolean(token));
      if (await hasDuplicateLoyaltyHold(bookingTokens, config.claimSecret)) {
        return blockingViolationResponse(DUPLICATE_LOYALTY_HOLD_VIOLATION_DESCRIPTION);
      }
    }
  } catch (error) {
    console.warn('[wix:ecom-validations] Booking claim lookup failed:', error instanceof Error ? error.name : 'unknown');
    return blockingViolationResponse(fallbackDescription);
  }
  return { violations: [] };
}
