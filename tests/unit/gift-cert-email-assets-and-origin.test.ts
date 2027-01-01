import { afterEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';
import { GET as getQrPng } from '@/app/api/qr/route';
import { formatDisplayHost, resolveHeadersPublicSiteOrigin, resolvePublicSiteOrigin, resolveRequestPublicSiteOrigin } from '@/lib/config/public-site-origin';
import { GIFT_CARD_DESIGNS } from '@/lib/catalog/gift-card-designs';
import { EMAIL_BRAND_LOGO_URL, EMAIL_CONCEPT_MEDIA } from '@/lib/wix/gift-certificate-email-assets';
import { resolveGiftCertEmailCopy } from '@/lib/wix/gift-certificate-email-copy';
import { buildBoardingPassEmailHtml } from '@/lib/wix/gift-certificate-email-html';
import { buildGiftCertificatePdfHtml } from '@/lib/wix/gift-certificate-pdf';
import { sendGiftCertificateBoardingPassEmails } from '@/lib/wix/gift-certificate-email';
import { sendDigitalGiftCardEmails } from '@/lib/wix/gift-card-email';

const STAGING_ORIGIN = 'https://headless-ciwstxzqhgf-hatan4ik-1408.wix-site-host.com';
const PROD_ORIGIN = 'https://www.simdream.co.il';
const SAMPLE_QR_BASE64 =
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';

describe('resolvePublicSiteOrigin & /api/qr', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('switches automatically between staging and production with zero code changes and rejects untrusted hosts', () => {
    vi.stubEnv('NEXT_PUBLIC_APP_URL', '');
    expect(resolvePublicSiteOrigin(STAGING_ORIGIN)).toBe(STAGING_ORIGIN);
    expect(resolvePublicSiteOrigin('https://simdream.co.il')).toBe('https://simdream.co.il');
    expect(resolvePublicSiteOrigin(PROD_ORIGIN)).toBe(PROD_ORIGIN);
    expect(resolvePublicSiteOrigin('https://preview-abc-headless-ciwstxzqhgf-hatan4ik-1408.wix-site-host.com')).toBe(
      'https://preview-abc-headless-ciwstxzqhgf-hatan4ik-1408.wix-site-host.com'
    );
    // Reject spoofed/non-HTTPS hosts and fall back to canonical production domain
    expect(resolvePublicSiteOrigin('https://evil.example')).toBe(PROD_ORIGIN);
    expect(resolvePublicSiteOrigin('http://www.simdream.co.il')).toBe(PROD_ORIGIN);
    expect(resolvePublicSiteOrigin('https://other-tenant.wix-site-host.com')).toBe(PROD_ORIGIN);
    expect(resolvePublicSiteOrigin(undefined)).toBe(PROD_ORIGIN);

    // Allowlisted requestOrigin wins over pre-populated prod env so Staging stays on Staging
    vi.stubEnv('NEXT_PUBLIC_APP_URL', PROD_ORIGIN);
    expect(resolvePublicSiteOrigin(STAGING_ORIGIN)).toBe(STAGING_ORIGIN);
    // Wix Managed Hosting terminates TLS and forwards internal `http://<host>` without X-Forwarded-Proto
    expect(resolvePublicSiteOrigin(STAGING_ORIGIN.replace('https://', 'http://'))).toBe(STAGING_ORIGIN);
    expect(resolvePublicSiteOrigin('http://headless-ciwstxzqhgf-hatan4ik-1408.wix-site-host.com:8080')).toBe(PROD_ORIGIN);
    expect(
      resolveRequestPublicSiteOrigin(
        new Request('http://headless-ciwstxzqhgf-hatan4ik-1408.wix-site-host.com/api/wix/loyalty/webhooks/order-paid')
      )
    ).toBe(STAGING_ORIGIN);
    expect(
      resolveRequestPublicSiteOrigin(
        new Request('http://internal-worker/api/wix/loyalty/webhooks/order-paid', {
          headers: { 'x-forwarded-host': 'headless-ciwstxzqhgf-hatan4ik-1408.wix-site-host.com, proxy.internal' },
        })
      )
    ).toBe(STAGING_ORIGIN);
    expect(
      resolveRequestPublicSiteOrigin(
        new Request('http://internal-worker/api/qr?code=SDGC-60-HGTYAYGT', {
          headers: { host: 'evil.example' },
        })
      )
    ).toBe(PROD_ORIGIN);
    // Untrusted/internal requestOrigin falls back to allowlisted NEXT_PUBLIC_APP_URL
    expect(resolvePublicSiteOrigin('https://internal-forwarder.wix.internal')).toBe(PROD_ORIGIN);

    expect(formatDisplayHost(PROD_ORIGIN)).toBe('simdream.co.il');
    expect(formatDisplayHost(STAGING_ORIGIN)).toBe('headless-ciwstxzqhgf-hatan4ik-1408.wix-site-host.com');
    expect(
      resolveHeadersPublicSiteOrigin(new Headers({ 'x-forwarded-host': 'headless-ciwstxzqhgf-hatan4ik-1408.wix-site-host.com, proxy', host: 'internal' }))
    ).toBe(STAGING_ORIGIN);
  });

  it('serves PNG QR only for strict SDGC certificate codes and rejects arbitrary values', async () => {
    const bad = getQrPng(new NextRequest(`${STAGING_ORIGIN}/api/qr?code=https://evil.example`));
    expect(bad.status).toBe(400);
    const badShort = getQrPng(new NextRequest(`${STAGING_ORIGIN}/api/qr?code=SDGC-60-SHORT`));
    expect(badShort.status).toBe(400);
    const badNonCrockford = getQrPng(new NextRequest(`${STAGING_ORIGIN}/api/qr?code=SDGC-60-01ILOBCD`));
    expect(badNonCrockford.status).toBe(400);

    const ok = getQrPng(new NextRequest(`${STAGING_ORIGIN}/api/qr?code=SDGC-30-W39FRDT7&locale=he`));
    expect(ok.status).toBe(200);
    expect(ok.headers.get('content-type')).toBe('image/png');
    expect(ok.headers.get('x-robots-tag')).toContain('noindex');
    const bytes = new Uint8Array(await ok.arrayBuffer());
    expect(Array.from(bytes.slice(0, 4))).toEqual([0x89, 0x50, 0x4e, 0x47]);

    const okLegacy = getQrPng(new NextRequest(`${STAGING_ORIGIN}/api/qr?code=SDGC-30-W39FRDT7&lang=en`));
    expect(okLegacy.status).toBe(200);
  });
});

