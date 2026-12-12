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
import { wixGridEnforcement, wixGridEnforcementReport } from '@/lib/wix/booking-grid-enforcement';
import { resetWixAvailabilityCacheForTests } from '@/lib/wix/availability-adapter';
import { resetWixClientForTests } from '@/lib/wix/client';
import { resetManagedWixAppAuthForTests } from '@/lib/wix/managed-app-auth';
import { signLegacyUnboundBirthdayClaimForTests } from '../support/legacy-birthday-claim';

const policy = vi.hoisted(() => ({ offeredWixDepartureFor: vi.fn() }));
vi.mock('@/lib/wix/config', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/wix/config')>()),
  isWixConfigured: () => true,
}));
vi.mock('@/lib/wix/booking-grid-policy', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/wix/booking-grid-policy')>()),
  offeredWixDepartureFor: policy.offeredWixDepartureFor,
}));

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

const SECRET = 'birthday-pricing-secret-that-is-longer-than-thirty-two-bytes';
const CONFIG: WixBirthdayPricingProviderConfig = {
  claimFieldId: 'a4722fd-b7a0-4df0-b01d-b9b81f01bd11',
  claimSecret: SECRET,
  providerAppId: 'b4722fd-b7a0-4df0-b01d-b9b81f01bd11',
  providerPublicKey: '-----BEGIN PUBLIC KEY-----\nnot-used-in-price-unit-tests\n-----END PUBLIC KEY-----',
};
const NOW = new Date('2026-11-01T12:00:00.000Z');
/** The pilot as the booking form holds them, and as `prepareWixBookingCheckout` hands them to Wix. */
const PILOT = { email: '  Captain@Example.com ', phone: '050-123 4567' };
const PILOT_CONTACT: WixPricingContactDetails = {
  firstName: 'Dana',
  lastName: 'Levi',
  email: PILOT.email.trim(),
  phone: normalizeWixBookingPhone(PILOT.phone),
};
/** The identity keys the issuer derives for PILOT: a claim built with them is bound to PILOT_CONTACT. */
const pilotIdentityKeys = () => birthdayClaimIdentityKeys({ email: PILOT.email, phone: PILOT.phone }, SECRET);

describe('Wix birthday pricing claim', () => {
  it('is short lived, tamper evident, and contains no birth year', async () => {
    const token = await createWixBirthdayPricingClaim({
      packageId: 'pkg-captain-60',
      serviceId: wixServiceIdFor('pkg-captain-60')!,
      flightDate: '2026-11-13',
      birthdayMonth: 11,
      birthdayDay: 25,
      identityKeys: await pilotIdentityKeys(),
      secret: SECRET,
      now: NOW,
    });
    expect(token).not.toContain('1990');
    await expect(verifyWixBirthdayPricingClaim(token, SECRET, NOW)).resolves.toMatchObject({
      p: 'pkg-captain-60',
      b: '11-25',
      f: '2026-11-13',
    });
    await expect(verifyWixBirthdayPricingClaim(`${token}x`, SECRET, NOW)).resolves.toBeNull();
    await expect(verifyWixBirthdayPricingClaim(token, SECRET, new Date('2026-11-01T12:11:00.000Z'))).resolves.toBeNull();
  });
});

