import 'server-only';

import { cancelResponseBody, UPSTREAM_READ_TIMEOUT_MS } from '@/lib/http/timeouts';
import { isSendgridConfiguredNow } from '@/lib/sendgrid-transport';
import { isWixBirthdayPricingProviderEnabled } from './birthday-pricing-config';
import {
  getWixLoyaltyCronSecret,
  getWixLoyaltyReferralSecret,
  getWixLoyaltyWebhookConfig,
  isWixLoyaltyFlagEnabled,
} from './loyalty-config';
import {
  getManagedWixAppCredentials,
  getManagedWixAppToken,
  invalidateManagedWixAppToken,
  WixManagedAppAuthError,
  type ManagedWixAppCredentials,
} from './managed-app-auth';

const WIX_LOYALTY_PROGRAMS_URL = 'https://www.wixapis.com/loyalty-programs/v1/program';
const WIX_LOYALTY_ACCOUNTS_QUERY_URL = 'https://www.wixapis.com/loyalty-accounts/v1/accounts/query';
const WIX_GIFT_CARDS_QUERY_URL = 'https://www.wixapis.com/gift-cards/v1/gift-cards/query';
const WIX_ECOM_ORDERS_SEARCH_URL = 'https://www.wixapis.com/ecom/v1/orders/search';
const WIX_PRICING_PLANS_ORDERS_LIST_URL = 'https://www.wixapis.com/pricing-plans/v2/orders?limit=1';
const WIX_BOOKINGS_READER_QUERY_URL = 'https://www.wixapis.com/_api/bookings-reader/v2/extended-bookings/query';

export interface WixLoyaltyHealthConfig {
  loyaltyEnabled: boolean;
  pricingProviderConfigured: boolean;
  webhookConfigured: boolean;
  cronSecretConfigured: boolean;
  referralSecretConfigured: boolean;
  sendgridConfigured: boolean;
  managedAppCredsPresent: boolean;
}

export interface WixLoyaltyProbeResult {
  ok: boolean;
  status: number | null;
  detail?: string;
}

export interface WixLoyaltyProgramProbeResult extends WixLoyaltyProbeResult {
  programStatus?: string;
  programName?: string;
}

export interface WixLoyaltyHealthReport {
  ok: boolean;
  checkedAt: string;
  config: WixLoyaltyHealthConfig;
  probes: {
    loyaltyProgram: WixLoyaltyProgramProbeResult;
    loyaltyAccounts: WixLoyaltyProbeResult;
    giftCards: WixLoyaltyProbeResult;
    ecomOrders: WixLoyaltyProbeResult;
    pricingPlans: WixLoyaltyProbeResult;
    bookingsReader: WixLoyaltyProbeResult;
  };
}

function extractLoyaltyProgramInfo(json: unknown): Partial<WixLoyaltyProgramProbeResult> {
  if (!json || typeof json !== 'object') return {};
  const record = json as Record<string, unknown>;
  const candidate =
    (record.loyaltyProgram && typeof record.loyaltyProgram === 'object'
      ? (record.loyaltyProgram as Record<string, unknown>)
      : null) ??
    (record.program && typeof record.program === 'object' ? (record.program as Record<string, unknown>) : null) ??
    (Array.isArray(record.programs) && record.programs[0] && typeof record.programs[0] === 'object'
      ? (record.programs[0] as Record<string, unknown>)
      : null) ??
    record;
  const rawStatus = typeof candidate.status === 'string' ? candidate.status.trim() : '';
  const rawName = typeof candidate.name === 'string' ? candidate.name.trim() : '';
  return {
    ...(rawStatus && rawStatus.length <= 64 ? { programStatus: rawStatus } : {}),
    ...(rawName && rawName.length <= 120 ? { programName: rawName } : {}),
  };
}

async function probeEndpoint(
  creds: ManagedWixAppCredentials,
  initialToken: string,
  url: string,
  method: 'GET' | 'POST',
  body?: unknown,
  extractOk?: (json: unknown) => Partial<WixLoyaltyProgramProbeResult>
): Promise<WixLoyaltyProgramProbeResult> {
  const execute = (token: string) =>
    fetch(url, {
      method,
      headers: {
        Authorization: token,
        ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
      },
      ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
      signal: AbortSignal.timeout(UPSTREAM_READ_TIMEOUT_MS),
    });

  try {
    let response = await execute(initialToken);
    if (response.status === 401) {
      await cancelResponseBody(response);
      invalidateManagedWixAppToken();
      const refreshedToken = await getManagedWixAppToken(creds, true);
      response = await execute(refreshedToken);
    }
    if (!response.ok) {
      await cancelResponseBody(response);
      return { ok: false, status: response.status, detail: `HTTP ${response.status}` };
    }
    if (extractOk) {
      let extra: Partial<WixLoyaltyProgramProbeResult> = {};
      try {
        extra = extractOk(await response.json());
      } catch {
        // Malformed or empty JSON body on optional metadata extraction; keep HTTP status result.
      }
      return { ok: true, status: response.status, ...extra };
    }
    await cancelResponseBody(response);
    return { ok: true, status: response.status };
  } catch (error) {
    if (error instanceof WixManagedAppAuthError) {
      return { ok: false, status: error.status ?? null, detail: 'Wix OAuth refresh failed.' };
    }
    if (error instanceof DOMException && error.name === 'TimeoutError') {
      return { ok: false, status: 504, detail: 'Upstream read timed out.' };
    }
    return { ok: false, status: null, detail: 'Upstream request failed.' };
  }
}

