import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { MemberLedgerList, stripInternalLedgerTags } from '@/components/crew-club/MemberLedgerList';
import type { Language } from '@/lib/i18n/translations';
import { clearWixLoyaltyClaimCache, requestWixLoyaltyPricingClaim } from '@/lib/booking/client/wix-loyalty-claim';
import { resolveReferralClaim409Message } from '@/components/crew-club/WingmanFriendClaimCard';
import { loadCrewClubPhase2Copy } from '@/lib/loyalty/load-phase2-copy';
import { CREW_CLUB_PHASE2_COPY_EN } from '@/lib/loyalty/phase2-copy/en';
import { CREW_CLUB_PHASE2_COPY_HE } from '@/lib/loyalty/phase2-copy/he';
import {
  WELCOME_JUMPSEAT_MIN_ORDER_ILS,
  WINGMAN_ANNUAL_CAP,
  WINGMAN_FRIEND_PROMO_ILS,
  WINGMAN_REFERRAL_MIN_DURATION_MINUTES,
  WINGMAN_REFERRER_GIFTCARD_ILS,
} from '@/lib/loyalty/loyalty-rules';
import { birthdayClaimIdentityKeys } from '@/lib/wix/birthday-claim-identity';
import {
  issuePromotionClaim,
  verifyPromotionClaim,
  verifyPromotionClaimForSettlement,
} from '@/lib/wix/birthday-pricing-claim';
import {
  calculateWixBookingPrice,
  issueWixLoyaltyPricingClaimToken,
  type WixBirthdayPricingProviderConfig,
} from '@/lib/wix/birthday-pricing-server';
import { wixDepartureFromStartDate } from '@/lib/wix/booking-grid-policy';
import { wixServiceIdFor, WIX_ADDON_PRODUCT_IDS } from '@/lib/wix/catalog';
import { WIX_NATIVE_ADDON_ENTRIES } from '@/lib/wix/native-addons';
import {
  issueWingmanReferrerGiftCard,
  queryWixGiftCardsSince,
  sendWixGiftCardEmail,
  WixGiftCardIssueError,
} from '@/lib/wix/gift-card-issuer';
import {
  getOrCreateWixReferringCustomer,
  lookupWixReferringCustomerByCode,
  WixReferralProgramError,
} from '@/lib/wix/wix-referral-program';
import {
  getWixLoyaltyReferralSecret,
  WIX_LOYALTY_REFERRAL_SECRET_ENV,
} from '@/lib/wix/loyalty-config';
import { runWixLoyaltyHealthCheck } from '@/lib/wix/loyalty-health';
import {
  claimWingmanFriendCoupon,
  getMemberWingmanReferralStatus,
  resetWingmanReferralReadCacheForTests,
  settleEligibleWingmanReferrals,
  WingmanReferralError,
} from '@/lib/wix/loyalty-referral';
import { sendWingmanGiftCardEmail } from '@/lib/wix/loyalty-referral-email';
import {
  issueWingmanReferralCode,
  verifyWingmanReferralCode,
  WINGMAN_REFERRAL_CODE_PREFIX,
} from '@/lib/wix/loyalty-referral-token';
import {
  callManagedWixReferralApi,
  extractReferrerContactId,
  fetchWixReferralContact,
  phoneDigitVariants,
  queryUsedWingmanCouponIds,
  searchPaidWixOrders,
  searchUsedWingmanPaidOrders,
} from '@/lib/wix/loyalty-referral-wix';
import { reverseOrderLoyalty } from '@/lib/wix/loyalty-settlement';
import type { WixOrderWebhookEvent } from '@/lib/wix/loyalty-webhooks';
import { resetManagedWixAppAuthForTests } from '@/lib/wix/managed-app-auth';

const policy = vi.hoisted(() => ({ offeredWixDepartureFor: vi.fn() }));
vi.mock('@/lib/wix/booking-grid-policy', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/wix/booking-grid-policy')>()),
  offeredWixDepartureFor: policy.offeredWixDepartureFor,
}));

const MANAGED_APP_ENV = {
  WIX_CLIENT_ID: 'managed-client-id',
  WIX_CLIENT_SECRET: 'managed-client-secret',
  WIX_CLIENT_INSTANCE_ID: 'managed-instance-id',
};

const REFERRAL_SECRET = 'wingman-referral-hmac-secret-at-least-thirty-two-bytes-long';
const OTHER_SECRET = 'different-wingman-referral-secret-at-least-thirty-two-bytes';
const CLAIM_FIELD_ID = '11111111-2222-4333-8444-555555555555';
const CONFIG: WixBirthdayPricingProviderConfig = {
  claimFieldId: CLAIM_FIELD_ID,
  claimSecret: REFERRAL_SECRET,
  providerAppId: '66666666-7777-4888-9999-aaaaaaaaaaaa',
  providerPublicKey: '-----BEGIN PUBLIC KEY-----\nphase2-unit-key\n-----END PUBLIC KEY-----',
};
const NOW = new Date('2026-11-15T12:00:00.000Z');
const PILOT_CONTACT = {
  email: 'captain@example.com',
  phone: '+972501234567',
};

const DISCOVERY_30_SERVICE_ID = wixServiceIdFor('pkg-discovery-30')!;
const PROMO_45_SERVICE_ID = wixServiceIdFor('pkg-promo-45')!;
const CAPTAIN_60_SERVICE_ID = wixServiceIdFor('pkg-captain-60')!;
const ULTIMATE_90_SERVICE_ID = wixServiceIdFor('pkg-ultimate-90')!;

function stubManagedAppEnv() {
  for (const [k, v] of Object.entries(MANAGED_APP_ENV)) vi.stubEnv(k, v);
}

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' },
  });
}

function encodeBase64UrlString(value: string): string {
  return Buffer.from(value, 'utf8')
    .toString('base64')
    .replaceAll('+', '-')
    .replaceAll('/', '_')
    .replaceAll('=', '');
}

async function signRawHmac(encodedPayload: string, secret: string): Promise<string> {
  const key = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );
  const sig = new Uint8Array(await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(encodedPayload)));
  return Buffer.from(sig).toString('base64').replaceAll('+', '-').replaceAll('/', '_').replaceAll('=', '');
}

async function signRawClaimPayload(payload: Record<string, unknown>, secret: string): Promise<string> {
  const encoded = encodeBase64UrlString(JSON.stringify(payload));
  const sig = await signRawHmac(encoded, secret);
  return `${encoded}.${sig}`;
}

function collectStrings(value: unknown, path = ''): Array<[string, string]> {
  if (typeof value === 'string') return [[path, value]];
  if (Array.isArray(value)) return value.flatMap((child, idx) => collectStrings(child, `${path}[${idx}]`));
  if (value !== null && typeof value === 'object') {
    return Object.entries(value).flatMap(([k, v]) => collectStrings(v, path ? `${path}.${k}` : k));
  }
  return [];
}

beforeEach(() => {
  clearWixLoyaltyClaimCache();
  resetManagedWixAppAuthForTests();
  policy.offeredWixDepartureFor.mockReset();
  policy.offeredWixDepartureFor.mockImplementation(async (_packageId: string, startDate: string | undefined) =>
    wixDepartureFromStartDate(startDate)
  );
});

afterEach(() => {
  clearWixLoyaltyClaimCache();
  resetManagedWixAppAuthForTests();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('lib/wix/loyalty-referral-token', () => {
  it('roundtrips issueWingmanReferralCode and verifyWingmanReferralCode with trimmed IDs', async () => {
    const code = await issueWingmanReferralCode({
      contactId: '  contact-ref-1  ',
      memberId: '  member-ref-1  ',
      secret: REFERRAL_SECRET,
    });
    expect(code.startsWith(WINGMAN_REFERRAL_CODE_PREFIX)).toBe(true);

    const verified = await verifyWingmanReferralCode(`  ${code}  `, REFERRAL_SECRET);
    expect(verified).toEqual({
      contactId: 'contact-ref-1',
      memberId: 'member-ref-1',
    });
  });

  it('rejects short signing secrets (<32 bytes) on both issue and verify', async () => {
    await expect(
      issueWingmanReferralCode({ contactId: 'c1', memberId: 'm1', secret: 'too-short-secret' })
    ).rejects.toThrow(/at least 32 UTF-8 bytes/i);

    const valid = await issueWingmanReferralCode({
      contactId: 'c1',
      memberId: 'm1',
      secret: REFERRAL_SECRET,
    });
    expect(await verifyWingmanReferralCode(valid, 'short')).toBeNull();
  });

  it('rejects wrong secret, tampered payload/signature, malformed prefix, bad structure, and invalid JSON/schema', async () => {
    const valid = await issueWingmanReferralCode({
      contactId: 'contact-1',
      memberId: 'member-1',
      secret: REFERRAL_SECRET,
    });

    // Wrong secret
    expect(await verifyWingmanReferralCode(valid, OTHER_SECRET)).toBeNull();

    // Tampered signature byte (flip first character of signature, not trailing base64 padding bits)
    const tokenBody = valid.slice(WINGMAN_REFERRAL_CODE_PREFIX.length);
    const [payloadB64, sigB64] = tokenBody.split('.');
    const flippedSigFirst = sigB64[0] === 'A' ? 'B' : 'A';
    expect(
      await verifyWingmanReferralCode(
        `${WINGMAN_REFERRAL_CODE_PREFIX}${payloadB64}.${flippedSigFirst}${sigB64.slice(1)}`,
        REFERRAL_SECRET
      )
    ).toBeNull();

    // Tampered payload with original signature
    const alteredPayload = encodeBase64UrlString(JSON.stringify({ v: 1, c: 'victim-contact', m: 'member-1' }));
    expect(await verifyWingmanReferralCode(`${WINGMAN_REFERRAL_CODE_PREFIX}${alteredPayload}.${sigB64}`, REFERRAL_SECRET)).toBeNull();

    // Malformed prefix & token parts
    expect(await verifyWingmanReferralCode('WRONG-PREFIX-abc.def', REFERRAL_SECRET)).toBeNull();
    expect(await verifyWingmanReferralCode(`${WINGMAN_REFERRAL_CODE_PREFIX}no-dot-here`, REFERRAL_SECRET)).toBeNull();
    expect(await verifyWingmanReferralCode(`${WINGMAN_REFERRAL_CODE_PREFIX}${payloadB64}.${sigB64}.extra`, REFERRAL_SECRET)).toBeNull();
    expect(await verifyWingmanReferralCode(`${WINGMAN_REFERRAL_CODE_PREFIX}bad+char.${sigB64}`, REFERRAL_SECRET)).toBeNull();
    expect(await verifyWingmanReferralCode(`${WINGMAN_REFERRAL_CODE_PREFIX}a.${sigB64}`, REFERRAL_SECRET)).toBeNull(); // invalid base64 length (4n+1)

    // Properly signed non-JSON payload
    const badJsonEncoded = encodeBase64UrlString('not-json{');
    const badJsonSig = await signRawHmac(badJsonEncoded, REFERRAL_SECRET);
    expect(await verifyWingmanReferralCode(`${WINGMAN_REFERRAL_CODE_PREFIX}${badJsonEncoded}.${badJsonSig}`, REFERRAL_SECRET)).toBeNull();

    // Properly signed JSON failing strict schema (v: 2 or unknown field)
    const badSchemaEncoded = encodeBase64UrlString(JSON.stringify({ v: 2, c: 'c1', m: 'm1' }));
    const badSchemaSig = await signRawHmac(badSchemaEncoded, REFERRAL_SECRET);
    expect(await verifyWingmanReferralCode(`${WINGMAN_REFERRAL_CODE_PREFIX}${badSchemaEncoded}.${badSchemaSig}`, REFERRAL_SECRET)).toBeNull();
  });
});

describe('lib/wix/loyalty-config (getWixLoyaltyReferralSecret)', () => {
  it('prefers dedicated WIX_LOYALTY_REFERRAL_SECRET over WIX_BIRTHDAY_CLAIM_SECRET', () => {
    vi.stubEnv(WIX_LOYALTY_REFERRAL_SECRET_ENV, `  ${REFERRAL_SECRET}  `);
    vi.stubEnv('WIX_BIRTHDAY_CLAIM_SECRET', OTHER_SECRET);
    expect(getWixLoyaltyReferralSecret()).toBe(REFERRAL_SECRET);
  });

  it('falls back to WIX_BIRTHDAY_CLAIM_SECRET when dedicated var is unset or whitespace', () => {
    vi.stubEnv(WIX_LOYALTY_REFERRAL_SECRET_ENV, '   ');
    vi.stubEnv('WIX_BIRTHDAY_CLAIM_SECRET', `  ${OTHER_SECRET}  `);
    expect(getWixLoyaltyReferralSecret()).toBe(OTHER_SECRET);
  });

  it('fails closed (null) when unset or shorter than 32 UTF-8 bytes', () => {
    vi.stubEnv(WIX_LOYALTY_REFERRAL_SECRET_ENV, '');
    vi.stubEnv('WIX_BIRTHDAY_CLAIM_SECRET', '');
    expect(getWixLoyaltyReferralSecret()).toBeNull();

    vi.stubEnv(WIX_LOYALTY_REFERRAL_SECRET_ENV, 'a'.repeat(31));
    expect(getWixLoyaltyReferralSecret()).toBeNull();

    // Exactly 32 bytes succeeds
    const exact32 = 'a'.repeat(32);
    vi.stubEnv(WIX_LOYALTY_REFERRAL_SECRET_ENV, exact32);
    expect(getWixLoyaltyReferralSecret()).toBe(exact32);
  });
});

describe('lib/wix/gift-card-issuer', () => {
  it('mints a never-expiring ₪100 Gift Card with idempotencyKey referral-gc:<orderId> and retries once on 401', async () => {
    stubManagedAppEnv();
    let tokenCalls = 0;
    let createCalls = 0;
    let capturedBody: Record<string, unknown> | undefined;

    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string, init?: RequestInit) => {
        if (url.endsWith('/oauth2/token')) {
          tokenCalls += 1;
          return jsonResponse({ access_token: `tok-${tokenCalls}`, expires_in: 3600 });
        }
        if (url.endsWith('/gift-cards/v1/gift-cards')) {
          createCalls += 1;
          capturedBody = JSON.parse(String(init?.body)) as Record<string, unknown>;
          if (createCalls === 1) return jsonResponse({ message: 'expired' }, 401);
          return jsonResponse({
            giftCard: {
              id: 'gc-100',
              code: 'GC-ABCD-1234',
            },
          });
        }
        throw new Error(`Unexpected URL: ${url}`);
      })
    );

    const minted = await issueWingmanReferrerGiftCard({
      referrerContactId: ' contact-ref-1 ',
      friendOrderId: ' order-friend-42 ',
      recipientEmail: ' captain@example.com ',
      recipientName: ' Captain Dana ',
    });

    expect(minted).toEqual({
      giftCardId: 'gc-100',
      code: 'GC-ABCD-1234',
      amountIls: WINGMAN_REFERRER_GIFTCARD_ILS,
    });
    expect(tokenCalls).toBe(2);
    expect(createCalls).toBe(2);
    expect(capturedBody).toEqual({
      giftCard: {
        initialValue: { amount: '100' },
        currency: 'ILS',
        source: 'MANUAL',
        notificationInfo: {
          personalizedMessage: 'SimDream Crew Club Wingman Reward [wingman-gc:order-friend-42] [ref:contact-ref-1]',
          recipient: { email: 'captain@example.com', name: 'Captain Dana' },
        },
      },
      idempotencyKey: 'referral-gc:order-friend-42',
    });
    // Never expires: no expirationDate field on the giftCard payload
    expect((capturedBody?.giftCard as Record<string, unknown>).expirationDate).toBeUndefined();
  });

  it('validates inputs and maps missing creds, auth error, 500/502, malformed payload, and missing id/code', async () => {
    // Invalid parameters -> 400
    await expect(
      issueWingmanReferrerGiftCard({ referrerContactId: '  ', friendOrderId: 'ord-1' })
    ).rejects.toMatchObject({ name: 'WixGiftCardIssueError', status: 400 });
    await expect(
      issueWingmanReferrerGiftCard({ referrerContactId: 'c1', friendOrderId: 'ord-1', amountIls: 0 })
    ).rejects.toMatchObject({ status: 400 });
    await expect(
      issueWingmanReferrerGiftCard({ referrerContactId: 'c1', friendOrderId: 'ord-1', amountIls: 50.5 })
    ).rejects.toMatchObject({ status: 400 });

    // Missing managed credentials -> 503
    vi.stubEnv('WIX_CLIENT_ID', '');
    await expect(
      issueWingmanReferrerGiftCard({ referrerContactId: 'c1', friendOrderId: 'ord-1' })
    ).rejects.toMatchObject({ status: 503 });

    // OAuth failure -> WixManagedAppAuthError mapped
    stubManagedAppEnv();
    vi.stubGlobal('fetch', vi.fn().mockResolvedValueOnce(jsonResponse({ error: 'bad_client' }, 500)));
    await expect(
      issueWingmanReferrerGiftCard({ referrerContactId: 'c1', friendOrderId: 'ord-1' })
    ).rejects.toBeInstanceOf(WixGiftCardIssueError);

    // 500 / 502 from Gift Cards API
    resetManagedWixAppAuthForTests();
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string) => {
        if (url.endsWith('/oauth2/token')) return jsonResponse({ access_token: 'tok-err', expires_in: 3600 });
        return jsonResponse({ error: 'upstream fail' }, 502);
      })
    );
    await expect(
      issueWingmanReferrerGiftCard({ referrerContactId: 'c1', friendOrderId: 'ord-1' })
    ).rejects.toMatchObject({ status: 502 });

    // Network failure on POST -> 502
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string) => {
        if (url.endsWith('/oauth2/token')) return jsonResponse({ access_token: 'tok-net', expires_in: 3600 });
        throw new Error('ECONNRESET');
      })
    );
    await expect(
      issueWingmanReferrerGiftCard({ referrerContactId: 'c1', friendOrderId: 'ord-1' })
    ).rejects.toMatchObject({ status: 502 });

    // Malformed response JSON -> 502
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string) => {
        if (url.endsWith('/oauth2/token')) return jsonResponse({ access_token: 'tok-badjson', expires_in: 3600 });
        return new Response('not-json', { status: 200 });
      })
    );
    await expect(
      issueWingmanReferrerGiftCard({ referrerContactId: 'c1', friendOrderId: 'ord-1' })
    ).rejects.toMatchObject({ status: 502 });

    // Missing id or code -> 502
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string) => {
        if (url.endsWith('/oauth2/token')) return jsonResponse({ access_token: 'tok-noid', expires_in: 3600 });
        return jsonResponse({ giftCard: { id: 'gc-only-id' } });
      })
    );
    await expect(
      issueWingmanReferrerGiftCard({ referrerContactId: 'c1', friendOrderId: 'ord-1' })
    ).rejects.toMatchObject({ status: 502 });
  });

  it('queries Gift Cards across cursor pages, handles 401 retry, timeout (504), and HTTP error', async () => {
    stubManagedAppEnv();
    let tokenCalls = 0;
    let queryCalls = 0;

    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string, init?: RequestInit) => {
        if (url.endsWith('/oauth2/token')) {
          tokenCalls += 1;
          return jsonResponse({ access_token: `tok-q-${tokenCalls}`, expires_in: 3600 });
        }
        if (url.endsWith('/gift-cards/v1/gift-cards/query')) {
          queryCalls += 1;
          if (queryCalls === 1) return jsonResponse({ error: 'unauthorized' }, 401);
          const body = JSON.parse(String(init?.body)) as { query: { cursorPaging?: { cursor?: string } } };
          if (!body.query.cursorPaging?.cursor) {
            return jsonResponse({
              giftCards: [
                {
                  id: 'gc-1',
                  createdDate: '2026-06-01T10:00:00Z',
                  notificationInfo: {
                    personalizedMessage: 'Reward [wingman-gc:ord-1] [ref:c1]',
                    recipient: { email: 'c1@test.com' },
                  },
                },
                { id: '   ' }, // ignored
              ],
              pagingMetadata: { hasNext: true, cursors: { next: 'cursor-page-2' } },
            });
          }
          return jsonResponse({
            giftCards: [
              {
                _id: 'gc-2',
                _createdDate: '2026-07-01T10:00:00Z',
              },
            ],
            pagingMetadata: { hasNext: false },
          });
        }
        throw new Error(`Unexpected URL: ${url}`);
      })
    );

    const cards = await queryWixGiftCardsSince('2026-01-01T00:00:00.000Z');
    expect(tokenCalls).toBe(2);
    expect(cards).toEqual([
      {
        id: 'gc-1',
        createdDate: '2026-06-01T10:00:00Z',
        recipientEmail: 'c1@test.com',
        personalizedMessage: 'Reward [wingman-gc:ord-1] [ref:c1]',
      },
      {
        id: 'gc-2',
        createdDate: '2026-07-01T10:00:00Z',
      },
    ]);

    // TimeoutError -> 504
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string) => {
        if (url.endsWith('/oauth2/token')) return jsonResponse({ access_token: 'tok-to', expires_in: 3600 });
        throw new DOMException('timed out', 'TimeoutError');
      })
    );
    await expect(queryWixGiftCardsSince('2026-01-01T00:00:00.000Z')).rejects.toMatchObject({ status: 504 });

    // Non-ok status -> WixGiftCardIssueError
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string) => {
        if (url.endsWith('/oauth2/token')) return jsonResponse({ access_token: 'tok-500', expires_in: 3600 });
        return jsonResponse({ error: 'boom' }, 500);
      })
    );
    await expect(queryWixGiftCardsSince('2026-01-01T00:00:00.000Z')).rejects.toMatchObject({ status: 500 });
  });
});

