import { NextResponse } from 'next/server';
import { PRIVATE_NO_STORE } from '@/lib/http/api-route';
import { throttleRequest } from '@/lib/security/throttle';
import { getWixLoyaltyCronSecret } from '@/lib/wix/loyalty-config';
import { isAuthorizedLoyaltyCronRequest } from '@/lib/auth/request-auth';
import { runWixLoyaltyHealthCheck } from '@/lib/wix/loyalty-health';

export const dynamic = 'force-dynamic';

/**
 * Cron-authenticated read-only diagnostic endpoint probing all live Wix Crew Club
 * backend permissions and configuration flags. Always returns HTTP 200 with `{ ok, ... }`
 * once authenticated so monitoring dashboards can inspect the full probe matrix.
 */
export async function GET(request: Request) {
  const cronSecret = getWixLoyaltyCronSecret();
  const authorized = cronSecret ? await isAuthorizedLoyaltyCronRequest(request, cronSecret) : false;
  if (!authorized) {
    const limited = await throttleRequest(request, 'wix-loyalty-health-ip', {
      tooManyMessage: 'Too many Crew Club health check requests. Please wait and try again.',
      headers: PRIVATE_NO_STORE,
    });
    if (limited) return limited;
  }

  if (!cronSecret) {
    return NextResponse.json(
      { error: 'Crew Club health check is not configured.' },
      { status: 503, headers: PRIVATE_NO_STORE }
    );
  }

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