function buildUnprobedMatrix(status: number | null, detail: string): WixLoyaltyHealthReport['probes'] {
  const failed: WixLoyaltyProbeResult = { ok: false, status, detail };
  return {
    loyaltyProgram: { ...failed },
    loyaltyAccounts: { ...failed },
    giftCards: { ...failed },
    ecomOrders: { ...failed },
    pricingPlans: { ...failed },
    bookingsReader: { ...failed },
  };
}

/**
 * Runs a 100% read-only configuration and live Wix upstream capability probe across
 * all six Crew Club backend surfaces. Never returns tokens, keys, PII, or raw error bodies.
 */
export async function runWixLoyaltyHealthCheck(now = new Date()): Promise<WixLoyaltyHealthReport> {
  const creds = getManagedWixAppCredentials();
  const config: WixLoyaltyHealthConfig = {
    loyaltyEnabled: isWixLoyaltyFlagEnabled(),
    pricingProviderConfigured: isWixBirthdayPricingProviderEnabled(),
    webhookConfigured: getWixLoyaltyWebhookConfig() !== null,
    cronSecretConfigured: getWixLoyaltyCronSecret() !== null,
    referralSecretConfigured: getWixLoyaltyReferralSecret() !== null,
    sendgridConfigured: isSendgridConfiguredNow(),
    managedAppCredsPresent: creds !== null,
  };
  const checkedAt = now.toISOString();

  if (!creds) {
    return {
      ok: false,
      checkedAt,
      config,
      probes: buildUnprobedMatrix(null, 'Wix managed app credentials missing.'),
    };
  }

  let token: string;
  try {
    token = await getManagedWixAppToken(creds);
  } catch (error) {
    const status = error instanceof WixManagedAppAuthError ? (error.status ?? null) : null;
    const detail =
      error instanceof DOMException && error.name === 'TimeoutError'
        ? 'Wix OAuth token read timed out.'
        : 'Wix OAuth token acquisition failed.';
    return {
      ok: false,
      checkedAt,
      config,
      probes: buildUnprobedMatrix(status, detail),
    };
  }

  const [loyaltyProgram, loyaltyAccounts, giftCards, ecomOrders, pricingPlans, bookingsReader] = await Promise.all([
    probeEndpoint(creds, token, WIX_LOYALTY_PROGRAMS_URL, 'GET', undefined, extractLoyaltyProgramInfo),
    probeEndpoint(creds, token, WIX_LOYALTY_ACCOUNTS_QUERY_URL, 'POST', { query: { paging: { limit: 1 } } }),
    probeEndpoint(creds, token, WIX_GIFT_CARDS_QUERY_URL, 'POST', { query: { cursorPaging: { limit: 1 } } }),
    probeEndpoint(creds, token, WIX_ECOM_ORDERS_SEARCH_URL, 'POST', { search: { cursorPaging: { limit: 1 } } }),
    probeEndpoint(creds, token, WIX_PRICING_PLANS_ORDERS_LIST_URL, 'GET'),
    probeEndpoint(creds, token, WIX_BOOKINGS_READER_QUERY_URL, 'POST', { query: { paging: { limit: 1 } } }),
  ]);

  const programActive =
    !loyaltyProgram.programStatus || loyaltyProgram.programStatus.toUpperCase() === 'ACTIVE';
  const ok =
    config.loyaltyEnabled &&
    config.managedAppCredsPresent &&
    programActive &&
    loyaltyProgram.ok &&
    loyaltyAccounts.ok &&
    giftCards.ok &&
    ecomOrders.ok &&
    pricingPlans.ok &&
    bookingsReader.ok;

  return {
    ok,
    checkedAt,
    config,
    probes: {
      loyaltyProgram,
      loyaltyAccounts,
      giftCards,
      ecomOrders,
      pricingPlans,
      bookingsReader,
    },
  };
}