describe('lib/wix/loyalty-referral-wix helpers', () => {
  it('generates Israeli local and E.164 phone digit variants', () => {
    expect(phoneDigitVariants('')).toEqual([]);
    expect(phoneDigitVariants('---')).toEqual([]);
    expect(phoneDigitVariants('050-123-4567')).toEqual(['0501234567', '972501234567']);
    expect(phoneDigitVariants('+972 50-123-4567')).toEqual(['972501234567', '0501234567']);
    expect(phoneDigitVariants('03-5551234')).toEqual(['035551234', '97235551234']);
    expect(phoneDigitVariants('+1 (415) 555-0199')).toEqual(['14155550199']);
  });

  it('handles callManagedWixReferralApi auth/timeout/network/401-retry and fetchWixReferralContact edge cases', async () => {
    const mkErr = (status: number, msg: string) => new WingmanReferralError('upstream', status, msg);

    // Missing credentials
    vi.stubEnv('WIX_CLIENT_ID', '');
    await expect(callManagedWixReferralApi('https://www.wixapis.com/x', 'GET', undefined, true, mkErr)).rejects.toMatchObject({
      status: 503,
    });

    // OAuth failure
    stubManagedAppEnv();
    vi.stubGlobal('fetch', vi.fn().mockResolvedValueOnce(jsonResponse({ error: 'nope' }, 502)));
    await expect(callManagedWixReferralApi('https://www.wixapis.com/x', 'GET', undefined, true, mkErr)).rejects.toMatchObject({
      code: 'upstream',
    });

    // Timeout -> 504
    resetManagedWixAppAuthForTests();
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string) => {
        if (url.endsWith('/oauth2/token')) return jsonResponse({ access_token: 'tok-r', expires_in: 3600 });
        throw new DOMException('timeout', 'TimeoutError');
      })
    );
    await expect(callManagedWixReferralApi('https://www.wixapis.com/x', 'GET', undefined, true, mkErr)).rejects.toMatchObject({
      status: 504,
    });

    // Network error -> 502
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string) => {
        if (url.endsWith('/oauth2/token')) return jsonResponse({ access_token: 'tok-r', expires_in: 3600 });
        throw new Error('socket hang up');
      })
    );
    await expect(callManagedWixReferralApi('https://www.wixapis.com/x', 'GET', undefined, true, mkErr)).rejects.toMatchObject({
      status: 502,
    });

    // fetchWixReferralContact: 404 -> null, empty contact -> null, 500 -> error, full contact -> normalized emails/phones/name
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string) => {
        if (url.endsWith('/oauth2/token')) return jsonResponse({ access_token: 'tok-c', expires_in: 3600 });
        if (url.endsWith('/contacts/c-404')) return jsonResponse({}, 404);
        if (url.endsWith('/contacts/c-empty')) return jsonResponse({});
        if (url.endsWith('/contacts/c-500')) return jsonResponse({ error: 'down' }, 500);
        if (url.endsWith('/contacts/c-ok')) {
          return jsonResponse({
            contact: {
              primaryEmail: { email: '  Pilot@Example.COM ' },
              primaryInfo: { phone: '050-123-4567' },
              info: {
                name: { first: 'Dana', last: 'Cohen' },
                emails: { items: [{ email: 'alt@example.com' }] },
                phones: { items: [{ e164Phone: '+972521112222', phone: '052-111-2222' }] },
              },
            },
          });
        }
        throw new Error(`Unexpected URL: ${url}`);
      })
    );

    expect(await fetchWixReferralContact('c-404', mkErr)).toBeNull();
    expect(await fetchWixReferralContact('c-empty', mkErr)).toBeNull();
    await expect(fetchWixReferralContact('c-500', mkErr)).rejects.toMatchObject({ status: 500 });
    expect(await fetchWixReferralContact('c-ok', mkErr)).toEqual({
      emails: ['pilot@example.com', 'alt@example.com'],
      phones: ['0501234567', '972501234567', '972521112222', '0521112222'],
      primaryEmail: 'Pilot@Example.COM',
      fullName: 'Dana Cohen',
    });
  });

  it('paginates searchPaidWixOrders and throws on non-ok HTTP status', async () => {
    stubManagedAppEnv();
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string, init?: RequestInit) => {
        if (url.endsWith('/oauth2/token')) return jsonResponse({ access_token: 'tok-ord', expires_in: 3600 });
        if (url.endsWith('/ecom/v1/orders/search')) {
          const body = JSON.parse(String(init?.body)) as { search: { cursorPaging?: { cursor?: string } } };
          if (!body.search.cursorPaging?.cursor) {
            return jsonResponse({
              orders: [{ id: 'ord-1', paymentStatus: 'PAID' }],
              metadata: { hasNext: true, cursors: { next: 'next-2' } },
            });
          }
          return jsonResponse({
            orders: [{ id: 'ord-2', paymentStatus: 'PAID' }],
            pagingMetadata: { hasNext: false },
          });
        }
        throw new Error(`Unexpected URL: ${url}`);
      })
    );
    const mkErr = (status: number, msg: string) => new WingmanReferralError('upstream', status, msg);
    const orders = await searchPaidWixOrders(mkErr, 5);
    expect(orders.map((o) => o.id)).toEqual(['ord-1', 'ord-2']);

    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string) => {
        if (url.endsWith('/oauth2/token')) return jsonResponse({ access_token: 'tok-ord', expires_in: 3600 });
        return jsonResponse({ error: 'bad' }, 503);
      })
    );
    await expect(searchPaidWixOrders(mkErr)).rejects.toMatchObject({ status: 503 });
  });
});

describe('lib/wix/loyalty-referral (getMemberWingmanReferralStatus)', () => {
  it('stays locked when member has 0 flights and 0 earned credits', async () => {
    stubManagedAppEnv();
    vi.stubEnv(WIX_LOYALTY_REFERRAL_SECRET_ENV, REFERRAL_SECRET);
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string) => {
        if (url.endsWith('/oauth2/token')) return jsonResponse({ access_token: 'tok-s1', expires_in: 3600 });
        if (url.endsWith('/loyalty-accounts/v1/accounts/query')) return jsonResponse({ loyaltyAccounts: [] });
        throw new Error(`Unexpected URL: ${url}`);
      })
    );

    const status = await getMemberWingmanReferralStatus({
      memberId: 'mem-new',
      contactId: 'contact-new',
      now: NOW,
    });
    expect(status).toEqual({
      unlocked: false,
      referralCode: null,
      annualRewardedCount: 0,
      pendingCount: 0,
      annualCap: WINGMAN_ANNUAL_CAP,
      friendDiscountIls: WINGMAN_FRIEND_PROMO_ILS,
      referrerGiftCardIls: WINGMAN_REFERRER_GIFTCARD_ILS,
      minFlightMinutes: WINGMAN_REFERRAL_MIN_DURATION_MINUTES,
    });
  });

  it('unlocks after >= 1 completed flight or earned credits and counts current-year Wingman rewards', async () => {
    stubManagedAppEnv();
    vi.stubEnv(WIX_LOYALTY_REFERRAL_SECRET_ENV, REFERRAL_SECRET);
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string) => {
        if (url.endsWith('/oauth2/token')) return jsonResponse({ access_token: 'tok-s2', expires_in: 3600 });
        if (url.endsWith('/loyalty-accounts/v1/accounts/query')) {
          return jsonResponse({
            loyaltyAccounts: [
              { id: 'acc-vet', contactId: 'contact-vet', points: { balance: 120, earned: 180 } },
            ],
          });
        }
        if (url.endsWith('/loyalty-transactions/v1/loyalty-transactions/query')) {
          return jsonResponse({
            loyaltyTransactions: [
              { id: 't1', transactionType: 'EARN', amount: 60, description: 'Crew Club flight earn [order:o1]', createdDate: '2026-09-01T10:00:00Z' },
              { id: 't2', transactionType: 'ADJUST', amount: 0, description: 'Wingman Reward [wingman-gc:ord-a]', createdDate: '2026-05-01T10:00:00Z' },
              { id: 't3', transactionType: 'ADJUST', amount: 0, description: 'Wingman Reward [wingman-gc:ord-b]', createdDate: '2026-08-01T10:00:00Z' },
              { id: 't4', transactionType: 'ADJUST', amount: 0, description: 'Wingman Reward [wingman-gc:ord-old]', createdDate: '2025-12-31T23:00:00Z' },
            ],
          });
        }
        if (url.endsWith('/gift-cards/v1/gift-cards/query')) {
          return jsonResponse({ giftCards: [], pagingMetadata: { hasNext: false } });
        }
        if (url.endsWith('/ecom/v1/orders/search')) {
          return jsonResponse({ orders: [], metadata: { hasNext: false } });
        }
        throw new Error(`Unexpected URL: ${url}`);
      })
    );

    const status = await getMemberWingmanReferralStatus({
      memberId: 'mem-vet',
      contactId: 'contact-vet',
      now: NOW,
    });
    expect(status.unlocked).toBe(true);
    expect(status.annualRewardedCount).toBe(2);
    expect(status.pendingCount).toBe(0);
    expect(status.referralCode).toBeTruthy();
    expect(await verifyWingmanReferralCode(status.referralCode!, REFERRAL_SECRET)).toEqual({
      contactId: 'contact-vet',
      memberId: 'mem-vet',
    });

    // Unlocked but missing referral secret -> referralCode stays null
    vi.stubEnv(WIX_LOYALTY_REFERRAL_SECRET_ENV, '');
    vi.stubEnv('WIX_BIRTHDAY_CLAIM_SECRET', '');
    const noSecret = await getMemberWingmanReferralStatus({
      memberId: 'mem-vet',
      contactId: 'contact-vet',
      now: NOW,
    });
    expect(noSecret.unlocked).toBe(true);
    expect(noSecret.referralCode).toBeNull();
  });

  it('aggregates annualRewardedCount from Wix Gift Cards V1 [ref:<contactId>] and computes pendingCount for unsettled paid Wingman orders', async () => {
    stubManagedAppEnv();
    vi.stubEnv(WIX_LOYALTY_REFERRAL_SECRET_ENV, REFERRAL_SECRET);
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string) => {
        if (url.endsWith('/oauth2/token')) return jsonResponse({ access_token: 'tok-s3', expires_in: 3600 });
        if (url.endsWith('/loyalty-accounts/v1/accounts/query')) {
          return jsonResponse({
            loyaltyAccounts: [
              { id: 'acc-vet', contactId: 'contact-vet', points: { balance: 120, earned: 180 } },
            ],
          });
        }
        if (url.endsWith('/loyalty-transactions/v1/loyalty-transactions/query')) {
          return jsonResponse({
            loyaltyTransactions: [
              { id: 't1', transactionType: 'EARN', amount: 60, description: 'Crew Club flight earn [order:o1]', createdDate: '2026-09-01T10:00:00Z' },
              { id: 't2', transactionType: 'ADJUST', amount: 0, description: 'Wingman Reward [wingman-gc:ord-settled-tx]', createdDate: '2026-09-10T10:00:00Z' },
            ],
          });
        }
        if (url.endsWith('/gift-cards/v1/gift-cards/query')) {
          return jsonResponse({
            giftCards: [
              {
                id: 'gc-1',
                createdDate: '2026-06-01T10:00:00Z',
                notificationInfo: { personalizedMessage: 'Reward [wingman-gc:ord-settled-1] [ref:contact-vet]' },
              },
              {
                id: 'gc-2',
                createdDate: '2026-07-01T10:00:00Z',
                notificationInfo: { personalizedMessage: 'Reward [wingman-gc:ord-settled-2] [ref:CONTACT-VET]' },
              },
              {
                id: 'gc-other',
                createdDate: '2026-07-01T10:00:00Z',
                notificationInfo: { personalizedMessage: 'Reward [wingman-gc:ord-other] [ref:contact-someone-else]' },
              },
              { id: 'gc-plain', createdDate: '2026-07-02T10:00:00Z' },
            ],
            pagingMetadata: { hasNext: false },
          });
        }
        if (url.endsWith('/stores/v2/coupons/query')) {
          return jsonResponse({ coupons: [{ id: 'cpn-vet-used', numberOfUsages: 1 }], totalResults: 1 });
        }
        if (url.endsWith('/ecom/v1/orders/search')) {
          return jsonResponse({
            orders: [
              // Already settled via Gift Card -> NOT pending
              {
                id: 'ord-settled-1',
                status: 'APPROVED',
                paymentStatus: 'PAID',
                buyerInfo: { contactId: 'friend-0' },
                coupon: { name: 'Wingman ref:contact-vet' },
                lineItems: [{ serviceId: CAPTAIN_60_SERVICE_ID }],
              },
              // Already settled via loyalty transaction -> NOT pending
              {
                id: 'ord-settled-tx',
                status: 'APPROVED',
                paymentStatus: 'PAID',
                buyerInfo: { contactId: 'friend-tx' },
                coupon: { name: 'Wingman ref:contact-vet' },
                lineItems: [{ serviceId: CAPTAIN_60_SERVICE_ID }],
              },
              // Unsettled paid 60m order -> PENDING #1
              {
                id: 'ord-pending-1',
                status: 'APPROVED',
                paymentStatus: 'PAID',
                buyerInfo: { contactId: 'friend-1' },
                coupon: { name: 'Wingman ref:contact-vet' },
                lineItems: [{ serviceId: CAPTAIN_60_SERVICE_ID }],
              },
              // Duplicate order id -> deduplicated
              {
                id: 'ord-pending-1',
                status: 'APPROVED',
                paymentStatus: 'PAID',
                buyerInfo: { contactId: 'friend-1' },
                coupon: { name: 'Wingman ref:contact-vet' },
                lineItems: [{ serviceId: CAPTAIN_60_SERVICE_ID }],
              },
              // Unsettled paid 90m order via appliedDiscounts -> PENDING #2
              {
                _id: 'ord-pending-2',
                status: 'APPROVED',
                paymentStatus: 'PAID',
                buyerInfo: { contactId: 'friend-2' },
                appliedDiscounts: [{ coupon: { name: 'Wingman ref:contact-vet' } }],
                lineItems: [{ serviceId: ULTIMATE_90_SERVICE_ID }],
              },
              // Ineligible: canceled, unpaid, <60m, self-referral, other referrer
              {
                id: 'ord-canceled',
                status: 'CANCELED',
                paymentStatus: 'PAID',
                buyerInfo: { contactId: 'friend-3' },
                coupon: { name: 'Wingman ref:contact-vet' },
                lineItems: [{ serviceId: CAPTAIN_60_SERVICE_ID }],
              },
              {
                id: 'ord-unpaid',
                status: 'APPROVED',
                paymentStatus: 'NOT_PAID',
                buyerInfo: { contactId: 'friend-4' },
                coupon: { name: 'Wingman ref:contact-vet' },
                lineItems: [{ serviceId: CAPTAIN_60_SERVICE_ID }],
              },
              {
                id: 'ord-30m',
                status: 'APPROVED',
                paymentStatus: 'PAID',
                buyerInfo: { contactId: 'friend-5' },
                coupon: { name: 'Wingman ref:contact-vet' },
                lineItems: [{ serviceId: DISCOVERY_30_SERVICE_ID }],
              },
              {
                id: 'ord-self',
                status: 'APPROVED',
                paymentStatus: 'PAID',
                buyerInfo: { contactId: 'contact-vet' },
                coupon: { name: 'Wingman ref:contact-vet' },
                lineItems: [{ serviceId: CAPTAIN_60_SERVICE_ID }],
              },
              {
                id: 'ord-other-ref',
                status: 'APPROVED',
                paymentStatus: 'PAID',
                buyerInfo: { contactId: 'friend-6' },
                coupon: { name: 'Wingman ref:contact-other' },
                lineItems: [{ serviceId: CAPTAIN_60_SERVICE_ID }],
              },
            ],
            metadata: { hasNext: false },
          });
        }
        throw new Error(`Unexpected URL: ${url}`);
      })
    );

    const status = await getMemberWingmanReferralStatus({
      memberId: 'mem-vet',
      contactId: 'contact-vet',
      now: NOW,
    });
    expect(status.unlocked).toBe(true);
    expect(status.annualRewardedCount).toBe(2);
    expect(status.pendingCount).toBe(2);
  });

  it('gracefully falls back to 0 when Wix Gift Cards or Orders queries fail', async () => {
    stubManagedAppEnv();
    vi.stubEnv(WIX_LOYALTY_REFERRAL_SECRET_ENV, REFERRAL_SECRET);
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string) => {
        if (url.endsWith('/oauth2/token')) return jsonResponse({ access_token: 'tok-s4', expires_in: 3600 });
        if (url.endsWith('/loyalty-accounts/v1/accounts/query')) {
          return jsonResponse({
            loyaltyAccounts: [
              { id: 'acc-vet', contactId: 'contact-vet', points: { balance: 60, earned: 60 } },
            ],
          });
        }
        if (url.endsWith('/loyalty-transactions/v1/loyalty-transactions/query')) {
          return jsonResponse({
            loyaltyTransactions: [
              { id: 't1', transactionType: 'EARN', amount: 60, description: 'Flight earn [order:o1]', createdDate: '2026-09-01T10:00:00Z' },
            ],
          });
        }
        if (url.endsWith('/gift-cards/v1/gift-cards/query')) {
          return jsonResponse({ error: 'gift cards unavailable' }, 503);
        }
        if (url.endsWith('/ecom/v1/orders/search')) {
          throw new Error('orders network timeout');
        }
        throw new Error(`Unexpected URL: ${url}`);
      })
    );

    const status = await getMemberWingmanReferralStatus({
      memberId: 'mem-vet',
      contactId: 'contact-vet',
      now: NOW,
    });
    expect(status.unlocked).toBe(true);
    expect(status.annualRewardedCount).toBe(0);
    expect(status.pendingCount).toBe(0);
    expect(status.referralCode).toBeTruthy();
  });
});

