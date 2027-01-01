import React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { POST } from '@/app/api/media-release/route';
import { MediaReleaseFormView } from '@/components/media-release';
import { LEGAL_DOCUMENT_VERSION } from '@/lib/legal/versions';
import { MEDIA_RELEASE_COPY } from '@/lib/media-release/copy';
import { mediaReleaseSubmissionSchema } from '@/lib/media-release/schema';
import { HONEYPOT_FIELD } from '@/lib/security/honeypot';
import { resetInMemoryRateLimitsForTests } from '@/lib/security/rate-limit';
import { apiRequest } from '../support/http';
import { stubFetchRoutes } from './_support/fetch-stub';
import { ALL_LANGUAGES, findCopyHygieneViolations, renderInLanguage, stringLeaves } from './_support/i18n-helpers';

const SAMPLE_PNG_DATA_URL =
  'data:image/png;base64,' +
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';

const VALID_ADULT_BODY = {
  signedDate: '2026-12-25',
  firstName: 'Aviad',
  lastName: 'Stern',
  idNumber: '012345678',
  phone: '+972501234567',
  email: 'aviad@example.com',
  participantSignature: { mode: 'draw' as const, dataUrl: SAMPLE_PNG_DATA_URL },
  isMinor: false,
  acceptedTerms: true as const,
  language: 'he' as const,
  legalDocumentVersion: LEGAL_DOCUMENT_VERSION,
};

const VALID_GUARDIAN = {
  fullName: 'Danielle Stern',
  idNumber: '098765432',
  signedDate: '2026-12-25',
  signature: { mode: 'draw' as const, dataUrl: SAMPLE_PNG_DATA_URL },
};

function makeRequest(body: unknown, headers: Record<string, string> = {}): Request {
  return apiRequest('https://www.simdream.co.il/api/media-release', {
    method: 'POST',
    body,
    headers: {
      Origin: 'https://www.simdream.co.il',
      'Sec-Fetch-Site': 'same-origin',
      'x-forwarded-for': '203.0.113.42',
      ...headers,
    },
  });
}

describe('standalone /media-release 7-locale copy & rendering', () => {
  it.each(ALL_LANGUAGES)('keeps %s clean of foreign scripts, Wix leaks, soft hyphens and Eastern digits with 5 clauses', (lang) => {
    const copy = MEDIA_RELEASE_COPY[lang];
    expect(copy.clauses).toHaveLength(5);
    expect(copy.clauses[1]?.bullets).toHaveLength(3);
    expect(copy.clauses[3]?.body).toContain('1981');
    expect(copy.clauses[3]?.body).toContain('1965');

    const violations = stringLeaves(copy).flatMap(([leafPath, text]) =>
      findCopyHygieneViolations(lang, text, { softHyphen: true }).map((reason) => `${leafPath}: ${reason}`)
    );
    expect(violations).toEqual([]);
  });

  it('server-renders the full Hebrew waiver form with all 5 clauses, signature pad, and minor toggle', () => {
    const html = renderInLanguage('he', React.createElement(MediaReleaseFormView));
    expect(html).toContain('data-testid="media-release-form"');
    expect(html).toContain('data-testid="participant-signature-field"');
    expect(html).toContain('data-testid="media-release-minor-toggle"');
    expect(html).toContain('data-testid="media-release-confirm"');
    expect(html).toContain('516651031');
    expect(html).toContain('1981');
    expect(html).toContain('1965');
  });
});

describe('mediaReleaseSubmissionSchema validation', () => {
  it('accepts valid adult (draw & type) and minor-with-guardian payloads, rejecting incomplete minors or bad PNGs', () => {
    expect(mediaReleaseSubmissionSchema.safeParse(VALID_ADULT_BODY).success).toBe(true);
    expect(
      mediaReleaseSubmissionSchema.safeParse({
        ...VALID_ADULT_BODY,
        participantSignature: { mode: 'type', typedName: 'Aviad Stern' },
      }).success
    ).toBe(true);

    expect(
      mediaReleaseSubmissionSchema.safeParse({ ...VALID_ADULT_BODY, isMinor: true }).success
    ).toBe(false);

    expect(
      mediaReleaseSubmissionSchema.safeParse({ ...VALID_ADULT_BODY, isMinor: true, guardian: VALID_GUARDIAN }).success
    ).toBe(true);

    expect(
      mediaReleaseSubmissionSchema.safeParse({
        ...VALID_ADULT_BODY,
        participantSignature: { mode: 'draw', dataUrl: 'data:image/svg+xml;base64,PHN2Zz4=' },
      }).success
    ).toBe(false);
    // Reject non-PNG magic bytes and URL/newline phishing payloads in unverified name fields
    expect(
      mediaReleaseSubmissionSchema.safeParse({
        ...VALID_ADULT_BODY,
        participantSignature: { mode: 'draw', dataUrl: `data:image/png;base64,${'A'.repeat(64)}` },
      }).success
    ).toBe(false);
    expect(
      mediaReleaseSubmissionSchema.safeParse({
        ...VALID_ADULT_BODY,
        firstName: 'Click https://phish.example',
      }).success
    ).toBe(false);
  });
});

