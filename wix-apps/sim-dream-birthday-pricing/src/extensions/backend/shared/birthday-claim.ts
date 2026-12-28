export type PromotionKind = 'birthday' | 'loyalty';
export type OffPeakUpgradeId = 'extra_jumpseat' | 'offpeak_plus_30m' | 'offpeak_module';

export interface PackagePricingSpec {
  packageId: string;
  priceIls: number;
  primeTimePriceIls?: number;
  birthdayEligible: boolean;
  birthdayPercent: 0 | 10 | 15;
  loyaltyEligible: boolean;
  allowsAddons: boolean;
}

export const WIX_BOOKINGS_APP_ID = '13d21c63-b5ec-5912-8397-c3a5ddb27a97';
export const WIX_STORES_APP_ID = '215238eb-22a5-4c36-9e7b-e7c08025e04e';

export const SERVICE_PRICING: Readonly<Record<string, PackagePricingSpec>> = {
  '8a4722fd-b7a0-4df0-b01d-b9b81f01bd11': {
    packageId: 'pkg-discovery-30',
    priceIls: 450,
    birthdayEligible: false,
    birthdayPercent: 0,
    loyaltyEligible: true,
    allowsAddons: true,
  },
  '9542239d-9f18-4b89-a892-e47494aae340': {
    packageId: 'pkg-promo-45',
    priceIls: 490,
    birthdayEligible: false,
    birthdayPercent: 0,
    loyaltyEligible: false,
    allowsAddons: true,
  },
  '4d52163a-1985-48cb-bf8c-92535e56e76a': {
    packageId: 'pkg-captain-60',
    priceIls: 690,
    birthdayEligible: true,
    birthdayPercent: 10,
    loyaltyEligible: true,
    allowsAddons: true,
  },
  '97b47c8c-c7a5-4c3c-9596-8e5cf77e9e77': {
    packageId: 'pkg-ultimate-90',
    priceIls: 890,
    birthdayEligible: true,
    birthdayPercent: 15,
    loyaltyEligible: true,
    allowsAddons: true,
  },
  'e5ba4fbc-cf00-43be-9c82-76f2d66242a8': {
    packageId: 'pkg-grand-120',
    priceIls: 1200,
    birthdayEligible: true,
    birthdayPercent: 15,
    loyaltyEligible: true,
    allowsAddons: true,
  },
  '3d282abe-e81b-4978-a84a-7d1df560879e': {
    packageId: 'pkg-pro-60',
    priceIls: 950,
    birthdayEligible: false,
    birthdayPercent: 0,
    loyaltyEligible: true,
    allowsAddons: false,
  },
  '93a46072-aad9-44a5-a58f-5bc207c2a85f': {
    packageId: 'pkg-pro-90',
    priceIls: 1285,
    birthdayEligible: false,
    birthdayPercent: 0,
    loyaltyEligible: true,
    allowsAddons: false,
  },
  '23fa81db-b399-4d4a-b5e9-bd1d0a4ba7bd': {
    packageId: 'pkg-assessment-prep-120',
    priceIls: 1710,
    birthdayEligible: false,
    birthdayPercent: 0,
    loyaltyEligible: true,
    allowsAddons: false,
  },
  '10c00556-7a1e-4b34-b517-2f1f6f762bea': {
    packageId: 'pkg-fear-of-flying-90',
    priceIls: 690,
    birthdayEligible: false,
    birthdayPercent: 0,
    loyaltyEligible: true,
    allowsAddons: false,
  },
  '33a37201-2866-4bb3-9268-882d3b22ff8c': {
    packageId: 'pkg-corporate-crm',
    priceIls: 7900,
    birthdayEligible: false,
    birthdayPercent: 0,
    loyaltyEligible: false,
    allowsAddons: false,
  },
};

export const REDEEM_MIN_ILS = 25;
export const REDEEM_MAX_SINGLE_FLIGHT_ILS = 300;
export const REDEEM_CAP_PEAK_PERCENT = 30;
export const REDEEM_CAP_OFFPEAK_PERCENT = 50;