describe('lib/wix/loyalty-referral (claimWingmanFriendCoupon & anti-fraud)', () => {
  it('mints a single-use 90-day WINGMAN-XXXXXXXX ₪50 Bookings coupon with hashed friend email tag on happy path (with 401 retry)', async () => {
    stubManagedAppEnv();
    const referralCode = await issueWingmanReferralCode({
      contactId: 'contact-referrer-1',
      memberId: 'member-referrer-1',
      secret: REFERRAL_SECRET,
    });

    let couponAttempt = 0;
    let couponPayload: Record<string, unknown> | undefined;
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string, init?: RequestInit) => {
        if (url.endsWith('/oauth2/token')) return jsonResponse({ access_token: `tok-${couponAttempt}`, expires_in: 3600 });
        if (url.endsWith('/contacts/v4/contacts/contact-referrer-1')) {
          return jsonResponse({
            contact: {
              primaryInfo: { email: 'referrer@pilots.test', phone: '+972501234567' },
            },
          });
        }
        if (url.endsWith('/contacts/v4/contacts/query')) return jsonResponse({ contacts: [] });
        if (url.includes('/extended-bookings/query')) {
          return jsonResponse({ extendedBookings: [] });
        }
        if (url.endsWith('/gift-cards/v1/gift-cards/query')) {
          return jsonResponse({ giftCards: [], pagingMetadata: { hasNext: false } });
        }
        if (url.endsWith('/stores/v2/coupons/query')) {
          return jsonResponse({ coupons: [] });
        }
        if (url.endsWith('/stores/v2/coupons')) {
          couponAttempt += 1;
          couponPayload = JSON.parse(String(init?.body)) as Record<string, unknown>;
          if (couponAttempt === 1) return jsonResponse({ error: 'expired' }, 401);
          return jsonResponse({ id: 'cpn-wingman-1' });
        }
        throw new Error(`Unexpected URL: ${url}`);
      })
    );

    const result = await claimWingmanFriendCoupon({
      referralCode,
      friendEmail: 'new.friend@pilots.test',
      friendPhone: '052-999-8877',
      secret: REFERRAL_SECRET,
      now: NOW,
    });

    expect(result.code).toMatch(/^WINGMAN-[0-9A-F]{8}$/);
    expect(result.discountIls).toBe(WINGMAN_FRIEND_PROMO_ILS);
    expect(result.minOrderIls).toBe(WELCOME_JUMPSEAT_MIN_ORDER_ILS);
    expect(couponAttempt).toBe(2);

    const spec = couponPayload?.specification as Record<string, unknown>;
    expect(spec).toMatchObject({
      code: result.code,
      startTime: String(NOW.getTime()),
      expirationTime: String(NOW.getTime() + 90 * 24 * 60 * 60 * 1000),
      moneyOffAmount: 50,
      minimumSubtotal: 690,
      usageLimit: 1,
      limitPerCustomer: 1,
      limitedToOneItem: true,
      active: true,
    });
    expect(spec).not.toHaveProperty('scope');
    expect(String(spec.name)).toBe('Wingman ref:contact-referrer-1');
    expect(String(spec.name).length).toBeLessThanOrEqual(50);
  });

  it('keeps WINGMAN-* specification.name <= 50 chars for real 36-char UUIDs, caches strict annual gift cards, dedupes phone via Contacts V4, and maps referral lookup 503 to upstream', async () => {
    stubManagedAppEnv();
    resetWingmanReferralReadCacheForTests();
    const UUID_REFERRER = '11111111-2222-4333-8444-555555555555';
    const referralCode = await issueWingmanReferralCode({
      contactId: UUID_REFERRER,
      memberId: 'member-uuid-1',
      secret: REFERRAL_SECRET,
    });

    // 1. 36-char UUID -> specification.name is 48 chars (<= 50) & extractReferrerContactId recovers full UUID; 2nd claim reuses 60s gift card cache
    let gcQueryCount = 0;
    const capturedSpecs: Array<Record<string, unknown>> = [];
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string, init?: RequestInit) => {
        if (url.endsWith('/oauth2/token')) return jsonResponse({ access_token: 'tok-uuid', expires_in: 3600 });
        if (url.endsWith(`/contacts/v4/contacts/${UUID_REFERRER}`)) {
          return jsonResponse({ contact: { primaryInfo: { email: 'cap.uuid@pilots.test', phone: '+972501112233' } } });
        }
        if (url.includes('/extended-bookings/query')) return jsonResponse({ extendedBookings: [] });
        if (url.endsWith('/gift-cards/v1/gift-cards/query')) {
          gcQueryCount += 1;
          return jsonResponse({ giftCards: [], pagingMetadata: { hasNext: false } });
        }
        if (url.endsWith('/stores/v2/coupons/query')) return jsonResponse({ coupons: [] });
        if (url.endsWith('/contacts/v4/contacts/query')) return jsonResponse({ contacts: [] });
        if (url.endsWith('/stores/v2/coupons')) {
          const body = JSON.parse(String(init?.body)) as { specification: Record<string, unknown> };
          capturedSpecs.push(body.specification);
          return jsonResponse({ id: `cpn-uuid-${capturedSpecs.length}` });
        }
        if (url.endsWith('/contacts/v4/labels') || url.endsWith('/contacts/v4/contacts')) {
          return jsonResponse({}, 403);
        }
        throw new Error(`Unexpected URL: ${url}`);
      })
    );

    const first = await claimWingmanFriendCoupon({
      referralCode,
      friendEmail: 'friend.one@pilots.test',
      friendPhone: '052-101-2020',
      secret: REFERRAL_SECRET,
      now: NOW,
    });
    const second = await claimWingmanFriendCoupon({
      referralCode,
      friendEmail: 'friend.two@pilots.test',
      friendPhone: '052-303-4040',
      secret: REFERRAL_SECRET,
      now: NOW,
    });
    expect(first.code).toMatch(/^WINGMAN-[0-9A-F]{8}$/);
    expect(second.code).toMatch(/^WINGMAN-[0-9A-F]{8}$/);
    expect(gcQueryCount).toBe(1);
    const couponName = String(capturedSpecs[0]?.name ?? '');
    expect(couponName).toBe(`Wingman ref:${UUID_REFERRER}`);
    expect(couponName.length).toBe(48);
    expect(couponName.length).toBeLessThanOrEqual(50);
    expect(
      extractReferrerContactId({ coupon: { name: couponName }, appliedDiscounts: [], lineItems: [] })
    ).toBe(UUID_REFERRER);

    // 2. Contacts V4 phone dedupe catches repeat phone with a burner email -> 409 existing-customer
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string) => {
        if (url.endsWith('/oauth2/token')) return jsonResponse({ access_token: 'tok-ph', expires_in: 3600 });
        if (url.endsWith(`/contacts/v4/contacts/${UUID_REFERRER}`)) {
          return jsonResponse({ contact: { primaryInfo: { email: 'cap.uuid@pilots.test', phone: '+972501112233' } } });
        }
        if (url.includes('/extended-bookings/query')) return jsonResponse({ extendedBookings: [] });
        if (url.endsWith('/stores/v2/coupons/query')) return jsonResponse({ coupons: [] });
        if (url.endsWith('/contacts/v4/contacts/query')) {
          return jsonResponse({
            contacts: [{ id: 'c-prev-friend', info: { labelKeys: { items: ['custom.wingman-referred'] } } }],
          });
        }
        throw new Error(`Unexpected URL: ${url}`);
      })
    );
    await expect(
      claimWingmanFriendCoupon({
        referralCode,
        friendEmail: 'burner.new@pilots.test',
        friendPhone: '052-101-2020',
        secret: REFERRAL_SECRET,
        now: NOW,
      })
    ).rejects.toMatchObject({ code: 'existing-customer', status: 409 });

    // 3. lookupWixReferringCustomerByCode: 404 -> null, 503/403 -> throws WixReferralProgramError -> claim returns 503 upstream (NOT 400 invalid-code!)
    resetManagedWixAppAuthForTests();
    let postReferringSignal: AbortSignal | null | undefined;
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string, init?: RequestInit) => {
        if (url.endsWith('/oauth2/token')) return jsonResponse({ access_token: 'tok-ref-err', expires_in: 3600 });
        if (url.endsWith('/referral-customers/v1/referring-customers') && init?.method === 'POST') {
          postReferringSignal = init.signal;
          return jsonResponse({ referringCustomer: { id: 'rc-post', contactId: UUID_REFERRER, referralCode: 'AbCdEf123456' } });
        }
        if (url.endsWith('/code/MissingCode1')) return jsonResponse({ error: 'not found' }, 404);
        if (url.endsWith('/code/OutageCode12')) return jsonResponse({ error: 'service unavailable' }, 503);
        if (url.endsWith('/code/ForbidCode12')) return jsonResponse({ error: 'forbidden' }, 403);
        throw new Error(`Unexpected URL: ${url}`);
      })
    );
    expect(await getOrCreateWixReferringCustomer(UUID_REFERRER)).toEqual({
      id: 'rc-post',
      contactId: UUID_REFERRER,
      referralCode: 'AbCdEf123456',
    });
    expect(postReferringSignal).toBeUndefined();
    expect(await lookupWixReferringCustomerByCode('MissingCode1')).toBeNull();
    await expect(lookupWixReferringCustomerByCode('OutageCode12')).rejects.toBeInstanceOf(WixReferralProgramError);
    await expect(lookupWixReferringCustomerByCode('ForbidCode12')).rejects.toMatchObject({ status: 403 });
    await expect(
      claimWingmanFriendCoupon({
        referralCode: 'OutageCode12',
        friendEmail: 'friend.outage@pilots.test',
        friendPhone: '052-555-0001',
        now: NOW,
      })
    ).rejects.toMatchObject({ code: 'upstream', status: 503 });
  });

  it('rejects invalid/tampered code (400) and missing referrer contact (400)', async () => {
    stubManagedAppEnv();
    await expect(
      claimWingmanFriendCoupon({
        referralCode: 'CREW-REF-tampered.sig',
        friendEmail: 'friend@pilots.test',
        friendPhone: '052-999-8877',
        secret: REFERRAL_SECRET,
      })
    ).rejects.toMatchObject({ code: 'invalid-code', status: 400 });

    const validCode = await issueWingmanReferralCode({
      contactId: 'contact-missing',
      memberId: 'member-missing',
      secret: REFERRAL_SECRET,
    });
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string) => {
        if (url.endsWith('/oauth2/token')) return jsonResponse({ access_token: 'tok-m', expires_in: 3600 });
        if (url.endsWith('/contacts/v4/contacts/contact-missing')) return jsonResponse({}, 404);
        throw new Error(`Unexpected URL: ${url}`);
      })
    );
    await expect(
      claimWingmanFriendCoupon({
        referralCode: validCode,
        friendEmail: 'friend@pilots.test',
        friendPhone: '052-999-8877',
        secret: REFERRAL_SECRET,
      })
    ).rejects.toMatchObject({ code: 'invalid-code', status: 400 });
  });

  it('blocks self-referral by email (409) and by Israeli local vs E.164 phone variant (409)', async () => {
    stubManagedAppEnv();
    const referralCode = await issueWingmanReferralCode({
      contactId: 'contact-ref-self',
      memberId: 'member-ref-self',
      secret: REFERRAL_SECRET,
    });

    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string) => {
        if (url.endsWith('/oauth2/token')) return jsonResponse({ access_token: 'tok-self', expires_in: 3600 });
        if (url.endsWith('/contacts/v4/contacts/contact-ref-self')) {
          return jsonResponse({
            contact: {
              primaryInfo: { email: 'Captain.Dana@Pilots.Test', phone: '+972501234567' },
            },
          });
        }
        throw new Error(`Unexpected URL: ${url}`);
      })
    );

    // Same email (different casing/whitespace) -> 409 self-referral
    await expect(
      claimWingmanFriendCoupon({
        referralCode,
        friendEmail: '  captain.dana@pilots.test  ',
        friendPhone: '054-000-0000',
        secret: REFERRAL_SECRET,
      })
    ).rejects.toMatchObject({ code: 'self-referral', status: 409 });

    // Local Israeli phone matching referrer's E.164 phone -> 409 self-referral
    await expect(
      claimWingmanFriendCoupon({
        referralCode,
        friendEmail: 'different@pilots.test',
        friendPhone: '050-123-4567',
        secret: REFERRAL_SECRET,
      })
    ).rejects.toMatchObject({ code: 'self-referral', status: 409 });
  });

  it('blocks existing customer with prior CONFIRMED booking (409) and maps upstream errors', async () => {
    stubManagedAppEnv();
    const referralCode = await issueWingmanReferralCode({
      contactId: 'contact-ref-2',
      memberId: 'member-ref-2',
      secret: REFERRAL_SECRET,
    });

    // Existing customer with prior CONFIRMED booking -> 409
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string) => {
        if (url.endsWith('/oauth2/token')) return jsonResponse({ access_token: 'tok-ex', expires_in: 3600 });
        if (url.endsWith('/contacts/v4/contacts/contact-ref-2')) {
          return jsonResponse({ contact: { primaryInfo: { email: 'ref@pilots.test', phone: '+972501111111' } } });
        }
        if (url.endsWith('/contacts/v4/contacts/query')) return jsonResponse({ contacts: [] });
        if (url.includes('/extended-bookings/query')) {
          return jsonResponse({ extendedBookings: [{ booking: { id: 'bk-prior-1', status: 'CONFIRMED' } }] });
        }
        throw new Error(`Unexpected URL: ${url}`);
      })
    );
    await expect(
      claimWingmanFriendCoupon({
        referralCode,
        friendEmail: 'returning@pilots.test',
        friendPhone: '052-888-7777',
        secret: REFERRAL_SECRET,
      })
    ).rejects.toMatchObject({ code: 'existing-customer', status: 409 });

    // Bookings query fails -> 503 upstream
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string) => {
        if (url.endsWith('/oauth2/token')) return jsonResponse({ access_token: 'tok-ex', expires_in: 3600 });
        if (url.endsWith('/contacts/v4/contacts/contact-ref-2')) {
          return jsonResponse({ contact: { primaryInfo: { email: 'ref@pilots.test', phone: '+972501111111' } } });
        }
        if (url.includes('/extended-bookings/query')) {
          return jsonResponse({ error: 'bookings down' }, 500);
        }
        throw new Error(`Unexpected URL: ${url}`);
      })
    );
    await expect(
      claimWingmanFriendCoupon({
        referralCode,
        friendEmail: 'fresh@pilots.test',
        friendPhone: '052-888-7777',
        secret: REFERRAL_SECRET,
      })
    ).rejects.toMatchObject({ code: 'upstream', status: 503 });

    // Coupon creation HTTP 500 -> upstream 500
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string) => {
        if (url.endsWith('/oauth2/token')) return jsonResponse({ access_token: 'tok-ex', expires_in: 3600 });
        if (url.endsWith('/contacts/v4/contacts/contact-ref-2')) {
          return jsonResponse({ contact: { primaryInfo: { email: 'ref@pilots.test', phone: '+972501111111' } } });
        }
        if (url.endsWith('/contacts/v4/contacts/query')) return jsonResponse({ contacts: [] });
        if (url.includes('/extended-bookings/query')) return jsonResponse({ extendedBookings: [] });
        if (url.endsWith('/gift-cards/v1/gift-cards/query')) return jsonResponse({ giftCards: [] });
        if (url.endsWith('/stores/v2/coupons/query')) return jsonResponse({ coupons: [] });
        if (url.endsWith('/stores/v2/coupons')) return jsonResponse({ error: 'coupon err' }, 500);
        throw new Error(`Unexpected URL: ${url}`);
      })
    );
    await expect(
      claimWingmanFriendCoupon({
        referralCode,
        friendEmail: 'fresh@pilots.test',
        friendPhone: '052-888-7777',
        secret: REFERRAL_SECRET,
      })
    ).rejects.toMatchObject({ code: 'upstream', status: 500 });

    // Coupon creation malformed JSON -> upstream 502
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string) => {
        if (url.endsWith('/oauth2/token')) return jsonResponse({ access_token: 'tok-ex', expires_in: 3600 });
        if (url.endsWith('/contacts/v4/contacts/contact-ref-2')) {
          return jsonResponse({ contact: { primaryInfo: { email: 'ref@pilots.test', phone: '+972501111111' } } });
        }
        if (url.endsWith('/contacts/v4/contacts/query')) return jsonResponse({ contacts: [] });
        if (url.includes('/extended-bookings/query')) return jsonResponse({ extendedBookings: [] });
        if (url.endsWith('/gift-cards/v1/gift-cards/query')) return jsonResponse({ giftCards: [] });
        if (url.endsWith('/stores/v2/coupons/query')) return jsonResponse({ coupons: [] });
        if (url.endsWith('/stores/v2/coupons')) return new Response('not-json', { status: 200 });
        throw new Error(`Unexpected URL: ${url}`);
      })
    );
    await expect(
      claimWingmanFriendCoupon({
        referralCode,
        friendEmail: 'fresh@pilots.test',
        friendPhone: '052-888-7777',
        secret: REFERRAL_SECRET,
      })
    ).rejects.toMatchObject({ code: 'upstream', status: 502 });
  });

  it('Bug #6 regression: blocks claim at WINGMAN_ANNUAL_CAP (409 annual-cap) and blocks repeat claim by same email (409 existing-customer)', async () => {
    stubManagedAppEnv();
    const referralCode = await issueWingmanReferralCode({
      contactId: 'contact-capped-ref',
      memberId: 'member-capped-ref',
      secret: REFERRAL_SECRET,
    });

    // 1. Referrer already has 10 gift cards this year -> 409 annual-cap (never mints coupon)
    let mintCalls = 0;
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string) => {
        if (url.endsWith('/oauth2/token')) return jsonResponse({ access_token: 'tok-cap', expires_in: 3600 });
        if (url.endsWith('/contacts/v4/contacts/contact-capped-ref')) {
          return jsonResponse({ contact: { primaryInfo: { email: 'ref@pilots.test', phone: '+972501111111' } } });
        }
        if (url.endsWith('/contacts/v4/contacts/query')) return jsonResponse({ contacts: [] });
        if (url.includes('/extended-bookings/query')) return jsonResponse({ extendedBookings: [] });
        if (url.endsWith('/gift-cards/v1/gift-cards/query')) {
          return jsonResponse({
            giftCards: Array.from({ length: WINGMAN_ANNUAL_CAP }, (_, i) => ({
              id: `gc-${i}`,
              createdDate: '2026-06-01T10:00:00Z',
              notificationInfo: { personalizedMessage: `Reward [wingman-gc:o-${i}] [ref:contact-capped-ref]` },
            })),
          });
        }
        if (url.endsWith('/stores/v2/coupons/query')) return jsonResponse({ coupons: [] });
        if (url.endsWith('/stores/v2/coupons')) {
          mintCalls += 1;
          return jsonResponse({ id: 'should-not-mint' });
        }
        throw new Error(`Unexpected URL: ${url}`);
      })
    );
    await expect(
      claimWingmanFriendCoupon({
        referralCode,
        friendEmail: 'fresh@pilots.test',
        friendPhone: '052-888-7777',
        secret: REFERRAL_SECRET,
        now: NOW,
      })
    ).rejects.toMatchObject({ code: 'annual-cap', status: 409 });
    expect(mintCalls).toBe(0);

    // 2. Friend email already has an existing Wingman coupon -> 409 existing-customer (never mints second coupon)
    resetWingmanReferralReadCacheForTests();
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string) => {
        if (url.endsWith('/oauth2/token')) return jsonResponse({ access_token: 'tok-dup', expires_in: 3600 });
        if (url.endsWith('/contacts/v4/contacts/contact-capped-ref')) {
          return jsonResponse({ contact: { primaryInfo: { email: 'ref@pilots.test', phone: '+972501111111' } } });
        }
        if (url.endsWith('/contacts/v4/contacts/query')) return jsonResponse({ contacts: [] });
        if (url.includes('/extended-bookings/query')) return jsonResponse({ extendedBookings: [] });
        if (url.endsWith('/gift-cards/v1/gift-cards/query')) return jsonResponse({ giftCards: [] });
        if (url.endsWith('/stores/v2/coupons/query')) return jsonResponse({ coupons: [{ id: 'cpn-already-claimed' }] });
        if (url.endsWith('/stores/v2/coupons')) {
          mintCalls += 1;
          return jsonResponse({ id: 'should-not-mint' });
        }
        throw new Error(`Unexpected URL: ${url}`);
      })
    );
    await expect(
      claimWingmanFriendCoupon({
        referralCode,
        friendEmail: 'fresh@pilots.test',
        friendPhone: '052-888-7777',
        secret: REFERRAL_SECRET,
        now: NOW,
      })
    ).rejects.toMatchObject({ code: 'existing-customer', status: 409 });
    expect(mintCalls).toBe(0);
  });

  it('Audit #10 regression: maps concurrent duplicate-code 409/400 from Wix Coupons V2 to 409 existing-customer', async () => {
    stubManagedAppEnv();
    const referralCode = await issueWingmanReferralCode({
      contactId: 'contact-race-ref',
      memberId: 'member-race-ref',
      secret: REFERRAL_SECRET,
    });

    for (const duplicateResponse of [
      () => jsonResponse({ message: 'Conflict' }, 409),
      () => jsonResponse({ message: 'Duplicate coupon code already exists' }, 400),
    ]) {
      resetManagedWixAppAuthForTests();
      vi.stubGlobal(
        'fetch',
        vi.fn(async (url: string) => {
          if (url.endsWith('/oauth2/token')) return jsonResponse({ access_token: 'tok-dup-race', expires_in: 3600 });
          if (url.endsWith('/contacts/v4/contacts/contact-race-ref')) {
            return jsonResponse({ contact: { primaryInfo: { email: 'ref@pilots.test', phone: '+972501111111' } } });
          }
          if (url.endsWith('/contacts/v4/contacts/query')) return jsonResponse({ contacts: [] });
          if (url.includes('/extended-bookings/query')) return jsonResponse({ extendedBookings: [] });
          if (url.endsWith('/gift-cards/v1/gift-cards/query')) return jsonResponse({ giftCards: [] });
          if (url.endsWith('/stores/v2/coupons/query')) return jsonResponse({ coupons: [] });
          if (url.endsWith('/stores/v2/coupons')) return duplicateResponse();
          throw new Error(`Unexpected URL: ${url}`);
        })
      );
      await expect(
        claimWingmanFriendCoupon({
          referralCode,
          friendEmail: 'raced.friend@pilots.test',
          friendPhone: '052-888-7777',
          secret: REFERRAL_SECRET,
          now: NOW,
        })
      ).rejects.toMatchObject({ code: 'existing-customer', status: 409 });
    }
  });

  it('Round 15 #6 regression: blocks +alias / Gmail-dot email variants and returning-pilot phone with brand-new email as existing-customer (409)', async () => {
    stubManagedAppEnv();
    const referralCode = await issueWingmanReferralCode({
      contactId: 'contact-alias-ref',
      memberId: 'member-alias-ref',
      secret: REFERRAL_SECRET,
    });

    // 1. +alias Gmail (`returning+1@gmail.com`) matches prior booking for canonical `returning@gmail.com` -> 409 existing-customer
    const seenEmailFilters: unknown[] = [];
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string, init?: RequestInit) => {
        if (url.endsWith('/oauth2/token')) return jsonResponse({ access_token: 'tok-alias', expires_in: 3600 });
        if (url.endsWith('/contacts/v4/contacts/contact-alias-ref')) {
          return jsonResponse({ contact: { primaryInfo: { email: 'referrer@gmail.com', phone: '+972501111111' } } });
        }
        if (url.endsWith('/contacts/v4/contacts/query')) return jsonResponse({ contacts: [] });
        if (url.includes('/extended-bookings/query')) {
          const rawBody = String(init?.body ?? '');
          expect(rawBody).not.toContain('booking.contactDetails.phone');
          const body = JSON.parse(rawBody) as { query: { filter: { $and: Array<Record<string, unknown>> } } };
          const firstClause = body.query.filter.$and[0] ?? {};
          if ('booking.contactDetails.email' in firstClause) {
            seenEmailFilters.push(firstClause['booking.contactDetails.email']);
            const inList = (firstClause['booking.contactDetails.email'] as { $in?: string[] }).$in ?? [];
            if (inList.includes('returning@gmail.com')) {
              return jsonResponse({ extendedBookings: [{ booking: { id: 'bk-ret-1', status: 'CONFIRMED' } }] });
            }
          }
          return jsonResponse({ extendedBookings: [] });
        }
        throw new Error(`Unexpected URL: ${url}`);
      })
    );
    await expect(
      claimWingmanFriendCoupon({
        referralCode,
        friendEmail: 'r.e.t.u.r.n.i.n.g+1@googlemail.com',
        friendPhone: '054-777-6655',
        secret: REFERRAL_SECRET,
        now: NOW,
      })
    ).rejects.toMatchObject({ code: 'existing-customer', status: 409 });
    expect(seenEmailFilters[0]).toEqual({ $in: ['returning@gmail.com', 'r.e.t.u.r.n.i.n.g+1@googlemail.com'] });

    // 2. Self-referral via +alias on referrer email -> 409 self-referral
    await expect(
      claimWingmanFriendCoupon({
        referralCode,
        friendEmail: 'r.e.f.e.r.r.e.r+promo@gmail.com',
        friendPhone: '054-777-6655',
        secret: REFERRAL_SECRET,
        now: NOW,
      })
    ).rejects.toMatchObject({ code: 'self-referral', status: 409 });

    // 3. Brand-new email paired with a returning pilot's phone -> 409 existing-customer via Contacts V4 -> Bookings contactId query (never non-filterable booking.contactDetails.phone)
    const seenPhoneBookingQueryBodies: string[] = [];
    const seenContactIdFilters: unknown[] = [];
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string, init?: RequestInit) => {
        if (url.endsWith('/oauth2/token')) return jsonResponse({ access_token: 'tok-phone-ret', expires_in: 3600 });
        if (url.endsWith('/contacts/v4/contacts/contact-alias-ref')) {
          return jsonResponse({ contact: { primaryInfo: { email: 'referrer@gmail.com', phone: '+972501111111' } } });
        }
        if (url.endsWith('/contacts/v4/contacts/query')) {
          const rawBody = String(init?.body ?? '');
          if (rawBody.includes('+972528887777')) {
            return jsonResponse({ contacts: [{ id: 'contact-phone-ret' }] });
          }
          return jsonResponse({ contacts: [] });
        }
        if (url.includes('/extended-bookings/query')) {
          const rawBody = String(init?.body ?? '');
          seenPhoneBookingQueryBodies.push(rawBody);
          const body = JSON.parse(rawBody) as { query: { filter: { $and: Array<Record<string, unknown>> } } };
          const firstClause = body.query.filter.$and[0] ?? {};
          if ('booking.contactDetails.contactId' in firstClause) {
            seenContactIdFilters.push(firstClause['booking.contactDetails.contactId']);
            const cidFilter = firstClause['booking.contactDetails.contactId'] as { $eq?: string; $in?: string[] };
            if (cidFilter.$eq === 'contact-phone-ret' || cidFilter.$in?.includes('contact-phone-ret')) {
              return jsonResponse({ extendedBookings: [{ booking: { id: 'bk-phone-1', status: 'CONFIRMED' } }] });
            }
          }
          return jsonResponse({ extendedBookings: [] });
        }
        throw new Error(`Unexpected URL: ${url}`);
      })
    );
    await expect(
      claimWingmanFriendCoupon({
        referralCode,
        friendEmail: 'brand.new.burner@example.com',
        friendPhone: '052-888-7777',
        secret: REFERRAL_SECRET,
        now: NOW,
      })
    ).rejects.toMatchObject({ code: 'existing-customer', status: 409 });
    expect(seenPhoneBookingQueryBodies.length).toBeGreaterThanOrEqual(2);
    expect(seenPhoneBookingQueryBodies.every((raw) => !raw.includes('booking.contactDetails.phone'))).toBe(true);
    expect(seenContactIdFilters).toEqual([{ $eq: 'contact-phone-ret' }]);

    // 4. Finding #4: Brand-new email paired with phone that already carries "Wingman Referred" in Contacts V4 -> 409 existing-customer,
    // and Coupons V2 query uses ONLY `{ 'specification.code': { $eq: code } }` (zero dead $or/tags/[phone:] filters)
    const capturedCouponFilters: Array<Record<string, unknown>> = [];
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string, init?: RequestInit) => {
        if (url.endsWith('/oauth2/token')) return jsonResponse({ access_token: 'tok-phone-cpn', expires_in: 3600 });
        if (url.endsWith('/contacts/v4/contacts/contact-alias-ref')) {
          return jsonResponse({ contact: { primaryInfo: { email: 'referrer@gmail.com', phone: '+972501111111' } } });
        }
        if (url.endsWith('/contacts/v4/contacts/query')) {
          return jsonResponse({
            contacts: [{ id: 'c-prev-phone', info: { labelKeys: { items: ['custom.wingman-referred'] } } }],
          });
        }
        if (url.includes('/extended-bookings/query')) {
          expect(String(init?.body ?? '')).not.toContain('booking.contactDetails.phone');
          return jsonResponse({ extendedBookings: [] });
        }
        if (url.endsWith('/gift-cards/v1/gift-cards/query')) return jsonResponse({ giftCards: [] });
        if (url.endsWith('/stores/v2/coupons/query')) {
          const body = JSON.parse(String(init?.body)) as { query: { filter: string } };
          capturedCouponFilters.push(JSON.parse(body.query.filter) as Record<string, unknown>);
          return jsonResponse({ coupons: [] });
        }
        throw new Error(`Unexpected URL: ${url}`);
      })
    );
    await expect(
      claimWingmanFriendCoupon({
        referralCode,
        friendEmail: 'another.burner@example.com',
        friendPhone: '+972 52-888-7777',
        secret: REFERRAL_SECRET,
        now: NOW,
      })
    ).rejects.toMatchObject({ code: 'existing-customer', status: 409 });
    expect(capturedCouponFilters).toHaveLength(1);
    expect(Object.keys(capturedCouponFilters[0]!)).toEqual(['specification.code']);

    // 5. Finding #4 fail-closed: Contacts V4 phone query 500 or network timeout -> 503 upstream (never mints coupon)
    for (const contactsFailure of [
      () => jsonResponse({ error: 'contacts outage' }, 500),
      () => Promise.reject(new DOMException('timed out', 'TimeoutError')),
    ]) {
      resetManagedWixAppAuthForTests();
      vi.stubGlobal(
        'fetch',
        vi.fn(async (url: string) => {
          if (url.endsWith('/oauth2/token')) return jsonResponse({ access_token: 'tok-c500', expires_in: 3600 });
          if (url.endsWith('/contacts/v4/contacts/contact-alias-ref')) {
            return jsonResponse({ contact: { primaryInfo: { email: 'referrer@gmail.com', phone: '+972501111111' } } });
          }
          if (url.includes('/extended-bookings/query')) return jsonResponse({ extendedBookings: [] });
          if (url.endsWith('/contacts/v4/contacts/query')) return contactsFailure();
          throw new Error(`Unexpected URL: ${url}`);
        })
      );
      await expect(
        claimWingmanFriendCoupon({
          referralCode,
          friendEmail: 'fresh.during.outage@example.com',
          friendPhone: '052-888-7777',
          secret: REFERRAL_SECRET,
          now: NOW,
        })
      ).rejects.toMatchObject({ code: 'upstream', status: 503 });
    }
  });

  it('Round-16 #6: returning pilot with >10 confirmed bookings (hasNext: true) gets 409 existing-customer with limit=1', async () => {
    stubManagedAppEnv();
    const referralCode = await issueWingmanReferralCode({
      contactId: 'contact-ref-many',
      memberId: 'mem-ref-many',
      secret: REFERRAL_SECRET,
    });
    const capturedLimits: number[] = [];

    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string, init?: RequestInit) => {
        if (url.endsWith('/oauth2/token')) return jsonResponse({ access_token: 'tok-many-bk', expires_in: 3600 });
        if (url.endsWith('/contacts/v4/contacts/contact-ref-many')) {
          return jsonResponse({ contact: { primaryInfo: { email: 'referrer@example.com', phone: '+972501111111' } } });
        }
        if (url.endsWith('/contacts/v4/contacts/query')) return jsonResponse({ contacts: [] });
        if (url.includes('/extended-bookings/query')) {
          const body = JSON.parse(String(init?.body)) as { query: { cursorPaging?: { limit?: number } } };
          if (body.query.cursorPaging?.limit !== undefined) capturedLimits.push(body.query.cursorPaging.limit);
          return jsonResponse({
            extendedBookings: [{ booking: { id: 'bk-returning-1', status: 'CONFIRMED' } }],
            pagingMetadata: { hasNext: true, cursors: { next: 'cursor-more-than-10' } },
          });
        }
        throw new Error(`Unexpected URL: ${url}`);
      })
    );

    await expect(
      claimWingmanFriendCoupon({
        referralCode,
        friendEmail: 'returning.pilot@example.com',
        friendPhone: '052-555-6666',
        secret: REFERRAL_SECRET,
        now: NOW,
      })
    ).rejects.toMatchObject({ code: 'existing-customer', status: 409 });
    expect(capturedLimits.every((limit) => limit === 1)).toBe(true);
  });

  it('Round-16 #5/M2 & #14: quantizes wingmanReadCache keys to UTC midnight and uses 180d orders lookback vs Jan 1 gift cards lookback in November', async () => {
    stubManagedAppEnv();
    resetWingmanReferralReadCacheForTests();
    vi.stubEnv(WIX_LOYALTY_REFERRAL_SECRET_ENV, REFERRAL_SECRET);

    let giftCardQueries = 0;
    let orderSearches = 0;
    const capturedGiftCardSince: string[] = [];
    const capturedOrderSince: string[] = [];

    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string, init?: RequestInit) => {
        if (url.endsWith('/oauth2/token')) return jsonResponse({ access_token: 'tok-cache-q', expires_in: 3600 });
        if (url.endsWith('/loyalty-accounts/v1/accounts/query')) {
          return jsonResponse({ loyaltyAccounts: [{ id: 'acc-c', contactId: 'contact-c', points: { balance: 100, earned: 100 } }] });
        }
        if (url.endsWith('/loyalty-transactions/v1/loyalty-transactions/query')) {
          return jsonResponse({
            loyaltyTransactions: [{ id: 't1', transactionType: 'EARN', amount: 60, description: 'Crew Club flight earn [order:o1]', createdDate: '2026-01-10T10:00:00Z' }],
          });
        }
        if (url.endsWith('/referral-customers/v1/referring-customers')) return jsonResponse({}, 404);
        if (url.endsWith('/gift-cards/v1/gift-cards/query')) {
          giftCardQueries += 1;
          const body = JSON.parse(String(init?.body)) as { query: { filter: { createdDate: { $gte: string } } } };
          capturedGiftCardSince.push(body.query.filter.createdDate.$gte);
          return jsonResponse({ giftCards: [], pagingMetadata: { hasNext: false } });
        }
        if (url.endsWith('/stores/v2/coupons/query')) {
          return jsonResponse({ coupons: [{ id: 'cpn-cache-used', numberOfUsages: 1 }], totalResults: 1 });
        }
        if (url.endsWith('/ecom/v1/orders/search')) {
          orderSearches += 1;
          const body = JSON.parse(String(init?.body)) as { search: { filter?: { createdDate?: { $gte?: string } } } };
          if (body.search.filter?.createdDate?.$gte) capturedOrderSince.push(body.search.filter.createdDate.$gte);
          return jsonResponse({
            orders: [{ id: 'ord-strip', paymentStatus: 'PAID', extraHugeBlob: { nested: 'should-be-stripped' } }],
            metadata: { hasNext: false },
          });
        }
        return jsonResponse({ extendedBookings: [], orders: [] });
      })
    );

    // Two timestamps 500ms apart on Jan 15 hit the same UTC-midnight cache key
    await getMemberWingmanReferralStatus({ memberId: 'm1', contactId: 'contact-c', now: new Date('2026-01-15T10:00:00.100Z') });
    await getMemberWingmanReferralStatus({ memberId: 'm1', contactId: 'contact-c', now: new Date('2026-01-15T10:00:00.600Z') });
    expect(giftCardQueries).toBe(1);
    expect(orderSearches).toBe(1);
    expect(capturedGiftCardSince[0]).toBe('2025-07-19T00:00:00.000Z');
    expect(capturedOrderSince[0]).toBe('2025-07-19T00:00:00.000Z');

    // In November: gift cards lookback is Jan 1 (annual cap), while orders lookback stays rolling 180d UTC midnight
    await getMemberWingmanReferralStatus({ memberId: 'm1', contactId: 'contact-c', now: new Date('2026-11-15T12:34:56.789Z') });
    expect(capturedGiftCardSince[1]).toBe('2026-01-01T00:00:00.000Z');
    expect(capturedOrderSince[1]).toBe('2026-05-19T00:00:00.000Z');

    // Also verify unreferenced eCom fields are stripped from WixReferralOrder (no .loose())
    const parsedOrders = await searchPaidWixOrders((s, m) => new WingmanReferralError('upstream', s, m), 1);
    expect(parsedOrders[0]).not.toHaveProperty('extraHugeBlob');
  });
});

