import 'server-only';

import { z } from 'zod';
import { normalizeMemberEmail } from '@/lib/auth/member-ownership';
import {
  applyBirthdayDiscount,
  getBirthdayDiscountPercent,
  isBirthdayDiscountApplicablePackage,
  resolveBookingBirthday,
} from '@/lib/discounts/birthday';
import { SIMULATOR_PACKAGES } from '@/lib/catalog/flight-catalog';
import {
  calculateMaxRedeemableIls,
  EXTRA_JUMPSEAT_ADDON_ID,
  isCrewClubOffPeakDeparture,
  isEligibleLoyaltyPackage,
  OFFPEAK_MODULE_ADDON_IDS,
  OFFPEAK_UPGRADES,
  pointsRequiredForDirectRedeemIls,
  REDEEM_MIN_ILS,
  type OffPeakUpgradeId,
} from '@/lib/loyalty/loyalty-rules';
import { israelToday } from '@/lib/scheduler/israel-clock';
import { packageAllowsAddons, packagePriceForSlot } from '@/lib/scheduler/mission-calculator';
import { packageIdForWixService, WIX_ADDON_PRODUCT_IDS, wixServiceIdFor } from './catalog';
import { WIX_NATIVE_ADDON_ENTRIES } from './native-addons';
import {
  createWixBirthdayPricingClaim,
  issuePromotionClaim,
  verifyPromotionClaim,
  verifyPromotionClaimForSettlement,
  type PromotionDiscountPercent,
  type PromotionKind,
  type VerifiedPromotionClaim,
} from './birthday-pricing-claim';
import { getWixBirthdayPricingProviderConfig, type WixBirthdayPricingProviderConfig } from './birthday-pricing-config';
import { birthdayClaimIdentityKeys, contactMatchesIdentityKeys, type WixPricingContactDetails } from './birthday-claim-identity';
import { offeredWixDepartureFor } from './booking-grid-policy';
import { hasWixBookingsReaderCredentials, queryWixExtendedBookings } from './bookings-reader';

// The configuration lives in its own module so `npm run wix:readiness` can read it outside Next.
export {
  getWixBirthdayPricingProviderConfig,
  isWixBirthdayPricingProviderEnabled,
  WIX_BIRTHDAY_CLAIM_FIELD_ID_ENV,
  type WixBirthdayPricingProviderConfig,
} from './birthday-pricing-config';
export type { WixPricingContactDetails } from './birthday-claim-identity';

export type WixBirthdayPricingClaimIssue =
  | { ok: false; reason: 'invalid-request' | 'invalid-birthday' }
  | { ok: true; applied: false }
  | { ok: true; applied: true; fieldId: string; token: string };

const isoDay = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
const wixBirthdayClaimRequestSchema = z.object({
  packageId: z.string().min(1).max(80),
  birthDate: isoDay,
  flightDate: isoDay,
  email: z.string().trim().email().max(254).transform(normalizeMemberEmail),
  phone: z.string().trim().max(32).optional(),
});

/** Validates `POST /api/wix/birthday/claim` payloads and normalizes the pilot's email, or returns null. */
export function parseWixBirthdayClaimRequest(input: unknown): z.infer<typeof wixBirthdayClaimRequestSchema> | null {
  const parsed = wixBirthdayClaimRequestSchema.safeParse(input);
  return parsed.success ? parsed.data : null;
}

/**
 * Validates a birthday once, then drops the year before issuing the Wix-only proof. The proof is
 * bound to the pilot's email (and phone, when given): a request without a valid email is refused.
 */
export async function issueWixBirthdayPricingClaim(
  unknownInput: unknown,
  options: { config?: WixBirthdayPricingProviderConfig | null; now?: Date; today?: string } = {}
): Promise<WixBirthdayPricingClaimIssue> {
  const input = parseWixBirthdayClaimRequest(unknownInput);
  if (!input) return { ok: false, reason: 'invalid-request' };
  const config = options.config === undefined ? getWixBirthdayPricingProviderConfig() : options.config;
  if (!config) throw new Error('Wix birthday pricing is not configured.');

  const pkg = SIMULATOR_PACKAGES.find((candidate) => candidate.id === input.packageId);
  const serviceId = wixServiceIdFor(input.packageId);
  if (!pkg || !serviceId) return { ok: false, reason: 'invalid-request' };

  // This is the same decision the local Stripe checkout uses, except that the
  // caller is an approved Wix pricing provider rather than the unavailable
  // visitor-only Wix path.
  const birthday = resolveBookingBirthday({
    birthDate: input.birthDate,
    flightDate: input.flightDate,
    packageId: pkg.id,
    subtotalIls: pkg.priceIls,
    today: options.today ?? israelToday(),
  });
  if (!birthday.ok) return { ok: false, reason: 'invalid-birthday' };
  if (!birthday.applied) return { ok: true, applied: false };

  const token = await createWixBirthdayPricingClaim({
    packageId: pkg.id,
    serviceId,
    flightDate: input.flightDate,
    birthdayMonth: birthday.birthday.month,
    birthdayDay: birthday.birthday.day,
    discountPercent: birthday.percent as PromotionDiscountPercent,
    identityKeys: await birthdayClaimIdentityKeys({ email: input.email, phone: input.phone }, config.claimSecret),
    secret: config.claimSecret,
    now: options.now,
  });
  return {
    ok: true,
    applied: true,
    fieldId: config.claimFieldId,
    token,
  };
}