describe('POST /api/media-release', () => {
  afterEach(() => {
    resetInMemoryRateLimitsForTests();
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('rejects cross-origin posts with 403 and invalid JSON bodies with 400', async () => {
    const cross = await POST(
      makeRequest(VALID_ADULT_BODY, { Origin: 'https://evil.example', 'Sec-Fetch-Site': 'cross-site' })
    );
    expect(cross.status).toBe(403);

    const invalid = await POST(makeRequest({ ...VALID_ADULT_BODY, email: 'not-an-email' }));
    expect(invalid.status).toBe(400);
  });

  it('silently accepts honeypot submissions without calling SendGrid', async () => {
    vi.stubEnv('SENDGRID_API_KEY', 'SG.test-media-release-key');
    const mockFetch = stubFetchRoutes([['api.sendgrid.com', () => new Response('', { status: 202 })]]);

    const res = await POST(makeRequest({ ...VALID_ADULT_BODY, [HONEYPOT_FIELD]: 'bot-text' }));
    expect(res.status).toBe(202);
    expect(mockFetch.calls).toHaveLength(0);
    mockFetch.restore();
  });

  it('fails closed with 503 when SendGrid is unconfigured, and emails archival PNG + signer receipt when configured', async () => {
    vi.stubEnv('SENDGRID_API_KEY', '');
    vi.stubEnv('ALLOW_IN_MEMORY_STORE', '');
    vi.spyOn(console, 'error').mockImplementation(() => {});

    const unconfigured = await POST(makeRequest(VALID_ADULT_BODY));
    expect(unconfigured.status).toBe(503);

    vi.stubEnv('SENDGRID_API_KEY', 'SG.test-media-release-key');
    const mockFetch = stubFetchRoutes([['api.sendgrid.com', () => new Response('', { status: 202 })]]);

    const minorRes = await POST(makeRequest({ ...VALID_ADULT_BODY, isMinor: true, guardian: VALID_GUARDIAN }));
    expect(minorRes.status).toBe(202);
    const json = (await minorRes.json()) as { accepted: boolean; referenceId: string; signedAtIso: string };
    expect(json.accepted).toBe(true);
    expect(json.referenceId).toMatch(/^SD-MR-\d{8}-[A-F0-9]{6}$/);

    // 2 emails: archival copy (with both inline PNG signature attachments) + signer receipt.
    expect(mockFetch.calls).toHaveLength(2);
    const archivePayload = JSON.parse(String(mockFetch.calls[0]?.init?.body)) as {
      attachments: Array<{ content_id: string; type: string }>;
      subject: string;
    };
    expect(archivePayload.subject).toContain(json.referenceId);
    expect(archivePayload.attachments.map((a) => a.content_id)).toEqual([
      'simdream-participant-sig',
      'simdream-guardian-sig',
    ]);
    const receiptPayload = JSON.parse(String(mockFetch.calls[1]?.init?.body)) as {
      content: Array<{ value: string }>;
    };
    expect(receiptPayload.content.map((c) => c.value).join('\n')).not.toContain('Aviad Stern');
    mockFetch.restore();
  });

  it('covers type mode, HTML escaping, receipt bounce 202, archival failure 503, and 413 oversized payload', async () => {
    vi.stubEnv('SENDGRID_API_KEY', 'SG.test-media-release-key');
    const errSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});

    // Oversized body (>256 KiB) rejected with 413 before parsing or mailing.
    const huge = await POST(
      apiRequest('https://www.simdream.co.il/api/media-release', {
        method: 'POST',
        rawBody: JSON.stringify({ ...VALID_ADULT_BODY, firstName: 'A'.repeat(270 * 1024) }),
        headers: { 'Content-Type': 'application/json', Origin: 'https://www.simdream.co.il', 'Sec-Fetch-Site': 'same-origin', 'x-forwarded-for': '203.0.113.43' },
      })
    );
    expect(huge.status).toBe(413);

    // Type mode: 0 inline PNG attachments, HTML escapes tags, receipt bounce still returns 202 + warns.
    let sendCount = 0;
    const bounceFetch = stubFetchRoutes([['api.sendgrid.com', () => (++sendCount === 1 ? new Response('', { status: 202 }) : new Response('bounce', { status: 500 }))]]);
    const typedRes = await POST(makeRequest({
      ...VALID_ADULT_BODY,
      firstName: '<b>Aviad</b>',
      participantSignature: { mode: 'type', typedName: '<script>x</script>' },
      language: 'en' as const,
    }));
    expect(typedRes.status).toBe(202);
    const archive = JSON.parse(String(bounceFetch.calls[0]?.init?.body)) as { attachments?: unknown[]; content: Array<{ value: string }> };
    expect(archive.attachments).toBeUndefined();
    const archiveHtml = archive.content.find((c) => c.value.includes('<div'))?.value ?? '';
    expect(archiveHtml).toContain('&lt;b&gt;Aviad&lt;/b&gt;');
    expect(archiveHtml).toContain('&lt;script&gt;x&lt;/script&gt;');
    expect(archiveHtml).not.toContain('<script>');
    expect(warnSpy).toHaveBeenCalledWith(expect.stringContaining('signer receipt email failed'));
    bounceFetch.restore();

    // Archival SendGrid failure fails closed with 503.
    const failFetch = stubFetchRoutes([['api.sendgrid.com', () => new Response('down', { status: 500 })]]);
    const failed = await POST(makeRequest(VALID_ADULT_BODY));
    expect(failed.status).toBe(503);
    expect(errSpy).toHaveBeenCalledWith(expect.stringContaining('archival email delivery failed'));
    failFetch.restore();
  });
});