describe('lib/wix/loyalty-referral (settleEligibleWingmanReferrals)', () => {
  it('filters ineligible orders, preserves duplicate cron idempotency, enforces annual cap of 10, and mints ₪100 Gift Cards for valid 60m+ orders >= 24h old', async () => {
    stubManagedAppEnv();
    const settledNow = new Date('2026-11-15T12:00:00.000Z');
    const over24h = '2026-11-14T10:00:00.000Z';
    const under24h = '2026-11-14T20:00:00.000Z';

    // Existing Gift Cards:
    // - 1 unrelated non-wingman Gift Card (no personalizedMessage)
    // - 1 already issued for `ord-already-gc`
    // - 10 existing Gift Cards for `ref-capped` (hits WINGMAN_ANNUAL_CAP = 10)
    const existingGiftCards = [
      { id: 'gc-unrelated', createdDate: '2026-11-01T10:00:00Z' },
      {
        id: 'gc-prev-1',
        createdDate: '2026-11-10T10:00:00Z',
        notificationInfo: { personalizedMessage: 'Reward [wingman-gc:ord-already-gc] [ref:ref-valid]' },
      },
      ...Array.from({ length: WINGMAN_ANNUAL_CAP }, (_, i) => ({
        id: `gc-cap-${i + 1}`,
        createdDate: '2026-08-01T10:00:00Z',
        notificationInfo: { personalizedMessage: `Reward [wingman-gc:ord-cap-old-${i + 1}] [ref:ref-capped]` },
      })),
    ];

    const paidOrders = [
      // 1. Valid 60m order >= 24h old -> SHOULD ISSUE
      {
        id: 'ord-valid-60m',
        status: 'APPROVED',
        paymentStatus: 'PAID',
        buyerInfo: { contactId: 'friend-1' },
        coupon: { name: 'Wingman ref:ref-valid', code: 'WINGMAN-AAAA1111' },
        lineItems: [
          {
            catalogReference: {
              catalogItemId: CAPTAIN_60_SERVICE_ID,
              options: { slot: { endDate: over24h } },
            },
          },
        ],
      },
      // 1b. Second valid order for same referrer (exercises contactCache hit & line-item slot.endDate) -> SHOULD ISSUE
      {
        id: 'ord-valid-60m-second',
        status: 'APPROVED',
        paymentStatus: 'PAID',
        buyerInfo: { contactId: 'friend-1b' },
        appliedDiscounts: [{ name: 'Wingman ref:ref-valid' }],
        createdDate: over24h,
        lineItems: [{ serviceId: CAPTAIN_60_SERVICE_ID, slot: { endDate: over24h } }],
      },
      // 2. Valid 90m order via appliedDiscounts & line-item bookingEndDate -> SHOULD ISSUE (even if contact lookup fails)
      {
        _id: 'ord-valid-90m',
        status: 'APPROVED',
        paymentStatus: 'PAID',
        buyerInfo: { contactId: 'friend-2' },
        appliedDiscounts: [{ coupon: { name: 'Wingman ref:ref-nocontact', code: 'WINGMAN-BBBB2222' } }],
        purchasedDate: over24h,
        lineItems: [{ serviceId: ULTIMATE_90_SERVICE_ID, bookingEndDate: over24h }],
      },
      // 3. Too recent (< 24h) -> SKIP
      {
        id: 'ord-too-recent',
        status: 'APPROVED',
        paymentStatus: 'PAID',
        buyerInfo: { contactId: 'friend-3' },
        coupon: { name: 'Wingman ref:ref-valid' },
        lineItems: [{ catalogReference: { catalogItemId: CAPTAIN_60_SERVICE_ID, options: { bookingEndDate: under24h } } }],
      },
      // 4. Cancelled order -> SKIP
      {
        id: 'ord-canceled',
        status: 'CANCELED',
        paymentStatus: 'PAID',
        buyerInfo: { contactId: 'friend-4' },
        coupon: { name: 'Wingman ref:ref-valid' },
        purchasedDate: over24h,
        lineItems: [{ serviceId: CAPTAIN_60_SERVICE_ID }],
      },
      // 5. Refunded order -> SKIP
      {
        id: 'ord-refunded',
        status: 'REFUNDED',
        paymentStatus: 'PAID',
        buyerInfo: { contactId: 'friend-5' },
        coupon: { name: 'Wingman ref:ref-valid' },
        purchasedDate: over24h,
        lineItems: [{ serviceId: CAPTAIN_60_SERVICE_ID }],
      },
      // 6. < 60m duration (30m Discovery & 45m Promo) -> SKIP
      {
        id: 'ord-30m',
        status: 'APPROVED',
        paymentStatus: 'PAID',
        buyerInfo: { contactId: 'friend-6' },
        coupon: { name: 'Wingman ref:ref-valid' },
        purchasedDate: over24h,
        lineItems: [{ serviceId: DISCOVERY_30_SERVICE_ID }],
      },
      {
        id: 'ord-45m',
        status: 'APPROVED',
        paymentStatus: 'PAID',
        buyerInfo: { contactId: 'friend-7' },
        coupon: { name: 'Wingman ref:ref-valid' },
        purchasedDate: over24h,
        lineItems: [{ serviceId: PROMO_45_SERVICE_ID }],
      },
      // 7. Already issued in Gift Cards (`[wingman-gc:ord-already-gc]`) -> SKIP (cron idempotency)
      {
        id: 'ord-already-gc',
        status: 'APPROVED',
        paymentStatus: 'PAID',
        buyerInfo: { contactId: 'friend-8' },
        coupon: { name: 'Wingman ref:ref-valid' },
        purchasedDate: over24h,
        lineItems: [{ serviceId: CAPTAIN_60_SERVICE_ID }],
      },
      // 8. Already issued in Loyalty account transactions (`[wingman-gc:ord-already-tx]`) -> SKIP
      {
        id: 'ord-already-tx',
        status: 'APPROVED',
        paymentStatus: 'PAID',
        buyerInfo: { contactId: 'friend-9' },
        coupon: { name: 'Wingman ref:ref-valid' },
        purchasedDate: over24h,
        lineItems: [{ serviceId: CAPTAIN_60_SERVICE_ID }],
      },
      // 9. Referrer at annual cap (10) -> SKIP
      {
        id: 'ord-over-cap',
        status: 'APPROVED',
        paymentStatus: 'PAID',
        buyerInfo: { contactId: 'friend-10' },
        coupon: { name: 'Wingman ref:ref-capped' },
        purchasedDate: over24h,
        lineItems: [{ serviceId: CAPTAIN_60_SERVICE_ID }],
      },
      // 10. Self-referral order where buyer === referrer -> SKIP
      {
        id: 'ord-self',
        status: 'APPROVED',
        paymentStatus: 'PAID',
        buyerInfo: { contactId: 'ref-valid' },
        coupon: { name: 'Wingman ref:ref-valid' },
        purchasedDate: over24h,
        lineItems: [{ serviceId: CAPTAIN_60_SERVICE_ID }],
      },
      // 11. Unrelated non-Wingman order -> SKIP
      {
        id: 'ord-regular',
        status: 'APPROVED',
        paymentStatus: 'PAID',
        buyerInfo: { contactId: 'friend-11' },
        purchasedDate: over24h,
        lineItems: [{ serviceId: CAPTAIN_60_SERVICE_ID }],
      },
    ];

    const issuedPayloads: Array<Record<string, unknown>> = [];
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string, init?: RequestInit) => {
        if (url.endsWith('/oauth2/token')) return jsonResponse({ access_token: 'tok-settle', expires_in: 3600 });
        if (url.endsWith('/gift-cards/v1/gift-cards/query')) {
          return jsonResponse({ giftCards: existingGiftCards, pagingMetadata: { hasNext: false } });
        }
        if (url.endsWith('/stores/v2/coupons/query')) {
          return jsonResponse({ coupons: [{ id: 'cpn-settle-1', numberOfUsages: 1 }], totalResults: 1 });
        }
        if (url.endsWith('/ecom/v1/orders/search')) {
          return jsonResponse({ orders: paidOrders, metadata: { hasNext: false } });
        }
        if (url.endsWith('/loyalty-accounts/v1/accounts/query')) {
          const body = JSON.parse(String(init?.body)) as { query: { filter: { contactId: { $eq: string } } } };
          const cid = body.query.filter.contactId.$eq;
          if (cid === 'ref-valid') {
            return jsonResponse({ loyaltyAccounts: [{ id: 'acc-ref-valid', contactId: cid, points: { balance: 100 } }] });
          }
          return jsonResponse({ loyaltyAccounts: [] });
        }
        if (url.endsWith('/loyalty-transactions/v1/loyalty-transactions/query')) {
          return jsonResponse({
            loyaltyTransactions: [
              { id: 'tx-prev', transactionType: 'ADJUST', amount: 0, description: 'Reward [wingman-gc:ord-already-tx]', createdDate: '2026-10-01T00:00:00Z' },
            ],
          });
        }
        if (url.endsWith('/contacts/v4/contacts/ref-valid')) {
          return jsonResponse({
            contact: {
              primaryInfo: { email: 'referrer@simdream.test' },
              info: { name: { first: 'Avi', last: 'Levi' } },
            },
          });
        }
        if (url.endsWith('/contacts/v4/contacts/ref-nocontact')) {
          return jsonResponse({}, 404);
        }
        if (url.includes('/contacts/v4/contacts/friend-')) {
          return jsonResponse({}, 404);
        }
        if (url.includes('/extended-bookings/query')) {
          return jsonResponse({ extendedBookings: [] });
        }
        if (url.endsWith('/gift-cards/v1/gift-cards')) {
          const payload = JSON.parse(String(init?.body)) as Record<string, unknown>;
          issuedPayloads.push(payload);
          const idx = issuedPayloads.length;
          return jsonResponse({ giftCard: { id: `gc-new-${idx}`, code: `GC-NEW-${idx}` } });
        }
        throw new Error(`Unexpected URL: ${url}`);
      })
    );

    const result = await settleEligibleWingmanReferrals({ now: settledNow });
    expect(result.inspectedCount).toBe(12);
    expect(result.issuedCount).toBe(3);
    expect(result.skippedCount).toBe(9);
    expect(result.failedCount).toBe(0);
    expect(result.failed).toEqual([]);
    expect(result.issued).toEqual([
      {
        orderId: 'ord-valid-60m',
        referrerContactId: 'ref-valid',
        giftCardId: 'gc-new-1',
        code: 'GC-NEW-1',
        amountIls: 100,
      },
      {
        orderId: 'ord-valid-60m-second',
        referrerContactId: 'ref-valid',
        giftCardId: 'gc-new-2',
        code: 'GC-NEW-2',
        amountIls: 100,
      },
      {
        orderId: 'ord-valid-90m',
        referrerContactId: 'ref-nocontact',
        giftCardId: 'gc-new-3',
        code: 'GC-NEW-3',
        amountIls: 100,
      },
    ]);
    expect(issuedPayloads[0]).toMatchObject({
      idempotencyKey: 'referral-gc:ord-valid-60m',
      giftCard: {
        initialValue: { amount: '100' },
        currency: 'ILS',
        notificationInfo: {
          recipient: { email: 'referrer@simdream.test', name: 'Avi Levi' },
        },
      },
    });
    expect(issuedPayloads[2]).toMatchObject({
      idempotencyKey: 'referral-gc:ord-valid-90m',
    });
  });

  it('isolates per-order settlement failures, skips disabledDate gift cards, sends Wix /send-email for masked codes, and caps pendingCount at WINGMAN_ANNUAL_CAP', async () => {
    stubManagedAppEnv();
    resetWingmanReferralReadCacheForTests();
    const errSpy = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    vi.stubEnv('SENDGRID_API_KEY', 'SG.test-key-for-unit-tests');

    const wixSendEmailCalls: Array<{ url: string; body: Record<string, unknown> }> = [];
    const sendgridCalls: string[] = [];
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string, init?: RequestInit) => {
        if (url === 'https://api.sendgrid.com/v3/mail/send') {
          sendgridCalls.push(url);
          return new Response(null, { status: 202 });
        }
        if (url.endsWith('/oauth2/token')) return jsonResponse({ access_token: 'tok-iso', expires_in: 3600 });
        if (url.endsWith('/gift-cards/v1/gift-cards/query')) {
          // 10 disabled cards for ref-ok + 1 disabled card for ord-gc-ok -> NONE should count toward cap or block re-issue!
          return jsonResponse({
            giftCards: Array.from({ length: WINGMAN_ANNUAL_CAP }, (_, i) => ({
              id: `gc-disabled-${i}`,
              createdDate: '2026-08-01T10:00:00Z',
              disabledDate: '2026-08-02T10:00:00Z',
              notificationInfo: {
                personalizedMessage: `Reward [wingman-gc:${i === 0 ? 'ord-gc-ok' : `ord-dis-${i}`}] [ref:ref-ok]`,
              },
            })),
            pagingMetadata: { hasNext: false },
          });
        }
        if (url.endsWith('/stores/v2/coupons/query')) {
          return jsonResponse({ coupons: [{ id: 'cpn-iso-used', numberOfUsages: 1 }], totalResults: 1 });
        }
        if (url.endsWith('/ecom/v1/orders/search')) {
          return jsonResponse({
            orders: [
              // Order 1 fails gift card creation with 502 -> isolated into `failed`
              {
                id: 'ord-gc-fail',
                status: 'APPROVED',
                paymentStatus: 'PAID',
                buyerInfo: { contactId: 'friend-x' },
                coupon: { name: 'Wingman ref:ref-x' },
                purchasedDate: '2026-11-10T10:00:00.000Z',
                lineItems: [{ serviceId: CAPTAIN_60_SERVICE_ID, slot: { endDate: '2026-11-12T11:00:00.000Z' } }],
              },
              // Order 2 still settles and returns masked code -> calls Wix /send-email instead of SendGrid!
              {
                id: 'ord-gc-ok',
                status: 'APPROVED',
                paymentStatus: 'PAID',
                buyerInfo: { contactId: 'friend-ok' },
                coupon: { name: 'Wingman ref:ref-ok' },
                purchasedDate: '2026-11-10T10:00:00.000Z',
                lineItems: [{ serviceId: CAPTAIN_60_SERVICE_ID, slot: { endDate: '2026-11-12T11:00:00.000Z' } }],
              },
            ],
            metadata: { hasNext: false },
          });
        }
        if (url.endsWith('/loyalty-accounts/v1/accounts/query')) return jsonResponse({ loyaltyAccounts: [] });
        if (url.endsWith('/contacts/v4/contacts/ref-x')) return jsonResponse({}, 404);
        if (url.endsWith('/contacts/v4/contacts/ref-ok')) {
          return jsonResponse({ contact: { primaryInfo: { email: 'masked.ref@pilots.test' } } });
        }
        if (url.includes('/contacts/v4/contacts/friend-')) {
          return jsonResponse({}, 404);
        }
        if (url.includes('/extended-bookings/query')) {
          return jsonResponse({ extendedBookings: [] });
        }
        if (url.endsWith('/gift-cards/v1/gift-cards')) {
          const body = JSON.parse(String(init?.body)) as { idempotencyKey: string };
          if (body.idempotencyKey === 'referral-gc:ord-gc-fail') return jsonResponse({ error: 'gc down' }, 502);
          return jsonResponse({ giftCard: { id: 'gc-masked-1', code: '****-9876' } });
        }
        if (url === 'https://www.wixapis.com/gift-cards/v1/gift-cards/gc-masked-1/send-email') {
          wixSendEmailCalls.push({ url, body: JSON.parse(String(init?.body)) as Record<string, unknown> });
          return jsonResponse({});
        }
        throw new Error(`Unexpected URL: ${url}`);
      })
    );

    const settled = await settleEligibleWingmanReferrals({ now: NOW });
    expect(settled).toEqual({
      inspectedCount: 2,
      issuedCount: 1,
      skippedCount: 0,
      failedCount: 1,
      issued: [{ orderId: 'ord-gc-ok', referrerContactId: 'ref-ok', giftCardId: 'gc-masked-1', code: '****-9876', amountIls: 100 }],
      failed: [{ orderId: 'ord-gc-fail', referrerContactId: 'ref-x', status: 502 }],
    });
    expect(wixSendEmailCalls).toEqual([
      { url: 'https://www.wixapis.com/gift-cards/v1/gift-cards/gc-masked-1/send-email', body: { recipientEmail: 'masked.ref@pilots.test' } },
    ]);
    expect(sendgridCalls).toHaveLength(0);
    expect(errSpy).toHaveBeenCalled();

    // Direct sendWixGiftCardEmail guard on blank id
    expect(await sendWixGiftCardEmail('   ')).toBe(false);

    // getMemberWingmanReferralStatus caps pendingCount at Math.max(0, WINGMAN_ANNUAL_CAP - annualRewardedCount)
    resetManagedWixAppAuthForTests();
    resetWingmanReferralReadCacheForTests();
    vi.stubEnv(WIX_LOYALTY_REFERRAL_SECRET_ENV, REFERRAL_SECRET);
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string) => {
        if (url.endsWith('/oauth2/token')) return jsonResponse({ access_token: 'tok-cap-pend', expires_in: 3600 });
        if (url.endsWith('/referral-customers/v1/referring-customers')) return jsonResponse({}, 404);
        if (url.endsWith('/gift-cards/v1/gift-cards/query')) {
          return jsonResponse({
            giftCards: Array.from({ length: WINGMAN_ANNUAL_CAP - 1 }, (_, i) => ({
              id: `gc-near-cap-${i}`,
              createdDate: '2026-08-01T10:00:00Z',
              notificationInfo: { personalizedMessage: `Reward [wingman-gc:ord-done-${i}] [ref:ref-near-cap]` },
            })),
            pagingMetadata: { hasNext: false },
          });
        }
        if (url.endsWith('/stores/v2/coupons/query')) {
          return jsonResponse({ coupons: [{ id: 'cpn-nc-used', numberOfUsages: 1 }], totalResults: 1 });
        }
        if (url.endsWith('/ecom/v1/orders/search')) {
          return jsonResponse({
            orders: ['p1', 'p2', 'p3'].map((id) => ({
              id: `ord-${id}`,
              status: 'APPROVED',
              paymentStatus: 'PAID',
              buyerInfo: { contactId: `friend-${id}` },
              coupon: { name: 'Wingman ref:ref-near-cap' },
              lineItems: [{ serviceId: CAPTAIN_60_SERVICE_ID }],
            })),
            metadata: { hasNext: false },
          });
        }
        throw new Error(`Unexpected URL: ${url}`);
      })
    );
    const nearCapStatus = await getMemberWingmanReferralStatus({
      memberId: 'm-nc',
      contactId: 'ref-near-cap',
      snapshot: {
        accountId: 'acc-nc',
        balanceIls: 690,
        totalEarnedIls: 690,
        rank: { id: 'cadet', minFlights24m: 0, minSpendIls24m: 0, multiplier: 1, trackShortcut: null, annualOffPeakUpgrades: 0, earlyAccessHours: 0 },
        couponRank: 'cadet',
        nextRank: null,
        qualifyingFlights24m: 1,
        qualifyingSpendIls24m: 690,
        withinCurrencyWindow: true,
        currencyWindowEndsAt: '2027-02-01',
        recentTransactions: [],
      },
      now: NOW,
    });
    expect(nearCapStatus.annualRewardedCount).toBe(WINGMAN_ANNUAL_CAP - 1);
    expect(nearCapStatus.pendingCount).toBe(1);
  });

  it('sends SendGrid Wingman Gift Card email when SENDGRID_API_KEY is configured, skips when unconfigured, and never fails settlement on SendGrid 500', async () => {
    stubManagedAppEnv();
    const errSpy = vi.spyOn(console, 'error').mockImplementation(() => undefined);

    const makeWixFetch = (sendgridStatus: number | null) => {
      const sendgridCalls: Array<{ headers: Record<string, string>; body: Record<string, unknown> }> = [];
      const fetchMock = vi.fn(async (url: string, init?: RequestInit) => {
        if (url === 'https://api.sendgrid.com/v3/mail/send') {
          sendgridCalls.push({
            headers: (init?.headers ?? {}) as Record<string, string>,
            body: JSON.parse(String(init?.body)) as Record<string, unknown>,
          });
          return new Response(sendgridStatus === 202 ? null : 'sg-err', { status: sendgridStatus ?? 202 });
        }
        if (url.endsWith('/oauth2/token')) return jsonResponse({ access_token: 'tok-sg', expires_in: 3600 });
        if (url.endsWith('/gift-cards/v1/gift-cards/query')) return jsonResponse({ giftCards: [] });
        if (url.endsWith('/stores/v2/coupons/query')) {
          return jsonResponse({ coupons: [{ id: 'cpn-sg-used', numberOfUsages: 1 }], totalResults: 1 });
        }
        if (url.endsWith('/ecom/v1/orders/search')) {
          return jsonResponse({
            orders: [
              {
                id: 'ord-sg-1',
                status: 'APPROVED',
                paymentStatus: 'PAID',
                buyerInfo: { contactId: 'friend-sg' },
                coupon: { name: 'Wingman ref:ref-sg' },
                purchasedDate: '2026-11-10T10:00:00.000Z',
                lineItems: [{ serviceId: CAPTAIN_60_SERVICE_ID, slot: { endDate: '2026-11-12T11:00:00.000Z' } }],
              },
            ],
          });
        }
        if (url.endsWith('/loyalty-accounts/v1/accounts/query')) return jsonResponse({ loyaltyAccounts: [] });
        if (url.endsWith('/contacts/v4/contacts/ref-sg')) {
          return jsonResponse({
            contact: {
              primaryInfo: { email: 'captain.sg@pilots.test' },
              info: { name: { first: 'Noa', last: 'Cohen' } },
            },
          });
        }
        if (url.endsWith('/contacts/v4/contacts/friend-sg')) return jsonResponse({}, 404);
        if (url.includes('/extended-bookings/query')) return jsonResponse({ extendedBookings: [] });
        if (url.endsWith('/gift-cards/v1/gift-cards')) {
          return jsonResponse({ giftCard: { id: 'gc-sg-1', code: 'GC-SG-1001' } });
        }
        throw new Error(`Unexpected URL: ${url}`);
      });
      return { fetchMock, sendgridCalls };
    };

    // 1. Unconfigured SENDGRID_API_KEY -> skips cleanly without calling SendGrid
    vi.stubEnv('SENDGRID_API_KEY', '');
    const unconfigured = makeWixFetch(202);
    vi.stubGlobal('fetch', unconfigured.fetchMock);
    const resUnconfigured = await settleEligibleWingmanReferrals({ now: NOW });
    expect(resUnconfigured.issuedCount).toBe(1);
    expect(unconfigured.sendgridCalls).toHaveLength(0);

    // 2. Configured SENDGRID_API_KEY -> sends SendGrid transactional email with minted code
    resetManagedWixAppAuthForTests();
    vi.stubEnv('SENDGRID_API_KEY', 'SG.test-key-for-unit-tests');
    const configured = makeWixFetch(202);
    vi.stubGlobal('fetch', configured.fetchMock);
    const resConfigured = await settleEligibleWingmanReferrals({ now: NOW });
    expect(resConfigured.issuedCount).toBe(1);
    expect(configured.sendgridCalls).toHaveLength(1);
    expect(configured.sendgridCalls[0]?.headers.Authorization).toBe('Bearer SG.test-key-for-unit-tests');
    expect(JSON.stringify(configured.sendgridCalls[0]?.body)).toContain('captain.sg@pilots.test');
    expect(JSON.stringify(configured.sendgridCalls[0]?.body)).toContain('GC-SG-1001');

    // 3. SendGrid returns 500 -> settlement STILL succeeds without throwing
    resetManagedWixAppAuthForTests();
    vi.stubEnv('SENDGRID_API_KEY', 'SG.test-key-for-unit-tests');
    const failing = makeWixFetch(500);
    vi.stubGlobal('fetch', failing.fetchMock);
    const resFailing = await settleEligibleWingmanReferrals({ now: NOW });
    expect(resFailing.issuedCount).toBe(1);
    expect(resFailing.issued[0]?.code).toBe('GC-SG-1001');
    expect(failing.sendgridCalls).toHaveLength(1);
    expect(errSpy).toHaveBeenCalled();
  });

  it('Bug #1 & #11 regression: resolves bookingId catalogItemId for serviceId + endDate, fails closed on unknown duration, and throws on strict pagination truncation', async () => {
    stubManagedAppEnv();
    const BK_COMPLETED = '11111111-1111-4111-8111-111111111111';
    const BK_FUTURE = '22222222-2222-4222-8222-222222222222';
    const BK_UNKNOWN = '33333333-3333-4333-8333-333333333333';

    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string) => {
        if (url.endsWith('/oauth2/token')) return jsonResponse({ access_token: 'tok-bk', expires_in: 3600 });
        if (url.endsWith('/gift-cards/v1/gift-cards/query')) return jsonResponse({ giftCards: [] });
        if (url.endsWith('/stores/v2/coupons/query')) {
          return jsonResponse({ coupons: [{ id: 'cpn-bk-used', numberOfUsages: 1 }], totalResults: 1 });
        }
        if (url.endsWith('/ecom/v1/orders/search')) {
          return jsonResponse({
            orders: [
              // 1. Booking completed >24h ago (60m) -> SHOULD ISSUE
              {
                id: 'ord-bk-completed',
                status: 'APPROVED',
                paymentStatus: 'PAID',
                buyerInfo: { contactId: 'friend-c' },
                coupon: { name: 'Wingman ref:ref-bk' },
                purchasedDate: '2026-11-01T10:00:00.000Z',
                lineItems: [{ catalogReference: { catalogItemId: BK_COMPLETED } }],
              },
              // 2. Purchased >24h ago, BUT booking endDate is in the future -> MUST SKIP!
              {
                id: 'ord-bk-future',
                status: 'APPROVED',
                paymentStatus: 'PAID',
                buyerInfo: { contactId: 'friend-f' },
                coupon: { name: 'Wingman ref:ref-bk' },
                purchasedDate: '2026-11-01T10:00:00.000Z',
                lineItems: [{ catalogReference: { catalogItemId: BK_FUTURE } }],
              },
              // 3. Unresolved / non-flight item (empty durations) -> MUST FAIL CLOSED (SKIP)!
              {
                id: 'ord-bk-unknown',
                status: 'APPROVED',
                paymentStatus: 'PAID',
                buyerInfo: { contactId: 'friend-u' },
                coupon: { name: 'Wingman ref:ref-bk' },
                purchasedDate: '2026-11-01T10:00:00.000Z',
                lineItems: [{ catalogReference: { catalogItemId: BK_UNKNOWN } }],
              },
            ],
          });
        }
        if (url.includes('/extended-bookings/query')) {
          return jsonResponse({
            extendedBookings: [
              {
                booking: {
                  id: BK_COMPLETED,
                  status: 'CONFIRMED',
                  startDate: '2026-11-13T10:00:00.000Z',
                  endDate: '2026-11-13T11:00:00.000Z',
                  bookedEntity: { slot: { serviceId: CAPTAIN_60_SERVICE_ID } },
                },
              },
              {
                booking: {
                  id: BK_FUTURE,
                  status: 'CONFIRMED',
                  startDate: '2026-12-01T10:00:00.000Z',
                  endDate: '2026-12-01T11:00:00.000Z',
                  bookedEntity: { slot: { serviceId: CAPTAIN_60_SERVICE_ID } },
                },
              },
            ],
          });
        }
        if (url.endsWith('/loyalty-accounts/v1/accounts/query')) return jsonResponse({ loyaltyAccounts: [] });
        if (url.endsWith('/contacts/v4/contacts/ref-bk')) return jsonResponse({}, 404);
        if (url.includes('/contacts/v4/contacts/friend-')) return jsonResponse({}, 404);
        if (url.endsWith('/gift-cards/v1/gift-cards')) {
          return jsonResponse({ giftCard: { id: 'gc-bk-1', code: 'GC-BK-1' } });
        }
        throw new Error(`Unexpected URL: ${url}`);
      })
    );

    const settled = await settleEligibleWingmanReferrals({ now: NOW });
    expect(settled.issuedCount).toBe(1);
    expect(settled.skippedCount).toBe(2);
    expect(settled.issued[0]?.orderId).toBe('ord-bk-completed');

    // Strict pagination truncation guard on queryWixGiftCardsSince & searchPaidWixOrders
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string) => {
        if (url.endsWith('/gift-cards/v1/gift-cards/query')) {
          return jsonResponse({
            giftCards: [{ id: 'gc-p' }],
            pagingMetadata: { hasNext: true, cursors: { next: 'more' } },
          });
        }
        if (url.endsWith('/ecom/v1/orders/search')) {
          return jsonResponse({
            orders: [{ id: 'ord-p' }],
            metadata: { hasNext: true, cursors: { next: 'more' } },
          });
        }
        throw new Error(`Unexpected URL: ${url}`);
      })
    );
    await expect(queryWixGiftCardsSince('2026-01-01T00:00:00Z', { maxPages: 1, strict: true })).rejects.toMatchObject({ status: 502 });
    const mkErr = (s: number, m: string) => new WingmanReferralError('upstream', s, m);
    await expect(searchPaidWixOrders(mkErr, { maxPages: 1, strict: true })).rejects.toMatchObject({ status: 502 });
  });

  it('Round 15 #5 regression: skips orders without confirmed booking endDate (no purchasedDate fallback), skips CANCELED bookings, and resolves explicit bookingId alongside serviceId', async () => {
    stubManagedAppEnv();
    const BK_CANCELED = '44444444-4444-4444-8444-444444444444';
    const BK_CONFIRMED_BY_ID = '55555555-5555-4555-8555-555555555555';

    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string) => {
        if (url.endsWith('/oauth2/token')) return jsonResponse({ access_token: 'tok-r15-5', expires_in: 3600 });
        if (url.endsWith('/gift-cards/v1/gift-cards/query')) return jsonResponse({ giftCards: [] });
        if (url.endsWith('/stores/v2/coupons/query')) {
          return jsonResponse({ coupons: [{ id: 'cpn-r15-used', numberOfUsages: 1 }], totalResults: 1 });
        }
        if (url.endsWith('/ecom/v1/orders/search')) {
          return jsonResponse({
            orders: [
              // (a) Purchased > 24h ago with NO booking endDate -> MUST SKIP (never fall back to purchasedDate!)
              {
                id: 'ord-no-enddate',
                status: 'APPROVED',
                paymentStatus: 'PAID',
                buyerInfo: { contactId: 'friend-noend' },
                coupon: { name: 'Wingman ref:ref-r15' },
                purchasedDate: '2026-11-01T10:00:00.000Z',
                lineItems: [{ serviceId: CAPTAIN_60_SERVICE_ID }],
              },
              // (b) Booking CANCELED even though endDate is > 24h ago -> MUST SKIP!
              {
                id: 'ord-bk-canceled',
                status: 'APPROVED',
                paymentStatus: 'PAID',
                buyerInfo: { contactId: 'friend-can' },
                coupon: { name: 'Wingman ref:ref-r15' },
                purchasedDate: '2026-11-01T10:00:00.000Z',
                lineItems: [{ serviceId: CAPTAIN_60_SERVICE_ID, bookingId: BK_CANCELED }],
              },
              // (c) Line item has serviceId + explicit bookingId (no inline slot.endDate) -> fetches booking & settles when CONFIRMED
              {
                id: 'ord-bk-explicit-confirmed',
                status: 'APPROVED',
                paymentStatus: 'PAID',
                buyerInfo: { contactId: 'friend-ok' },
                coupon: { name: 'Wingman ref:ref-r15' },
                purchasedDate: '2026-11-01T10:00:00.000Z',
                lineItems: [{ serviceId: CAPTAIN_60_SERVICE_ID, bookingId: BK_CONFIRMED_BY_ID }],
              },
            ],
          });
        }
        if (url.includes('/extended-bookings/query')) {
          return jsonResponse({
            extendedBookings: [
              {
                booking: {
                  id: BK_CANCELED,
                  status: 'CANCELED',
                  startDate: '2026-11-10T10:00:00.000Z',
                  endDate: '2026-11-10T11:00:00.000Z',
                  bookedEntity: { slot: { serviceId: CAPTAIN_60_SERVICE_ID } },
                },
              },
              {
                booking: {
                  id: BK_CONFIRMED_BY_ID,
                  status: 'CONFIRMED',
                  startDate: '2026-11-13T10:00:00.000Z',
                  endDate: '2026-11-13T11:00:00.000Z',
                  bookedEntity: { slot: { serviceId: CAPTAIN_60_SERVICE_ID } },
                },
              },
            ],
          });
        }
        if (url.endsWith('/loyalty-accounts/v1/accounts/query')) return jsonResponse({ loyaltyAccounts: [] });
        if (url.endsWith('/contacts/v4/contacts/ref-r15')) return jsonResponse({}, 404);
        if (url.includes('/contacts/v4/contacts/friend-')) return jsonResponse({}, 404);
        if (url.endsWith('/gift-cards/v1/gift-cards')) {
          return jsonResponse({ giftCard: { id: 'gc-r15-ok', code: 'GC-R15-OK' } });
        }
        throw new Error(`Unexpected URL: ${url}`);
      })
    );

    const settled = await settleEligibleWingmanReferrals({ now: NOW });
    expect(settled.inspectedCount).toBe(3);
    expect(settled.issuedCount).toBe(1);
    expect(settled.skippedCount).toBe(2);
    expect(settled.issued[0]?.orderId).toBe('ord-bk-explicit-confirmed');
  });

  it('Audit #4: dedupes repeat email/phone Wingman claims via coupon tags and skips settlement when buyer matches referrer email/phone or has a prior confirmed booking', async () => {
    stubManagedAppEnv();
    resetWingmanReferralReadCacheForTests();
    const referralCode = await issueWingmanReferralCode({
      contactId: 'contact-ref-a4',
      memberId: 'member-ref-a4',
      secret: REFERRAL_SECRET,
    });

    // 1. In-memory coupon + contact store verifying clean `{ 'specification.code': { $eq } }` query & Contacts V4 phone dedup
    const createdCoupons: Array<{ code: string; name: string }> = [];
    const storedContacts: Array<{ id: string; phones: string[]; labelKeys: string[] }> = [];
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string, init?: RequestInit) => {
        if (url.endsWith('/oauth2/token')) return jsonResponse({ access_token: 'tok-a4-dedup', expires_in: 3600 });
        if (url.endsWith('/contacts/v4/contacts/contact-ref-a4')) {
          return jsonResponse({ contact: { primaryInfo: { email: 'ref.a4@pilots.test', phone: '+972501112222' } } });
        }
        if (url.includes('/extended-bookings/query')) return jsonResponse({ extendedBookings: [] });
        if (url.endsWith('/gift-cards/v1/gift-cards/query')) return jsonResponse({ giftCards: [] });
        if (url.endsWith('/contacts/v4/labels')) {
          return jsonResponse({ label: { key: 'custom.wingman-referred' } });
        }
        if (url.endsWith('/contacts/v4/contacts/query')) {
          const raw = String(init?.body ?? '');
          const matched = storedContacts.filter((c) => c.phones.some((p) => raw.includes(p)));
          return jsonResponse({
            contacts: matched.map((c) => ({ id: c.id, info: { labelKeys: { items: c.labelKeys } } })),
          });
        }
        if (url.endsWith('/contacts/v4/contacts')) {
          const body = JSON.parse(String(init?.body)) as {
            info?: { phones?: { items?: Array<{ phone?: string }> }; labelKeys?: { items?: string[] } };
          };
          const phone = body.info?.phones?.items?.[0]?.phone ?? '';
          storedContacts.push({
            id: `c-friend-${storedContacts.length + 1}`,
            phones: phone ? [phone, phone.replace(/\D/g, ''), '+972524445566'] : [],
            labelKeys: body.info?.labelKeys?.items ?? [],
          });
          return jsonResponse({ contact: { id: `c-friend-${storedContacts.length}` } });
        }
        if (url.endsWith('/stores/v2/coupons/query')) {
          const body = JSON.parse(String(init?.body)) as { query: { filter: string } };
          const filter = JSON.parse(body.query.filter) as Record<string, unknown>;
          expect(Object.keys(filter)).toEqual(['specification.code']);
          const codeEq = (filter['specification.code'] as { $eq?: string } | undefined)?.$eq;
          const matched = createdCoupons.filter((c) => codeEq && c.code === codeEq);
          return jsonResponse({ coupons: matched.map((c, idx) => ({ id: `cpn-${idx}`, specification: c })) });
        }
        if (url.endsWith('/stores/v2/coupons')) {
          const body = JSON.parse(String(init?.body)) as { specification: { code: string; name: string } };
          createdCoupons.push({ code: body.specification.code, name: body.specification.name });
          return jsonResponse({ id: `cpn-new-${createdCoupons.length}` });
        }
        throw new Error(`Unexpected URL: ${url}`);
      })
    );

    const firstClaim = await claimWingmanFriendCoupon({
      referralCode,
      friendEmail: 'first.friend@gmail.com',
      friendPhone: '052-444-5566',
      secret: REFERRAL_SECRET,
      now: NOW,
    });
    expect(firstClaim.code).toMatch(/^WINGMAN-/);
    expect(createdCoupons).toHaveLength(1);

    // Repeat claim with burner email + SAME phone matches Contacts V4 `"Wingman Referred"` label -> 409 existing-customer!
    await expect(
      claimWingmanFriendCoupon({
        referralCode,
        friendEmail: 'burner.second@example.com',
        friendPhone: '+972 52-444-5566',
        secret: REFERRAL_SECRET,
        now: NOW,
      })
    ).rejects.toMatchObject({ code: 'existing-customer', status: 409 });

    // Repeat claim with Gmail +alias email + different phone hashes to SAME `WINGMAN-*` code -> 409 existing-customer!
    await expect(
      claimWingmanFriendCoupon({
        referralCode,
        friendEmail: 'first.friend+alias@googlemail.com',
        friendPhone: '054-999-0000',
        secret: REFERRAL_SECRET,
        now: NOW,
      })
    ).rejects.toMatchObject({ code: 'existing-customer', status: 409 });

    // 2. settleEligibleWingmanReferrals skips buyer matching referrer email/phone AND skips buyer with prior confirmed booking
    resetManagedWixAppAuthForTests();
    const mintedOrderIds: string[] = [];
    const seenSettleBookingBodies: string[] = [];
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string, init?: RequestInit) => {
        if (url.endsWith('/oauth2/token')) return jsonResponse({ access_token: 'tok-a4-settle', expires_in: 3600 });
        if (url.endsWith('/gift-cards/v1/gift-cards/query')) return jsonResponse({ giftCards: [], pagingMetadata: { hasNext: false } });
        if (url.endsWith('/stores/v2/coupons/query')) return jsonResponse({ coupons: [{ id: 'cpn-a4', numberOfUsages: 1 }], totalResults: 1 });
        if (url.endsWith('/ecom/v1/orders/search')) {
          return jsonResponse({
            orders: [
              // (a) Different contactId, but buyer email matches referrer email via Gmail +alias -> SKIP (self-referral)
              {
                id: 'ord-self-email',
                status: 'APPROVED',
                paymentStatus: 'PAID',
                buyerInfo: { contactId: 'contact-alt-self-email', email: 'ref.a4+second@gmail.com' },
                coupon: { name: 'Wingman ref:contact-ref-a4' },
                purchasedDate: '2026-11-10T10:00:00.000Z',
                lineItems: [{ serviceId: CAPTAIN_60_SERVICE_ID, slot: { endDate: '2026-11-12T11:00:00.000Z' } }],
              },
              // (b) Different contactId, but buyer contact phone matches referrer phone -> SKIP (self-referral)
              {
                id: 'ord-self-phone',
                status: 'APPROVED',
                paymentStatus: 'PAID',
                buyerInfo: { contactId: 'contact-alt-self-phone', email: 'throwaway@example.com' },
                coupon: { name: 'Wingman ref:contact-ref-a4' },
                purchasedDate: '2026-11-10T10:00:00.000Z',
                lineItems: [{ serviceId: CAPTAIN_60_SERVICE_ID, slot: { endDate: '2026-11-12T11:00:00.000Z' } }],
              },
              // (c) Returning customer who already flew in October -> SKIP (existing customer)
              {
                id: 'ord-returning-buyer',
                status: 'APPROVED',
                paymentStatus: 'PAID',
                buyerInfo: { contactId: 'contact-returning-pilot', email: 'returning@pilots.test' },
                coupon: { name: 'Wingman ref:contact-ref-a4' },
                purchasedDate: '2026-11-10T10:00:00.000Z',
                lineItems: [{ serviceId: CAPTAIN_60_SERVICE_ID, slot: { endDate: '2026-11-12T11:00:00.000Z' } }],
              },
              // (c2) Burner email + new contactId, but phone resolves via Contacts V4 to returning pilot -> SKIP via contactId (never booking.contactDetails.phone)
              {
                id: 'ord-returning-phone-buyer',
                status: 'APPROVED',
                paymentStatus: 'PAID',
                buyerInfo: { contactId: 'contact-burner-phone-buyer', email: 'burner.phone@pilots.test' },
                billingInfo: { contactDetails: { phone: '052-888-7777' } },
                coupon: { name: 'Wingman ref:contact-ref-a4' },
                purchasedDate: '2026-11-10T10:00:00.000Z',
                lineItems: [{ serviceId: CAPTAIN_60_SERVICE_ID, slot: { endDate: '2026-11-12T11:00:00.000Z' } }],
              },
              // (d) Genuine brand-new first-time friend with a phone -> SHOULD ISSUE (without ever sending booking.contactDetails.phone)
              {
                id: 'ord-legit-friend',
                status: 'APPROVED',
                paymentStatus: 'PAID',
                buyerInfo: { contactId: 'contact-legit-friend', email: 'brandnew@pilots.test' },
                billingInfo: { contactDetails: { phone: '054-123-4567' } },
                coupon: { name: 'Wingman ref:contact-ref-a4' },
                purchasedDate: '2026-11-10T10:00:00.000Z',
                lineItems: [{ serviceId: CAPTAIN_60_SERVICE_ID, slot: { endDate: '2026-11-12T11:00:00.000Z' } }],
              },
            ],
            metadata: { hasNext: false },
          });
        }
        if (url.endsWith('/loyalty-accounts/v1/accounts/query')) return jsonResponse({ loyaltyAccounts: [] });
        if (url.endsWith('/contacts/v4/contacts/query')) {
          const rawBody = String(init?.body ?? '');
          if (rawBody.includes('+972528887777')) {
            return jsonResponse({ contacts: [{ id: 'contact-prior-phone-owner' }] });
          }
          return jsonResponse({ contacts: [] });
        }
        if (url.endsWith('/contacts/v4/contacts/contact-ref-a4')) {
          return jsonResponse({ contact: { primaryInfo: { email: 'refa4@gmail.com', phone: '+972501112222' } } });
        }
        if (url.endsWith('/contacts/v4/contacts/contact-alt-self-phone')) {
          return jsonResponse({ contact: { primaryInfo: { email: 'throwaway@example.com', phone: '050-111-2222' } } });
        }
        if (url.includes('/contacts/v4/contacts/contact-')) return jsonResponse({}, 404);
        if (url.includes('/extended-bookings/query')) {
          const rawBody = String(init?.body ?? '');
          seenSettleBookingBodies.push(rawBody);
          if (
            rawBody.includes('contact-returning-pilot') ||
            rawBody.includes('returning@pilots.test') ||
            rawBody.includes('contact-prior-phone-owner')
          ) {
            return jsonResponse({
              extendedBookings: [
                {
                  booking: {
                    id: 'bk-prior-october',
                    status: 'CONFIRMED',
                    startDate: '2026-10-05T10:00:00.000Z',
                    endDate: '2026-10-05T11:00:00.000Z',
                  },
                },
              ],
            });
          }
          return jsonResponse({ extendedBookings: [] });
        }
        if (url.endsWith('/gift-cards/v1/gift-cards')) {
          const body = JSON.parse(String(init?.body)) as { idempotencyKey: string };
          mintedOrderIds.push(body.idempotencyKey);
          return jsonResponse({ giftCard: { id: 'gc-legit-1', code: 'GC-LEGIT-1' } });
        }
        throw new Error(`Unexpected URL: ${url}`);
      })
    );

    const settleRes = await settleEligibleWingmanReferrals({ now: NOW });
    expect(settleRes.inspectedCount).toBe(5);
    expect(settleRes.issuedCount).toBe(1);
    expect(settleRes.skippedCount).toBe(4);
    expect(mintedOrderIds).toEqual(['referral-gc:ord-legit-friend']);
    expect(seenSettleBookingBodies.length).toBeGreaterThan(0);
    expect(seenSettleBookingBodies.every((raw) => !raw.includes('booking.contactDetails.phone'))).toBe(true);
    expect(
      seenSettleBookingBodies.some(
        (raw) => raw.includes('booking.contactDetails.contactId') && raw.includes('contact-prior-phone-owner')
      )
    ).toBe(true);
  });

  it('Audit #3 & #6 regression: signup bonus alone stays locked, Jan 1 rollover avoids Dec double-mint & resets annual cap, and status read cache bounds /dashboard fan-out', async () => {
    stubManagedAppEnv();
    vi.stubEnv(WIX_LOYALTY_REFERRAL_SECRET_ENV, REFERRAL_SECRET);
    resetWingmanReferralReadCacheForTests();

    // 1. Audit #3: +50 signup bonus (totalEarnedIls > 0) with 0 flights & 0 spend must NOT unlock Wingman referral
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string) => {
        if (url.endsWith('/oauth2/token')) return jsonResponse({ access_token: 'tok-signup', expires_in: 3600 });
        if (url.endsWith('/loyalty-accounts/v1/accounts/query')) {
          return jsonResponse({ loyaltyAccounts: [{ id: 'acc-su', contactId: 'c-su', points: { balance: 50, earned: 50 } }] });
        }
        if (url.endsWith('/loyalty-transactions/v1/loyalty-transactions/query')) {
          return jsonResponse({
            loyaltyTransactions: [{ id: 't-su', transactionType: 'EARN', amount: 50, description: 'Welcome bonus', createdDate: '2026-11-10T10:00:00Z' }],
          });
        }
        if (url.includes('/extended-bookings/query')) return jsonResponse({ extendedBookings: [] });
        if (url.includes('/pricing-plans/v2/orders?')) return jsonResponse({ orders: [] });
        throw new Error(`Unexpected URL: ${url}`);
      })
    );
    const lockedStatus = await getMemberWingmanReferralStatus({ memberId: 'm-su', contactId: 'c-su', now: NOW });
    expect(lockedStatus.unlocked).toBe(false);
    expect(lockedStatus.referralCode).toBeNull();

    // 2. Audit #6: Jan 1, 2027 rollover — 180-day lookback covers Dec 2026 orders & Gift Cards,
    //    prevents re-minting already-settled Dec 2026 order, and does NOT count 2026 Gift Cards toward 2027's cap of 10!
    resetManagedWixAppAuthForTests();
    const jan1Now = new Date('2027-01-01T12:00:00.000Z');
    let capturedOrdersFilter: Record<string, unknown> | undefined;
    let capturedGcFilter: Record<string, unknown> | undefined;
    const mintedIds: string[] = [];

    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string, init?: RequestInit) => {
        if (url.endsWith('/oauth2/token')) return jsonResponse({ access_token: 'tok-jan1', expires_in: 3600 });
        if (url.endsWith('/gift-cards/v1/gift-cards/query')) {
          capturedGcFilter = (JSON.parse(String(init?.body)) as { query: { filter: Record<string, unknown> } }).query.filter;
          return jsonResponse({
            giftCards: [
              // 10 Gift Cards from 2026 (including Dec 28 order already settled) -> must NOT count toward 2027 annual cap!
              ...Array.from({ length: WINGMAN_ANNUAL_CAP }, (_, i) => ({
                id: `gc-2026-${i}`,
                createdDate: i === 0 ? '2026-12-29T10:00:00Z' : '2026-08-01T10:00:00Z',
                notificationInfo: {
                  personalizedMessage: `Reward [wingman-gc:${i === 0 ? 'ord-dec-settled' : `ord-2026-${i}`}] [ref:ref-jan1]`,
                },
              })),
            ],
            pagingMetadata: { hasNext: false },
          });
        }
        if (url.endsWith('/stores/v2/coupons/query')) {
          return jsonResponse({ coupons: [{ id: 'cpn-jan1-used', numberOfUsages: 1 }], totalResults: 1 });
        }
        if (url.endsWith('/ecom/v1/orders/search')) {
          capturedOrdersFilter = (JSON.parse(String(init?.body)) as { search: { filter: Record<string, unknown> } }).search.filter;
          return jsonResponse({
            orders: [
              // Already settled on Dec 29, 2026 -> MUST SKIP on Jan 1, 2027!
              {
                id: 'ord-dec-settled',
                status: 'APPROVED',
                paymentStatus: 'PAID',
                buyerInfo: { contactId: 'friend-dec-1' },
                coupon: { name: 'Wingman ref:ref-jan1' },
                purchasedDate: '2026-12-28T10:00:00.000Z',
                lineItems: [{ serviceId: CAPTAIN_60_SERVICE_ID, slot: { endDate: '2026-12-28T11:00:00.000Z' } }],
              },
              // Unsettled Dec 30, 2026 order (> 24h old on Jan 1) -> SHOULD ISSUE in 2027 despite 10 cards in 2026!
              {
                id: 'ord-dec-new',
                status: 'APPROVED',
                paymentStatus: 'PAID',
                buyerInfo: { contactId: 'friend-dec-2' },
                coupon: { name: 'Wingman ref:ref-jan1' },
                purchasedDate: '2026-12-30T10:00:00.000Z',
                lineItems: [{ serviceId: CAPTAIN_60_SERVICE_ID, slot: { endDate: '2026-12-30T11:00:00.000Z' } }],
              },
            ],
            metadata: { hasNext: false },
          });
        }
        if (url.endsWith('/loyalty-accounts/v1/accounts/query')) return jsonResponse({ loyaltyAccounts: [] });
        if (url.endsWith('/contacts/v4/contacts/ref-jan1')) return jsonResponse({}, 404);
        if (url.includes('/contacts/v4/contacts/friend-')) return jsonResponse({}, 404);
        if (url.includes('/extended-bookings/query')) return jsonResponse({ extendedBookings: [] });
        if (url.endsWith('/gift-cards/v1/gift-cards')) {
          const body = JSON.parse(String(init?.body)) as { idempotencyKey: string };
          mintedIds.push(body.idempotencyKey);
          return jsonResponse({ giftCard: { id: 'gc-2027-1', code: 'GC-2027-1' } });
        }
        throw new Error(`Unexpected URL: ${url}`);
      })
    );

    const jan1Res = await settleEligibleWingmanReferrals({ now: jan1Now });
    expect(jan1Res.issuedCount).toBe(1);
    expect(jan1Res.issued[0]?.orderId).toBe('ord-dec-new');
    expect(mintedIds).toEqual(['referral-gc:ord-dec-new']);
    const expectedLookbackIso = `${new Date(jan1Now.getTime() - 180 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10)}T00:00:00.000Z`;
    expect(capturedGcFilter).toEqual({ createdDate: { $gte: expectedLookbackIso } });
    expect(capturedOrdersFilter).toEqual({
      paymentStatus: { $eq: 'PAID' },
      'appliedDiscounts.coupon.id': { $hasSome: ['cpn-jan1-used'] },
      createdDate: { $gte: expectedLookbackIso },
    });

    // 3. Audit #6: getMemberWingmanReferralStatus caches orders/gift-cards reads for 60s across repeat dashboard loads
    resetManagedWixAppAuthForTests();
    resetWingmanReferralReadCacheForTests();
    let orderSearches = 0;
    let gcQueries = 0;
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string) => {
        if (url.endsWith('/oauth2/token')) return jsonResponse({ access_token: 'tok-cache', expires_in: 3600 });
        if (url.endsWith('/gift-cards/v1/gift-cards/query')) {
          gcQueries += 1;
          return jsonResponse({ giftCards: [], pagingMetadata: { hasNext: false } });
        }
        if (url.endsWith('/stores/v2/coupons/query')) {
          return jsonResponse({ coupons: [{ id: 'cpn-cache-used', numberOfUsages: 1 }], totalResults: 1 });
        }
        if (url.endsWith('/ecom/v1/orders/search')) {
          orderSearches += 1;
          return jsonResponse({ orders: [], metadata: { hasNext: false } });
        }
        if (url === 'https://www.wixapis.com/referral-customers/v1/referring-customers') {
          return jsonResponse({ referringCustomer: { id: 'rc-1', contactId: 'c-cache', referralCode: 'AbCdEf123456' } });
        }
        throw new Error(`Unexpected URL: ${url}`);
      })
    );
    const unlockedSnapshot = {
      accountId: 'acc-cache',
      balanceIls: 690,
      totalEarnedIls: 690,
      rank: { id: 'cadet' as const, minFlights24m: 0, minSpendIls24m: 0, multiplier: 1, trackShortcut: null, annualOffPeakUpgrades: 0, earlyAccessHours: 0 },
      couponRank: 'cadet' as const,
      nextRank: null,
      qualifyingFlights24m: 1,
      qualifyingSpendIls24m: 690,
      withinCurrencyWindow: true,
      currencyWindowEndsAt: '2027-02-01',
      recentTransactions: [],
    };
    await getMemberWingmanReferralStatus({ memberId: 'm-c1', contactId: 'c-cache', snapshot: unlockedSnapshot, now: NOW });
    await getMemberWingmanReferralStatus({ memberId: 'm-c1', contactId: 'c-cache', snapshot: unlockedSnapshot, now: NOW });
    expect(gcQueries).toBe(1);
    expect(orderSearches).toBe(1);
  });

  it('short-circuits settleEligibleWingmanReferrals without scanning eCom orders when no Wingman coupons are redeemed, and batches >50 used coupons via appliedDiscounts.coupon.id', async () => {
    stubManagedAppEnv();
    resetWingmanReferralReadCacheForTests();
    let orderSearchCalls = 0;
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string) => {
        if (url.endsWith('/oauth2/token')) return jsonResponse({ access_token: 'tok-zero', expires_in: 3600 });
        if (url.endsWith('/gift-cards/v1/gift-cards/query')) return jsonResponse({ giftCards: [], pagingMetadata: { hasNext: false } });
        if (url.endsWith('/stores/v2/coupons/query')) {
          return jsonResponse({
            coupons: [{ id: 'cpn-unused-1', numberOfUsages: 0 }, { id: 'cpn-unused-2', numberOfUsages: 0 }],
            totalResults: 2,
          });
        }
        if (url.endsWith('/ecom/v1/orders/search')) {
          orderSearchCalls += 1;
          return jsonResponse({ orders: [], metadata: { hasNext: false } });
        }
        throw new Error(`Unexpected URL: ${url}`);
      })
    );

    const zeroRes = await settleEligibleWingmanReferrals({ now: NOW });
    expect(zeroRes).toEqual({ inspectedCount: 0, issuedCount: 0, skippedCount: 0, failedCount: 0, issued: [], failed: [] });
    expect(orderSearchCalls).toBe(0);

    // 52 redeemed Wingman coupons + 10 unused -> batches into 2 indexed eCom order searches (50 + 2), deduplicates orders,
    // and Finding #17 verifies newest-first sort + dateCreated cutoff (sinceIso - 90d) on Coupons V2 query.
    resetManagedWixAppAuthForTests();
    const seenBatches: string[][] = [];
    const seenCouponQueries: Array<{ filter?: string; sort?: string }> = [];
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string, init?: RequestInit) => {
        if (url.endsWith('/oauth2/token')) return jsonResponse({ access_token: 'tok-batch', expires_in: 3600 });
        if (url.endsWith('/stores/v2/coupons/query')) {
          const body = JSON.parse(String(init?.body)) as { query: { filter?: string; sort?: string } };
          seenCouponQueries.push({ filter: body.query.filter, sort: body.query.sort });
          return jsonResponse({
            coupons: [
              ...Array.from({ length: 52 }, (_, i) => ({ id: `cpn-used-${i + 1}`, numberOfUsages: 1 })),
              ...Array.from({ length: 10 }, (_, i) => ({ id: `cpn-idle-${i + 1}`, numberOfUsages: 0 })),
            ],
            totalResults: 62,
          });
        }
        if (url.endsWith('/ecom/v1/orders/search')) {
          const body = JSON.parse(String(init?.body)) as { search: { filter: { 'appliedDiscounts.coupon.id': { $hasSome: string[] } } } };
          seenBatches.push(body.search.filter['appliedDiscounts.coupon.id'].$hasSome);
          return jsonResponse({
            orders: [{ id: 'ord-shared-dup', paymentStatus: 'PAID' }],
            metadata: { hasNext: false },
          });
        }
        throw new Error(`Unexpected URL: ${url}`);
      })
    );

    const mkErr = (status: number, message: string) => new WingmanReferralError('upstream', status, message);
    const sinceIso = '2026-06-01T00:00:00.000Z';
    const batchedOrders = await searchUsedWingmanPaidOrders(mkErr, { strict: true, sinceIso });
    expect(seenBatches.map((b) => b.length)).toEqual([50, 2]);
    expect(batchedOrders).toHaveLength(1);
    expect(seenCouponQueries).toHaveLength(1);
    expect(JSON.parse(seenCouponQueries[0]!.sort!)).toEqual([{ dateCreated: 'desc' }]);
    expect(JSON.parse(seenCouponQueries[0]!.filter!)).toEqual({
      'specification.name': { $contains: 'Wingman ref:' },
      dateCreated: { $gte: Date.parse(sinceIso) - 90 * 86_400_000 },
    });

    // Finding #5: Contacts V4 HTTP 500 during settleEligibleWingmanReferrals queues order in `failed` without minting an un-emailed Gift Card
    resetManagedWixAppAuthForTests();
    let gcMintAttemptsOn500 = 0;
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string) => {
        if (url.endsWith('/oauth2/token')) return jsonResponse({ access_token: 'tok-c500-settle', expires_in: 3600 });
        if (url.endsWith('/gift-cards/v1/gift-cards/query')) return jsonResponse({ giftCards: [], pagingMetadata: { hasNext: false } });
        if (url.endsWith('/stores/v2/coupons/query')) return jsonResponse({ coupons: [{ id: 'cpn-500', numberOfUsages: 1 }], totalResults: 1 });
        if (url.endsWith('/ecom/v1/orders/search')) {
          return jsonResponse({
            orders: [
              {
                id: 'ord-contact-500',
                status: 'APPROVED',
                paymentStatus: 'PAID',
                buyerInfo: { contactId: 'friend-500' },
                coupon: { name: 'Wingman ref:ref-500' },
                purchasedDate: '2026-11-10T10:00:00.000Z',
                lineItems: [{ serviceId: CAPTAIN_60_SERVICE_ID, slot: { endDate: '2026-11-12T10:00:00.000Z' } }],
              },
            ],
            metadata: { hasNext: false },
          });
        }
        if (url.endsWith('/loyalty-accounts/v1/accounts/query')) return jsonResponse({ loyaltyAccounts: [] });
        if (url.endsWith('/contacts/v4/contacts/ref-500')) return jsonResponse({ error: 'contacts outage' }, 500);
        if (url.endsWith('/gift-cards/v1/gift-cards')) {
          gcMintAttemptsOn500 += 1;
          return jsonResponse({ giftCard: { id: 'should-not-mint', code: 'BAD' } });
        }
        throw new Error(`Unexpected URL: ${url}`);
      })
    );
    const contact500Res = await settleEligibleWingmanReferrals({ now: NOW });
    expect(contact500Res.issuedCount).toBe(0);
    expect(contact500Res.failedCount).toBe(1);
    expect(contact500Res.failed).toEqual([{ orderId: 'ord-contact-500', referrerContactId: 'ref-500', status: 500 }]);
    expect(gcMintAttemptsOn500).toBe(0);

    // Fails closed when Coupons V2 returns 503 or truncates in strict mode.
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string) => {
        if (url.endsWith('/oauth2/token')) return jsonResponse({ access_token: 'tok-fail', expires_in: 3600 });
        if (url.endsWith('/stores/v2/coupons/query')) return jsonResponse({ error: 'coupons down' }, 503);
        throw new Error(`Unexpected URL: ${url}`);
      })
    );
    await expect(queryUsedWingmanCouponIds(mkErr, { strict: true })).rejects.toMatchObject({ status: 503 });
  });
});