export interface WixPricingProviderBooking {
  id?: string;
  _id?: string;
  status?: string;
  bookedEntity?: {
    slot?: { serviceId?: string; startDate?: string; endDate?: string; timezone?: string };
  };
  bookedAddOns?: Array<{ id?: string; _id?: string; groupId?: string; quantity?: number }>;
  additionalFields?: Array<{ id?: string; _id?: string; value?: string }>;
  contactDetails?: WixPricingContactDetails;
}

export type WixPricingIdentityVerifier = (
  contactDetails: WixPricingContactDetails,
  identityKeys: readonly string[]
) => boolean | Promise<boolean>;

export interface WixPricingCalculationOptions {
  config?: WixBirthdayPricingProviderConfig | null;
  now?: Date;
  verifyIdentity?: WixPricingIdentityVerifier;
}

/** Every refusal; the route answers each with the same 400, so Wix cannot price the booking. */
export type WixPricingRejectionCode =
  | 'unsupported-service'
  | 'invalid-birthday-claim'
  | 'invalid-flight-date'
  | 'off-grid-departure';

export type WixBirthdayPricingDecision =
  | { ok: true; calculatedPrice: number; birthdayApplied: boolean }
  | { ok: false; code: WixPricingRejectionCode };

export type WixPromotionPricingDecision =
  | {
      ok: true;
      calculatedPrice: number;
      birthdayApplied: boolean;
      discountApplied: boolean;
      discountPercent: PromotionDiscountPercent;
      discountIls?: number;
      promoKind?: PromotionKind;
    }
  | { ok: false; code: WixPricingRejectionCode };

/**
 * Mints a contact-bound, fixed-shekel Crew Club loyalty pricing claim for Wix Bookings checkout.
 */
export async function issueWixLoyaltyPricingClaimToken(input: {
  packageId: string;
  serviceId: string;
  flightDate: string;
  discountIls: number;
  holdId?: string;
  upgradeId?: OffPeakUpgradeId;
  identityContacts: Array<{ email: string; phone?: string }>;
  config: WixBirthdayPricingProviderConfig;
  now?: Date;
}): Promise<{ fieldId: string; token: string }> {
  const keySets = await Promise.all(
    input.identityContacts
      .filter((contact) => contact.email.trim().length > 0)
      .map((contact) => birthdayClaimIdentityKeys(contact, input.config.claimSecret))
  );
  const identityKeys = [...new Set(keySets.flat())];
  const token = await issuePromotionClaim({
    promoKind: 'loyalty',
    packageId: input.packageId,
    serviceId: input.serviceId,
    flightDate: input.flightDate,
    discountIls: input.discountIls,
    ...(input.holdId ? { holdId: input.holdId } : {}),
    ...(input.upgradeId ? { upgradeId: input.upgradeId } : {}),
    identityKeys,
    secret: input.config.claimSecret,
    now: input.now,
  });
  return {
    fieldId: input.config.claimFieldId,
    token,
  };
}

function standardPriceDecision(basePriceIls: number, promoKind?: PromotionKind): Extract<WixPromotionPricingDecision, { ok: true }> {
  return { ok: true, calculatedPrice: basePriceIls, birthdayApplied: false, discountApplied: false, discountPercent: 0, ...(promoKind ? { promoKind } : {}) };
}

function bookingHasRequiredUpgradeAddOn(
  booking: WixPricingProviderBooking,
  upgradeId: OffPeakUpgradeId
): boolean {
  if (upgradeId === 'offpeak_plus_30m') return true;
  const presentIds = new Set(
    (booking.bookedAddOns ?? []).map((addon) => (addon.id ?? addon._id ?? '').trim()).filter(Boolean)
  );
  if (presentIds.size === 0) return false;
  const hasAddon = (simdreamAddonId: string) => {
    const storeProductId = WIX_ADDON_PRODUCT_IDS[simdreamAddonId];
    const nativeAddonId = WIX_NATIVE_ADDON_ENTRIES[simdreamAddonId]?.id;
    return Boolean((storeProductId && presentIds.has(storeProductId)) || (nativeAddonId && presentIds.has(nativeAddonId)));
  };
  if (upgradeId === 'extra_jumpseat') return hasAddon(EXTRA_JUMPSEAT_ADDON_ID);
  if (upgradeId === 'offpeak_module') return OFFPEAK_MODULE_ADDON_IDS.some((addonId) => hasAddon(addonId));
  return false;
}

