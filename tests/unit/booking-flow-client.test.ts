import { afterEach, describe, expect, it, vi } from 'vitest';
import type { FlightAddon, FlightSlot, MissionManifestCalculation, MissionUpgradePromo } from '@/types';
import { CHECKOUT_EXTRAS_COPY } from '@/lib/booking/client/extras-copy';
import { WixBookingCheckoutClientError } from '@/lib/wix/cart-v2-client';
import {
  computeDraftTotalDeduction,
  formatCouponAppliedMessage,
  formatGiftCardAppliedMessage,
  resolveAppliedCodeSummary,
  resolveCouponNotEligibleResult,
  resolveEffectiveCodeKind,
  resolveVoucherVerifyError,
} from '@/lib/booking/client/voucher-routing';
import { resolveWixBookingTarget } from '@/lib/booking/client/wix-checkout-draft';
import { WIX_CART_NOTE_MAX_LENGTH } from '@/lib/booking/client/wix-consent-note';
import {
  DEFAULT_PACKAGE_SLUG,
  STEP_ADDONS,
  STEP_DATE_SLOT,
  STEP_PILOT,
  WixBirthdayClaimContactError,
  WixDraftPrepareError,
  appendWixMissionSummaryToNote,
  buildSlotsApiUrl,
  buildWixCheckoutDraftKey,
  buildWixMissionNotes,
  computeRequiredMissionMinutes,
  extractSlotList,
  filterMissionCompatibleSlots,
  findBookingBlocker,
  findNearestCompatibleSlot,
  formatBookingTemplate,
  isWixSubscriptionRequested,
  mergeRequestedAddonIds,
  normalizeStep,
  parseRequestedAddonIds,
  pickActiveWixCheckoutDraft,
  prepareWixCheckoutDraft,
  presentManifestWithDraft,
  requestedPackageSlug,
  resolveAddonToggle,
  resolveCheckoutMode,
  resolvePackageSlug,
  resolveScheduleDurationMinutes,
  resolveSlotsState,
  selectDepartureAfterLoad,
  stepAfterSlot,
  stepBeforePilot,
  stepsFor,
  type WixCheckoutDraftState,
} from '@/lib/booking/client';
import { stubFetchSequence } from './_support/fetch-stub';
import { jsonResponse } from './_support/wix-mock-harness';

const slot = (overrides: Partial<FlightSlot> & { id: string }): FlightSlot =>
  ({ date: '2026-11-09', startTime: '10:00', endTime: '11:00', available: true, maxAvailableMinutes: 120, ...overrides }) as FlightSlot;

const addon = (id: string, durationMinutes: number): FlightAddon =>
  ({ id, name: id, description: '', priceIls: 10, durationMinutes, icon: 'Zap' }) as FlightAddon;

describe('booking URL intent & wizard steps', () => {
  it.each([
    ['airline-interview-prep-60-pro', 'airline-prep-60-pro'],
    ['airline-interview-prep-90-pro', 'airline-prep-90-pro'],
    ['airline-interview-prep-120-pro', 'airline-assessment-prep'],
    ['captains-command-60', 'captains-command-60'],
  ])('resolvePackageSlug(%s) -> %s', (input, expected) => {
    expect(resolvePackageSlug(input)).toBe(expected);
  });

  it('parses query package, add-ons, subscription flag, and templates', () => {
    expect(requestedPackageSlug(new URLSearchParams(''))).toBe(DEFAULT_PACKAGE_SLUG);
    expect(requestedPackageSlug(new URLSearchParams('package='))).toBe(DEFAULT_PACKAGE_SLUG);
    expect(requestedPackageSlug(new URLSearchParams('package=airline-interview-prep-90-pro'))).toBe('airline-prep-90-pro');

    expect(parseRequestedAddonIds(null)).toEqual([]);
    expect(parseRequestedAddonIds('')).toEqual([]);
    expect(parseRequestedAddonIds(' a, b ,,a,c ')).toEqual(['a', 'b', 'c']);
    expect(mergeRequestedAddonIds('a,b', 'b')).toEqual(['a', 'b']);
    expect(mergeRequestedAddonIds(null, 'route-addon')).toEqual(['route-addon']);
    expect(mergeRequestedAddonIds('a', undefined)).toEqual(['a']);

    expect(isWixSubscriptionRequested(new URLSearchParams('subscription=wix'))).toBe(true);
    expect(isWixSubscriptionRequested(new URLSearchParams('subscription=stripe'))).toBe(false);
    expect(isWixSubscriptionRequested(new URLSearchParams(''))).toBe(false);

    expect(formatBookingTemplate('{base} + {addons} min', { base: 60, addons: 20 })).toBe('60 + 20 min');
    expect(formatBookingTemplate('{base} {missing}', { base: 60 })).toBe('60 {missing}');
  });

  it('routes wizard steps for noise-free (2-step) and standard (3-step) flows', () => {
    expect(stepsFor(true).map((s) => [s.step, s.labelKey])).toEqual([[STEP_DATE_SLOT, 'step2'], [STEP_PILOT, 'step4']]);
    expect(stepsFor(false).map((s) => [s.step, s.labelKey])).toEqual([[STEP_DATE_SLOT, 'step2'], [STEP_ADDONS, 'step3'], [STEP_PILOT, 'step4']]);
    expect([stepAfterSlot(true), stepAfterSlot(false), stepBeforePilot(true), stepBeforePilot(false)]).toEqual([
      STEP_PILOT, STEP_ADDONS, STEP_DATE_SLOT, STEP_ADDONS,
    ]);
    expect([normalizeStep(STEP_ADDONS, true), normalizeStep(STEP_ADDONS, false), normalizeStep(STEP_DATE_SLOT, true)]).toEqual([
      STEP_PILOT, STEP_ADDONS, STEP_DATE_SLOT,
    ]);
  });
});

