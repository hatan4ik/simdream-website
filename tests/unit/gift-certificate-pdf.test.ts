import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { resolveGiftCertEmailCopy } from '@/lib/wix/gift-certificate-email-copy';
import {
  buildGiftCertificatePdfHtml,
  isGiftCertificatePdfConfigured,
  isValidPdfBytes,
  renderGiftCertificatePdfAttachment,
  resolveGiftCertPdfProvider,
  uint8ArrayToBase64,
} from '@/lib/wix/gift-certificate-pdf';
import { sendGiftCertificateBoardingPassEmails } from '@/lib/wix/gift-certificate-email';

const PDF_ENV_KEYS = [
  'GIFT_CERT_PDF_PROVIDER',
  'CLOUDFLARE_ACCOUNT_ID',
  'CLOUDFLARE_API_TOKEN',
  'PDFSHIFT_API_KEY',
  'BROWSERLESS_API_KEY',
  'BROWSERLESS_BASE_URL',
  'SENDGRID_API_KEY',
  'WIX_CLIENT_ID',
  'WIX_CLIENT_SECRET',
  'WIX_CLIENT_INSTANCE_ID',
] as const;

function makeValidPdfBytes(size = 1200): Uint8Array {
  const bytes = new Uint8Array(size).fill(0x20);
  const header = new TextEncoder().encode('%PDF-1.7\n');
  bytes.set(header, 0);
  return bytes;
}

function sampleInput(lang: 'he' | 'en' | 'ru' | 'ar' = 'he', overrides: Partial<Parameters<typeof buildGiftCertificatePdfHtml>[0]> = {}) {
  return {
    copy: resolveGiftCertEmailCopy(lang),
    designId: 'skyline',
    code: 'SDGC-60-TEST1234',
    packageTitle: lang === 'he' ? 'קברניט לשעה (60 דק׳)' : 'Captain for an Hour (60m)',
    durationMinutes: 60,
    amountIls: 690,
    hidePrice: true,
    expiryLabel: '2028-12-30',
    recipientName: lang === 'he' ? 'דנה לוי' : lang === 'ar' ? 'أحمد' : 'Dana Levi',
    senderName: 'Alex <script>alert(1)</script>',
    personalMessage: 'Fly high! <img src=x onerror=alert(1)>',
    orderRef: '12999',
    qrUrl: 'https://www.simdream.co.il/r/SDGC-60-TEST1234',
    printablePassUrl: 'https://www.simdream.co.il/r/SDGC-60-TEST1234?view=pass',
    redeemUrl: 'https://www.simdream.co.il/book?package=captains-command-60&code=SDGC-60-TEST1234',
    displayBookUrl: 'simdream.co.il/book',
    useInlineCidQr: false,
    inlineQrCid: 'simdream-gift-qr',
    qrPngBase64: 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+X2eoAAAAASUVORK5CYII=',
    ...overrides,
  };
}

