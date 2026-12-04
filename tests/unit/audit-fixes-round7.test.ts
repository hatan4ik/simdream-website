import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { buildWixCheckoutDraftKey, buildWixConsentNote } from '@/lib/booking/client';
import { hasStoredWixMemberSession, WIX_MEMBER_TOKENS_KEY } from '@/lib/wix/member-client-config';
import { matchLiveWixPlan } from '@/lib/wix/plans';
import {
  listWixGiftCardProducts,
  resetWixGiftCardProductsCacheForTests,
} from '@/lib/wix/gift-cards';
import * as wixClientModule from '@/lib/wix/client';
import { verifyWixVoucherOrCouponCode } from '@/lib/wix/voucher-verify-server';
import { resetManagedWixAppAuthForTests } from '@/lib/wix/managed-app-auth';

describe('Round-7 Wix audit fixes', () => {
  beforeEach(() => {
    resetWixGiftCardProductsCacheForTests();
    resetManagedWixAppAuthForTests();
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
  });

  it('#8: buildWixCheckoutDraftKey invalidates unpaid cart when birthdayDiscountApplied flips', () => {
    const base = {
      packageId: 'pkg-captain-60',
      selectedDate: '2026-12-20',
      slotId: 'slot-1',
      pilotName: 'Aviad',
      pilotEmail: 'aviad@example.com',
      pilotPhone: '+972541234567',
      notes: '',
      birthdayValue: '1990-12-20',
    };
    expect(buildWixCheckoutDraftKey({ ...base, birthdayDiscountApplied: false })).not.toBe(
      buildWixCheckoutDraftKey({ ...base, birthdayDiscountApplied: true })
    );
  });

  it('#12: buildWixConsentNote reflects birthdayDiscountApplied accurately', () => {
    const applied = buildWixConsentNote({
      language: 'en',
      confirmedAtIso: '2026-12-03T10:00:00.000Z',
      birthday: { month: 12, day: 20 },
      birthdayDiscountApplied: true,
    });
    expect(applied).toContain('Birthday discount pricing claim requested for this checkout.');
    expect(applied).not.toContain('No birthday discount was applied');

    const notApplied = buildWixConsentNote({
      language: 'en',
      confirmedAtIso: '2026-12-03T10:00:00.000Z',
      birthday: { month: 12, day: 20 },
      birthdayDiscountApplied: false,
    });
    expect(notApplied).toContain('No birthday discount was applied automatically in this checkout.');
  });

  it('#11: hasStoredWixMemberSession accepts lowercase @wix/sdk TokenRole.MEMBER and rejects visitor/none', () => {
    const store = new Map<string, string>();
    vi.stubGlobal('window', {
      sessionStorage: {
        getItem: (key: string) => store.get(key) ?? null,
      },
    });

    store.set(
      WIX_MEMBER_TOKENS_KEY,
      JSON.stringify({ accessToken: { value: 'tok', expiresAt: 9999999999 }, refreshToken: { value: 'ref', role: 'visitor' } })
    );
    expect(hasStoredWixMemberSession()).toBe(false);

    store.set(
      WIX_MEMBER_TOKENS_KEY,
      JSON.stringify({ accessToken: { value: 'tok', expiresAt: 9999999999 }, refreshToken: { value: 'ref', role: 'member' } })
    );
    expect(hasStoredWixMemberSession()).toBe(true);
  });

  it('#9: verifyWixVoucherOrCoupon accepts nullable Wix coupon specification fields', async () => {
    vi.stubEnv('WIX_CLIENT_ID', 'client-id');
    vi.stubEnv('WIX_CLIENT_SECRET', 'client-secret');
    vi.stubEnv('WIX_CLIENT_INSTANCE_ID', 'instance-id');

    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes('/oauth2/token')) {
        return new Response(JSON.stringify({ access_token: 'app-tok', expires_in: 3600 }), { status: 200 });
      }
      if (url.includes('gift-cards/search')) {
        return new Response(JSON.stringify({ giftCards: [] }), { status: 200 });
      }
      return new Response(
        JSON.stringify({
          coupons: [
            {
              code: 'SAVE15',
              active: true,
              expired: null,
              numberOfUsages: null,
              expirationTime: null,
              specification: {
                code: 'SAVE15',
                active: null,
                percentOffRate: 15,
                moneyOffAmount: null,
                startTime: null,
                expirationTime: null,
                usageLimit: null,
              },
            },
          ],
          totalResults: 1,
        }),
        { status: 200 }
      );
    });
    vi.stubGlobal('fetch', fetchMock);

    const verified = await verifyWixVoucherOrCouponCode('SAVE15');
    expect(verified).toMatchObject({ kind: 'wix-coupon', code: 'SAVE15', percentageOff: 15 });
  });

  it('#17: matchLiveWixPlan normalizes Unicode multiplication sign × to x', () => {
    const matched = matchLiveWixPlan(
      { priceIls: 9999, sessions: 5, sessionMinutes: 60, audience: 'pro' },
      [{ id: 'plan-pro-5x60', name: 'PRO Interview Track 5 × 60 min', status: 'ACTIVE', buyable: true }]
    );
    expect(matched?.id).toBe('plan-pro-5x60');
  });

  it('#17: listWixGiftCardProducts caches non-empty responses for 5 minutes', async () => {
    vi.stubEnv('NEXT_PUBLIC_WIX_CLIENT_ID', 'e03e8493-b29e-4681-9a76-30685ff52096');
    const spy = vi.spyOn(wixClientModule, 'wixPost').mockResolvedValue({
      giftCardProducts: [{ id: 'gc-1', name: 'SimDream Gift Card', presetVariants: [] }],
    });

    const first = await listWixGiftCardProducts();
    const second = await listWixGiftCardProducts();
    expect(first).toHaveLength(1);
    expect(second).toHaveLength(1);
    expect(spy).toHaveBeenCalledTimes(1);
  });

  it('#10 & #17: member-client drops plansV3, callback uses dynamic import, and catalog drops SUBSCRIPTION_PASSES value import', () => {
    const memberClientSrc = readFileSync(join(process.cwd(), 'lib/wix/member-client.ts'), 'utf8');
    expect(memberClientSrc).not.toContain('plansV3');

    const callbackSrc = readFileSync(join(process.cwd(), 'app/wix/members/callback/page.tsx'), 'utf8');
    expect(callbackSrc).not.toMatch(/from\s+['"]@\/lib\/wix\/member-client['"]/);
    expect(callbackSrc).toContain("import('@/lib/wix/member-client')");

    const catalogSrc = readFileSync(join(process.cwd(), 'lib/wix/catalog.ts'), 'utf8');
    expect(catalogSrc).not.toMatch(/import\s+\{[^}]*\bSUBSCRIPTION_PASSES\b/);
  });
});
