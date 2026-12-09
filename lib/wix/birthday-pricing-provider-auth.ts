import 'server-only';

import { importSPKI, jwtVerify, type JWTPayload } from 'jose';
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
/** Tolerance for minor clock skew between Wix's signing servers and the Edge/Node runtime. */
const CLOCK_SKEW_SECONDS = 30;
const MAX_CACHED_SPKI_KEYS = 8;
/** Plain non-I/O WebCrypto key cache (safe across requests in `workerd`; never stores rejected promises). */
const spkiKeyCache = new Map<string, CryptoKey>();

export async function importCachedWixSpkiKey(pem: string): Promise<CryptoKey> {
  const cached = spkiKeyCache.get(pem);
  if (cached) return cached;
  const key = await importSPKI(pem, 'RS256');
  if (spkiKeyCache.size >= MAX_CACHED_SPKI_KEYS) {
    const oldest = spkiKeyCache.keys().next().value;
    if (oldest !== undefined) spkiKeyCache.delete(oldest);
  }
  spkiKeyCache.set(pem, key);
  return key;
}

async function verifiedWixServicePluginPayload(
  compactJwt: string,
  config: WixBirthdayPricingProviderConfig,
  now: Date = new Date()
): Promise<JWTPayload | null> {
  try {
    const publicKey = await importCachedWixSpkiKey(config.providerPublicKey);
    const { payload } = await jwtVerify(compactJwt, publicKey, {
      algorithms: ['RS256'],
      audience: config.providerAppId,
      issuer: 'wix.com',
      currentDate: now,
      clockTolerance: CLOCK_SKEW_SECONDS,
    });
    return isCurrentWixEnvelope(payload, now) ? payload : null;
  } catch {
    return null;
  }
}

export async function verifiedWixBirthdayPricingBooking(
  compactJwt: string,
  config: WixBirthdayPricingProviderConfig,
  now: Date = new Date()
): Promise<WixPricingProviderBooking | null> {
  const payload = await verifiedWixServicePluginPayload(compactJwt, config, now);
  return payload ? wixPluginBooking(payload) : null;
}

export async function verifiedWixEcomValidationRequest(
  compactJwt: string,
  config: WixBirthdayPricingProviderConfig,
  now: Date = new Date()
): Promise<WixEcomValidationRequest | null> {
  const payload = await verifiedWixServicePluginPayload(compactJwt, config, now);
  if (!payload || !isRecord(payload.data) || !isRecord(payload.data.request)) {
    return null;
  }
  return payload.data.request as WixEcomValidationRequest;
}

function isCurrentWixEnvelope(payload: JWTPayload, now: Date): boolean {
  const nowSeconds = Math.floor(now.getTime() / 1_000);
  return (
    typeof payload.iat === 'number' &&
    Number.isFinite(payload.iat) &&
    payload.iat <= nowSeconds + CLOCK_SKEW_SECONDS &&
    typeof payload.exp === 'number' &&
    Number.isFinite(payload.exp) &&
    payload.exp > nowSeconds - CLOCK_SKEW_SECONDS
  );
}

function wixPluginBooking(payload: JWTPayload): WixPricingProviderBooking | null {
  if (!isRecord(payload.data) || !isRecord(payload.data.request) || !isRecord(payload.data.request.booking)) {
    return null;
  }
  // The price calculator validates the service, date and claim again. This
  // narrow shape merely avoids trusting an arbitrary decoded JWT object.
  return payload.data.request.booking as WixPricingProviderBooking;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}
