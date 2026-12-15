/**
 * Read-only Wix Headless cutover preflight.
 *
 * It verifies the public visitor connection, SimDream-to-Wix Bookings catalog
 * parity and Pricing Plans resolvability. It never creates, changes or deletes
 * a Wix record, never prints credentials, and never enables a checkout path.
 * It also prints which component binds Wix bookings to the local scheduling
 * grid, worked out from the environment alone.
 *
 * Usage:
 *   npm run wix:readiness
 *   npm run wix:smoke        (runs with --slots to also inspect tomorrow's 60m slots)
 */
import { loadWixLocalEnv } from './wix-env';

const includeSlots = process.argv.includes('--slots');

const PLAN_ENV_KEYS = [
  'WIX_PLAN_ID_FOUNDATIONS_5X60',
  'WIX_PLAN_ID_ADVANCED_5X90',
  'WIX_PLAN_ID_ATPL_10X60',
  'WIX_PLAN_ID_AIRLINE_10X90',
  'WIX_PLAN_ID_PRO_3X90',
  'WIX_PLAN_ID_PRO_5X60',
] as const;

// Read for the scheduling-grid line only: their presence is checked, their values never printed.
const GRID_ENFORCEMENT_ENV_KEYS = [
  'WIX_AVAILABILITY_ADAPTER_ENABLED',
  'WIX_BIRTHDAY_PRICING_PROVIDER_ENABLED',
  'WIX_BIRTHDAY_CLAIM_FIELD_ID',
  'WIX_BIRTHDAY_CLAIM_SECRET',
  'WIX_BIRTHDAY_PRICING_PROVIDER_APP_ID',
  'WIX_BIRTHDAY_PRICING_PROVIDER_PUBLIC_KEY',
] as const;

// Read for the informational Crew Club line only: their presence is checked, their values never printed.
const LOYALTY_ENV_KEYS = [
  'WIX_LOYALTY_ENABLED',
  'WIX_LOYALTY_WEBHOOK_PUBLIC_KEY',
  'WIX_LOYALTY_WEBHOOK_APP_ID',
  'WIX_LOYALTY_CRON_SECRET',
  'WIX_LOYALTY_REFERRAL_SECRET',
] as const;

// Managed app OAuth2 credentials for the read-only eCom SearchOrders probe (values never printed).
const MANAGED_APP_ENV_KEYS = [
  'WIX_CLIENT_ID',
  'WIX_CLIENT_SECRET',
  'WIX_CLIENT_INSTANCE_ID',
] as const;

loadWixLocalEnv([
  'NEXT_PUBLIC_WIX_CLIENT_ID',
  'WIX_SITE_ID',
  ...PLAN_ENV_KEYS,
  ...GRID_ENFORCEMENT_ENV_KEYS,
  ...LOYALTY_ENV_KEYS,
  ...MANAGED_APP_ENV_KEYS,
]);

// The Wix catalog module reads its optional plan-id mapping at module load.
// Import it only after .env.local has been read, so this command behaves the
// same with shell-provided and locally configured non-secret identifiers.
const [
  { SUBSCRIPTION_PASSES },
  { listWixAvailability, listWixServices, reconcileCatalog, sharedWixResourceTypeIds },
  { getWixClientId, getWixSiteId, isWixAvailabilityAdapterEnabled, isWixConfigured, WIX_TIME_ZONE },
  { unmappedPackageIds, WIX_SERVICE_IDS },
  { resolveWixPlanId },
  { listWixGiftCardProducts, reconcileGiftCardProduct },
  { assessWixReadiness, wixGridEnforcement, wixGridEnforcementReport },
  { getWixLoyaltyCronSecret, getWixLoyaltyWebhookConfig, isWixLoyaltyFlagEnabled },
] = await Promise.all([
  import('../lib/data/subscription-passes'),
  import('../lib/wix/bookings'),
  import('../lib/wix/config'),
  import('../lib/wix/catalog'),
  import('../lib/wix/plans'),
  import('../lib/wix/gift-cards'),
  import('../lib/wix/readiness'),
  import('../lib/wix/loyalty-config'),
]);

