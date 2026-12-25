import { extendedBookings } from '@wix/bookings';
import { validations } from '@wix/ecom/service-plugins';
import { auth } from '@wix/essentials';
import { WIX_BOOKINGS_APP_ID, servicePricingFor, verifyClaimToken } from '../../shared/birthday-claim.ts';
import { GIFT_INSTRUMENT_PRODUCT_IDS, WIX_GIFT_CARDS_APP_ID } from '../../shared/gift-instruments.ts';

const STACKING_VIOLATION_DESCRIPTION =
  'לא ניתן לשלב הטבת מועדון, מבצע יום או יום הולדת עם קוד קופון. יש להסיר את הקופון כדי להמשיך (ניתן לשלם בגיפט קארד). / Crew Club, Daytime Promo, and Birthday discounts cannot be combined with promo coupons. Remove the coupon code to continue (Gift Cards remain accepted).';
const GIFT_COUPON_VIOLATION_DESCRIPTION =
  'לא ניתן להחיל קוד קופון על רכישת שובר טיסה או כרטיס מתנה. יש להסיר את הקופון כדי להמשיך. / Promo coupons cannot be applied to Gift Cards or Flight Gift Certificates. Remove the coupon code to continue.';
const DUPLICATE_LOYALTY_HOLD_VIOLATION_DESCRIPTION =
  'לא ניתן להשתמש באותו מימוש נקודות טיסה ליותר מהזמנה אחת בעגלה. יש להסיר את ההזמנה הכפולה או לבצע מימוש נפרד. / The same Flight Points redemption cannot be applied to multiple bookings in one cart. Remove the duplicate booking or create a separate redemption.';
const BRAVO15_SCOPE_VIOLATION_DESCRIPTION =
  'קוד BRAVO15 תקף אך ורק לחבילת אתגר הקברניטים (90 דקות). / Code BRAVO15 is valid exclusively for the 90-minute Captains’ Challenge package.';
const PRO_COUPON_VIOLATION_DESCRIPTION =
  'לא ניתן להחיל קוד קופון חווייתי על אימוני PRO או סדנאות חברה. / Recreational promo coupons cannot be applied to PRO pilot training or Corporate CRM sessions.';
const PRO_PACKAGE_IDS: ReadonlySet<string> = new Set([
  'pkg-pro-60',
  'pkg-pro-90',
  'pkg-assessment-prep-120',
]);
const PRO_ALLOWED_COUPON_CODE_RE = /^(?:SDGC-|CREW-(?!PLAN-))/i;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function nonEmptyString(value: unknown): string | undefined {
  return typeof value === 'string' && value.trim().length > 0 ? value.trim() : undefined;
}

function collectCouponCodesFromArray(appliedDiscounts: unknown, out: Set<string>): void {
  if (!Array.isArray(appliedDiscounts)) return;
  for (const discount of appliedDiscounts) {
    if (!isRecord(discount) || !isRecord(discount.coupon)) continue;
    const code = nonEmptyString(discount.coupon.code);
    if (code) out.add(code.toUpperCase());
  }
}

