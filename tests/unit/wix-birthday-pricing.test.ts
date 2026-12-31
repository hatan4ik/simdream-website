import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { SignJWT, exportSPKI, generateKeyPair } from 'jose';
import { getBirthdayDiscountPercent } from '@/lib/discounts/birthday';
import { issuePromotionClaim, verifyPromotionClaim, type IssuePromotionClaimInput, type PromotionDiscountPercent } from '@/lib/wix/birthday-pricing-claim';
import { birthdayClaimIdentityKeys, contactMatchesIdentityKeys } from '@/lib/wix/birthday-claim-identity';
import { verifiedWixBirthdayPricingBooking } from '@/lib/wix/birthday-pricing-provider-auth';
import { calculateWixBookingPrice, issueWixBirthdayPricingClaim, type WixBirthdayPricingProviderConfig, type WixPricingContactDetails } from '@/lib/wix/birthday-pricing-server';
import { wixBirthdayClaimRequestBody } from '@/lib/booking/client/wix-birthday-claim';
import { normalizeWixBookingPhone } from '@/lib/wix/booking-checkout-client';
import { wixServiceIdFor } from '@/lib/wix/catalog';
import { wixDepartureFromStartDate } from '@/lib/wix/booking-grid-policy';
import { wixGridEnforcement, wixGridEnforcementReport } from '@/lib/wix/readiness';
import { resetWixAvailabilityCacheForTests } from '@/lib/wix/availability-adapter';
import { resetWixClientForTests } from '@/lib/wix/client';
import { resetManagedWixAppAuthForTests } from '@/lib/wix/managed-app-auth';
import { clearEnv, stubEnv } from './_support/env';
import { createWixMockRouter, signRawClaimPayload, stubManagedWixEnv } from './_support/wix-mock-harness';
import { BIRTHDAY_TEST_CONFIG, BIRTHDAY_TEST_SECRET as SECRET, LOYALTY_DEFAULT_APP_ID, makePricingProviderEnv, mkBirthdayClaim, signOrderWebhook } from './_support/loyalty-fixtures';

const policy = vi.hoisted(() => ({ offeredWixDepartureFor: vi.fn() }));
vi.mock('@/lib/wix/config', async (o) => ({ ...(await o<typeof import('@/lib/wix/config')>()), isWixConfigured: () => true }));
vi.mock('@/lib/wix/booking-grid-policy', async (o) => ({ ...(await o<typeof import('@/lib/wix/booking-grid-policy')>()), offeredWixDepartureFor: policy.offeredWixDepartureFor }));

const CONFIG: WixBirthdayPricingProviderConfig = {
  ...BIRTHDAY_TEST_CONFIG,
  claimFieldId: 'a4722fd-b7a0-4df0-b01d-b9b81f01bd11',
  providerAppId: 'b4722fd-b7a0-4df0-b01d-b9b81f01bd11',
};
const NOW = new Date('2026-11-01T12:00:00.000Z');
const PILOT = { email: '  Captain@Example.com ', phone: '050-123 4567' };
const PILOT_CONTACT: WixPricingContactDetails = { firstName: 'Dana', lastName: 'Levi', email: PILOT.email.trim(), phone: normalizeWixBookingPhone(PILOT.phone) };
const svcId = (pkgId: string) => wixServiceIdFor(pkgId)!;
const CAPTAIN_60 = svcId('pkg-captain-60');
const ODYSSEY_90 = svcId('pkg-ultimate-90');
const pilotIdentityKeys = () => birthdayClaimIdentityKeys({ email: PILOT.email, phone: PILOT.phone }, SECRET);

type BookingOpts = {
  packageId?: string; serviceId?: string; startDate?: string | undefined; endDate?: string; timezone?: string;
  fields?: Array<{ id: string; value: string }>; token?: string; contact?: WixPricingContactDetails | null | undefined;
  id?: string; status?: string;
};

const makeBooking = (opts: BookingOpts) => ({
  ...(opts.id ? { id: opts.id } : {}),
  ...(opts.status ? { status: opts.status } : {}),
  bookedEntity: {
    slot: {
      serviceId: opts.serviceId ?? svcId(opts.packageId ?? 'pkg-captain-60'),
      ...(opts.startDate !== undefined ? { startDate: opts.startDate } : {}),
      ...(opts.endDate ? { endDate: opts.endDate } : {}),
      ...(opts.timezone ? { timezone: opts.timezone } : {}),
    },
  },
  ...(opts.fields || opts.token ? { additionalFields: opts.fields ?? [{ id: CONFIG.claimFieldId, value: opts.token! }] } : {}),
  ...('contact' in opts && opts.contact !== undefined ? { contactDetails: opts.contact as WixPricingContactDetails } : {}),
});

