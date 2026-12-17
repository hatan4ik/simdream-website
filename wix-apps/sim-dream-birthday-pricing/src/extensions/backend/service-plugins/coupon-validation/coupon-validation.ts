import { extendedBookings } from '@wix/bookings';
import { validations } from '@wix/ecom/service-plugins';
import { auth } from '@wix/essentials';
import { WIX_BOOKINGS_APP_ID, servicePricingFor, verifyClaimToken } from '../../shared/birthday-claim.ts';
import { GIFT_INSTRUMENT_PRODUCT_IDS, WIX_GIFT_CARDS_APP_ID } from '../../shared/gift-instruments.ts';

const STACKING_VIOLATION_DESCRIPTION =
  'לא ניתן לשלב הטבת מועדון, מבצע יום או יום הולדת עם קוד קופון. יש להסיר את הקופון כדי להמשיך (ניתן לשלם בגיפט קארד). / Crew Club, Daytime Promo, and Birthday discounts cannot be combined with promo coupons. Remove the coupon code to continue (Gift Cards remain accepted).';
const GIFT_COUPON_VIOLATION_DESCRIPTION =
  'לא ניתן להחיל קוד קופון על רכישת שובר טיסה או כרטיס מתנה. יש להסיר את הקופון כדי להמשיך. / Promo coupons cannot be applied to Gift Cards or Flight Gift Certificates. Remove the coupon code to continue.';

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

