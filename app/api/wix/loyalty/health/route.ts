import { NextResponse } from 'next/server';
import { throttleWixCheckoutStart } from '@/lib/wix/checkout-start-throttle';
import { getWixLoyaltyCronSecret } from '@/lib/wix/loyalty-config';
import { isAuthorizedLoyaltyCronRequest } from '@/lib/wix/loyalty-cron-auth';
import { runWixLoyaltyHealthCheck } from '@/lib/wix/loyalty-health';

export const dynamic = 'force-dynamic';

const PRIVATE_NO_STORE = { 'Cache-Control': 'private, no-store' };

/**
 * Cron-authenticated read-only diagnostic endpoint probing all live Wix Crew Club
 * backend permissions and configuration flags. Always returns HTTP 200 with `{ ok, ... }`
 * once authenticated so monitoring dashboards can inspect the full probe matrix.
 */
export async function GET(request: Request) {
  const throttle = await throttleWixCheckoutStart(request, 'wix-loyalty-health-ip');
  if (!throttle.allowed) {
    return NextResponse.json(
      { error: 'Too many Crew Club health check requests. Please wait and try again.' },
      {
        status: 429,
        headers: {
          'Retry-After': String(throttle.retryAfterSeconds),
          ...PRIVATE_NO_STORE,
        },
      }
    );
  }

  const cronSecret = getWixLoyaltyCronSecret();
  if (!cronSecret) {
    return NextResponse.json(
      { error: 'Crew Club health check is not configured.' },
      { status: 503, headers: PRIVATE_NO_STORE }
    );
  }

  const authorized = await isAuthorizedLoyaltyCronRequest(request, cronSecret);
  if (!authorized) {
    return NextResponse.json({ error: 'Unauthorized.' }, { status: 401, headers: PRIVATE_NO_STORE });
  }

  try {
    const result = await runWixLoyaltyHealthCheck();
    return NextResponse.json(result, { status: 200, headers: PRIVATE_NO_STORE });
  } catch (error) {
    console.error('Crew Club health check failed', error instanceof Error ? error.name : 'unknown');
    return NextResponse.json(
      { error: 'Crew Club health check is temporarily unavailable.' },
      { status: 503, headers: PRIVATE_NO_STORE }
    );
  }
}
