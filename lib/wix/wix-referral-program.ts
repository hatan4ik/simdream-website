import 'server-only';

import { z } from 'zod';
import { cancelResponseBody, UPSTREAM_READ_TIMEOUT_MS } from '@/lib/http/timeouts';
import { fetchManagedWixApi, formatBearerHeader } from './managed-app-auth';

const WIX_REFERRING_CUSTOMERS_URL = 'https://www.wixapis.com/referral-customers/v1/referring-customers';
const WIX_REFERRED_FRIENDS_URL = 'https://www.wixapis.com/referral_friends/v1/referred-friends';
const WIX_NATIVE_REFERRAL_CODE_RE = /^[A-Za-z0-9]{12}$/;

export interface WixReferringCustomer {
  id: string;
  contactId: string;
  referralCode: string;
}

export class WixReferralProgramError extends Error {
  constructor(message: string, readonly status?: number) {
    super(message);
    this.name = 'WixReferralProgramError';
  }
}

const onReferralProgramError = (status: number, message: string) => new WixReferralProgramError(message, status);

const referringCustomerSchema = z
  .object({
    id: z.string().min(1),
    contactId: z.string().min(1),
    referralCode: z.string().min(1),
  })
  .loose();

const referringCustomerEnvelopeSchema = z
  .object({
    referringCustomer: referringCustomerSchema.optional(),
  })
  .loose();

export function isWixNativeReferralCode(referralCode: string): boolean {
  return WIX_NATIVE_REFERRAL_CODE_RE.test(referralCode.trim());
}

function parseReferringCustomer(raw: unknown): WixReferringCustomer | null {
  const wrapped = referringCustomerEnvelopeSchema.safeParse(raw);
  const candidate = wrapped.success && wrapped.data.referringCustomer
    ? wrapped.data.referringCustomer
    : referringCustomerSchema.safeParse(raw).data;
  if (!candidate) return null;
  const id = candidate.id.trim();
  const contactId = candidate.contactId.trim();
  const referralCode = candidate.referralCode.trim();
  return id && contactId && referralCode ? { id, contactId, referralCode } : null;
}

async function callManagedReferralProgramApi(
  method: 'GET' | 'POST',
  url: string,
  body?: unknown,
  readOnly = method === 'GET'
): Promise<Response | null> {
  try {
    return await fetchManagedWixApi(url, { method, body, readOnly });
  } catch {
    return null;
  }
}

/**
 * Returns or creates a Wix Referral Program V1 referring customer for `contactId`.
 * Returns `null` on missing credentials or non-critical upstream errors so callers can fall back cleanly.
 */
export async function getOrCreateWixReferringCustomer(contactId: string): Promise<WixReferringCustomer | null> {
  const trimmed = contactId.trim();
  if (!trimmed) return null;
  const response = await callManagedReferralProgramApi('POST', WIX_REFERRING_CUSTOMERS_URL, { contactId: trimmed }, false);
  if (!response) return null;
  if (!response.ok) {
    await cancelResponseBody(response);
    return null;
  }
  try {
    return parseReferringCustomer(await response.json());
  } catch {
    return null;
  }
}

/**
 * Resolves a native 12-character Wix Referral Program V1 referral code to its referring customer.
 * Validates `/^[A-Za-z0-9]{12}$/` before hitting Wix; returns `null` only on invalid format or HTTP 404,
 * and rethrows `WixReferralProgramError` on 5xx/403/network/timeout outages so callers fail closed (503).
 */
export async function lookupWixReferringCustomerByCode(referralCode: string): Promise<WixReferringCustomer | null> {
  const trimmed = referralCode.trim();
  if (!WIX_NATIVE_REFERRAL_CODE_RE.test(trimmed)) return null;
  const response = await fetchManagedWixApi(
    `${WIX_REFERRING_CUSTOMERS_URL}/code/${encodeURIComponent(trimmed)}`,
    { method: 'GET', readOnly: true, onError: onReferralProgramError }
  );
  if (response.status === 404) {
    await cancelResponseBody(response);
    return null;
  }
  if (!response.ok) {
    await cancelResponseBody(response);
    throw new WixReferralProgramError(`Wix Referral Program lookup returned HTTP ${response.status}.`, response.status);
  }
  try {
    return parseReferringCustomer(await response.json());
  } catch {
    throw new WixReferralProgramError('Wix Referral Program lookup returned a malformed payload.', 502);
  }
}

/**
 * Best-effort registration of an authenticated site member as a Wix Referral Program V1
 * ReferredFriend so Wix Dashboard tracks the referral attribution.
 */
export async function registerWixReferredFriend(memberAccessToken: string, referralCode: string): Promise<boolean> {
  const token = memberAccessToken.trim();
  const trimmedCode = referralCode.trim();
  if (!token || !WIX_NATIVE_REFERRAL_CODE_RE.test(trimmedCode)) return false;
  try {
    const response = await fetch(WIX_REFERRED_FRIENDS_URL, {
      method: 'POST',
      headers: {
        Authorization: formatBearerHeader(token),
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ referralCode: trimmedCode }),
      signal: AbortSignal.timeout(UPSTREAM_READ_TIMEOUT_MS),
    });
    const ok = response.ok;
    await cancelResponseBody(response);
    return ok;
  } catch {
    return false;
  }
}
