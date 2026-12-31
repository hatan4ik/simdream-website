import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { POST as groundSchoolCheckoutPost } from '@/app/api/ground-school/checkout/route';
import { POST as groundSchoolInquiriesPost } from '@/app/api/ground-school/inquiries/route';
import { formatGroundSchoolIls, formatGroundSchoolTuition } from '@/components/ground-school/format-tuition';
import { GroundSchoolInstructorSection } from '@/components/ground-school/GroundSchoolInstructorSection';
import { GroundSchoolOralPrepSection } from '@/components/ground-school/GroundSchoolOralPrepSection';
import {
  GROUND_SCHOOL_COURSES,
  GROUND_SCHOOL_INSTRUCTOR,
  GROUND_SCHOOL_INSTRUCTOR_OLEG,
  GROUND_SCHOOL_ORAL_PREP,
  GROUND_SCHOOL_TUITION_ILS,
} from '@/lib/ground-school/constants';
import { GROUND_SCHOOL_COPY } from '@/lib/ground-school/copy';
import { GROUND_SCHOOL_COPY_AR } from '@/lib/ground-school/copy/ar';
import { GROUND_SCHOOL_COPY_EN } from '@/lib/ground-school/copy/en';
import { GROUND_SCHOOL_COPY_HE } from '@/lib/ground-school/copy/he';
import { CONSENT_VERSION, LEGAL_DOCUMENT_VERSION } from '@/lib/legal/versions';
import { resetInMemoryRateLimitsForTests } from '@/lib/security/rate-limit';
import * as sendgrid from '@/lib/sendgrid';
import {
  type GroundSchoolCheckoutCommand,
  groundSchoolCheckoutSchema,
  groundSchoolInquirySchema,
} from '@/lib/validation';
import { CheckoutError, createWixCartHostedCheckout } from '@/lib/wix/cart-v2-server';
import { wixCatalogLineItem } from '@/lib/wix/cart-v2-shared';
import {
  WIX_GROUND_SCHOOL_CONTACT_LABEL,
  WIX_GROUND_SCHOOL_FORM_ID,
  WIX_GROUND_SCHOOL_PRODUCT_ID,
  WIX_GROUND_SCHOOL_PRODUCT_IDS,
  WIX_STORES_APP_ID,
  wixGroundSchoolProductId,
} from '@/lib/wix/catalog';
import { createGroundSchoolWixCheckout, submitGroundSchoolWixInquiry } from '@/lib/wix/ground-school';
import { resetManagedWixAppAuthForTests } from '@/lib/wix/managed-app-auth';
import { stubFetchRoutes } from './_support/fetch-stub';
import { ALL_LANGUAGES } from './_support/i18n-helpers';
import { findEl, createFakeEventTarget, withMockedReact } from './_support/react-hook-harness';
import { createWixMockRouter, jsonResponse, stubManagedWixEnv } from './_support/wix-mock-harness';

