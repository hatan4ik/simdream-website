import { describe, expect, it } from 'vitest';
import {
  appendWixMissionSummaryToNote,
  buildWixCheckoutDraftKey,
  buildWixMissionNotes,
  pickActiveWixCheckoutDraft,
  presentManifestWithDraft,
  resolveWixBookingTarget,
  type WixCheckoutDraftInputs,
  type WixCheckoutDraftState,
} from '@/lib/booking/client/wix-checkout-draft';
import { WIX_CART_NOTE_MAX_LENGTH } from '@/lib/booking/client/wix-consent-note';
import type { MissionManifestCalculation, MissionUpgradePromo } from '@/types';

const BASE_INPUTS: WixCheckoutDraftInputs = {
  packageId: 'pkg-captain-60',
  selectedDate: '2026-11-15',
  slotId: 'slot-10-00',
  pilotName: 'Avi Cohen',
  pilotEmail: 'avi@example.test',
  pilotPhone: '054-777-3074',
  notes: 'Approach into LOWI',
  birthdayValue: '1990-11-14',
  birthdayDiscountApplied: false,
  loyaltyRedeemIls: 0,
  loyaltyUpgradeId: '',
  addonIds: ['addon-cold-dark', 'addon-extra-seat'],
  requestedRouteId: 'world-trio-alps',
  selectedAdventureId: 'adv-kai-tak',
};

const BASE_UPGRADE_PROMO: MissionUpgradePromo = {
  isPromoActive: true,
  missionAddonCount: 2,
  effectivePackageId: 'pkg-captain-90',
  effectiveDurationMinutes: 90,
  effectiveTierPriceIls: 950,
  nonMissionAddonsPriceIls: 150,
  promoSubtotalIls: 1100,
  strikeOutAnchorSubtotalIls: 1240,
  savingsIls: 140,
  discountPercent: 11,
  bundledMissionAddonIds: ['addon-cold-dark', 'addon-weather'],
  standalonePaidAddonIds: ['addon-extra-seat'],
};

const BASE_MANIFEST: MissionManifestCalculation = {
  cleanPackageTitle: 'Captain 60',
  baseDurationMinutes: 60,
  addonsDurationMinutes: 20,
  totalDurationMinutes: 80,
  startTime: '10:00',
  effectiveEndTime: '11:20',
  maxAvailableMinutes: 120,
  basePriceIls: 690,
  addonsPriceIls: 200,
  subtotalIls: 890,
  discountIls: 0,
  totalIls: 890,
  selectedAddonItems: [],
};

describe('resolveWixBookingTarget', () => {
  it('promotes the booking to the upgraded Wix package and standalone add-ons when promo is active and mapped', () => {
    const result = resolveWixBookingTarget(
      'pkg-captain-60',
      ['addon-cold-dark', 'addon-weather', 'addon-extra-seat'],
      BASE_UPGRADE_PROMO,
      (id) => id === 'pkg-captain-90'
    );

    expect(result).toEqual({
      packageId: 'pkg-captain-90',
      addonIds: ['addon-extra-seat'],
      usesUpgradedWixPackage: true,
    });
  });

  it('keeps the base package and all selected add-ons when promo is missing, inactive, or unmapped', () => {
    const addons = ['addon-cold-dark', 'addon-extra-seat'];

    expect(resolveWixBookingTarget('pkg-captain-60', addons, undefined, () => true)).toEqual({
      packageId: 'pkg-captain-60',
      addonIds: addons,
      usesUpgradedWixPackage: false,
    });

    expect(
      resolveWixBookingTarget('pkg-captain-60', addons, { ...BASE_UPGRADE_PROMO, isPromoActive: false }, () => true)
    ).toEqual({
      packageId: 'pkg-captain-60',
      addonIds: addons,
      usesUpgradedWixPackage: false,
    });

    expect(resolveWixBookingTarget('pkg-captain-60', addons, BASE_UPGRADE_PROMO, () => false)).toEqual({
      packageId: 'pkg-captain-60',
      addonIds: addons,
      usesUpgradedWixPackage: false,
    });
  });
});

