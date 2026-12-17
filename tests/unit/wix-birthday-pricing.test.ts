import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { SignJWT, exportSPKI, generateKeyPair } from 'jose';
import {
  createWixBirthdayPricingClaim,
  issuePromotionClaim,
  verifyPromotionClaim,
  verifyWixBirthdayPricingClaim,
  type CreateWixBirthdayPricingClaimInput,
  type IssuePromotionClaimInput,
} from '@/lib/wix/birthday-pricing-claim';
import { birthdayClaimIdentityKeys, contactMatchesIdentityKeys } from '@/lib/wix/birthday-claim-identity';
import { verifiedWixBirthdayPricingBooking } from '@/lib/wix/birthday-pricing-provider-auth';
import {
  calculateWixBirthdayBookingPrice,
  calculateWixBookingPrice,
  issueWixBirthdayPricingClaim,
  type WixBirthdayPricingProviderConfig,
  type WixPricingContactDetails,
} from '@/lib/wix/birthday-pricing-server';
import { wixBirthdayClaimRequestBody } from '@/lib/booking/client/wix-birthday-claim';
import { normalizeWixBookingPhone } from '@/lib/wix/booking-checkout-client';
import { wixServiceIdFor } from '@/lib/wix/catalog';
import { wixDepartureFromStartDate } from '@/lib/wix/booking-grid-policy';
import { wixGridEnforcement, wixGridEnforcementReport } from '@/lib/wix/readiness';
import { resetWixAvailabilityCacheForTests } from '@/lib/wix/availability-adapter';
import { resetWixClientForTests } from '@/lib/wix/client';
import { resetManagedWixAppAuthForTests } from '@/lib/wix/managed-app-auth';
import { signRawClaimPayload } from './_support/wix-mock-harness';
import {
  BIRTHDAY_TEST_CONFIG,
  BIRTHDAY_TEST_SECRET as SECRET,
  LOYALTY_DEFAULT_APP_ID,
  makePricingProviderEnv,
} from './_support/loyalty-fixtures';

const policy = vi.hoisted(() => ({ offeredWixDepartureFor: vi.fn() }));
vi.mock('@/lib/wix/config', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/wix/config')>()),
  isWixConfigured: () => true,
}));
vi.mock('@/lib/wix/booking-grid-policy', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/wix/booking-grid-policy')>()),
  offeredWixDepartureFor: policy.offeredWixDepartureFor,
}));

const CONFIG: WixBirthdayPricingProviderConfig = {
  ...BIRTHDAY_TEST_CONFIG,
  claimFieldId: 'a4722fd-b7a0-4df0-b01d-b9b81f01bd11',
  providerAppId: 'b4722fd-b7a0-4df0-b01d-b9b81f01bd11',
};
const NOW = new Date('2026-11-01T12:00:00.000Z');
const PILOT = { email: '  Captain@Example.com ', phone: '050-123 4567' };
const PILOT_CONTACT: WixPricingContactDetails = {
  firstName: 'Dana',
  lastName: 'Levi',
  email: PILOT.email.trim(),
  phone: normalizeWixBookingPhone(PILOT.phone),
};
const svcId = (pkgId: string) => wixServiceIdFor(pkgId)!;
const CAPTAIN_60 = svcId('pkg-captain-60');
const ODYSSEY_90 = svcId('pkg-ultimate-90');
const pilotIdentityKeys = () => birthdayClaimIdentityKeys({ email: PILOT.email, phone: PILOT.phone }, SECRET);

type BookingOpts = {
  packageId?: string;
  serviceId?: string;
  startDate?: string | undefined;
  endDate?: string;
  timezone?: string;
  fields?: Array<{ id: string; value: string }>;
  token?: string;
  contact?: WixPricingContactDetails | null | undefined;
  id?: string;
  status?: string;
};

function makeBooking(opts: BookingOpts) {
  const slot: Record<string, unknown> = {
    serviceId: opts.serviceId ?? svcId(opts.packageId ?? 'pkg-captain-60'),
    ...(opts.startDate !== undefined ? { startDate: opts.startDate } : {}),
    ...(opts.endDate ? { endDate: opts.endDate } : {}),
    ...(opts.timezone ? { timezone: opts.timezone } : {}),
  };
  const additionalFields = opts.fields ?? (opts.token ? [{ id: CONFIG.claimFieldId, value: opts.token }] : undefined);
  return {
    ...(opts.id ? { id: opts.id } : {}),
    ...(opts.status ? { status: opts.status } : {}),
    bookedEntity: { slot },
    ...(additionalFields ? { additionalFields } : {}),
    ...('contact' in opts && opts.contact !== undefined
      ? { contactDetails: opts.contact as WixPricingContactDetails }
      : {}),
  };
}

const priceBooking = (
  opts: BookingOpts,
  cfg: { config?: WixBirthdayPricingProviderConfig; now?: Date; full?: boolean } = {}
) => {
  const booking = makeBooking(opts);
  const ctx = { config: cfg.config ?? CONFIG, now: cfg.now ?? NOW };
  return cfg.full ? calculateWixBookingPrice(booking, ctx) : calculateWixBirthdayBookingPrice(booking, ctx);
};

