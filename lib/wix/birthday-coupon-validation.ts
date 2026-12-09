import type { WixBirthdayPricingProviderConfig } from './birthday-pricing-config';

/**
 * Server-side Wix eCommerce Validations Service Plugin (`getValidationViolations`)
 * rule preventing a birthday-discounted booking from stacking with a Wix promo coupon
 * on Wix Hosted Checkout. Native Wix Gift Cards remain allowed as payment tender.
 */
export const BIRTHDAY_COUPON_STACKING_VIOLATION_DESCRIPTION =
  'Birthday discounts cannot be combined with promo coupons. Remove the coupon code or proceed without the birthday discount.';

export interface WixEcomValidationRequest {
  validationInfo?: Record<string, unknown>;
  sourceInfo?: Record<string, unknown>;
  [key: string]: unknown;
}

export interface WixEcomValidationViolation {
  severity: 'ERROR';
  target: { other: { name: 'OTHER_DEFAULT' } };
  description: string;
}

export interface WixEcomValidationResponse {
  violations: WixEcomValidationViolation[];
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isNonEmptyString(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0;
}

function hasCouponObject(value: unknown): boolean {
  if (isNonEmptyString(value)) return true;
  if (!isRecord(value)) return false;
  return (
    isNonEmptyString(value.code) ||
    isNonEmptyString(value.id) ||
    isNonEmptyString(value._id) ||
    isNonEmptyString(value.name)
  );
}

function containerHasCoupon(container: Record<string, unknown>): boolean {
  if (Array.isArray(container.appliedDiscounts)) {
    for (const discount of container.appliedDiscounts) {
      if (!isRecord(discount)) continue;
      if (typeof discount.discountType === 'string' && discount.discountType.toUpperCase() === 'COUPON') {
        return true;
      }
      if (hasCouponObject(discount.coupon)) return true;
    }
  }
  if (hasCouponObject(container.coupon)) return true;
  if (Array.isArray(container.coupons) && container.coupons.some(hasCouponObject)) return true;
  return false;
}

function nonEmptyString(value: unknown): string | undefined {
  return typeof value === 'string' && value.trim().length > 0 ? value.trim() : undefined;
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

export function evaluateBirthdayCouponViolations(
  request: WixEcomValidationRequest,
  config: Pick<WixBirthdayPricingProviderConfig, 'claimFieldId'>
): WixEcomValidationResponse {
  const containers = validationContainers(request);
  const couponApplied = containers.some(containerHasCoupon);
  if (!couponApplied) return { violations: [] };

  const hasBirthdayClaim = containers.some(
    (container) =>
      Array.isArray(container.lineItems) &&
      container.lineItems.some((item) => lineItemHasBirthdayClaim(item, config.claimFieldId))
  );
  if (!hasBirthdayClaim) return { violations: [] };

  return {
    violations: [
      {
        severity: 'ERROR',
        target: { other: { name: 'OTHER_DEFAULT' } },
        description: BIRTHDAY_COUPON_STACKING_VIOLATION_DESCRIPTION,
      },
    ],
  };
}
