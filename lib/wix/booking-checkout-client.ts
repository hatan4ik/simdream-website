'use client';

import { ISRAEL_TIME_ZONE, israelLocalToInstant } from '@/lib/scheduler/israel-clock';
import {
  calculateWixCart,
  createWixCartForBooking,
  priceAfterCoupon,
  priceFromCalculation,
  wixBirthdayPricingAdditionalFields,
  WixBookingCheckoutClientError,
  wixPost,
  type WixBirthdayPricingClaimField,
  type WixBrowserClient,
  type WixCartPrice,
} from './cart-v2-client';
import {
  isHttpsCheckoutUrl,
  readWixResponseError,
  withCheckoutLanguage,
  wixCartUrl,
  type WixCartCouponResponse,
  type WixCartGiftCardResponse,
  type WixCheckoutUrlResponse,
} from './cart-v2-shared';
import { wixAddonProductIdFor } from './catalog';
import { wixBookedAddOnsField, wixCartAddonIds, wixCustomerChoicesField, type WixNativeAddOnFields } from './native-addons';
import {
  normalizeWixEmail,
  normalizeWixPhone,
  patchWixCartCustomerInfo,
  patchWixCheckoutShippingContact,
  splitWixContactName,
} from './checkout-prefill';

export { createWixCartForBooking, WixBookingCheckoutClientError };
export type { WixBrowserClient, WixCartPrice };

const WIX_TIME_SLOT_GET_URL = 'https://www.wixapis.com/_api/service-availability/v2/time-slots/get';
const WIX_CREATE_BOOKING_URL = 'https://www.wixapis.com/bookings/v2/bookings';

export interface WixNativeCheckoutSlot {
  serviceId?: string;
  scheduleId?: string;
  localStartDate?: string;
  localEndDate?: string;
  bookable?: boolean;
  availableResources?: Array<{
    resources?: Array<{ id?: string; name?: string }>;
  }>;
}

export interface WixNativeCheckoutLocation {
  id: string;
  locationType: 'BUSINESS' | 'CUSTOMER' | 'CUSTOM';
}

export interface WixNativeCheckoutCandidate extends WixNativeAddOnFields {
  slotAvailability: WixNativeCheckoutSlot;
  timeZone: string;
  location: WixNativeCheckoutLocation;
  paymentOptions: {
    online: boolean;
    inPerson: boolean;
  };
}

export interface StartWixBookingCheckoutInput extends WixNativeCheckoutCandidate {
  pilotName: string;
  pilotEmail: string;
  pilotPhone: string;
  pilotBirthDate?: string;
  notes?: string;
  couponCode?: string;
  birthdayPricingClaim?: WixBirthdayPricingClaimField;
  addonIds?: readonly string[];
}

export interface WixBookingCheckoutDraft {
  cartId: string;
  price: WixCartPrice;
}

export interface WixAppliedCoupon {
  couponId: string;
  price: WixCartPrice;
  percentageOff?: number;
}

/** A Wix-managed stored-value Gift Card applied to the visitor-owned cart. */
export interface WixAppliedGiftCard {
  giftCardId: string;
  /** Wix intentionally returns this masked value instead of the bearer code. */
  obfuscatedCode: string;
  price: WixCartPrice;
}

interface WixSlotResponse {
  timeSlot?: WixNativeCheckoutSlot;
}

interface WixBookingResponse {
  booking?: { id?: string };
}

/**
 * Adds the visitor's already-completed booking form details to the cart that
 * owns the hosted checkout. `customerInfo` carries the identity details and
 * `paymentInfo.billingContact` carries the invoice contact used by payment
 * providers. Supplying both prevents the hosted payment page from asking the
 * customer to enter the same name and phone a second time.
 */
async function wixUpdateCartCustomerInfo(
  client: WixBrowserClient,
  cartId: string,
  customerInfo: { firstName: string; lastName: string; email: string; phone: string; birthDate?: string }
): Promise<void> {
  const response = await patchWixCartCustomerInfo((req, init) => client.fetchWithAuth(req, init), cartId, customerInfo);
  if (!response.ok) {
    throw new WixBookingCheckoutClientError(
      await readWixResponseError(response, 'We could not securely prepare your checkout')
    );
  }
}

