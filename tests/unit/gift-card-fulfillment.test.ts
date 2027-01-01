import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { WIX_GIFT_CARD_PRODUCT_ID, WIX_GIFT_CARDS_APP_ID, WIX_SERVICE_IDS } from '@/lib/wix/catalog';
import { sendDigitalGiftCardEmails } from '@/lib/wix/gift-card-email';
import { fulfillDigitalGiftCardOrderPaid, revokeDigitalGiftCardOrderReversed } from '@/lib/wix/gift-card-fulfillment';
import { verifyWixLoyaltyWebhookRequest, type WixOrderWebhookEvent } from '@/lib/wix/loyalty-webhooks';
import { resetManagedWixAppAuthForTests } from '@/lib/wix/managed-app-auth';
import { ALL_LANGUAGES, ARABIC_RE, HEBREW_RE, findCopyHygieneViolations } from './_support/i18n-helpers';
import { signCliOrderWebhook } from './_support/wix-mock-harness';

const NOW = new Date('2026-12-28T18:00:00.000Z');
const ORDER_ID = 'order-gc-12658';
const SKYLINE_VARIANT_ID = '1110f759-2c10-48d0-8642-6440a873479a';
const SECRET = 'test-webhook-secret-must-be-at-least-32-chars-long!';

function giftCardEvent(overrides: Partial<WixOrderWebhookEvent> = {}): WixOrderWebhookEvent {
  return {
    eventType: 'order_paid',
    orderId: ORDER_ID,
    orderNumber: '12658',
    contactId: 'contact-1',
    customerEmail: 'buyer@example.com',
    customerName: 'Ot Natana',
    buyerNote: 'Sim Dream checkout confirmation: terms = accepted; page language ru; confirmed at 2026-12-28T17:51:50Z.',
    orderTotalIls: 50,
    appliedCouponCodes: [],
    hasAnyDiscount: false,
    lineItems: [
      {
        serviceId: WIX_GIFT_CARD_PRODUCT_ID,
        appId: WIX_GIFT_CARDS_APP_ID,
        quantity: 1,
        priceIls: 50,
        imageUrl: 'https://static.wixstatic.com/media/35f77f_0ae5be7164b34fd198e7235dba41a250~mv2.jpg',
        catalogOptions: {
          variantId: SKYLINE_VARIANT_ID,
          recipientEmail: 'recipient@example.com',
          recipientName: 'Natanu',
          senderName: 'Ot Natana',
          message: 'Happy flying!',
        },
      },
    ],
    ...overrides,
  };
}

describe('verifyWixLoyaltyWebhookRequest gift card metadata extraction', () => {
  it('attaches appId, imageUrl, and sanitized catalogOptions only on GIFT_CARD line items', async () => {
    const rawBody = JSON.stringify({
      eventType: 'order_paid',
      order: {
        id: ORDER_ID,
        number: '12658',
        paymentStatus: 'PAID',
        buyerInfo: { contactId: 'c1', email: 'buyer@example.com' },
        lineItems: [
          {
            quantity: 1,
            price: { amount: '50.00' },
            image: { url: 'https://static.wixstatic.com/media/35f77f_0ae5be7164b34fd198e7235dba41a250~mv2.jpg' },
            catalogReference: {
              appId: WIX_GIFT_CARDS_APP_ID,
              catalogItemId: WIX_GIFT_CARD_PRODUCT_ID,
              options: {
                variantId: SKYLINE_VARIANT_ID,
                recipientEmail: 'recipient@example.com',
                recipientName: 'Natanu',
                senderName: 'Ot Natana',
                message: 'Enjoy!',
                customAmount: '50',
                ignoredJunk: 'nope',
              },
            },
          },
          {
            quantity: 1,
            price: { amount: '690.00' },
            catalogReference: {
              appId: '13d21c63-b5ec-5912-8397-c3a5ddb27a97',
              catalogItemId: WIX_SERVICE_IDS['pkg-captain-60'],
            },
          },
        ],
      },
    });
    const event = await verifyWixLoyaltyWebhookRequest({
      rawBody,
      headers: new Headers(await signCliOrderWebhook(rawBody, SECRET, Math.floor(NOW.getTime() / 1000))),
      webhookConfig: null,
      claimSecret: SECRET,
      now: NOW,
    });
    expect(event?.lineItems[0]).toMatchObject({
      serviceId: WIX_GIFT_CARD_PRODUCT_ID,
      appId: WIX_GIFT_CARDS_APP_ID,
      priceIls: 50,
      imageUrl: 'https://static.wixstatic.com/media/35f77f_0ae5be7164b34fd198e7235dba41a250~mv2.jpg',
      catalogOptions: {
        variantId: SKYLINE_VARIANT_ID,
        recipientEmail: 'recipient@example.com',
        recipientName: 'Natanu',
        senderName: 'Ot Natana',
        message: 'Enjoy!',
        customAmount: 50,
      },
    });
    expect(event?.lineItems[0]?.catalogOptions).not.toHaveProperty('ignoredJunk');
    expect(event?.lineItems[1]).not.toHaveProperty('appId');
    expect(event?.lineItems[1]).not.toHaveProperty('catalogOptions');
  });
});