// Who binds Wix-created bookings to the local grid, from this environment alone: no Wix request,
// and informational only, so it never changes the exit code (docs/wix/architecture.md).
const gridEnforcement = wixGridEnforcementReport({
  enforcement: wixGridEnforcement(),
  availabilityAdapterEnabled: isWixAvailabilityAdapterEnabled(),
});
console.log(gridEnforcement.line);
if (gridEnforcement.warning) console.warn(gridEnforcement.warning);

// Informational Crew Club loyalty readiness line from this environment alone (never prints secret values
// and never changes the exit code).
const loyaltyEnabled = isWixLoyaltyFlagEnabled();
const loyaltyWebhookReady = getWixLoyaltyWebhookConfig() !== null;
const loyaltyCronReady = getWixLoyaltyCronSecret() !== null;
const loyaltyReferralSecret = process.env.WIX_LOYALTY_REFERRAL_SECRET?.trim() ?? '';
const loyaltyReferralReady = new TextEncoder().encode(loyaltyReferralSecret).byteLength >= 32;
console.log(
  loyaltyEnabled
    ? `Crew Club loyalty: enabled (webhook key: ${loyaltyWebhookReady ? 'yes' : 'no'}, cron secret: ${loyaltyCronReady ? 'yes' : 'no'}, referral secret: ${loyaltyReferralReady ? 'yes' : 'no'})`
    : 'Crew Club loyalty: disabled (fail-closed; set WIX_LOYALTY_ENABLED=true)'
);

if (!isWixConfigured()) {
  console.error('Wix readiness: NEXT_PUBLIC_WIX_CLIENT_ID is not configured. No Wix request was made.');
  process.exit(1);
}

try {
  const [services, giftCardProducts] = await Promise.all([
    listWixServices(),
    listWixGiftCardProducts(),
  ]);
  const expectedSubscriptionPassIds = SUBSCRIPTION_PASSES.map((pass) => pass.id);
  const resolvedSubscriptionPassIds = [] as typeof expectedSubscriptionPassIds;
  for (const passId of expectedSubscriptionPassIds) {
    if (await resolveWixPlanId(passId)) resolvedSubscriptionPassIds.push(passId);
  }

  const report = assessWixReadiness({
    wixConfigured: true,
    unmappedPackageIds: unmappedPackageIds(),
    catalogMismatches: reconcileCatalog(services),
    sharedCapacityResourceTypeIds: sharedWixResourceTypeIds(services, Object.values(WIX_SERVICE_IDS)),
    expectedSubscriptionPassIds,
    resolvedSubscriptionPassIds,
    giftCardMismatches: reconcileGiftCardProduct(giftCardProducts),
  });

  console.log(`Wix readiness: ${services.length} Bookings services read; ${report.blockers.length} blocker(s).`);
  console.log(`  catalog aligned: ${report.catalogAligned ? 'yes' : 'no'}`);
  console.log(`  shared simulator capacity pool: ${report.capacityPoolAligned ? 'yes' : 'no'}`);
  console.log(`  gift card variants aligned: ${report.giftCardsAligned ? 'yes' : 'no'}`);
  console.log(`  Bookings pilot may start: ${report.canPilotWixBookings ? 'yes' : 'no'}`);
  console.log(`  subscription checkout may route: ${report.canRouteSubscriptionCheckout ? 'yes' : 'no'}`);
  console.log(`  gift card checkout may route: ${report.canRouteGiftCardCheckout ? 'yes' : 'no'}`);

  for (const blocker of report.blockers) console.error(`  BLOCKER [${blocker.code}]: ${blocker.message}`);

  const ordersProbe = await probeWixSearchOrders();
  console.log(`  eCom SearchOrders probe: ${ordersProbe.summary}`);
  if (!ordersProbe.ok) {
    console.error(`  BLOCKER [ecom-orders-search]: ${ordersProbe.summary}`);
  }

  if (includeSlots) {
    console.log(`\nWix client id … ${getWixClientId()!.slice(0, 8)}…  site ${getWixSiteId() ?? '(unset)'}`);
    console.log(`${services.length} Bookings services on the headless site:`);
    for (const service of services) {
      const minutes = service.schedule?.availabilityConstraints?.sessionDurations?.join('/') ?? '?';
      const price = service.payment?.fixed?.price?.value ?? service.payment?.rateType ?? '?';
      console.log(`  ${service.id}  ${String(minutes).padStart(3)}m  ₪${String(price).padStart(5)}  ${service.name}`);
    }
    const tomorrow = ymdInZone(WIX_TIME_ZONE, 1);
    const { timeSlots, timeZone } = await listWixAvailability({
      serviceId: WIX_SERVICE_IDS['pkg-captain-60'],
      fromLocalDate: `${tomorrow}T00:00:00`,
      toLocalDate: `${tomorrow}T23:59:00`,
    });
    console.log(`\nBookable 60m slots on ${tomorrow} (${timeZone}): ${timeSlots.length}`);
    console.log(
      '  ' +
        (timeSlots
          .slice(0, 12)
          .map((slot) => slot.localStartDate.slice(11, 16))
          .join('  ') || '(none — staff working hours decide this; see Wix Dashboard → Bookings → Staff)')
    );
  }

  if (report.blockers.length > 0 || !ordersProbe.ok) {
    console.error('\nNo Wix payment, redirect or booking writer was enabled. See docs/wix/cutover-runbook.md.');
    process.exit(1);
  }
} catch {
  console.error('Wix readiness: public Wix read failed. Check the Headless client configuration and retry.');
  process.exit(1);
}