export const UPGRADE_RETAIL_MIN_ILS: Readonly<Record<OffPeakUpgradeId, { retailMinIls: number; offPeakOnly: boolean }>> = {
  extra_jumpseat: { retailMinIls: 90, offPeakOnly: false },
  offpeak_plus_30m: { retailMinIls: 200, offPeakOnly: true },
  offpeak_module: { retailMinIls: 200, offPeakOnly: true },
};

export const EXTRA_JUMPSEAT_IDS: ReadonlySet<string> = new Set([
  'fc135398-ed27-49e0-9505-3b7efa7f2502', // native Bookings add-on
  '5c873a27-0e54-4736-bccd-9ed7755a23fc', // Stores product
]);

export const OFFPEAK_MODULE_IDS: ReadonlySet<string> = new Set([
  '3f25e6d1-1c6b-4f6a-825e-10daf5603a02', // native Cold & Dark
  '49a2d29f-7415-414b-9ffc-25602c203708', // native Crosswind/IFR
  '4b6bfc32-5adc-4d0a-94e5-6fa177f42c90', // Stores Cold & Dark
  '3de37a09-fb0d-4bc1-91a7-7b887fcd0a76', // Stores Crosswind/IFR
]);

export function servicePricingFor(serviceId: string): PackagePricingSpec | undefined {
  const mapped = SERVICE_PRICING[serviceId];
  if (mapped) return mapped;
  const grand120Id = process.env.WIX_SERVICE_ID_GRAND_120?.trim();
  if (grand120Id && grand120Id === serviceId) {
    return {
      packageId: 'pkg-grand-120',
      priceIls: 1200,
      birthdayEligible: true,
      birthdayPercent: 15,
      loyaltyEligible: true,
      allowsAddons: true,
    };
  }
  return undefined;
}

export function israelSlotContext(
  startDateIso: string | null | undefined
): {
  flightDate: string;
  startTime: string;
  isPrimeTime: boolean;
  isOffPeak: boolean;
  isPromo45Window: boolean;
} | null {
  if (!startDateIso) return null;
  const parsed = new Date(startDateIso);
  if (Number.isNaN(parsed.getTime())) return null;
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: 'Asia/Jerusalem',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
    weekday: 'short',
  }).formatToParts(parsed);
  const get = (type: Intl.DateTimeFormatPartTypes) => parts.find((part) => part.type === type)?.value;
  const year = get('year'), month = get('month'), day = get('day');
  const hour = get('hour'), minute = get('minute'), weekday = get('weekday');
  if (!year || !month || !day || !hour || !minute || !weekday) return null;
  const hourNum = Number(hour);
  const startMinutes = hourNum * 60 + Number(minute);
  const isSunToTue = weekday === 'Sun' || weekday === 'Mon' || weekday === 'Tue';
  return {
    flightDate: `${year}-${month}-${day}`,
    startTime: `${hour}:${minute}`,
    isPrimeTime: weekday === 'Sat' || hourNum >= 18,
    isOffPeak: isSunToTue && hourNum >= 10 && hourNum < 18,
    isPromo45Window: isSunToTue && startMinutes >= 10 * 60 && startMinutes <= 18 * 60,
  };
}

function decodeBase64Url(value: string): Uint8Array | null {
  if (!/^[A-Za-z0-9_-]+$/.test(value)) return null;
  try {
    const padded = value.replaceAll('-', '+').replaceAll('_', '/') + '='.repeat((4 - (value.length % 4)) % 4);
    const binary = atob(padded);
    return Uint8Array.from(binary, (c) => c.charCodeAt(0));
  } catch {
    return null;
  }
}

function copyToArrayBuffer(bytes: Uint8Array): ArrayBuffer {
  const result = new ArrayBuffer(bytes.byteLength);
  new Uint8Array(result).set(bytes);
  return result;
}

function importClaimHmacKey(secret: Uint8Array, usage: KeyUsage): Promise<CryptoKey> {
  return crypto.subtle.importKey('raw', copyToArrayBuffer(secret), { name: 'HMAC', hash: 'SHA-256' }, false, [usage]);
}

export async function hmacSha256Digests(
  secret: string,
  value: string
): Promise<{ hex: string; base64url: string }> {
  const encoder = new TextEncoder();
  const key = await importClaimHmacKey(encoder.encode(secret), 'sign');
  const signature = new Uint8Array(await crypto.subtle.sign('HMAC', key, copyToArrayBuffer(encoder.encode(value))));
  let hex = '';
  let binary = '';
  for (const byte of signature) {
    hex += byte.toString(16).padStart(2, '0');
    binary += String.fromCharCode(byte);
  }
  return { hex, base64url: btoa(binary).replaceAll('+', '-').replaceAll('/', '_').replaceAll('=', '') };
}

