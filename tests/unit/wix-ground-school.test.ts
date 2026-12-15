import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { GROUND_SCHOOL_TUITION_ILS } from '@/lib/ground-school/constants';
import { CONSENT_VERSION, LEGAL_DOCUMENT_VERSION } from '@/lib/legal/versions';
import type { GroundSchoolCheckoutCommand } from '@/lib/validation';
import { CheckoutError, createWixCartHostedCheckout } from '@/lib/wix/cart-v2-server';
import { wixCatalogLineItem } from '@/lib/wix/cart-v2-shared';
import {
  WIX_GROUND_SCHOOL_CONTACT_LABEL,
  WIX_GROUND_SCHOOL_FORM_ID,
  WIX_GROUND_SCHOOL_PRODUCT_ID,
  WIX_STORES_APP_ID,
  wixGroundSchoolProductId,
} from '@/lib/wix/catalog';
import { createGroundSchoolWixCheckout, submitGroundSchoolWixInquiry } from '@/lib/wix/ground-school';
import { resetManagedWixAppAuthForTests } from '@/lib/wix/managed-app-auth';
import { createWixMockRouter, jsonResponse, stubManagedWixEnv } from './_support/wix-mock-harness';

function checkoutInput(overrides: Partial<GroundSchoolCheckoutCommand> = {}): GroundSchoolCheckoutCommand {
  return {
    fullName: 'Dana Candidate',
    email: '  dana.candidate@example.test  ',
    phone: '050-111-2233',
    pathway: 'easa',
    modality: 'hybrid',
    consent: {
      rulesAccepted: true,
      legalVersion: LEGAL_DOCUMENT_VERSION,
      consentVersion: CONSENT_VERSION,
      language: 'he',
      acceptedAt: '2026-12-15T09:30:00.000Z',
    },
    ...overrides,
  };
}

function inquiryInput(overrides: Partial<Parameters<typeof submitGroundSchoolWixInquiry>[0]> = {}) {
  return {
    fullName: 'Dana Candidate',
    email: 'dana.candidate@example.test',
    phone: '050-111-2233',
    pathway: 'faa',
    modality: 'online',
    focusTopics: 'Weather charts and oral exam prep',
    ...overrides,
  };
}