describe('lib/wix/loyalty-referral-email (sendWingmanGiftCardEmail)', () => {
  it('skips cleanly when SENDGRID_API_KEY is unset or required fields are blank', async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);

    vi.stubEnv('SENDGRID_API_KEY', '');
    await expect(
      sendWingmanGiftCardEmail({
        recipientEmail: 'captain@pilots.test',
        recipientName: 'Avi',
        code: 'GC-1234',
        amountIls: 100,
        friendOrderId: 'ord-1',
      })
    ).resolves.toBe(false);

    vi.stubEnv('SENDGRID_API_KEY', 'SG.test-key-for-unit-tests');
    await expect(
      sendWingmanGiftCardEmail({
        recipientEmail: '   ',
        code: 'GC-1234',
        amountIls: 100,
        friendOrderId: 'ord-1',
      })
    ).resolves.toBe(false);
    await expect(
      sendWingmanGiftCardEmail({
        recipientEmail: 'captain@pilots.test',
        code: '   ',
        amountIls: 100,
        friendOrderId: 'ord-1',
      })
    ).resolves.toBe(false);

    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('sends escaped HTML + plain-text SendGrid email when configured and returns false on HTTP 500 without throwing', async () => {
    vi.stubEnv('SENDGRID_API_KEY', 'SG.test-key-for-unit-tests');
    vi.stubEnv('SENDGRID_FROM_EMAIL', 'ops@simdream.co.il');

    const sentPayloads: Array<Record<string, unknown>> = [];
    vi.stubGlobal(
      'fetch',
      vi.fn(async (_url: string, init?: RequestInit) => {
        sentPayloads.push(JSON.parse(String(init?.body)) as Record<string, unknown>);
        return new Response(null, { status: 202 });
      })
    );

    await expect(
      sendWingmanGiftCardEmail({
        recipientEmail: 'pilot@example.test',
        recipientName: 'Avi <Captain> & Co',
        code: 'GC-SAFE-9999',
        amountIls: 100,
        friendOrderId: 'ord-ref-42',
      })
    ).resolves.toBe(true);

    expect(sentPayloads).toHaveLength(1);
    expect(sentPayloads[0]).toMatchObject({
      personalizations: [{ to: [{ email: 'pilot@example.test' }] }],
      from: { email: 'ops@simdream.co.il' },
      subject: 'Your ₪100 SimDream Crew Club Wingman Gift Card',
    });
    const content = sentPayloads[0]?.content as Array<{ type: string; value: string }>;
    const textPart = content.find((c) => c.type === 'text/plain')?.value ?? '';
    const htmlPart = content.find((c) => c.type === 'text/html')?.value ?? '';
    expect(textPart).toContain('Hi Avi <Captain> & Co,');
    expect(textPart).toContain('GC-SAFE-9999');
    expect(htmlPart).toContain('Hi Avi &lt;Captain&gt; &amp; Co,');
    expect(htmlPart).not.toContain('<Captain>');
    expect(htmlPart).toContain('GC-SAFE-9999');

    // Default greeting when recipientName is omitted
    await expect(
      sendWingmanGiftCardEmail({
        recipientEmail: 'pilot@example.test',
        code: 'GC-NO-NAME',
        amountIls: 100,
        friendOrderId: 'ord-ref-43',
      })
    ).resolves.toBe(true);
    const content2 = sentPayloads[1]?.content as Array<{ type: string; value: string }>;
    expect(content2.find((c) => c.type === 'text/plain')?.value).toContain('Hi Captain,');

    // SendGrid HTTP 500 -> logs error name only and returns false
    const errSpy = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    vi.stubGlobal('fetch', vi.fn(async () => new Response('upstream failure', { status: 500 })));
    await expect(
      sendWingmanGiftCardEmail({
        recipientEmail: 'pilot@example.test',
        code: 'GC-FAIL-500',
        amountIls: 100,
        friendOrderId: 'ord-ref-44',
      })
    ).resolves.toBe(false);
    expect(errSpy).toHaveBeenCalledTimes(1);
    expect(JSON.stringify(errSpy.mock.calls)).not.toContain('GC-FAIL-500');
    expect(JSON.stringify(errSpy.mock.calls)).not.toContain('pilot@example.test');
  });
});