export interface ContactDetailsLike {
  email?: string | null;
  phone?: string | null;
}

function contactCandidates(contact: ContactDetailsLike): string[] {
  const candidates = new Set<string>();
  const email = typeof contact.email === 'string' ? contact.email.trim().toLowerCase() : '';
  if (email) {
    candidates.add(email);
    candidates.add(`email:${email}`);
  }
  const digits = typeof contact.phone === 'string' ? contact.phone.replace(/\D/g, '') : '';
  if (digits) {
    const variants = new Set<string>([digits]);
    const no00 = digits.startsWith('00972') && digits.length >= 13 ? digits.slice(2) : digits;
    const israelBody =
      no00.startsWith('9720') && no00.length >= 12 ? no00.slice(4) : no00.startsWith('972') && no00.length >= 11 ? no00.slice(3) : null;
    if (israelBody) {
      variants.add(`972${israelBody}`).add(`0${israelBody}`);
    } else if (digits.startsWith('0') && (digits.length === 9 || digits.length === 10)) {
      variants.add(`972${digits.slice(1)}`);
    }
    for (const v of variants) {
      candidates.add(v).add(`phone:${v}`);
    }
  }
  return [...candidates];
}

export async function contactMatchesIdentityKeys(
  contact: ContactDetailsLike | null | undefined,
  identityKeys: readonly string[] | undefined,
  secret: string
): Promise<boolean> {
  if (!contact || !identityKeys || identityKeys.length === 0) return false;
  const keySet = new Set(identityKeys);
  for (const candidate of contactCandidates(contact)) {
    if (keySet.has(candidate)) return true;
    const { hex, base64url } = await hmacSha256Digests(secret, candidate);
    if (keySet.has(hex) || keySet.has(base64url)) return true;
  }
  return false;
}

export interface VerifiedClaim {
  packageId: string;
  serviceId: string;
  flightDate: string;
  startTime?: string;
  promoKind: PromotionKind;
  discountPercent: number;
  discountIls?: number;
  holdId?: string;
  upgradeId?: OffPeakUpgradeId;
  identityKeys?: readonly string[];
}

function isOffPeakUpgradeId(value: unknown): value is OffPeakUpgradeId {
  return value === 'extra_jumpseat' || value === 'offpeak_plus_30m' || value === 'offpeak_module';
}