const checkoutInput = (overrides: Partial<GroundSchoolCheckoutCommand> = {}): GroundSchoolCheckoutCommand => ({
  courseId: 'ppl', fullName: 'Dana Candidate', email: '  dana.candidate@example.test  ', phone: '050-111-2233', pathway: 'easa', modality: 'hybrid',
  consent: { rulesAccepted: true, legalVersion: LEGAL_DOCUMENT_VERSION, consentVersion: CONSENT_VERSION, language: 'he', acceptedAt: '2026-12-15T09:30:00.000Z' },
  ...overrides,
});
const inquiryInput = (overrides: Partial<Parameters<typeof submitGroundSchoolWixInquiry>[0]> = {}) => ({
  fullName: 'Dana Candidate', email: 'dana.candidate@example.test', phone: '050-111-2233', pathway: 'faa', modality: 'online',
  focusTopics: 'Weather charts and oral exam prep', ...overrides,
});
const mockCartRouter = (
  cartId: string,
  patchHandle: unknown = { cart: { id: cartId } },
  checkoutHandle: unknown = { checkoutUrl: `https://checkout.wix.com/${cartId}` }
) =>
  createWixMockRouter({
    routes: [
      { match: /\/ecom\/v2\/carts$/, method: 'POST', handle: { cart: { id: cartId } } },
      { match: new RegExp(`/ecom/v2/carts/${cartId}$`), method: 'PATCH', handle: patchHandle as never },
      { match: new RegExp(`/ecom/v1/checkouts/${cartId}$`), method: 'PATCH', handle: { checkout: { id: cartId } } },
      { match: new RegExp(`/ecom/v2/carts/${cartId}/get-checkout-url$`), method: 'POST', handle: checkoutHandle as never },
    ],
  });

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
    const router = mockCartRouter('cart-gs-1', undefined, { checkoutUrl: 'https://checkout.wix.com/gs-1' });

    expect(await createGroundSchoolWixCheckout(checkoutInput({ birthDate: '1992-04-10' }))).toEqual({
      kind: 'wix', url: 'https://checkout.wix.com/gs-1?lang=he', cartId: 'cart-gs-1', amountIls: GROUND_SCHOOL_TUITION_ILS,
    });

    const [createBody] = router.bodiesFor<{ catalogItems: Array<{ catalogReference: { appId: string; catalogItemId: string }; quantity: number }> }>(/\/ecom\/v2\/carts$/, 'POST');
    expect(createBody.catalogItems).toEqual([{ catalogReference: { appId: WIX_STORES_APP_ID, catalogItemId: WIX_GROUND_SCHOOL_PRODUCT_ID }, quantity: 1 }]);
    expect(router.callsFor(/\/ecom\/v2\/carts$/, 'POST')[0]?.signal).toBeInstanceOf(AbortSignal);
    expect(wixGroundSchoolProductId()).toBe(WIX_GROUND_SCHOOL_PRODUCT_ID);

    const [patchBody, birthPatchBody] = router.bodiesFor<{ cart: { note?: string; customerInfo?: Record<string, string>; extendedFields?: unknown } }>(/\/ecom\/v2\/carts\/cart-gs-1$/, 'PATCH');
    expect(patchBody.cart.customerInfo).toEqual({ firstName: 'Dana', lastName: 'Candidate', email: 'dana.candidate@example.test', phone: '+972501112233' });
    expect(birthPatchBody?.cart.extendedFields).toEqual({ namespaces: { _user_fields: { form_field: '1992-04-10' } } });
    for (const token of [LEGAL_DOCUMENT_VERSION, CONSENT_VERSION, '2026-12-15T09:30:00.000Z', 'he', 'pathway=easa', 'modality=hybrid']) {
      expect(patchBody.cart.note).toContain(token);
    }
    // Ground School (Wix Stores product) also prefills Checkout V1 shipping/billing contact
    expect(router.callsFor(/\/ecom\/v1\/checkouts\/cart-gs-1$/, 'PATCH')).toHaveLength(1);

    vi.stubEnv('WIX_GROUND_SCHOOL_PRODUCT_ID', 'custom-gs-product-id');
    expect(wixGroundSchoolProductId()).toBe('custom-gs-product-id');
    await createGroundSchoolWixCheckout(checkoutInput());
    const overrideBodies = router.bodiesFor<{ catalogItems: Array<{ catalogReference: { catalogItemId: string } }> }>(/\/ecom\/v2\/carts$/, 'POST');
    expect(overrideBodies[1]?.catalogItems[0]?.catalogReference.catalogItemId).toBe('custom-gs-product-id');

    // IFR & CPL tracks route to their dedicated Wix Stores products, env overrides, and authoritative ILS prices
    expect(await createGroundSchoolWixCheckout(checkoutInput({ courseId: 'ifr' }))).toMatchObject({
      amountIls: GROUND_SCHOOL_COURSES.ifr.tuitionIls,
    });
    expect(await createGroundSchoolWixCheckout(checkoutInput({ courseId: 'cpl' }))).toMatchObject({
      amountIls: GROUND_SCHOOL_COURSES.cpl.tuitionIls,
    });
    vi.stubEnv('WIX_GROUND_SCHOOL_IFR_PRODUCT_ID', 'custom-ifr-product-id');
    vi.stubEnv('WIX_GROUND_SCHOOL_CPL_PRODUCT_ID', 'custom-cpl-product-id');
    expect([wixGroundSchoolProductId('ifr'), wixGroundSchoolProductId('cpl')]).toEqual([
      'custom-ifr-product-id',
      'custom-cpl-product-id',
    ]);
    await createGroundSchoolWixCheckout(checkoutInput({ courseId: 'ifr' }));
    await createGroundSchoolWixCheckout(checkoutInput({ courseId: 'cpl' }));
    const allCreateBodies = router.bodiesFor<{ catalogItems: Array<{ catalogReference: { catalogItemId: string } }> }>(/\/ecom\/v2\/carts$/, 'POST');
    expect(allCreateBodies[2]?.catalogItems[0]?.catalogReference.catalogItemId).toBe(WIX_GROUND_SCHOOL_PRODUCT_IDS.ifr);
    expect(allCreateBodies[3]?.catalogItems[0]?.catalogReference.catalogItemId).toBe(WIX_GROUND_SCHOOL_PRODUCT_IDS.cpl);
    expect(allCreateBodies[4]?.catalogItems[0]?.catalogReference.catalogItemId).toBe('custom-ifr-product-id');
    expect(allCreateBodies[5]?.catalogItems[0]?.catalogReference.catalogItemId).toBe('custom-cpl-product-id');
  });

  it('wires FAA Private Pilot Oral Exam Prep (ppl-oral) checkout, env override, inquiry pathway tag, and Zod schemas', async () => {
    vi.stubEnv('NEXT_PUBLIC_WIX_CLIENT_ID', 'visitor-client-id');
    const router = mockCartRouter('cart-gs-oral', undefined, { checkoutUrl: 'https://checkout.wix.com/gs-oral' });

    const oralDefaultProductId = wixGroundSchoolProductId('ppl-oral');
    expect(oralDefaultProductId).toBe(WIX_GROUND_SCHOOL_PRODUCT_IDS['ppl-oral']);

    expect(await createGroundSchoolWixCheckout(checkoutInput({ courseId: 'ppl-oral', pathway: 'faa', modality: 'in_person' }))).toEqual({
      kind: 'wix',
      url: 'https://checkout.wix.com/gs-oral?lang=he',
      cartId: 'cart-gs-oral',
      amountIls: 3_000,
    });

    const [createBody] = router.bodiesFor<{ catalogItems: Array<{ catalogReference: { appId: string; catalogItemId: string }; quantity: number }> }>(
      /\/ecom\/v2\/carts$/,
      'POST'
    );
    expect(createBody.catalogItems).toEqual([
      { catalogReference: { appId: WIX_STORES_APP_ID, catalogItemId: oralDefaultProductId }, quantity: 1 },
    ]);

    const [patchBody] = router.bodiesFor<{ cart: { note?: string } }>(/\/ecom\/v2\/carts\/cart-gs-oral$/, 'PATCH');
    expect(patchBody.cart.note).toContain('course=ppl-oral/FAA-S-ACS-6C');
    expect(patchBody.cart.note).toContain('6h / 3x2h');
    expect(patchBody.cart.note).toContain('pathway=faa');
    expect(patchBody.cart.note).toContain('modality=in_person');

    vi.stubEnv('WIX_GROUND_SCHOOL_PPL_ORAL_PRODUCT_ID', 'custom-ppl-oral-product-id');
    expect(wixGroundSchoolProductId('ppl-oral')).toBe('custom-ppl-oral-product-id');
    await createGroundSchoolWixCheckout(checkoutInput({ courseId: 'ppl-oral' }));
    const createBodies = router.bodiesFor<{ catalogItems: Array<{ catalogReference: { catalogItemId: string } }> }>(
      /\/ecom\/v2\/carts$/,
      'POST'
    );
    expect(createBodies[1]?.catalogItems[0]?.catalogReference.catalogItemId).toBe('custom-ppl-oral-product-id');

    const inquiryRouter = createWixMockRouter({
      routes: [
        {
          match: /\/form-submission-service\/v4\/submissions$/,
          method: 'POST',
          handle: { submission: { id: 'sub-oral-1', contactId: 'contact-oral-1' } },
        },
      ],
    });
    const inquiryRes = await submitGroundSchoolWixInquiry(inquiryInput({ courseId: 'ppl-oral', pathway: 'faa' }));
    expect(inquiryRes).toMatchObject({ attempted: true, ok: true });
    const [inquiryPayload] = inquiryRouter.bodiesFor<{ submission: { submissions: { pathway: string } } }>(
      '/form-submission-service/v4/submissions',
      'POST'
    );
    expect(inquiryPayload.submission.submissions.pathway).toBe('faa:PPL-ORAL (FAA-S-ACS-6C)');

    expect(groundSchoolCheckoutSchema.safeParse(checkoutInput({ courseId: 'ppl-oral' })).success).toBe(true);
    expect(groundSchoolCheckoutSchema.safeParse({ ...checkoutInput(), courseId: 'invalid-track' }).success).toBe(false);
    expect(groundSchoolInquirySchema.safeParse({ ...inquiryInput({ courseId: 'ppl-oral' }), consent: true }).success).toBe(true);
    expect(groundSchoolInquirySchema.safeParse({ ...inquiryInput(), courseId: 'invalid-track', consent: true }).success).toBe(false);
  });

  it('routes POST /api/ground-school/checkout and /inquiries for IFR/CPL and rejects invalid courseId (atpl) with 400', async () => {
    resetInMemoryRateLimitsForTests();
    vi.stubEnv('NEXT_PUBLIC_WIX_CLIENT_ID', 'visitor-client-id');
    mockCartRouter('cart-gs-route', undefined, { checkoutUrl: 'https://checkout.wix.com/gs-route' });
    const postCheckout = (body: Record<string, unknown>) =>
      groundSchoolCheckoutPost(
        new Request('https://simdream.co.il/api/ground-school/checkout', {
          method: 'POST',
          headers: { Origin: 'https://simdream.co.il', 'Content-Type': 'application/json', 'x-forwarded-for': '198.51.100.88' },
          body: JSON.stringify(body),
        })
      );
    for (const [courseId, expectedIls] of [['ifr', 4_500], ['cpl', 3_600]] as const) {
      const res = await postCheckout(checkoutInput({ courseId }));
      expect(res.status).toBe(201);
      await expect(res.json()).resolves.toMatchObject({ kind: 'wix', amountIls: expectedIls });
    }
    expect((await postCheckout({ ...checkoutInput(), courseId: 'atpl' })).status).toBe(400);

    // Inquiries route: IFR/CPL succeed with course-tagged pathway, invalid courseId returns 400
    vi.stubEnv('SENDGRID_API_KEY', 'SG.simdream-test-ground-school-key');
    const inquiryRouter = createWixMockRouter({
      routes: [
        {
          match: /\/form-submission-service\/v4\/submissions$/,
          method: 'POST',
          handle: { submission: { id: 'sub-track-1', contactId: 'contact-track-1' } },
        },
      ],
    });
    const emailSpy = vi.spyOn(sendgrid, 'sendGroundSchoolInquiryEmail').mockResolvedValue({ success: true, message: 'ok' });
    const postInquiry = (body: Record<string, unknown>) =>
      groundSchoolInquiriesPost(
        new Request('https://simdream.co.il/api/ground-school/inquiries', {
          method: 'POST',
          headers: { Origin: 'https://simdream.co.il', 'Content-Type': 'application/json', 'x-forwarded-for': '198.51.100.89' },
          body: JSON.stringify(body),
        })
      );
    expect((await postInquiry({ ...inquiryInput({ courseId: 'ifr', pathway: 'faa' }), consent: true })).status).toBe(201);
    expect((await postInquiry({ ...inquiryInput({ courseId: 'cpl', pathway: 'easa' }), consent: true })).status).toBe(201);
    expect((await postInquiry({ ...inquiryInput(), courseId: 'atpl', consent: true })).status).toBe(400);
    expect(emailSpy).toHaveBeenCalledTimes(2);
    const pathways = inquiryRouter
      .bodiesFor<{ submission: { submissions: { pathway: string } } }>('/form-submission-service/v4/submissions', 'POST')
      .map((b) => b.submission.submissions.pathway);
    expect(pathways).toEqual(['faa:IFR (IRA)', 'easa:CPL (CAX)']);
  });

  it('fails closed (503 CheckoutError) when customer/consent PATCH throws a network error, and logs warning when requireCustomerPatch is false', async () => {
    vi.stubEnv('NEXT_PUBLIC_WIX_CLIENT_ID', 'visitor-client-id');
    mockCartRouter('cart-gs-net', () => { throw new TypeError('socket hang up'); }, { checkoutUrl: 'https://checkout.wix.com/gs-net' });
    await expect(createGroundSchoolWixCheckout(checkoutInput())).rejects.toMatchObject({ name: 'CheckoutError', status: 503 });

    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const softOpts = (logTag: string) => ({
      catalogItems: [wixCatalogLineItem(WIX_STORES_APP_ID, WIX_GROUND_SCHOOL_PRODUCT_ID)],
      customer: { fullName: 'Dana Candidate', email: 'dana@example.test', phone: '+972501112233' },
      requireCustomerPatch: false, logTag, cartCreateErrorMessage: 'no cart', insecureUrlErrorMessage: 'insecure',
    });
    expect(await createWixCartHostedCheckout(softOpts('[wix:soft-test]'))).toEqual({ cartId: 'cart-gs-net', url: 'https://checkout.wix.com/gs-net' });
    expect(warnSpy).toHaveBeenCalledWith('[wix:soft-test] Non-fatal customerInfo prefill error:', 'TypeError');

    mockCartRouter('cart-gs-500', () => new Response('err', { status: 500 }), { checkoutUrl: 'https://checkout.wix.com/gs-500' });
    expect((await createWixCartHostedCheckout(softOpts('[wix:soft-status]'))).cartId).toBe('cart-gs-500');
    expect(warnSpy).toHaveBeenCalledWith('[wix:soft-status] Non-fatal customerInfo prefill error:', 500);
  });

  it.each([
    ['http URL', { checkoutUrl: 'http://checkout.wix.com/insecure' }],
    ['javascript: URI', { checkoutUrl: 'javascript:alert(1)' }],
    ['missing checkoutUrl', {}],
    ['unparseable URL', { checkoutUrl: 'not a url' }],
  ])('rejects insecure or missing checkoutUrl (%s)', async (_label, response) => {
    vi.stubEnv('NEXT_PUBLIC_WIX_CLIENT_ID', 'visitor-client-id');
    mockCartRouter('cart-bad-url', undefined, response);
    await expect(createGroundSchoolWixCheckout(checkoutInput())).rejects.toThrow('Wix did not return a secure Ground School checkout URL.');
  });

  it('throws cartCreateErrorMessage when Cart V2 returns no cart.id', async () => {
    vi.stubEnv('NEXT_PUBLIC_WIX_CLIENT_ID', 'visitor-client-id');
    createWixMockRouter({ routes: [{ match: /\/ecom\/v2\/carts$/, method: 'POST', handle: { cart: {} } }] });
    await expect(createGroundSchoolWixCheckout(checkoutInput())).rejects.toThrow(
      'Wix did not create a Ground School checkout cart.'
    );
  });

  it('forwards optional mediaReleaseAccepted (true, false, omitted) into the Cart V2 consent note', async () => {
    vi.stubEnv('NEXT_PUBLIC_WIX_CLIENT_ID', 'visitor-client-id');
    const router = mockCartRouter('cart-gs-media', undefined, { checkoutUrl: 'https://checkout.wix.com/gs-media' });
    const baseConsent = checkoutInput().consent;

    await createGroundSchoolWixCheckout(checkoutInput({ consent: { ...baseConsent, mediaReleaseAccepted: true } }));
    await createGroundSchoolWixCheckout(checkoutInput({ consent: { ...baseConsent, mediaReleaseAccepted: false } }));
    await createGroundSchoolWixCheckout(checkoutInput({ consent: baseConsent }));

    const notes = router
      .bodiesFor<{ cart: { note?: string } }>(/\/ecom\/v2\/carts\/cart-gs-media$/, 'PATCH')
      .map((body) => body.cart.note ?? '');

    expect(notes).toHaveLength(3);
    expect(notes[0]).toContain('optional promotional filming & media release (Ch. 15) = accepted;');
    expect(notes[1]).toContain('optional promotional filming & media release (Ch. 15) = declined;');
    expect(notes[2]).not.toContain('optional promotional filming & media release');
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
    // Visitor-only mode never attempts Managed App CRM contact labeling, and enforces a timeout on Forms V4.
    expect(router.callsFor('/contacts/v4/')).toHaveLength(0);
    expect(router.callsFor('/form-submission-service/v4/submissions', 'POST')[0]?.signal).toBeInstanceOf(AbortSignal);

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
    expect(router.callsFor(/\/form-submission-service\/v4\/submissions$/, 'POST')[0]?.signal).toBeInstanceOf(
      AbortSignal
    );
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
    expect(router.callsFor(/\/form-submission-service\/v4\/submissions$/, 'POST')[0]?.signal).toBeInstanceOf(
      AbortSignal
    );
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

  it('degrades cleanly on Managed App HTTP error, timeout throw, and non-JSON 200 body', async () => {
    stubManagedWixEnv();
    let mode: 'http502' | 'timeout' | 'badjson' = 'http502';
    createWixMockRouter({
      routes: [
        {
          match: /\/form-submission-service\/v4\/submissions$/,
          method: 'POST',
          handle: () => {
            if (mode === 'http502') return new Response('bad gateway', { status: 502 });
            if (mode === 'badjson') return new Response('not-json', { status: 200 });
            throw new DOMException('timed out', 'TimeoutError');
          },
        },
      ],
    });
    expect(await submitGroundSchoolWixInquiry(inquiryInput())).toEqual({ attempted: true, ok: false });
    mode = 'timeout';
    expect(await submitGroundSchoolWixInquiry(inquiryInput())).toEqual({ attempted: true, ok: false });
    mode = 'badjson';
    expect(await submitGroundSchoolWixInquiry(inquiryInput())).toEqual({ attempted: true, ok: true, labeled: false });
  });
});