async function mintClaim(
  packageId: string,
  flightDate: string,
  birthdayMonth = 11,
  birthdayDay = 25
): Promise<string> {
  return createWixBirthdayPricingClaim({
    packageId,
    serviceId: svcId(packageId),
    flightDate,
    birthdayMonth,
    birthdayDay,
    identityKeys: await pilotIdentityKeys(),
    secret: SECRET,
    now: NOW,
  });
}

async function issueClaim(
  packageId: string,
  flightDate: string,
  contact: { email?: string; phone?: string } = PILOT,
  birthDate = '1990-11-25'
) {
  return issueWixBirthdayPricingClaim(
    { packageId, birthDate, flightDate, ...contact },
    { config: CONFIG, now: NOW, today: '2026-11-01' }
  );
}

function decodedPayload(token: string): Record<string, unknown> {
  const encoded = token.split('.')[0]!.replaceAll('-', '+').replaceAll('_', '/');
  return JSON.parse(atob(encoded + '='.repeat((4 - (encoded.length % 4)) % 4))) as Record<string, unknown>;
}

async function signEnvelope(
  key: Parameters<SignJWT['sign']>[0],
  booking: unknown,
  opts: { alg?: string; iss?: string; aud?: string; iat: number; exp: number }
) {
  return new SignJWT({ data: { request: { booking } } })
    .setProtectedHeader({ alg: opts.alg ?? 'RS256' })
    .setIssuer(opts.iss ?? 'wix.com')
    .setAudience(opts.aud ?? CONFIG.providerAppId)
    .setIssuedAt(opts.iat)
    .setExpirationTime(opts.exp)
    .sign(key);
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date('2026-11-01T06:00:00Z'));
  policy.offeredWixDepartureFor.mockReset();
  policy.offeredWixDepartureFor.mockImplementation(async (_packageId: string, startDate: string | undefined) =>
    wixDepartureFromStartDate(startDate)
  );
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
  it('is short lived, tamper evident, and contains no birth year', async () => {
    const token = await mintClaim('pkg-captain-60', '2026-11-13', 11, 25);
    expect(token).not.toContain('1990');
    await expect(verifyWixBirthdayPricingClaim(token, SECRET, NOW)).resolves.toMatchObject({
      p: 'pkg-captain-60',
      b: '11-25',
      f: '2026-11-13',
    });
    await expect(verifyWixBirthdayPricingClaim(`${token}x`, SECRET, NOW)).resolves.toBeNull();
    await expect(verifyWixBirthdayPricingClaim(token, SECRET, new Date('2026-11-01T12:11:00.000Z'))).resolves.toBeNull();
  });

  it.each([
    { packageId: 'pkg-captain-60', flightDate: '2026-11-13', startDate: '2026-11-13T08:15:00.000Z', basePrice: 690, discounted: 621 },
    { packageId: 'pkg-ultimate-90', flightDate: '2026-11-14', startDate: '2026-11-14T17:30:00.000Z', basePrice: 850, discounted: 722 },
    { packageId: 'pkg-grand-120', flightDate: '2026-11-14', startDate: '2026-11-14T09:30:00.000Z', basePrice: 1200, discounted: 1020 },
  ])('prices $packageId at standard ₪$basePrice without a claim and ₪$discounted with a qualifying birthday claim', async ({ packageId, flightDate, startDate, basePrice, discounted }) => {
    await expect(priceBooking({ packageId, startDate, timezone: 'Asia/Jerusalem' })).resolves.toEqual({
      ok: true,
      calculatedPrice: basePrice,
      birthdayApplied: false,
    });
    const claim = await issueClaim(packageId, flightDate);
    expect(claim).toMatchObject({ ok: true, applied: true });
    if (!claim.ok || !claim.applied) throw new Error('expected eligible claim');
    await expect(
      priceBooking({
        packageId,
        startDate,
        timezone: 'Asia/Jerusalem',
        fields: [{ id: claim.fieldId, value: claim.token }],
        contact: PILOT_CONTACT,
      })
    ).resolves.toEqual({ ok: true, calculatedPrice: discounted, birthdayApplied: true });
  });

  it('does not issue an eligible claim for a 30-minute discovery flight', async () => {
    await expect(issueClaim('pkg-discovery-30', '2026-11-13')).resolves.toEqual({ ok: true, applied: false });
  });

  it('fails closed when a claim is bound to a different flight date', async () => {
    const token = await mintClaim('pkg-captain-60', '2026-11-13', 11, 25);
    await expect(
      priceBooking({
        packageId: 'pkg-captain-60',
        startDate: '2026-11-14T08:15:00.000Z',
        timezone: 'Asia/Jerusalem',
        token,
        contact: PILOT_CONTACT,
      })
    ).resolves.toEqual({ ok: false, code: 'invalid-birthday-claim' });
  });

  it('refuses to mint a birthday claim that is not bound to a contact', async () => {
    const selection = {
      packageId: 'pkg-captain-60',
      serviceId: CAPTAIN_60,
      flightDate: '2026-11-13',
      birthdayMonth: 11,
      birthdayDay: 25,
      secret: SECRET,
      now: NOW,
    };
    for (const identityKeys of [[], ['']]) {
      await expect(createWixBirthdayPricingClaim({ ...selection, identityKeys })).rejects.toThrow(RangeError);
      await expect(issuePromotionClaim({ ...selection, promoKind: 'birthday', identityKeys })).rejects.toThrow(RangeError);
    }
    await expect(createWixBirthdayPricingClaim(selection as unknown as CreateWixBirthdayPricingClaimInput)).rejects.toThrow(RangeError);
    await expect(issuePromotionClaim(selection as unknown as IssuePromotionClaimInput)).rejects.toThrow(RangeError);
  });
});