function dateTimeParts(localDateTime: string): { year: number; month: number; day: number; hour: number; minute: number; second: number } {
  const match = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::(\d{2}))?$/.exec(localDateTime);
  if (!match) throw new WixBookingCheckoutClientError('The booking system returned an invalid appointment time. Please choose another time.');
  return {
    year: Number(match[1]),
    month: Number(match[2]),
    day: Number(match[3]),
    hour: Number(match[4]),
    minute: Number(match[5]),
    second: Number(match[6] ?? '0'),
  };
}

function timeZoneOffsetAt(timestamp: number, timeZone: string): number {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone, year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23',
  }).formatToParts(new Date(timestamp));
  const num = (type: Intl.DateTimeFormatPartTypes) => Number(parts.find((item) => item.type === type)?.value);
  return Date.UTC(num('year'), num('month') - 1, num('day'), num('hour'), num('minute'), num('second')) - timestamp;
}

/** Converts Wix's local appointment time to an absolute ISO timestamp with DST-safe offsets. */
export function wixLocalDateTimeToIso(localDateTime: string, timeZone: string): string {
  const value = dateTimeParts(localDateTime);
  if (timeZone === ISRAEL_TIME_ZONE) {
    const [datePart, timePart] = localDateTime.split('T');
    return israelLocalToInstant(datePart!, timePart!).toISOString();
  }
  const requestedWallClock = Date.UTC(value.year, value.month - 1, value.day, value.hour, value.minute, value.second);
  let timestamp = requestedWallClock;
  // A second pass handles a DST transition between the UTC guess and the actual local instant.
  timestamp = requestedWallClock - timeZoneOffsetAt(timestamp, timeZone);
  timestamp = requestedWallClock - timeZoneOffsetAt(timestamp, timeZone);
  return new Date(timestamp).toISOString();
}

function requirePresent<T>(value: T | null, message: string): T {
  if (!value) throw new WixBookingCheckoutClientError(message);
  return value;
}

/** Wix Bookings requires E.164; retain international numbers and normalize Israeli local numbers. */
export const normalizeWixBookingPhone = (value: string): string =>
  requirePresent(normalizeWixPhone(value), 'Enter a phone number with a country code, for example +972…');

const splitPilotName = (fullName: string) => requirePresent(splitWixContactName(fullName, true), 'Please enter your first and last name to continue.');
const normalizeWixBookingEmail = (value: string) => requirePresent(normalizeWixEmail(value), 'Enter a valid email address (for example name@example.com) to continue.');

function paymentOption(options: WixNativeCheckoutCandidate['paymentOptions']): 'ONLINE' | 'OFFLINE' {
  if (options.online) return 'ONLINE';
  if (options.inPerson) return 'OFFLINE';
  throw new WixBookingCheckoutClientError('This flight is not currently configured for online checkout.');
}

const createBookingLocation = (location: WixNativeCheckoutLocation): { id: string; locationType: 'OWNER_BUSINESS' | 'CUSTOMER' | 'CUSTOM' } => ({
  id: location.id,
  locationType: location.locationType === 'BUSINESS' ? 'OWNER_BUSINESS' : location.locationType,
});

/**
 * Creates an unpaid Wix booking/cart in the visitor's session and returns Wix's
 * calculated total. A CREATED online booking expires when it is not paid; it does
 * not confirm or block the slot. Keeping the cart identity lets a coupon be
 * validated before checkout without creating a second booking later.
 */
