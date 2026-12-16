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
import { WIX_PLAN_ENV_KEYS } from '../lib/wix/catalog';
import { loadWixLocalEnv } from './wix-env';

const includeSlots = process.argv.includes('--slots');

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
  ...WIX_PLAN_ENV_KEYS,
  ...GRID_ENFORCEMENT_ENV_KEYS,
  ...LOYALTY_ENV_KEYS,
  ...MANAGED_APP_ENV_KEYS,
]);

// Load runtime Wix modules after .env.local has been read so shell and local env behave identically.
const [
  { SUBSCRIPTION_PASSES },
  { listWixAvailability, listWixServices, reconcileCatalog, sharedWixResourceTypeIds },
  { getWixClientId, getWixSiteId, isWixAvailabilityAdapterEnabled, isWixConfigured, WIX_TIME_ZONE },
  { unmappedPackageIds, WIX_SERVICE_IDS },
  { resolveWixPlanId },
  { listWixGiftCardProducts, reconcileGiftCardProduct },
  { assessWixReadiness, wixGridEnforcement, wixGridEnforcementReport },
  { getWixLoyaltyCronSecret, getWixLoyaltyWebhookConfig, isWixLoyaltyFlagEnabled },
  { fetchManagedWixJson, getManagedWixAppCredentials },
] = await Promise.all([
  import('../lib/data/subscription-passes'),
  import('../lib/wix/bookings'),
  import('../lib/wix/config'),
  import('../lib/wix/catalog'),
  import('../lib/wix/plans'),
  import('../lib/wix/gift-cards'),
  import('../lib/wix/readiness'),
  import('../lib/wix/loyalty-config'),
  import('../lib/wix/managed-app-auth'),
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
  if (!getManagedWixAppCredentials()) {
    return { ok: true, summary: 'skipped (managed app credentials not configured)' };
  }
  try {
    const orders = await fetchManagedWixJson('https://www.wixapis.com/ecom/v1/orders/search', {
      method: 'POST',
      body: { search: { cursorPaging: { limit: 1 } } },
      readOnly: true,
      operation: 'SearchOrders',
      parse: (raw) => {
        const list = (raw as { orders?: unknown } | null)?.orders;
        if (!Array.isArray(list)) throw new Error('SearchOrders returned malformed payload');
        return list;
      },
    });
    return { ok: true, summary: `ok (sample orders returned: ${orders.length})` };
  } catch (error) {
    return { ok: false, summary: error instanceof Error ? error.message : 'request error (unknown)' };
  }
}

function ymdInZone(timeZone: string, daysAhead: number): string {
  const date = new Date(Date.now() + daysAhead * 86_400_000);
  return new Intl.DateTimeFormat('en-CA', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' }).format(date);
}
