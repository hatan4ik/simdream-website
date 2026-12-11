import { extendedBookings } from '@wix/bookings';
import { validations } from '@wix/ecom/service-plugins';
import { auth } from '@wix/essentials';
import { WIX_BOOKINGS_APP_ID, verifyClaimToken } from '../../shared/birthday-claim.ts';

const STACKING_VIOLATION_DESCRIPTION =
  'Birthday and Crew Club discounts cannot be combined with promo coupons. Remove the coupon code to keep your discount, or pay with a Gift Card instead.';

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function nonEmptyString(value: unknown): string | undefined {
  return typeof value === 'string' && value.trim().length > 0 ? value.trim() : undefined;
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

/**
 * Only flags Wix promo COUPONS — never flags Pricing Plan / Subscription benefits,
 * automatic discounts, or Gift Card tender.
 */
function hasAppliedPromoCoupon(validationInfo: unknown): boolean {
  if (!isRecord(validationInfo)) return false;
  const appliedDiscounts = validationInfo.appliedDiscounts;
  if (Array.isArray(appliedDiscounts)) {
    for (const discount of appliedDiscounts) {
      if (!isRecord(discount)) continue;
      if (typeof discount.discountType === 'string' && discount.discountType.toUpperCase() === 'COUPON') {
        return true;
      }
      if (hasCouponObject(discount.coupon)) return true;
    }
  }
  return false;
}

function findFieldValue(collection: unknown, fieldId: string): string | undefined {
  if (Array.isArray(collection)) {
    for (const entry of collection) {
      if (isRecord(entry) && (entry._id ?? entry.id ?? entry.fieldId ?? entry.key) === fieldId) {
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

function extractInlineClaimToken(item: unknown, claimFieldId: string): string | undefined {
  if (!isRecord(item)) return undefined;
  const direct =
    findFieldValue(item.additionalFields, claimFieldId) ??
    findFieldValue(item.bookingAdditionalFields, claimFieldId) ??
    findFieldValue(item.customFields, claimFieldId);
  if (direct) return direct;
  const opts =
    isRecord(item.catalogReference) && isRecord(item.catalogReference.options)
      ? item.catalogReference.options
      : null;
  if (!opts) return undefined;
  return (
    findFieldValue(opts.customFields, claimFieldId) ??
    findFieldValue(opts.additionalFields, claimFieldId) ??
    findFieldValue(opts.bookingAdditionalFields, claimFieldId) ??
    findFieldValue(opts, claimFieldId)
  );
}

function blockingViolation() {
  return {
    violations: [
      {
        severity: validations.Severity.ERROR,
        target: { other: { name: validations.NameInOther.OTHER_DEFAULT } },
        description: STACKING_VIOLATION_DESCRIPTION,
      },
    ],
  };
}

validations.provideHandlers({
  getValidationViolations: async ({ request }) => {
    const validationInfo = request.validationInfo;
    // Fast-path: no promo coupon applied -> never block Pricing Plans, Gift Cards, or plain checkouts.
    if (!hasAppliedPromoCoupon(validationInfo)) {
      return { violations: [] };
    }

    const claimFieldId = process.env.WIX_BIRTHDAY_CLAIM_FIELD_ID?.trim();
    const claimSecret = process.env.WIX_BIRTHDAY_CLAIM_SECRET?.trim();
    if (!claimFieldId || !claimSecret) {
      return { violations: [] };
    }

    const lineItems = Array.isArray(validationInfo?.lineItems) ? validationInfo.lineItems : [];
    const bookingIds: string[] = [];

    for (const item of lineItems) {
      const inlineToken = extractInlineClaimToken(item, claimFieldId);
      if (inlineToken) {
        const verified = await verifyClaimToken(inlineToken, claimSecret, { allowExpired: true });
        if (verified && (verified.promoKind === 'birthday' || verified.promoKind === 'loyalty')) {
          return blockingViolation();
        }
      }

      if (item.catalogReference?.appId === WIX_BOOKINGS_APP_ID) {
        const bookingId = nonEmptyString(item.catalogReference.catalogItemId);
        if (bookingId) bookingIds.push(bookingId);
      }
    }

    // No Wix Bookings line item (e.g., Pricing Plan purchase with a Track Voucher) -> always allowed.
    if (bookingIds.length === 0) {
      return { violations: [] };
    }

    try {
      const elevatedQuery = auth.elevate(extendedBookings.queryExtendedBookings);
      const result = await elevatedQuery({
        filter: { 'booking._id': { $in: bookingIds.slice(0, 50) } },
        cursorPaging: { limit: 50 },
      });

      for (const entry of result.extendedBookings ?? []) {
        const token = findFieldValue(entry.booking?.additionalFields, claimFieldId);
        if (!token) continue;
        const verified = await verifyClaimToken(token, claimSecret, { allowExpired: true });
        if (verified && (verified.promoKind === 'birthday' || verified.promoKind === 'loyalty')) {
          return blockingViolation();
        }
      }
    } catch (err) {
      console.warn(
        '[birthday-coupon-validation] booking lookup failed:',
        err instanceof Error ? err.message : String(err)
      );
    }

    return { violations: [] };
  },
});