function claimMatchesBooking(claim: VerifiedPromotionClaim, packageId: string, serviceId: string, flightDate: string): boolean {
  return claim.packageId === packageId && claim.serviceId === serviceId && claim.flightDate === flightDate;
}

/** Rejects loyalty hold token replay across active bookings on the same flight date (fails closed). */
async function isLoyaltyHoldUsedByOtherBooking(
  holdId: string, currentBookingId: string | undefined, flightDate: string, claimFieldId: string, claimSecret: string
): Promise<boolean> {
  if (typeof hasWixBookingsReaderCredentials !== 'function' || !hasWixBookingsReaderCredentials()) {
    console.warn('[wix:birthday-pricing] Bookings Reader credentials missing for loyalty hold replay check; failing closed.');
    return true;
  }
  const dayMs = Date.parse(`${flightDate}T00:00:00.000Z`);
  if (!Number.isFinite(dayMs)) return true;
  let extendedBookings: unknown[];
  try {
    ({ extendedBookings } = await queryWixExtendedBookings(
      { $and: [{ 'booking.startDate': { $gte: new Date(dayMs - 86_400_000).toISOString() } }, { 'booking.startDate': { $lt: new Date(dayMs + 2 * 86_400_000).toISOString() } }, { 'booking.status': { $in: ['CONFIRMED', 'PENDING'] } }] },
      100, 2
    ));
  } catch (error) {
    console.warn('[wix:birthday-pricing] Loyalty hold replay check failed; failing closed:', error instanceof Error ? error.name : 'unknown');
    return true;
  }
  for (const raw of extendedBookings) {
    const b = (raw as { booking?: { id?: string; _id?: string; status?: string; additionalFields?: Array<{ id?: string; _id?: string; value?: string }> } })?.booking;
    if (!b) continue;
    const status = b.status?.trim().toUpperCase();
    if (status !== 'CONFIRMED' && status !== 'PENDING') continue;
    const otherId = (b.id ?? b._id ?? '').trim();
    if (currentBookingId && otherId && otherId === currentBookingId) continue;
    const token = b.additionalFields?.find((f) => (f.id ?? f._id) === claimFieldId)?.value?.trim();
    if (!token) continue;
    const verified = await verifyPromotionClaimForSettlement(token, claimSecret);
    if (verified?.promoKind === 'loyalty' && verified.holdId?.trim() === holdId) return true;
  }
  return false;
}

/**
 * Evaluates a Wix booking against a supported promotion claim (`birthday` or fixed-shekel `loyalty`).
 * Every promotion claim must carry `identityKeys` bound to the booking's contact: the booking keeps
 * the standard registry price when `contactDetails` are missing or match none of the keys, or when
 * the package is ineligible.
 */