describe('GroundSchoolCheckoutCard bfcache recovery and double-submit guard', () => {
  it('blocks duplicate concurrent submits via inFlightRef and resets redirecting state on persisted pageshow', async () => {
    const events = createFakeEventTarget<PageTransitionEvent>();
    const assign = vi.fn();
    vi.stubGlobal('window', {
      location: { assign },
      addEventListener: events.addEventListener,
      removeEventListener: events.removeEventListener,
    });

    let resolveFetch!: (res: Response) => void;
    const fetchStub = stubFetchRoutes([], () => new Promise<Response>((resolve) => { resolveFetch = resolve; }));

    try {
      await withMockedReact(async ({ harness: h }) => {
        vi.doMock('@/components/booking/hooks', () => ({
          useBookingConsent: () => ({ validate: () => null, accepted: true, setAccepted: vi.fn(), error: '' }),
        }));
        vi.doMock('@/lib/customer/customer-draft', () => ({
          useCustomerContactSeed: () => ({
            draft: { fullName: '', email: '', phone: '', birthDate: '1991-06-15' },
            updateCustomerDraft: vi.fn(),
          }),
        }));

        const { GROUND_SCHOOL_COPY_HE } = await import('@/lib/ground-school/copy/he');
        const { GroundSchoolCheckoutCard } = await import('@/components/ground-school/GroundSchoolCheckoutCard');
        const renderTree = () => {
          h.beginRender();
          const tree = GroundSchoolCheckoutCard({ copy: GROUND_SCHOOL_COPY_HE, language: 'he' });
          h.flushChangedEffects();
          return tree;
        };

        const tree1 = renderTree();
        const form1 = findEl(tree1, (el) => el.type === 'form');
        expect(form1).not.toBeNull();
        const onSubmit1 = form1!.props!.onSubmit as (e: { preventDefault: () => void }) => Promise<void>;

        // Rapid double-submit fires only one /api/ground-school/checkout request (inheriting customerDraft.birthDate)
        const firstSubmit = onSubmit1({ preventDefault: vi.fn() });
        const secondSubmit = onSubmit1({ preventDefault: vi.fn() });
        expect(fetchStub.spy).toHaveBeenCalledTimes(1);
        const postedInit = fetchStub.calls[0]?.init;
        expect(JSON.parse(String(postedInit?.body ?? '{}'))).toMatchObject({ birthDate: '1991-06-15' });

        resolveFetch(jsonResponse({ url: 'https://checkout.wix.com/gs-bfcache' }));
        await Promise.all([firstSubmit, secondSubmit]);
        expect(assign).toHaveBeenCalledWith('https://checkout.wix.com/gs-bfcache');

        // While redirecting, button is disabled and another submit is ignored
        const treeRedirecting = renderTree();
        const btnRedirecting = findEl(treeRedirecting, (el) => el.props?.type === 'submit');
        expect(btnRedirecting?.props?.disabled).toBe(true);
        const onSubmitRedirecting = findEl(treeRedirecting, (el) => el.type === 'form')!.props!.onSubmit as (e: { preventDefault: () => void }) => Promise<void>;
        await onSubmitRedirecting({ preventDefault: vi.fn() });
        expect(fetchStub.spy).toHaveBeenCalledTimes(1);

        // Persisted pageshow (Browser Back from Wix Checkout) unlocks button and inFlightRef
        events.dispatch('pageshow', { persisted: true } as PageTransitionEvent);
        const treeRestored = renderTree();
        const btnRestored = findEl(treeRestored, (el) => el.props?.type === 'submit');
        expect(btnRestored?.props?.disabled).toBe(false);

        // Selecting ppl-oral renders all 4 offering pills and switches heading/tuition to oralPrep copy
        const onSelectCourse = vi.fn();
        h.beginRender();
        const oralTree = GroundSchoolCheckoutCard({
          copy: GROUND_SCHOOL_COPY_HE,
          language: 'he',
          courseId: 'ppl-oral',
          onSelectCourse,
        });
        h.flushChangedEffects();
        for (const id of ['ppl', 'ifr', 'cpl', 'ppl-oral'] as const) {
          const pill = findEl(oralTree, (el) => el.props?.['data-testid'] === `ground-school-checkout-${id}`);
          expect(pill, `checkout pill ${id}`).not.toBeNull();
          expect(pill?.props?.['aria-pressed']).toBe(id === 'ppl-oral');
        }
        const oralHeading = findEl(oralTree, (el) => el.props?.id === 'ground-school-checkout');
        expect(JSON.stringify(oralHeading)).toContain(GROUND_SCHOOL_COPY_HE.oralPrep.checkoutTitle);
        expect(JSON.stringify(oralTree)).toContain(GROUND_SCHOOL_COPY_HE.oralPrep.tuitionLabel);
        expect(JSON.stringify(oralTree)).toContain(GROUND_SCHOOL_COPY_HE.oralPrep.tuitionDetail);
        expect(JSON.stringify(oralTree)).toContain(formatGroundSchoolTuition('he', 'ppl-oral'));
      }, {
        extraReact: () => ({ useId: () => 'gs-checkout-id' }),
        unmock: ['@/components/booking/hooks', '@/lib/customer/customer-draft'],
      });
    } finally {
      vi.unstubAllGlobals();
    }
  });
});

