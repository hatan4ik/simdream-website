import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { POST as contactPost } from '@/app/api/contact/route';
import { POST as groundSchoolPost } from '@/app/api/ground-school/inquiries/route';
import { HoneypotField } from '@/components/ui/HoneypotField';
import {
  getBearerToken,
  isAuthorizedLoyaltyCronRequest,
  requireAuthenticatedUser,
  requireVerifiedMember,
} from '@/lib/auth/request-auth';
import { readJsonBody, type ReadJsonBodyResult } from '@/lib/http/read-json-body';
import { translations, type Language } from '@/lib/i18n/translations';
import { HONEYPOT_FIELD, isHoneypotFilled } from '@/lib/security/honeypot';
import * as memberAuth from '@/lib/wix/member-auth';
import { apiRequest, basicAuth, bearer } from '../support/http';

// ---------------------------------------------------------------------------
// Honeypot guard & HoneypotField component
// ---------------------------------------------------------------------------

const LANGUAGES: Language[] = ['he', 'en', 'ru', 'fr', 'ar', 'es', 'de'];
const AUTOFILL_TOKENS = ['company', 'name', 'email', 'phone', 'tel', 'address', 'url', 'site', 'org', 'user', 'pass'];

describe('honeypot guard & HoneypotField', () => {
  const trap = (value: unknown) => ({ [HONEYPOT_FIELD]: value });

  it('uses an autofill-neutral name and detects filled vs empty/prototype decoys', () => {
    expect(AUTOFILL_TOKENS.filter((token) => HONEYPOT_FIELD.toLowerCase().includes(token))).toEqual([]);
    expect(isHoneypotFilled(trap('https://spam.example'))).toBe(true);
    expect(isHoneypotFilled({ other: 'https://spam.example' })).toBe(false);
    expect(isHoneypotFilled({ other: 'x' }, 'other')).toBe(true);

    for (const empty of [{}, trap(''), trap(null), trap(undefined), null, undefined, HONEYPOT_FIELD, 7, true, [], [HONEYPOT_FIELD]]) {
      expect(isHoneypotFilled(empty), JSON.stringify(empty)).toBe(false);
    }
    for (const value of [' ', '0', 'x', 0, 1, false, true, [], {}, ['a']]) {
      expect(isHoneypotFilled(trap(value)), JSON.stringify(value)).toBe(true);
    }
    expect(isHoneypotFilled(JSON.parse(`{"__proto__":{"${HONEYPOT_FIELD}":"x"}}`))).toBe(false);
  });

  it('renders HoneypotField clipped to 1px, hidden from a11y/autofill/tab order, visible to bots, and with zero overflow', () => {
    const markup = renderToStaticMarkup(
      React.createElement(HoneypotField, { label: 'Leave this field empty', value: '', onChange: () => undefined })
    );
    const wrapperClasses = (/^<div aria-hidden="true" data-honeypot="" class="([^"]*)">/.exec(markup)?.[1] ?? '').split(' ');

    expect(markup).toMatch(/^<div aria-hidden="true" data-honeypot="" class="[^"]*">/);
    for (const required of ['absolute', 'h-px', 'w-px', 'overflow-hidden', 'whitespace-nowrap', '[clip-path:inset(50%)]']) {
      expect(wrapperClasses, required).toContain(required);
    }
    expect(wrapperClasses.filter((name) => /^-?(inset|start|end|left|right|top|bottom|m[trblxyse]?)(-|\[|$)/.test(name) || /\[-?\d{3,}px\]/.test(name))).toEqual([]);
    expect(wrapperClasses.filter((name) => ['hidden', 'invisible', 'collapse', 'sr-only'].includes(name))).toEqual([]);

    for (const attr of ['tabindex="-1"', 'autoComplete="off"', 'type="text"', `name="${HONEYPOT_FIELD}"`, 'data-1p-ignore="true"', 'data-lpignore="true"', 'data-bwignore="true"', 'data-form-type="other"', 'value=""']) {
      expect(markup).toContain(attr);
    }
    expect(markup).not.toContain('type="hidden"');
    expect(markup).not.toMatch(/\shidden(=|\s|>)/);
    expect(markup).not.toMatch(/\sid=/);
    expect([...markup.matchAll(/>([^<]+)</g)].map((m) => m[1])).toEqual(['Leave this field empty']);
  });

  it.each(LANGUAGES)('workshop honeypot label in %s is non-empty and carries no autofill words', (language) => {
    const label = translations[language].workshops.honeypotLabel;
    expect(label.trim()).not.toBe('');
    if (language !== 'en') expect(label).not.toBe(translations.en.workshops.honeypotLabel);
    expect(AUTOFILL_TOKENS.filter((token) => label.toLowerCase().includes(token))).toEqual([]);
  });

  it('absorbs filled honeypot submissions on /api/contact and /api/ground-school/inquiries without side effects', async () => {
    const contactRes = await contactPost(
      new Request('http://localhost:3000/api/contact', {
        method: 'POST', headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ name: 'Bot', email: 'bot@spam.test', subject: 'Spam', message: 'Buy links', [HONEYPOT_FIELD]: 'filled-by-bot' }),
      })
    );
    expect(contactRes.status).toBe(202);

    const gsRes = await groundSchoolPost(
      new Request('http://localhost:3000/api/ground-school/inquiries', {
        method: 'POST', headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ fullName: 'Bot', email: 'bot@spam.test', phone: '+972501234567', pathway: 'faa', modality: 'hybrid', consent: true, [HONEYPOT_FIELD]: 'filled-by-bot' }),
      })
    );
    expect(gsRes.status).toBe(201);
  });
});