export async function prepareWixBookingCheckout(
  client: WixBrowserClient,
  input: StartWixBookingCheckoutInput
): Promise<WixBookingCheckoutDraft> {
  const slot = input.slotAvailability;
  if (!slot.serviceId || !slot.scheduleId || !slot.localStartDate || !slot.localEndDate) {
    throw new WixBookingCheckoutClientError('We could not confirm this departure. Please choose another time.');
  }

  const revalidated = await wixPost<WixSlotResponse>(client, WIX_TIME_SLOT_GET_URL, {
    serviceId: slot.serviceId,
    localStartDate: slot.localStartDate,
    localEndDate: slot.localEndDate,
    timeZone: input.timeZone,
    location: input.location,
    ...wixCustomerChoicesField(input),
  });
  const liveSlot = revalidated.timeSlot;
  if (!liveSlot?.bookable || !liveSlot.scheduleId) {
    throw new WixBookingCheckoutClientError('That departure is no longer available. Please choose another time.');
  }

  const name = splitPilotName(input.pilotName);
  const customerInfo = {
    firstName: name.firstName,
    lastName: name.lastName,
    email: normalizeWixBookingEmail(input.pilotEmail),
    phone: normalizeWixBookingPhone(input.pilotPhone),
  };
  const formSubmission: Record<string, string> = {
    first_name: customerInfo.firstName,
    last_name: customerInfo.lastName,
    email: customerInfo.email,
    phone: customerInfo.phone,
  };
  if (input.notes?.trim()) formSubmission.add_your_message = input.notes.trim();

  const booking = await wixPost<WixBookingResponse>(client, WIX_CREATE_BOOKING_URL, {
    booking: {
      bookedEntity: {
        slot: {
          serviceId: slot.serviceId,
          scheduleId: liveSlot.scheduleId,
          startDate: wixLocalDateTimeToIso(slot.localStartDate, input.timeZone),
          endDate: wixLocalDateTimeToIso(slot.localEndDate, input.timeZone),
          timezone: input.timeZone,
          // The visitor selected a time, not a particular instructor. Omitting
          // `resource` applies Wix's automatic staff assignment. The availability
          // response also contains the physical simulator-capacity resource; using
          // that resource as an instructor makes Create Booking reject the slot.
          location: createBookingLocation(input.location),
        },
      },
      totalParticipants: 1,
      selectedPaymentOption: paymentOption(input.paymentOptions),
      ...wixBookedAddOnsField(input),
      ...wixBirthdayPricingAdditionalFields(input.birthdayPricingClaim, customerInfo),
    },
    ...(input.birthdayPricingClaim ? {} : { formSubmission }),
    participantNotification: { notifyParticipants: true },
  });
  const bookingId = booking.booking?.id;
  if (!bookingId) throw new WixBookingCheckoutClientError('We could not create the flight reservation. Please try again.');

  const cartAddonIds = wixCartAddonIds(input.addonIds, input);
  const cartId = await createWixCartForBooking(client, bookingId, cartAddonIds);

  // The booking form and the cart are separate Wix business objects. Without
  // this Cart V2 update, the hosted checkout cannot inherit the already
  // supplied customer details and presents an avoidable duplicate form.
  await wixUpdateCartCustomerInfo(client, cartId, {
    ...customerInfo,
    birthDate: input.pilotBirthDate,
  });

  const hasShippableAddon = cartAddonIds.some((addonId) => wixAddonProductIdFor(addonId) !== null);
  if (hasShippableAddon) {
    await patchWixCheckoutShippingContact((req, init) => client.fetchWithAuth(req, init), cartId, {
      firstName: customerInfo.firstName,
      lastName: customerInfo.lastName,
      phone: customerInfo.phone,
    });
  }

  const calculation = await calculateWixCart(client, cartId);
  return { cartId, price: priceFromCalculation(calculation) };
}

async function applyCartDiscountItem<TRes, TMeta, TOut>(input: {
  client: WixBrowserClient; cartId: string; rawCode: string; label: string;
  addAction: Parameters<typeof wixCartUrl>[1]; removeAction: Parameters<typeof wixCartUrl>[1]; removeKey: string;
  buildBody: (code: string) => Record<string, unknown>;
  extractApplied: (res: TRes, code: string) => { id: string; meta: TMeta } | null;
  finalize: (calculation: Awaited<ReturnType<typeof calculateWixCart>>, res: TRes, applied: { id: string; meta: TMeta }) => TOut;
}): Promise<TOut> {
  const code = input.rawCode.trim();
  if (!code) throw new WixBookingCheckoutClientError(`Enter a ${input.label} code before applying it.`);
  let res: TRes;
  try { res = await wixPost<TRes>(input.client, wixCartUrl(input.cartId, input.addAction), input.buildBody(code)); }
  catch (error) {
    if (error instanceof WixBookingCheckoutClientError && error.status === 428) throw error;
    throw new WixBookingCheckoutClientError(`We could not apply this ${input.label}.`, error instanceof WixBookingCheckoutClientError ? error.status : undefined);
  }
  const applied = input.extractApplied(res, code);
  if (!applied) throw new WixBookingCheckoutClientError(`We could not apply this ${input.label}.`);
  try {
    return input.finalize(await calculateWixCart(input.client, input.cartId), res, applied);
  } catch (error) {
    await wixPost(input.client, wixCartUrl(input.cartId, input.removeAction), { [input.removeKey]: applied.id })
      .then(() => calculateWixCart(input.client, input.cartId))
      .catch(() => undefined);
    throw error;
  }
}