describe('Gift Certificate email & PDF templates across all 7 designs', () => {
  it('uses permanent BrandLogo PNG, JPEG concept photos, staging-safe links, inline QR, and fixed RTL/bidi across all 7 designs', () => {
    const copyHe = resolveGiftCertEmailCopy('he');
    const copyEn = resolveGiftCertEmailCopy('en');
    const baseQrUrl = `${STAGING_ORIGIN}/r/SDGC-60-XHHRAQXB`;

    for (const design of GIFT_CARD_DESIGNS) {
      const emailHtml = buildBoardingPassEmailHtml({
        copy: copyHe,
        designId: design.id,
        code: 'SDGC-60-XHHRAQXB',
        packageTitle: copyHe.packageTitles['pkg-captain-60']!,
        durationMinutes: 60,
        amountIls: 690,
        hidePrice: false,
        expiryLabel: '2028-12-31',
        recipientName: 'Nat',
        senderName: 'Captain Gift',
        personalMessage: 'טיסה מהנה!',
        orderRef: '12670',
        qrUrl: baseQrUrl,
        printablePassUrl: `${baseQrUrl}?view=pass`,
        redeemUrl: `${STAGING_ORIGIN}/book?package=captains-command-60&code=SDGC-60-XHHRAQXB`,
        displayBookUrl: `${formatDisplayHost(STAGING_ORIGIN)}/book`,
        useInlineCidQr: false,
        inlineQrCid: 'simdream-gift-qr',
        qrImgUrl: `${STAGING_ORIGIN}/api/qr?code=SDGC-60-XHHRAQXB&locale=he`,
      });

      expect(emailHtml, `${design.id} brand logo`).toContain(EMAIL_BRAND_LOGO_URL);
      expect(emailHtml, `${design.id} inline qr`).toContain(`${STAGING_ORIGIN}/api/qr?code=SDGC-60-XHHRAQXB&amp;locale=he`);
      expect(emailHtml, `${design.id} no prod leak`).not.toContain('www.simdream.co.il');
      expect(emailHtml, `${design.id} labeled order ref`).toContain(copyHe.orderRefLabel);
      expect(emailHtml, `${design.id} no emoji plane`).not.toContain('>✈<');

      if (design.id === 'moonlight') {
        expect(emailHtml).toContain(EMAIL_CONCEPT_MEDIA.cockpitHero);
        expect(emailHtml).toContain('<span dir="ltr">TLV → B737-8 MAX</span>');
      }
      if (design.id === 'sunset') {
        expect(emailHtml).toContain(EMAIL_CONCEPT_MEDIA.runwayGoldenHour);
        expect(emailHtml).toContain('←');
      }
      if (design.id === 'aurora') {
        expect(emailHtml).toContain('<bdi dir="ltr">60</bdi> דק׳');
      }
      if (design.id === 'dusk') {
        expect(emailHtml).toContain(EMAIL_CONCEPT_MEDIA.coastalApproach);
        expect(emailHtml).toContain(copyHe.giftFromLabel);
      }

      const pdfHtml = buildGiftCertificatePdfHtml({
        copy: copyEn,
        designId: design.id,
        code: 'SDGC-60-XHHRAQXB',
        packageTitle: copyEn.packageTitles['pkg-captain-60']!,
        durationMinutes: 60,
        amountIls: 690,
        hidePrice: false,
        expiryLabel: '2028-12-31',
        recipientName: 'Nat',
        senderName: 'Captain Gift',
        personalMessage: 'Enjoy your flight!',
        orderRef: '12670',
        qrUrl: baseQrUrl,
        printablePassUrl: `${baseQrUrl}?view=pass`,
        redeemUrl: `${STAGING_ORIGIN}/en/book?package=captains-command-60&code=SDGC-60-XHHRAQXB`,
        displayBookUrl: `${formatDisplayHost(STAGING_ORIGIN)}/en/book`,
        useInlineCidQr: false,
        inlineQrCid: 'simdream-gift-qr',
        qrPngBase64: SAMPLE_QR_BASE64,
      });
      expect(pdfHtml).toContain('min-height: 186mm');
      expect(pdfHtml).toContain('family=Heebo');
      expect(pdfHtml).toContain('data:image/png;base64,');
      expect(pdfHtml).not.toContain('www.simdream.co.il');
    }

    expect(copyEn.qrAttachedHint).not.toMatch(/PNG attached/i);
    expect(copyHe.qrAttachedHint).toContain('PDF');
  });

  it('delivers the exact same PDF attachment and full designed card to BOTH recipient and sender in direct mode', async () => {
    vi.stubEnv('SENDGRID_API_KEY', 'SG.test-key');
    vi.stubEnv('SENDGRID_FROM_EMAIL', 'desk@simdream.co.il');
    vi.stubEnv('WIX_CLIENT_ID', '');
    vi.stubEnv('WIX_CLIENT_SECRET', '');
    vi.stubEnv('WIX_CLIENT_INSTANCE_ID', '');
    vi.stubEnv('GIFT_CERT_PDF_PROVIDER', 'pdfshift');
    vi.stubEnv('PDFSHIFT_API_KEY', 'ps-test');

    const pdfBytes = new Uint8Array(900);
    pdfBytes.set([0x25, 0x50, 0x44, 0x46, 0x2d, 0x31, 0x2e, 0x34, 0x0a]);
    const sentPayloads: Array<{ personalizations: Array<{ to: Array<{ email: string }> }>; content: Array<{ type: string; value: string }>; attachments?: Array<{ filename: string; type: string; content: string }> }> = [];
    let pdfCalls = 0;

    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockImplementation(async (url, init) => {
      const urlStr = String(url);
      if (urlStr.includes('pdfshift.io')) {
        pdfCalls++;
        return new Response(pdfBytes.slice(), { status: 200, headers: { 'Content-Type': 'application/pdf' } });
      }
      if (urlStr.includes('sendgrid.com')) {
        sentPayloads.push(JSON.parse(String(init?.body ?? '{}')));
        return new Response(null, { status: 202 });
      }
      return new Response(null, { status: 404 });
    });

    try {
      // 1) Flight Gift Certificate
      const certRes = await sendGiftCertificateBoardingPassEmails({
        code: 'SDGC-60-ABCD1234',
        packageId: 'pkg-captain-60',
        packageTitle: 'קברניט לשעה (60 דק׳)',
        durationMinutes: 60,
        amountIls: 690,
        designId: 'dusk',
        hidePrice: false,
        expiresAtIso: '2028-12-31T00:00:00.000Z',
        recipientName: 'Dan',
        recipientEmail: 'recipient@example.com',
        senderName: 'Maya',
        senderEmail: 'buyer@example.com',
        orderId: 'order-1',
        orderNumber: '12700',
        language: 'he',
        siteOrigin: STAGING_ORIGIN,
      });
      expect(certRes).toEqual({ recipientDelivered: true, senderDelivered: true });
      expect(pdfCalls).toBe(1); // Rendered ONCE, attached to BOTH emails
      expect(sentPayloads).toHaveLength(2);
      const certRecPdf = sentPayloads[0]!.attachments?.find((a) => a.type === 'application/pdf');
      const certBuyPdf = sentPayloads[1]!.attachments?.find((a) => a.type === 'application/pdf');
      expect(certRecPdf?.filename).toBe('SimDream-Gift-Certificate-60m.pdf');
      expect(certBuyPdf?.content).toBe(certRecPdf?.content);
      expect(sentPayloads[1]!.content[1]!.value).toContain(EMAIL_CONCEPT_MEDIA.coastalApproach);
      expect(sentPayloads[1]!.content[1]!.value).toContain(STAGING_ORIGIN);
      expect(sentPayloads[1]!.content[1]!.value).not.toContain('www.simdream.co.il');

      // 2) Digital Gift Card
      sentPayloads.length = 0;
      pdfCalls = 0;
      const cardRes = await sendDigitalGiftCardEmails({
        code: 'GC1234567890ABCD',
        amountIls: 500,
        designId: 'sunset',
        expiresAtIso: '2031-12-31T00:00:00.000Z',
        recipientName: 'Dan',
        recipientEmail: 'recipient@example.com',
        senderName: 'Maya',
        senderEmail: 'buyer@example.com',
        orderId: 'order-2',
        orderNumber: '12701',
        language: 'he',
        siteOrigin: STAGING_ORIGIN,
      });
      expect(cardRes).toEqual({ recipientDelivered: true, senderDelivered: true });
      expect(pdfCalls).toBe(1); // Rendered ONCE, attached to BOTH emails
      expect(sentPayloads).toHaveLength(2);
      const cardRecPdf = sentPayloads[0]!.attachments?.find((a) => a.type === 'application/pdf');
      const cardBuyPdf = sentPayloads[1]!.attachments?.find((a) => a.type === 'application/pdf');
      expect(cardRecPdf?.filename).toBe('SimDream-Gift-Card-500ILS.pdf');
      expect(cardBuyPdf?.content).toBe(cardRecPdf?.content);
      expect(sentPayloads[1]!.content[1]!.value).toContain(STAGING_ORIGIN);
      expect(sentPayloads[1]!.content[1]!.value).not.toContain('www.simdream.co.il');

      // 3) Digital Gift Card self-purchase PDF includes §14C(b) disclosure, and Wix native mail skips loose QR PNG when PDF fails
      let capturedCardPdfHtml = '';
      const pdfOnlySpy = fetchSpy.mockImplementation(async (url, init) => {
        const urlStr = String(url);
        if (urlStr.includes('pdfshift.io')) {
          capturedCardPdfHtml = String(JSON.parse(String(init?.body ?? '{}')).source ?? '');
          return new Response(pdfBytes.slice(), { status: 200, headers: { 'Content-Type': 'application/pdf' } });
        }
        if (urlStr.includes('sendgrid.com')) {
          sentPayloads.push(JSON.parse(String(init?.body ?? '{}')));
          return new Response(null, { status: 202 });
        }
        return new Response(null, { status: 404 });
      });
      await sendDigitalGiftCardEmails({
        code: 'GCSELF1234567890',
        amountIls: 300,
        designId: 'skyline',
        expiresAtIso: '2031-12-31T00:00:00.000Z',
        recipientName: 'Maya',
        recipientEmail: 'buyer@example.com',
        senderName: 'Maya',
        senderEmail: 'buyer@example.com',
        orderId: 'order-self',
        orderNumber: '12702',
        language: 'en',
        siteOrigin: STAGING_ORIGIN,
      });
      expect(capturedCardPdfHtml).toMatch(/cancellation|§14|consumer protection/i);

      vi.stubEnv('WIX_CLIENT_ID', 'cid-test');
      vi.stubEnv('WIX_CLIENT_SECRET', 'csec-test');
      vi.stubEnv('WIX_CLIENT_INSTANCE_ID', 'inst-test');
      const wixSentAttachments: unknown[] = [];
      pdfOnlySpy.mockImplementation(async (url, init) => {
        const urlStr = String(url);
        if (urlStr.includes('oauth2/token')) return Response.json({ access_token: 'tok', expires_in: 3600 });
        if (urlStr.includes('pdfshift.io')) return new Response('fail', { status: 503 });
        if (urlStr.includes('email-transmissions/v1/email-transmissions/send')) {
          wixSentAttachments.push(JSON.parse(String(init?.body ?? '{}')).emailTransmission?.attachments);
          return Response.json({ emailTransmission: { id: 'tx-1', status: 'ACCEPTED' } });
        }
        return new Response(null, { status: 404 });
      });
      await sendGiftCertificateBoardingPassEmails({
        code: 'SDGC-60-WIXNOREF',
        packageId: 'pkg-captain-60',
        packageTitle: 'Captain for an Hour (60m)',
        durationMinutes: 60,
        amountIls: 690,
        designId: 'skyline',
        hidePrice: false,
        expiresAtIso: '2028-12-31T00:00:00.000Z',
        recipientName: 'Dan',
        recipientEmail: 'dan@example.com',
        senderName: 'Dan',
        senderEmail: 'dan@example.com',
        orderId: 'order-wix-no-qr',
        orderNumber: '12703',
        language: 'en',
        siteOrigin: STAGING_ORIGIN,
      });
      expect(wixSentAttachments).toHaveLength(1);
      expect(wixSentAttachments[0]).toBeUndefined();
    } finally {
      fetchSpy.mockRestore();
      vi.unstubAllEnvs();
    }
  });
});