// ---------------------------------------------------------------------------
// readJsonBody streaming & size-cap guard
// ---------------------------------------------------------------------------

const URL_ = 'http://localhost:3000/api/probe';
const MAX = 64;

const jsonRequest = (raw: string, headers: Record<string, string> = { 'content-type': 'application/json' }) =>
  new Request(URL_, { method: 'POST', headers, body: raw });

function chunkedRequest(chunks: Uint8Array[], onPull?: () => void, extraHeaders: Record<string, string> = {}): Request {
  let index = 0;
  const stream = new ReadableStream<Uint8Array>({
    pull(controller) {
      onPull?.();
      if (index < chunks.length) controller.enqueue(chunks[index++]);
      else controller.close();
    },
  });
  return new Request(URL_, { method: 'POST', headers: { 'content-type': 'application/json', ...extraHeaders }, body: stream, duplex: 'half' } as RequestInit & { duplex: 'half' });
}

const sourceRequest = (source: UnderlyingDefaultSource<Uint8Array>) =>
  new Request(URL_, { method: 'POST', headers: { 'content-type': 'application/json' }, body: new ReadableStream<Uint8Array>(source), duplex: 'half' } as RequestInit & { duplex: 'half' });

async function failure(result: ReadJsonBodyResult) {
  if (result.ok) throw new Error('expected the body to be refused');
  return { status: result.response.status, cacheControl: result.response.headers.get('cache-control'), body: (await result.response.json()) as unknown };
}