describe('lib/wix/loyalty-health (runWixLoyaltyHealthCheck)', () => {
  it('reports ok: false with unprobed matrix when Wix managed app credentials are missing or OAuth fails', async () => {
    vi.stubEnv('WIX_CLIENT_ID', '');
    vi.stubEnv('WIX_CLIENT_SECRET', '');
    vi.stubEnv('WIX_CLIENT_INSTANCE_ID', '');
    vi.stubEnv('WIX_LOYALTY_ENABLED', 'true');

    const noCreds = await runWixLoyaltyHealthCheck(NOW);
    expect(noCreds.ok).toBe(false);
    expect(noCreds.checkedAt).toBe(NOW.toISOString());
    expect(noCreds.config.managedAppCredsPresent).toBe(false);
    expect(Object.values(noCreds.probes).every((probe) => !probe.ok && probe.status === null)).toBe(true);

    // OAuth failure
    stubManagedAppEnv();
    vi.stubGlobal('fetch', vi.fn(async () => jsonResponse({ error: 'bad_client' }, 401)));
    const oauthFail = await runWixLoyaltyHealthCheck(NOW);
    expect(oauthFail.ok).toBe(false);
    expect(oauthFail.probes.loyaltyProgram).toMatchObject({ ok: false, status: 401 });
  });

  it('reports ok: true when all 8 read-only probes succeed (including 401 token refresh) and ok: false when any probe returns 403/500, leaking zero secrets', async () => {
    const lowEntropyCron = 'test-cron-secret-0000000000000000';
    const lowEntropyToken = 'test-oauth-access-token-0000';
    stubManagedAppEnv();
    vi.stubEnv('WIX_LOYALTY_ENABLED', 'true');
    vi.stubEnv('WIX_LOYALTY_CRON_SECRET', lowEntropyCron);
    vi.stubEnv('SENDGRID_API_KEY', 'SG.test-key-for-unit-tests');

    let accountsCalls = 0;
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string) => {
        if (url.endsWith('/oauth2/token')) return jsonResponse({ access_token: lowEntropyToken, expires_in: 3600 });
        if (url === 'https://www.wixapis.com/loyalty-programs/v1/program') {
          return jsonResponse({
            loyaltyProgram: {
              status: 'ACTIVE',
              name: 'SimDream Crew Club',
              pointDefinition: { customName: 'Flight Credits' },
            },
          });
        }
        if (url === 'https://www.wixapis.com/loyalty-accounts/v1/accounts/query') {
          accountsCalls += 1;
          if (accountsCalls === 1) return jsonResponse({ error: 'expired' }, 401);
          return jsonResponse({ loyaltyAccounts: [] });
        }
        if (url === 'https://www.wixapis.com/loyalty-rewards/v1/rewards') return jsonResponse({ rewards: [] });
        if (url === 'https://www.wixapis.com/contacts/v4/contacts/query') return jsonResponse({ contacts: [] });
        if (url.endsWith('/gift-cards/v1/gift-cards/query')) return jsonResponse({ giftCards: [] });
        if (url.endsWith('/ecom/v1/orders/search')) return jsonResponse({ orders: [] });
        if (url === 'https://www.wixapis.com/pricing-plans/v2/orders?limit=1') return jsonResponse({ orders: [] });
        if (url === 'https://www.wixapis.com/_api/bookings-reader/v2/extended-bookings/query') {
          return jsonResponse({ extendedBookings: [] });
        }
        throw new Error(`Unexpected URL: ${url}`);
      })
    );

    const healthy = await runWixLoyaltyHealthCheck(NOW);
    expect(healthy.ok).toBe(true);
    expect(healthy.config).toMatchObject({
      loyaltyEnabled: true,
      cronSecretConfigured: true,
      sendgridConfigured: true,
      managedAppCredsPresent: true,
    });
    expect(healthy.probes.loyaltyProgram).toEqual({
      ok: true,
      status: 200,
      programStatus: 'ACTIVE',
      programName: 'SimDream Crew Club',
    });
    expect(healthy.probes.loyaltyAccounts).toEqual({ ok: true, status: 200 });
    expect(healthy.probes.loyaltyRewards).toEqual({ ok: true, status: 200 });
    expect(healthy.probes.contacts).toEqual({ ok: true, status: 200 });
    expect(healthy.probes.giftCards).toEqual({ ok: true, status: 200 });
    expect(healthy.probes.ecomOrders).toEqual({ ok: true, status: 200 });
    expect(healthy.probes.pricingPlans).toEqual({ ok: true, status: 200 });
    expect(healthy.probes.bookingsReader).toEqual({ ok: true, status: 200 });
    expect(accountsCalls).toBe(2);

    const serializedHealthy = JSON.stringify(healthy);
    expect(serializedHealthy).not.toContain(lowEntropyCron);
    expect(serializedHealthy).not.toContain(lowEntropyToken);
    expect(serializedHealthy).not.toContain('managed-client-secret');
    expect(serializedHealthy).not.toContain('SG.test-key-for-unit-tests');

    // Any probe returning 403 or 500 -> ok: false
    resetManagedWixAppAuthForTests();
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string) => {
        if (url.endsWith('/oauth2/token')) return jsonResponse({ access_token: lowEntropyToken, expires_in: 3600 });
        if (url === 'https://www.wixapis.com/loyalty-programs/v1/program') {
          return jsonResponse({ loyaltyProgram: { status: 'ACTIVE' } });
        }
        if (url === 'https://www.wixapis.com/loyalty-accounts/v1/accounts/query') return jsonResponse({ loyaltyAccounts: [] });
        if (url === 'https://www.wixapis.com/loyalty-rewards/v1/rewards') return jsonResponse({ error: 'rewards-forbidden' }, 403);
        if (url === 'https://www.wixapis.com/contacts/v4/contacts/query') return jsonResponse({ contacts: [] });
        if (url.endsWith('/gift-cards/v1/gift-cards/query')) return jsonResponse({ error: 'forbidden-raw-body' }, 403);
        if (url.endsWith('/ecom/v1/orders/search')) return jsonResponse({ error: 'internal-raw-body' }, 500);
        if (url === 'https://www.wixapis.com/pricing-plans/v2/orders?limit=1') return jsonResponse({ orders: [] });
        if (url === 'https://www.wixapis.com/_api/bookings-reader/v2/extended-bookings/query') {
          return jsonResponse({ extendedBookings: [] });
        }
        throw new Error(`Unexpected URL: ${url}`);
      })
    );

    const degraded = await runWixLoyaltyHealthCheck(NOW);
    expect(degraded.ok).toBe(false);
    expect(degraded.probes.loyaltyRewards).toEqual({ ok: false, status: 403, detail: 'HTTP 403' });
    expect(degraded.probes.giftCards).toEqual({ ok: false, status: 403, detail: 'HTTP 403' });
    expect(degraded.probes.ecomOrders).toEqual({ ok: false, status: 500, detail: 'HTTP 500' });
    expect(JSON.stringify(degraded)).not.toContain('rewards-forbidden');
    expect(JSON.stringify(degraded)).not.toContain('forbidden-raw-body');
    expect(JSON.stringify(degraded)).not.toContain('internal-raw-body');
  });

  it('extracts loyaltyProgram name/status from live V1 wrapper and marks report ok: false when program status is not ACTIVE', async () => {
    const lowEntropyToken = 'test-oauth-access-token-0001';
    stubManagedAppEnv();
    vi.stubEnv('WIX_LOYALTY_ENABLED', 'true');

    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string) => {
        if (url.endsWith('/oauth2/token')) return jsonResponse({ access_token: lowEntropyToken, expires_in: 3600 });
        if (url === 'https://www.wixapis.com/loyalty-programs/v1/program') {
          return jsonResponse({
            loyaltyProgram: {
              name: 'SimDream Flight Credits',
              status: 'PAUSED',
              pointDefinition: { customName: 'Flight Credits' },
            },
          });
        }
        if (url === 'https://www.wixapis.com/loyalty-accounts/v1/accounts/query') return jsonResponse({ loyaltyAccounts: [] });
        if (url === 'https://www.wixapis.com/loyalty-rewards/v1/rewards') return jsonResponse({ rewards: [] });
        if (url === 'https://www.wixapis.com/contacts/v4/contacts/query') return jsonResponse({ contacts: [] });
        if (url.endsWith('/gift-cards/v1/gift-cards/query')) return jsonResponse({ giftCards: [] });
        if (url.endsWith('/ecom/v1/orders/search')) return jsonResponse({ orders: [] });
        if (url === 'https://www.wixapis.com/pricing-plans/v2/orders?limit=1') return jsonResponse({ orders: [] });
        if (url === 'https://www.wixapis.com/_api/bookings-reader/v2/extended-bookings/query') {
          return jsonResponse({ extendedBookings: [] });
        }
        throw new Error(`Unexpected URL: ${url}`);
      })
    );

    const paused = await runWixLoyaltyHealthCheck(NOW);
    expect(paused.probes.loyaltyProgram).toEqual({
      ok: true,
      status: 200,
      programStatus: 'PAUSED',
      programName: 'SimDream Flight Credits',
    });
    expect(paused.ok).toBe(false);
  });
});