function discountArrayHasPromoCoupon(appliedDiscounts: unknown): boolean {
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

/**
 * Only flags Wix promo/loyalty COUPONS — never flags Pricing Plan / Subscription benefits,
 * automatic discounts, or Gift Card tender (`validationInfo.giftCard`).
 */
function hasAppliedPromoCoupon(validationInfo: unknown): boolean {
  if (!isRecord(validationInfo)) return false;
  if (discountArrayHasPromoCoupon(validationInfo.appliedDiscounts)) return true;
  if (hasCouponObject(validationInfo.coupon)) return true;
  if (Array.isArray(validationInfo.coupons) && validationInfo.coupons.some(hasCouponObject)) return true;
  if (Array.isArray(validationInfo.lineItems)) {
    for (const item of validationInfo.lineItems) {
      if (isRecord(item) && discountArrayHasPromoCoupon(item.appliedDiscounts)) return true;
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

function blockingViolation(lineItemId?: string, description = STACKING_VIOLATION_DESCRIPTION) {
  const list: Array<{
    severity: validations.Severity;
    target:
      | { other: { name: validations.NameInOther } }
      | { lineItem: { name: validations.NameInLineItem; _id: string } };
    description: string;
  }> = [
    {
      severity: validations.Severity.ERROR,
      target: { other: { name: validations.NameInOther.OTHER_DEFAULT } },
      description,
    },
  ];
  if (lineItemId) {
    list.push({
      severity: validations.Severity.ERROR,
      target: { lineItem: { name: validations.NameInLineItem.LINE_ITEM_DEFAULT, _id: lineItemId } },
      description,
    });
  }
  return { violations: list };
}

async function hasBlockingClaimToken(token: string, claimSecret: string | undefined): Promise<boolean> {
  if (!claimSecret) {
    console.warn('[birthday-coupon-validation] WIX_BIRTHDAY_CLAIM_SECRET is not configured; failing closed on claim field');
    return true;
  }
  const verified = await verifyClaimToken(token, claimSecret, { allowExpired: true });
  if (verified && (verified.promoKind === 'birthday' || verified.promoKind === 'loyalty')) {
    return true;
  }
  console.warn('[birthday-coupon-validation] non-empty claim field failed verification (secret rotated or invalid); failing closed');
  return true;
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

    const lineItems = Array.isArray(validationInfo?.lineItems) ? validationInfo.lineItems : [];
    const bookingIds: string[] = [];
    const lineItemIdByBookingId = new Map<string, string>();

    for (const item of lineItems) {
      const lineItemId = isRecord(item) ? nonEmptyString(item._id) ?? nonEmptyString(item.id) : undefined;
      const catalogAppId = isRecord(item) && isRecord(item.catalogReference) ? nonEmptyString(item.catalogReference.appId) : undefined;
      const catalogItemId = isRecord(item) && isRecord(item.catalogReference) ? nonEmptyString(item.catalogReference.catalogItemId) : undefined;
      if (
        catalogAppId === WIX_GIFT_CARDS_APP_ID ||
        (catalogItemId && GIFT_INSTRUMENT_PRODUCT_IDS.has(catalogItemId))
      ) {
        return blockingViolation(lineItemId, GIFT_COUPON_VIOLATION_DESCRIPTION);
      }

      if (claimFieldId) {
        const inlineToken = extractInlineClaimToken(item, claimFieldId);
        if (inlineToken && (await hasBlockingClaimToken(inlineToken, claimSecret))) {
          return blockingViolation(lineItemId);
        }
      }

      if (item.catalogReference?.appId === WIX_BOOKINGS_APP_ID) {
        const bookingId = nonEmptyString(item.catalogReference.catalogItemId);
        if (bookingId) {
          bookingIds.push(bookingId);
          if (lineItemId) lineItemIdByBookingId.set(bookingId, lineItemId);
        }
      }
    }

    // No Wix Bookings line item (e.g., Pricing Plan purchase with a Track Voucher) -> always allowed.
    if (bookingIds.length === 0) {
      return { violations: [] };
    }

    if (!claimFieldId) {
      console.warn('[birthday-coupon-validation] WIX_BIRTHDAY_CLAIM_FIELD_ID is not configured on coupon+booking cart; failing closed');
      return blockingViolation(lineItemIdByBookingId.get(bookingIds[0]));
    }

    const uniqueBookingIds = [...new Set(bookingIds)];
    try {
      const elevatedQuery = auth.elevate(extendedBookings.queryExtendedBookings);
      const foundBookingIds = new Set<string>();
      for (let i = 0; i < uniqueBookingIds.length; i += 50) {
        const result = await elevatedQuery({
          filter: { 'booking._id': { $in: uniqueBookingIds.slice(i, i + 50) } },
          cursorPaging: { limit: 50 },
        });

        for (const entry of result.extendedBookings ?? []) {
          const booking = entry.booking;
          const bookingId = nonEmptyString((booking as { _id?: unknown; id?: unknown } | undefined)?._id) ??
            nonEmptyString((booking as { _id?: unknown; id?: unknown } | undefined)?.id);
          if (bookingId) foundBookingIds.add(bookingId);
          const lineItemId = bookingId ? lineItemIdByBookingId.get(bookingId) : undefined;

          // Daytime Promo 45m (pkg-promo-45) is already discounted — never combinable with promo coupons.
          const serviceId = nonEmptyString(booking?.bookedEntity?.slot?.serviceId);
          const spec = serviceId ? servicePricingFor(serviceId) : undefined;
          if (spec?.packageId === 'pkg-promo-45') {
            return blockingViolation(lineItemId);
          }

          const token = findFieldValue(booking?.additionalFields, claimFieldId);
          if (!token) continue;
          if (await hasBlockingClaimToken(token, claimSecret)) {
            return blockingViolation(lineItemId);
          }
        }
      }

      const missingBookingId = uniqueBookingIds.find((id) => !foundBookingIds.has(id));
      if (missingBookingId) {
        console.warn('[birthday-coupon-validation] booking lookup omitted requested booking ID:', missingBookingId);
        return blockingViolation(lineItemIdByBookingId.get(missingBookingId));
      }
    } catch (err) {
      console.warn(
        '[birthday-coupon-validation] booking lookup failed:',
        err instanceof Error ? err.message : String(err)
      );
      return blockingViolation();
    }

    return { violations: [] };
  },
});