export async function calculateWixBookingPrice(
  booking: WixPricingProviderBooking,
  options: WixPricingCalculationOptions = {}
): Promise<WixPromotionPricingDecision> {
  const config = options.config === undefined ? getWixBirthdayPricingProviderConfig() : options.config;
  if (!config) throw new Error('Wix birthday pricing is not configured.');
  const slot = booking.bookedEntity?.slot;
  const serviceId = slot?.serviceId;
  const packageId = serviceId ? packageIdForWixService(serviceId) : null;
  const pkg = packageId ? SIMULATOR_PACKAGES.find((candidate) => candidate.id === packageId) : undefined;
  if (!slot || !serviceId || !packageId || !pkg) return { ok: false, code: 'unsupported-service' };

  if (!slot.startDate || !Number.isFinite(Date.parse(slot.startDate))) return { ok: false, code: 'invalid-flight-date' };
  // The browser creates the Wix booking, so only this check binds it to a departure the calendar offers,
  // claim or not.
  // The flight date and the tariff are read on the Israel clock from the instant, never from the
  // booking's `timezone` label, which the browser sets.
  const departure = await offeredWixDepartureFor(packageId, slot.startDate, booking.status, slot.endDate);
  if (!departure) return { ok: false, code: 'off-grid-departure' };
  const basePriceIls = packagePriceForSlot(pkg, departure.isPrimeTime);
  const value = booking.additionalFields?.find(
    (field) => (field.id ?? field._id) === config.claimFieldId
  )?.value;

  // No claim means a normal booking. Returning the registry-backed standard
  // price is essential because an active provider overrides Wix's default
  // Bookings calculator for every mapped service.
  if (!value) return standardPriceDecision(basePriceIls);

  const normalizedStatus = booking.status?.trim().toUpperCase();
  const isAlreadyBooked = normalizedStatus === 'CONFIRMED' || normalizedStatus === 'PENDING';
  const claim = isAlreadyBooked
    ? await verifyPromotionClaimForSettlement(value, config.claimSecret)
    : await verifyPromotionClaim(value, config.claimSecret, options.now);
  if (!claim || !claimMatchesBooking(claim, packageId, serviceId, departure.flightDate)) {
    return { ok: false, code: 'invalid-birthday-claim' };
  }

  // Every birthday and loyalty claim must carry identity keys bound to the booking's contact
  // (legacy unbound claims are never discounted).
  const identityKeys = claim.identityKeys;
  const contactDetails = booking.contactDetails;
  const matched =
    identityKeys && identityKeys.length > 0 && contactDetails
      ? options.verifyIdentity
        ? await options.verifyIdentity(contactDetails, identityKeys)
        : await contactMatchesIdentityKeys(contactDetails, identityKeys, config.claimSecret)
      : false;
  if (!matched) return standardPriceDecision(basePriceIls, claim.promoKind);

  if (claim.promoKind === 'loyalty') {
    if (claim.discountIls === undefined || !isEligibleLoyaltyPackage(packageId)) {
      return standardPriceDecision(basePriceIls, 'loyalty');
    }
    const holdId = claim.holdId?.trim();
    if (holdId) {
      const currentBookingId = (booking.id ?? booking._id)?.trim() || undefined;
      if (await isLoyaltyHoldUsedByOtherBooking(holdId, currentBookingId, departure.flightDate, config.claimFieldId, config.claimSecret)) {
        return standardPriceDecision(basePriceIls, 'loyalty');
      }
    }
    const isOffPeak = isCrewClubOffPeakDeparture(departure.flightDate, departure.startTime);
    if (claim.upgradeId) {
      const spec = OFFPEAK_UPGRADES.find((item) => item.id === claim.upgradeId);
      if (
        !spec ||
        !packageAllowsAddons(pkg) ||
        (spec.offPeakOnly && !isOffPeak) ||
        (claim.upgradeId === 'offpeak_plus_30m' && packageId !== 'pkg-ultimate-90') ||
        !bookingHasRequiredUpgradeAddOn(booking, claim.upgradeId)
      ) {
        return standardPriceDecision(basePriceIls, 'loyalty');
      }
      const appliedIls = Math.min(claim.discountIls, spec.retailValueMinIls, basePriceIls);
      return {
        ok: true,
        calculatedPrice: Math.max(0, basePriceIls - appliedIls),
        birthdayApplied: false,
        discountApplied: true,
        discountPercent: 0,
        discountIls: appliedIls,
        promoKind: 'loyalty',
      };
    }
    const maxAllowed = calculateMaxRedeemableIls({
      subtotalIls: basePriceIls,
      availableBalanceIls: pointsRequiredForDirectRedeemIls(claim.discountIls),
      isOffPeak,
      packageId,
      hasOtherOfferApplied: false,
    });
    if (maxAllowed < REDEEM_MIN_ILS) return standardPriceDecision(basePriceIls, 'loyalty');
    const appliedIls = Math.min(claim.discountIls, maxAllowed);
    return {
      ok: true,
      calculatedPrice: Math.max(0, basePriceIls - appliedIls),
      birthdayApplied: false,
      discountApplied: true,
      discountPercent: 0,
      discountIls: appliedIls,
      promoKind: 'loyalty',
    };
  }

  // Birthday claim: enforce package eligibility and policy cap server-side so a stale or
  // mis-minted claim can never discount an ineligible package or exceed the 10%/15% policy cap.
  const policyPercent = getBirthdayDiscountPercent(packageId);
  if (!isBirthdayDiscountApplicablePackage(packageId) || policyPercent <= 0) {
    return standardPriceDecision(basePriceIls, 'birthday');
  }
  const discountPercent = Math.min(claim.discountPercent ?? policyPercent, policyPercent) as PromotionDiscountPercent;
  const price = applyBirthdayDiscount(basePriceIls, discountPercent);
  return {
    ok: true,
    calculatedPrice: price.totalIls,
    birthdayApplied: true,
    discountApplied: true,
    discountPercent,
    promoKind: 'birthday',
  };
}

export async function calculateWixBirthdayBookingPrice(
  booking: WixPricingProviderBooking,
  options: WixPricingCalculationOptions = {}
): Promise<WixBirthdayPricingDecision> {
  const decision = await calculateWixBookingPrice(booking, options);
  return decision.ok ? { ok: true, calculatedPrice: decision.calculatedPrice, birthdayApplied: decision.birthdayApplied } : decision;
}