describe('components/crew-club/MemberLedgerList & stripInternalLedgerTags', () => {
  it('strips internal hold, hold-release, wingman-gc, and ref bracket tags cleanly', () => {
    expect(
      stripInternalLedgerTags('Crew Club checkout hold (pkg-captain-60 2026-11-15) [hold:abc12345]')
    ).toBe('Crew Club checkout hold (pkg-captain-60 2026-11-15)');
    expect(
      stripInternalLedgerTags('Hold release [HOLD-RELEASE:abc12345] [wingman-gc:ord-9] [ref:contact-7]')
    ).toBe('Hold release');
    expect(stripInternalLedgerTags('  [hold:only-tag]  ')).toBe('');
    expect(stripInternalLedgerTags('Boeing 737 MAX flight (60m) [LLBG-LOWI]')).toBe(
      'Boeing 737 MAX flight (60m) [LLBG-LOWI]'
    );
  });

  it('renders empty state, strips internal tags from rows, falls back to type label, and caps visible rows at 8', () => {
    const emptyHtml = renderToStaticMarkup(
      React.createElement(MemberLedgerList, { transactions: [], language: 'en' })
    );
    expect(emptyHtml).toContain('data-crew-club-ledger-empty');
    expect(emptyHtml.replace(/<[^>]+>/g, '')).toContain(CREW_CLUB_PHASE2_COPY_EN.ledger.empty);

    const transactions = [
      {
        id: 'tx-1',
        type: 'EARN' as const,
        amountIls: 120,
        description: 'Captain 60m flight [wingman-gc:ord-1] [ref:c-1]',
        createdAt: '2026-11-10T10:00:00.000Z',
      },
      {
        id: 'tx-2',
        type: 'REDEEM' as const,
        amountIls: 60,
        description: 'Crew Club checkout hold [hold:deadbeef]',
        createdAt: '2026-11-09T10:00:00.000Z',
      },
      {
        id: 'tx-3',
        type: 'ADJUST' as const,
        amountIls: 60,
        description: '[hold-release:deadbeef]',
        createdAt: '2026-11-08T10:00:00.000Z',
      },
      ...Array.from({ length: 7 }, (_, i) => ({
        id: `tx-extra-${i}`,
        type: 'EARN' as const,
        amountIls: 30,
        description: `Flight ${i + 4}`,
        createdAt: `2026-10-0${i + 1}T10:00:00.000Z`,
      })),
    ];

    const html = renderToStaticMarkup(
      React.createElement(MemberLedgerList, { transactions, language: 'he' })
    );
    const plainText = html.replace(/<[^>]+>/g, '');
    expect(html).not.toContain('[wingman-gc:');
    expect(html).not.toContain('[ref:');
    expect(html).not.toContain('[hold:');
    expect(html).not.toContain('[hold-release:');
    expect(plainText).toContain('Captain 60m flight');
    expect(plainText).toContain('Crew Club checkout hold');
    expect(plainText).toContain(CREW_CLUB_PHASE2_COPY_HE.ledger.typeAdjust);
    expect(plainText).toContain('+120 נק׳');
    expect(plainText).toContain('-60 נק׳');
    // Capped at MAX_VISIBLE_TRANSACTIONS (8)
    expect(html.match(/data-crew-club-ledger-row/g)).toHaveLength(8);
  });
});

