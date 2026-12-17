import { SIMULATOR_PACKAGES } from '@/lib/catalog/flight-catalog';
import type { OffPeakUpgradeId } from '@/lib/loyalty/loyalty-rules';
import { birthdayClaimIdentityKeys } from '@/lib/wix/birthday-claim-identity';
import { issuePromotionClaim } from '@/lib/wix/birthday-pricing-claim';
import { wixServiceIdFor } from '@/lib/wix/catalog';
import { WIX_NATIVE_ADDON_ENTRIES } from '@/lib/wix/native-addons';

export const TEST_SECRET = 'simdream-cli-handler-test-secret-0123456789abcdef';
export const CLAIM_FIELD_ID = 'field-simdream-claim';
export const SITE_ORIGIN = 'https://simdream.co.il';
export const DISCOVERY_30_ID = wixServiceIdFor('pkg-discovery-30')!;
export const PROMO_45_ID = wixServiceIdFor('pkg-promo-45')!;
export const CAPTAIN_60_ID = wixServiceIdFor('pkg-captain-60')!;
export const ULTIMATE_90_ID = wixServiceIdFor('pkg-ultimate-90')!;
export const JUMPSEAT_ADDON_ID = WIX_NATIVE_ADDON_ENTRIES['addon-extra-seat'].id;
export const COLD_DARK_ADDON_ID = WIX_NATIVE_ADDON_ENTRIES['addon-cold-dark'].id;
const PILOT_CONTACT = { email: 'pilot@simdream.co.il', phone: '050-123-4567' };

export const BASE_ORDER = {
  id: 'ord-handler-1',
  paymentStatus: 'PAID',
  buyerInfo: { contactId: 'contact-1', memberId: 'member-1' },
  priceSummary: { total: { amount: '690' } },
  lineItems: [{ catalogReference: { catalogItemId: CAPTAIN_60_ID }, quantity: 1, totalPriceAfterTax: { amount: '690' } }],
};

export const mkBookingRecord = (id: string, serviceId: string, claim?: string) => ({
  booking: {
    _id: id,
    bookedEntity: { slot: { serviceId } },
    additionalFields: claim ? [{ _id: CLAIM_FIELD_ID, value: claim }] : [],
  },
});

export const mkPeer = (
  _id: string,
  status: string,
  startDate: string,
  endDate: string,
  claimToken?: string
) => ({
  booking: {
    _id,
    status,
    startDate,
    endDate,
    ...(claimToken ? { additionalFields: [{ _id: CLAIM_FIELD_ID, value: claimToken }] } : {}),
  },
});

export async function mkBirthdayClaim(input: {
  packageId: string;
  serviceId: string;
  discountPercent: 10 | 15;
  flightDate?: string;
  now?: Date;
  ttlSeconds?: number;
}) {
  const identityKeys = await birthdayClaimIdentityKeys(PILOT_CONTACT, TEST_SECRET);
  return issuePromotionClaim({
    promoKind: 'birthday',
    packageId: input.packageId,
    serviceId: input.serviceId,
    flightDate: input.flightDate ?? '2026-12-27',
    birthdayMonth: 12,
    birthdayDay: 25,
    discountPercent: input.discountPercent,
    ...(input.now ? { now: input.now } : {}),
    ...(input.ttlSeconds ? { ttlSeconds: input.ttlSeconds } : {}),
    identityKeys,
    secret: TEST_SECRET,
  });
}

export async function mkLoyaltyClaim(input: {
  packageId: string;
  serviceId: string;
  discountIls: number;
  flightDate?: string;
  holdId?: string;
  upgradeId?: OffPeakUpgradeId;
  now?: Date;
  ttlSeconds?: number;
}) {
  const identityKeys = await birthdayClaimIdentityKeys(PILOT_CONTACT, TEST_SECRET);
  return issuePromotionClaim({
    promoKind: 'loyalty',
    packageId: input.packageId,
    serviceId: input.serviceId,
    flightDate: input.flightDate ?? '2026-12-27',
    discountIls: input.discountIls,
    ...(input.holdId ? { holdId: input.holdId } : {}),
    ...(input.upgradeId ? { upgradeId: input.upgradeId } : {}),
    ...(input.now ? { now: input.now } : {}),
    ...(input.ttlSeconds ? { ttlSeconds: input.ttlSeconds } : {}),
    identityKeys,
    secret: TEST_SECRET,
  });
}