describe('Wix Bookings birthday price calculator', () => {
  it('issues a qualifying claim then returns the registry-backed 10% total for 60m', async () => {
    const claim = await issueWixBirthdayPricingClaim(
      { packageId: 'pkg-captain-60', birthDate: '1990-11-25', flightDate: '2026-11-13', ...PILOT },
      { config: CONFIG, now: NOW, today: '2026-11-01' }
    );
    expect(claim).toMatchObject({ ok: true, applied: true });
    if (!claim.ok || !claim.applied) throw new Error('expected an eligible birthday claim');

    await expect(
      calculateWixBirthdayBookingPrice(
        {
          bookedEntity: {
            slot: {
              serviceId: wixServiceIdFor('pkg-captain-60')!,
              startDate: '2026-11-13T08:15:00.000Z',
              timezone: 'Asia/Jerusalem',
            },
          },
          additionalFields: [{ id: claim.fieldId, value: claim.token }],
          contactDetails: PILOT_CONTACT,
        },
        { config: CONFIG, now: NOW }
      )
    ).resolves.toEqual({ ok: true, calculatedPrice: 621, birthdayApplied: true });
  });

  it('does not issue an eligible claim for a 30-minute discovery flight', async () => {
    const claim = await issueWixBirthdayPricingClaim(
      { packageId: 'pkg-discovery-30', birthDate: '1990-11-25', flightDate: '2026-11-13', ...PILOT },
      { config: CONFIG, now: NOW, today: '2026-11-01' }
    );
    expect(claim).toEqual({ ok: true, applied: false });
  });

  it('keeps the normal price with no claim and uses the flat ₪850 90-minute tariff before discounting', async () => {
    await expect(
      calculateWixBirthdayBookingPrice(
        {
          bookedEntity: {
            slot: {
              serviceId: wixServiceIdFor('pkg-ultimate-90')!,
              startDate: '2026-11-14T17:30:00.000Z',
              timezone: 'Asia/Jerusalem',
            },
          },
        },
        { config: CONFIG, now: NOW }
      )
    ).resolves.toEqual({ ok: true, calculatedPrice: 850, birthdayApplied: false });

    const token = await createWixBirthdayPricingClaim({
      packageId: 'pkg-ultimate-90',
      serviceId: wixServiceIdFor('pkg-ultimate-90')!,
      flightDate: '2026-11-14',
      birthdayMonth: 11,
      birthdayDay: 14,
      identityKeys: await pilotIdentityKeys(),
      secret: SECRET,
      now: NOW,
    });
    await expect(
      calculateWixBirthdayBookingPrice(
        {
          bookedEntity: {
            slot: {
              serviceId: wixServiceIdFor('pkg-ultimate-90')!,
              startDate: '2026-11-14T17:30:00.000Z',
              timezone: 'Asia/Jerusalem',
            },
          },
          additionalFields: [{ id: CONFIG.claimFieldId, value: token }],
          contactDetails: PILOT_CONTACT,
        },
        { config: CONFIG, now: NOW }
      )
    ).resolves.toEqual({ ok: true, calculatedPrice: 722, birthdayApplied: true });
  });

  it('issues and prices a 15% birthday claim for pkg-grand-120 (120m, ₪1,200 → ₪1,020)', async () => {
    const claim120 = await issueWixBirthdayPricingClaim(
      { packageId: 'pkg-grand-120', birthDate: '1990-11-25', flightDate: '2026-11-14', ...PILOT },
      { config: CONFIG, now: NOW, today: '2026-11-01' }
    );
    expect(claim120).toMatchObject({ ok: true, applied: true });
    if (!claim120.ok || !claim120.applied) throw new Error('expected an eligible 120m birthday claim');
    await expect(
      calculateWixBirthdayBookingPrice(
        {
          bookedEntity: {
            slot: {
              serviceId: wixServiceIdFor('pkg-grand-120')!,
              startDate: '2026-11-14T09:30:00.000Z',
              timezone: 'Asia/Jerusalem',
            },
          },
          additionalFields: [{ id: claim120.fieldId, value: claim120.token }],
          contactDetails: PILOT_CONTACT,
        },
        { config: CONFIG, now: NOW }
      )
    ).resolves.toEqual({ ok: true, calculatedPrice: 1020, birthdayApplied: true });
  });

  it('fails closed when a claim is bound to a different flight date or service', async () => {
    const token = await createWixBirthdayPricingClaim({
      packageId: 'pkg-captain-60',
      serviceId: wixServiceIdFor('pkg-captain-60')!,
      flightDate: '2026-11-13',
      birthdayMonth: 11,
      birthdayDay: 25,
      identityKeys: await pilotIdentityKeys(),
      secret: SECRET,
      now: NOW,
    });
    await expect(
      calculateWixBirthdayBookingPrice(
        {
          bookedEntity: {
            slot: {
              serviceId: wixServiceIdFor('pkg-captain-60')!,
              startDate: '2026-11-14T08:15:00.000Z',
              timezone: 'Asia/Jerusalem',
            },
          },
          additionalFields: [{ id: CONFIG.claimFieldId, value: token }],
          contactDetails: PILOT_CONTACT,
        },
        { config: CONFIG, now: NOW }
      )
    ).resolves.toEqual({ ok: false, code: 'invalid-birthday-claim' });
  });

  it('refuses to mint a birthday claim that is not bound to a contact', async () => {
    const selection = {
      packageId: 'pkg-captain-60',
      serviceId: wixServiceIdFor('pkg-captain-60')!,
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
    // A caller that slips past the types (plain JavaScript) is refused as well.
    await expect(createWixBirthdayPricingClaim(selection as unknown as CreateWixBirthdayPricingClaimInput)).rejects.toThrow(RangeError);
    await expect(issuePromotionClaim(selection as unknown as IssuePromotionClaimInput)).rejects.toThrow(RangeError);
  });
});

describe('Wix birthday claim is bound to the pilot contact it was issued for', () => {
  const CAPTAIN_60 = wixServiceIdFor('pkg-captain-60')!;
  const STANDARD = { ok: true, calculatedPrice: 690, birthdayApplied: false };
  const DISCOUNTED = { ok: true, calculatedPrice: 621, birthdayApplied: true };

  async function issuedClaimFields(contact: { email?: string; phone?: string } = PILOT) {
    const claim = await issueWixBirthdayPricingClaim(
      { packageId: 'pkg-captain-60', birthDate: '1990-11-25', flightDate: '2026-11-13', ...contact },
      { config: CONFIG, now: NOW, today: '2026-11-01' }
    );
    if (!claim.ok || !claim.applied) throw new Error('expected an eligible birthday claim');
    return [{ id: claim.fieldId, value: claim.token }];
  }

  function captainBooking(
    additionalFields: Array<{ id: string; value: string }>,
    contactDetails?: WixPricingContactDetails
  ) {
    return {
      bookedEntity: { slot: { serviceId: CAPTAIN_60, startDate: '2026-11-13T08:15:00.000Z', timezone: 'Asia/Jerusalem' } },
      additionalFields,
      ...(contactDetails ? { contactDetails } : {}),
    };
  }

  function decodedPayload(token: string): Record<string, unknown> {
    const encoded = token.split('.')[0]!.replaceAll('-', '+').replaceAll('_', '/');
    return JSON.parse(atob(encoded + '='.repeat((4 - (encoded.length % 4)) % 4))) as Record<string, unknown>;
  }

  it('refuses to issue a claim without a valid email', async () => {
    const selection = { packageId: 'pkg-captain-60', birthDate: '1990-11-25', flightDate: '2026-11-13' };
    for (const contact of [{}, { email: '' }, { email: 'not-an-email' }, { email: `${'a'.repeat(250)}@example.com` }, { phone: PILOT.phone }]) {
      await expect(
        issueWixBirthdayPricingClaim({ ...selection, ...contact }, { config: CONFIG, now: NOW, today: '2026-11-01' })
      ).resolves.toEqual({ ok: false, reason: 'invalid-request' });
    }
  });

  it('embeds keyed digests of the email and phone, never the contact itself', async () => {
    const [field] = await issuedClaimFields();
    const payload = decodedPayload(field!.value);
    expect(payload.i).toHaveLength(2);
    for (const contactPart of ['@', 'example.com', '050-123', '0501234567', '972501234567']) {
      expect(JSON.stringify(payload)).not.toContain(contactPart);
    }
    expect(decodedPayload((await issuedClaimFields({ email: PILOT.email }))[0]!.value).i).toHaveLength(1);
  });

  it('discounts a booking whose email or phone is the one the claim was issued for', async () => {
    const fields = await issuedClaimFields();
    await expect(calculateWixBirthdayBookingPrice(captainBooking(fields, PILOT_CONTACT), { config: CONFIG, now: NOW })).resolves.toEqual(DISCOUNTED);
    await expect(
      calculateWixBirthdayBookingPrice(captainBooking(fields, { email: 'CAPTAIN@example.com' }), { config: CONFIG, now: NOW })
    ).resolves.toEqual(DISCOUNTED);
    await expect(
      calculateWixBirthdayBookingPrice(captainBooking(fields, { email: 'someone@example.com', phone: '+972501234567' }), { config: CONFIG, now: NOW })
    ).resolves.toEqual(DISCOUNTED);
  });

  it('prices a booking for a different contact at the standard price', async () => {
    const fields = await issuedClaimFields();
    for (const contactDetails of [{ email: 'other@example.com' }, { ...PILOT_CONTACT, email: 'other@example.com', phone: '+972509999999' }]) {
      await expect(calculateWixBirthdayBookingPrice(captainBooking(fields, contactDetails), { config: CONFIG, now: NOW })).resolves.toEqual(STANDARD);
    }
  });

  it('prices a booking without contact details at the standard price', async () => {
    const fields = await issuedClaimFields();
    await expect(calculateWixBirthdayBookingPrice(captainBooking(fields), { config: CONFIG, now: NOW })).resolves.toEqual(STANDARD);
    await expect(calculateWixBirthdayBookingPrice(captainBooking(fields, {}), { config: CONFIG, now: NOW })).resolves.toEqual(STANDARD);
    // The booking arrives as decoded JSON, so a null contact block must not break pricing either.
    const nullContact = { ...captainBooking(fields), contactDetails: null as unknown as WixPricingContactDetails };
    await expect(calculateWixBirthdayBookingPrice(nullContact, { config: CONFIG, now: NOW })).resolves.toEqual(STANDARD);
  });

  it('refuses to discount a legacy claim without identity keys', async () => {
    const legacy = await signLegacyUnboundBirthdayClaimForTests({
      packageId: 'pkg-captain-60',
      serviceId: CAPTAIN_60,
      flightDate: '2026-11-13',
      birthdayMonthDay: '11-25',
      secret: SECRET,
      now: NOW,
    });
    const fields = [{ id: CONFIG.claimFieldId, value: legacy }];
    await expect(calculateWixBirthdayBookingPrice(captainBooking(fields), { config: CONFIG, now: NOW })).resolves.toEqual(STANDARD);
    await expect(
      calculateWixBirthdayBookingPrice(captainBooking(fields, { email: 'other@example.com' }), { config: CONFIG, now: NOW })
    ).resolves.toEqual(STANDARD);
    await expect(
      calculateWixBirthdayBookingPrice(captainBooking(fields), { config: CONFIG, now: new Date('2026-11-01T12:10:00.000Z') })
    ).resolves.toEqual({ ok: false, code: 'invalid-birthday-claim' });
  });

  it('carries an expiry and a purpose, and is refused for another purpose, service or flight date', async () => {
    const [field] = await issuedClaimFields();
    const token = field!.value;
    await expect(verifyPromotionClaim(token, SECRET, NOW)).resolves.toMatchObject({
      promoKind: 'birthday',
      discountPercent: 10,
      expiresAt: NOW.getTime() / 1_000 + 600,
    });
    expect(decodedPayload(token).e).toBe(NOW.getTime() / 1_000 + 600);

    // The purpose is signed: relabelling the birthday claim as a loyalty claim breaks the signature.
    const relabelled = { ...decodedPayload(token), k: 'loyalty', d: 10 };
    const relabelledToken = `${btoa(JSON.stringify(relabelled)).replaceAll('+', '-').replaceAll('/', '_').replaceAll('=', '')}.${token.split('.')[1]}`;
    const odyssey = wixServiceIdFor('pkg-ultimate-90')!;
    for (const booking of [
      captainBooking([{ id: CONFIG.claimFieldId, value: relabelledToken }], PILOT_CONTACT),
      // Another service on the same date and departure grid day.
      { ...captainBooking([field!], PILOT_CONTACT), bookedEntity: { slot: { serviceId: odyssey, startDate: '2026-11-13T08:45:00.000Z' } } },
      // The same service a day later.
      { ...captainBooking([field!], PILOT_CONTACT), bookedEntity: { slot: { serviceId: CAPTAIN_60, startDate: '2026-11-14T08:15:00.000Z' } } },
    ]) {
      await expect(calculateWixBookingPrice(booking, { config: CONFIG, now: NOW })).resolves.toEqual({ ok: false, code: 'invalid-birthday-claim' });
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
    expect(wixBirthdayClaimRequestBody({ packageId: 'p', birthDate: 'b', flightDate: 'f', pilotEmail: 'a@b.co', pilotPhone: ' ' })).not.toHaveProperty('phone');

    const claim = await issueWixBirthdayPricingClaim(body, { config: CONFIG, now: NOW, today: '2026-11-01' });
    if (!claim.ok || !claim.applied) throw new Error('expected an eligible birthday claim');
    await expect(
      calculateWixBirthdayBookingPrice(captainBooking([{ id: claim.fieldId, value: claim.token }], PILOT_CONTACT), { config: CONFIG, now: NOW })
    ).resolves.toEqual(DISCOUNTED);
  });
});

describe('Wix pricing provider reads the flight date and tariff on the Israel clock', () => {
  const ODYSSEY_90 = wixServiceIdFor('pkg-ultimate-90')!;
  // 10:45 on Tuesday 2026-11-10 in Israel (UTC+2): an on-grid daytime departure at the ₪850 tariff.
  // Read as Honolulu time it would be Monday 22:45 (prime time), as Kiritimati time Tuesday 22:45.
  const INSTANT = '2026-11-10T08:45:00.000Z';

  async function odysseyClaim(flightDate: string, birthdayMonth = 11) {
    const token = await createWixBirthdayPricingClaim({
      packageId: 'pkg-ultimate-90',
      serviceId: ODYSSEY_90,
      flightDate,
      birthdayMonth,
      birthdayDay: 25,
      identityKeys: await pilotIdentityKeys(),
      secret: SECRET,
      now: NOW,
    });
    return [{ id: CONFIG.claimFieldId, value: token }];
  }

  function odysseyAt(startDate: string | undefined, additionalFields?: Array<{ id: string; value: string }>) {
    return {
      bookedEntity: { slot: { serviceId: ODYSSEY_90, ...(startDate === undefined ? {} : { startDate }) } },
      contactDetails: PILOT_CONTACT,
      ...(additionalFields ? { additionalFields } : {}),
    };
  }

  it('gives the same instant the same flight date and price whatever timezone label the booking carries', async () => {
    const sameDayClaim = await odysseyClaim('2026-11-10');
    const dayBeforeClaim = await odysseyClaim('2026-11-09');
    for (const timezone of ['Asia/Jerusalem', 'UTC', 'Pacific/Honolulu', 'Pacific/Kiritimati']) {
      const booking = { bookedEntity: { slot: { serviceId: ODYSSEY_90, startDate: INSTANT, timezone } }, contactDetails: PILOT_CONTACT };
      await expect(calculateWixBirthdayBookingPrice(booking, { config: CONFIG, now: NOW }), timezone).resolves.toEqual({
        ok: true,
        calculatedPrice: 850,
        birthdayApplied: false,
      });
      await expect(
        calculateWixBirthdayBookingPrice({ ...booking, additionalFields: sameDayClaim }, { config: CONFIG, now: NOW }),
        timezone
      ).resolves.toEqual({ ok: true, calculatedPrice: 722, birthdayApplied: true });
      await expect(
        calculateWixBirthdayBookingPrice({ ...booking, additionalFields: dayBeforeClaim }, { config: CONFIG, now: NOW }),
        timezone
      ).resolves.toEqual({ ok: false, code: 'invalid-birthday-claim' });
    }
  });

  it('prices weekday departures before and from 18:00 on at the flat ₪850 90-minute tariff', async () => {
    // Tuesday 2026-11-10 in Israel (UTC+2): 17:45 is the last daytime departure of the 90-minute grid, 19:30 the next.
    await expect(calculateWixBirthdayBookingPrice(odysseyAt('2026-11-10T15:45:00.000Z'), { config: CONFIG, now: NOW })).resolves.toEqual({
      ok: true,
      calculatedPrice: 850,
      birthdayApplied: false,
    });
    await expect(calculateWixBirthdayBookingPrice(odysseyAt('2026-11-10T17:30:00.000Z'), { config: CONFIG, now: NOW })).resolves.toEqual({
      ok: true,
      calculatedPrice: 850,
      birthdayApplied: false,
    });
  });

  it('prices a Saturday daytime departure at the flat ₪850 90-minute tariff', async () => {
    // Saturday 2026-11-14 at 10:45 in Israel.
    await expect(calculateWixBirthdayBookingPrice(odysseyAt('2026-11-14T08:45:00.000Z'), { config: CONFIG, now: NOW })).resolves.toEqual({
      ok: true,
      calculatedPrice: 850,
      birthdayApplied: false,
    });
  });

  it('reads a summer-time (UTC+3) instant on the Israel clock', async () => {
    vi.setSystemTime(new Date('2026-07-01T06:00:00Z'));
    // Tuesday 2026-07-14: 07:45Z is 10:45 in Israel summer time (on the grid); read at UTC+2 it would be 09:45 (off it).
    for (const startDate of ['2026-07-14T07:45:00.000Z', '2026-07-14T10:45:00+03:00']) {
      await expect(calculateWixBirthdayBookingPrice(odysseyAt(startDate), { config: CONFIG, now: NOW }), startDate).resolves.toEqual({
        ok: true,
        calculatedPrice: 850,
        birthdayApplied: false,
      });
    }
    await expect(
      calculateWixBirthdayBookingPrice(odysseyAt('2026-07-14T07:45:00.000Z', await odysseyClaim('2026-07-14', 7)), { config: CONFIG, now: NOW })
    ).resolves.toEqual({ ok: true, calculatedPrice: 722, birthdayApplied: true });
    // 16:30Z is 19:30 in Israel summer time (on the grid, flat ₪850).
    await expect(calculateWixBirthdayBookingPrice(odysseyAt('2026-07-14T16:30:00.000Z'), { config: CONFIG, now: NOW })).resolves.toEqual({
      ok: true,
      calculatedPrice: 850,
      birthdayApplied: false,
    });
  });

  it('refuses a missing or unparseable startDate with invalid-flight-date', async () => {
    for (const startDate of [undefined, '', 'not-a-date', '2026-13-45T10:00:00Z']) {
      await expect(calculateWixBookingPrice(odysseyAt(startDate), { config: CONFIG, now: NOW }), String(startDate)).resolves.toEqual({
        ok: false,
        code: 'invalid-flight-date',
      });
    }
  });
});

describe('Wix pricing-provider request authentication', () => {
  it('accepts only a current Wix RS256 envelope for the configured Custom App', async () => {
    const now = new Date('2026-11-01T12:00:00.000Z');
    const { privateKey, publicKey } = await generateKeyPair('RS256');
    const config = { ...CONFIG, providerPublicKey: await exportSPKI(publicKey) };
    const booking = {
      bookedEntity: { slot: { serviceId: wixServiceIdFor('pkg-captain-60'), startDate: '2026-11-13T08:00:00.000Z' } },
    };
    const token = await new SignJWT({ data: { request: { booking } } })
      .setProtectedHeader({ alg: 'RS256' })
      .setIssuer('wix.com')
      .setAudience(config.providerAppId)
      .setIssuedAt(Math.floor(now.getTime() / 1_000) - 10)
      .setExpirationTime(Math.floor(now.getTime() / 1_000) + 10)
      .sign(privateKey);

    await expect(verifiedWixBirthdayPricingBooking(token, config, now)).resolves.toEqual(booking);
    const wrongAudience = await new SignJWT({ data: { request: { booking } } })
      .setProtectedHeader({ alg: 'RS256' })
      .setIssuer('wix.com')
      .setAudience('c4722fd-b7a0-4df0-b01d-b9b81f01bd11')
      .setIssuedAt(Math.floor(now.getTime() / 1_000) - 10)
      .setExpirationTime(Math.floor(now.getTime() / 1_000) + 10)
      .sign(privateKey);
    await expect(verifiedWixBirthdayPricingBooking(wrongAudience, config, now)).resolves.toBeNull();
  });

  it('POST /api/wix/birthday-pricing/v1/calculate-price rejects expired exp, future iat, wrong iss, non-RS256 algs (HS256/none) with 401 and >64KiB bodies with 413', async () => {
    const { POST } = await import('@/app/api/wix/birthday-pricing/v1/calculate-price/route');
    const { privateKey, publicKey } = await generateKeyPair('RS256');
    const spkiPublicKey = await exportSPKI(publicKey);

    const claimFieldId = '11111111-2222-4333-8444-555555555555';
    const providerAppId = '66666666-7777-4888-9999-aaaaaaaaaaaa';

    vi.stubEnv('WIX_BIRTHDAY_PRICING_PROVIDER_ENABLED', 'true');
    vi.stubEnv('WIX_BIRTHDAY_CLAIM_FIELD_ID', claimFieldId);
    vi.stubEnv('WIX_BIRTHDAY_CLAIM_SECRET', SECRET);
    vi.stubEnv('WIX_BIRTHDAY_PRICING_PROVIDER_APP_ID', providerAppId);
    vi.stubEnv('WIX_BIRTHDAY_PRICING_PROVIDER_PUBLIC_KEY', spkiPublicKey);

    const nowSec = Math.floor(Date.now() / 1_000);
    const booking = {
      bookedEntity: {
        slot: {
          serviceId: wixServiceIdFor('pkg-captain-60')!,
          startDate: '2026-11-13T08:15:00.000Z',
          timezone: 'Asia/Jerusalem',
        },
      },
    };
    const postJwt = (body: string) =>
      POST(
        new Request('https://simdream.co.il/api/wix/birthday-pricing/v1/calculate-price', {
          method: 'POST',
          headers: { 'content-type': 'text/plain' },
          body,
        })
      );

    // Baseline valid RS256 request succeeds
    const validJwt = await new SignJWT({ data: { request: { booking } } })
      .setProtectedHeader({ alg: 'RS256' })
      .setIssuer('wix.com')
      .setAudience(providerAppId)
      .setIssuedAt(nowSec - 10)
      .setExpirationTime(nowSec + 60)
      .sign(privateKey);
    expect((await postJwt(validJwt)).status).toBe(200);

    // 1. Expired exp JWT (past 30s clock skew tolerance) → 401
    const expiredJwt = await new SignJWT({ data: { request: { booking } } })
      .setProtectedHeader({ alg: 'RS256' })
      .setIssuer('wix.com')
      .setAudience(providerAppId)
      .setIssuedAt(nowSec - 120)
      .setExpirationTime(nowSec - 60)
      .sign(privateKey);
    expect((await postJwt(expiredJwt)).status).toBe(401);

    // 2. Future iat JWT (beyond 30s clock skew tolerance) → 401
    const futureIatJwt = await new SignJWT({ data: { request: { booking } } })
      .setProtectedHeader({ alg: 'RS256' })
      .setIssuer('wix.com')
      .setAudience(providerAppId)
      .setIssuedAt(nowSec + 120)
      .setExpirationTime(nowSec + 300)
      .sign(privateKey);
    expect((await postJwt(futureIatJwt)).status).toBe(401);

    // 3. Wrong iss JWT → 401
    const wrongIssJwt = await new SignJWT({ data: { request: { booking } } })
      .setProtectedHeader({ alg: 'RS256' })
      .setIssuer('not-wix.example')
      .setAudience(providerAppId)
      .setIssuedAt(nowSec - 10)
      .setExpirationTime(nowSec + 60)
      .sign(privateKey);
    expect((await postJwt(wrongIssJwt)).status).toBe(401);

    // 4a. Non-RS256 algorithm: HS256 (alg-confusion with PEM public key as HMAC secret) → 401
    const hs256Jwt = await new SignJWT({ data: { request: { booking } } })
      .setProtectedHeader({ alg: 'HS256' })
      .setIssuer('wix.com')
      .setAudience(providerAppId)
      .setIssuedAt(nowSec - 10)
      .setExpirationTime(nowSec + 60)
      .sign(new TextEncoder().encode(spkiPublicKey));
    expect((await postJwt(hs256Jwt)).status).toBe(401);

    // 4b. Non-RS256 algorithm: alg=none unsigned JWT → 401
    const b64url = (value: unknown) =>
      Buffer.from(JSON.stringify(value), 'utf8').toString('base64url');
    const noneJwt = `${b64url({ alg: 'none', typ: 'JWT' })}.${b64url({
      iss: 'wix.com',
      aud: providerAppId,
      iat: nowSec - 10,
      exp: nowSec + 60,
      data: { request: { booking } },
    })}.`;
    expect((await postJwt(noneJwt)).status).toBe(401);

    // 5. Request body > 64 KiB → 413
    const oversizedBody = 'a'.repeat(64 * 1024 + 1);
    expect((await postJwt(oversizedBody)).status).toBe(413);
  });

  it('tolerates up to 30s clock skew on iat and rejects >30s', async () => {
    const { publicKey, privateKey } = await generateKeyPair('RS256');
    const spki = await exportSPKI(publicKey);
    const now = new Date('2026-12-01T12:00:00Z');
    const nowSec = Math.floor(now.getTime() / 1_000);
    const skewConfig = {
      enabled: true,
      claimFieldId: '11111111-2222-4333-8444-555555555555',
      claimSecret: 's'.repeat(32),
      providerAppId: 'app-id-123',
      providerPublicKey: spki,
    };
    const booking = { id: 'b-1' };

    const skewedOk = await new SignJWT({ data: { request: { booking } } })
      .setProtectedHeader({ alg: 'RS256' })
      .setIssuer('wix.com')
      .setAudience(skewConfig.providerAppId)
      .setIssuedAt(nowSec + 15)
      .setExpirationTime(nowSec + 120)
      .sign(privateKey);
    await expect(verifiedWixBirthdayPricingBooking(skewedOk, skewConfig, now)).resolves.toEqual(booking);

    const skewedTooFar = await new SignJWT({ data: { request: { booking } } })
      .setProtectedHeader({ alg: 'RS256' })
      .setIssuer('wix.com')
      .setAudience(skewConfig.providerAppId)
      .setIssuedAt(nowSec + 60)
      .setExpirationTime(nowSec + 120)
      .sign(privateKey);
    await expect(verifiedWixBirthdayPricingBooking(skewedTooFar, skewConfig, now)).resolves.toBeNull();
  });

  it('enforces package eligibility, caps 60m flights at 10% (₪621), and matches 9-digit Israeli landlines to +972', async () => {
    policy.offeredWixDepartureFor.mockResolvedValue({
      flightDate: '2027-01-18',
      startTime: '10:00',
      isPrimeTime: false,
    });
    const claimFieldId = 'a4722fd-b7a0-4df0-b01d-b9b81f01bd11';
    const identityKeys = await birthdayClaimIdentityKeys({ email: 'pilot@example.com' }, SECRET);
    const default60Claim = await createWixBirthdayPricingClaim({
      packageId: 'pkg-captain-60',
      serviceId: '4d52163a-1985-48cb-bf8c-92535e56e76a',
      flightDate: '2027-01-18',
      birthdayMonth: 1,
      birthdayDay: 5,
      identityKeys,
      secret: SECRET,
    });
    const overClaim60 = await issuePromotionClaim({
      packageId: 'pkg-captain-60',
      serviceId: '4d52163a-1985-48cb-bf8c-92535e56e76a',
      flightDate: '2027-01-18',
      birthdayMonth: 1,
      birthdayDay: 5,
      promoKind: 'birthday',
      discountPercent: 15,
      identityKeys,
      secret: SECRET,
    });
    const ineligible30Claim = await issuePromotionClaim({
      packageId: 'pkg-discovery-30',
      serviceId: '8a4722fd-b7a0-4df0-b01d-b9b81f01bd11',
      flightDate: '2027-01-18',
      birthdayMonth: 1,
      birthdayDay: 5,
      promoKind: 'birthday',
      discountPercent: 15,
      identityKeys,
      secret: SECRET,
    });

    const mkBooking = (serviceId: string, token: string) => ({
      bookedEntity: { slot: { serviceId, startDate: '2027-01-18T08:00:00Z', endDate: '2027-01-18T09:00:00Z' } },
      contactDetails: { email: 'pilot@example.com' },
      additionalFields: [{ id: claimFieldId, value: token }],
    });

    const opts = {
      config: {
        claimFieldId,
        claimSecret: SECRET,
        providerAppId: 'b4722fd-b7a0-4df0-b01d-b9b81f01bd11',
        providerPublicKey: '-----BEGIN PUBLIC KEY-----\nkey\n-----END PUBLIC KEY-----',
      },
    };
    const rDefault = await calculateWixBookingPrice(mkBooking('4d52163a-1985-48cb-bf8c-92535e56e76a', default60Claim), opts);
    expect(rDefault.ok && rDefault.calculatedPrice).toBe(621);
    expect(rDefault.ok && rDefault.discountPercent).toBe(10);

    const rOver = await calculateWixBookingPrice(mkBooking('4d52163a-1985-48cb-bf8c-92535e56e76a', overClaim60), opts);
    expect(rOver.ok && rOver.calculatedPrice).toBe(621);
    expect(rOver.ok && rOver.discountPercent).toBe(10);

    const rIneligible = await calculateWixBookingPrice(mkBooking('8a4722fd-b7a0-4df0-b01d-b9b81f01bd11', ineligible30Claim), opts);
    expect(rIneligible.ok && rIneligible.calculatedPrice).toBe(450);
    expect(rIneligible.ok && rIneligible.birthdayApplied).toBe(false);

    const landlineKeys = await birthdayClaimIdentityKeys({ email: 'different@example.com', phone: '+972-3-555-1234' }, SECRET);
    expect(await contactMatchesIdentityKeys({ phone: '03-555-1234' }, landlineKeys, SECRET)).toBe(true);
  });
});

describe('Scheduling grid enforcement state', () => {
  const PROVIDER_ENV: Readonly<Record<string, string>> = {
    WIX_BIRTHDAY_PRICING_PROVIDER_ENABLED: 'true',
    WIX_BIRTHDAY_CLAIM_FIELD_ID: '11111111-2222-4333-8444-555555555555',
    WIX_BIRTHDAY_CLAIM_SECRET: SECRET,
    WIX_BIRTHDAY_PRICING_PROVIDER_APP_ID: '66666666-7777-4888-9999-aaaaaaaaaaaa',
    WIX_BIRTHDAY_PRICING_PROVIDER_PUBLIC_KEY: '-----BEGIN PUBLIC KEY-----\nkey\n-----END PUBLIC KEY-----',
  };

  it("is 'provider' only while the pricing provider is fully configured", () => {
    for (const [name, value] of Object.entries(PROVIDER_ENV)) vi.stubEnv(name, value);
    expect(wixGridEnforcement()).toBe('provider');

    vi.stubEnv('WIX_BIRTHDAY_PRICING_PROVIDER_PUBLIC_KEY', '');
    expect(wixGridEnforcement()).toBe('none');

    vi.stubEnv('WIX_BIRTHDAY_PRICING_PROVIDER_PUBLIC_KEY', PROVIDER_ENV.WIX_BIRTHDAY_PRICING_PROVIDER_PUBLIC_KEY);
    vi.stubEnv('WIX_BIRTHDAY_PRICING_PROVIDER_ENABLED', 'false');
    expect(wixGridEnforcement()).toBe('none');
  });

  it('prints one readiness line and warns only while the adapter is on and nothing binds the grid', () => {
    expect(wixGridEnforcementReport({ enforcement: 'provider', availabilityAdapterEnabled: true })).toEqual({
      line: 'Scheduling grid enforcement: provider',
      warning: null,
    });
    expect(wixGridEnforcementReport({ enforcement: 'none', availabilityAdapterEnabled: false })).toEqual({
      line: 'Scheduling grid enforcement: none',
      warning: null,
    });
    expect(wixGridEnforcementReport({ enforcement: 'none', availabilityAdapterEnabled: true })).toEqual({
      line: 'Scheduling grid enforcement: none',
      warning: 'WARN: off-calendar Wix bookings are possible until the pricing provider is active.',
    });
  });
});

describe('calculateWixBookingPrice integrated with unmocked offeredWixDepartureFor', () => {
  it('rejects pkg-promo-45 outside Sun–Tue 10:00–18:00 and off-grid unconfirmed starts end-to-end', async () => {
    const actualPolicy = await vi.importActual<typeof import('@/lib/wix/booking-grid-policy')>(
      '@/lib/wix/booking-grid-policy'
    );
    policy.offeredWixDepartureFor.mockImplementation(actualPolicy.offeredWixDepartureFor);

    vi.stubEnv('NEXT_PUBLIC_WIX_CLIENT_ID', 'visitor-client-id');
    vi.stubEnv('WIX_CLIENT_ID', 'managed-client-id');
    vi.stubEnv('WIX_CLIENT_SECRET', 'managed-client-secret');
    vi.stubEnv('WIX_CLIENT_INSTANCE_ID', 'managed-instance-id');

    const promoServiceId = wixServiceIdFor('pkg-promo-45')!;
    const captain60ServiceId = wixServiceIdFor('pkg-captain-60')!;
    const durationByService = new Map<string, number>([
      [wixServiceIdFor('pkg-discovery-30')!, 30],
      [promoServiceId, 45],
      [captain60ServiceId, 60],
      [wixServiceIdFor('pkg-ultimate-90')!, 90],
      [wixServiceIdFor('pkg-grand-120')!, 120],
    ]);

    const pad = (n: number) => String(n).padStart(2, '0');
    const makeRawDaySlots = (date: string, duration: number) => {
      const slots = [];
      for (let start = 9 * 60; start + duration <= 22 * 60; start += 15) {
        const end = start + duration;
        slots.push({
          localStartDate: `${date}T${pad(Math.floor(start / 60))}:${pad(start % 60)}:00`,
          localEndDate: `${date}T${pad(Math.floor(end / 60))}:${pad(end % 60)}:00`,
          bookable: true,
        });
      }
      return slots;
    };

    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
        const url = String(input);
        if (url.includes('/oauth2/token')) {
          return Response.json({ access_token: 'wix-tok', refresh_token: 'wix-ref', expires_in: 14400 });
        }
        if (url.includes('/bookings-reader/v2/extended-bookings/query')) {
          return Response.json({ extendedBookings: [], pagingMetadata: { hasNext: false } });
        }
        if (url.includes('/service-availability/v2/time-slots')) {
          const body = JSON.parse(String(init?.body ?? '{}')) as {
            serviceId?: string;
            fromLocalDate?: string;
          };
          const date = (body.fromLocalDate ?? '').slice(0, 10);
          const duration = durationByService.get(body.serviceId ?? '') ?? 60;
          return Response.json({
            timeSlots: makeRawDaySlots(date, duration),
            timeZone: 'Asia/Jerusalem',
          });
        }
        return new Response(`Unexpected URL: ${url}`, { status: 404 });
      })
    );

    // 1. pkg-promo-45 on Wednesday (2026-11-11, non-promo day) at 10:00 IST (08:00Z) -> rejected
    await expect(
      calculateWixBookingPrice(
        {
          bookedEntity: {
            slot: {
              serviceId: promoServiceId,
              startDate: '2026-11-11T08:00:00.000Z',
              endDate: '2026-11-11T08:45:00.000Z',
            },
          },
        },
        { config: CONFIG, now: NOW }
      )
    ).resolves.toEqual({ ok: false, code: 'off-grid-departure' });

    // 2. pkg-promo-45 on Tuesday (2026-11-10) before 10:00 (09:00 IST = 07:00Z) and after 18:00 (18:15 IST = 16:15Z) -> rejected
    await expect(
      calculateWixBookingPrice(
        {
          bookedEntity: {
            slot: {
              serviceId: promoServiceId,
              startDate: '2026-11-10T07:00:00.000Z',
              endDate: '2026-11-10T07:45:00.000Z',
            },
          },
        },
        { config: CONFIG, now: NOW }
      )
    ).resolves.toEqual({ ok: false, code: 'off-grid-departure' });

    await expect(
      calculateWixBookingPrice(
        {
          bookedEntity: {
            slot: {
              serviceId: promoServiceId,
              startDate: '2026-11-10T16:15:00.000Z',
              endDate: '2026-11-10T17:00:00.000Z',
            },
          },
        },
        { config: CONFIG, now: NOW }
      )
    ).resolves.toEqual({ ok: false, code: 'off-grid-departure' });

    // 3. pkg-promo-45 on Tuesday (2026-11-10) at 10:00 IST (08:00Z, inside window and on-grid) -> accepted at ₪490
    await expect(
      calculateWixBookingPrice(
        {
          bookedEntity: {
            slot: {
              serviceId: promoServiceId,
              startDate: '2026-11-10T08:00:00.000Z',
              endDate: '2026-11-10T08:45:00.000Z',
            },
          },
        },
        { config: CONFIG, now: NOW }
      )
    ).resolves.toMatchObject({ ok: true, calculatedPrice: 490, birthdayApplied: false });

    // 4. Unconfirmed off-grid start for pkg-captain-60 on Tuesday at 09:15 IST (07:15Z; grid is 09:00, 10:15, ...) -> rejected
    await expect(
      calculateWixBookingPrice(
        {
          bookedEntity: {
            slot: {
              serviceId: captain60ServiceId,
              startDate: '2026-11-10T07:15:00.000Z',
              endDate: '2026-11-10T08:15:00.000Z',
            },
          },
        },
        { config: CONFIG, now: NOW }
      )
    ).resolves.toEqual({ ok: false, code: 'off-grid-departure' });

    // 5. On-grid start for pkg-captain-60 on Tuesday at 09:00 IST (07:00Z) -> accepted at ₪690
    await expect(
      calculateWixBookingPrice(
        {
          bookedEntity: {
            slot: {
              serviceId: captain60ServiceId,
              startDate: '2026-11-10T07:00:00.000Z',
              endDate: '2026-11-10T08:00:00.000Z',
            },
          },
        },
        { config: CONFIG, now: NOW }
      )
    ).resolves.toMatchObject({ ok: true, calculatedPrice: 690, birthdayApplied: false });
  });

  it('Audit #1: prices a replayed loyalty holdId on a second booking at standard price while allowing re-pricing the same booking or after cancel', async () => {
    vi.stubEnv('WIX_CLIENT_ID', 'managed-client-id');
    vi.stubEnv('WIX_CLIENT_SECRET', 'managed-client-secret');
    vi.stubEnv('WIX_CLIENT_INSTANCE_ID', 'managed-instance-id');

    const captain60ServiceId = wixServiceIdFor('pkg-captain-60')!;
    const token = await issuePromotionClaim({
      promoKind: 'loyalty',
      packageId: 'pkg-captain-60',
      serviceId: captain60ServiceId,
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
        if (url.endsWith('/oauth2/token')) {
          return new Response(JSON.stringify({ access_token: 'tok-replay', expires_in: 3600 }), { status: 200 });
        }
        if (url.includes('/extended-bookings/query')) {
          capturedFilters.push((JSON.parse(String(init?.body ?? '{}')) as { query?: { filter?: unknown } }).query?.filter);
          return new Response(
            JSON.stringify({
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
            }),
            { status: 200 }
          );
        }
        throw new Error(`Unexpected URL: ${url}`);
      })
    );

    const baseBooking = {
      bookedEntity: { slot: { serviceId: captain60ServiceId, startDate: '2026-11-15T09:00:00.000Z' } },
      additionalFields: [{ id: CONFIG.claimFieldId, value: token }],
      contactDetails: PILOT_CONTACT,
    };

    // Replaying the same holdId on a DIFFERENT booking (bk-second-2) -> standard price ₪690 (discountApplied: false)
    await expect(
      calculateWixBookingPrice({ ...baseBooking, id: 'bk-second-2' }, { config: CONFIG, now: NOW })
    ).resolves.toEqual({
      ok: true,
      calculatedPrice: 690,
      birthdayApplied: false,
      discountApplied: false,
      discountPercent: 0,
      promoKind: 'loyalty',
    });
    expect(JSON.stringify(capturedFilters[0])).toContain('"CONFIRMED","PENDING"');

    // A PENDING peer booking also blocks replay (₪690)
    existingStatus = 'PENDING';
    await expect(
      calculateWixBookingPrice({ ...baseBooking, id: 'bk-second-2' }, { config: CONFIG, now: NOW })
    ).resolves.toMatchObject({ ok: true, calculatedPrice: 690, discountApplied: false });

    // Finding #2: an unpaid CREATED draft peer booking must NOT block retrying/editing on bk-second-2 (₪490)
    existingStatus = 'CREATED';
    await expect(
      calculateWixBookingPrice({ ...baseBooking, id: 'bk-second-2' }, { config: CONFIG, now: NOW })
    ).resolves.toMatchObject({
      ok: true,
      calculatedPrice: 490,
      discountApplied: true,
      discountIls: 200,
    });

    // Re-pricing the SAME CONFIRMED booking (bk-first-1) -> discount still applies (₪490)
    existingStatus = 'CONFIRMED';
    await expect(
      calculateWixBookingPrice({ ...baseBooking, id: 'bk-first-1' }, { config: CONFIG, now: NOW })
    ).resolves.toMatchObject({
      ok: true,
      calculatedPrice: 490,
      discountApplied: true,
      discountIls: 200,
    });

    // If the earlier booking was CANCELED -> second booking may use the holdId (₪490)
    existingStatus = 'CANCELED';
    await expect(
      calculateWixBookingPrice({ ...baseBooking, id: 'bk-second-2' }, { config: CONFIG, now: NOW })
    ).resolves.toMatchObject({
      ok: true,
      calculatedPrice: 490,
      discountApplied: true,
      discountIls: 200,
    });
  });
});