describe('gift-certificate-pdf adapter', () => {
  beforeEach(() => {
    for (const key of PDF_ENV_KEYS) vi.stubEnv(key, '');
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
  });

  it('resolves PDF provider from env vars with explicit override precedence', () => {
    expect(resolveGiftCertPdfProvider()).toBeNull();
    expect(isGiftCertificatePdfConfigured()).toBe(false);

    process.env.CLOUDFLARE_ACCOUNT_ID = 'acct-123';
    expect(resolveGiftCertPdfProvider()).toBeNull();
    process.env.CLOUDFLARE_API_TOKEN = 'tok-123';
    expect(resolveGiftCertPdfProvider()).toBe('cloudflare');

    process.env.PDFSHIFT_API_KEY = 'ps-key';
    expect(resolveGiftCertPdfProvider()).toBe('cloudflare');
    process.env.GIFT_CERT_PDF_PROVIDER = 'pdfshift';
    expect(resolveGiftCertPdfProvider()).toBe('pdfshift');

    process.env.GIFT_CERT_PDF_PROVIDER = 'browserless';
    expect(resolveGiftCertPdfProvider()).toBeNull();
    process.env.BROWSERLESS_API_KEY = 'bl-key';
    expect(resolveGiftCertPdfProvider()).toBe('browserless');
  });

  it('validates %PDF- magic bytes and Wix attachment size bounds', () => {
    expect(isValidPdfBytes(makeValidPdfBytes(499))).toBe(false);
    expect(isValidPdfBytes(makeValidPdfBytes(500))).toBe(true);
    expect(isValidPdfBytes(makeValidPdfBytes(7_000_000))).toBe(true);
    expect(isValidPdfBytes(makeValidPdfBytes(7_000_001))).toBe(false);
    expect(isValidPdfBytes(new TextEncoder().encode('<html>'.repeat(200)))).toBe(false);
  });

  it('encodes Uint8Array to base64 identically to Buffer across multiple chunks', () => {
    const bytes = new Uint8Array(70_000);
    for (let i = 0; i < bytes.length; i++) bytes[i] = i & 0xff;
    expect(uint8ArrayToBase64(bytes)).toBe(Buffer.from(bytes).toString('base64'));
  });

  it('renders RTL/LTR A4 landscape HTML with embedded data-URI QR, escaped personalMessage, and no email CTA buttons', () => {
    for (const [lang, expectedDir] of [
      ['he', 'rtl'],
      ['ar', 'rtl'],
      ['ru', 'ltr'],
      ['en', 'ltr'],
    ] as const) {
      const html = buildGiftCertificatePdfHtml(sampleInput(lang));
      expect(html).toContain(`dir="${expectedDir}"`);
      expect(html).toContain(`lang="${lang}"`);
      expect(html).toContain('@page { size: A4 landscape; margin: 12mm; }');
      expect(html).not.toContain('min-height: 175mm');
      expect(html).toContain('break-inside: avoid');
      expect(html).toContain('data:image/png;base64,iVBORw0KGgo');
      expect(html).toContain('Fly high! &lt;img src=x onerror=alert(1)&gt;');
      expect(html).not.toContain('<script>');
      expect(html).toContain('SDGC-60-TEST1234');
      expect(html).not.toContain('margin:20px 0 14px');
    }
    const html = buildGiftCertificatePdfHtml(
      sampleInput('en', { recipientName: '<b>Dana</b>', packageTitle: 'Flight <script>x</script>' })
    );
    expect(html).toContain('&lt;b&gt;Dana&lt;/b&gt;');
    expect(html).toContain('Flight &lt;script&gt;x&lt;/script&gt;');
    expect(html).toContain('Alex &lt;script&gt;alert(1)&lt;/script&gt;');
    const pricedHtml = buildGiftCertificatePdfHtml(sampleInput('en', { hidePrice: false }));
    expect(pricedHtml).toContain('690');
    const hiddenHtml = buildGiftCertificatePdfHtml(sampleInput('en', { hidePrice: true }));
    expect(hiddenHtml).not.toContain('₪690');
  });

  it('returns null without calling fetch when unconfigured', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch');
    const result = await renderGiftCertificatePdfAttachment(sampleInput('he'));
    expect(result).toBeNull();
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it('calls Cloudflare, PDFShift, and Browserless APIs and returns a base64 application/pdf attachment', async () => {
    const pdfBytes = makeValidPdfBytes(1500);
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockImplementation(async () =>
      new Response(pdfBytes.slice(), { status: 200, headers: { 'Content-Type': 'application/pdf' } })
    );

    // Cloudflare Browser Rendering
    process.env.CLOUDFLARE_ACCOUNT_ID = 'cf-acc';
    process.env.CLOUDFLARE_API_TOKEN = 'cf-tok';
    const cfAtt = await renderGiftCertificatePdfAttachment(sampleInput('he'));
    expect(cfAtt?.filename).toBe('SimDream-Gift-Certificate-60m.pdf');
    expect(cfAtt?.type).toBe('application/pdf');
    expect(cfAtt?.disposition).toBe('attachment');
    expect(cfAtt?.content).toBe(uint8ArrayToBase64(pdfBytes));
    expect(fetchMock.mock.calls[0]?.[0]).toBe(
      'https://api.cloudflare.com/client/v4/accounts/cf-acc/browser-rendering/pdf'
    );
    const cfPayload = JSON.parse(String(fetchMock.mock.calls[0]?.[1]?.body ?? '{}'));
    expect(cfPayload.pdfOptions.format).toBe('a4');

    // PDFShift
    process.env.GIFT_CERT_PDF_PROVIDER = 'pdfshift';
    process.env.PDFSHIFT_API_KEY = 'ps-secret';
    const psAtt = await renderGiftCertificatePdfAttachment(sampleInput('ru'));
    expect(psAtt?.type).toBe('application/pdf');
    expect(fetchMock.mock.calls[1]?.[0]).toBe('https://api.pdfshift.io/v3/convert/pdf');

    // Browserless
    process.env.GIFT_CERT_PDF_PROVIDER = 'browserless';
    process.env.BROWSERLESS_API_KEY = 'bl-secret';
    process.env.BROWSERLESS_BASE_URL = 'https://custom.browserless.test/';
    const blAtt = await renderGiftCertificatePdfAttachment(sampleInput('en'));
    expect(blAtt?.type).toBe('application/pdf');
    expect(fetchMock.mock.calls[2]?.[0]).toBe('https://custom.browserless.test/pdf?token=bl-secret');
  });

  it('fails open (returns null) on HTTP error, invalid PDF payload, or network throw without leaking secrets', async () => {
    process.env.PDFSHIFT_API_KEY = 'ps-secret';
    const errSpy = vi.spyOn(console, 'error').mockImplementation(() => {});

    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(new Response('oops', { status: 500 }));
    expect(await renderGiftCertificatePdfAttachment(sampleInput('en'))).toBeNull();

    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response('<html>error</html>'.repeat(60), { status: 200 })
    );
    expect(await renderGiftCertificatePdfAttachment(sampleInput('en'))).toBeNull();

    vi.spyOn(globalThis, 'fetch').mockRejectedValueOnce(new TypeError('network down'));
    expect(await renderGiftCertificatePdfAttachment(sampleInput('en'))).toBeNull();

    const logged = JSON.stringify(errSpy.mock.calls);
    expect(logged).not.toContain('SDGC-60-TEST1234');
    expect(logged).not.toContain('ps-secret');
    expect(logged).not.toContain('Fly high');
  });

  it('automatically fails over from Cloudflare to PDFShift when Cloudflare errors and no explicit override is set', async () => {
    process.env.CLOUDFLARE_ACCOUNT_ID = 'cf-acc';
    process.env.CLOUDFLARE_API_TOKEN = 'cf-tok';
    process.env.PDFSHIFT_API_KEY = 'ps-secret';
    vi.spyOn(console, 'error').mockImplementation(() => {});

    const fetchMock = vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const url = String(input);
      if (url.includes('api.cloudflare.com')) {
        return new Response('rate limited', { status: 429 });
      }
      return new Response(makeValidPdfBytes(1300).slice(), { status: 200 });
    });

    const att = await renderGiftCertificatePdfAttachment(sampleInput('he'));
    expect(att?.type).toBe('application/pdf');
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(String(fetchMock.mock.calls[0]?.[0])).toContain('api.cloudflare.com');
    expect(String(fetchMock.mock.calls[1]?.[0])).toContain('api.pdfshift.io');

    // Explicit override must NOT fail over to PDFShift on error
    fetchMock.mockClear();
    vi.stubEnv('GIFT_CERT_PDF_PROVIDER', 'cloudflare');
    expect(await renderGiftCertificatePdfAttachment(sampleInput('he'))).toBeNull();
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(String(fetchMock.mock.calls[0]?.[0])).toContain('api.cloudflare.com');
  });

  it('attaches generated PDF to Wix Email Transmission V1 and still delivers when PDF render fails', async () => {
    process.env.WIX_CLIENT_ID = 'wix-client';
    process.env.WIX_CLIENT_SECRET = 'wix-secret';
    process.env.WIX_CLIENT_INSTANCE_ID = 'wix-instance';
    process.env.PDFSHIFT_API_KEY = 'ps-secret';
    vi.spyOn(console, 'error').mockImplementation(() => {});

    const sentBodies: Array<Record<string, unknown>> = [];
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
      const url = String(input);
      if (url.includes('/oauth2/token')) {
        return new Response(JSON.stringify({ access_token: 'tok', expires_in: 3600 }), { status: 200 });
      }
      if (url.includes('api.pdfshift.io')) {
        return sentBodies.length === 0
          ? new Response(makeValidPdfBytes(1400).slice(), { status: 200 })
          : new Response('boom', { status: 502 });
      }
      if (url.includes('/email-transmissions/v1/email-transmissions/send')) {
        sentBodies.push(JSON.parse(String(init?.body ?? '{}')));
        return new Response(JSON.stringify({ emailTransmission: { id: 'tx-1', status: 'ACCEPTED' } }), {
          status: 200,
        });
      }
      return new Response('{}', { status: 404 });
    });

    const emailArgs = {
      code: 'SDGC-60-TEST1234',
      packageId: 'pkg-captain-60',
      packageTitle: 'Captain for an Hour',
      durationMinutes: 60,
      amountIls: 690,
      designId: 'skyline',
      hidePrice: true,
      expiresAtIso: '2028-12-30T21:59:59.000Z',
      recipientName: 'Dana',
      recipientEmail: 'dana@example.com',
      senderName: 'Alex',
      personalMessage: 'Happy Birthday!',
      orderNumber: '12999',
      orderId: 'ord-12999',
      language: 'en',
    };

    const okRes = await sendGiftCertificateBoardingPassEmails(emailArgs);
    expect(okRes.recipientDelivered).toBe(true);
    const firstAtts = (sentBodies[0]!.emailTransmission as { attachments: Array<{ fileName: string; contentType: string }> }).attachments;
    expect(firstAtts.some((a) => a.fileName === 'SimDream-Gift-Certificate-60m.pdf' && a.contentType === 'application/pdf')).toBe(true);
    expect(firstAtts.some((a) => a.contentType === 'image/png')).toBe(false);
    expect(String(sentBodies[0]!.idempotencyKey)).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i);

    // Fallback when PDF fails: email still sends cleanly with QR PNG only & same deterministic GUID
    const fallbackRes = await sendGiftCertificateBoardingPassEmails(emailArgs);
    expect(fallbackRes.recipientDelivered).toBe(true);
    const secondAtts = (sentBodies[1]!.emailTransmission as { attachments: Array<{ fileName: string; contentType: string }> }).attachments;
    expect(secondAtts.some((a) => a.contentType === 'application/pdf')).toBe(false);
    expect(secondAtts.some((a) => a.contentType === 'image/png')).toBe(true);
    expect(sentBodies[1]!.idempotencyKey).toBe(sentBodies[0]!.idempotencyKey);
    expect(fetchMock).toHaveBeenCalled();
  });

  it('enforces a shared <= 4 s failover deadline across providers and skips remaining attempts when budget is exhausted', async () => {
    vi.useFakeTimers();
    process.env.CLOUDFLARE_ACCOUNT_ID = 'cf-acc';
    process.env.CLOUDFLARE_API_TOKEN = 'cf-tok';
    process.env.PDFSHIFT_API_KEY = 'ps-secret';
    process.env.BROWSERLESS_API_KEY = 'bl-secret';
    vi.spyOn(console, 'error').mockImplementation(() => {});

    const fetchMock = vi.spyOn(globalThis, 'fetch').mockImplementation(async () => {
      vi.advanceTimersByTime(3_500);
      return new Response('slow error', { status: 502 });
    });

    const att = await renderGiftCertificatePdfAttachment(sampleInput('he'));
    expect(att).toBeNull();
    expect(fetchMock).toHaveBeenCalledTimes(1);
    vi.useRealTimers();
  });

  it('rejects oversized Content-Length and streaming PDF bodies > 7 MB without buffering the full response', async () => {
    process.env.PDFSHIFT_API_KEY = 'ps-secret';
    vi.spyOn(console, 'error').mockImplementation(() => {});

    let cancelled = false;
    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response(
        new ReadableStream({
          cancel() {
            cancelled = true;
          },
          start(controller) {
            controller.enqueue(new Uint8Array(10));
          },
        }),
        { status: 200, headers: { 'Content-Length': '8000000' } }
      )
    );
    expect(await renderGiftCertificatePdfAttachment(sampleInput('en'))).toBeNull();
    expect(cancelled).toBe(true);

    let pulledChunks = 0;
    let streamCancelled = false;
    const bigChunk = new Uint8Array(4_000_000).fill(0x20);
    bigChunk.set(new TextEncoder().encode('%PDF-1.7\n'), 0);
    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response(
        new ReadableStream({
          pull(controller) {
            pulledChunks += 1;
            if (pulledChunks <= 5) controller.enqueue(bigChunk.slice());
            else controller.close();
          },
          cancel() {
            streamCancelled = true;
          },
        }),
        { status: 200 }
      )
    );
    expect(await renderGiftCertificatePdfAttachment(sampleInput('en'))).toBeNull();
    expect(streamCancelled).toBe(true);
    // Web ReadableStream default highWaterMark=1 prefetches 1 extra chunk; chunks 4–5 must never be pulled.
    expect(pulledChunks).toBeLessThanOrEqual(3);
  });

  it('supports skipRecipient so buyer §14C(b) receipt retries never re-email the recipient', async () => {
    process.env.WIX_CLIENT_ID = 'wix-client';
    process.env.WIX_CLIENT_SECRET = 'wix-secret';
    process.env.WIX_CLIENT_INSTANCE_ID = 'wix-instance';

    const recipients: string[] = [];
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
      const url = String(input);
      if (url.includes('/oauth2/token')) {
        return new Response(JSON.stringify({ access_token: 'tok', expires_in: 3600 }), { status: 200 });
      }
      if (url.includes('/email-transmissions/v1/email-transmissions/send')) {
        const body = JSON.parse(String(init?.body ?? '{}'));
        recipients.push(body.emailTransmission.toRecipients[0].emailAddress);
        return new Response(JSON.stringify({ emailTransmission: { id: 'tx-r', status: 'ACCEPTED' } }), { status: 200 });
      }
      return new Response('{}', { status: 404 });
    });

    const res = await sendGiftCertificateBoardingPassEmails({
      code: 'SDGC-60-TEST1234',
      packageId: 'pkg-captain-60',
      packageTitle: 'Captain for an Hour',
      durationMinutes: 60,
      amountIls: 690,
      designId: 'skyline',
      hidePrice: true,
      expiresAtIso: '2028-12-30T21:59:59.000Z',
      recipientName: 'Dana',
      recipientEmail: 'dana@example.com',
      senderName: 'Alex',
      senderEmail: 'alex@example.com',
      orderNumber: '12999',
      orderId: 'ord-12999',
      language: 'en',
      skipRecipient: true,
    });
    expect(res).toEqual({ recipientDelivered: false, senderDelivered: true });
    expect(recipients).toEqual(['alex@example.com']);
  });

  it('renders all 7 certificate concept layouts across PDF/email HTML with XSS escaping, hidePrice, and clean 7-locale copy', async () => {
    const { CERTIFICATE_CONCEPTS_COPY } = await import('@/lib/catalog/certificate-concepts-copy');
    const { GIFT_CARD_DESIGNS } = await import('@/lib/catalog/gift-card-designs');

    // 7-locale copy hygiene: no Wix, no "active airline captain", no mixed HE/AR scripts, no Eastern Arabic digits
    for (const [lang, copy] of Object.entries(CERTIFICATE_CONCEPTS_COPY)) {
      const sampleValues = [
        ...Object.values(copy.names),
        copy.heroHeadline('Aviad'),
        copy.heroSubline(60),
        copy.minutesAtControls(60),
        copy.runwayCaption,
        copy.boardingHeadline('Aviad'),
        copy.airportsHint,
        copy.flightLabel,
        copy.airmailKicker,
        copy.airmailInvite('Dana'),
        copy.planKicker,
        copy.planAircraftLabel,
        copy.planTimeLabel,
        copy.planDepartureLabel,
        copy.planDestinationLabel,
        copy.planDestinationValue,
        copy.planSoulsLabel,
        copy.planSoulsValue,
        copy.planFiledByLabel,
        copy.stepTakeoff,
        copy.stepTakeoffDesc,
        copy.stepEnroute,
        copy.stepEnrouteDesc,
        copy.stepLanding,
        copy.stepLandingDesc,
        copy.planFootnote,
        copy.coastalHeadline('Aviad'),
        copy.coastalSubline,
        copy.executiveHeadline,
        copy.executiveSubline('Aviad'),
      ];
      for (const text of sampleValues) {
        expect(text.trim().length, `${lang} empty string`).toBeGreaterThan(0);
        expect(text, `${lang} mentions Wix`).not.toMatch(/\bwix\b/i);
        expect(text, `${lang} mentions active airline captain`).not.toMatch(/active airline captain/i);
        expect(text, `${lang} Eastern Arabic digits`).not.toMatch(/[\u0660-\u0669]/);
        if (lang !== 'he') expect(text, `${lang} leaked Hebrew`).not.toMatch(/[\u0590-\u05FF]/);
        if (lang !== 'ar') expect(text, `${lang} leaked Arabic`).not.toMatch(/[\u0600-\u06FF]/);
      }
    }

    const markers: Record<string, string> = {
      skyline: 'SD737 · TLV',
      moonlight: 'Captain',
      sunset: 'runway-golden-hour.webp',
      ivory: 'PAR AVION',
      aurora: '#082f49',
      dusk: 'coastal-approach.webp',
      pearl: 'Take the captain',
    };
    const rendered = new Set<string>();
    for (const design of GIFT_CARD_DESIGNS) {
      const hiddenHtml = buildGiftCertificatePdfHtml(
        sampleInput('en', { designId: design.id, hidePrice: true, recipientName: '<img src=x onerror=1>' })
      );
      expect(hiddenHtml, `${design.id} marker`).toContain(markers[design.id]!);
      expect(hiddenHtml, `${design.id} escaped recipient`).toContain('&lt;img src=x onerror=1&gt;');
      expect(hiddenHtml, `${design.id} hidden price`).not.toContain('₪690');
      expect(hiddenHtml, `${design.id} no email buttons`).not.toContain('margin:20px 0 14px');
      expect(hiddenHtml, `${design.id} data-uri QR`).toContain('data:image/png;base64,iVBORw0KGgo');

      const pricedHtml = buildGiftCertificatePdfHtml(sampleInput('he', { designId: design.id, hidePrice: false }));
      expect(pricedHtml, `${design.id} RTL`).toContain('dir="rtl"');
      expect(pricedHtml, `${design.id} shows price`).toContain('690');
      rendered.add(hiddenHtml);
    }
    expect(rendered.size).toBe(7);
  });
});
