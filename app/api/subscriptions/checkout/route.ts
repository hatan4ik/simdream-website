import { NextRequest, NextResponse } from 'next/server';
import { FACILITY_INFO } from '@/lib/config/facility-info';
import { getApplicationOrigin } from '@/lib/config/server-env';
import { findSubscriptionPassMeta, type SubscriptionPassId } from '@/lib/data/subscription-passes-meta';
import { readJsonBody, readTextBody } from '@/lib/http/read-json-body';
import { CONSENT_VERSION, LEGAL_DOCUMENT_VERSION } from '@/lib/legal/versions';
import { rejectCrossOrigin } from '@/lib/security/same-origin';
import { createPlanCheckoutUrl, resolveWixPlanId } from '@/lib/wix/plans';
import { throttleRequest } from '@/lib/security/throttle';
import { isSupportedLanguage } from '@/lib/i18n/language-preference';
import { PRIMARY_WIX_LANGUAGE, localizeInternalHref } from '@/lib/i18n/locale-routing';
import type { Language } from '@/lib/i18n/translations';

export const dynamic = 'force-dynamic';

const WIX_MANAGED_HOST_PATTERN = /^[a-z0-9-]+\.wix-site-host\.com$/i;

function resolveSubscriptionBaseUrl(req: NextRequest): string {
  try {
    return getApplicationOrigin(req);
  } catch {
    try {
      const candidateHost = new URL(req.url).hostname.toLowerCase();
      if (WIX_MANAGED_HOST_PATTERN.test(candidateHost)) {
        return `https://${candidateHost}`;
      }
    } catch {
      // Unparseable request URL falls back to the canonical site origin.
    }
    return FACILITY_INFO.primaryDomain;
  }
}
const SUBSCRIPTION_CHECKOUT_MAX_BODY_BYTES = 16 * 1024;
const PRIVATE_NO_STORE = { 'Cache-Control': 'private, no-store' };