beforeEach(() => {
  resetManagedWixAppAuthForTests();
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('createGroundSchoolWixCheckout & createWixCartHostedCheckout', () => {
  it('rejects unnormalizable phones with 400 CheckoutError(code: invalid_phone) before calling Wix', async () => {
    vi.stubEnv('NEXT_PUBLIC_WIX_CLIENT_ID', 'visitor-client-id');
    const router = createWixMockRouter();

    const caught = await createGroundSchoolWixCheckout(checkoutInput({ phone: '123456' })).catch((e: unknown) => e);
    expect(caught).toBeInstanceOf(CheckoutError);
    expect(caught).toMatchObject({ status: 400, code: 'invalid_phone' });
    expect(router.calls).toHaveLength(0);
  });

  it('creates Cart V2 with Wix Stores product (and env override), patches customerInfo + consent metadata, and returns HTTPS checkout URL', async () => {
    vi.stubEnv('NEXT_PUBLIC_WIX_CLIENT_ID', 'visitor-client-id');
    const router = createWixMockRouter({
      routes: [
        { match: /\/ecom\/v2\/carts$/, method: 'POST', handle: { cart: { id: 'cart-gs-1' } } },
        { match: /\/ecom\/v2\/carts\/cart-gs-1$/, method: 'PATCH', handle: { cart: { id: 'cart-gs-1' } } },
        {
          match: /\/ecom\/v2\/carts\/cart-gs-1\/get-checkout-url$/,
          method: 'POST',
          handle: { checkoutUrl: 'https://checkout.wix.com/gs-1' },
        },
      ],
    });

    const result = await createGroundSchoolWixCheckout(checkoutInput());
    expect(result).toEqual({
      kind: 'wix',
      url: 'https://checkout.wix.com/gs-1',
      cartId: 'cart-gs-1',
      amountIls: GROUND_SCHOOL_TUITION_ILS,
    });

    const [createBody] = router.bodiesFor<{
      catalogItems: Array<{ catalogReference: { appId: string; catalogItemId: string }; quantity: number }>;
    }>(/\/ecom\/v2\/carts$/, 'POST');
    expect(createBody.catalogItems).toEqual([
      { catalogReference: { appId: WIX_STORES_APP_ID, catalogItemId: WIX_GROUND_SCHOOL_PRODUCT_ID }, quantity: 1 },
    ]);
    expect(wixGroundSchoolProductId()).toBe(WIX_GROUND_SCHOOL_PRODUCT_ID);

    const [patchBody] = router.bodiesFor<{
      cart: {
        note: string;
        buyerInfo?: Record<string, unknown>;
        customerInfo?: { firstName?: string; lastName?: string; email?: string; phone?: string };
      };
    }>(/\/ecom\/v2\/carts\/cart-gs-1$/, 'PATCH');
    expect(patchBody.cart.customerInfo).toEqual({
      firstName: 'Dana',
      lastName: 'Candidate',
      email: 'dana.candidate@example.test',
      phone: '+972501112233',
    });
    expect(patchBody.cart.note).toContain(LEGAL_DOCUMENT_VERSION);
    expect(patchBody.cart.note).toContain(CONSENT_VERSION);
    expect(patchBody.cart.note).toContain('2026-12-15T09:30:00.000Z');
    expect(patchBody.cart.note).toContain('he');
    expect(patchBody.cart.note).toContain('pathway=easa');
    expect(patchBody.cart.note).toContain('modality=hybrid');

    // Env override for product ID
    vi.stubEnv('WIX_GROUND_SCHOOL_PRODUCT_ID', 'custom-gs-product-id');
    expect(wixGroundSchoolProductId()).toBe('custom-gs-product-id');
    await createGroundSchoolWixCheckout(checkoutInput());
    const overrideBodies = router.bodiesFor<{ catalogItems: Array<{ catalogReference: { catalogItemId: string } }> }>(
      /\/ecom\/v2\/carts$/,
      'POST'
    );
    expect(overrideBodies[1]?.catalogItems[0]?.catalogReference.catalogItemId).toBe('custom-gs-product-id');
  });

  it('fails closed (503 CheckoutError) when customer/consent PATCH throws a network error, and logs warning when requireCustomerPatch is false', async () => {
    vi.stubEnv('NEXT_PUBLIC_WIX_CLIENT_ID', 'visitor-client-id');
    createWixMockRouter({
      routes: [
        { match: /\/ecom\/v2\/carts$/, method: 'POST', handle: { cart: { id: 'cart-gs-net' } } },
        {
          match: /\/ecom\/v2\/carts\/cart-gs-net$/,
          method: 'PATCH',
          handle: () => {
            throw new TypeError('socket hang up');
          },
        },
        {
          match: /\/ecom\/v2\/carts\/cart-gs-net\/get-checkout-url$/,
          method: 'POST',
          handle: { checkoutUrl: 'https://checkout.wix.com/gs-net' },
        },
      ],
    });

    await expect(createGroundSchoolWixCheckout(checkoutInput())).rejects.toMatchObject({
      name: 'CheckoutError',
      status: 503,
    });

    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const soft = await createWixCartHostedCheckout({
      catalogItems: [wixCatalogLineItem(WIX_STORES_APP_ID, WIX_GROUND_SCHOOL_PRODUCT_ID)],
      customer: { fullName: 'Dana Candidate', email: 'dana@example.test', phone: '+972501112233' },
      requireCustomerPatch: false,
      logTag: '[wix:soft-test]',
      cartCreateErrorMessage: 'no cart',
      insecureUrlErrorMessage: 'insecure',
    });
    expect(soft).toEqual({ cartId: 'cart-gs-net', url: 'https://checkout.wix.com/gs-net' });
    expect(warnSpy).toHaveBeenCalledWith('[wix:soft-test] Non-fatal customerInfo prefill error:', 'TypeError');

    createWixMockRouter({
      routes: [
        { match: /\/ecom\/v2\/carts$/, method: 'POST', handle: { cart: { id: 'cart-gs-500' } } },
        { match: /\/ecom\/v2\/carts\/cart-gs-500$/, method: 'PATCH', handle: () => new Response('err', { status: 500 }) },
        {
          match: /\/ecom\/v2\/carts\/cart-gs-500\/get-checkout-url$/,
          method: 'POST',
          handle: { checkoutUrl: 'https://checkout.wix.com/gs-500' },
        },
      ],
    });
    const softStatus = await createWixCartHostedCheckout({
      catalogItems: [wixCatalogLineItem(WIX_STORES_APP_ID, WIX_GROUND_SCHOOL_PRODUCT_ID)],
      customer: { fullName: 'Dana Candidate', email: 'dana@example.test', phone: '+972501112233' },
      requireCustomerPatch: false,
      logTag: '[wix:soft-status]',
      cartCreateErrorMessage: 'no cart',
      insecureUrlErrorMessage: 'insecure',
    });
    expect(softStatus.cartId).toBe('cart-gs-500');
    expect(warnSpy).toHaveBeenCalledWith('[wix:soft-status] Non-fatal customerInfo prefill error:', 500);
  });

  it.each([
    ['http URL', { checkoutUrl: 'http://checkout.wix.com/insecure' }],
    ['javascript: URI', { checkoutUrl: 'javascript:alert(1)' }],
    ['missing checkoutUrl', {}],
    ['unparseable URL', { checkoutUrl: 'not a url' }],
  ])('rejects insecure or missing checkoutUrl (%s)', async (_label, response) => {
    vi.stubEnv('NEXT_PUBLIC_WIX_CLIENT_ID', 'visitor-client-id');
    createWixMockRouter({
      routes: [
        { match: /\/ecom\/v2\/carts$/, method: 'POST', handle: { cart: { id: 'cart-bad-url' } } },
        { match: /\/ecom\/v2\/carts\/cart-bad-url$/, method: 'PATCH', handle: { cart: { id: 'cart-bad-url' } } },
        { match: /\/ecom\/v2\/carts\/cart-bad-url\/get-checkout-url$/, method: 'POST', handle: response },
      ],
    });

    await expect(createGroundSchoolWixCheckout(checkoutInput())).rejects.toThrow(
      'Wix did not return a secure Ground School checkout URL.'
    );
  });
});

describe('submitGroundSchoolWixInquiry', () => {
  it('returns attempted:false when neither Managed App credentials nor visitor client ID is configured', async () => {
    vi.stubEnv('WIX_CLIENT_ID', '');
    vi.stubEnv('WIX_CLIENT_SECRET', '');
    vi.stubEnv('WIX_CLIENT_INSTANCE_ID', '');
    vi.stubEnv('NEXT_PUBLIC_WIX_CLIENT_ID', '');

    await expect(submitGroundSchoolWixInquiry(inquiryInput())).resolves.toEqual({ attempted: false, ok: false });
  });

  it('uses visitor-only fallback when Managed App creds are absent, respects form-ID env override, and formats single-word/blank names & blank focus_topics', async () => {
    vi.stubEnv('WIX_CLIENT_ID', '');
    vi.stubEnv('WIX_CLIENT_SECRET', '');
    vi.stubEnv('WIX_CLIENT_INSTANCE_ID', '');
    vi.stubEnv('NEXT_PUBLIC_WIX_CLIENT_ID', 'visitor-only-client');
    vi.stubEnv('WIX_GROUND_SCHOOL_FORM_ID', 'custom-gs-form-id');

    const router = createWixMockRouter({
      routes: [
        {
          match: /\/form-submission-service\/v4\/submissions$/,
          method: 'POST',
          handle: { submission: { id: 'sub-vis-1', contactId: 'contact-vis-1' } },
        },
      ],
    });

    const singleName = await submitGroundSchoolWixInquiry(inquiryInput({ fullName: 'Dana', focusTopics: '   ' }));
    expect(singleName).toEqual({
      attempted: true,
      ok: true,
      submissionId: 'sub-vis-1',
      contactId: 'contact-vis-1',
      labeled: false,
    });
    // Visitor-only mode never attempts Managed App CRM contact labeling.
    expect(router.callsFor('/contacts/v4/')).toHaveLength(0);

    const [payload] = router.bodiesFor<{ submission: { formId: string; submissions: Record<string, string> } }>(
      '/form-submission-service/v4/submissions',
      'POST'
    );
    expect(payload.submission.formId).toBe('custom-gs-form-id');
    expect(payload.submission.submissions).toEqual({
      first_name: 'Dana',
      email: 'dana.candidate@example.test',
      phone: '+972501112233',
      pathway: 'faa',
      modality: 'online',
    });
    expect('last_name' in payload.submission.submissions).toBe(false);
    expect('focus_topics' in payload.submission.submissions).toBe(false);

    // Blank name defaults to SimDream and default form ID applies when override is cleared
    vi.stubEnv('WIX_GROUND_SCHOOL_FORM_ID', '');
    await submitGroundSchoolWixInquiry(inquiryInput({ fullName: '   ' }));
    const payloads = router.bodiesFor<{ submission: { formId: string; submissions: Record<string, string> } }>(
      '/form-submission-service/v4/submissions',
      'POST'
    );
    expect(payloads[1]?.submission.formId).toBe(WIX_GROUND_SCHOOL_FORM_ID);
    expect(payloads[1]?.submission.submissions.first_name).toBe('SimDream');
  });

  it('caches Ground School contact label key, invalidates on auth-epoch reset, attaches AbortSignal, and degrades cleanly on label errors', async () => {
    stubManagedWixEnv();
    let labelCreateMode: 'ok' | 'http500' | 'malformed' | 'throw' = 'ok';
    let attachMode: 'ok' | 'http500' | 'throw' = 'ok';

    const router = createWixMockRouter({
      routes: [
        {
          match: /\/form-submission-service\/v4\/submissions$/,
          method: 'POST',
          handle: { submission: { id: 'sub-1', contactId: 'contact-1' } },
        },
        {
          match: /\/contacts\/v4\/labels$/,
          method: 'POST',
          handle: () => {
            if (labelCreateMode === 'http500') return new Response('err', { status: 500 });
            if (labelCreateMode === 'malformed') return jsonResponse({ label: { key: '   ' } });
            if (labelCreateMode === 'throw') throw new Error('label network error');
            return jsonResponse({ label: { key: 'custom.ground-school' } });
          },
        },
        {
          match: /\/contacts\/v4\/contacts\/contact-1\/labels$/,
          method: 'POST',
          handle: () => {
            if (attachMode === 'http500') return new Response('err', { status: 502 });
            if (attachMode === 'throw') throw new Error('attach network error');
            return jsonResponse({});
          },
        },
      ],
    });

    // 1st call creates label + attaches it, both with AbortSignal
    const first = await submitGroundSchoolWixInquiry(inquiryInput());
    expect(first).toEqual({
      attempted: true,
      ok: true,
      submissionId: 'sub-1',
      contactId: 'contact-1',
      labeled: true,
    });
    expect(router.callsFor(/\/contacts\/v4\/labels$/, 'POST')).toHaveLength(1);
    expect(router.callsFor(/\/contacts\/v4\/labels$/, 'POST')[0]?.signal).toBeInstanceOf(AbortSignal);
    expect(router.bodiesFor(/\/contacts\/v4\/labels$/, 'POST')[0]).toEqual({
      displayName: WIX_GROUND_SCHOOL_CONTACT_LABEL,
    });
    expect(router.callsFor(/\/contacts\/v4\/contacts\/contact-1\/labels$/, 'POST')[0]?.signal).toBeInstanceOf(
      AbortSignal
    );

    // 2nd call reuses cached label key (still only 1 POST /contacts/v4/labels)
    const second = await submitGroundSchoolWixInquiry(inquiryInput());
    expect(second.labeled).toBe(true);
    expect(router.callsFor(/\/contacts\/v4\/labels$/, 'POST')).toHaveLength(1);
    expect(router.callsFor(/\/contacts\/v4\/contacts\/contact-1\/labels$/, 'POST')).toHaveLength(2);

    // Attach non-OK & throw degrade to labeled:false while submission stays ok:true
    attachMode = 'http500';
    expect(await submitGroundSchoolWixInquiry(inquiryInput())).toMatchObject({ attempted: true, ok: true, labeled: false });
    attachMode = 'throw';
    expect(await submitGroundSchoolWixInquiry(inquiryInput())).toMatchObject({ attempted: true, ok: true, labeled: false });

    // Auth-epoch invalidation forces a fresh label lookup; non-OK / malformed / throw degrade to labeled:false
    attachMode = 'ok';
    for (const mode of ['http500', 'malformed', 'throw'] as const) {
      resetManagedWixAppAuthForTests();
      labelCreateMode = mode;
      const degraded = await submitGroundSchoolWixInquiry(inquiryInput());
      expect(degraded, mode).toEqual({
        attempted: true,
        ok: true,
        submissionId: 'sub-1',
        contactId: 'contact-1',
        labeled: false,
      });
    }

    // Recovery after auth-epoch reset re-populates label cache
    resetManagedWixAppAuthForTests();
    labelCreateMode = 'ok';
    expect((await submitGroundSchoolWixInquiry(inquiryInput())).labeled).toBe(true);
  });
});