describe('departure selection & add-on toggling', () => {
  it('builds slots API URLs with package, duration, and optional add-ons', () => {
    expect(buildSlotsApiUrl({ date: '2026-12-27', packageId: 'pkg-fear-of-flying-90', duration: 60, includeEfficiency: true })).toBe(
      '/api/slots?date=2026-12-27&packageId=pkg-fear-of-flying-90&duration=60&includeEfficiency=true'
    );
    expect(
      buildSlotsApiUrl({ date: '2026-12-27', packageId: 'pkg-captain-60', duration: 90, addonIds: ['addon-cold-dark', 'addon-extra-seat'], includeEfficiency: true })
    ).toBe('/api/slots?date=2026-12-27&packageId=pkg-captain-60&duration=90&addonIds=addon-cold-dark%2Caddon-extra-seat&includeEfficiency=true');
  });

  it('extracts slot payloads, computes required minutes, and filters compatible slots', () => {
    const a = slot({ id: 'a' });
    expect(extractSlotList([a])).toEqual([a]);
    expect(extractSlotList({ slots: [a] })).toEqual([a]);
    expect(extractSlotList({})).toEqual([]);
    expect(extractSlotList(null)).toEqual([]);

    const catalog = [addon('x', 20), addon('y', 0)];
    expect(computeRequiredMissionMinutes(60, [], catalog)).toBe(60);
    expect(computeRequiredMissionMinutes(60, ['x', 'y', 'unknown'], catalog)).toBe(80);

    const slots = [
      slot({ id: 'short', maxAvailableMinutes: 60 }),
      slot({ id: 'long', maxAvailableMinutes: 100 }),
      slot({ id: 'closed', maxAvailableMinutes: 200, available: false }),
      slot({ id: 'unbounded', maxAvailableMinutes: undefined }),
    ];
    expect(filterMissionCompatibleSlots(slots, 80).map((s) => s.id)).toEqual(['long']);
    expect(filterMissionCompatibleSlots(slots, 0).map((s) => s.id)).toEqual(['short', 'long', 'unbounded']);
  });

  it('selects optimal/previous/nearest departures across loads and grid switches', () => {
    const smartSlots = [slot({ id: 'first' }), slot({ id: 'pair', smartRecommendation: 'optimal_150_pair' })];
    const base = { selectedDate: '2026-11-09', previous: null, requiredMissionMinutes: 60 };
    expect(selectDepartureAfterLoad(smartSlots, base)?.id).toBe('pair');
    expect(selectDepartureAfterLoad(smartSlots.slice(0, 1), base)?.id).toBe('first');
    expect(selectDepartureAfterLoad([], base)).toBeNull();

    const refreshed = slot({ id: 'mine', maxAvailableMinutes: 150 });
    expect(selectDepartureAfterLoad([slot({ id: 'other' }), refreshed], { selectedDate: '2026-11-09', previous: slot({ id: 'mine', maxAvailableMinutes: 90 }), requiredMissionMinutes: 60 })).toBe(refreshed);

    const shortMine = [slot({ id: 'a', maxAvailableMinutes: 120 }), slot({ id: 'mine', maxAvailableMinutes: 60 })];
    expect(selectDepartureAfterLoad(shortMine, { selectedDate: '2026-11-10', previous: slot({ id: 'mine' }), requiredMissionMinutes: 30 })?.id).toBe('a');
    expect(selectDepartureAfterLoad(shortMine, { selectedDate: '2026-11-09', previous: slot({ id: 'mine' }), requiredMissionMinutes: 90 })?.id).toBe('a');

    const grid90 = [
      slot({ id: '90-0900', startTime: '09:00', maxAvailableMinutes: 180 }),
      slot({ id: '90-1045', startTime: '10:45', maxAvailableMinutes: 180 }),
      slot({ id: '90-1230', startTime: '12:30', maxAvailableMinutes: 180 }),
    ];
    expect(selectDepartureAfterLoad(grid90, { selectedDate: '2026-11-09', previous: slot({ id: '60-0900', startTime: '09:00' }), requiredMissionMinutes: 90, preferNearestOnSameDate: true })?.id).toBe('90-0900');
    expect(selectDepartureAfterLoad(grid90, { selectedDate: '2026-11-09', previous: slot({ id: '60-1015', startTime: '10:15' }), requiredMissionMinutes: 90, preferNearestOnSameDate: true })?.startTime).toBe('10:45');
    expect(findNearestCompatibleSlot([], '10:00')).toBeNull();
    expect(findNearestCompatibleSlot([slot({ id: 'early', startTime: '09:00' }), slot({ id: 'late', startTime: '11:00' })], '10:00')?.id).toBe('late');
    expect(selectDepartureAfterLoad(grid90, { selectedDate: '2026-11-09', previous: slot({ id: '90-1045', startTime: '10:45' }), requiredMissionMinutes: 90, preferredStartTime: '12:30' })?.id).toBe('90-1230');
    expect(selectDepartureAfterLoad(grid90, { selectedDate: '2026-11-09', previous: slot({ id: '90-1045', startTime: '10:45' }), requiredMissionMinutes: 90, preferredStartTime: '10:15' })?.id).toBe('90-1045');
  });

  it.each<[number, number, 'recreational' | 'training', number]>([
    [60, 60, 'recreational', 60],
    [60, 90, 'recreational', 90],
    [60, 120, 'recreational', 120],
    [30, 60, 'recreational', 60],
    [45, 90, 'recreational', 90],
    [60, 90, 'training', 60],
  ])('resolveScheduleDurationMinutes(%i, %i, %s) -> %i', (base, target, category, expected) => {
    expect(resolveScheduleDurationMinutes(base, target, category)).toBe(expected);
  });

  it.each([
    [{ loadingSlots: false, slotsLoadFailed: false, slotsRequested: false }, 'idle'],
    [{ loadingSlots: true, slotsLoadFailed: false, slotsRequested: true }, 'loading'],
    [{ loadingSlots: false, slotsLoadFailed: true, slotsRequested: true }, 'failed'],
    [{ loadingSlots: false, slotsLoadFailed: false, slotsRequested: true }, 'ready'],
    [{ loadingSlots: true, slotsLoadFailed: true, slotsRequested: true }, 'loading'],
  ] as const)('resolveSlotsState(%j) -> %s', (input, expected) => {
    expect(resolveSlotsState(input)).toBe(expected);
  });

  it('toggles add-ons, enforces slot & day-level durationAvailability, and allows zero-minute/unknown add-ons', () => {
    const addons = [addon('trio', 40), addon('plain', 0)];
    const base = { selectedAddonIds: [] as string[], addons, totalDurationMinutes: 60, maxSlotMinutes: 120 };
    expect(resolveAddonToggle({ ...base, addonId: 'trio' })).toEqual({ kind: 'set', ids: ['trio'] });
    expect(resolveAddonToggle({ ...base, addonId: 'trio', selectedAddonIds: ['plain', 'trio'] })).toEqual({ kind: 'set', ids: ['plain'] });
    expect(resolveAddonToggle({ ...base, addonId: 'trio', totalDurationMinutes: 100 })).toEqual({ kind: 'no-fit' });
    expect(resolveAddonToggle({ ...base, addonId: 'plain', totalDurationMinutes: 120 }).kind).toBe('set');
    expect(resolveAddonToggle({ ...base, addonId: 'ghost' })).toEqual({ kind: 'set', ids: ['ghost'] });

    const upgrade = { addonId: 'cold-dark', selectedAddonIds: [], addons: [addon('cold-dark', 30)], packageCategory: 'recreational' as const, baseDurationMinutes: 60, totalDurationMinutes: 60 };
    expect(resolveAddonToggle({ ...upgrade, maxSlotMinutes: 60, durationAvailability: { 60: { availableCount: 3 }, 90: { availableCount: 2 } } })).toEqual({ kind: 'set', ids: ['cold-dark'] });
    expect(resolveAddonToggle({ ...upgrade, maxSlotMinutes: 180, durationAvailability: { 60: { availableCount: 1 }, 90: { availableCount: 0 } } })).toEqual({ kind: 'no-fit' });
  });
});