describe('Wix birthday claim is bound to the pilot contact it was issued for', () => {
  const STANDARD = { ok: true, calculatedPrice: 690, birthdayApplied: false };
  const DISCOUNTED = { ok: true, calculatedPrice: 621, birthdayApplied: true };
  const START = '2026-11-13T08:15:00.000Z';

  async function issuedFields(contact: { email?: string; phone?: string } = PILOT) {
    const claim = await issueClaim('pkg-captain-60', '2026-11-13', contact);
    if (!claim.ok || !claim.applied) throw new Error('expected an eligible birthday claim');
    return [{ id: claim.fieldId, value: claim.token }];
  }

  it.each([
    ['missing', {}],
    ['empty email', { email: '' }],
    ['malformed email', { email: 'not-an-email' }],
    ['oversized email', { email: `${'a'.repeat(250)}@example.com` }],
    ['phone only', { phone: PILOT.phone }],
  ])('refuses to issue a claim without a valid email (%s)', async (_label, contact) => {
    await expect(issueClaim('pkg-captain-60', '2026-11-13', contact)).resolves.toEqual({
      ok: false,
      reason: 'invalid-request',
    });
  });

  it('embeds keyed digests of the email and phone, never the contact itself', async () => {
    const [field] = await issuedFields();
    const payload = decodedPayload(field!.value);
    expect(payload.i).toHaveLength(2);
    for (const part of ['@', 'example.com', '050-123', '0501234567', '972501234567']) {
      expect(JSON.stringify(payload)).not.toContain(part);
    }
    expect(decodedPayload((await issuedFields({ email: PILOT.email }))[0]!.value).i).toHaveLength(1);
  });

  it.each<[string, WixPricingContactDetails | null | undefined, typeof STANDARD]>([
    ['exact contact', PILOT_CONTACT, DISCOUNTED],
    ['case-insensitive email', { email: 'CAPTAIN@example.com' }, DISCOUNTED],
    ['normalized phone match', { email: 'someone@example.com', phone: '+972501234567' }, DISCOUNTED],
    ['different email', { email: 'other@example.com' }, STANDARD],
    ['different email & phone', { ...PILOT_CONTACT, email: 'other@example.com', phone: '+972509999999' }, STANDARD],
    ['omitted contact', undefined, STANDARD],
    ['empty contact', {}, STANDARD],
    ['null contact JSON', null, STANDARD],
  ])('contact binding: %s', async (_label, contact, expected) => {
    const fields = await issuedFields();
    await expect(
      priceBooking({ serviceId: CAPTAIN_60, startDate: START, timezone: 'Asia/Jerusalem', fields, contact })
    ).resolves.toEqual(expected);
  });

  it('refuses to discount a legacy claim without identity keys', async () => {
    const legacy = await signRawClaimPayload(
      {
        v: 1,
        p: 'pkg-captain-60',
        s: CAPTAIN_60,
        f: '2026-11-13',
        b: '11-25',
        e: Math.floor(NOW.getTime() / 1_000) + 600,
      },
      SECRET
    );
    await expect(priceBooking({ serviceId: CAPTAIN_60, startDate: START, token: legacy })).resolves.toEqual(STANDARD);
    await expect(
      priceBooking({ serviceId: CAPTAIN_60, startDate: START, token: legacy, contact: { email: 'other@example.com' } })
    ).resolves.toEqual(STANDARD);
    await expect(
      priceBooking({ serviceId: CAPTAIN_60, startDate: START, token: legacy }, { now: new Date('2026-11-01T12:10:00.000Z') })
    ).resolves.toEqual({ ok: false, code: 'invalid-birthday-claim' });
  });

  it('carries an expiry and purpose, and is refused for another purpose, service, or flight date', async () => {
    const [field] = await issuedFields();
    const token = field!.value;
    await expect(verifyPromotionClaim(token, SECRET, NOW)).resolves.toMatchObject({
      promoKind: 'birthday',
      discountPercent: 10,
      expiresAt: NOW.getTime() / 1_000 + 600,
    });
    expect(decodedPayload(token).e).toBe(NOW.getTime() / 1_000 + 600);

    const relabelled = { ...decodedPayload(token), k: 'loyalty', d: 10 };
    const relabelledToken = `${btoa(JSON.stringify(relabelled)).replaceAll('+', '-').replaceAll('/', '_').replaceAll('=', '')}.${token.split('.')[1]}`;
    const cases: BookingOpts[] = [
      { serviceId: CAPTAIN_60, startDate: START, token: relabelledToken, contact: PILOT_CONTACT },
      { serviceId: ODYSSEY_90, startDate: '2026-11-13T08:45:00.000Z', fields: [field!], contact: PILOT_CONTACT },
      { serviceId: CAPTAIN_60, startDate: '2026-11-14T08:15:00.000Z', fields: [field!], contact: PILOT_CONTACT },
    ];
    for (const booking of cases) {
      await expect(priceBooking(booking, { full: true })).resolves.toEqual({ ok: false, code: 'invalid-birthday-claim' });
    }
  });

  it('accepts the claim request body the browser sends for the contact the booking carries', async () => {
    const body = wixBirthdayClaimRequestBody({
      packageId: 'pkg-captain-60',
      birthDate: '1990-11-25',
      flightDate: '2026-11-13',
      pilotEmail: PILOT.email,
      pilotPhone: ` ${PILOT.phone} `,
    });
    expect(body).toEqual({
      packageId: 'pkg-captain-60',
      birthDate: '1990-11-25',
      flightDate: '2026-11-13',
      email: 'captain@example.com',
      phone: PILOT.phone,
    });
    expect(
      wixBirthdayClaimRequestBody({ packageId: 'p', birthDate: 'b', flightDate: 'f', pilotEmail: 'a@b.co', pilotPhone: ' ' })
    ).not.toHaveProperty('phone');

    const claim = await issueWixBirthdayPricingClaim(body, { config: CONFIG, now: NOW, today: '2026-11-01' });
    if (!claim.ok || !claim.applied) throw new Error('expected an eligible birthday claim');
    await expect(
      priceBooking({ serviceId: CAPTAIN_60, startDate: START, fields: [{ id: claim.fieldId, value: claim.token }], contact: PILOT_CONTACT })
    ).resolves.toEqual(DISCOUNTED);
  });
});

