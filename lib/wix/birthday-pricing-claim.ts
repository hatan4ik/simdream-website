import { z } from 'zod';
import { getBirthdayDiscountPercent } from '@/lib/discounts/birthday';
import { REDEEM_MIN_ILS, type OffPeakUpgradeId } from '@/lib/loyalty/loyalty-rules';

export type PromotionKind = 'birthday' | 'loyalty' | 'prepaid';
export type PromotionDiscountPercent = 0 | 5 | 7 | 10 | 15;

/**
 * Opaque, short-lived proof that this browser completed promotion checks.
 *
 * Wix Bookings needs a custom booking-form field to hand contextual data to a
 * pricing provider. We deliberately never place a full birth date in that
 * field. Instead the Next.js server validates it once, drops the year, and
 * signs this narrow claim. The provider can then bind it to the Wix service,
 * selected flight date, and the customer's identity keys (required on every new
 * birthday claim) before returning a price.
 */
export interface WixBirthdayPricingClaimPayload {
  v: 1;
  p: string;
  s: string;
  f: string;
  b?: string;
  e: number;
  k?: PromotionKind;
  d?: PromotionDiscountPercent;
  c?: number;
  h?: string;
  u?: OffPeakUpgradeId;
  i?: readonly string[];
}

export interface CreateWixBirthdayPricingClaimInput {
  packageId: string;
  serviceId: string;
  flightDate: string;
  birthdayMonth: number;
  birthdayDay: number;
  discountPercent?: PromotionDiscountPercent;
  secret: string;
  now?: Date;
  /** Ten minutes is enough to create the visitor cart, without leaving a reusable promotion token around. */
  ttlSeconds?: number;
  /**
   * Required: the pilot contact's keys (`birthdayClaimIdentityKeys()`), at least one non-empty. A
   * birthday claim without them would price anyone's booking, so the issuer refuses to mint one.
   */
  identityKeys: readonly string[];
}

interface PromotionClaimFields {
  packageId: string;
  serviceId: string;
  flightDate: string;
  discountPercent?: PromotionDiscountPercent;
  birthdayMonth?: number;
  birthdayDay?: number;
  secret: string;
  now?: Date;
  /** Ten minutes is enough to create the visitor cart, without leaving a reusable promotion token around. */
  ttlSeconds?: number;
}

/** A birthday claim (the default kind) and fixed-shekel loyalty claims must carry identity keys. */
export type IssuePromotionClaimInput =
  | (PromotionClaimFields & { promoKind?: 'birthday'; identityKeys: readonly string[] })
  | (PromotionClaimFields & {
      promoKind: 'loyalty';
      discountIls: number;
      holdId?: string;
      upgradeId?: OffPeakUpgradeId;
      identityKeys: readonly string[];
      discountPercent?: 0;
    })
  | (PromotionClaimFields & {
      promoKind: 'loyalty' | 'prepaid';
      discountIls?: undefined;
      holdId?: undefined;
      upgradeId?: undefined;
      identityKeys?: readonly string[];
    });

export interface VerifiedPromotionClaim {
  v: 1;
  packageId: string;
  serviceId: string;
  flightDate: string;
  expiresAt: number;
  promoKind: PromotionKind;
  discountPercent: PromotionDiscountPercent;
  discountIls?: number;
  holdId?: string;
  upgradeId?: OffPeakUpgradeId;
  birthdayMonthDay?: string;
  identityKeys?: readonly string[];
}

const DEFAULT_CLAIM_TTL_SECONDS = 10 * 60;
const MINIMUM_SECRET_BYTES = 32;
const MAX_LOYALTY_DISCOUNT_ILS = 5_000;

const promoKindSchema = z.enum(['birthday', 'loyalty', 'prepaid']);
const upgradeIdSchema = z.enum(['extra_jumpseat', 'offpeak_plus_30m', 'offpeak_module']);
const discountPercentSchema = z.union([z.literal(0), z.literal(5), z.literal(7), z.literal(10), z.literal(15)]);