function extractAppliedCouponCodes(validationInfo: unknown): string[] {
  if (!isRecord(validationInfo)) return [];
  const codes = new Set<string>();
  collectCouponCodesFromArray(validationInfo.appliedDiscounts, codes);
  if (isRecord(validationInfo.coupon)) {
    const code = nonEmptyString(validationInfo.coupon.code);
    if (code) codes.add(code.toUpperCase());
  } else if (typeof validationInfo.coupon === 'string' && validationInfo.coupon.trim()) {
    codes.add(validationInfo.coupon.trim().toUpperCase());
  }
  if (Array.isArray(validationInfo.coupons)) {
    for (const entry of validationInfo.coupons) {
      if (typeof entry === 'string' && entry.trim()) codes.add(entry.trim().toUpperCase());
      else if (isRecord(entry) && nonEmptyString(entry.code)) codes.add(nonEmptyString(entry.code)!.toUpperCase());
    }
  }
  if (Array.isArray(validationInfo.lineItems)) {
    for (const item of validationInfo.lineItems) {
      if (isRecord(item)) collectCouponCodesFromArray(item.appliedDiscounts, codes);
    }
  }
  return [...codes];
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

function hasOnlyLoyaltyDiscounts(validationInfo: unknown): boolean {
  if (!isRecord(validationInfo)) return false;
  if (hasCouponObject(validationInfo.coupon)) return false;
  if (Array.isArray(validationInfo.coupons) && validationInfo.coupons.some(hasCouponObject)) return false;
  const arrays: unknown[] = [validationInfo.appliedDiscounts];
  if (Array.isArray(validationInfo.lineItems)) {
    for (const item of validationInfo.lineItems) {
      if (isRecord(item)) arrays.push(item.appliedDiscounts);
    }
  }
  let sawLoyalty = false;
  for (const arr of arrays) {
    if (!Array.isArray(arr)) continue;
    for (const discount of arr) {
      if (!isRecord(discount)) continue;
      const dtype = typeof discount.discountType === 'string' ? discount.discountType.toUpperCase() : '';
      if (dtype === 'LOYALTY' || isRecord(discount.loyalty)) {
        sawLoyalty = true;
      } else if (dtype === 'COUPON' || hasCouponObject(discount.coupon)) {
        return false;
      }
    }
  }
  return sawLoyalty;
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
    findFieldValue(opts, claimFieldId) ??
    (isRecord(opts.booking) ? findFieldValue(opts.booking.additionalFields, claimFieldId) : undefined)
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

async function findDuplicateLoyaltyHoldLineItem(
  entries: ReadonlyArray<{ token: string; lineItemId?: string }>,
  claimSecret: string | undefined
): Promise<{ duplicate: boolean; lineItemId?: string }> {
  if (entries.length <= 1) return { duplicate: false };
  const seenHoldIds = new Set<string>();
  for (const entry of entries) {
    if (!claimSecret) {
      console.warn('[birthday-coupon-validation] WIX_BIRTHDAY_CLAIM_SECRET is not configured while checking multi-booking claims; failing closed');
      return { duplicate: true, lineItemId: entry.lineItemId };
    }
    const verified = await verifyClaimToken(entry.token, claimSecret, { allowExpired: true });
    if (!verified) {
      console.warn('[birthday-coupon-validation] non-empty claim field failed verification during multi-booking hold check; failing closed');
      return { duplicate: true, lineItemId: entry.lineItemId };
    }
    const holdId = verified.promoKind === 'loyalty' ? verified.holdId?.trim() : undefined;
    if (!holdId) continue;
    if (seenHoldIds.has(holdId)) return { duplicate: true, lineItemId: entry.lineItemId };
    seenHoldIds.add(holdId);
  }
  return { duplicate: false };
}

validations.provideHandlers({
  getValidationViolations: async ({ request }) => {
    const validationInfo = request.validationInfo;
    const couponApplied = hasAppliedPromoCoupon(validationInfo);
    const claimFieldId = process.env.WIX_BIRTHDAY_CLAIM_FIELD_ID?.trim();
    const claimSecret = process.env.WIX_BIRTHDAY_CLAIM_SECRET?.trim();

    const lineItems = Array.isArray(validationInfo?.lineItems) ? validationInfo.lineItems : [];
    const bookingEntries: Array<{ bookingId: string; lineItemId?: string; inlineToken?: string }> = [];
    const inlineClaimEntries: Array<{ token: string; lineItemId?: string }> = [];
    const lineItemIdByBookingId = new Map<string, string>();

    for (const item of lineItems) {
      const lineItemId = isRecord(item) ? nonEmptyString(item._id) ?? nonEmptyString(item.id) : undefined;
      const catalogAppId = isRecord(item) && isRecord(item.catalogReference) ? nonEmptyString(item.catalogReference.appId) : undefined;
      const catalogItemId = isRecord(item) && isRecord(item.catalogReference) ? nonEmptyString(item.catalogReference.catalogItemId) : undefined;

      if (
        couponApplied &&
        (catalogAppId === WIX_GIFT_CARDS_APP_ID ||
          (catalogItemId && GIFT_INSTRUMENT_PRODUCT_IDS.has(catalogItemId)))
      ) {
        return blockingViolation(lineItemId, GIFT_COUPON_VIOLATION_DESCRIPTION);
      }

      const inlineToken = claimFieldId ? extractInlineClaimToken(item, claimFieldId) : undefined;
      if (inlineToken) {
        if (couponApplied && (await hasBlockingClaimToken(inlineToken, claimSecret))) {
          return blockingViolation(lineItemId);
        }
        inlineClaimEntries.push({ token: inlineToken, lineItemId });
      }

      if (item.catalogReference?.appId === WIX_BOOKINGS_APP_ID) {
        const bookingId = nonEmptyString(item.catalogReference.catalogItemId);
        if (bookingId) {
          bookingEntries.push({ bookingId, lineItemId, inlineToken });
          if (lineItemId && !lineItemIdByBookingId.has(bookingId)) lineItemIdByBookingId.set(bookingId, lineItemId);
        }
      }
    }

    const inlineDup = await findDuplicateLoyaltyHoldLineItem(inlineClaimEntries, claimSecret);
    if (inlineDup.duplicate) {
      return blockingViolation(inlineDup.lineItemId, DUPLICATE_LOYALTY_HOLD_VIOLATION_DESCRIPTION);
    }

    const needsCouponBookingCheck = couponApplied && bookingEntries.length > 0;
    const needsDuplicateHoldCheck = bookingEntries.length > 1;
    // Fast-path: no promo coupon and at most 1 booking -> never block Pricing Plans, Gift Cards, or plain checkouts.
    if (!needsCouponBookingCheck && !needsDuplicateHoldCheck) {
      return { violations: [] };
    }

    const fallbackDescription = needsCouponBookingCheck
      ? STACKING_VIOLATION_DESCRIPTION
      : DUPLICATE_LOYALTY_HOLD_VIOLATION_DESCRIPTION;
    if (!claimFieldId) {
      console.warn('[birthday-coupon-validation] WIX_BIRTHDAY_CLAIM_FIELD_ID is not configured on booking cart validation; failing closed');
      return blockingViolation(bookingEntries[0]?.lineItemId, fallbackDescription);
    }

    const uniqueBookingIds = [...new Set(bookingEntries.map((entry) => entry.bookingId))];
    const appliedCouponCodes = needsCouponBookingCheck ? extractAppliedCouponCodes(validationInfo) : [];
    const hasBravo15Coupon = appliedCouponCodes.includes('BRAVO15');
    const loyaltyOnlyDiscount = needsCouponBookingCheck && appliedCouponCodes.length === 0 && hasOnlyLoyaltyDiscounts(validationInfo);
    const blocksProCoupon =
      appliedCouponCodes.length > 0
        ? appliedCouponCodes.some((code) => !PRO_ALLOWED_COUPON_CODE_RE.test(code))
        : !loyaltyOnlyDiscount;
    const blocksCorporateCoupon =
      appliedCouponCodes.length === 0 || appliedCouponCodes.some((code) => !/^SDGC-/i.test(code));
    try {
      const elevatedQuery = auth.elevate(extendedBookings.queryExtendedBookings);
      const foundBookingIds = new Set<string>();
      const bookingTokenById = new Map<string, string>();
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
          const token = findFieldValue(booking?.additionalFields, claimFieldId);
          if (bookingId && token) bookingTokenById.set(bookingId, token);

          if (needsCouponBookingCheck) {
            // Daytime Promo 45m (pkg-promo-45) is already discounted — never combinable with promo coupons.
            const serviceId = nonEmptyString(booking?.bookedEntity?.slot?.serviceId);
            const spec = serviceId ? servicePricingFor(serviceId) : undefined;
            if (spec?.packageId === 'pkg-promo-45') {
              return blockingViolation(lineItemId);
            }
            if (hasBravo15Coupon && spec?.packageId !== 'pkg-ultimate-90') {
              return blockingViolation(lineItemId, BRAVO15_SCOPE_VIOLATION_DESCRIPTION);
            }
            if (
              spec &&
              ((PRO_PACKAGE_IDS.has(spec.packageId) && blocksProCoupon) ||
                (spec.packageId === 'pkg-corporate-crm' && blocksCorporateCoupon))
            ) {
              return blockingViolation(lineItemId, PRO_COUPON_VIOLATION_DESCRIPTION);
            }
            if (token && (await hasBlockingClaimToken(token, claimSecret))) {
              return blockingViolation(lineItemId);
            }
          }
        }
      }

      const missingBookingId = uniqueBookingIds.find((id) => !foundBookingIds.has(id));
      if (missingBookingId) {
        console.warn('[birthday-coupon-validation] booking lookup omitted requested booking ID:', missingBookingId);
        return blockingViolation(lineItemIdByBookingId.get(missingBookingId), fallbackDescription);
      }

      if (needsDuplicateHoldCheck) {
        const bookingClaimEntries = bookingEntries
          .map((entry) => ({
            token: entry.inlineToken ?? bookingTokenById.get(entry.bookingId),
            lineItemId: entry.lineItemId,
          }))
          .filter((entry): entry is { token: string; lineItemId: string | undefined } => Boolean(entry.token));
        const dup = await findDuplicateLoyaltyHoldLineItem(bookingClaimEntries, claimSecret);
        if (dup.duplicate) {
          return blockingViolation(dup.lineItemId, DUPLICATE_LOYALTY_HOLD_VIOLATION_DESCRIPTION);
        }
      }
    } catch (err) {
      console.warn(
        '[birthday-coupon-validation] booking lookup failed:',
        err instanceof Error ? err.message : String(err)
      );
      return blockingViolation(undefined, fallbackDescription);
    }

    return { violations: [] };
  },
});