describe('Wix pricing provider reads the flight date and tariff on the Israel clock', () => {
  const INSTANT = '2026-11-10T08:45:00.000Z';

  it.each(['Asia/Jerusalem', 'UTC', 'Pacific/Honolulu', 'Pacific/Kiritimati'])(
    'gives the same instant the same flight date and price under timezone %s',
    async (timezone) => {
      const sameDayToken = await mintClaim('pkg-ultimate-90', '2026-11-10');
      const dayBeforeToken = await mintClaim('pkg-ultimate-90', '2026-11-09');
      const base = { serviceId: ODYSSEY_90, startDate: INSTANT, timezone, contact: PILOT_CONTACT };
      await expect(priceBooking(base)).resolves.toEqual({ ok: true, calculatedPrice: 850, birthdayApplied: false });
      await expect(priceBooking({ ...base, token: sameDayToken })).resolves.toEqual({
        ok: true,
        calculatedPrice: 722,
        birthdayApplied: true,
      });
      await expect(priceBooking({ ...base, token: dayBeforeToken })).resolves.toEqual({
        ok: false,
        code: 'invalid-birthday-claim',
      });
    }
  );

  it.each([
    ['weekday daytime 17:45 IST', '2026-11-10T15:45:00.000Z'],
    ['weekday prime 19:30 IST', '2026-11-10T17:30:00.000Z'],
    ['Saturday daytime 10:45 IST', '2026-11-14T08:45:00.000Z'],
  ])('prices %s at the flat ₪850 90-minute tariff', async (_label, startDate) => {
    await expect(priceBooking({ serviceId: ODYSSEY_90, startDate, contact: PILOT_CONTACT })).resolves.toEqual({
      ok: true,
      calculatedPrice: 850,
      birthdayApplied: false,
    });
  });

  it('reads a summer-time (UTC+3) instant on the Israel clock', async () => {
    vi.setSystemTime(new Date('2026-07-01T06:00:00Z'));
    for (const startDate of ['2026-07-14T07:45:00.000Z', '2026-07-14T10:45:00+03:00', '2026-07-14T16:30:00.000Z']) {
      await expect(priceBooking({ serviceId: ODYSSEY_90, startDate, contact: PILOT_CONTACT }), startDate).resolves.toEqual({
        ok: true,
        calculatedPrice: 850,
        birthdayApplied: false,
      });
    }
    const julyToken = await mintClaim('pkg-ultimate-90', '2026-07-14', 7, 25);
    await expect(
      priceBooking({ serviceId: ODYSSEY_90, startDate: '2026-07-14T07:45:00.000Z', token: julyToken, contact: PILOT_CONTACT })
    ).resolves.toEqual({ ok: true, calculatedPrice: 722, birthdayApplied: true });
  });

  it.each([undefined, '', 'not-a-date', '2026-13-45T10:00:00Z'])(
    'refuses missing or unparseable startDate (%s) with invalid-flight-date',
    async (startDate) => {
      await expect(priceBooking({ serviceId: ODYSSEY_90, startDate, contact: PILOT_CONTACT }, { full: true })).resolves.toEqual({
        ok: false,
        code: 'invalid-flight-date',
      });
    }
  );
});