describe('readJsonBody', () => {
  const tooLarge = { status: 413, cacheControl: 'no-store', body: { error: 'Request body is too large.' } };
  const invalidJson = { status: 400, cacheControl: 'no-store', body: { error: 'Invalid JSON request body.' } };

  it('parses valid JSON values up to maxBytes and rejects malformed or empty JSON with 400', async () => {
    expect(await readJsonBody(jsonRequest('{"a":1,"b":["x"]}'), { maxBytes: MAX })).toEqual({ ok: true, body: { a: 1, b: ['x'] } });
    expect(await readJsonBody(jsonRequest('null'), { maxBytes: MAX })).toEqual({ ok: true, body: null });
    expect(await readJsonBody(jsonRequest('[1,2]'), { maxBytes: MAX })).toEqual({ ok: true, body: [1, 2] });

    const exact = JSON.stringify({ v: 'x'.repeat(MAX - '{"v":""}'.length) });
    expect(new TextEncoder().encode(exact).byteLength).toBe(MAX);
    expect((await readJsonBody(jsonRequest(exact), { maxBytes: MAX })).ok).toBe(true);

    for (const raw of ['{', '', 'not json', '{"a":}']) {
      expect(await failure(await readJsonBody(jsonRequest(raw), { maxBytes: MAX }))).toEqual(invalidJson);
    }
  });

  it('enforces requireJsonContentType before size checks and accepts charset/case variations', async () => {
    expect(await readJsonBody(jsonRequest('{"a":1}', {}), { maxBytes: MAX })).toEqual({ ok: true, body: { a: 1 } });

    for (const headers of [
      {},
      { 'content-type': 'text/plain' },
      { 'content-type': 'text/plain; x=application/json' },
      { 'content-type': 'text/plain; charset=application/json' },
      { 'content-type': 'application/json+extra' },
      { 'content-type': 'application/x-www-form-urlencoded' },
    ] as Array<Record<string, string>>) {
      expect(await failure(await readJsonBody(jsonRequest('{"a":1}', headers), { maxBytes: MAX, requireJsonContentType: true }))).toEqual({
        status: 415, cacheControl: 'no-store', body: { error: 'Send the request as application/json.' },
      });
    }
    for (const type of ['application/json; charset=utf-8', 'Application/JSON']) {
      expect(await readJsonBody(jsonRequest('{"a":1}', { 'content-type': type }), { maxBytes: MAX, requireJsonContentType: true })).toEqual({ ok: true, body: { a: 1 } });
    }
    expect((await failure(await readJsonBody(jsonRequest('x'.repeat(MAX + 1), { 'content-type': 'text/plain' }), { maxBytes: MAX, requireJsonContentType: true }))).status).toBe(415);
  });

  it('enforces byte-exact size caps across Content-Length, multi-byte UTF-8, and chunked streams with cancellation', async () => {
    const declaredOver = chunkedRequest([new Uint8Array(4)], undefined, { 'content-length': String(MAX + 1) });
    expect(await failure(await readJsonBody(declaredOver, { maxBytes: MAX }))).toEqual(tooLarge);
    expect(declaredOver.bodyUsed).toBe(false);

    const over = JSON.stringify({ v: 'x'.repeat(MAX) });
    expect(await failure(await readJsonBody(jsonRequest(over), { maxBytes: MAX }))).toEqual(tooLarge);
    expect(await failure(await readJsonBody(jsonRequest(over, { 'content-type': 'application/json', 'content-length': '5' }), { maxBytes: MAX }))).toEqual(tooLarge);
    expect(await failure(await readJsonBody(jsonRequest(over, { 'content-type': 'application/json', 'content-length': 'abc' }), { maxBytes: MAX }))).toEqual(tooLarge);

    const multiByte = JSON.stringify({ v: 'é'.repeat(MAX / 2 - 3) });
    expect(multiByte.length).toBeLessThanOrEqual(MAX);
    expect(new TextEncoder().encode(multiByte).byteLength).toBeGreaterThan(MAX);
    expect(await failure(await readJsonBody(jsonRequest(multiByte), { maxBytes: MAX }))).toEqual(tooLarge);

    const pad = MAX - '{"v":""}'.length;
    const atCap = JSON.stringify({ v: 'x'.repeat(pad) });
    const overByOne = JSON.stringify({ v: 'x'.repeat(pad + 1) });
    const encoder = new TextEncoder();
    expect((await readJsonBody(jsonRequest(atCap), { maxBytes: MAX })).ok).toBe(true);
    expect(await failure(await readJsonBody(jsonRequest(overByOne), { maxBytes: MAX }))).toEqual(tooLarge);
    expect(await failure(await readJsonBody(chunkedRequest([encoder.encode(overByOne.slice(0, -1)), encoder.encode(overByOne.slice(-1))]), { maxBytes: MAX }))).toEqual(tooLarge);

    let pulls = 0;
    const chunk = encoder.encode('x'.repeat(16));
    expect(await failure(await readJsonBody(chunkedRequest(Array.from({ length: 1_000 }, () => chunk), () => (pulls += 1)), { maxBytes: MAX }))).toEqual(tooLarge);
    expect(pulls).toBeLessThan(20);

    let cancelled = false;
    let sourcePulls = 0;
    const cancellable = sourceRequest({
      pull(controller) { sourcePulls += 1; controller.enqueue(encoder.encode('x'.repeat(16))); },
      cancel() { cancelled = true; },
    });
    expect(await failure(await readJsonBody(cancellable, { maxBytes: MAX }))).toEqual(tooLarge);
    expect(cancelled).toBe(true);
    expect(sourcePulls).toBeLessThan(20);

    expect(await readJsonBody(chunkedRequest([encoder.encode('{"a":'), encoder.encode('"é"'), encoder.encode('}')]), { maxBytes: MAX })).toEqual({ ok: true, body: { a: 'é' } });
  });

  it('decodes split multi-byte UTF-8 chunks and maps stream errors to 400 no-store', async () => {
    const encoder = new TextEncoder();
    const e = encoder.encode('é');
    expect(await readJsonBody(chunkedRequest([Uint8Array.from([...encoder.encode('{"a":"'), e[0]]), Uint8Array.from([e[1], ...encoder.encode('"}')])]), { maxBytes: MAX })).toEqual({ ok: true, body: { a: 'é' } });

    const emoji = encoder.encode('😀');
    expect(await readJsonBody(chunkedRequest([
      Uint8Array.from([...encoder.encode('{"a":"'), emoji[0]]),
      Uint8Array.from([emoji[1], emoji[2]]),
      Uint8Array.from([emoji[3], ...encoder.encode('"}')]),
    ]), { maxBytes: MAX })).toEqual({ ok: true, body: { a: '😀' } });

    const immediately = sourceRequest({ pull(c) { c.error(new Error('connection reset')); } });
    let sent = false;
    const afterBytes = sourceRequest({
      pull(c) { if (sent) c.error(new Error('connection reset')); else { sent = true; c.enqueue(encoder.encode('{"a":')); } },
    });
    expect(await failure(await readJsonBody(immediately, { maxBytes: MAX }))).toEqual(invalidJson);
    expect(await failure(await readJsonBody(afterBytes, { maxBytes: MAX }))).toEqual(invalidJson);
  });
});

