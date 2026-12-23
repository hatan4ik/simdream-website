import 'server-only';

import { z } from 'zod';
import { hmacSha256Hex, importHmacKey, signHmacSha256, verifyHmacSha256 } from '@/lib/security/web-crypto';
import { decodeBase64Url, encodeBase64Url } from './birthday-pricing-claim';

export const WINGMAN_REFERRAL_CODE_PREFIX = 'CREW-REF-';
const MINIMUM_SECRET_BYTES = 32;

const referralPayloadSchema = z
  .object({
    v: z.literal(1),
    c: z.string().trim().min(1).max(128),
    m: z.string().trim().min(1).max(128),
  })
  .strict();

interface IssueWingmanReferralCodeInput {
  contactId: string;
  memberId: string;
  secret: string;
}

interface VerifiedWingmanReferralCode {
  contactId: string;
  memberId: string;
}

async function importReferralHmacKey(secret: string): Promise<CryptoKey | null> {
  if (new TextEncoder().encode(secret).byteLength < MINIMUM_SECRET_BYTES) return null;
  return importHmacKey(secret, ['sign', 'verify']);
}

/**
 * Mints a compact Web Crypto HMAC-SHA-256 signed Wingman referral code:
 * `CREW-REF-<base64urlPayload>.<base64urlSig>` carrying `{ v: 1, c: contactId, m: memberId }`.
 */
export async function issueWingmanReferralCode(input: IssueWingmanReferralCodeInput): Promise<string> {
  const key = await importReferralHmacKey(input.secret);
  if (!key) {
    throw new Error('Wingman referral signing secret must be at least 32 UTF-8 bytes.');
  }
  const parsed = referralPayloadSchema.parse({
    v: 1,
    c: input.contactId.trim(),
    m: input.memberId.trim(),
  });
  const encodedPayload = encodeBase64Url(new TextEncoder().encode(JSON.stringify(parsed)));
  const signature = await signHmacSha256(key, encodedPayload);
  return `${WINGMAN_REFERRAL_CODE_PREFIX}${encodedPayload}.${encodeBase64Url(signature)}`;
}

/**
 * Verifies a compact Wingman referral code's HMAC-SHA-256 signature and schema.
 * Returns null for any malformed, tampered, or unrecognized code without leaking why.
 */
export async function verifyWingmanReferralCode(
  code: string,
  secret: string
): Promise<VerifiedWingmanReferralCode | null> {
  const trimmed = code.trim();
  if (!trimmed.startsWith(WINGMAN_REFERRAL_CODE_PREFIX)) return null;

  const key = await importReferralHmacKey(secret);
  if (!key) return null;

  const token = trimmed.slice(WINGMAN_REFERRAL_CODE_PREFIX.length);
  const [encodedPayload, encodedSignature, ...rest] = token.split('.');
  if (!encodedPayload || !encodedSignature || rest.length > 0) return null;

  const payloadBytes = decodeBase64Url(encodedPayload);
  const signatureBytes = decodeBase64Url(encodedSignature);
  if (!payloadBytes || !signatureBytes) return null;

  const verified = await verifyHmacSha256(key, signatureBytes, encodedPayload);
  if (!verified) return null;

  try {
    const parsed = referralPayloadSchema.safeParse(JSON.parse(new TextDecoder().decode(payloadBytes)));
    if (!parsed.success) return null;
    return { contactId: parsed.data.c, memberId: parsed.data.m };
  } catch {
    return null;
  }
}

/** Derives a keyed HMAC-SHA-256 Wingman friend coupon code (`WINGMAN-<12-HEX>`, 20 chars exact). */
export async function deriveWingmanCouponCode(canonicalFriendEmail: string, secret: string): Promise<string> {
  const hex = await hmacSha256Hex(secret, `wingman-coupon:${canonicalFriendEmail}`);
  return `WINGMAN-${hex.slice(0, 12).toUpperCase()}`;
}