describe('sendDigitalGiftCardEmails', () => {
  beforeEach(() => {
    vi.stubEnv('SENDGRID_API_KEY', 'SG.test-key');
    vi.stubEnv('SENDGRID_FROM_EMAIL', 'desk@simdream.co.il');
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('sends localized designed card + buyer receipt copy in direct mode across all 7 locales without platform leaks', async () => {
    const sent: Array<{ to: string; subject: string; html: string; text: string }> = [];
    vi.stubGlobal(
      'fetch',
      vi.fn(async (_url: string, init?: RequestInit) => {
        const body = JSON.parse(String(init?.body ?? '{}'));
        sent.push({
          to: body.personalizations[0].to[0].email,
          subject: body.subject,
          html: body.content.find((c: { type: string }) => c.type === 'text/html').value,
          text: body.content.find((c: { type: string }) => c.type === 'text/plain').value,
        });
        return new Response('', { status: 202 });
      })
    );

    for (const locale of ALL_LANGUAGES) {
      sent.length = 0;
      const result = await sendDigitalGiftCardEmails({
        code: 'ABCD1234EFGH5678',
        amountIls: 50,
        designId: 'skyline',
        imageUrl: 'https://evil.example.com/spoof.jpg',
        expiresAtIso: '2031-12-28T18:00:00.000Z',
        recipientName: '<script>Natan</script>',
        recipientEmail: 'recipient@example.com',
        senderName: 'Ot Natana',
        senderEmail: 'buyer@example.com',
        personalMessage: 'Safe & Warm <b>Flight</b>',
        orderNumber: '12658',
        orderId: ORDER_ID,
        language: locale,
      });
      expect(result, locale).toEqual({ recipientDelivered: true, senderDelivered: true });
      expect(sent).toHaveLength(2);
      expect(sent[0].to).toBe('recipient@example.com');
      expect(sent[1].to).toBe('buyer@example.com');
      expect(sent[0].html).toContain('ABCD1234EFGH5678');
      expect(sent[0].html).toContain('https://static.wixstatic.com/media/35f77f_1f61573b6c2b494287ca93a82add4586~mv2.jpg');
      expect(sent[1].html).toContain('https://static.wixstatic.com/media/35f77f_1f61573b6c2b494287ca93a82add4586~mv2.jpg');
      expect(sent[0].html).not.toContain('evil.example.com');
      expect(sent[0].html).not.toContain('<script>');
      expect(sent[0].html).toContain('&lt;script&gt;Natan&lt;/script&gt;');
      expect(findCopyHygieneViolations(locale, `${sent[0].subject} ${sent[0].text}`, { easternDigits: false }), locale).toEqual([]);
      if (locale === 'he') expect(sent[0].text).not.toMatch(ARABIC_RE);
      if (locale === 'ar') expect(sent[0].text).not.toMatch(HEBREW_RE);
    }
  });
});

describe('fulfillDigitalGiftCardOrderPaid & revokeDigitalGiftCardOrderReversed', () => {
  beforeEach(() => {
    resetManagedWixAppAuthForTests();
    vi.stubEnv('WIX_CLIENT_ID', 'test-client-id');
    vi.stubEnv('WIX_CLIENT_SECRET', 'test-client-secret');
    vi.stubEnv('WIX_CLIENT_INSTANCE_ID', 'test-instance-id');
    vi.stubEnv('SENDGRID_API_KEY', 'SG.test-key');
    vi.stubEnv('SENDGRID_FROM_EMAIL', 'desk@simdream.co.il');
  });

  afterEach(() => {
    resetManagedWixAppAuthForTests();
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('skips non-gift-card orders with zero network calls', async () => {
    const fetchSpy = vi.fn();
    vi.stubGlobal('fetch', fetchSpy);
    const res = await fulfillDigitalGiftCardOrderPaid(
      giftCardEvent({ lineItems: [{ serviceId: WIX_SERVICE_IDS['pkg-captain-60'], quantity: 1, priceIls: 690 }] }),
      NOW
    );
    expect(res).toEqual([]);
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it('mints fallback card, saves masked ledger row, sends Russian designed email + buyer receipt, and skips duplicate replay', async () => {
    const ledger = new Map<string, Record<string, unknown>>();
    const calls: string[] = [];
    let sendgridCount = 0;
    let createPayload: Record<string, unknown> | null = null;

    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: string | URL, init?: RequestInit) => {
        const url = String(input);
        calls.push(url);
        if (url.endsWith('/oauth2/token')) {
          return Response.json({ access_token: 'tok-test', expires_in: 3600 });
        }
        if (url.includes('/wix-data/v2/items/query')) {
          return Response.json({
            dataItems: [...ledger.entries()].map(([id, data]) => ({ id, data })),
            pagingMetadata: { hasNext: false },
          });
        }
        if (url.endsWith('/gift-cards/v1/gift-cards/query')) {
          return Response.json({ giftCards: [], pagingMetadata: { hasNext: false } });
        }
        if (url.endsWith('/gift-cards/v1/gift-cards') && init?.method === 'POST') {
          createPayload = JSON.parse(String(init.body ?? '{}'));
          return Response.json({
            giftCard: {
              id: 'gc-issued-1',
              code: 'FULLSECRETCODEPBTX',
              codeSuffix: 'PBTX',
            },
          });
        }
    const isInsert = (url.endsWith('/wix-data/v2/items') || url.includes('/wix-data/v2/items/insert'));
        if (isInsert) {
          const body = JSON.parse(String(init?.body ?? '{}'));
          ledger.set(body.dataItem.id, body.dataItem.data);
          return Response.json({ dataItem: body.dataItem });
        }
        if (url.includes('/wix-data/v2/items/save')) {
          const body = JSON.parse(String(init?.body ?? '{}'));
          ledger.set(body.dataItem.id, body.dataItem.data);
          return Response.json({ dataItem: body.dataItem });
        }
        if (url.includes('email-transmissions/v1/email-transmissions/send')) {
          sendgridCount += 1;
          const body = JSON.parse(String(init?.body ?? '{}'));
          if (sendgridCount === 1) expect(body.emailTransmission?.emailSubject).toContain('Подарочная карта SimDream');
          return Response.json({ emailTransmission: { id: `tx-${sendgridCount}`, status: 'ACCEPTED' } });
        }
        if (url.includes('api.sendgrid.com')) {
          sendgridCount += 1;
          const body = JSON.parse(String(init?.body ?? '{}'));
          if (sendgridCount === 1) expect(body.subject).toContain('Подарочная карта SimDream');
          return new Response('', { status: 202 });
        }
        return new Response('unexpected', { status: 500 });
      })
    );

    const first = await fulfillDigitalGiftCardOrderPaid(giftCardEvent(), NOW);
    expect(first).toEqual([
      { orderId: ORDER_ID, giftCardId: 'gc-issued-1', codeSuffix: 'PBTX', amountIls: 50, alreadyIssued: false, emailDelivered: true },
    ]);
    expect(createPayload).toMatchObject({
      idempotencyKey: `order-gc:${ORDER_ID}:0:0`,
      giftCard: {
        initialValue: { amount: '50' },
        currency: 'ILS',
        source: 'MANUAL',
        expirationDate: '2031-12-28T18:00:00.000Z',
      },
    });
    expect(sendgridCount).toBe(2);
    const saved = ledger.get(`giftcard_${ORDER_ID}_0_0`);
    expect(saved?.code).toBe('****-PBTX');
    expect(JSON.stringify(saved)).not.toContain('FULLSECRETCODEPBTX');
    expect(String(saved?.notes)).toContain('emailSent:1');

    // Replay must not mint or send again.
    const replay = await fulfillDigitalGiftCardOrderPaid(giftCardEvent(), NOW);
    expect(replay).toEqual([
      { orderId: ORDER_ID, giftCardId: 'gc-issued-1', codeSuffix: 'PBTX', amountIls: 50, alreadyIssued: true, emailDelivered: false },
    ]);
    expect(sendgridCount).toBe(2);
  });

  it('does not double-issue when Wix already created a native ORDER gift card', async () => {
    const createSpy = vi.fn();
    let savedNotes = '';
    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: string | URL, init?: RequestInit) => {
        const url = String(input);
        if (url.endsWith('/oauth2/token')) {
          return Response.json({ access_token: 'tok-test', expires_in: 3600 });
        }
        if (url.includes('/wix-data/v2/items/query')) {
          return Response.json({ dataItems: [], pagingMetadata: { hasNext: false } });
        }
        if (url.endsWith('/gift-cards/v1/gift-cards/query')) {
          return Response.json({
            giftCards: [
              {
                id: 'gc-native-1',
                source: 'ORDER',
                codeSuffix: '9999',
                sourceInfo: { orderInfo: { orderId: ORDER_ID } },
              },
            ],
            pagingMetadata: { hasNext: false },
          });
        }
        if (url.endsWith('/gift-cards/v1/gift-cards') && init?.method === 'POST') {
          createSpy();
          return Response.json({}, { status: 500 });
        }
    const isInsert = (url.endsWith('/wix-data/v2/items') || url.includes('/wix-data/v2/items/insert'));
        if (isInsert) {
          const item = JSON.parse(String(init?.body ?? '{}')).dataItem;
          savedNotes = String(item?.data?.notes ?? '');
          return Response.json({ dataItem: item });
        }
        return new Response('unexpected', { status: 500 });
      })
    );

    const res = await fulfillDigitalGiftCardOrderPaid(giftCardEvent(), NOW);
    expect(createSpy).not.toHaveBeenCalled();
    expect(savedNotes).toContain('wixOrderCard:1');
    expect(savedNotes).toContain('wixEmailSent:1');
    expect(res).toEqual([
      { orderId: ORDER_ID, giftCardId: 'gc-native-1', codeSuffix: '9999', amountIls: 50, alreadyIssued: true, emailDelivered: true },
    ]);
  });

  it('fails closed without minting when native ORDER gift card lookup fails', async () => {
    const createSpy = vi.fn();
    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: string | URL, init?: RequestInit) => {
        const url = String(input);
        if (url.endsWith('/oauth2/token')) {
          return Response.json({ access_token: 'tok-test', expires_in: 3600 });
        }
        if (url.includes('/wix-data/v2/items/query')) {
          return Response.json({ dataItems: [], pagingMetadata: { hasNext: false } });
        }
        if (url.endsWith('/gift-cards/v1/gift-cards/query')) {
          return new Response('upstream unavailable', { status: 503 });
        }
        if (url.endsWith('/gift-cards/v1/gift-cards') && init?.method === 'POST') {
          createSpy();
          return Response.json({}, { status: 500 });
        }
        return new Response('unexpected', { status: 500 });
      })
    );

    await expect(fulfillDigitalGiftCardOrderPaid(giftCardEvent(), NOW)).rejects.toThrow();
    expect(createSpy).not.toHaveBeenCalled();
  });

  it('falls back to Wix native send-email when Wix Email Transmission V1 fails, and revokes unredeemed cards on order reversal', async () => {
    const ledger = new Map<string, Record<string, unknown>>();
    const emailV1Spy = vi.fn();
    const nativeSendSpy = vi.fn();
    const disableSpy = vi.fn();

    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: string | URL, init?: RequestInit) => {
        const url = String(input);
        if (url.endsWith('/oauth2/token')) {
          return Response.json({ access_token: 'tok-test', expires_in: 3600 });
        }
        if (url.includes('/wix-data/v2/items/query')) {
          return Response.json({
            dataItems: [...ledger.entries()].map(([id, data]) => ({ id, data })),
            pagingMetadata: { hasNext: false },
          });
        }
        if (url.endsWith('/gift-cards/v1/gift-cards/query')) {
          return Response.json({ giftCards: [], pagingMetadata: { hasNext: false } });
        }
        if (url.endsWith('/gift-cards/v1/gift-cards') && init?.method === 'POST') {
          return Response.json({ giftCard: { id: 'gc-fb-1', code: 'FALLBACKCODE1234', codeSuffix: '1234' } });
        }
        if (url.includes('email-transmissions/v1/email-transmissions/send')) {
          emailV1Spy();
          return new Response('down', { status: 503 });
        }
        if (url.endsWith('/gc-fb-1/send-email')) {
          nativeSendSpy();
          return Response.json({});
        }
        if (url.endsWith('/gc-fb-1/disable')) {
          disableSpy();
          return Response.json({});
        }
        if (url.endsWith('/wix-data/v2/items') || url.includes('/wix-data/v2/items/insert') || url.includes('/wix-data/v2/items/save')) {
          const body = JSON.parse(String(init?.body ?? '{}'));
          ledger.set(body.dataItem.id, body.dataItem.data);
          return Response.json({ dataItem: body.dataItem });
        }
        return new Response('unexpected', { status: 500 });
      })
    );

    await expect(fulfillDigitalGiftCardOrderPaid(giftCardEvent(), NOW)).rejects.toMatchObject({ status: 503 });
    expect(emailV1Spy).toHaveBeenCalledTimes(1);
    expect(nativeSendSpy).toHaveBeenCalledTimes(1);
    expect(String(ledger.get(`giftcard_${ORDER_ID}_0_0`)?.notes)).toContain('wixEmailSent:1');
    expect(String(ledger.get(`giftcard_${ORDER_ID}_0_0`)?.notes)).toContain('buyerReceiptFailedAt:');

    const revoked = await revokeDigitalGiftCardOrderReversed(
      giftCardEvent({ eventType: 'order_refunded' }),
      NOW
    );
    expect(revoked).toBe(1);
    expect(disableSpy).toHaveBeenCalledTimes(1);
    expect(ledger.get(`giftcard_${ORDER_ID}_0_0`)?.status).toBe('REVERSED');
  });

  it('exercises SendGrid v3 fallback error path when managed Wix credentials are unset', async () => {
    vi.unstubAllEnvs();
    resetManagedWixAppAuthForTests();
    vi.stubEnv('SENDGRID_API_KEY', 'SG.test-fallback');
    vi.stubEnv('SENDGRID_FROM_EMAIL', 'desk@simdream.co.il');
    const sgSpy = vi.fn(async () => new Response('down', { status: 502 }));
    vi.stubGlobal('fetch', sgSpy);
    vi.spyOn(console, 'error').mockImplementation(() => {});

    const res = await sendDigitalGiftCardEmails({
      code: 'ABCD1234EFGH5678',
      amountIls: 50,
      designId: 'skyline',
      expiresAtIso: '2031-12-28T18:00:00.000Z',
      recipientName: 'Natan',
      recipientEmail: 'recipient@example.com',
      senderName: 'Alex',
      senderEmail: 'buyer@example.com',
      orderNumber: '12658',
      orderId: ORDER_ID,
      language: 'en',
    });
    expect(res).toEqual({ recipientDelivered: false, senderDelivered: false });
    expect(sgSpy).toHaveBeenCalledTimes(1);
    expect(String((sgSpy.mock.calls[0] as unknown as [string])[0])).toBe('https://api.sendgrid.com/v3/mail/send');
  });

  it('matches native ORDER cards by unused id and denomination on partial retry and throws 503 on native ledger failure', async () => {
    const ledger = new Map<string, Record<string, unknown>>([
      [
        `giftcard_${ORDER_ID}_0_0`,
        {
          code: '****-1111',
          instrumentKind: 'GIFT_CARD',
          status: 'ISSUED',
          orderId: ORDER_ID,
          notes: 'giftCardId:gc-nat-200;wixOrderCard:1;wixEmailSent:1',
        },
      ],
    ]);
    let queryBody: Record<string, unknown> | null = null;
    let failInsert = true;
    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: string | URL, init?: RequestInit) => {
        const url = String(input);
        if (url.endsWith('/oauth2/token')) {
          return Response.json({ access_token: 'tok-test', expires_in: 3600 });
        }
        if (url.includes('/wix-data/v2/items/query')) {
          return Response.json({
            dataItems: [...ledger.entries()].map(([id, data]) => ({ id, data })),
            pagingMetadata: { hasNext: false },
          });
        }
        if (url.endsWith('/gift-cards/v1/gift-cards/query')) {
          queryBody = JSON.parse(String(init?.body ?? '{}'));
          return Response.json({
            giftCards: [
              { id: 'gc-nat-200', source: 'ORDER', codeSuffix: '1111', initialValue: { amount: '200' }, sourceInfo: { orderInfo: { orderId: ORDER_ID } } },
              { id: 'gc-nat-500', source: 'ORDER', codeSuffix: '2222', initialValue: { amount: '500' }, sourceInfo: { orderInfo: { orderId: ORDER_ID } } },
            ],
            pagingMetadata: { hasNext: false },
          });
        }
        if (url.endsWith('/wix-data/v2/items') || url.includes('/wix-data/v2/items/insert')) {
          if (failInsert) return new Response('db down', { status: 503 });
          const body = JSON.parse(String(init?.body ?? '{}'));
          ledger.set(body.dataItem.id, body.dataItem.data);
          return Response.json({ dataItem: body.dataItem });
        }
        return new Response('unexpected', { status: 500 });
      })
    );

    const mixedEvent = giftCardEvent({
      orderTotalIls: 700,
      lineItems: [
        { serviceId: WIX_GIFT_CARD_PRODUCT_ID, appId: WIX_GIFT_CARDS_APP_ID, quantity: 1, priceIls: 200 },
        { serviceId: WIX_GIFT_CARD_PRODUCT_ID, appId: WIX_GIFT_CARDS_APP_ID, quantity: 1, priceIls: 500 },
      ],
    });
    await expect(fulfillDigitalGiftCardOrderPaid(mixedEvent, NOW)).rejects.toThrow(/ledger/i);
    expect((queryBody as { query?: { sort?: unknown } } | null)?.query?.sort).toEqual([
      { fieldName: 'createdDate', order: 'DESC' },
    ]);

    failInsert = false;
    const res = await fulfillDigitalGiftCardOrderPaid(mixedEvent, NOW);
    expect(res[0]?.giftCardId).toBe('gc-nat-200');
    expect(res[1]?.giftCardId).toBe('gc-nat-500');
    expect(String(ledger.get(`giftcard_${ORDER_ID}_1_0`)?.notes)).toContain('giftCardId:gc-nat-500');
  });

  it('throws 503 when direct-mode buyer §14C(b) receipt fails and retries only the buyer receipt without re-mailing the recipient', async () => {
    const ledger = new Map<string, Record<string, unknown>>();
    const emailTargets: string[] = [];
    let attempt = 0;

    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: string | URL, init?: RequestInit) => {
        const url = String(input);
        if (url.endsWith('/oauth2/token')) {
          return Response.json({ access_token: 'tok-test', expires_in: 3600 });
        }
        if (url.includes('/wix-data/v2/items/query')) {
          return Response.json({
            dataItems: [...ledger.entries()].map(([id, data]) => ({ id, data })),
            pagingMetadata: { hasNext: false },
          });
        }
        if (url.endsWith('/gift-cards/v1/gift-cards/query')) {
          return Response.json({ giftCards: [], pagingMetadata: { hasNext: false } });
        }
        if (url.endsWith('/gift-cards/v1/gift-cards') && init?.method === 'POST') {
          return Response.json({ giftCard: { id: 'gc-rcpt-1', code: 'RECEIPTTEST9999', codeSuffix: '9999' } });
        }
        if (url.includes('email-transmissions/v1/email-transmissions/send')) {
          const body = JSON.parse(String(init?.body ?? '{}'));
          const to = String(body.emailTransmission.toRecipients[0].emailAddress);
          emailTargets.push(to);
          attempt += 1;
          if (attempt === 2) return new Response('transient fail', { status: 503 });
          return Response.json({ emailTransmission: { id: `tx-${attempt}`, status: 'ACCEPTED' } });
        }
        if (url.endsWith('/wix-data/v2/items') || url.includes('/wix-data/v2/items/insert') || url.includes('/wix-data/v2/items/save')) {
          const body = JSON.parse(String(init?.body ?? '{}'));
          ledger.set(body.dataItem.id, body.dataItem.data);
          return Response.json({ dataItem: body.dataItem });
        }
        return new Response('unexpected', { status: 500 });
      })
    );

    await expect(fulfillDigitalGiftCardOrderPaid(giftCardEvent(), NOW)).rejects.toThrow(/receipt|email/i);
    const afterFirst = String(ledger.get(`giftcard_${ORDER_ID}_0_0`)?.notes ?? '');
    expect(afterFirst).toContain('emailSent:1');
    expect(afterFirst).toContain('buyerReceiptFailedAt:');
    expect(emailTargets).toEqual(['recipient@example.com', 'buyer@example.com']);

    const retry = await fulfillDigitalGiftCardOrderPaid(giftCardEvent(), NOW);
    expect(retry[0]?.emailDelivered).toBe(true);
    expect(emailTargets).toEqual(['recipient@example.com', 'buyer@example.com', 'buyer@example.com']);
    expect(String(ledger.get(`giftcard_${ORDER_ID}_0_0`)?.notes ?? '')).toContain('buyerReceiptSent:1');
  });

  it('bounds findWixOrderGiftCards query with createdDate filter inside fulfillDigitalGiftCardOrderPaid', async () => {
    vi.stubEnv('WIX_CLIENT_ID', 'cid-test');
    vi.stubEnv('WIX_CLIENT_SECRET', 'csec-test');
    vi.stubEnv('WIX_CLIENT_INSTANCE_ID', 'inst-test');
    let giftCardQueryBody: Record<string, unknown> | undefined;
    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: string | URL | Request, init?: RequestInit) => {
        const url = typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url;
        if (url.includes('oauth2/token')) return Response.json({ access_token: 'tok-test', expires_in: 3600 });
        if (url.includes('/wix-data/v2/items/query')) return Response.json({ dataItems: [], pagingMetadata: { hasNext: false } });
        if (url.endsWith('/gift-cards/v1/gift-cards/query')) {
          giftCardQueryBody = JSON.parse(String(init?.body ?? '{}'));
          return Response.json({ giftCards: [{ id: 'gc-native-bound', codeSuffix: '1234', source: 'ORDER', sourceInfo: { orderInfo: { orderId: ORDER_ID } }, initialValue: { amount: 50 } }], pagingMetadata: { hasNext: false } });
        }
        if (url.endsWith('/wix-data/v2/items')) return Response.json({ dataItem: { id: `giftcard_${ORDER_ID}_0_0`, data: {} } });
        return new Response('unexpected', { status: 500 });
      })
    );
    await fulfillDigitalGiftCardOrderPaid(giftCardEvent(), NOW);
    expect((giftCardQueryBody as { query?: { filter?: { createdDate?: { $gte?: string } } } })?.query?.filter?.createdDate?.$gte).toBeTruthy();
  });

  it('throws 503 when revokeDigitalGiftCardOrderReversed fails to disable a card in Wix', async () => {
    vi.stubEnv('WIX_CLIENT_ID', 'cid-test');
    vi.stubEnv('WIX_CLIENT_SECRET', 'csec-test');
    vi.stubEnv('WIX_CLIENT_INSTANCE_ID', 'inst-test');
    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: string | URL | Request) => {
        const url = typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url;
        if (url.includes('oauth2/token')) return Response.json({ access_token: 'tok-test', expires_in: 3600 });
        if (url.includes('/wix-data/v2/items/query')) {
          return Response.json({
            dataItems: [{ id: `giftcard_${ORDER_ID}_0_0`, data: { status: 'ISSUED', code: '****-1234', notes: 'giftCardId:gc-fail-rev' } }],
            pagingMetadata: { hasNext: false },
          });
        }
        if (url.endsWith('/gc-fail-rev/disable')) return new Response('down', { status: 503 });
        return new Response('unexpected', { status: 500 });
      })
    );
    await expect(revokeDigitalGiftCardOrderReversed(giftCardEvent({ eventType: 'order_refunded' }), NOW)).rejects.toMatchObject({ status: 503 });
  });

  it('falls back from Wix Email Transmission V1 runtime failure to SendGrid v3 and retries buyer receipt after recipient retry succeeds', async () => {
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    vi.stubEnv('WIX_CLIENT_ID', 'cid-test');
    vi.stubEnv('WIX_CLIENT_SECRET', 'csec-test');
    vi.stubEnv('WIX_CLIENT_INSTANCE_ID', 'inst-test');
    vi.stubEnv('SENDGRID_API_KEY', 'SG.runtime-fallback-key');
    let wixMailCalls = 0;
    let sendgridCalls = 0;
    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: string | URL) => {
        const url = String(input);
        if (url.endsWith('/oauth2/token')) return Response.json({ access_token: 'tok', expires_in: 3600 });
        if (url.includes('email-transmissions/v1')) { wixMailCalls += 1; return new Response('forbidden', { status: 403 }); }
        if (url.includes('api.sendgrid.com')) { sendgridCalls += 1; return new Response('', { status: 202 }); }
        return new Response('unexpected', { status: 500 });
      })
    );
    const { sendSendgridMail } = await import('@/lib/sendgrid-transport');
    await expect(sendSendgridMail({ to: 'a@example.com', from: 'desk@simdream.co.il', subject: 'Hi', html: '<p>Hi</p>' })).resolves.toBeUndefined();
    expect([wixMailCalls, sendgridCalls]).toEqual([1, 1]);

    // Direct-mode retry: recipient send-email succeeds AND buyer receipt is attempted in the same retry (not skipped by else-if).
    const savedNotes: string[] = [];
    let buyerMailCalls = 0;
    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: string | URL, init?: RequestInit) => {
        const url = String(input);
        if (url.endsWith('/oauth2/token')) return Response.json({ access_token: 'tok', expires_in: 3600 });
        if (url.includes('/wix-data/v2/items/query')) {
          return Response.json({
            dataItems: [{ id: `giftcard_${ORDER_ID}_0_0`, data: { status: 'ISSUED', code: '****-5555', notes: 'giftCardId:gc-dir-1;emailClaimedAt:100 | emailFailedAt:200' } }],
            pagingMetadata: { hasNext: false },
          });
        }
        if (url.endsWith('/gift-cards/v1/gift-cards/query')) return Response.json({ giftCards: [], pagingMetadata: { hasNext: false } });
        if (url.endsWith('/gift-cards/v1/gift-cards/gc-dir-1/send-email')) return Response.json({ ok: true });
        if (url.includes('email-transmissions/v1')) { buyerMailCalls += 1; return Response.json({ emailTransmission: { id: 'tx-b' } }); }
        if (url.includes('/wix-data/v2/items/save')) {
          savedNotes.push(String((JSON.parse(String(init?.body ?? '{}')) as { dataItem?: { data?: { notes?: string } } }).dataItem?.data?.notes ?? ''));
          return Response.json({ dataItem: { id: `giftcard_${ORDER_ID}_0_0`, data: {} } });
        }
        return new Response('unexpected', { status: 500 });
      })
    );
    await expect(fulfillDigitalGiftCardOrderPaid(giftCardEvent(), NOW)).resolves.toEqual([
      { orderId: ORDER_ID, giftCardId: 'gc-dir-1', codeSuffix: '5555', amountIls: 50, alreadyIssued: true, emailDelivered: true },
    ]);
    expect(buyerMailCalls).toBe(1);
    expect(savedNotes.join(' ')).toContain('wixEmailSent:1');
    expect(savedNotes.join(' ')).toContain('buyerReceiptSent:1');
    warnSpy.mockRestore();
  });
});
