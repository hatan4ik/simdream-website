import 'server-only';

import { z } from 'zod';

export const WINGMAN_REFERRAL_CODE_PREFIX = 'CREW-REF-';
const MINIMUM_SECRET_BYTES = 32;

const referralPayloadSchema = z
  .object({
    v: z.literal(1),
    c: z.string().trim().min(1).max(128),
    m: z.string().trim().min(1).max(128),
  })
  .strict();

export interface IssueWingmanReferralCodeInput {
  contactId: string;
  memberId: string;
  secret: string;
}

export interface VerifiedWingmanReferralCode {
  contactId: string;
  memberId: string;
}

function copyToArrayBuffer(bytes: Uint8Array): ArrayBuffer {
  const result = new ArrayBuffer(bytes.byteLength);
  new Uint8Array(result).set(bytes);
  return result;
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

async function importHmacKey(secret: string): Promise<CryptoKey | null> {
  const bytes = new TextEncoder().encode(secret);
  if (bytes.byteLength < MINIMUM_SECRET_BYTES) return null;
  return crypto.subtle.importKey(
    'raw',
    copyToArrayBuffer(bytes),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign', 'verify']
  );
}

/**
 * Mints a compact Web Crypto HMAC-SHA-256 signed Wingman referral code:
 * `CREW-REF-<base64urlPayload>.<base64urlSig>` carrying `{ v: 1, c: contactId, m: memberId }`.
 */
export async function issueWingmanReferralCode(input: IssueWingmanReferralCodeInput): Promise<string> {
  const key = await importHmacKey(input.secret);
  if (!key) {
    throw new Error('Wingman referral signing secret must be at least 32 UTF-8 bytes.');
  }
  const parsed = referralPayloadSchema.parse({
    v: 1,
    c: input.contactId.trim(),
    m: input.memberId.trim(),
  });
  const encodedPayload = encodeBase64Url(new TextEncoder().encode(JSON.stringify(parsed)));
  const signature = new Uint8Array(
    await crypto.subtle.sign('HMAC', key, copyToArrayBuffer(new TextEncoder().encode(encodedPayload)))
  );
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

  const key = await importHmacKey(secret);
  if (!key) return null;

  const token = trimmed.slice(WINGMAN_REFERRAL_CODE_PREFIX.length);
  const [encodedPayload, encodedSignature, ...rest] = token.split('.');
  if (!encodedPayload || !encodedSignature || rest.length > 0) return null;

  const payloadBytes = decodeBase64Url(encodedPayload);
  const signatureBytes = decodeBase64Url(encodedSignature);
  if (!payloadBytes || !signatureBytes) return null;

  const verified = await crypto.subtle.verify(
    'HMAC',
    key,
    copyToArrayBuffer(signatureBytes),
    copyToArrayBuffer(new TextEncoder().encode(encodedPayload))
  );
  if (!verified) return null;

  try {
    const parsed = referralPayloadSchema.safeParse(JSON.parse(new TextDecoder().decode(payloadBytes)));
    if (!parsed.success) return null;
    return { contactId: parsed.data.c, memberId: parsed.data.m };
  } catch {
    return null;
  }
}