describe('buildWixCheckoutDraftKey', () => {
  it('produces identical keys across trimmed contact/note whitespace and different addonIds ordering', () => {
    const addonsOrderA = ['addon-extra-seat', 'addon-cold-dark'];
    const addonsOrderB = ['addon-cold-dark', 'addon-extra-seat'];

    const keyA = buildWixCheckoutDraftKey({
      ...BASE_INPUTS,
      pilotName: '  Avi Cohen  ',
      pilotEmail: '\tavi@example.test ',
      pilotPhone: ' 054-777-3074\n',
      notes: '  Approach into LOWI  ',
      addonIds: addonsOrderA,
    });
    const keyB = buildWixCheckoutDraftKey({
      ...BASE_INPUTS,
      addonIds: addonsOrderB,
    });

    expect(keyA).toBe(keyB);
    // Does not mutate caller's addonIds array.
    expect(addonsOrderA).toEqual(['addon-extra-seat', 'addon-cold-dark']);
  });

  it('invalidates the draft key whenever loyaltyUpgradeId, loyaltyRedeemIls, birthdayValue, or birthdayDiscountApplied changes', () => {
    const baseKey = buildWixCheckoutDraftKey(BASE_INPUTS);

    expect(buildWixCheckoutDraftKey({ ...BASE_INPUTS, loyaltyUpgradeId: 'upgrade-offpeak-30' })).not.toBe(baseKey);
    expect(buildWixCheckoutDraftKey({ ...BASE_INPUTS, loyaltyRedeemIls: 150 })).not.toBe(baseKey);
    expect(buildWixCheckoutDraftKey({ ...BASE_INPUTS, birthdayValue: '1990-11-15' })).not.toBe(baseKey);
    expect(buildWixCheckoutDraftKey({ ...BASE_INPUTS, birthdayDiscountApplied: true })).not.toBe(baseKey);
  });

  it('invalidates the draft key whenever flight, slot, contact, add-on, route, or adventure changes', () => {
    const baseKey = buildWixCheckoutDraftKey(BASE_INPUTS);

    const mutations: Array<Partial<WixCheckoutDraftInputs>> = [
      { packageId: 'pkg-captain-90' },
      { selectedDate: '2026-11-16' },
      { slotId: 'slot-11-00' },
      { slotId: undefined },
      { pilotName: 'Dana Levy' },
      { pilotEmail: 'dana@example.test' },
      { pilotPhone: '050-111-2222' },
      { notes: 'Night landing at LLBG' },
      { addonIds: ['addon-cold-dark'] },
      { requestedRouteId: 'world-trio-asia' },
      { selectedAdventureId: 'adv-paro' },
    ];

    for (const override of mutations) {
      expect(buildWixCheckoutDraftKey({ ...BASE_INPUTS, ...override })).not.toBe(baseKey);
    }
  });

  it('treats omitted optional fields consistently with their empty/zero defaults', () => {
    const minimalKey = buildWixCheckoutDraftKey({
      packageId: 'pkg-captain-60',
      selectedDate: '2026-11-15',
      slotId: undefined,
      pilotName: 'Avi',
      pilotEmail: 'avi@example.test',
      pilotPhone: '0547773074',
      notes: '',
      birthdayValue: '',
    });
    const explicitDefaultsKey = buildWixCheckoutDraftKey({
      packageId: 'pkg-captain-60',
      selectedDate: '2026-11-15',
      slotId: '',
      pilotName: 'Avi',
      pilotEmail: 'avi@example.test',
      pilotPhone: '0547773074',
      notes: '',
      birthdayValue: '',
      birthdayDiscountApplied: false,
      loyaltyRedeemIls: 0,
      loyaltyUpgradeId: '',
      addonIds: [],
      requestedRouteId: '',
      selectedAdventureId: '',
    });

    expect(minimalKey).toBe(explicitDefaultsKey);
  });
});