// ---------------------------------------------------------------------------
// Request auth (Bearer parsing, Wix member lookup, requireVerifiedMember)
// ---------------------------------------------------------------------------

describe('requireAuthenticatedUser & requireVerifiedMember', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllEnvs();
  });

  it.each([
    ['no Authorization header', {}],
    ['Basic credentials', { authorization: basicAuth('pilot', 'secret') }],
    ['an empty Bearer token', { authorization: 'Bearer    ' }],
    ['a multi-word Bearer token', { authorization: 'Bearer token with spaces' }],
  ])('treats a request with %s as a guest without contacting Wix', async (_label, headers) => {
    const spy = vi.spyOn(memberAuth, 'getWixMemberIdentity');
    await expect(requireAuthenticatedUser(apiRequest('/api/my-bookings', { headers }))).resolves.toBeNull();
    expect(spy).not.toHaveBeenCalled();
  });

  it('verifies Wix Site Member tokens (including case-insensitive RFC 7235 Bearer schemes) and fails closed when rejected', async () => {
    const spy = vi.spyOn(memberAuth, 'getWixMemberIdentity').mockResolvedValueOnce(null);
    await expect(requireAuthenticatedUser(apiRequest('/api/my-bookings', { headers: bearer('forged-token') }))).resolves.toBeNull();
    expect(spy).toHaveBeenCalledWith('forged-token');

    const prodToken = `OauthNG.JWS.${'a'.repeat(20)}.${'b'.repeat(20)}.${'c'.repeat(20)}`;
    const member1 = { id: 'wix-member-1', email: 'pilot@simdream.co.il', emailVerified: true, fullName: 'Capt. Ada', provider: 'wix' as const };
    vi.stubEnv('NODE_ENV', 'production');
    spy.mockResolvedValueOnce(member1);
    await expect(requireAuthenticatedUser(apiRequest('/api/my-bookings', { headers: bearer(prodToken) }))).resolves.toEqual(member1);
    expect(spy).toHaveBeenLastCalledWith(prodToken);

    const token = 'lowercase-bearer-token-123';
    spy.mockResolvedValueOnce({ ...member1, id: 'wix-member-2' });
    expect(getBearerToken(apiRequest('/api/my-bookings', { headers: { authorization: `bearer ${token}` } }))).toBe(token);
    expect(getBearerToken(apiRequest('/api/my-bookings', { headers: { authorization: `BEARER   ${token}  ` } }))).toBe(token);
    await expect(requireAuthenticatedUser(apiRequest('/api/my-bookings', { headers: { authorization: `bearer ${token}` } }))).resolves.toMatchObject({ id: 'wix-member-2', provider: 'wix' });
    expect(spy).toHaveBeenLastCalledWith(token);
    await expect(
      isAuthorizedLoyaltyCronRequest(apiRequest('/api/wix/loyalty/referrals/settle', { headers: { authorization: `bearer ${token}` } }), token)
    ).resolves.toBe(true);
  });

  it('Audit #19: requireVerifiedMember enforces 401/403/503 with private, no-store headers and returns verified user', async () => {
    const errSpy = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const messages = { logContext: 'Test auth failed', unavailableError: 'Service unavailable.', unverifiedError: 'Verify email first.' };
    const req = apiRequest('/api/loyalty/account');

    const unauth = await requireVerifiedMember(req, messages, async () => null);
    expect(unauth.ok).toBe(false);
    if (!unauth.ok) {
      expect(unauth.response.status).toBe(401);
      expect(unauth.response.headers.get('cache-control')).toBe('private, no-store');
      expect(await unauth.response.json()).toEqual({ error: 'Authentication required.' });
    }

    const unverified = await requireVerifiedMember(req, messages, async () => ({ id: 'm1', email: 'pilot@example.com', emailVerified: false, provider: 'wix' }));
    expect(unverified.ok).toBe(false);
    if (!unverified.ok) {
      expect(unverified.response.status).toBe(403);
      expect(unverified.response.headers.get('cache-control')).toBe('private, no-store');
      expect(await unverified.response.json()).toEqual({ error: 'Verify email first.' });
    }

    const unavail = await requireVerifiedMember(req, messages, async () => { throw new memberAuth.WixMemberAuthUnavailableError('wix down'); });
    expect(unavail.ok).toBe(false);
    if (!unavail.ok) {
      expect(unavail.response.status).toBe(503);
      expect(await unavail.response.json()).toEqual({ error: 'Member authentication is temporarily unavailable.' });
    }

    const unexpected = await requireVerifiedMember(req, messages, async () => { throw new Error('boom'); });
    expect(unexpected.ok).toBe(false);
    if (!unexpected.ok) {
      expect(unexpected.response.status).toBe(503);
      expect(await unexpected.response.json()).toEqual({ error: 'Service unavailable.' });
    }
    expect(errSpy).toHaveBeenCalledTimes(1);

    const verifiedUser = { id: 'm2', contactId: 'c2', email: 'captain@example.com', emailVerified: true, provider: 'wix' as const };
    expect(await requireVerifiedMember(req, messages, async () => verifiedUser)).toEqual({ ok: true, user: verifiedUser });
  });
});
