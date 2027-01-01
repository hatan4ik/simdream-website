import 'server-only';

import { cancelResponseBody } from '@/lib/http/timeouts';
import { isSendgridConfiguredNow, isSendgridFallbackConfigured, isWixNativeEmailConfigured } from '@/lib/sendgrid-transport';
import { isWixBirthdayPricingProviderEnabled } from './birthday-pricing-config';
import {
  getWixLoyaltyCliWebhookSecret,
  getWixLoyaltyCronSecret,
  getWixLoyaltyReferralSecret,
  getWixLoyaltyWebhookConfig,
  isWixLoyaltyFlagEnabled,
} from './loyalty-config';
import {
  fetchManagedWixApi,
  getManagedWixAppCredentials,
  getManagedWixAppToken,
  WixManagedAppAuthError,
} from './managed-app-auth';
import { PROMO_LEDGER_COLLECTION_ID } from './promo-traceability-schema';

const WIX_LOYALTY_PROGRAMS_URL = 'https://www.wixapis.com/loyalty-programs/v1/program';
const WIX_LOYALTY_ACCOUNTS_QUERY_URL = 'https://www.wixapis.com/loyalty-accounts/v1/accounts/query';
const WIX_LOYALTY_REWARDS_LIST_URL = 'https://www.wixapis.com/loyalty-rewards/v1/rewards';
const WIX_CONTACTS_QUERY_URL = 'https://www.wixapis.com/contacts/v4/contacts/query';
const WIX_GIFT_CARDS_QUERY_URL = 'https://www.wixapis.com/gift-cards/v1/gift-cards/query';
const WIX_ECOM_ORDERS_SEARCH_URL = 'https://www.wixapis.com/ecom/v1/orders/search';
const WIX_PRICING_PLANS_ORDERS_LIST_URL = 'https://www.wixapis.com/pricing-plans/v2/orders?limit=1';
const WIX_BOOKINGS_READER_QUERY_URL = 'https://www.wixapis.com/_api/bookings-reader/v2/extended-bookings/query';
const WIX_COUPONS_QUERY_URL = 'https://www.wixapis.com/stores/v2/coupons/query';
const WIX_DATA_ITEMS_QUERY_URL = 'https://www.wixapis.com/wix-data/v2/items/query';

interface WixLoyaltyHealthConfig {
  loyaltyEnabled: boolean;
  pricingProviderConfigured: boolean;
  webhookConfigured: boolean;
  cliWebhookSecretConfigured: boolean;
  cronSecretConfigured: boolean;
  referralSecretConfigured: boolean;
  sendgridConfigured: boolean;
  wixNativeEmailConfigured: boolean;
  sendgridFallbackConfigured: boolean;
  managedAppCredsPresent: boolean;
}

interface WixLoyaltyProbeResult {
  ok: boolean;
  status: number | null;
  detail?: string;
}

interface WixLoyaltyProgramProbeResult extends WixLoyaltyProbeResult {
  programStatus?: string;
  programName?: string;
}

