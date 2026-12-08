import 'server-only';

import { z } from 'zod';
import { UPSTREAM_READ_TIMEOUT_MS } from '@/lib/http/timeouts';
import {
  getManagedWixAppCredentials,
  getManagedWixAppToken,
  invalidateManagedWixAppToken,
} from './managed-app-auth';

const WIX_REFERRING_CUSTOMERS_URL = 'https://www.wixapis.com/referral-customers/v1/referring-customers';
const WIX_REFERRED_FRIENDS_URL = 'https://www.wixapis.com/referral_friends/v1/referred-friends';
const WIX_NATIVE_REFERRAL_CODE_RE = /^[A-Za-z0-9]{12}$/;

export interface WixReferringCustomer {
  id: string;
  contactId: string;
  referralCode: string;
}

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

function formatBearerHeader(token: string): string {
  const trimmed = token.trim();
  return /^Bearer\s+/i.test(trimmed) ? trimmed : `Bearer ${trimmed}`;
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
  forceRefresh = false
): Promise<Response | null> {
  const creds = getManagedWixAppCredentials();
  if (!creds) return null;
  let token: string;
  try {
    token = await getManagedWixAppToken(creds, forceRefresh);
  } catch {
    return null;
  }
  let response: Response;
  try {
    response = await fetch(url, {
      method,
      headers: { Authorization: token, ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}) },
      ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
      signal: AbortSignal.timeout(UPSTREAM_READ_TIMEOUT_MS),
    });
  } catch {
    return null;
  }
  if (response.status === 401 && !forceRefresh) {
    invalidateManagedWixAppToken();
    return callManagedReferralProgramApi(method, url, body, true);
  }
  return response;
}

/**
 * Returns or creates a Wix Referral Program V1 referring customer for `contactId`.
 * Returns `null` on missing credentials or non-critical upstream errors so callers can fall back cleanly.
 */
export async function getOrCreateWixReferringCustomer(contactId: string): Promise<WixReferringCustomer | null> {
  const trimmed = contactId.trim();
  if (!trimmed) return null;
  const response = await callManagedReferralProgramApi('POST', WIX_REFERRING_CUSTOMERS_URL, { contactId: trimmed });
  if (!response || !response.ok) return null;
  try {
    return parseReferringCustomer(await response.json());
  } catch {
    return null;
  }
}

/**
 * Resolves a native 12-character Wix Referral Program V1 referral code to its referring customer.
 * Validates `/^[A-Za-z0-9]{12}$/` before hitting Wix.
 */
export async function lookupWixReferringCustomerByCode(referralCode: string): Promise<WixReferringCustomer | null> {
  const trimmed = referralCode.trim();
  if (!WIX_NATIVE_REFERRAL_CODE_RE.test(trimmed)) return null;
  const response = await callManagedReferralProgramApi(
    'GET',
    `${WIX_REFERRING_CUSTOMERS_URL}/code/${encodeURIComponent(trimmed)}`
  );
  if (!response || !response.ok) return null;
  try {
    return parseReferringCustomer(await response.json());
  } catch {
    return null;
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
    return response.ok;
  } catch {
    return false;
  }
}