function isValidPromoDiscount(kind: PromotionKind, discount: PromotionDiscountPercent): boolean {
  if (kind === 'birthday') return discount === 10 || discount === 15;
  if (kind === 'prepaid') return discount === 0;
  return discount === 5 || discount === 7 || discount === 10;
}

const payloadSchema = z
  .object({
    v: z.literal(1),
    p: z.string().min(1).max(128),
    s: z.string().uuid(),
    f: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    b: z.string().regex(/^\d{2}-\d{2}$/).optional(),
    e: z.number().int().positive(),
    k: promoKindSchema.optional(),
    d: discountPercentSchema.optional(),
    c: z.number().int().min(REDEEM_MIN_ILS).max(MAX_LOYALTY_DISCOUNT_ILS).optional(),
    h: z.string().min(1).max(64).optional(),
    u: upgradeIdSchema.optional(),
    i: z.array(z.string().min(1).max(128)).min(1).max(10).optional(),
  })
  .strict()
  .superRefine((data, ctx) => {
    const kind: PromotionKind = data.k ?? 'birthday';
    if (kind !== 'loyalty' && (data.c !== undefined || data.h !== undefined || data.u !== undefined)) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, message: 'Fixed-shekel loyalty fields are only valid on loyalty claims.' });
      return;
    }
    if (kind === 'loyalty') {
      if (data.c !== undefined) {
        if (data.d !== undefined && data.d !== 0) {
          ctx.addIssue({ code: z.ZodIssueCode.custom, message: 'Fixed-shekel loyalty claim cannot also carry a percent discount.' });
        }
        if (!data.i || data.i.length === 0) {
          ctx.addIssue({ code: z.ZodIssueCode.custom, message: 'Fixed-shekel loyalty claim requires identity keys.' });
        }
        return;
      }
      if (data.u !== undefined) {
        ctx.addIssue({ code: z.ZodIssueCode.custom, message: 'Off-peak upgrade claim requires fixed-shekel discount and identity keys.' });
        return;
      }
      if (data.d === undefined || !isValidPromoDiscount('loyalty', data.d)) {
        ctx.addIssue({ code: z.ZodIssueCode.custom, message: 'Invalid discount percent for promotion kind.' });
      }
      return;
    }
    const discount: PromotionDiscountPercent = data.d ?? (kind === 'birthday' ? 15 : 0);
    if (kind === 'birthday' && !data.b) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, message: 'Birthday claim requires month-day.' });
    }
    if (!isValidPromoDiscount(kind, discount)) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, message: 'Invalid discount percent for promotion kind.' });
    }
  });

function requireSecret(secret: string): Uint8Array {
  const bytes = new TextEncoder().encode(secret);
  if (bytes.byteLength < MINIMUM_SECRET_BYTES) {
    throw new Error('Wix birthday claim signing is not configured securely.');
  }
  return bytes;
}

function encodeBase64Url(bytes: Uint8Array): string {
  let binary = '';
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replaceAll('+', '-').replaceAll('/', '_').replaceAll('=', '');
}

function decodeBase64Url(value: string): Uint8Array | null {
  if (!/^[A-Za-z0-9_-]+$/.test(value)) return null;
  try {
    const padded = value.replaceAll('-', '+').replaceAll('_', '/') + '='.repeat((4 - (value.length % 4)) % 4);
    const binary = atob(padded);
    return Uint8Array.from(binary, (character) => character.charCodeAt(0));
  } catch {
    return null;
  }
}