describe('buildWixMissionNotes and appendWixMissionSummaryToNote', () => {
  const addons = [
    { id: 'addon-cold-dark', name: 'Cold & Dark Startup' },
    { id: 'addon-extra-seat', name: 'Extra Observer Seat' },
  ] as const;

  it('formats pilot notes, requested route, adventure, and add-ons (including promo duration label and unknown addon fallback)', () => {
    const note = buildWixMissionNotes(
      '  Prefers manual landing  ',
      ['addon-cold-dark', 'addon-custom'],
      { id: 'alps-trio', airports: [{ icao: 'LLBG' }, { icao: 'LOWI' }] },
      addons,
      90,
      { id: 'adv-kai-tak', title: 'Kai Tak Checkerboard' }
    );

    expect(note).toBe(
      'Prefers manual landing | Requested route: alps-trio (LLBG-LOWI) | Adventure: adv-kai-tak (Kai Tak Checkerboard) | Promo Upgrade (90m) Add-ons: Cold & Dark Startup, addon-custom'
    );
  });

  it('omits empty sections and handles routes/adventures without ICAOs or titles', () => {
    expect(buildWixMissionNotes('   ')).toBe('');

    const compact = buildWixMissionNotes(
      '',
      ['addon-extra-seat'],
      { id: 'custom-route' },
      addons,
      undefined,
      { id: 'adv-bare' }
    );
    expect(compact).toBe('Requested route: custom-route | Adventure: adv-bare | Add-ons: Extra Observer Seat');
  });

  it('appends mission summary and pilot note to a base cart note and returns null when empty', () => {
    expect(appendWixMissionSummaryToNote(null)).toBeNull();
    expect(appendWixMissionSummaryToNote('   ', [], undefined, undefined, undefined, '   ')).toBeNull();

    const combined = appendWixMissionSummaryToNote(
      '  Consent confirmed  ',
      ['addon-cold-dark'],
      { id: 'trio', airports: [{ icao: 'VQPR' }] },
      addons,
      undefined,
      '  Bring headset  ',
      { id: 'adv-1', title: 'Paro Approach' }
    );

    expect(combined).toBe(
      'Consent confirmed | Requested route: trio (VQPR) | Adventure: adv-1 (Paro Approach) | Add-ons: Cold & Dark Startup | Pilot note: Bring headset'
    );
  });

  it('truncates combined Wix cart notes to WIX_CART_NOTE_MAX_LENGTH (1000 chars)', () => {
    const longBase = 'A'.repeat(900);
    const longPilotNotes = 'B'.repeat(400);
    const result = appendWixMissionSummaryToNote(longBase, ['addon-cold-dark'], undefined, addons, undefined, longPilotNotes);

    expect(result).not.toBeNull();
    expect(result!.length).toBe(WIX_CART_NOTE_MAX_LENGTH);
    expect(result!.startsWith('A'.repeat(900))).toBe(true);
  });
});

describe('pickActiveWixCheckoutDraft and presentManifestWithDraft', () => {
  const key = buildWixCheckoutDraftKey(BASE_INPUTS);
  const draft: WixCheckoutDraftState = {
    inputKey: key,
    cartId: 'cart-123',
    totalIls: 740,
    codeKind: 'coupon',
    couponId: 'cpn-1',
    couponCode: 'CREW150',
    couponDiscountIls: 150,
  };

  it('reuses the draft only when its inputKey matches the current inputs key', () => {
    expect(pickActiveWixCheckoutDraft(draft, key)).toBe(draft);
    expect(pickActiveWixCheckoutDraft(null, key)).toBeNull();

    const changedUpgradeKey = buildWixCheckoutDraftKey({ ...BASE_INPUTS, loyaltyUpgradeId: 'upgrade-offpeak-30' });
    expect(pickActiveWixCheckoutDraft(draft, changedUpgradeKey)).toBeNull();

    const changedBirthdayKey = buildWixCheckoutDraftKey({ ...BASE_INPUTS, birthdayDiscountApplied: true });
    expect(pickActiveWixCheckoutDraft(draft, changedBirthdayKey)).toBeNull();
  });

  it('overrides only the displayed totalIls when an active draft exists without mutating the manifest', () => {
    expect(presentManifestWithDraft(BASE_MANIFEST, null)).toEqual({
      displayManifest: BASE_MANIFEST,
      displayTotalAmount: 890,
    });

    const presented = presentManifestWithDraft(BASE_MANIFEST, draft);
    expect(presented.displayTotalAmount).toBe(740);
    expect(presented.displayManifest.totalIls).toBe(740);
    expect(presented.displayManifest.subtotalIls).toBe(BASE_MANIFEST.subtotalIls);
    expect(BASE_MANIFEST.totalIls).toBe(890);
  });
});