const SERVICE_DURATION_BY_ID: Record<string, number> = Object.fromEntries(
  SIMULATOR_PACKAGES.flatMap((pkg) => {
    const id = wixServiceIdFor(pkg.id);
    return id ? [[id, pkg.durationMinutes]] : [];
  })
);

export function durationForWixServiceId(serviceId: string | undefined): number {
  return (serviceId && SERVICE_DURATION_BY_ID[serviceId]) || 60;
}

export function mkBooking(overrides: Record<string, unknown> = {}) {
  const { slot, claim, additionalFields, ...rest } = overrides;
  return {
    _id: 'booking-current',
    status: 'CREATED',
    bookedEntity: {
      slot: { serviceId: CAPTAIN_60_ID, startDate: CLI_TEST_TIMES.sun1015, ...(slot as Record<string, unknown> | undefined) },
    },
    contactDetails: PILOT_CONTACT,
    additionalFields: additionalFields ?? (typeof claim === 'string' ? [{ _id: CLAIM_FIELD_ID, value: claim }] : []),
    ...rest,
  };
}

export function rasterSlots(
  date: string,
  durationMinutes: number,
  openMin = 9 * 60,
  closeMin = 24 * 60,
  blocked: ReadonlyArray<readonly [number, number]> = []
) {
  const fmt = (m: number) => `${String(Math.floor((m % 1440) / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
  const nextDate = new Date(Date.parse(`${date}T00:00:00Z`) + 86_400_000).toISOString().slice(0, 10);
  const timeSlots: Array<{ localStartDate: string; localEndDate: string; bookable: boolean }> = [];
  for (let start = openMin; start + durationMinutes <= closeMin; start += 5) {
    const end = start + durationMinutes;
    if (blocked.some(([bStart, bEnd]) => start < bEnd && bStart < end)) continue;
    timeSlots.push({
      localStartDate: `${date}T${fmt(start)}:00`,
      localEndDate: `${end >= 1440 ? nextDate : date}T${fmt(end)}:00`,
      bookable: true,
    });
  }
  return { timeSlots };
}

// Winter IST = UTC+2 (2026-12-27 is Sunday, 2026-12-30 is Wednesday)
export const CLI_TEST_TIMES = {
  sun0900: '2026-12-27T07:00:00.000Z',
  sun0930: '2026-12-27T07:30:00.000Z',
  sun1000: '2026-12-27T08:00:00.000Z',
  sun1005: '2026-12-27T08:05:00.000Z',
  sun1015: '2026-12-27T08:15:00.000Z',
  sun1030: '2026-12-27T08:30:00.000Z',
  sun1035: '2026-12-27T08:35:00.000Z',
  sun1045: '2026-12-27T08:45:00.000Z',
  sun1135: '2026-12-27T09:35:00.000Z',
  sun1145: '2026-12-27T09:45:00.000Z',
  sun1215: '2026-12-27T10:15:00.000Z',
  sun1230: '2026-12-27T10:30:00.000Z',
  sun1400: '2026-12-27T12:00:00.000Z',
  sun1630: '2026-12-27T14:30:00.000Z',
  sun1745: '2026-12-27T15:45:00.000Z',
  sun1800: '2026-12-27T16:00:00.000Z',
  sun1815: '2026-12-27T16:15:00.000Z',
  sun1900: '2026-12-27T17:00:00.000Z',
  sun1915: '2026-12-27T17:15:00.000Z',
  sun1930: '2026-12-27T17:30:00.000Z',
  wed1200: '2026-12-30T10:00:00.000Z',
} as const;