async function probeWixSearchOrders(): Promise<{ ok: boolean; summary: string }> {
  const clientId = process.env.WIX_CLIENT_ID?.trim();
  const clientSecret = process.env.WIX_CLIENT_SECRET?.trim();
  const instanceId = process.env.WIX_CLIENT_INSTANCE_ID?.trim();
  if (!clientId || !clientSecret || !instanceId) {
    return { ok: true, summary: 'skipped (managed app credentials not configured)' };
  }
  try {
    const tokenRes = await fetch('https://www.wixapis.com/oauth2/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        grant_type: 'client_credentials',
        client_id: clientId,
        client_secret: clientSecret,
        instance_id: instanceId,
      }),
      signal: AbortSignal.timeout(8_000),
    });
    if (!tokenRes.ok) return { ok: false, summary: `OAuth token failed (HTTP ${tokenRes.status})` };
    const tokenBody = (await tokenRes.json()) as { access_token?: string };
    if (!tokenBody.access_token) return { ok: false, summary: 'OAuth token response missing access_token' };

    const searchRes = await fetch('https://www.wixapis.com/ecom/v1/orders/search', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: tokenBody.access_token },
      body: JSON.stringify({ search: { cursorPaging: { limit: 1 } } }),
      signal: AbortSignal.timeout(8_000),
    });
    if (!searchRes.ok) return { ok: false, summary: `SearchOrders failed (HTTP ${searchRes.status})` };
    const searchBody = (await searchRes.json()) as { orders?: unknown[] };
    if (!Array.isArray(searchBody.orders)) return { ok: false, summary: 'SearchOrders returned malformed payload' };
    return { ok: true, summary: `ok (sample orders returned: ${searchBody.orders.length})` };
  } catch (error) {
    const name = error instanceof Error ? error.name : 'unknown';
    return { ok: false, summary: `request error (${name})` };
  }
}

function ymdInZone(timeZone: string, daysAhead: number): string {
  const date = new Date(Date.now() + daysAhead * 86_400_000);
  return new Intl.DateTimeFormat('en-CA', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' }).format(date);
}