describe('Wix pricing-provider request authentication', () => {
  it('accepts only a current Wix RS256 envelope for the configured Custom App and enforces ±30s iat skew', async () => {
    const { privateKey, publicKey } = await generateKeyPair('RS256');
    const config = { ...CONFIG, providerPublicKey: await exportSPKI(publicKey) };
    const nowSec = Math.floor(NOW.getTime() / 1_000);
    const booking = { bookedEntity: { slot: { serviceId: CAPTAIN_60, startDate: '2026-11-13T08:00:00.000Z' } } };

    const valid = await signEnvelope(privateKey, booking, { iat: nowSec - 10, exp: nowSec + 10 });
    const wrongAud = await signEnvelope(privateKey, booking, { aud: 'c4722fd-b7a0-4df0-b01d-b9b81f01bd11', iat: nowSec - 10, exp: nowSec + 10 });
    const skewedOk = await signEnvelope(privateKey, booking, { iat: nowSec + 15, exp: nowSec + 120 });
    const skewedFar = await signEnvelope(privateKey, booking, { iat: nowSec + 60, exp: nowSec + 120 });

    await expect(verifiedWixBirthdayPricingBooking(valid, config, NOW)).resolves.toEqual(booking);
    await expect(verifiedWixBirthdayPricingBooking(wrongAud, config, NOW)).resolves.toBeNull();
    await expect(verifiedWixBirthdayPricingBooking(skewedOk, config, NOW)).resolves.toEqual(booking);
    await expect(verifiedWixBirthdayPricingBooking(skewedFar, config, NOW)).resolves.toBeNull();
  });

  it('POST /api/wix/birthday-pricing/v1/calculate-price rejects expired, future iat, wrong iss, HS256/none with 401 and >64KiB with 413', async () => {
    const { POST } = await import('@/app/api/wix/birthday-pricing/v1/calculate-price/route');
    const { privateKey, publicKey } = await generateKeyPair('RS256');
    const spki = await exportSPKI(publicKey);
    const providerAppId = LOYALTY_DEFAULT_APP_ID;
    for (const [k, v] of Object.entries(makePricingProviderEnv({ providerPublicKey: spki }))) vi.stubEnv(k, v);

    const nowSec = Math.floor(Date.now() / 1_000);
    const booking = makeBooking({ serviceId: CAPTAIN_60, startDate: '2026-11-13T08:15:00.000Z', timezone: 'Asia/Jerusalem' });
    const postJwt = (body: string) =>
      POST(
        new Request('https://simdream.co.il/api/wix/birthday-pricing/v1/calculate-price', {
          method: 'POST',
          headers: { 'content-type': 'text/plain' },
          body,
        })
      );
    const b64url = (v: unknown) => Buffer.from(JSON.stringify(v), 'utf8').toString('base64url');
    const noneJwt = `${b64url({ alg: 'none', typ: 'JWT' })}.${b64url({
      iss: 'wix.com',
      aud: providerAppId,
      iat: nowSec - 10,
      exp: nowSec + 60,
      data: { request: { booking } },
    })}.`;

    const cases: Array<[string, string, number]> = [
      ['valid RS256', await signEnvelope(privateKey, booking, { aud: providerAppId, iat: nowSec - 10, exp: nowSec + 60 }), 200],
      ['expired exp', await signEnvelope(privateKey, booking, { aud: providerAppId, iat: nowSec - 120, exp: nowSec - 60 }), 401],
      ['future iat', await signEnvelope(privateKey, booking, { aud: providerAppId, iat: nowSec + 120, exp: nowSec + 300 }), 401],
      ['wrong iss', await signEnvelope(privateKey, booking, { iss: 'not-wix.example', aud: providerAppId, iat: nowSec - 10, exp: nowSec + 60 }), 401],
      ['HS256 confusion', await signEnvelope(new TextEncoder().encode(spki), booking, { alg: 'HS256', aud: providerAppId, iat: nowSec - 10, exp: nowSec + 60 }), 401],
      ['alg=none', noneJwt, 401],
      ['>64KiB body', 'a'.repeat(64 * 1024 + 1), 413],
    ];
    for (const [label, payload, expectedStatus] of cases) {
      expect((await postJwt(payload)).status, label).toBe(expectedStatus);
    }
  });

  it('enforces package eligibility, caps 60m flights at 10% (₪621), and matches 9-digit Israeli landlines to +972', async () => {
    policy.offeredWixDepartureFor.mockResolvedValue({ flightDate: '2027-01-18', startTime: '10:00', isPrimeTime: false });
    const identityKeys = await birthdayClaimIdentityKeys({ email: 'pilot@example.com' }, SECRET);
    const baseClaim = { flightDate: '2027-01-18', birthdayMonth: 1, birthdayDay: 5, identityKeys, secret: SECRET, now: NOW };

    const default60 = await createWixBirthdayPricingClaim({ ...baseClaim, packageId: 'pkg-captain-60', serviceId: CAPTAIN_60 });
    const over60 = await issuePromotionClaim({ ...baseClaim, packageId: 'pkg-captain-60', serviceId: CAPTAIN_60, promoKind: 'birthday', discountPercent: 15 });
    const ineligible30 = await issuePromotionClaim({ ...baseClaim, packageId: 'pkg-discovery-30', serviceId: svcId('pkg-discovery-30'), promoKind: 'birthday', discountPercent: 15 });

    const cases: Array<[string, string, Record<string, unknown>]> = [
      [CAPTAIN_60, default60, { ok: true, calculatedPrice: 621, discountPercent: 10 }],
      [CAPTAIN_60, over60, { ok: true, calculatedPrice: 621, discountPercent: 10 }],
      [svcId('pkg-discovery-30'), ineligible30, { ok: true, calculatedPrice: 450, birthdayApplied: false }],
    ];
    for (const [serviceId, token, expected] of cases) {
      await expect(
        priceBooking(
          { serviceId, startDate: '2027-01-18T08:00:00Z', endDate: '2027-01-18T09:00:00Z', token, contact: { email: 'pilot@example.com' } },
          { full: true, now: undefined }
        )
      ).resolves.toMatchObject(expected);
    }

    const landlineKeys = await birthdayClaimIdentityKeys({ email: 'different@example.com', phone: '+972-3-555-1234' }, SECRET);
    expect(await contactMatchesIdentityKeys({ phone: '03-555-1234' }, landlineKeys, SECRET)).toBe(true);
  });
});