const priceBooking = async (opts: BookingOpts, cfg: { config?: WixBirthdayPricingProviderConfig; now?: Date; full?: boolean } = {}) => {
  const decision = await calculateWixBookingPrice(makeBooking(opts), { config: cfg.config ?? CONFIG, now: cfg.now ?? NOW });
  if (cfg.full || !decision.ok) return decision;
  return { ok: true as const, calculatedPrice: decision.calculatedPrice, birthdayApplied: decision.birthdayApplied };
};

const mintClaim = async (packageId: string, flightDate: string, month = 11, day = 25) =>
  mkBirthdayClaim({
    packageId, serviceId: svcId(packageId), flightDate, month, day,
    discountPercent: (getBirthdayDiscountPercent(packageId) || 15) as PromotionDiscountPercent,
    identityKeys: await pilotIdentityKeys(), secret: SECRET, now: NOW,
  });

const issueClaim = (packageId: string, flightDate: string, contact: { email?: string; phone?: string } = PILOT, birthDate = '1990-11-25') =>
  issueWixBirthdayPricingClaim({ packageId, birthDate, flightDate, ...contact }, { config: CONFIG, now: NOW, today: '2026-11-01' });

const decodedPayload = (token: string): Record<string, unknown> => {
  const encoded = token.split('.')[0]!.replaceAll('-', '+').replaceAll('_', '/');
  return JSON.parse(atob(encoded + '='.repeat((4 - (encoded.length % 4)) % 4))) as Record<string, unknown>;
};

const signEnvelope = (key: CryptoKey, booking: unknown, opts: { iss?: string; aud?: string; iat: number; exp: number }) =>
  signOrderWebhook({ request: { booking } }, key, { aud: opts.aud ?? CONFIG.providerAppId, iss: opts.iss, iat: opts.iat, exp: opts.exp });

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date('2026-11-01T06:00:00Z'));
  policy.offeredWixDepartureFor.mockReset();
  policy.offeredWixDepartureFor.mockImplementation(async (_packageId: string, startDate: string | undefined) => wixDepartureFromStartDate(startDate));
});