describe('Burn Path #3 Off-Peak Upgrades (claim, pricing provider, settlement, client)', () => {
  it('allows upgradeId (u) on fixed-shekel loyalty claims with c+i, and rejects it on birthday/prepaid/percent claims', async () => {
    const keys = await birthdayClaimIdentityKeys(PILOT_CONTACT, REFERRAL_SECRET);
    const token = await issuePromotionClaim({
      promoKind: 'loyalty',
      packageId: 'pkg-ultimate-90',
      serviceId: ULTIMATE_90_SERVICE_ID,
      flightDate: '2026-11-15',
      discountIls: 160,
      holdId: 'hold-upg-1',
      upgradeId: 'offpeak_plus_30m',
      identityKeys: keys,
      secret: REFERRAL_SECRET,
      now: NOW,
    });

    const verified = await verifyPromotionClaim(token, REFERRAL_SECRET, NOW);
    expect(verified).toMatchObject({
      promoKind: 'loyalty',
      packageId: 'pkg-ultimate-90',
      discountIls: 160,
      holdId: 'hold-upg-1',
      upgradeId: 'offpeak_plus_30m',
      discountPercent: 0,
    });

    const exp = Math.floor(NOW.getTime() / 1_000) + 600;
    // Rejected on birthday claim
    const birthdayWithU = await signRawClaimPayload(
      {
        v: 1,
        p: 'pkg-ultimate-90',
        s: ULTIMATE_90_SERVICE_ID,
        f: '2026-11-15',
        b: '11-15',
        e: exp,
        k: 'birthday',
        d: 15,
        u: 'offpeak_plus_30m',
        i: keys,
      },
      REFERRAL_SECRET
    );
    expect(await verifyPromotionClaim(birthdayWithU, REFERRAL_SECRET, NOW)).toBeNull();

    // Rejected on prepaid claim
    const prepaidWithU = await signRawClaimPayload(
      {
        v: 1,
        p: 'pkg-ultimate-90',
        s: ULTIMATE_90_SERVICE_ID,
        f: '2026-11-15',
        e: exp,
        k: 'prepaid',
        d: 0,
        u: 'extra_jumpseat',
        i: keys,
      },
      REFERRAL_SECRET
    );
    expect(await verifyPromotionClaim(prepaidWithU, REFERRAL_SECRET, NOW)).toBeNull();

    // Rejected on percent loyalty claim (no `c`)
    const percentLoyaltyWithU = await signRawClaimPayload(
      {
        v: 1,
        p: 'pkg-ultimate-90',
        s: ULTIMATE_90_SERVICE_ID,
        f: '2026-11-15',
        e: exp,
        k: 'loyalty',
        d: 10,
        u: 'offpeak_module',
        i: keys,
      },
      REFERRAL_SECRET
    );
    expect(await verifyPromotionClaim(percentLoyaltyWithU, REFERRAL_SECRET, NOW)).toBeNull();

    // Rejected when `u` is unknown upgrade id
    const unknownU = await signRawClaimPayload(
      {
        v: 1,
        p: 'pkg-ultimate-90',
        s: ULTIMATE_90_SERVICE_ID,
        f: '2026-11-15',
        e: exp,
        k: 'loyalty',
        c: 160,
        u: 'made_up_upgrade',
        i: keys,
      },
      REFERRAL_SECRET
    );
    expect(await verifyPromotionClaim(unknownU, REFERRAL_SECRET, NOW)).toBeNull();
  });

  it('prices offpeak_plus_30m (₪850 -> ₪690 off-peak 90m only), extra_jumpseat (-₪90 anytime), and offpeak_module (-₪200 off-peak only)', async () => {
    const offPeakSun = '2026-11-15T11:00:00+02:00'; // Sun 11:00 (off-peak)
    const peakWed = '2026-11-18T19:00:00+02:00'; // Wed 19:00 (peak)

    // 1. offpeak_plus_30m on Sun 11:00 pkg-ultimate-90 -> ₪850 - ₪160 = ₪690
    const plus30OffPeak = await issueWixLoyaltyPricingClaimToken({
      packageId: 'pkg-ultimate-90',
      serviceId: ULTIMATE_90_SERVICE_ID,
      flightDate: '2026-11-15',
      discountIls: 160,
      holdId: 'h-p30-1',
      upgradeId: 'offpeak_plus_30m',
      identityContacts: [PILOT_CONTACT],
      config: CONFIG,
      now: NOW,
    });
    const decPlus30Ok = await calculateWixBookingPrice(
      {
        bookedEntity: { slot: { serviceId: ULTIMATE_90_SERVICE_ID, startDate: offPeakSun } },
        additionalFields: [{ id: CLAIM_FIELD_ID, value: plus30OffPeak.token }],
        contactDetails: PILOT_CONTACT,
      },
      { config: CONFIG, now: NOW }
    );
    expect(decPlus30Ok).toEqual({
      ok: true,
      calculatedPrice: 690,
      birthdayApplied: false,
      discountApplied: true,
      discountPercent: 0,
      discountIls: 160,
      promoKind: 'loyalty',
    });

    // 2. offpeak_plus_30m on peak Wed 19:00 -> rejected (standard price ₪850, discountApplied: false)
    const plus30Peak = await issueWixLoyaltyPricingClaimToken({
      packageId: 'pkg-ultimate-90',
      serviceId: ULTIMATE_90_SERVICE_ID,
      flightDate: '2026-11-18',
      discountIls: 160,
      holdId: 'h-p30-2',
      upgradeId: 'offpeak_plus_30m',
      identityContacts: [PILOT_CONTACT],
      config: CONFIG,
      now: NOW,
    });
    const decPlus30Peak = await calculateWixBookingPrice(
      {
        bookedEntity: { slot: { serviceId: ULTIMATE_90_SERVICE_ID, startDate: peakWed } },
        additionalFields: [{ id: CLAIM_FIELD_ID, value: plus30Peak.token }],
        contactDetails: PILOT_CONTACT,
      },
      { config: CONFIG, now: NOW }
    );
    expect(decPlus30Peak).toEqual({
      ok: true,
      calculatedPrice: 850,
      birthdayApplied: false,
      discountApplied: false,
      discountPercent: 0,
      promoKind: 'loyalty',
    });

    // 3. offpeak_plus_30m on non-90m pkg-captain-60 even off-peak -> rejected (standard price ₪690)
    const plus30WrongPkg = await issueWixLoyaltyPricingClaimToken({
      packageId: 'pkg-captain-60',
      serviceId: CAPTAIN_60_SERVICE_ID,
      flightDate: '2026-11-15',
      discountIls: 160,
      holdId: 'h-p30-3',
      upgradeId: 'offpeak_plus_30m',
      identityContacts: [PILOT_CONTACT],
      config: CONFIG,
      now: NOW,
    });
    const decPlus30WrongPkg = await calculateWixBookingPrice(
      {
        bookedEntity: { slot: { serviceId: CAPTAIN_60_SERVICE_ID, startDate: offPeakSun } },
        additionalFields: [{ id: CLAIM_FIELD_ID, value: plus30WrongPkg.token }],
        contactDetails: PILOT_CONTACT,
      },
      { config: CONFIG, now: NOW }
    );
    expect(decPlus30WrongPkg).toEqual({
      ok: true,
      calculatedPrice: 690,
      birthdayApplied: false,
      discountApplied: false,
      discountPercent: 0,
      promoKind: 'loyalty',
    });

    // 4. extra_jumpseat (-₪90) allowed on BOTH peak (Wed 19:00) and off-peak ONLY when matching add-on is in bookedAddOns
    const jumpseatPeak = await issueWixLoyaltyPricingClaimToken({
      packageId: 'pkg-captain-60',
      serviceId: CAPTAIN_60_SERVICE_ID,
      flightDate: '2026-11-18',
      discountIls: 90,
      holdId: 'h-js-1',
      upgradeId: 'extra_jumpseat',
      identityContacts: [PILOT_CONTACT],
      config: CONFIG,
      now: NOW,
    });
    const decJumpseatPeak = await calculateWixBookingPrice(
      {
        bookedEntity: { slot: { serviceId: CAPTAIN_60_SERVICE_ID, startDate: peakWed } },
        bookedAddOns: [{ id: WIX_ADDON_PRODUCT_IDS['addon-extra-seat'] }],
        additionalFields: [{ id: CLAIM_FIELD_ID, value: jumpseatPeak.token }],
        contactDetails: PILOT_CONTACT,
      },
      { config: CONFIG, now: NOW }
    );
    expect(decJumpseatPeak).toEqual({
      ok: true,
      calculatedPrice: 600,
      birthdayApplied: false,
      discountApplied: true,
      discountPercent: 0,
      discountIls: 90,
      promoKind: 'loyalty',
    });

    // Bug #5 regression: extra_jumpseat WITHOUT bookedAddOns grants 0 discount (standard price ₪690)
    const decJumpseatMissingAddon = await calculateWixBookingPrice(
      {
        bookedEntity: { slot: { serviceId: CAPTAIN_60_SERVICE_ID, startDate: peakWed } },
        additionalFields: [{ id: CLAIM_FIELD_ID, value: jumpseatPeak.token }],
        contactDetails: PILOT_CONTACT,
      },
      { config: CONFIG, now: NOW }
    );
    expect(decJumpseatMissingAddon).toEqual({
      ok: true,
      calculatedPrice: 690,
      birthdayApplied: false,
      discountApplied: false,
      discountPercent: 0,
      promoKind: 'loyalty',
    });

    // 5. offpeak_module (-₪200) allowed off-peak with matching native or Stores add-on ID, rejected without add-on or on peak
    const modOffPeak = await issueWixLoyaltyPricingClaimToken({
      packageId: 'pkg-captain-60',
      serviceId: CAPTAIN_60_SERVICE_ID,
      flightDate: '2026-11-15',
      discountIls: 200,
      holdId: 'h-mod-1',
      upgradeId: 'offpeak_module',
      identityContacts: [PILOT_CONTACT],
      config: CONFIG,
      now: NOW,
    });
    const decModOffPeak = await calculateWixBookingPrice(
      {
        bookedEntity: { slot: { serviceId: CAPTAIN_60_SERVICE_ID, startDate: offPeakSun } },
        bookedAddOns: [{ id: WIX_NATIVE_ADDON_ENTRIES['addon-cold-dark']!.id }],
        additionalFields: [{ id: CLAIM_FIELD_ID, value: modOffPeak.token }],
        contactDetails: PILOT_CONTACT,
      },
      { config: CONFIG, now: NOW }
    );
    expect(decModOffPeak).toEqual({
      ok: true,
      calculatedPrice: 490,
      birthdayApplied: false,
      discountApplied: true,
      discountPercent: 0,
      discountIls: 200,
      promoKind: 'loyalty',
    });

    const decModMissingAddon = await calculateWixBookingPrice(
      {
        bookedEntity: { slot: { serviceId: CAPTAIN_60_SERVICE_ID, startDate: offPeakSun } },
        bookedAddOns: [{ id: WIX_ADDON_PRODUCT_IDS['addon-extra-seat'] }],
        additionalFields: [{ id: CLAIM_FIELD_ID, value: modOffPeak.token }],
        contactDetails: PILOT_CONTACT,
      },
      { config: CONFIG, now: NOW }
    );
    expect(decModMissingAddon).toEqual({
      ok: true,
      calculatedPrice: 690,
      birthdayApplied: false,
      discountApplied: false,
      discountPercent: 0,
      promoKind: 'loyalty',
    });

    const modPeak = await issueWixLoyaltyPricingClaimToken({
      packageId: 'pkg-captain-60',
      serviceId: CAPTAIN_60_SERVICE_ID,
      flightDate: '2026-11-18',
      discountIls: 200,
      holdId: 'h-mod-2',
      upgradeId: 'offpeak_module',
      identityContacts: [PILOT_CONTACT],
      config: CONFIG,
      now: NOW,
    });
    const decModPeak = await calculateWixBookingPrice(
      {
        bookedEntity: { slot: { serviceId: CAPTAIN_60_SERVICE_ID, startDate: peakWed } },
        bookedAddOns: [{ id: WIX_ADDON_PRODUCT_IDS['addon-cold-dark'] }],
        additionalFields: [{ id: CLAIM_FIELD_ID, value: modPeak.token }],
        contactDetails: PILOT_CONTACT,
      },
      { config: CONFIG, now: NOW }
    );
    expect(decModPeak).toEqual({
      ok: true,
      calculatedPrice: 690,
      birthdayApplied: false,
      discountApplied: false,
      discountPercent: 0,
      promoKind: 'loyalty',
    });
  });

  it('reverseOrderLoyalty restores 900 points (creditsCostIls) for offpeak_plus_30m — NOT 160 retail discount', async () => {
    stubManagedAppEnv();
    const keys = await birthdayClaimIdentityKeys(PILOT_CONTACT, REFERRAL_SECRET);
    const upgradeToken = await issuePromotionClaim({
      promoKind: 'loyalty',
      packageId: 'pkg-ultimate-90',
      serviceId: ULTIMATE_90_SERVICE_ID,
      flightDate: '2026-11-15',
      discountIls: 160,
      holdId: 'hold-upg-rev',
      upgradeId: 'offpeak_plus_30m',
      identityKeys: keys,
      secret: REFERRAL_SECRET,
      now: new Date(NOW.getTime() - 3_600_000),
      ttlSeconds: 60,
    });
    // Settlement verifier ignores checkout TTL and preserves upgradeId
    expect((await verifyPromotionClaimForSettlement(upgradeToken, REFERRAL_SECRET))?.upgradeId).toBe('offpeak_plus_30m');

    const adjustedAmounts: number[] = [];
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string, init?: RequestInit) => {
        if (url.endsWith('/oauth2/token')) return jsonResponse({ access_token: 'tok-rev', expires_in: 3600 });
        if (url.endsWith('/loyalty-accounts/v1/accounts/query')) {
          return jsonResponse({ loyaltyAccounts: [{ id: 'acc-upg', contactId: 'contact-upg', revision: 1, points: { balance: 40 } }] });
        }
        if (url.endsWith('/loyalty-transactions/v1/loyalty-transactions/query')) {
          return jsonResponse({ loyaltyTransactions: [] });
        }
        if (url.endsWith('/adjust-points')) {
          const payload = JSON.parse(String(init?.body)) as { amount: number };
          adjustedAmounts.push(payload.amount);
          return jsonResponse({ account: { id: 'acc-upg', revision: 2, points: { balance: 40 + payload.amount } } });
        }
        throw new Error(`Unexpected URL: ${url}`);
      })
    );

    const event: WixOrderWebhookEvent = {
      orderId: 'ord-upg-cancelled-1',
      eventType: 'order_canceled',
      contactId: 'contact-upg',
      hasAnyDiscount: false,
      appliedCouponCodes: [],
      lineItems: [
        {
          packageId: 'pkg-ultimate-90',
          serviceId: ULTIMATE_90_SERVICE_ID,
          quantity: 1,
          priceIls: 690,
          claimToken: upgradeToken,
        },
      ],
    };

    const result = await reverseOrderLoyalty(event, { claimSecret: REFERRAL_SECRET, now: NOW });
    expect(result).toEqual({
      action: 'reversed',
      restoredIls: 900,
      revokedIls: 0,
      newBalanceIls: 940,
    });
    expect(adjustedAmounts).toEqual([900]);
  });

  it('requestWixLoyaltyPricingClaim sends { upgradeId } and parses creditsChargedIls and upgradeId from response', async () => {
    let sentBody: Record<string, unknown> | undefined;
    vi.stubGlobal(
      'fetch',
      vi.fn(async (_url: string, init?: RequestInit) => {
        sentBody = JSON.parse(String(init?.body)) as Record<string, unknown>;
        return jsonResponse({
          applied: true,
          fieldId: CLAIM_FIELD_ID,
          token: 'signed.upgrade.token',
          discountIls: 160,
          creditsChargedIls: 110,
          upgradeId: 'offpeak_plus_30m',
          remainingBalanceIls: 90,
        });
      })
    );

    const result = await requestWixLoyaltyPricingClaim(
      {
        packageId: 'pkg-ultimate-90',
        flightDate: '2026-11-15',
        startTime: '11:00',
        upgradeId: 'offpeak_plus_30m',
        pilotEmail: 'Pilot@Example.COM',
        pilotPhone: '050-1234567',
      },
      'member-access-token',
      'Fallback error'
    );

    expect(sentBody).toEqual({
      packageId: 'pkg-ultimate-90',
      flightDate: '2026-11-15',
      startTime: '11:00',
      upgradeId: 'offpeak_plus_30m',
      email: 'pilot@example.com',
      phone: '050-1234567',
    });
    expect(sentBody).not.toHaveProperty('redeemIls');
    expect(result).toEqual({
      fieldId: CLAIM_FIELD_ID,
      token: 'signed.upgrade.token',
      discountIls: 160,
      creditsChargedIls: 110,
      upgradeId: 'offpeak_plus_30m',
      remainingBalanceIls: 90,
    });
  });
});

describe('lib/loyalty/phase2-copy (all 7 locales & fallback)', () => {
  const LOCALES: Language[] = ['he', 'en', 'ru', 'fr', 'ar', 'es', 'de'];

  it('ships complete, non-empty strings for all 7 locales and falls back to en', async () => {
    const enKeys = collectStrings(CREW_CLUB_PHASE2_COPY_EN).map(([path]) => path);
    expect(enKeys.length).toBeGreaterThan(20);

    for (const locale of LOCALES) {
      const copy = await loadCrewClubPhase2Copy(locale);
      const entries = collectStrings(copy);
      expect(entries.map(([path]) => path)).toEqual(enKeys);
      for (const [path, text] of entries) {
        expect(text.trim().length, `${locale}.${path} must be non-empty`).toBeGreaterThan(0);
      }
      expect(copy.referralDashboard.pendingLabel, `${locale} pendingLabel {count}`).toContain('{count}');
      expect(copy.referralDashboard.pendingLabel, `${locale} pendingLabel {amount}`).toContain('{amount}');
      expect(copy.ledger.title.trim().length, `${locale} ledger.title`).toBeGreaterThan(0);
      expect(copy.ledger.empty.trim().length, `${locale} ledger.empty`).toBeGreaterThan(0);
      expect(copy.ledger.typeEarn.trim().length, `${locale} ledger.typeEarn`).toBeGreaterThan(0);
      expect(copy.ledger.typeRedeem.trim().length, `${locale} ledger.typeRedeem`).toBeGreaterThan(0);
      expect(copy.ledger.typeAdjust.trim().length, `${locale} ledger.typeAdjust`).toBeGreaterThan(0);
    }

    expect(await loadCrewClubPhase2Copy('xx' as Language)).toBe(CREW_CLUB_PHASE2_COPY_EN);
  });

  it('maps Wingman 409 error codes to distinct localized messages with a safe fallback', async () => {
    for (const locale of LOCALES) {
      const claim = (await loadCrewClubPhase2Copy(locale)).referralClaim;
      expect(resolveReferralClaim409Message('self-referral', claim)).toBe(claim.errorSelfReferral);
      expect(resolveReferralClaim409Message('existing-customer', claim)).toBe(claim.errorExistingCustomer);
      expect(resolveReferralClaim409Message('annual-cap', claim)).toBe(claim.errorAnnualCap);
      expect(resolveReferralClaim409Message('unknown', claim)).toBe(claim.errorSelfOrExisting);
      expect(resolveReferralClaim409Message(undefined, claim)).toBe(claim.errorSelfOrExisting);
      expect(new Set([claim.errorSelfReferral, claim.errorExistingCustomer, claim.errorAnnualCap]).size).toBe(3);
    }
  });
});