describe('Scheduling grid enforcement state', () => {
  const PROVIDER_ENV = makePricingProviderEnv();

  it("is 'provider' only while the pricing provider is fully configured", () => {
    for (const [name, value] of Object.entries(PROVIDER_ENV)) vi.stubEnv(name, value);
    expect(wixGridEnforcement()).toBe('provider');
    vi.stubEnv('WIX_BIRTHDAY_PRICING_PROVIDER_PUBLIC_KEY', '');
    expect(wixGridEnforcement()).toBe('none');
    vi.stubEnv('WIX_BIRTHDAY_PRICING_PROVIDER_PUBLIC_KEY', PROVIDER_ENV.WIX_BIRTHDAY_PRICING_PROVIDER_PUBLIC_KEY);
    vi.stubEnv('WIX_BIRTHDAY_PRICING_PROVIDER_ENABLED', 'false');
    expect(wixGridEnforcement()).toBe('none');
  });

  it.each([
    ['provider', true, 'Scheduling grid enforcement: provider', null],
    ['none', false, 'Scheduling grid enforcement: none', null],
    ['none', true, 'Scheduling grid enforcement: none', 'WARN: off-calendar Wix bookings are possible until the pricing provider is active.'],
  ] as const)('reports enforcement=%s adapter=%s', (enforcement, availabilityAdapterEnabled, line, warning) => {
    expect(wixGridEnforcementReport({ enforcement, availabilityAdapterEnabled })).toEqual({ line, warning });
  });
});