export async function verifyClaimToken(
  token: string,
  secret: string,
  options: { allowExpired?: boolean } = {}
): Promise<VerifiedClaim | null> {
  const dotIndex = token.indexOf('.');
  if (dotIndex <= 0) return null;
  const payloadB64 = token.slice(0, dotIndex);
  const sigB64 = token.slice(dotIndex + 1);
  const payloadBytes = decodeBase64Url(payloadB64);
  const sigBytes = decodeBase64Url(sigB64);
  if (!payloadBytes || !sigBytes) return null;

  const secretBytes = new TextEncoder().encode(secret);
  if (secretBytes.byteLength < 32) return null;

  const key = await importClaimHmacKey(secretBytes, 'verify');
  const valid = await crypto.subtle.verify(
    'HMAC',
    key,
    copyToArrayBuffer(sigBytes),
    copyToArrayBuffer(new TextEncoder().encode(payloadB64))
  );
  if (!valid) return null;

  let parsed: Record<string, unknown>;
  try {
    const raw: unknown = JSON.parse(new TextDecoder().decode(payloadBytes));
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
    parsed = raw as Record<string, unknown>;
  } catch {
    return null;
  }
  const nowSeconds = Math.floor(Date.now() / 1_000);
  if (parsed.v !== 1 || typeof parsed.e !== 'number') return null;
  if (!options.allowExpired && parsed.e <= nowSeconds) return null;
  if (typeof parsed.p !== 'string' || typeof parsed.s !== 'string' || typeof parsed.f !== 'string') return null;

  if (parsed.k !== undefined && parsed.k !== 'birthday' && parsed.k !== 'loyalty') return null;
  const promoKind: PromotionKind = parsed.k ?? 'birthday';
  const identityKeys =
    Array.isArray(parsed.i) && parsed.i.every((item): item is string => typeof item === 'string' && item.length > 0)
      ? parsed.i
      : undefined;

  if (promoKind === 'birthday') {
    if (parsed.c !== undefined || parsed.h !== undefined || parsed.u !== undefined || parsed.t !== undefined) return null;
    if (typeof parsed.b !== 'string' || !/^\d{2}-\d{2}$/.test(parsed.b.trim())) return null;
    if (parsed.d !== undefined && parsed.d !== 10 && parsed.d !== 15) return null;
    return {
      packageId: parsed.p, serviceId: parsed.s, flightDate: parsed.f, promoKind: 'birthday',
      discountPercent: parsed.d ?? 15, ...(identityKeys ? { identityKeys } : {}),
    };
  }

  // Option 1 Crew Club fixed-shekel or Burn Path #3 upgrade loyalty claim
  if (typeof parsed.c !== 'number' || !Number.isInteger(parsed.c) || parsed.c < REDEEM_MIN_ILS || parsed.c > 5_000) return null;
  if (parsed.d !== undefined && parsed.d !== 0) return null;
  if (parsed.t !== undefined && (typeof parsed.t !== 'string' || !/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(parsed.t.trim()))) return null;
  if (parsed.h !== undefined && (typeof parsed.h !== 'string' || parsed.h.trim().length === 0)) return null;
  const startTime = typeof parsed.t === 'string' ? parsed.t.trim() : undefined;
  const holdId = typeof parsed.h === 'string' ? parsed.h.trim() : undefined;
  const upgradeId = isOffPeakUpgradeId(parsed.u) ? parsed.u : undefined;
  if (parsed.u !== undefined && !upgradeId) return null;
  return {
    packageId: parsed.p, serviceId: parsed.s, flightDate: parsed.f, promoKind: 'loyalty',
    discountPercent: 0, discountIls: parsed.c,
    ...(startTime ? { startTime } : {}),
    ...(holdId ? { holdId } : {}),
    ...(upgradeId ? { upgradeId } : {}),
    ...(identityKeys ? { identityKeys } : {}),
  };
}

export function applyPercentDiscount(subtotalIls: number, percent: number): number {
  const discountIls = Math.floor((subtotalIls * percent + 50) / 100);
  return Math.max(0, subtotalIls - discountIls);
}

export function calculateLoyaltyDiscountIls(input: {
  spec: PackagePricingSpec;
  basePriceIls: number;
  isOffPeak: boolean;
  claim: VerifiedClaim;
  bookedAddOnIds: readonly string[];
}): number {
  if (!input.spec.loyaltyEligible || input.claim.discountIls === undefined) return 0;

  if (input.claim.upgradeId) {
    const upgrade = UPGRADE_RETAIL_MIN_ILS[input.claim.upgradeId];
    if (!upgrade || !input.spec.allowsAddons) return 0;
    if (upgrade.offPeakOnly && !input.isOffPeak) return 0;
    if (input.claim.upgradeId === 'offpeak_plus_30m' && input.spec.packageId !== 'pkg-ultimate-90') return 0;
    if (input.claim.upgradeId === 'extra_jumpseat' && !input.bookedAddOnIds.some((id) => EXTRA_JUMPSEAT_IDS.has(id))) {
      return 0;
    }
    if (input.claim.upgradeId === 'offpeak_module' && !input.bookedAddOnIds.some((id) => OFFPEAK_MODULE_IDS.has(id))) {
      return 0;
    }
    return Math.min(input.claim.discountIls, upgrade.retailMinIls, input.basePriceIls);
  }

  const capPercent = input.isOffPeak ? REDEEM_CAP_OFFPEAK_PERCENT : REDEEM_CAP_PEAK_PERCENT;
  const orderCapIls = Math.floor((input.basePriceIls * capPercent) / 100);
  const maxAllowed = Math.floor(Math.min(orderCapIls, REDEEM_MAX_SINGLE_FLIGHT_ILS));
  if (maxAllowed < REDEEM_MIN_ILS) return 0;
  return Math.min(input.claim.discountIls, maxAllowed);
}