interface WixLoyaltyHealthReport {
  ok: boolean;
  checkedAt: string;
  config: WixLoyaltyHealthConfig;
  probes: {
    loyaltyProgram: WixLoyaltyProgramProbeResult;
    loyaltyAccounts: WixLoyaltyProbeResult;
    loyaltyRewards: WixLoyaltyProbeResult;
    contacts: WixLoyaltyProbeResult;
    giftCards: WixLoyaltyProbeResult;
    ecomOrders: WixLoyaltyProbeResult;
    pricingPlans: WixLoyaltyProbeResult;
    bookingsReader: WixLoyaltyProbeResult;
    coupons: WixLoyaltyProbeResult;
    promoLedger: WixLoyaltyProbeResult;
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

const isTransientStatus = (status: number | null): boolean =>
  status === 408 || status === 429 || (status !== null && status >= 500);

async function probeOnce(
  url: string,
  method: 'GET' | 'POST',
  body?: unknown,
  extractOk?: (json: unknown) => Partial<WixLoyaltyProgramProbeResult>
): Promise<WixLoyaltyProgramProbeResult> {
  try {
    const response = await fetchManagedWixApi(url, { method, body, readOnly: true });
    if (!response.ok) {
      await cancelResponseBody(response);
      return { ok: false, status: response.status, detail: `HTTP ${response.status}` };
    }
    if (extractOk) {
      let extra: Partial<WixLoyaltyProgramProbeResult> = {};
      try {
        extra = extractOk(await response.json());
      } catch {
        return { ok: false, status: response.status, detail: 'Malformed probe JSON.' };
      }
      return { ok: true, status: response.status, ...extra };
    }
    await cancelResponseBody(response);
    return { ok: true, status: response.status };
  } catch (error) {
    if (error instanceof WixManagedAppAuthError) {
      if (error.status === 504) return { ok: false, status: 504, detail: 'Upstream read timed out.' };
      if (error.status === 502) return { ok: false, status: 502, detail: 'Upstream request failed.' };
      return { ok: false, status: error.status ?? null, detail: 'Wix OAuth refresh failed.' };
    }
    return { ok: false, status: null, detail: 'Upstream request failed.' };
  }
}

async function probeEndpoint(
  url: string,
  method: 'GET' | 'POST',
  body?: unknown,
  extractOk?: (json: unknown) => Partial<WixLoyaltyProgramProbeResult>
): Promise<WixLoyaltyProgramProbeResult> {
  const first = await probeOnce(url, method, body, extractOk);
  if (first.ok || !isTransientStatus(first.status)) return first;
  return probeOnce(url, method, body, extractOk);
}

function buildUnprobedMatrix(status: number | null, detail: string): WixLoyaltyHealthReport['probes'] {
  const failed: WixLoyaltyProbeResult = { ok: false, status, detail };
  return {
    loyaltyProgram: { ...failed },
    loyaltyAccounts: { ...failed },
    loyaltyRewards: { ...failed },
    contacts: { ...failed },
    giftCards: { ...failed },
    ecomOrders: { ...failed },
    pricingPlans: { ...failed },
    bookingsReader: { ...failed },
    coupons: { ...failed },
    promoLedger: { ...failed },
  };
}

/**
 * Runs a 100% read-only configuration and live Wix upstream capability probe across
 * all ten Crew Club backend surfaces. Never returns tokens, keys, PII, or raw error bodies.
 */
export async function runWixLoyaltyHealthCheck(now = new Date()): Promise<WixLoyaltyHealthReport> {
  const creds = getManagedWixAppCredentials();
  const config: WixLoyaltyHealthConfig = {
    loyaltyEnabled: isWixLoyaltyFlagEnabled(),
    pricingProviderConfigured: isWixBirthdayPricingProviderEnabled(),
    webhookConfigured: getWixLoyaltyWebhookConfig() !== null,
    cliWebhookSecretConfigured: getWixLoyaltyCliWebhookSecret() !== null,
    cronSecretConfigured: getWixLoyaltyCronSecret() !== null,
    referralSecretConfigured: getWixLoyaltyReferralSecret() !== null,
    sendgridConfigured: isSendgridConfiguredNow(),
    wixNativeEmailConfigured: isWixNativeEmailConfigured(),
    sendgridFallbackConfigured: isSendgridFallbackConfigured(),
    managedAppCredsPresent: creds !== null,
  };
  const checkedAt = now.toISOString();

  if (!creds) {
    return { ok: false, checkedAt, config, probes: buildUnprobedMatrix(null, 'Wix managed app credentials missing.') };
  }

  try {
    await getManagedWixAppToken(creds);
  } catch (error) {
    const status = error instanceof WixManagedAppAuthError ? (error.status ?? null) : null;
    const detail = status === 504 ? 'Wix OAuth token read timed out.' : 'Wix OAuth token acquisition failed.';
    return { ok: false, checkedAt, config, probes: buildUnprobedMatrix(status, detail) };
  }

  const [
    loyaltyProgram,
    loyaltyAccounts,
    loyaltyRewards,
    contacts,
    giftCards,
    ecomOrders,
    pricingPlans,
    bookingsReader,
    coupons,
    promoLedger,
  ] = await Promise.all([
    probeEndpoint(WIX_LOYALTY_PROGRAMS_URL, 'GET', undefined, extractLoyaltyProgramInfo),
    probeEndpoint(WIX_LOYALTY_ACCOUNTS_QUERY_URL, 'POST', { query: { paging: { limit: 1 } } }),
    probeEndpoint(WIX_LOYALTY_REWARDS_LIST_URL, 'GET'),
    probeEndpoint(WIX_CONTACTS_QUERY_URL, 'POST', { query: { paging: { limit: 1 } } }),
    probeEndpoint(WIX_GIFT_CARDS_QUERY_URL, 'POST', { query: { cursorPaging: { limit: 1 } } }),
    probeEndpoint(WIX_ECOM_ORDERS_SEARCH_URL, 'POST', { search: { cursorPaging: { limit: 1 } } }),
    probeEndpoint(WIX_PRICING_PLANS_ORDERS_LIST_URL, 'GET'),
    probeEndpoint(WIX_BOOKINGS_READER_QUERY_URL, 'POST', { query: { paging: { limit: 1 } } }),
    probeEndpoint(WIX_COUPONS_QUERY_URL, 'POST', { query: { paging: { limit: 1 } } }),
    probeEndpoint(WIX_DATA_ITEMS_QUERY_URL, 'POST', { dataCollectionId: PROMO_LEDGER_COLLECTION_ID, query: { paging: { limit: 1 } }, consistentRead: true }),
  ]);

  const programActive = Boolean(loyaltyProgram.programStatus && loyaltyProgram.programStatus.toUpperCase() === 'ACTIVE');
  const ok =
    config.loyaltyEnabled &&
    config.managedAppCredsPresent &&
    config.referralSecretConfigured &&
    programActive &&
    loyaltyProgram.ok &&
    loyaltyAccounts.ok &&
    loyaltyRewards.ok &&
    contacts.ok &&
    giftCards.ok &&
    ecomOrders.ok &&
    pricingPlans.ok &&
    bookingsReader.ok &&
    coupons.ok &&
    promoLedger.ok;

  return {
    ok,
    checkedAt,
    config,
    probes: {
      loyaltyProgram,
      loyaltyAccounts,
      loyaltyRewards,
      contacts,
      giftCards,
      ecomOrders,
      pricingPlans,
      bookingsReader,
      coupons,
      promoLedger,
    },
  };
}