describe('calculateWixBookingPrice integrated with unmocked offeredWixDepartureFor', () => {
  it('rejects pkg-promo-45 outside Sun–Tue 10:00–18:00 and off-grid unconfirmed starts end-to-end', async () => {
    const actualPolicy = await vi.importActual<typeof import('@/lib/wix/booking-grid-policy')>('@/lib/wix/booking-grid-policy');
    policy.offeredWixDepartureFor.mockImplementation(actualPolicy.offeredWixDepartureFor);

    vi.stubEnv('NEXT_PUBLIC_WIX_CLIENT_ID', 'visitor-client-id');
    vi.stubEnv('WIX_CLIENT_ID', 'managed-client-id');
    vi.stubEnv('WIX_CLIENT_SECRET', 'managed-client-secret');
    vi.stubEnv('WIX_CLIENT_INSTANCE_ID', 'managed-instance-id');

    const promoServiceId = svcId('pkg-promo-45');
    const durationByService = new Map<string, number>([
      [svcId('pkg-discovery-30'), 30],
      [promoServiceId, 45],
      [CAPTAIN_60, 60],
      [ODYSSEY_90, 90],
      [svcId('pkg-grand-120'), 120],
    ]);
    const pad = (n: number) => String(n).padStart(2, '0');
    const makeRawDaySlots = (date: string, duration: number) => {
      const slots = [];
      for (let s = 9 * 60; s + duration <= 22 * 60; s += 15) {
        const e = s + duration;
        slots.push({
          localStartDate: `${date}T${pad(Math.floor(s / 60))}:${pad(s % 60)}:00`,
          localEndDate: `${date}T${pad(Math.floor(e / 60))}:${pad(e % 60)}:00`,
          bookable: true,
        });
      }
      return slots;
    };

    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
        const url = String(input);
        if (url.includes('/oauth2/token')) return Response.json({ access_token: 'wix-tok', refresh_token: 'wix-ref', expires_in: 14400 });
        if (url.includes('/bookings-reader/v2/extended-bookings/query')) return Response.json({ extendedBookings: [], pagingMetadata: { hasNext: false } });
        if (url.includes('/service-availability/v2/time-slots')) {
          const body = JSON.parse(String(init?.body ?? '{}')) as { serviceId?: string; fromLocalDate?: string };
          return Response.json({
            timeSlots: makeRawDaySlots((body.fromLocalDate ?? '').slice(0, 10), durationByService.get(body.serviceId ?? '') ?? 60),
            timeZone: 'Asia/Jerusalem',
          });
        }
        return new Response(`Unexpected URL: ${url}`, { status: 404 });
      })
    );

    const cases: Array<[string, string, string, string, Record<string, unknown>]> = [
      ['promo-45 on Wed (non-promo day)', promoServiceId, '2026-11-11T08:00:00.000Z', '2026-11-11T08:45:00.000Z', { ok: false, code: 'off-grid-departure' }],
      ['promo-45 on Tue before 10:00 IST', promoServiceId, '2026-11-10T07:00:00.000Z', '2026-11-10T07:45:00.000Z', { ok: false, code: 'off-grid-departure' }],
      ['promo-45 on Tue after 18:00 IST', promoServiceId, '2026-11-10T16:15:00.000Z', '2026-11-10T17:00:00.000Z', { ok: false, code: 'off-grid-departure' }],
      ['promo-45 on Tue 10:00 IST valid', promoServiceId, '2026-11-10T08:00:00.000Z', '2026-11-10T08:45:00.000Z', { ok: true, calculatedPrice: 490, birthdayApplied: false }],
      ['captain-60 Tue off-grid 09:15 IST', CAPTAIN_60, '2026-11-10T07:15:00.000Z', '2026-11-10T08:15:00.000Z', { ok: false, code: 'off-grid-departure' }],
      ['captain-60 Tue on-grid 09:00 IST', CAPTAIN_60, '2026-11-10T07:00:00.000Z', '2026-11-10T08:00:00.000Z', { ok: true, calculatedPrice: 690, birthdayApplied: false }],
    ];
    for (const [label, serviceId, startDate, endDate, expected] of cases) {
      await expect(priceBooking({ serviceId, startDate, endDate }, { full: true }), label).resolves.toMatchObject(expected);
    }
  });

  it('Audit #1: prices a replayed loyalty holdId on a second booking at standard price while allowing re-pricing the same booking or after cancel', async () => {
    vi.stubEnv('WIX_CLIENT_ID', 'managed-client-id');
    vi.stubEnv('WIX_CLIENT_SECRET', 'managed-client-secret');
    vi.stubEnv('WIX_CLIENT_INSTANCE_ID', 'managed-instance-id');

    const token = await issuePromotionClaim({
      promoKind: 'loyalty',
      packageId: 'pkg-captain-60',
      serviceId: CAPTAIN_60,
      flightDate: '2026-11-15',
      discountIls: 200,
      holdId: 'hold-replay-guard-1',
      identityKeys: await pilotIdentityKeys(),
      secret: SECRET,
      now: NOW,
    });

    let existingStatus = 'CONFIRMED';
    const capturedFilters: unknown[] = [];
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string, init?: RequestInit) => {
        if (url.endsWith('/oauth2/token')) return Response.json({ access_token: 'tok-replay', expires_in: 3600 });
        if (url.includes('/extended-bookings/query')) {
          capturedFilters.push((JSON.parse(String(init?.body ?? '{}')) as { query?: { filter?: unknown } }).query?.filter);
          return Response.json({
            extendedBookings: [
              {
                booking: {
                  id: 'bk-first-1',
                  status: existingStatus,
                  startDate: '2026-11-15T09:00:00.000Z',
                  additionalFields: [{ id: CONFIG.claimFieldId, value: token }],
                },
              },
            ],
          });
        }
        throw new Error(`Unexpected URL: ${url}`);
      })
    );

    const base: BookingOpts = { serviceId: CAPTAIN_60, startDate: '2026-11-15T09:00:00.000Z', token, contact: PILOT_CONTACT };
    const cases: Array<[string, string, Record<string, unknown>]> = [
      ['CONFIRMED', 'bk-second-2', { ok: true, calculatedPrice: 690, birthdayApplied: false, discountApplied: false, discountPercent: 0, promoKind: 'loyalty' }],
      ['PENDING', 'bk-second-2', { ok: true, calculatedPrice: 690, discountApplied: false }],
      ['CREATED', 'bk-second-2', { ok: true, calculatedPrice: 490, discountApplied: true, discountIls: 200 }],
      ['CONFIRMED', 'bk-first-1', { ok: true, calculatedPrice: 490, discountApplied: true, discountIls: 200 }],
      ['CANCELED', 'bk-second-2', { ok: true, calculatedPrice: 490, discountApplied: true, discountIls: 200 }],
    ];
    for (const [status, id, expected] of cases) {
      existingStatus = status;
      await expect(priceBooking({ ...base, id }, { full: true }), `${status}/${id}`).resolves.toMatchObject(expected);
    }
    expect(JSON.stringify(capturedFilters[0])).toContain('"CONFIRMED","PENDING"');

    // Must-Fix #2: Fail closed to standard price on Bookings Reader truncation (hasNext past maxPages)
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string) => {
        if (url.endsWith('/oauth2/token')) return Response.json({ access_token: 'tok-trunc', expires_in: 3600 });
        if (url.includes('/extended-bookings/query')) {
          return Response.json({ extendedBookings: [], pagingMetadata: { hasNext: true, cursors: { next: 'cur-next' } } });
        }
        throw new Error(`Unexpected URL: ${url}`);
      })
    );
    await expect(priceBooking({ ...base, id: 'bk-trunc' }, { full: true })).resolves.toMatchObject({
      ok: true,
      calculatedPrice: 690,
      discountApplied: false,
      promoKind: 'loyalty',
    });
    expect(warnSpy).toHaveBeenCalled();

    // Must-Fix #2: Fail closed to standard price when Bookings Reader credentials are missing
    warnSpy.mockClear();
    vi.stubEnv('WIX_BOOKINGS_READ_API_KEY', '');
    vi.stubEnv('WIX_CLIENT_ID', '');
    vi.stubEnv('WIX_CLIENT_SECRET', '');
    vi.stubEnv('WIX_CLIENT_INSTANCE_ID', '');
    await expect(priceBooking({ ...base, id: 'bk-nocreds' }, { full: true })).resolves.toMatchObject({
      ok: true,
      calculatedPrice: 690,
      discountApplied: false,
      promoKind: 'loyalty',
    });
    expect(warnSpy).toHaveBeenCalled();
  });

  it('allows expired promotion claims when re-pricing CONFIRMED or PENDING bookings while enforcing strict TTL on CREATED drafts', async () => {
    const expiredAt = new Date('2026-11-01T12:20:00.000Z'); // 20m after NOW (past 10m TTL)
    const bdayToken = await mintClaim('pkg-captain-60', '2026-11-13', 11, 25);
    const loyaltyToken = await issuePromotionClaim({
      promoKind: 'loyalty',
      packageId: 'pkg-captain-60',
      serviceId: CAPTAIN_60,
      flightDate: '2026-11-15',
      discountIls: 200,
      identityKeys: await pilotIdentityKeys(),
      secret: SECRET,
      now: NOW,
    });

    // Birthday expired claim: CONFIRMED and PENDING succeed; CREATED and omitted status fail closed
    for (const status of ['CONFIRMED', 'PENDING', 'confirmed'] as const) {
      await expect(
        priceBooking(
          { serviceId: CAPTAIN_60, startDate: '2026-11-13T08:15:00.000Z', token: bdayToken, contact: PILOT_CONTACT, status },
          { full: true, now: expiredAt }
        )
      ).resolves.toMatchObject({ ok: true, calculatedPrice: 621, birthdayApplied: true, discountPercent: 10 });
    }
    for (const status of ['CREATED', undefined] as const) {
      await expect(
        priceBooking(
          { serviceId: CAPTAIN_60, startDate: '2026-11-13T08:15:00.000Z', token: bdayToken, contact: PILOT_CONTACT, status },
          { full: true, now: expiredAt }
        )
      ).resolves.toEqual({ ok: false, code: 'invalid-birthday-claim' });
    }

    // Loyalty expired claim: CONFIRMED and PENDING succeed; CREATED fails closed
    for (const status of ['CONFIRMED', 'PENDING'] as const) {
      await expect(
        priceBooking(
          { serviceId: CAPTAIN_60, startDate: '2026-11-15T09:00:00.000Z', token: loyaltyToken, contact: PILOT_CONTACT, status },
          { full: true, now: expiredAt }
        )
      ).resolves.toMatchObject({ ok: true, calculatedPrice: 490, discountApplied: true, discountIls: 200, promoKind: 'loyalty' });
    }
    await expect(
      priceBooking(
        { serviceId: CAPTAIN_60, startDate: '2026-11-15T09:00:00.000Z', token: loyaltyToken, contact: PILOT_CONTACT, status: 'CREATED' },
        { full: true, now: expiredAt }
      )
    ).resolves.toEqual({ ok: false, code: 'invalid-birthday-claim' });
  });
});
