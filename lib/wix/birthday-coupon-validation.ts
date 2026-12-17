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
  'Birthday discounts cannot be combined with promo coupons. Remove the coupon code or proceed without the birthday discount.';
const GIFT_COUPON_STACKING_VIOLATION_DESCRIPTION =
  'Promo coupons cannot be applied to Gift Cards or Flight Gift Certificates. Remove the coupon code to continue.';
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

function hasCouponObject(value: unknown): boolean {
  if (nonEmptyString(value)) return true;
  if (!isRecord(value)) return false;
  return Boolean(
    nonEmptyString(value.code) ||
      nonEmptyString(value.id) ||
      nonEmptyString(value._id) ||
      nonEmptyString(value.name)
  );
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

function lineItemHasBirthdayClaim(item: unknown, claimFieldId: string): boolean {
  return Boolean(extractLineItemClaimToken(item, claimFieldId));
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

function blockingViolationResponse(
  description = BIRTHDAY_COUPON_STACKING_VIOLATION_DESCRIPTION
): WixEcomValidationResponse {
  return {
    violations: [
      {
        severity: 'ERROR',
        target: { other: { name: 'OTHER_DEFAULT' } },
        description,
      },
    ],
  };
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

  const hasGiftInstrument = containers.some(
    (container) => Array.isArray(container.lineItems) && container.lineItems.some(lineItemIsGiftInstrument)
  );
  if (hasGiftInstrument) {
    return blockingViolationResponse(GIFT_COUPON_STACKING_VIOLATION_DESCRIPTION);
  }

  const hasBirthdayClaim = containers.some(
    (container) =>
      Array.isArray(container.lineItems) &&
      container.lineItems.some((item) => lineItemHasBirthdayClaim(item, config.claimFieldId))
  );
  if (!hasBirthdayClaim) return { violations: [] };

  return blockingViolationResponse();
}

function extractBookingsLineItemIds(request: WixEcomValidationRequest): string[] {
  const ids = new Set<string>();
  for (const container of validationContainers(request)) {
    if (!Array.isArray(container.lineItems)) continue;
    for (const item of container.lineItems) {
      if (!isRecord(item) || !isRecord(item.catalogReference)) continue;
      if (nonEmptyString(item.catalogReference.appId) !== WIX_BOOKINGS_APP_ID) continue;
      const catalogItemId = nonEmptyString(item.catalogReference.catalogItemId);
      if (catalogItemId) ids.add(catalogItemId);
    }
  }
  return [...ids];
}

/**
 * Evaluates coupon-stacking violations first synchronously from line items, then falls back to
 * batch-querying Wix Bookings Reader V2 for booking-level `additionalFields` claims when a coupon
 * is applied and Wix eCom omits booking options on `validationInfo.lineItems`. Fails closed on lookup errors.
 */
export async function evaluateBirthdayCouponViolationsWithBookings(
  request: WixEcomValidationRequest,
  config: Pick<WixBirthdayPricingProviderConfig, 'claimFieldId'> &
    Partial<Pick<WixBirthdayPricingProviderConfig, 'claimSecret'>>
): Promise<WixEcomValidationResponse> {
  const syncResult = evaluateBirthdayCouponViolations(request, config);
  if (syncResult.violations.length > 0 || !hasAppliedCoupon(request)) return syncResult;

  const bookingIds = extractBookingsLineItemIds(request);
  if (bookingIds.length === 0) return { violations: [] };
  if (!hasWixBookingsReaderCredentials()) {
    console.warn('[wix:ecom-validations] Bookings Reader credentials missing; failing closed.');
    return blockingViolationResponse();
  }

  try {
    const foundBookingIds = new Set<string>();
    const promo45ServiceId = wixServiceIdFor('pkg-promo-45');
    for (let i = 0; i < bookingIds.length; i += 100) {
      const { extendedBookings } = await queryWixExtendedBookings(
        { 'booking.id': { $in: bookingIds.slice(i, i + 100) } },
        100,
        1
      );
      for (const raw of extendedBookings) {
        if (!isRecord(raw) || !isRecord(raw.booking)) continue;
        const returnedId = nonEmptyString(raw.booking.id) ?? nonEmptyString(raw.booking._id);
        if (returnedId) foundBookingIds.add(returnedId);
        const slotServiceId =
          isRecord(raw.booking.bookedEntity) && isRecord(raw.booking.bookedEntity.slot)
            ? nonEmptyString(raw.booking.bookedEntity.slot.serviceId)
            : undefined;
        if (promo45ServiceId && slotServiceId === promo45ServiceId) {
          return blockingViolationResponse();
        }
        const token = findClaimFieldValue(raw.booking.additionalFields, config.claimFieldId);
        if (!token) continue;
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
    if (bookingIds.some((id) => !foundBookingIds.has(id))) {
      console.warn('[wix:ecom-validations] Booking claim lookup omitted requested booking ID(s).');
      return blockingViolationResponse();
    }
  } catch (error) {
    console.warn('[wix:ecom-validations] Booking claim lookup failed:', error instanceof Error ? error.name : 'unknown');
    return blockingViolationResponse();
  }
  return { violations: [] };
}
