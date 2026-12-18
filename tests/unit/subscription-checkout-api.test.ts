import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';
import { GET, POST } from '@/app/api/subscriptions/checkout/route';
import * as wixModule from '@/lib/wix/plans';

const BASE_URL = 'https://simdream.co.il/api/subscriptions/checkout';
const CANONICAL_WIX_HOST = 'headless-ciwstxzqhgf-hatan4ik-1408.wix-site-host.com';

function postCheckout(
  body?: unknown,
  opts: { url?: string; headers?: Record<string, string>; rawBody?: string } = {}
) {
  const isJson = opts.rawBody === undefined && body !== undefined;
  const headers: Record<string, string> = {
    ...(isJson ? { 'Content-Type': 'application/json' } : {}),
    ...opts.headers,
  };
  return POST(
    new NextRequest(opts.url ?? BASE_URL, {
      method: 'POST',
      headers,
      body: opts.rawBody ?? (body !== undefined ? JSON.stringify(body) : undefined),
    })
  );
}

function getCheckout(query = '', opts: { url?: string; headers?: Record<string, string> } = {}) {
  const base = opts.url ?? BASE_URL;
  return GET(new NextRequest(query ? `${base}?${query}` : base, { method: 'GET', headers: opts.headers }));
}

describe('/api/subscriptions/checkout API Route', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    vi.spyOn(console, 'warn').mockImplementation(() => {});
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('rejects unknown/missing plan IDs with 400 and sets private, no-store on GET JSON/error responses', async () => {
    const unknown = await postCheckout({ planId: 'unknown-id-123' });
    expect(unknown.status).toBe(400);
    const unknownBody = await unknown.json();
    expect(unknownBody).toEqual({ error: 'Unknown or invalid subscription pass id' });
    expect(unknownBody.planId).toBeUndefined();

    const emptyForm = await postCheckout(undefined, {
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      rawBody: new URLSearchParams({ note: 'no pass here' }).toString(),
    });
    expect(emptyForm.status).toBe(400);

    const emptyGet = await getCheckout();
    expect(emptyGet.status).toBe(400);
    expect(await emptyGet.json()).toEqual({ error: 'Unknown or invalid subscription pass id' });

    const nullJson = await postCheckout(undefined, {
      headers: { 'Content-Type': 'application/json', Origin: 'https://simdream.co.il' },
      rawBody: 'null',
    });
    expect(nullJson.status).toBe(400);

    vi.spyOn(wixModule, 'resolveWixPlanId').mockResolvedValue(null);
    const jsonRes = await getCheckout('plan=pack-5-60');
    expect(jsonRes.headers.get('cache-control')).toBe('private, no-store');
    const badRes = await getCheckout('plan=invalid');
    expect(badRes.status).toBe(400);
    expect(badRes.headers.get('cache-control')).toBe('private, no-store');
  });

  it('returns Wix checkout redirect URL, signed-in member planId without redirect, or Dispatch fallback', async () => {
    vi.spyOn(wixModule, 'resolveWixPlanId').mockResolvedValueOnce('wix-plan-guid-123');
    vi.spyOn(wixModule, 'createPlanCheckoutUrl').mockResolvedValueOnce('https://checkout.wix.com/hosted-payment-plan');
    const hosted = await postCheckout({ planId: 'flight-foundations-5x60' });
    expect(hosted.status).toBe(200);
    expect(await hosted.json()).toMatchObject({
      checkoutUrl: 'https://checkout.wix.com/hosted-payment-plan',
      planId: 'flight-foundations-5x60',
      wixConnected: true,
    });

    const redirectSpy = vi.spyOn(wixModule, 'createPlanCheckoutUrl').mockClear();
    vi.spyOn(wixModule, 'resolveWixPlanId').mockResolvedValueOnce('wix-plan-guid-member');
    const member = await postCheckout({ planId: 'advanced-captain-5x90', wixMemberCheckout: true });
    expect(member.status).toBe(200);
    expect(await member.json()).toMatchObject({
      planId: 'advanced-captain-5x90',
      wixPlanId: 'wix-plan-guid-member',
      wixConnected: true,
      wixMemberCheckout: true,
    });
    expect(redirectSpy).not.toHaveBeenCalled();

    vi.spyOn(wixModule, 'resolveWixPlanId').mockResolvedValueOnce(null);
    const fallback = await postCheckout({ planId: 'advanced-captain-5x90' });
    expect(fallback.status).toBe(200);
    expect(await fallback.json()).toMatchObject({
      checkoutUrl: expect.stringContaining('/contact?subject=subscription&plan=advanced-captain-5x90'),
      wixConnected: false,
    });

    vi.spyOn(wixModule, 'resolveWixPlanId')
      .mockRejectedValueOnce(new Error('Wix 503'))
      .mockRejectedValueOnce('non-error-failure');
    const failed = await getCheckout('planId=advanced-captain-5x90', { headers: { Accept: 'application/json' } });
    expect(failed.status).toBe(200);
    expect(await failed.json()).toMatchObject({
      wixConnected: false,
      checkoutUrl: expect.stringContaining('notice=dispatch_assisted'),
    });
    expect(console.warn).toHaveBeenCalledWith(
      '[subscriptions:checkout] Wix Pricing Plans redirect generation failed:',
      'Error'
    );
    expect((await getCheckout('planId=advanced-captain-5x90', { headers: { Accept: 'application/json' } })).status).toBe(200);
    expect(console.warn).toHaveBeenCalledWith(
      '[subscriptions:checkout] Wix Pricing Plans redirect generation failed:',
      'unknown'
    );
  });

  it.each([
    {
      label: 'HTML GET fallback to Dispatch',
      wixUrl: null as string | null,
      run: () => getCheckout('planId=atpl-concepts-10x60', { headers: { Accept: 'text/html' } }),
      expectedLoc: '/contact?subject=subscription&plan=atpl-concepts-10x60',
    },
    {
      label: 'HTML GET redirect to Wix checkout',
      wixUrl: 'https://checkout.wix.com/plan-789',
      run: () => getCheckout('planId=flight-foundations-5x60', { headers: { Accept: 'text/html,application/xhtml+xml' } }),
      expectedLoc: 'https://checkout.wix.com/plan-789',
    },
    {
      label: 'classic HTML form POST redirect to Wix checkout',
      wixUrl: 'https://checkout.wix.com/plan-456',
      run: () =>
        postCheckout(undefined, {
          headers: { 'Content-Type': 'application/x-www-form-urlencoded', Accept: 'text/html' },
          rawBody: new URLSearchParams({ passId: 'flight-foundations-5x60' }).toString(),
        }),
      expectedLoc: 'https://checkout.wix.com/plan-456',
    },
  ])('redirects with 303 for $label', async ({ wixUrl, run, expectedLoc }) => {
    vi.spyOn(wixModule, 'resolveWixPlanId').mockResolvedValueOnce(wixUrl ? 'wix-plan-guid' : null);
    if (wixUrl) vi.spyOn(wixModule, 'createPlanCheckoutUrl').mockResolvedValueOnce(wixUrl);

    const res = await run();
    expect(res.status).toBe(303);
    expect(res.headers.get('location')).toContain(expectedLoc);
  });

  it.each([
    {
      label: 'form POST accepting JSON',
      run: () =>
        postCheckout(undefined, {
          headers: { 'Content-Type': 'application/x-www-form-urlencoded', Accept: 'application/json' },
          rawBody: new URLSearchParams({ planId: 'advanced-captain-5x90' }).toString(),
        }),
      expectedPlan: 'advanced-captain-5x90',
    },
    {
      label: 'malformed JSON falling back to ?plan=',
      run: () =>
        postCheckout(undefined, {
          url: `${BASE_URL}?plan=atpl-concepts-10x60`,
          headers: { 'Content-Type': 'application/json' },
          rawBody: '{not json',
        }),
      expectedPlan: 'atpl-concepts-10x60',
    },
    {
      label: 'passId alias in JSON body',
      run: () => postCheckout({ passId: ' flight-foundations-5x60 ' }),
      expectedPlan: 'flight-foundations-5x60',
    },
    {
      label: 'POST without Content-Type reading query string',
      run: () => postCheckout(undefined, { url: `${BASE_URL}?planId=flight-foundations-5x60` }),
      expectedPlan: 'flight-foundations-5x60',
    },
    {
      label: 'text/plain POST reading query string',
      run: () =>
        postCheckout(undefined, {
          url: `${BASE_URL}?planId=advanced-captain-5x90`,
          headers: { 'Content-Type': 'text/plain' },
          rawBody: 'planId=ignored',
        }),
      expectedPlan: 'advanced-captain-5x90',
    },
    {
      label: 'GET preserving language=en',
      run: () => getCheckout('planId=flight-foundations-5x60&language=en', { headers: { Accept: 'application/json' } }),
      expectedPlan: 'flight-foundations-5x60',
      expectedUrlPart: '/en/contact?',
    },
    {
      label: 'form POST preserving language=ru',
      run: () =>
        postCheckout(undefined, {
          headers: { 'Content-Type': 'application/x-www-form-urlencoded', Accept: 'application/json', Origin: 'https://simdream.co.il' },
          rawBody: new URLSearchParams({ planId: 'flight-foundations-5x60', language: 'ru' }).toString(),
        }),
      expectedPlan: 'flight-foundations-5x60',
      expectedUrlPart: '/ru/contact?',
    },
    {
      label: 'mixed-case JSON Content-Type preserving language=en',
      run: () =>
        postCheckout(undefined, {
          headers: { 'Content-Type': 'Application/JSON; Charset=UTF-8', Accept: 'text/html, application/json', Origin: 'https://simdream.co.il' },
          rawBody: JSON.stringify({ planId: 'flight-foundations-5x60', language: 'en' }),
        }),
      expectedPlan: 'flight-foundations-5x60',
      expectedUrlPart: '/en/contact?',
    },
    {
      label: 'uppercase form Content-Type preserving language=fr',
      run: () =>
        postCheckout(undefined, {
          headers: { 'Content-Type': 'APPLICATION/X-WWW-FORM-URLENCODED; CHARSET=UTF-8', Accept: 'application/json', Origin: 'https://simdream.co.il' },
          rawBody: new URLSearchParams({ planId: 'flight-foundations-5x60', language: 'fr' }).toString(),
        }),
      expectedPlan: 'flight-foundations-5x60',
      expectedUrlPart: '/fr/contact?',
    },
  ])('parses input channel: $label', async ({ run, expectedPlan, expectedUrlPart }) => {
    vi.spyOn(wixModule, 'resolveWixPlanId').mockResolvedValueOnce(null);
    const res = await run();
    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data.planId).toBe(expectedPlan);
    if (expectedUrlPart) expect(data.checkoutUrl).toContain(expectedUrlPart);
  });

  it('falls back to query string when form body stream is already consumed, and caps huge form bodies at 413', async () => {
    vi.spyOn(wixModule, 'resolveWixPlanId').mockResolvedValue(null);
    const consumed = new NextRequest(`${BASE_URL}?passId=advanced-captain-5x90`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: 'planId=ignored',
    });
    await consumed.text();
    expect((await (await POST(consumed)).json()).planId).toBe('advanced-captain-5x90');

    const hugeForm = await postCheckout(undefined, {
      headers: { 'Content-Type': 'application/x-www-form-urlencoded', Origin: 'https://simdream.co.il' },
      rawBody: `planId=flight-foundations-5x60&pad=${'a'.repeat(20 * 1024)}`,
    });
    expect(hugeForm.status).toBe(413);
  });

  it('accepts HTTPS same-origin & Wix preview POSTs behind TLS-terminating proxy and blocks cross-site GET/forged origins', async () => {
    vi.spyOn(wixModule, 'resolveWixPlanId').mockResolvedValue('wix-plan-pro-3x90');
    vi.spyOn(wixModule, 'createPlanCheckoutUrl').mockResolvedValue('https://checkout.wix.com/pro-3x90');

    for (const extra of [{}, { 'x-forwarded-proto': 'http', 'x-forwarded-host': '' }] as Array<Record<string, string>>) {
      const res = await postCheckout(
        { planId: 'pro-interview-3x90', language: 'en' },
        {
          url: `http://${CANONICAL_WIX_HOST}/api/subscriptions/checkout`,
          headers: { host: CANONICAL_WIX_HOST, origin: `https://${CANONICAL_WIX_HOST}`, 'sec-fetch-site': 'same-origin', ...extra },
        }
      );
      expect(res.status).toBe(200);
      expect(await res.json()).toMatchObject({ planId: 'pro-interview-3x90', wixConnected: true, checkoutUrl: 'https://checkout.wix.com/pro-3x90' });
    }

    const previewRes = await postCheckout(
      { planId: 'pro-interview-3x90', language: 'en' },
      {
        url: `https://${CANONICAL_WIX_HOST}/api/subscriptions/checkout`,
        headers: { host: CANONICAL_WIX_HOST, origin: `https://9prbxd-${CANONICAL_WIX_HOST}`, 'sec-fetch-site': 'same-origin' },
      }
    );
    expect(previewRes.status).toBe(200);
    expect(await previewRes.json()).toMatchObject({ planId: 'pro-interview-3x90', wixConnected: true });

    const crossSiteGet = await getCheckout('planId=flight-foundations-5x60', {
      headers: { 'sec-fetch-site': 'cross-site', 'sec-fetch-mode': 'no-cors' },
    });
    expect(crossSiteGet.status).toBe(403);

    vi.stubEnv('NEXT_PUBLIC_APP_URL', 'https://simdream.co.il');
    vi.spyOn(wixModule, 'resolveWixPlanId').mockResolvedValueOnce(null);
    const evilHostGet = await getCheckout('planId=flight-foundations-5x60', {
      url: 'https://evil.example/api/subscriptions/checkout',
      headers: { accept: 'text/html' },
    });
    expect(evilHostGet.status).toBe(303);
    expect(evilHostGet.headers.get('location')).toMatch(/^https:\/\/simdream\.co\.il\//);
  });

  it.each([
    ['cross-origin behind HTTP proxy', `http://${CANONICAL_WIX_HOST}/api/subscriptions/checkout`, 'https://attacker.example', 'cross-site'],
    ['another Wix tenant', `https://${CANONICAL_WIX_HOST}/api/subscriptions/checkout`, 'https://other-tenant-9999.wix-site-host.com', undefined],
    ['HTTP downgrade of preview host', `https://${CANONICAL_WIX_HOST}/api/subscriptions/checkout`, `http://9prbxd-${CANONICAL_WIX_HOST}`, undefined],
    ['multi-label subdomain spoof', `https://${CANONICAL_WIX_HOST}/api/subscriptions/checkout`, `https://evil.9prbxd-${CANONICAL_WIX_HOST}`, undefined],
    ['prefix on non-Wix domain', `https://${CANONICAL_WIX_HOST}/api/subscriptions/checkout`, 'https://9prbxd-simdream.co.il', undefined],
  ])('rejects forged origin (%s) with 403', async (_label, url, origin, fetchSite) => {
    const res = await postCheckout(
      { planId: 'pro-interview-3x90', language: 'en' },
      { url, headers: { host: CANONICAL_WIX_HOST, origin, ...(fetchSite ? { 'sec-fetch-site': fetchSite } : {}) } }
    );
    expect(res.status).toBe(403);
  });

  it('derives https Wix host in production when NEXT_PUBLIC_APP_URL is unset, rejects spoofed hosts, and ignores x-forwarded-host', async () => {
    vi.resetModules();
    vi.stubEnv('NODE_ENV', 'production');
    vi.stubEnv('ALLOW_IN_MEMORY_STORE', 'true');
    vi.stubEnv('NEXT_PUBLIC_APP_URL', '');
    vi.stubEnv('NEXT_PUBLIC_WIX_CLIENT_ID', '');
    const { POST: prodPost } = await import('@/app/api/subscriptions/checkout/route');

    const callProd = (url: string, headers: Record<string, string>) =>
      prodPost(
        new NextRequest(url, {
          method: 'POST',
          headers: { 'content-type': 'application/json', ...headers },
          body: JSON.stringify({ planId: 'pro-interview-3x90', language: 'en' }),
        })
      );

    const wixRes = await callProd(`http://${CANONICAL_WIX_HOST}/api/subscriptions/checkout`, {
      host: CANONICAL_WIX_HOST,
      origin: `https://${CANONICAL_WIX_HOST}`,
    });
    expect(wixRes.status).toBe(200);
    expect(((await wixRes.json()) as { checkoutUrl: string }).checkoutUrl).toMatch(
      new RegExp(`^https://${CANONICAL_WIX_HOST.replace(/\./g, '\\.')}/en/contact\\?`)
    );

    const evilRes = await callProd('https://evil.example/api/subscriptions/checkout', { host: 'evil.example', origin: 'https://evil.example' });
    expect(((await evilRes.json()) as { checkoutUrl: string }).checkoutUrl).toMatch(/^https:\/\/simdream\.co\.il\/en\/contact\?/);

    const xfhRes = await callProd(BASE_URL, { 'x-forwarded-host': 'evil.attacker.wix-site-host.com' });
    expect(xfhRes.status).toBe(200);
    const xfhBody = (await xfhRes.json()) as { checkoutUrl: string };
    expect(xfhBody.checkoutUrl).toMatch(/^https:\/\/simdream\.co\.il\//);
    expect(xfhBody.checkoutUrl).not.toContain('evil.attacker');
  });
});