describe('checkout mode, draft keying, mission notes & blockers', () => {
  const modeBase = { isWixSubscriptionRedemption: false, wixBookingsAuthoritative: true, wixBookingFrontendActive: true };

  it.each([
    [modeBase, { canUseWixNativeCheckout: true, requiresUnsupportedLocalCheckout: false }],
    [{ ...modeBase, effectivePackageWixMapped: true }, { canUseWixNativeCheckout: true, requiresUnsupportedLocalCheckout: false }],
    [{ ...modeBase, wixBookingFrontendActive: false }, { canUseWixNativeCheckout: false, requiresUnsupportedLocalCheckout: true }],
    [{ ...modeBase, effectivePackageWixMapped: false }, { canUseWixNativeCheckout: false, requiresUnsupportedLocalCheckout: true }],
    [{ ...modeBase, wixBookingsAuthoritative: false }, { canUseWixNativeCheckout: false, requiresUnsupportedLocalCheckout: false }],
    [{ ...modeBase, isWixSubscriptionRedemption: true }, { canUseWixNativeCheckout: false, requiresUnsupportedLocalCheckout: false }],
  ])('resolveCheckoutMode(%j) -> %j', (input, expected) => {
    expect(resolveCheckoutMode(input)).toEqual(expected);
  });

  it('keys Wix drafts across pilot/slot/birthday/addon/route/adventure/loyalty inputs, preserves caller arrays, and resolves promo booking targets', () => {
    const promo: MissionUpgradePromo = {
      isPromoActive: true, missionAddonCount: 2, effectivePackageId: 'pkg-captain-90', effectiveDurationMinutes: 90,
      effectiveTierPriceIls: 950, nonMissionAddonsPriceIls: 150, promoSubtotalIls: 1100, strikeOutAnchorSubtotalIls: 1240,
      savingsIls: 140, discountPercent: 11, bundledMissionAddonIds: ['addon-cold-dark', 'addon-weather'], standalonePaidAddonIds: ['addon-extra-seat'],
    };
    const addons = ['addon-cold-dark', 'addon-extra-seat'];
    expect(resolveWixBookingTarget('pkg-captain-60', ['addon-cold-dark', 'addon-weather', 'addon-extra-seat'], promo, (id) => id === 'pkg-captain-90')).toEqual({
      packageId: 'pkg-captain-90', addonIds: ['addon-extra-seat'], usesUpgradedWixPackage: true,
    });
    for (const [p, mapped] of [[undefined, true], [{ ...promo, isPromoActive: false }, true], [promo, false]] as const) {
      expect(resolveWixBookingTarget('pkg-captain-60', addons, p, () => mapped)).toEqual({
        packageId: 'pkg-captain-60', addonIds: addons, usesUpgradedWixPackage: false,
      });
    }

    const inputs = {
      packageId: 'pkg-captain-60', selectedDate: '2026-11-09', slotId: 'slot-1',
      pilotName: ' Ada ', pilotEmail: 'ada@example.com ', pilotPhone: '+972501234567',
      notes: ' ', birthdayValue: '1990-11-25',
    };
    const key = buildWixCheckoutDraftKey(inputs);
    const draft: WixCheckoutDraftState = { inputKey: key, cartId: 'cart', totalIls: 500 };

    expect(key).toBe(buildWixCheckoutDraftKey({
      ...inputs, pilotName: 'Ada', pilotEmail: 'ada@example.com', notes: '',
      birthdayDiscountApplied: false, loyaltyRedeemIls: 0, loyaltyUpgradeId: '', addonIds: [], requestedRouteId: '', selectedAdventureId: '',
    }));
    const orderA = ['b', 'a'];
    expect(buildWixCheckoutDraftKey({ ...inputs, addonIds: ['a', 'b'] })).toBe(buildWixCheckoutDraftKey({ ...inputs, addonIds: orderA }));
    expect(orderA).toEqual(['b', 'a']);
    for (const diff of [
      { packageId: 'pkg-captain-90' }, { selectedDate: '2026-11-10' }, { slotId: 'slot-2' }, { slotId: undefined },
      { pilotName: 'Dana' }, { pilotEmail: 'dana@example.com' }, { pilotPhone: '+972500000000' }, { notes: 'Night' },
      { birthdayValue: '1990-11-26' }, { birthdayDiscountApplied: true }, { addonIds: ['addon-cold-dark'] },
      { requestedRouteId: 'route-alpine' }, { selectedAdventureId: 'adv-paro' }, { loyaltyRedeemIls: 100 },
    ]) {
      expect(buildWixCheckoutDraftKey({ ...inputs, ...diff })).not.toBe(key);
    }
    expect(buildWixCheckoutDraftKey({ ...inputs, slotId: undefined })).toContain('\u001f\u001f');

    const upgradeKeys = [undefined, 'extra_jumpseat', 'offpeak_module', 'offpeak_plus_30m'].map((loyaltyUpgradeId) =>
      buildWixCheckoutDraftKey({ ...inputs, loyaltyRedeemIls: 0, loyaltyUpgradeId })
    );
    expect(new Set(upgradeKeys).size).toBe(4);
    expect(upgradeKeys[0]).toBe(key);
    expect(buildWixCheckoutDraftKey({ ...inputs, loyaltyRedeemIls: 100, loyaltyUpgradeId: 'extra_jumpseat' })).not.toBe(
      buildWixCheckoutDraftKey({ ...inputs, loyaltyRedeemIls: 100, loyaltyUpgradeId: 'offpeak_module' })
    );

    expect(pickActiveWixCheckoutDraft(draft, key)).toBe(draft);
    expect(pickActiveWixCheckoutDraft(draft, buildWixCheckoutDraftKey({ ...inputs, notes: 'x' }))).toBeNull();
    expect(pickActiveWixCheckoutDraft(draft, buildWixCheckoutDraftKey({ ...inputs, loyaltyUpgradeId: 'offpeak_plus_30m' }))).toBeNull();
    expect(pickActiveWixCheckoutDraft(draft, buildWixCheckoutDraftKey({ ...inputs, birthdayDiscountApplied: true }))).toBeNull();
    expect(pickActiveWixCheckoutDraft(null, key)).toBeNull();

    const manifest = { totalIls: 700, subtotalIls: 700 } as MissionManifestCalculation;
    expect(presentManifestWithDraft(manifest, null)).toEqual({ displayManifest: manifest, displayTotalAmount: 700 });
    const shown = presentManifestWithDraft(manifest, draft);
    expect(shown.displayTotalAmount).toBe(500);
    expect(shown.displayManifest).toEqual({ ...manifest, totalIls: 500 });
    expect(manifest.totalIls).toBe(700);
  });

  it('formats mission notes and cart notes with add-ons, route, adventure, and 1000-char truncation', () => {
    const route = { id: 'route-test', airports: [{ icao: 'LLBG' }, { icao: 'LOWI' }, { icao: 'LSZH' }] };
    const catalog = [{ id: 'addon-cold-dark', name: 'Cold & Dark' }, { id: 'addon-extra-seat', name: 'Extra Observer Seat' }];
    expect(buildWixMissionNotes('   ')).toBe('');
    expect(buildWixMissionNotes('  Window seat ', ['addon-cold-dark', 'addon-custom'], route, catalog, 90, { id: 'adv-kai-tak', title: 'Kai Tak Checkerboard' })).toBe(
      'Window seat | Requested route: route-test (LLBG-LOWI-LSZH) | Adventure: adv-kai-tak (Kai Tak Checkerboard) | Promo Upgrade (90m) Add-ons: Cold & Dark, addon-custom'
    );
    expect(buildWixMissionNotes('', ['addon-extra-seat'], { id: 'route-bare' }, catalog, undefined, { id: 'adv-bare' })).toBe(
      'Requested route: route-bare | Adventure: adv-bare | Add-ons: Extra Observer Seat'
    );
    expect(appendWixMissionSummaryToNote('Consent ok', ['addon-extra-seat'], route)).toBe(
      'Consent ok | Requested route: route-test (LLBG-LOWI-LSZH) | Add-ons: addon-extra-seat'
    );
    expect(appendWixMissionSummaryToNote('  Consent ok  ', ['addon-cold-dark'], route, catalog, undefined, '  Bring headset  ', { id: 'adv-1', title: 'Paro Approach' })).toBe(
      'Consent ok | Requested route: route-test (LLBG-LOWI-LSZH) | Adventure: adv-1 (Paro Approach) | Add-ons: Cold & Dark | Pilot note: Bring headset'
    );
    expect(appendWixMissionSummaryToNote(null, [], undefined)).toBeNull();
    expect(appendWixMissionSummaryToNote('   ', [], undefined, undefined, undefined, '   ')).toBeNull();

    const truncated = appendWixMissionSummaryToNote('A'.repeat(900), ['addon-cold-dark'], undefined, catalog, undefined, 'B'.repeat(400));
    expect(truncated).toHaveLength(WIX_CART_NOTE_MAX_LENGTH);
    expect(truncated!.startsWith('A'.repeat(900))).toBe(true);
  });

  const ready = {
    hasAvailableSlot: true, isWixSubscriptionRedemption: false, pilotName: 'Ada',
    pilotEmail: 'ada@example.com', pilotPhone: '+972501234567', requiresUnsupportedLocalCheckout: false,
  };

  it.each<[string, Partial<Parameters<typeof findBookingBlocker>[0]>, ReturnType<typeof findBookingBlocker>]>([
    ['complete booking', {}, null],
    ['missing slot wins over missing pilot', { hasAvailableSlot: false, pilotName: '' }, { kind: 'select-slot' }],
    ['missing pilot email', { pilotEmail: '' }, { kind: 'fill-fields' }],
    ['unsupported local checkout', { requiresUnsupportedLocalCheckout: true }, { kind: 'wix-authority-required' }],
    ['missing pilot wins over unsupported checkout', { pilotName: '', requiresUnsupportedLocalCheckout: true }, { kind: 'fill-fields' }],
    ['subscription redemption skips pilot fields', { isWixSubscriptionRedemption: true, pilotName: '', pilotEmail: '', pilotPhone: '' }, null],
    ['extra validation message', { extraValidation: () => 'Consent is required' }, { kind: 'extra', message: 'Consent is required' }],
    ['extra validation null', { extraValidation: () => null }, null],
    ['pilot fields win over extra validation', { pilotName: '', extraValidation: () => 'Consent is required' }, { kind: 'fill-fields' }],
  ])('findBookingBlocker: %s', (_label, overrides, expected) => {
    expect(findBookingBlocker({ ...ready, ...overrides })).toEqual(expected);
  });

  it('ships localized checkout extras copy and surfaces 409 as WixDraftPrepareError', async () => {
    expect(CHECKOUT_EXTRAS_COPY.he.opensInNewTab).toBeTruthy();
    expect(CHECKOUT_EXTRAS_COPY.en.opensInNewTab).toBeTruthy();

    const fetchStub = stubFetchSequence([
      jsonResponse({ error: 'That departure is no longer available. Please choose another time.' }, 409),
    ]);

    const err = await prepareWixCheckoutDraft({
      inputKey: 'k1', packageId: 'pkg-ultimate-90', bookingDate: '2026-12-22', startTime: '12:30',
      pilotName: 'Ada', pilotEmail: 'ada@example.com', pilotPhone: '+972501234567', notes: '',
      paymentStartFailed: 'Fallback error',
    }).catch((caught: unknown) => caught);

    expect(err).toBeInstanceOf(WixDraftPrepareError);
    expect((err as WixDraftPrepareError).status).toBe(409);
    expect((err as WixDraftPrepareError).message).toBe('That departure is no longer available. Please choose another time.');
    expect(fetchStub.spy).toHaveBeenCalledWith(
      '/api/wix/bookings/checkout',
      expect.objectContaining({
        method: 'POST',
        body: JSON.stringify({ packageId: 'pkg-ultimate-90', bookingDate: '2026-12-22', startTime: '12:30' }),
      })
    );
  });

  it('routes SDGC gift certificates, formats applied summaries, and maps voucher verification errors', () => {
    expect(resolveEffectiveCodeKind('SDGC-60-ABCD1234', 'gift-card')).toBe('coupon');
    expect(resolveEffectiveCodeKind('PROMO10', 'gift-card')).toBe('gift-card');

    expect(resolveCouponNotEligibleResult('SDGC-90-ABCD1234', 'pkg-captain-60', 'Not eligible')).toEqual({
      mismatchPackageId: 'pkg-ultimate-90',
      errorMessage: 'Not eligible (90m)',
    });
    expect(resolveCouponNotEligibleResult('SDGC-60-ABCD1234', 'pkg-captain-60', 'Not eligible')).toEqual({
      mismatchPackageId: null,
      errorMessage: 'Not eligible (60m)',
    });
    expect(resolveCouponNotEligibleResult('BRAVO15', 'pkg-captain-60', 'Not eligible')).toEqual({
      mismatchPackageId: null,
      errorMessage: 'Not eligible',
    });

    expect(computeDraftTotalDeduction({ couponDiscountIls: 100, giftCardCreditIls: 50 })).toBe(150);
    expect(computeDraftTotalDeduction(null, 20, 30)).toBe(50);
    expect(computeDraftTotalDeduction(undefined)).toBe(0);

    const copy = {
      wixCouponApplied: 'Saved {amount}, total {total}',
      wixGiftCardApplied: 'Credit {amount}, total {total}',
      wixGiftCardNeedsPilotDetails: 'GC needs pilot',
      wixGiftCardVerifyFailed: 'GC failed',
      wixCouponNeedsPilotDetails: 'Coupon needs pilot',
      wixCouponVerifyFailed: 'Coupon failed',
      voucherDiscount: 'Voucher',
      wixGiftCardCredit: 'Gift Card',
    };
    expect(formatCouponAppliedMessage(copy, 100, 590, 15)).toContain('15%');
    expect(formatCouponAppliedMessage(copy, 100, 590)).not.toContain('%');
    expect(formatGiftCardAppliedMessage(copy, 200, 490)).toContain('200');

    expect(resolveVoucherVerifyError(new WixDraftPrepareError('Slot gone', 409), 'coupon', copy)).toBe('Slot gone');
    expect(resolveVoucherVerifyError(new WixBookingCheckoutClientError('Slot closed (428)', 428), 'coupon', copy)).toBe('Slot closed (428)');
    expect(resolveVoucherVerifyError(new WixBookingCheckoutClientError('Generic 500', 500), 'coupon', copy)).toBe('Coupon failed');
    expect(resolveVoucherVerifyError(new WixBirthdayClaimContactError(), 'gift-card', copy)).toBe('GC needs pilot');
    expect(resolveVoucherVerifyError(new Error('boom'), 'gift-card', copy)).toBe('GC failed');
    expect(resolveVoucherVerifyError(new WixBirthdayClaimContactError(), 'coupon', copy)).toBe('Coupon needs pilot');
    expect(resolveVoucherVerifyError(new Error('boom'), 'coupon', copy)).toBe('Coupon failed');

    const baseDraft = {
      inputKey: 'k', bookingId: 'b', cartId: 'c', checkoutId: 'ch', totalIls: 690,
      couponId: 'cid', couponCode: 'BRAVO15', giftCardId: 'gid', giftCardObfuscatedCode: '****-1234',
    };
    expect(resolveAppliedCodeSummary(baseDraft, '', copy)).toMatchObject({
      isCouponApplied: true,
      isNativeGiftCardApplied: true,
      appliedCodeDisplay: 'BRAVO15 + ****-1234',
      appliedCodeLabel: 'Voucher + Gift Card',
    });
    expect(resolveAppliedCodeSummary({ ...baseDraft, couponId: undefined, couponCode: undefined }, '', copy)).toMatchObject({
      isCouponApplied: false,
      isNativeGiftCardApplied: true,
      appliedCodeDisplay: '****-1234',
      appliedCodeLabel: 'Gift Card',
    });
    expect(resolveAppliedCodeSummary(null, 'TYPED', copy)).toMatchObject({
      isCouponApplied: false,
      isNativeGiftCardApplied: false,
      appliedCodeDisplay: 'TYPED',
      appliedCodeLabel: 'Voucher',
    });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });
});