afterEach(() => {
  vi.useRealTimers();
  resetWixAvailabilityCacheForTests();
  resetWixClientForTests();
  resetManagedWixAppAuthForTests();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe('Wix birthday pricing claim & calculator', () => {
  it('mints short-lived tamper-evident claims without birth year, rejects unbound claims, and skips 30m discovery', async () => {
    const token = await mintClaim('pkg-captain-60', '2026-11-13');
    expect(token).not.toContain('1990');
    await expect(verifyPromotionClaim(token, SECRET, NOW)).resolves.toMatchObject({ packageId: 'pkg-captain-60', birthdayMonthDay: '11-25', flightDate: '2026-11-13' });
    await expect(verifyPromotionClaim(`${token}x`, SECRET, NOW)).resolves.toBeNull();
    await expect(verifyPromotionClaim(token, SECRET, new Date('2026-11-01T12:11:00.000Z'))).resolves.toBeNull();
    await expect(issueClaim('pkg-discovery-30', '2026-11-13')).resolves.toEqual({ ok: true, applied: false });
    await expect(priceBooking({ packageId: 'pkg-captain-60', startDate: '2026-11-14T08:15:00.000Z', timezone: 'Asia/Jerusalem', token, contact: PILOT_CONTACT })).resolves.toEqual({ ok: false, code: 'invalid-birthday-claim' });

    const sel = { packageId: 'pkg-captain-60', serviceId: CAPTAIN_60, flightDate: '2026-11-13', birthdayMonth: 11, birthdayDay: 25, secret: SECRET, now: NOW };
    for (const identityKeys of [[], ['']]) await expect(issuePromotionClaim({ ...sel, promoKind: 'birthday', identityKeys })).rejects.toThrow(RangeError);
    await expect(issuePromotionClaim(sel as unknown as IssuePromotionClaimInput)).rejects.toThrow(RangeError);
  });

  it.each([
    { packageId: 'pkg-captain-60', flightDate: '2026-11-13', startDate: '2026-11-13T08:15:00.000Z', basePrice: 690, discounted: 621 },
    { packageId: 'pkg-ultimate-90', flightDate: '2026-11-14', startDate: '2026-11-14T17:30:00.000Z', basePrice: 890, discounted: 756 },
    { packageId: 'pkg-grand-120', flightDate: '2026-11-14', startDate: '2026-11-14T09:30:00.000Z', basePrice: 1200, discounted: 1020 },
  ])('prices $packageId at standard ₪$basePrice and ₪$discounted with birthday claim', async ({ packageId, flightDate, startDate, basePrice, discounted }) => {
    await expect(priceBooking({ packageId, startDate, timezone: 'Asia/Jerusalem' })).resolves.toEqual({ ok: true, calculatedPrice: basePrice, birthdayApplied: false });
    const claim = await issueClaim(packageId, flightDate);
    if (!claim.ok || !claim.applied) throw new Error('expected eligible claim');
    await expect(priceBooking({ packageId, startDate, timezone: 'Asia/Jerusalem', fields: [{ id: claim.fieldId, value: claim.token }], contact: PILOT_CONTACT }))
      .resolves.toEqual({ ok: true, calculatedPrice: discounted, birthdayApplied: true });
  });
});

describe('Wix birthday claim contact binding & browser payload', () => {
  const STANDARD = { ok: true, calculatedPrice: 690, birthdayApplied: false };
  const DISCOUNTED = { ok: true, calculatedPrice: 621, birthdayApplied: true };
  const START = '2026-11-13T08:15:00.000Z';

  async function issuedFields(contact: { email?: string; phone?: string } = PILOT) {
    const claim = await issueClaim('pkg-captain-60', '2026-11-13', contact);
    if (!claim.ok || !claim.applied) throw new Error('expected eligible birthday claim');
    return [{ id: claim.fieldId, value: claim.token }];
  }

  it.each([['missing', {}], ['empty email', { email: '' }], ['malformed email', { email: 'not-an-email' }], ['oversized email', { email: `${'a'.repeat(250)}@example.com` }], ['phone only', { phone: PILOT.phone }]])(
    'refuses to issue a claim without a valid email (%s)',
    async (_label, contact) => {
      await expect(issueClaim('pkg-captain-60', '2026-11-13', contact)).resolves.toEqual({ ok: false, reason: 'invalid-request' });
    }
  );

  it.each<[string, WixPricingContactDetails | null | undefined, typeof STANDARD]>([
    ['exact contact', PILOT_CONTACT, DISCOUNTED], ['case-insensitive email', { email: 'CAPTAIN@example.com' }, DISCOUNTED],
    ['normalized phone match', { email: 'someone@example.com', phone: '+972501234567' }, DISCOUNTED],
    ['different email', { email: 'other@example.com' }, STANDARD], ['different email & phone', { ...PILOT_CONTACT, email: 'other@example.com', phone: '+972509999999' }, STANDARD],
    ['omitted contact', undefined, STANDARD], ['empty contact', {}, STANDARD], ['null contact JSON', null, STANDARD],
  ])('contact binding: %s', async (_label, contact, expected) => {
    const fields = await issuedFields();
    await expect(priceBooking({ serviceId: CAPTAIN_60, startDate: START, timezone: 'Asia/Jerusalem', fields, contact })).resolves.toEqual(expected);
  });

  it('embeds keyed digests (never PII), rejects legacy/relabelled/wrong-service/wrong-date claims, and accepts browser request body', async () => {
    const [field] = await issuedFields();
    const token = field!.value;
    const payload = decodedPayload(token);
    expect(payload.i).toHaveLength(2);
    for (const part of ['@', 'example.com', '050-123', '0501234567', '972501234567']) expect(JSON.stringify(payload)).not.toContain(part);
    expect(decodedPayload((await issuedFields({ email: PILOT.email }))[0]!.value).i).toHaveLength(1);

    await expect(verifyPromotionClaim(token, SECRET, NOW)).resolves.toMatchObject({ promoKind: 'birthday', discountPercent: 10, expiresAt: NOW.getTime() / 1_000 + 600 });
    expect(payload.e).toBe(NOW.getTime() / 1_000 + 600);

    const legacy = await signRawClaimPayload({ v: 1, p: 'pkg-captain-60', s: CAPTAIN_60, f: '2026-11-13', b: '11-25', e: Math.floor(NOW.getTime() / 1_000) + 600 }, SECRET);
    await expect(priceBooking({ serviceId: CAPTAIN_60, startDate: START, token: legacy })).resolves.toEqual(STANDARD);
    await expect(priceBooking({ serviceId: CAPTAIN_60, startDate: START, token: legacy, contact: { email: 'other@example.com' } })).resolves.toEqual(STANDARD);
    await expect(priceBooking({ serviceId: CAPTAIN_60, startDate: START, token: legacy }, { now: new Date('2026-11-01T12:10:00.000Z') })).resolves.toEqual({ ok: false, code: 'invalid-birthday-claim' });

    const relabelledToken = `${btoa(JSON.stringify({ ...payload, k: 'loyalty', d: 10 })).replaceAll('+', '-').replaceAll('/', '_').replaceAll('=', '')}.${token.split('.')[1]}`;
    for (const booking of [
      { serviceId: CAPTAIN_60, startDate: START, token: relabelledToken, contact: PILOT_CONTACT },
      { serviceId: ODYSSEY_90, startDate: '2026-11-13T08:45:00.000Z', fields: [field!], contact: PILOT_CONTACT },
      { serviceId: CAPTAIN_60, startDate: '2026-11-14T08:15:00.000Z', fields: [field!], contact: PILOT_CONTACT },
    ]) await expect(priceBooking(booking, { full: true })).resolves.toEqual({ ok: false, code: 'invalid-birthday-claim' });

    const body = wixBirthdayClaimRequestBody({ packageId: 'pkg-captain-60', birthDate: '1990-11-25', flightDate: '2026-11-13', pilotEmail: PILOT.email, pilotPhone: ` ${PILOT.phone} ` });
    expect(body).toEqual({ packageId: 'pkg-captain-60', birthDate: '1990-11-25', flightDate: '2026-11-13', email: 'captain@example.com', phone: PILOT.phone });
    expect(wixBirthdayClaimRequestBody({ packageId: 'p', birthDate: 'b', flightDate: 'f', pilotEmail: 'a@b.co', pilotPhone: ' ' })).not.toHaveProperty('phone');
    const claim = await issueWixBirthdayPricingClaim(body, { config: CONFIG, now: NOW, today: '2026-11-01' });
    if (!claim.ok || !claim.applied) throw new Error('expected eligible birthday claim');
    await expect(priceBooking({ serviceId: CAPTAIN_60, startDate: START, fields: [{ id: claim.fieldId, value: claim.token }], contact: PILOT_CONTACT })).resolves.toEqual(DISCOUNTED);
  });
});

describe('Wix pricing provider Israel clock, auth & grid enforcement', () => {
  const INSTANT = '2026-11-10T08:45:00.000Z';

  it.each(['Asia/Jerusalem', 'UTC', 'Pacific/Honolulu', 'Pacific/Kiritimati'])('prices consistently under timezone %s', async (timezone) => {
    const [sameDayToken, dayBeforeToken] = await Promise.all([mintClaim('pkg-ultimate-90', '2026-11-10'), mintClaim('pkg-ultimate-90', '2026-11-09')]);
    const base = { serviceId: ODYSSEY_90, startDate: INSTANT, timezone, contact: PILOT_CONTACT };
    await expect(priceBooking(base)).resolves.toEqual({ ok: true, calculatedPrice: 890, birthdayApplied: false });
    await expect(priceBooking({ ...base, token: sameDayToken })).resolves.toEqual({ ok: true, calculatedPrice: 756, birthdayApplied: true });
    await expect(priceBooking({ ...base, token: dayBeforeToken })).resolves.toEqual({ ok: false, code: 'invalid-birthday-claim' });
  });

  it('prices flat 90m winter/summer tariffs and rejects unparseable startDate', async () => {
    for (const startDate of ['2026-11-10T15:45:00.000Z', '2026-11-10T17:30:00.000Z', '2026-11-14T08:45:00.000Z']) {
      await expect(priceBooking({ serviceId: ODYSSEY_90, startDate, contact: PILOT_CONTACT })).resolves.toEqual({ ok: true, calculatedPrice: 890, birthdayApplied: false });
    }
    vi.setSystemTime(new Date('2026-07-01T06:00:00Z'));
    for (const startDate of ['2026-07-14T07:45:00.000Z', '2026-07-14T10:45:00+03:00', '2026-07-14T16:30:00.000Z']) {
      await expect(priceBooking({ serviceId: ODYSSEY_90, startDate, contact: PILOT_CONTACT })).resolves.toEqual({ ok: true, calculatedPrice: 890, birthdayApplied: false });
    }
    const julyToken = await mintClaim('pkg-ultimate-90', '2026-07-14', 7, 25);
    await expect(priceBooking({ serviceId: ODYSSEY_90, startDate: '2026-07-14T07:45:00.000Z', token: julyToken, contact: PILOT_CONTACT })).resolves.toEqual({ ok: true, calculatedPrice: 756, birthdayApplied: true });

    for (const startDate of [undefined, '', 'not-a-date', '2026-13-45T10:00:00Z']) {
      await expect(priceBooking({ serviceId: ODYSSEY_90, startDate, contact: PILOT_CONTACT }, { full: true })).resolves.toEqual({ ok: false, code: 'invalid-flight-date' });
    }
  });

  it('verifies Wix RS256 envelopes (±30s iat skew), rejects forged/expired/HS256/none/oversized requests, caps 60m at 10%, and reports grid enforcement', async () => {
    const { privateKey, publicKey } = await generateKeyPair('RS256');
    const spki = await exportSPKI(publicKey);
    const config = { ...CONFIG, providerPublicKey: spki };
    const nowSec = Math.floor(NOW.getTime() / 1_000);
    const rawBooking = { bookedEntity: { slot: { serviceId: CAPTAIN_60, startDate: '2026-11-13T08:00:00.000Z' } } };

    for (const [opts, expected] of [
      [{ iat: nowSec - 10, exp: nowSec + 10 }, rawBooking],
      [{ aud: 'c4722fd-b7a0-4df0-b01d-b9b81f01bd11', iat: nowSec - 10, exp: nowSec + 10 }, null],
      [{ iat: nowSec + 15, exp: nowSec + 120 }, rawBooking],
      [{ iat: nowSec + 60, exp: nowSec + 120 }, null],
    ] as const) {
      await expect(verifiedWixBirthdayPricingBooking(await signEnvelope(privateKey, rawBooking, opts), config, NOW)).resolves.toEqual(expected);
    }

    const { POST } = await import('@/app/api/wix/birthday-pricing/v1/calculate-price/route');
    const providerAppId = LOYALTY_DEFAULT_APP_ID;
    stubEnv(makePricingProviderEnv({ providerPublicKey: spki }));
    const liveNowSec = Math.floor(Date.now() / 1_000);
    const booking = makeBooking({ serviceId: CAPTAIN_60, startDate: '2026-11-13T08:15:00.000Z', timezone: 'Asia/Jerusalem' });
    const b64url = (v: unknown) => Buffer.from(JSON.stringify(v), 'utf8').toString('base64url');
    const hs256Jwt = await new SignJWT({ data: { request: { booking } } }).setProtectedHeader({ alg: 'HS256' }).setIssuer('wix.com').setAudience(providerAppId).setIssuedAt(liveNowSec - 10).setExpirationTime(liveNowSec + 60).sign(new TextEncoder().encode(spki));
    const noneJwt = `${b64url({ alg: 'none', typ: 'JWT' })}.${b64url({ iss: 'wix.com', aud: providerAppId, iat: liveNowSec - 10, exp: liveNowSec + 60, data: { request: { booking } } })}.`;

    for (const [label, body, status] of [
      ['valid RS256', await signEnvelope(privateKey, booking, { aud: providerAppId, iat: liveNowSec - 10, exp: liveNowSec + 60 }), 200],
      ['expired exp', await signEnvelope(privateKey, booking, { aud: providerAppId, iat: liveNowSec - 120, exp: liveNowSec - 60 }), 401],
      ['future iat', await signEnvelope(privateKey, booking, { aud: providerAppId, iat: liveNowSec + 120, exp: liveNowSec + 300 }), 401],
      ['wrong iss', await signEnvelope(privateKey, booking, { iss: 'not-wix.example', aud: providerAppId, iat: liveNowSec - 10, exp: liveNowSec + 60 }), 401],
      ['HS256 confusion', hs256Jwt, 401], ['alg=none', noneJwt, 401], ['>64KiB body', 'a'.repeat(64 * 1024 + 1), 413],
    ] as const) {
      expect((await POST(new Request('https://simdream.co.il/api/wix/birthday-pricing/v1/calculate-price', { method: 'POST', headers: { 'content-type': 'text/plain' }, body }))).status, label).toBe(status);
    }

    // Package eligibility, 60m 10% cap, landline match & grid enforcement report
    policy.offeredWixDepartureFor.mockResolvedValue({ flightDate: '2027-01-18', startTime: '10:00', isPrimeTime: false });
    const idKeys = await birthdayClaimIdentityKeys({ email: 'pilot@example.com' }, SECRET);
    const baseClaim = { flightDate: '2027-01-18', month: 1, day: 5, identityKeys: idKeys, secret: SECRET, now: NOW };
    for (const [serviceId, token, expected] of [
      [CAPTAIN_60, await mkBirthdayClaim({ ...baseClaim, packageId: 'pkg-captain-60', serviceId: CAPTAIN_60, discountPercent: 10 }), { ok: true, calculatedPrice: 621, discountPercent: 10 }],
      [CAPTAIN_60, await mkBirthdayClaim({ ...baseClaim, packageId: 'pkg-captain-60', serviceId: CAPTAIN_60, discountPercent: 15 }), { ok: true, calculatedPrice: 621, discountPercent: 10 }],
      [svcId('pkg-discovery-30'), await mkBirthdayClaim({ ...baseClaim, packageId: 'pkg-discovery-30', serviceId: svcId('pkg-discovery-30'), discountPercent: 15 }), { ok: true, calculatedPrice: 450, birthdayApplied: false }],
    ] as const) {
      await expect(priceBooking({ serviceId, startDate: '2027-01-18T08:00:00Z', endDate: '2027-01-18T09:00:00Z', token, contact: { email: 'pilot@example.com' } }, { full: true, now: undefined })).resolves.toMatchObject(expected);
    }
    const landlineKeys = await birthdayClaimIdentityKeys({ email: 'different@example.com', phone: '+972-3-555-1234' }, SECRET);
    expect(await contactMatchesIdentityKeys({ phone: '03-555-1234' }, landlineKeys, SECRET)).toBe(true);

    expect(wixGridEnforcement()).toBe('provider');
    vi.stubEnv('WIX_BIRTHDAY_PRICING_PROVIDER_PUBLIC_KEY', '');
    expect(wixGridEnforcement()).toBe('none');
    vi.stubEnv('WIX_BIRTHDAY_PRICING_PROVIDER_PUBLIC_KEY', spki);
    vi.stubEnv('WIX_BIRTHDAY_PRICING_PROVIDER_ENABLED', 'false');
    expect(wixGridEnforcement()).toBe('none');
    for (const [enforcement, availabilityAdapterEnabled, line, warning] of [
      ['provider', true, 'Scheduling grid enforcement: provider', null],
      ['none', false, 'Scheduling grid enforcement: none', null],
      ['none', true, 'Scheduling grid enforcement: none', 'WARN: off-calendar Wix bookings are possible until the pricing provider is active.'],
    ] as const) expect(wixGridEnforcementReport({ enforcement, availabilityAdapterEnabled })).toEqual({ line, warning });
  });
});

describe('calculateWixBookingPrice integrated with unmocked offeredWixDepartureFor & replay/TTL guards', () => {
  it('rejects pkg-promo-45 outside Sun–Tue 10:00–18:00 and off-grid unconfirmed starts end-to-end', async () => {
    const actualPolicy = await vi.importActual<typeof import('@/lib/wix/booking-grid-policy')>('@/lib/wix/booking-grid-policy');
    policy.offeredWixDepartureFor.mockImplementation(actualPolicy.offeredWixDepartureFor);
    stubManagedWixEnv({ NEXT_PUBLIC_WIX_CLIENT_ID: 'visitor-client-id' });

    const promoServiceId = svcId('pkg-promo-45');
    const durationByService = new Map([[svcId('pkg-discovery-30'), 30], [promoServiceId, 45], [CAPTAIN_60, 60], [ODYSSEY_90, 90], [svcId('pkg-grand-120'), 120]]);
    const pad = (n: number) => String(n).padStart(2, '0');
    const makeRawDaySlots = (date: string, duration: number) =>
      Array.from({ length: Math.floor((13 * 60 - duration) / 15) + 1 }, (_, i) => {
        const s = 9 * 60 + i * 15; const e = s + duration;
        return { localStartDate: `${date}T${pad(Math.floor(s / 60))}:${pad(s % 60)}:00`, localEndDate: `${date}T${pad(Math.floor(e / 60))}:${pad(e % 60)}:00`, bookable: true };
      });

    createWixMockRouter({
      extendedBookings: [],
      routes: [{
        match: '/service-availability/v2/time-slots',
        handle: (c) => {
          const body = c.body as { serviceId?: string; fromLocalDate?: string };
          return { timeSlots: makeRawDaySlots((body.fromLocalDate ?? '').slice(0, 10), durationByService.get(body.serviceId ?? '') ?? 60), timeZone: 'Asia/Jerusalem' };
        },
      }],
    });

    for (const [label, serviceId, startDate, endDate, expected] of [
      ['promo-45 on Wed', promoServiceId, '2026-11-11T08:00:00.000Z', '2026-11-11T08:45:00.000Z', { ok: false, code: 'off-grid-departure' }],
      ['promo-45 Tue <10:00', promoServiceId, '2026-11-10T07:00:00.000Z', '2026-11-10T07:45:00.000Z', { ok: false, code: 'off-grid-departure' }],
      ['promo-45 Tue >18:00', promoServiceId, '2026-11-10T16:15:00.000Z', '2026-11-10T17:00:00.000Z', { ok: false, code: 'off-grid-departure' }],
      ['promo-45 Tue 10:00', promoServiceId, '2026-11-10T08:00:00.000Z', '2026-11-10T08:45:00.000Z', { ok: true, calculatedPrice: 490, birthdayApplied: false }],
      ['captain-60 Tue <10:00', CAPTAIN_60, '2026-11-10T07:00:00.000Z', '2026-11-10T08:00:00.000Z', { ok: false, code: 'off-grid-departure' }],
      ['captain-60 off-grid', CAPTAIN_60, '2026-11-10T08:15:00.000Z', '2026-11-10T09:15:00.000Z', { ok: false, code: 'off-grid-departure' }],
      ['captain-60 on-grid', CAPTAIN_60, '2026-11-10T08:00:00.000Z', '2026-11-10T09:00:00.000Z', { ok: true, calculatedPrice: 690, birthdayApplied: false }],
    ] as const) {
      await expect(priceBooking({ serviceId, startDate, endDate }, { full: true }), label).resolves.toMatchObject(expected);
    }
  });

  it('guards loyalty holdId replays, fails closed on truncation/missing creds, and honors expired claims only for CONFIRMED/PENDING bookings', async () => {
    stubManagedWixEnv();
    const token = await issuePromotionClaim({ promoKind: 'loyalty', packageId: 'pkg-captain-60', serviceId: CAPTAIN_60, flightDate: '2026-11-15', discountIls: 200, holdId: 'hold-replay-guard-1', identityKeys: await pilotIdentityKeys(), secret: SECRET, now: NOW });

    let existingStatus = 'CONFIRMED';
    const wix = createWixMockRouter({
      extendedBookings: () => ({ extendedBookings: [{ booking: { id: 'bk-first-1', status: existingStatus, startDate: '2026-11-15T09:00:00.000Z', additionalFields: [{ id: CONFIG.claimFieldId, value: token }] } }] }),
    });
    const base: BookingOpts = { serviceId: CAPTAIN_60, startDate: '2026-11-15T09:00:00.000Z', token, contact: PILOT_CONTACT };
    for (const [status, id, expected] of [
      ['CONFIRMED', 'bk-second-2', { ok: true, calculatedPrice: 690, birthdayApplied: false, discountApplied: false, discountPercent: 0, promoKind: 'loyalty' }],
      ['PENDING', 'bk-second-2', { ok: true, calculatedPrice: 690, discountApplied: false }],
      ['CREATED', 'bk-second-2', { ok: true, calculatedPrice: 490, discountApplied: true, discountIls: 200 }],
      ['CONFIRMED', 'bk-first-1', { ok: true, calculatedPrice: 490, discountApplied: true, discountIls: 200 }],
      ['CANCELED', 'bk-second-2', { ok: true, calculatedPrice: 490, discountApplied: true, discountIls: 200 }],
    ] as const) {
      existingStatus = status;
      await expect(priceBooking({ ...base, id }, { full: true }), `${status}/${id}`).resolves.toMatchObject(expected);
    }
    expect(JSON.stringify(wix.bodiesFor<{ query?: { filter?: unknown } }>('/extended-bookings/query')[0]?.query?.filter)).toContain('"CONFIRMED","PENDING"');

    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    createWixMockRouter({ extendedBookings: { extendedBookings: [], pagingMetadata: { hasNext: true, cursors: { next: 'cur-next' } } } });
    await expect(priceBooking({ ...base, id: 'bk-trunc' }, { full: true })).resolves.toMatchObject({ ok: true, calculatedPrice: 690, discountApplied: false, promoKind: 'loyalty' });
    expect(warnSpy).toHaveBeenCalled();

    warnSpy.mockClear();
    clearEnv(['WIX_BOOKINGS_READ_API_KEY', 'WIX_CLIENT_ID', 'WIX_CLIENT_SECRET', 'WIX_CLIENT_INSTANCE_ID']);
    await expect(priceBooking({ ...base, id: 'bk-nocreds' }, { full: true })).resolves.toMatchObject({ ok: true, calculatedPrice: 690, discountApplied: false, promoKind: 'loyalty' });
    expect(warnSpy).toHaveBeenCalled();

    // Expired claims allowed for CONFIRMED/PENDING, rejected for CREATED/omitted
    const expiredAt = new Date('2026-11-01T12:20:00.000Z');
    const bdayToken = await mintClaim('pkg-captain-60', '2026-11-13');
    const loyaltyToken = await issuePromotionClaim({ promoKind: 'loyalty', packageId: 'pkg-captain-60', serviceId: CAPTAIN_60, flightDate: '2026-11-15', discountIls: 200, identityKeys: await pilotIdentityKeys(), secret: SECRET, now: NOW });
    for (const [startDate, tok, status, expected] of [
      ['2026-11-13T08:15:00.000Z', bdayToken, 'CONFIRMED', { ok: true, calculatedPrice: 621, birthdayApplied: true, discountPercent: 10 }],
      ['2026-11-13T08:15:00.000Z', bdayToken, 'PENDING', { ok: true, calculatedPrice: 621, birthdayApplied: true, discountPercent: 10 }],
      ['2026-11-13T08:15:00.000Z', bdayToken, 'confirmed', { ok: true, calculatedPrice: 621, birthdayApplied: true, discountPercent: 10 }],
      ['2026-11-13T08:15:00.000Z', bdayToken, 'CREATED', { ok: false, code: 'invalid-birthday-claim' }],
      ['2026-11-13T08:15:00.000Z', bdayToken, undefined, { ok: false, code: 'invalid-birthday-claim' }],
      ['2026-11-15T09:00:00.000Z', loyaltyToken, 'CONFIRMED', { ok: true, calculatedPrice: 490, discountApplied: true, discountIls: 200, promoKind: 'loyalty' }],
      ['2026-11-15T09:00:00.000Z', loyaltyToken, 'PENDING', { ok: true, calculatedPrice: 490, discountApplied: true, discountIls: 200, promoKind: 'loyalty' }],
      ['2026-11-15T09:00:00.000Z', loyaltyToken, 'CREATED', { ok: false, code: 'invalid-birthday-claim' }],
    ] as const) {
      await expect(priceBooking({ serviceId: CAPTAIN_60, startDate, token: tok, contact: PILOT_CONTACT, status }, { full: true, now: expiredAt })).resolves.toMatchObject(expected);
    }

    // Loyalty claim startTime binding: 10:00 claim succeeds for 10:00 and falls back to full price for 12:00 on the same flightDate/packageId
    const timedLoyaltyToken = await issuePromotionClaim({
      promoKind: 'loyalty',
      packageId: 'pkg-captain-60',
      serviceId: CAPTAIN_60,
      flightDate: '2026-11-15',
      startTime: '10:00',
      discountIls: 200,
      identityKeys: await pilotIdentityKeys(),
      secret: SECRET,
      now: NOW,
    });
    await expect(
      priceBooking({ serviceId: CAPTAIN_60, startDate: '2026-11-15T08:00:00.000Z', token: timedLoyaltyToken, contact: PILOT_CONTACT }, { full: true })
    ).resolves.toMatchObject({ ok: true, calculatedPrice: 490, discountApplied: true, discountIls: 200, promoKind: 'loyalty' });
    await expect(
      priceBooking({ serviceId: CAPTAIN_60, startDate: '2026-11-15T10:00:00.000Z', token: timedLoyaltyToken, contact: PILOT_CONTACT }, { full: true })
    ).resolves.toMatchObject({ ok: true, calculatedPrice: 690, discountApplied: false, promoKind: 'loyalty' });
  });
});