async function hmacKey(secret: string): Promise<CryptoKey> {
  return crypto.subtle.importKey('raw', copyToArrayBuffer(requireSecret(secret)), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign', 'verify']);
}

/** DOM crypto typings require a concrete ArrayBuffer, not a possibly shared backing store. */
function copyToArrayBuffer(bytes: Uint8Array): ArrayBuffer {
  const result = new ArrayBuffer(bytes.byteLength);
  new Uint8Array(result).set(bytes);
  return result;
}

function monthDay(month: number, day: number): string {
  return `${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

function resolveDefaultDiscount(kind: PromotionKind, provided?: PromotionDiscountPercent): PromotionDiscountPercent {
  if (provided !== undefined) {
    if (!isValidPromoDiscount(kind, provided)) {
      throw new RangeError(`Discount ${provided}% is not valid for promotion kind "${kind}".`);
    }
    return provided;
  }
  if (kind === 'birthday') return provided ?? 15;
  if (kind === 'prepaid') return 0;
  throw new RangeError('Loyalty promotion claim requires an explicit discountPercent (5, 7, or 10).');
}

/** Creates a compact `payload.signature` HMAC token suitable for a Wix short-text booking-form field. */
export async function issuePromotionClaim(input: IssuePromotionClaimInput): Promise<string> {
  const ttlSeconds = input.ttlSeconds ?? DEFAULT_CLAIM_TTL_SECONDS;
  if (!Number.isSafeInteger(ttlSeconds) || ttlSeconds < 1 || ttlSeconds > 3_600) {
    throw new RangeError('Wix promotion claim TTL must be from 1 to 3600 seconds.');
  }
  const promoKind: PromotionKind = input.promoKind ?? 'birthday';
  const nowSeconds = Math.floor((input.now ?? new Date()).getTime() / 1_000);
  const normalizedIdentityKeys = input.identityKeys?.filter((key) => key.length > 0);
  const isFixedShekelLoyalty = promoKind === 'loyalty' && 'discountIls' in input && input.discountIls !== undefined;

  let payload: WixBirthdayPricingClaimPayload;
  if (isFixedShekelLoyalty) {
    const discountIls = input.discountIls;
    if (!Number.isSafeInteger(discountIls) || discountIls < REDEEM_MIN_ILS || discountIls > MAX_LOYALTY_DISCOUNT_ILS) {
      throw new RangeError(`Loyalty discountIls must be an integer from ${REDEEM_MIN_ILS} to ${MAX_LOYALTY_DISCOUNT_ILS}.`);
    }
    if (input.discountPercent !== undefined && input.discountPercent !== 0) {
      throw new RangeError('Fixed-shekel loyalty promotion claim cannot specify a non-zero discountPercent.');
    }
    if (!normalizedIdentityKeys || normalizedIdentityKeys.length === 0) {
      throw new RangeError('Fixed-shekel loyalty promotion claim must be bound to the pilot contact (identityKeys).');
    }
    const holdId = input.holdId?.trim();
    const upgradeId = input.upgradeId;
    payload = {
      v: 1,
      p: input.packageId,
      s: input.serviceId,
      f: input.flightDate,
      e: nowSeconds + ttlSeconds,
      k: 'loyalty',
      c: discountIls,
      ...(holdId ? { h: holdId } : {}),
      ...(upgradeId ? { u: upgradeId } : {}),
      i: normalizedIdentityKeys,
    };
  } else {
    const discountPercent = resolveDefaultDiscount(promoKind, input.discountPercent);
    let b: string | undefined;
    if (promoKind === 'birthday') {
      if (input.birthdayMonth === undefined || input.birthdayDay === undefined) {
        throw new RangeError('Birthday promotion claim requires birthdayMonth and birthdayDay.');
      }
      // Checked at run time too, for callers the types do not reach: an unbound claim is transferable.
      if (!normalizedIdentityKeys || normalizedIdentityKeys.length === 0) {
        throw new RangeError('Birthday promotion claim must be bound to the pilot contact (identityKeys).');
      }
      b = monthDay(input.birthdayMonth, input.birthdayDay);
    }

    payload = {
      v: 1,
      p: input.packageId,
      s: input.serviceId,
      f: input.flightDate,
      ...(b ? { b } : {}),
      e: nowSeconds + ttlSeconds,
      ...(promoKind !== 'birthday' || discountPercent !== 15
        ? { ...(promoKind !== 'birthday' ? { k: promoKind } : {}), d: discountPercent }
        : {}),
      ...(normalizedIdentityKeys && normalizedIdentityKeys.length > 0 ? { i: normalizedIdentityKeys } : {}),
    };
  }

  const parsed = payloadSchema.parse(payload);
  const encoded = encodeBase64Url(new TextEncoder().encode(JSON.stringify(parsed)));
  const signature = new Uint8Array(
    await crypto.subtle.sign('HMAC', await hmacKey(input.secret), copyToArrayBuffer(new TextEncoder().encode(encoded)))
  );
  return `${encoded}.${encodeBase64Url(signature)}`;
}

/** Returns null for a malformed, expired or tampered claim without leaking why to a caller. */
async function verifyRawClaim(
  token: string,
  secret: string,
  now: Date = new Date(),
  enforceExpiry = true
): Promise<WixBirthdayPricingClaimPayload | null> {
  const [encodedPayload, encodedSignature, ...rest] = token.split('.');
  if (!encodedPayload || !encodedSignature || rest.length > 0) return null;
  const payloadBytes = decodeBase64Url(encodedPayload);
  const signature = decodeBase64Url(encodedSignature);
  if (!payloadBytes || !signature) return null;

  let payload: WixBirthdayPricingClaimPayload;
  try {
    payload = payloadSchema.parse(JSON.parse(new TextDecoder().decode(payloadBytes)));
  } catch {
    return null;
  }

  const verified = await crypto.subtle.verify(
    'HMAC',
    await hmacKey(secret),
    copyToArrayBuffer(signature),
    copyToArrayBuffer(new TextEncoder().encode(encodedPayload))
  );
  if (!verified) return null;
  if (enforceExpiry && payload.e <= Math.floor(now.getTime() / 1_000)) return null;
  return payload;
}

function normalizeVerifiedClaim(payload: WixBirthdayPricingClaimPayload): VerifiedPromotionClaim {
  const promoKind: PromotionKind = payload.k ?? 'birthday';
  const discountPercent: PromotionDiscountPercent =
    payload.d ?? (promoKind === 'birthday' ? 15 : 0);
  return {
    v: 1,
    packageId: payload.p,
    serviceId: payload.s,
    flightDate: payload.f,
    expiresAt: payload.e,
    promoKind,
    discountPercent,
    ...(payload.c !== undefined ? { discountIls: payload.c } : {}),
    ...(payload.h ? { holdId: payload.h } : {}),
    ...(payload.u ? { upgradeId: payload.u } : {}),
    ...(payload.b ? { birthdayMonthDay: payload.b } : {}),
    ...(payload.i ? { identityKeys: payload.i } : {}),
  };
}

/** Verifies any promotion claim (`birthday`, `loyalty`, or `prepaid`) and normalizes its fields. */
export async function verifyPromotionClaim(
  token: string,
  secret: string,
  now: Date = new Date()
): Promise<VerifiedPromotionClaim | null> {
  const payload = await verifyRawClaim(token, secret, now, true);
  return payload ? normalizeVerifiedClaim(payload) : null;
}

/**
 * Verifies a promotion claim's schema and HMAC signature without enforcing the 10-minute
 * checkout TTL, so post-payment order webhooks can still inspect claims when PayPlus clears
 * after the checkout claim window.
 */
export async function verifyPromotionClaimForSettlement(
  token: string,
  secret: string
): Promise<VerifiedPromotionClaim | null> {
  const payload = await verifyRawClaim(token, secret, new Date(), false);
  return payload ? normalizeVerifiedClaim(payload) : null;
}

/** Backwards-compatible birthday claim issuer. */
export async function createWixBirthdayPricingClaim(input: CreateWixBirthdayPricingClaimInput): Promise<string> {
  const defaultPercent = (getBirthdayDiscountPercent(input.packageId) || 15) as PromotionDiscountPercent;
  return issuePromotionClaim({
    ...input,
    promoKind: 'birthday',
    discountPercent: input.discountPercent ?? defaultPercent,
  });
}

/** Backwards-compatible birthday claim verifier. */
export async function verifyWixBirthdayPricingClaim(
  token: string,
  secret: string,
  now: Date = new Date()
): Promise<WixBirthdayPricingClaimPayload | null> {
  return verifyRawClaim(token, secret, now);
}
