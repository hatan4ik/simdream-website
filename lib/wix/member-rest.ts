import type { WixFetchWithAuth } from './cart-v2-shared';

/** Minimal authenticated Wix client transport (browser member client or server visitor client). */
export interface WixAuthTransport {
  fetchWithAuth: WixFetchWithAuth;
}

/** Wix Members V1 current-member REST endpoint (FULL fieldset). */
export const WIX_MEMBER_MY_URL = 'https://www.wixapis.com/members/v1/members/my?fieldSet=FULL';

/** Wix Pricing Plans V2 current-member orders REST endpoint. */
export const WIX_MEMBER_ORDERS_URL = 'https://www.wixapis.com/pricing-plans/v2/member/orders';

/** Wix Headless Redirects V1 Create Redirect Session REST endpoint (wire-identical to `@wix/redirects`). */
export const WIX_REDIRECT_SESSION_URL = 'https://www.wixapis.com/_api/redirects-api/v1/redirect-session';

/**
 * Structured HTTP error thrown by lightweight Wix REST helpers. Carries both `status` and
 * `details.httpStatus` so existing session-rejection guards (`clearIfWixSessionRejected`,
 * `retryWithSignInIfAuthRejected`) detect 401/403 responses identically to the former SDKs.
 */
export class WixRestHttpError extends Error {
  readonly details: { httpStatus: number };

  constructor(
    readonly status: number,
    readonly url: string,
    body = ''
  ) {
    super(`Wix API ${status} for ${url}${body ? `: ${body.slice(0, 300)}` : ''}`);
    this.name = 'WixRestHttpError';
    this.details = { httpStatus: status };
  }
}

export interface WixMemberRecordResponse {
  member?: unknown;
}

export interface WixMemberPlanOrder {
  id?: string;
  _id?: string;
  planId?: string;
  planName?: string | null;
  status?: string;
}

export interface WixMemberPlanOrdersResponse {
  orders?: WixMemberPlanOrder[];
}

export interface WixRedirectSessionRequest {
  ecomCheckout?: { checkoutId: string };
  paidPlansCheckout?: { planId: string; checkoutData?: string };
  bookingsCheckout?: {
    slotAvailability: {
      serviceId?: string;
      localStartDate?: string;
      localEndDate?: string;
      bookable?: boolean;
      [key: string]: unknown;
    };
    timezone?: string;
  };
  callbacks?: {
    postFlowUrl?: string;
    thankYouPageUrl?: string;
  };
  preferences?: {
    additionalQueryParameters?: Record<string, string>;
    maintainIdentity?: boolean;
    useGenericWixPages?: boolean;
  };
}

export interface WixRedirectSessionResponse {
  redirectSession?: {
    id?: string;
    fullUrl?: string;
    shortUrl?: string;
  };
}

const MEMBER_READ_TIMEOUT_MS = 10_000;
const REDIRECT_SESSION_TIMEOUT_MS = 15_000;

/** Reads the authenticated member's FULL profile (`GET /members/v1/members/my?fieldSet=FULL`). */
export async function getWixCurrentMember(
  client: WixAuthTransport,
  timeoutMs = MEMBER_READ_TIMEOUT_MS
): Promise<WixMemberRecordResponse> {
  const response = await client.fetchWithAuth(WIX_MEMBER_MY_URL, {
    method: 'GET',
    signal: AbortSignal.timeout(timeoutMs),
  });
  if (!response.ok) {
    const body = await response.text().catch(() => '');
    throw new WixRestHttpError(response.status, WIX_MEMBER_MY_URL, body);
  }
  return (await response.json()) as WixMemberRecordResponse;
}

/** Lists up to `limit` pricing-plan orders for the currently authenticated member. */
export async function listWixMemberOrders(
  client: WixAuthTransport,
  limit = 50,
  timeoutMs = MEMBER_READ_TIMEOUT_MS
): Promise<WixMemberPlanOrdersResponse> {
  const url = `${WIX_MEMBER_ORDERS_URL}?limit=${encodeURIComponent(String(limit))}`;
  const response = await client.fetchWithAuth(url, {
    method: 'GET',
    signal: AbortSignal.timeout(timeoutMs),
  });
  if (!response.ok) {
    const body = await response.text().catch(() => '');
    throw new WixRestHttpError(response.status, url, body);
  }
  return (await response.json()) as WixMemberPlanOrdersResponse;
}

/** Creates a Wix-hosted redirect session over REST (`POST /_api/redirects-api/v1/redirect-session`). */
export async function createWixRedirectSession(
  client: WixAuthTransport,
  request: WixRedirectSessionRequest,
  timeoutMs = REDIRECT_SESSION_TIMEOUT_MS
): Promise<WixRedirectSessionResponse> {
  const response = await client.fetchWithAuth(WIX_REDIRECT_SESSION_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(request),
    signal: AbortSignal.timeout(timeoutMs),
  });
  if (!response.ok) {
    const body = await response.text().catch(() => '');
    throw new WixRestHttpError(response.status, WIX_REDIRECT_SESSION_URL, body);
  }
  return (await response.json()) as WixRedirectSessionResponse;
}
