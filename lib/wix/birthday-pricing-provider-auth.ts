import 'server-only';

import { importSPKI, jwtVerify, type JWTPayload } from 'jose';
import { createTtlCache } from '@/lib/cache/ttl-cache';
import type { WixEcomValidationRequest } from './birthday-coupon-validation';
import type { WixBirthdayPricingProviderConfig, WixPricingProviderBooking } from './birthday-pricing-server';

/**
 * Verifies the signed service-plugin envelope before pricing or validation code
 * sees a request. Wix sends the compact JWT as the complete text/plain body.
 *
 * The issuer, audience, `iat`, and `exp` checks mirror Wix's external service
 * plugin requirements. Do not accept a decoded JSON body here: that would turn
 * a public route into a price-changing or validation-bypassing endpoint.
 */
const CLOCK_SKEW_SECONDS = 30;
/** Plain non-I/O WebCrypto key cache (safe across requests in `workerd`; never stores rejected promises). */
const spkiKeyCache = createTtlCache<string, CryptoKey>({ maxEntries: 8, ttlMs: Infinity });

/** Shared RS256 JWT verifier for Wix Service Plugins and Wix Webhooks V2 (`wix.com` issuer + `iat`/`exp` window). */
export async function verifyWixRs256Jwt(
  compactJwt: string,
  config: { publicKey: string; appId: string },
  now: Date = new Date()
): Promise<JWTPayload | null> {
  const trimmed = compactJwt.trim();
  if (!trimmed) return null;
  try {
    const publicKey = await spkiKeyCache.getOrLoad(config.publicKey, () => importSPKI(config.publicKey, 'RS256'));
    const { payload } = await jwtVerify(trimmed, publicKey, {
      algorithms: ['RS256'],
      audience: config.appId,
      issuer: 'wix.com',
      currentDate: now,
      clockTolerance: CLOCK_SKEW_SECONDS,
    });
    const nowSeconds = Math.floor(now.getTime() / 1_000);
    const validWindow =
      typeof payload.iat === 'number' &&
      Number.isFinite(payload.iat) &&
      payload.iat <= nowSeconds + CLOCK_SKEW_SECONDS &&
      typeof payload.exp === 'number' &&
      Number.isFinite(payload.exp) &&
      payload.exp > nowSeconds - CLOCK_SKEW_SECONDS;
    return validWindow ? payload : null;
  } catch {
    return null;
  }
}

export async function verifiedWixBirthdayPricingBooking(
  compactJwt: string,
  config: WixBirthdayPricingProviderConfig,
  now: Date = new Date()
): Promise<WixPricingProviderBooking | null> {
  const payload = await verifyWixRs256Jwt(compactJwt, { publicKey: config.providerPublicKey, appId: config.providerAppId }, now);
  if (!payload || !isRecord(payload.data) || !isRecord(payload.data.request) || !isRecord(payload.data.request.booking)) {
    return null;
  }
  return payload.data.request.booking as WixPricingProviderBooking;
}

export async function verifiedWixEcomValidationRequest(
  compactJwt: string,
  config: WixBirthdayPricingProviderConfig,
  now: Date = new Date()
): Promise<WixEcomValidationRequest | null> {
  const payload = await verifyWixRs256Jwt(compactJwt, { publicKey: config.providerPublicKey, appId: config.providerAppId }, now);
  if (!payload || !isRecord(payload.data) || !isRecord(payload.data.request)) {
    return null;
  }
  return payload.data.request as WixEcomValidationRequest;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}
