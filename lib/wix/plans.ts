import { z } from 'zod';
import {
  findSubscriptionPass,
  subscriptionPassReturnPath,
  type SubscriptionPassId,
} from '@/lib/data/subscription-passes';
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

const WIX_PLANS_CACHE_TTL_MS = 5 * 60 * 1_000;
let cachedWixPlans: { clientId: string; expiresAtMs: number; plans: WixPlan[] } | null = null;

/** Test seam: clears the per-isolate Wix pricing plans cache. */
export function resetWixPlansCacheForTests(): void {
  cachedWixPlans = null;
}

/**
 * List public pricing plans from Wix Plans V3 REST endpoint (5-minute plain-value cache per isolate).
 * Returns empty array if Wix is not configured or in case of error.
 */
export async function listWixPlans(): Promise<WixPlan[]> {
  if (!isWixConfigured()) return [];
  const clientId = getWixClientId() ?? '';
  if (cachedWixPlans && cachedWixPlans.clientId === clientId && Date.now() < cachedWixPlans.expiresAtMs) {
    return cachedWixPlans.plans;
  }
  try {
    const raw = await wixPost<unknown>(
      'https://www.wixapis.com/pricing-plans/v3/plans/query',
      { filter: {} },
      { timeoutMs: UPSTREAM_READ_TIMEOUT_MS }
    );
    const parsed = queryPlansResponseSchema.safeParse(raw);
    const plans = parsed.success ? parsed.data.plans : [];
    if (parsed.success && plans.length > 0) {
      cachedWixPlans = { clientId, expiresAtMs: Date.now() + WIX_PLANS_CACHE_TTL_MS, plans };
    }
    return plans;
  } catch (err) {
    console.warn('[wix:plans] Failed to query Wix plans:', err);
    return [];
  }
}

/**
 * Pure matcher selecting an active, buyable Wix Pricing Plan for a SimDream pass:
 * 1. Exact numeric price match (handles "2750" and "2750.00")
 * 2. Lane-aware session×minutes match (never crosses consumer 5×60 with PRO 5×60)
 */
export function matchLiveWixPlan(
  pass: Pick<
    NonNullable<ReturnType<typeof findSubscriptionPass>>,
    'priceIls' | 'sessions' | 'sessionMinutes' | 'audience'
  >,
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

  const priceMatch = activePlans.find((plan) => {
    const rawAmount = plan.pricingVariants?.[0]?.pricingStrategies?.[0]?.flatRate?.amount;
    if (!rawAmount) return false;
    const parsedAmount = Number(rawAmount);
    return Number.isFinite(parsedAmount) && parsedAmount === pass.priceIls;
  });
  if (priceMatch) return priceMatch;

  const keyPattern = `${pass.sessions}x${pass.sessionMinutes}`;
  const isProPass = pass.audience === 'pro';
  return activePlans.find((plan) => {
    const cleanName = plan.name.toLowerCase().replace(/×/g, 'x').replace(/\s+/g, '');
    const isProPlan = cleanName.includes('pro') || cleanName.includes('interview');
    return cleanName.includes(keyPattern) && isProPlan === isProPass;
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

  const pass = findSubscriptionPass(passId);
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
  const pass = findSubscriptionPass(options.passId);
  const postFlowUrl = pass
    ? `${options.baseUrl}${localizeInternalHref(subscriptionPassReturnPath(pass), language)}`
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
    { client }
  );

  const fullUrl = session?.redirectSession?.fullUrl;
  let secureUrl = false;
  if (fullUrl) {
    try {
      secureUrl = isHttpsCheckoutUrl(fullUrl);
    } catch {
      secureUrl = false;
    }
  }
  if (!fullUrl || !secureUrl) {
    throw new Error('Wix redirects did not return a secure checkout URL.');
  }

  return fullUrl;
}

