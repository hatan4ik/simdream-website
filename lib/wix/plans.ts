import { z } from 'zod';
import { createTtlCache } from '@/lib/cache/ttl-cache';
import {
  findSubscriptionPassMeta,
  subscriptionPassMetaReturnPath,
  type SubscriptionPassId,
  type SubscriptionPassMeta,
} from '@/lib/data/subscription-passes-meta';
import { UPSTREAM_READ_TIMEOUT_MS } from '@/lib/http/timeouts';
import { isHttpsCheckoutUrl } from './cart-v2-shared';
import { createWixClient, wixPost } from './client';
import { getWixClientId, isWixConfigured } from './config';
import { WIX_PLAN_IDS, wixPlanIdFor } from './catalog';
import { WIX_REDIRECT_SESSION_URL, type WixRedirectSessionResponse } from './member-rest';
import { PRIMARY_WIX_LANGUAGE, localizeInternalHref } from '@/lib/i18n/locale-routing';
import type { Language } from '@/lib/i18n/translations';

export { WIX_PLAN_IDS, wixPlanIdFor };

const wixPricingStrategySchema = z
  .object({
    flatRate: z
      .object({
        amount: z.string().optional(),
      })
      .optional(),
  })
  .loose();

const wixPricingVariantSchema = z
  .object({
    id: z.string().optional(),
    name: z.string().optional(),
    pricingStrategies: z.array(wixPricingStrategySchema).optional(),
  })
  .loose();

export const wixPlanSchema = z
  .object({
    id: z.string().optional(),
    _id: z.string().optional(),
    name: z.string(),
    status: z.string().optional(),
    visibility: z.string().optional(),
    buyable: z.boolean().optional(),
    pricingVariants: z.array(wixPricingVariantSchema).optional(),
  })
  .loose();

export type WixPlan = z.infer<typeof wixPlanSchema>;

const queryPlansResponseSchema = z
  .object({
    plans: z.array(wixPlanSchema).default([]),
  })
  .loose();

const wixPlansCache = createTtlCache<string, WixPlan[]>({ maxEntries: 4, ttlMs: 5 * 60 * 1_000 });

/** Test seam: clears the per-isolate Wix pricing plans cache. */
export function resetWixPlansCacheForTests(): void {
  wixPlansCache.clear();
}

/**
 * List public pricing plans from Wix Plans V3 REST endpoint (5-minute plain-value cache per isolate).
 * Returns empty array if Wix is not configured or in case of error.
 */
export async function listWixPlans(): Promise<WixPlan[]> {
  if (!isWixConfigured()) return [];
  const clientId = getWixClientId() ?? '';
  try {
    return await wixPlansCache.getOrLoad(
      clientId,
      async () => {
        const raw = await wixPost<unknown>(
          'https://www.wixapis.com/pricing-plans/v3/plans/query',
          { filter: {} },
          { timeoutMs: UPSTREAM_READ_TIMEOUT_MS }
        );
        const parsed = queryPlansResponseSchema.safeParse(raw);
        return parsed.success ? parsed.data.plans : [];
      },
      { shouldCache: (plans) => plans.length > 0 }
    );
  } catch (err) {
    console.warn('[wix:plans] Failed to query Wix plans:', err);
    return [];
  }
}

function isProWixPlanName(cleanName: string): boolean {
  return cleanName.includes('pro') || cleanName.includes('interview') || cleanName.includes('מיוני');
}

function isWorldTourWixPlanName(cleanName: string): boolean {
  return (
    cleanName.includes('80days') ||
    cleanName.includes('aroundtheworld') ||
    cleanName.includes('worldtour') ||
    cleanName.includes('80יום') ||
    cleanName.includes('מסביבלעולם')
  );
}

/** Returns true when a Wix Pricing Plan name matches the same lane (`pro`, `world_tour`, or standard consumer) as `pass`. */
export function isSameWixPlanLane(
  pass: Pick<SubscriptionPassMeta, 'audience'> & Partial<Pick<SubscriptionPassMeta, 'id' | 'trackTheme'>>,
  planName: string
): boolean {
  const cleanName = planName.toLowerCase().replace(/×/g, 'x').replace(/\s+/g, '');
  const isProPass = pass.audience === 'pro';
  const isWorldTourPass = pass.trackTheme === 'world_tour' || pass.id?.startsWith('world-tour-') === true;
  return isProWixPlanName(cleanName) === isProPass && isWorldTourWixPlanName(cleanName) === isWorldTourPass;
}