/** Applies one native Wix coupon and returns Wix's freshly calculated price. */
export function applyWixCoupon(client: WixBrowserClient, cartId: string, couponCode: string, previousTotalIls?: number): Promise<WixAppliedCoupon> {
  return applyCartDiscountItem<WixCartCouponResponse, null, WixAppliedCoupon>({
    client, cartId, rawCode: couponCode, label: 'coupon',
    addAction: 'add-coupon', removeAction: 'remove-coupon', removeKey: 'couponId',
    buildBody: (code) => ({ coupon: { code } }),
    extractApplied: (coupon, code) => {
      const id = (coupon.cart?.coupons?.find((c) => c.code === code) ?? coupon.cart?.coupons?.[0])?.id ?? coupon.cart?.coupons?.[0]?._id;
      return id ? { id, meta: null } : null;
    },
    finalize: (calculation, coupon, { id: couponId }) => {
      const tcCoupon =
        calculation.cart?.tcAppliedDiscounts?.find((d) => d.coupon?.id === couponId)?.coupon ??
        coupon.cart?.tcAppliedDiscounts?.find((d) => d.coupon?.id === couponId)?.coupon ??
        calculation.cart?.tcAppliedDiscounts?.[0]?.coupon ??
        coupon.cart?.tcAppliedDiscounts?.[0]?.coupon;
      const pct = tcCoupon?.percentage ? Number(tcCoupon.percentage) : NaN;
      const percentageOff = Number.isFinite(pct) && pct > 0 ? pct : undefined;
      return { couponId, price: priceAfterCoupon(calculation, previousTotalIls), ...(percentageOff ? { percentageOff } : {}) };
    },
  });
}

/** Removes an applied coupon, then returns Wix's recalculated original total. */
export async function removeWixCoupon(client: WixBrowserClient, cartId: string, couponId: string): Promise<WixCartPrice> {
  await wixPost<WixCartCouponResponse>(client, wixCartUrl(cartId, 'remove-coupon'), { couponId });
  return priceFromCalculation(await calculateWixCart(client, cartId));
}

/** Applies one Wix-managed Gift Card; raw code never leaves this request path. */
export function applyWixGiftCard(client: WixBrowserClient, cartId: string, giftCardCode: string): Promise<WixAppliedGiftCard> {
  return applyCartDiscountItem<WixCartGiftCardResponse, string, WixAppliedGiftCard>({
    client, cartId, rawCode: giftCardCode, label: 'Gift Card',
    addAction: 'add-gift-card', removeAction: 'remove-gift-card', removeKey: 'giftCardId',
    buildBody: (code) => ({ giftCard: { code } }),
    extractApplied: (giftCard) => {
      const applied = giftCard.cart?.paymentInfo?.giftCards?.at(-1);
      const id = applied?.id ?? applied?._id;
      return id && applied?.obfuscatedCode ? { id, meta: applied.obfuscatedCode } : null;
    },
    finalize: (calculation, _giftCard, { id: giftCardId, meta: obfuscatedCode }) => {
      const price = priceFromCalculation(calculation);
      if (!price.giftCardAppliedIls || price.giftCardAppliedIls <= 0) {
        throw new WixBookingCheckoutClientError('This Gift Card has no available balance for this booking.');
      }
      return { giftCardId, obfuscatedCode, price };
    },
  });
}

/** Removes one native Gift Card from a visitor-owned cart and recalculates it. */
export async function removeWixGiftCard(
  client: WixBrowserClient,
  cartId: string,
  giftCardId: string
): Promise<WixCartPrice> {
  await wixPost<WixCartGiftCardResponse>(client, wixCartUrl(cartId, 'remove-gift-card'), { giftCardId });
  const calculation = await calculateWixCart(client, cartId);
  return priceFromCalculation(calculation);
}

/** Retrieves Cart V2's HTTPS Hosted Checkout URL and inherits the visitor's locale via `lang`. */
export async function getWixBookingCheckoutUrl(
  client: WixBrowserClient,
  cartId: string,
  language?: string
): Promise<{ checkoutUrl: string }> {
  const checkout = await wixPost<WixCheckoutUrlResponse>(client, wixCartUrl(cartId, 'get-checkout-url'), {});
  if (!checkout.checkoutUrl) throw new WixBookingCheckoutClientError('We could not open the checkout page. Please try again.');
  if (!isHttpsCheckoutUrl(checkout.checkoutUrl)) {
    throw new WixBookingCheckoutClientError('We could not open a secure checkout page. Please try again.');
  }
  return { checkoutUrl: withCheckoutLanguage(checkout.checkoutUrl, language) };
}