async function handleCheckout(req: NextRequest) {
  if (req.method === 'POST') {
    const crossOrigin = rejectCrossOrigin(req);
    if (crossOrigin) return crossOrigin;
  } else if (
    req.headers.get('sec-fetch-site') === 'cross-site' &&
    req.headers.get('sec-fetch-mode') !== 'navigate'
  ) {
    return NextResponse.json(
      { error: 'Cross-origin requests are not allowed.' },
      { status: 403, headers: PRIVATE_NO_STORE }
    );
  }

  let planId = '';
  let wixMemberCheckout = false;
  let language: Language = PRIMARY_WIX_LANGUAGE;
  let hasExplicitLanguage = false;
  let consentRejected = false;

  const setLanguageIfSupported = (raw: unknown) => {
    if (typeof raw === 'string' && isSupportedLanguage(raw)) {
      language = raw;
      hasExplicitLanguage = true;
    }
  };

  const contentType = (req.headers.get('content-type') || '').toLowerCase();

  if (req.method === 'POST') {
    if (contentType.includes('application/json')) {
      const read = await readJsonBody(req, { maxBytes: SUBSCRIPTION_CHECKOUT_MAX_BODY_BYTES });
      // Only an oversized body is refused: malformed JSON still counts as empty, so the query
      // parameters below can name the plan.
      if (!read.ok && read.response.status !== 400) return read.response;
      const body =
        read.ok && read.body && typeof read.body === 'object' && !Array.isArray(read.body)
          ? (read.body as Record<string, unknown>)
          : {};
      planId = String(body.planId || body.passId || '');
      wixMemberCheckout = body.wixMemberCheckout === true;
      setLanguageIfSupported(body.language ?? body.lang);
      if (
        (body.consentAccepted !== undefined && body.consentAccepted !== true) ||
        (body.legalDocumentVersion !== undefined && body.legalDocumentVersion !== LEGAL_DOCUMENT_VERSION) ||
        (body.consentVersion !== undefined && body.consentVersion !== CONSENT_VERSION)
      ) {
        consentRejected = true;
      }
    } else if (contentType.includes('application/x-www-form-urlencoded')) {
      const read = await readTextBody(req, { maxBytes: SUBSCRIPTION_CHECKOUT_MAX_BODY_BYTES });
      if (!read.ok && read.response.status !== 400) return read.response;
      if (read.ok) {
        const formParams = new URLSearchParams(read.text);
        planId = String(formParams.get('planId') || formParams.get('passId') || '');
        setLanguageIfSupported(formParams.get('language') || formParams.get('lang'));
      }
    }
  }

  if (!planId) {
    planId =
      req.nextUrl.searchParams.get('planId') ||
      req.nextUrl.searchParams.get('plan') ||
      req.nextUrl.searchParams.get('passId') ||
      '';
  }
  if (!hasExplicitLanguage) {
    setLanguageIfSupported(req.nextUrl.searchParams.get('language') || req.nextUrl.searchParams.get('lang'));
  }

  planId = planId.trim();

  if (consentRejected) {
    return NextResponse.json(
      { error: 'Please accept the current Terms, Cancellation Policy, and Privacy Policy before continuing.' },
      { status: 400, headers: PRIVATE_NO_STORE }
    );
  }

  const pass = findSubscriptionPassMeta(planId as SubscriptionPassId);
  if (!pass) {
    return NextResponse.json(
      { error: 'Unknown or invalid subscription pass id' },
      { status: 400, headers: PRIVATE_NO_STORE }
    );
  }

  const baseUrl = resolveSubscriptionBaseUrl(req);
  const acceptsHtml = (req.headers.get('accept') || '').toLowerCase().includes('text/html');
  const isDirectFormPost =
    req.method === 'POST' &&
    acceptsHtml &&
    !contentType.includes('application/json');

  const wantsPage = isDirectFormPost || (req.method === 'GET' && acceptsHtml);
  // Counted only for a known plan, and before any Wix call. A throttled page navigation makes no Wix
  // call and lands on the dispatch contact page below; a throttled API caller gets the 429.
  const limited = await throttleRequest(req, 'subscription-checkout-ip');
  if (limited && !wantsPage) return limited;

  let checkoutUrl: string | null = null;
  let wixPlanId: string | null = null;
  let wixConnected = false;

  try {
    const resolvedWixPlanId = !limited ? await resolveWixPlanId(pass.id) : null;
    if (resolvedWixPlanId) {
      wixPlanId = resolvedWixPlanId;
      if (!wixMemberCheckout) {
        checkoutUrl = await createPlanCheckoutUrl({
          planId: resolvedWixPlanId,
          baseUrl,
          passId: pass.id,
          language,
        });
      }
      wixConnected = true;
    }
  } catch (err) {
    console.warn(
      '[subscriptions:checkout] Wix Pricing Plans redirect generation failed:',
      err instanceof Error ? err.name : 'unknown'
    );
  }

  // Graceful fallback to Captain Dispatch if the plan is not yet configured or published on Wix
  if (!checkoutUrl) {
    checkoutUrl = `${baseUrl}${localizeInternalHref(`/contact?subject=subscription&plan=${pass.id}&notice=dispatch_assisted`, language)}`;
  }

  if (wantsPage) {
    return NextResponse.redirect(new URL(checkoutUrl, req.url), {
      status: 303,
      headers: PRIVATE_NO_STORE,
    });
  }

  return NextResponse.json(
    {
      checkoutUrl,
      planId: pass.id,
      wixConnected,
      wixMemberCheckout: wixMemberCheckout && Boolean(wixPlanId),
      wixPlanId,
    },
    { headers: PRIVATE_NO_STORE }
  );
}

export async function POST(req: NextRequest) {
  return handleCheckout(req);
}

export async function GET(req: NextRequest) {
  return handleCheckout(req);
}