/**
 * Pure matcher selecting an active, buyable Wix Pricing Plan for a SimDream pass:
 * 1. Exact expectedPlanId match
 * 2. Lane-aware exact numeric price match (handles "2750" and "2750.00"; separates PRO, World Tour, and standard consumer tracks)
 * 3. Lane-aware session×minutes match (never crosses consumer 5×60 with PRO 5×60 or standard 10×60 with World Tour 10×60)
 */
export function matchLiveWixPlan(
  pass: Pick<SubscriptionPassMeta, 'priceIls' | 'sessions' | 'sessionMinutes' | 'audience'> &
    Partial<Pick<SubscriptionPassMeta, 'id' | 'trackTheme'>>,
  plans: readonly WixPlan[],
  expectedPlanId?: string | null
): WixPlan | undefined {
  const activePlans = plans.filter(
    (plan) => plan.buyable !== false && (!plan.status || plan.status.toUpperCase() === 'ACTIVE')
  );
  if (activePlans.length === 0) return undefined;

  if (expectedPlanId) {
    const byId = activePlans.find((plan) => (plan._id ?? plan.id) === expectedPlanId);
    if (byId) return byId;
  }

  const sameLane = (plan: WixPlan) => isSameWixPlanLane(pass, plan.name);

  const priceMatch = activePlans.find((plan) => {
    if (!sameLane(plan)) return false;
    const rawAmount = plan.pricingVariants?.[0]?.pricingStrategies?.[0]?.flatRate?.amount;
    if (!rawAmount) return false;
    const parsedAmount = Number(rawAmount);
    return Number.isFinite(parsedAmount) && parsedAmount === pass.priceIls;
  });
  if (priceMatch) return priceMatch;

  const keyPattern = `${pass.sessions}x${pass.sessionMinutes}`;
  return activePlans.find((plan) => {
    if (!sameLane(plan)) return false;
    const cleanName = plan.name.toLowerCase().replace(/×/g, 'x').replace(/\s+/g, '');
    return cleanName.includes(keyPattern);
  });
}

/**
 * Resolve a Wix plan ID for a given SimDream subscription pass.
 * Priority:
 * 1. Static / env-mapped WIX_PLAN_IDS
 * 2. Dynamic lookup from live Wix plans matching pass price or title
 */
export async function resolveWixPlanId(passId: SubscriptionPassId): Promise<string | null> {
  const staticId = wixPlanIdFor(passId);
  if (staticId) return staticId;

  const pass = findSubscriptionPassMeta(passId);
  if (!pass) return null;

  const matched = matchLiveWixPlan(pass, await listWixPlans());
  return matched?._id || matched?.id || null;
}

export interface PlanCheckoutOptions {
  planId: string;
  baseUrl: string;
  passId?: string;
  /** ISO 639 language sent to Wix-managed checkout through the documented redirect-session preference. */
  language?: Language;
}

/**
 * Generate a Wix-hosted checkout redirect URL for a pricing plan order.
 */
export async function createPlanCheckoutUrl(options: PlanCheckoutOptions): Promise<string> {
  const client = createWixClient();
  const language = options.language ?? PRIMARY_WIX_LANGUAGE;
  const thankYouUrl = `${options.baseUrl}${localizeInternalHref('/subscriptions/thank-you', language)}`;
  const pass = findSubscriptionPassMeta(options.passId);
  const postFlowUrl = pass
    ? `${options.baseUrl}${localizeInternalHref(subscriptionPassMetaReturnPath(pass), language)}`
    : `${options.baseUrl}${localizeInternalHref('/subscriptions', language)}`;

  const session = await wixPost<WixRedirectSessionResponse>(
    WIX_REDIRECT_SESSION_URL,
    {
      paidPlansCheckout: {
        planId: options.planId,
      },
      callbacks: {
        postFlowUrl,
        thankYouPageUrl: thankYouUrl,
      },
      preferences: {
        // Wix documents `lang` on redirect sessions as the supported way to
        // localize its managed checkout pages.
        additionalQueryParameters: { lang: language },
      },
    },
    { client, timeoutMs: 15_000 }
  );

  const fullUrl = session?.redirectSession?.fullUrl;
  if (!isHttpsCheckoutUrl(fullUrl)) {
    throw new Error('Wix redirects did not return a secure checkout URL.');
  }

  return fullUrl;
}

