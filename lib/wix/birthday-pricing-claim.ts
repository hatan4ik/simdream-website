import { base64url } from 'jose';
import { z } from 'zod';
import { REDEEM_MIN_ILS, type OffPeakUpgradeId } from '@/lib/loyalty/loyalty-rules';
import { importHmacKey, signHmacSha256, verifyHmacSha256 } from '@/lib/security/web-crypto';

export type PromotionKind = 'birthday' | 'loyalty';
export type PromotionDiscountPercent = 0 | 10 | 15;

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
interface WixBirthdayPricingClaimPayload {
  v: 1;
  p: string;
  s: string;
  f: string;
  t?: string;
  b?: string;
  e: number;
  k?: PromotionKind;
  d?: PromotionDiscountPercent;
  c?: number;
  h?: string;
  u?: OffPeakUpgradeId;
  i?: readonly string[];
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

/** Both birthday claims (default) and fixed-shekel loyalty claims must carry identity keys. */
export type IssuePromotionClaimInput =
  | (PromotionClaimFields & { promoKind?: 'birthday'; identityKeys: readonly string[] })
  | (PromotionClaimFields & {
      promoKind: 'loyalty';
      startTime?: string;
      discountIls: number;
      holdId?: string;
      upgradeId?: OffPeakUpgradeId;
      identityKeys: readonly string[];
      discountPercent?: 0;
    });

export interface VerifiedPromotionClaim {
  v: 1;
  packageId: string;
  serviceId: string;
  flightDate: string;
  startTime?: string;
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

const promoKindSchema = z.enum(['birthday', 'loyalty']);
const upgradeIdSchema = z.enum(['extra_jumpseat', 'offpeak_plus_30m', 'offpeak_module']);
const discountPercentSchema = z.union([z.literal(0), z.literal(10), z.literal(15)]);

function isValidBirthdayDiscount(discount: PromotionDiscountPercent): boolean {
  return discount === 10 || discount === 15;
}

const payloadSchema = z
  .object({
    v: z.literal(1),
    p: z.string().min(1).max(128),
    s: z.string().uuid(),
    f: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    t: z.string().regex(/^(?:[01]\d|2[0-3]):[0-5]\d$/).optional(),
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
    if (kind === 'loyalty') {
      if (data.c === undefined) {
        ctx.addIssue({ code: 'custom', message: 'Loyalty claim requires a fixed-shekel discount.' });
        return;
      }
      if (data.d !== undefined && data.d !== 0) {
        ctx.addIssue({ code: 'custom', message: 'Fixed-shekel loyalty claim cannot also carry a percent discount.' });
      }
      if (!data.i || data.i.length === 0) {
        ctx.addIssue({ code: 'custom', message: 'Fixed-shekel loyalty claim requires identity keys.' });
      }
      return;
    }
    if (data.c !== undefined || data.h !== undefined || data.u !== undefined || data.t !== undefined) {
      ctx.addIssue({ code: 'custom', message: 'Fixed-shekel loyalty fields are only valid on loyalty claims.' });
      return;
    }
    if (!data.b) {
      ctx.addIssue({ code: 'custom', message: 'Birthday claim requires month-day.' });
    }
    const discount: PromotionDiscountPercent = data.d ?? 15;
    if (!isValidBirthdayDiscount(discount)) {
      ctx.addIssue({ code: 'custom', message: 'Invalid discount percent for birthday claim.' });
    }
  });

function assertSecret(secret: string): void {
  if (new TextEncoder().encode(secret).byteLength < MINIMUM_SECRET_BYTES) {
    throw new Error('Wix birthday claim signing is not configured securely.');
  }
}

export function encodeBase64Url(bytes: Uint8Array): string {
  return base64url.encode(bytes);
}

export function decodeBase64Url(value: string): Uint8Array | null {
  if (!/^[A-Za-z0-9_-]+$/.test(value)) return null;
  try {
    return base64url.decode(value);
  } catch {
    return null;
  }
}

function hmacKey(secret: string): Promise<CryptoKey> {
  assertSecret(secret);
  return importHmacKey(secret, ['sign', 'verify']);
}

function monthDay(month: number, day: number): string {
  return `${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

function resolveBirthdayDiscount(provided?: PromotionDiscountPercent): PromotionDiscountPercent {
  const discount = provided ?? 15;
  if (!isValidBirthdayDiscount(discount)) {
    throw new RangeError(`Discount ${discount}% is not valid for promotion kind "birthday".`);
  }
  return discount;
}

/** Creates a compact `payload.signature` HMAC token suitable for a Wix short-text booking-form field. */
export async function issuePromotionClaim(input: IssuePromotionClaimInput): Promise<string> {
  const ttlSeconds = input.ttlSeconds ?? DEFAULT_CLAIM_TTL_SECONDS;
  if (!Number.isSafeInteger(ttlSeconds) || ttlSeconds < 1 || ttlSeconds > 3_600) {
    throw new RangeError('Wix promotion claim TTL must be from 1 to 3600 seconds.');
  }
  const promoKind: PromotionKind = input.promoKind ?? 'birthday';
  if (promoKind !== 'birthday' && promoKind !== 'loyalty') {
    throw new RangeError(`Unsupported promotion kind "${String(promoKind)}".`);
  }
  const nowSeconds = Math.floor((input.now ?? new Date()).getTime() / 1_000);
  const normalizedIdentityKeys = input.identityKeys?.filter((key) => key.length > 0);
  if (!normalizedIdentityKeys || normalizedIdentityKeys.length === 0) {
    throw new RangeError(`${promoKind === 'loyalty' ? 'Fixed-shekel loyalty' : 'Birthday'} promotion claim must be bound to the pilot contact (identityKeys).`);
  }

  let payload: WixBirthdayPricingClaimPayload;
  if (promoKind === 'loyalty') {
    const discountIls = 'discountIls' in input ? input.discountIls : undefined;
    if (typeof discountIls !== 'number' || !Number.isSafeInteger(discountIls) || discountIls < REDEEM_MIN_ILS || discountIls > MAX_LOYALTY_DISCOUNT_ILS) {
      throw new RangeError(`Loyalty discountIls must be an integer from ${REDEEM_MIN_ILS} to ${MAX_LOYALTY_DISCOUNT_ILS}.`);
    }
    if (input.discountPercent !== undefined && input.discountPercent !== 0) {
      throw new RangeError('Fixed-shekel loyalty promotion claim cannot specify a non-zero discountPercent.');
    }
    const startTime = 'startTime' in input ? input.startTime?.trim() : undefined;
    const holdId = 'holdId' in input ? input.holdId?.trim() : undefined;
    const upgradeId = 'upgradeId' in input ? input.upgradeId : undefined;
    payload = {
      v: 1,
      p: input.packageId,
      s: input.serviceId,
      f: input.flightDate,
      ...(startTime ? { t: startTime } : {}),
      e: nowSeconds + ttlSeconds,
      k: 'loyalty',
      c: discountIls,
      ...(holdId ? { h: holdId } : {}),
      ...(upgradeId ? { u: upgradeId } : {}),
      i: normalizedIdentityKeys,
    };
  } else {
    const discountPercent = resolveBirthdayDiscount(input.discountPercent);
    if (input.birthdayMonth === undefined || input.birthdayDay === undefined) {
      throw new RangeError('Birthday promotion claim requires birthdayMonth and birthdayDay.');
    }
    payload = {
      v: 1,
      p: input.packageId,
      s: input.serviceId,
      f: input.flightDate,
      b: monthDay(input.birthdayMonth, input.birthdayDay),
      e: nowSeconds + ttlSeconds,
      ...(discountPercent !== 15 ? { d: discountPercent } : {}),
      i: normalizedIdentityKeys,
    };
  }

  const parsed = payloadSchema.parse(payload);
  const encoded = encodeBase64Url(new TextEncoder().encode(JSON.stringify(parsed)));
  const signature = await signHmacSha256(await hmacKey(input.secret), encoded);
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

  const verified = await verifyHmacSha256(await hmacKey(secret), signature, encodedPayload);
  if (!verified) return null;

  let payload: WixBirthdayPricingClaimPayload;
  try {
    payload = payloadSchema.parse(JSON.parse(new TextDecoder().decode(payloadBytes)));
  } catch {
    return null;
  }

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
    ...(payload.t ? { startTime: payload.t } : {}),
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

/** Verifies a promotion claim (`birthday` or fixed-shekel `loyalty`) and normalizes its fields. */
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