describe('formatGroundSchoolTuition & GroundSchoolOralPrepSection', () => {
  const EASTERN_ARABIC_DIGITS = /[\u0660-\u0669]/;
  const HEBREW_SCRIPT = /[\u0590-\u05FF]/;

  it('formats ppl-oral tuition (3,000 ILS) and hourly rate (500 ILS) in he, en, and ar with Western Latin digits', () => {
    for (const lang of ['he', 'en', 'ar'] as const) {
      const tuition = formatGroundSchoolTuition(lang, 'ppl-oral');
      expect(tuition, `tuition.${lang}`).toMatch(/3[,. \u00A0\u202F]?000/);
      expect(EASTERN_ARABIC_DIGITS.test(tuition), `western digits tuition.${lang}`).toBe(false);

      const hourly = formatGroundSchoolIls(lang, GROUND_SCHOOL_ORAL_PREP.hourlyRateIls);
      expect(hourly, `hourly.${lang}`).toMatch(/500/);
      expect(EASTERN_ARABIC_DIGITS.test(hourly), `western digits hourly.${lang}`).toBe(false);
    }
  });

  it.each([
    ['en', GROUND_SCHOOL_COPY_EN],
    ['he', GROUND_SCHOOL_COPY_HE],
    ['ar', GROUND_SCHOOL_COPY_AR],
  ] as const)(
    'server-renders GroundSchoolOralPrepSection in %s with 3 sessions, 5 benefits, button CTAs, and clean script isolation',
    (language, copy) => {
      const html = renderToStaticMarkup(
        React.createElement(GroundSchoolOralPrepSection, {
          copy: copy.oralPrep,
          language,
          onSelectCheckout: vi.fn(),
          onSelectInquiry: vi.fn(),
        })
      );

      const plainText = html
        .replace(/<[^>]+>/g, '')
        .replace(/&amp;/g, '&')
        .replace(/&#x27;/g, "'")
        .replace(/&quot;/g, '"');

      expect(html).toContain('id="oral-exam-prep"');
      expect(html).toContain('aria-labelledby="ground-school-oral-prep-title"');
      expect(plainText).toMatch(/3[,. \u00A0\u202F]?000/);
      expect(plainText).toContain(GROUND_SCHOOL_ORAL_PREP.acsCode);
      expect(plainText).toContain(GROUND_SCHOOL_INSTRUCTOR.name);
      expect(plainText).toContain(GROUND_SCHOOL_INSTRUCTOR.credentials);
      expect(plainText).toContain(copy.oralPrep.disclosureNote);

      const orderedLists = html.match(/<ol\b[\s\S]*?<\/ol>/g) ?? [];
      expect(orderedLists).toHaveLength(2);
      expect(orderedLists[0]?.match(/<li\b/g) ?? []).toHaveLength(3);
      expect(orderedLists[1]?.match(/<li\b/g) ?? []).toHaveLength(5);

      expect(copy.oralPrep.sessions).toHaveLength(3);
      for (const session of copy.oralPrep.sessions) {
        expect(plainText).toContain(session.title);
      }

      expect(copy.oralPrep.benefits).toHaveLength(5);
      for (const benefit of copy.oralPrep.benefits) {
        expect(plainText).toContain(benefit.title);
      }

      const buttonMatches = html.match(/data-ui-control="button"/g) ?? [];
      expect(buttonMatches.length).toBeGreaterThanOrEqual(2);

      if (language === 'ar') {
        expect(HEBREW_SCRIPT.test(plainText)).toBe(false);
        expect(EASTERN_ARABIC_DIGITS.test(plainText)).toBe(false);
      }
    }
  );

  it.each(ALL_LANGUAGES.map((language) => [language, GROUND_SCHOOL_COPY[language]] as const))(
    'renders GroundSchoolInstructorSection in %s with both Idan Eisenberg and Oleg Kazak spotlights',
    (language, copy) => {
      const html = renderToStaticMarkup(React.createElement(GroundSchoolInstructorSection, { copy }));
      const plainText = html.replace(/<[^>]+>/g, '');

      expect(html).toContain('id="lead-instructor"');
      expect(html).toContain(`src="${GROUND_SCHOOL_INSTRUCTOR.photoSrc}"`);
      expect(html).toContain(`width="${GROUND_SCHOOL_INSTRUCTOR.photoWidth}"`);
      expect(html).toContain(`height="${GROUND_SCHOOL_INSTRUCTOR.photoHeight}"`);
      expect(plainText).toContain(GROUND_SCHOOL_INSTRUCTOR.name);
      expect(plainText).toContain(GROUND_SCHOOL_INSTRUCTOR.fullCredentials);
      expect(plainText).toContain('86');
      expect(plainText).toContain('Hawker 800XPi');
      expect(plainText).toContain('Gadfin Ltd.');

      expect(html).toContain(`id="instructor-${GROUND_SCHOOL_INSTRUCTOR_OLEG.id}"`);
      expect(html).toContain(`src="${GROUND_SCHOOL_INSTRUCTOR_OLEG.photoSrc}"`);
      expect(html).toContain(`width="${GROUND_SCHOOL_INSTRUCTOR_OLEG.photoWidth}"`);
      expect(html).toContain(`height="${GROUND_SCHOOL_INSTRUCTOR_OLEG.photoHeight}"`);
      expect(plainText).toContain(GROUND_SCHOOL_INSTRUCTOR_OLEG.name);
      expect(plainText).toContain(GROUND_SCHOOL_INSTRUCTOR_OLEG.fullCredentials);
      expect(plainText).toContain('Gold Seal');
      expect(plainText).toContain('50');
      expect(plainText).toContain('MBA');

      expect(html.match(/<li\b/g) ?? []).toHaveLength(8);

      if (language === 'ar') {
        expect(HEBREW_SCRIPT.test(plainText)).toBe(false);
        expect(EASTERN_ARABIC_DIGITS.test(plainText)).toBe(false);
      }
    }
  );
});
