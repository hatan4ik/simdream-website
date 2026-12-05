import { describe, expect, it, vi } from 'vitest';

const wix = vi.hoisted(() => ({ fetchWithAuth: vi.fn() }));
vi.mock('@/lib/wix/member-client', () => ({
  getWixMemberClient: () => ({ fetchWithAuth: wix.fetchWithAuth }),
  wixMemberOAuthStorageKey: () => 'oauth-key',
}));

import {
  appendWixMissionSummaryToNote,
  buildWixCheckoutDraftKey,
  buildWixConsentNote,
  buildWixMissionNotes,
  recordNoteOnWixDraft,
} from '@/lib/booking/client';
import { setWixCartNote } from '@/lib/wix/cart-note';

/**
 * Wix-hosted checkout: the consent stamp and the birthday day and month travel in the visitor-owned cart's
 * `note` (Cart V2 Update Cart: PATCH /ecom/v2/carts/{cart.id}, `note` at most 1000 characters). No server of ours
 * sees that booking, so this call is the only durable record, and a failure must stop the checkout.
 */
const CART_ID = '3f9b2c71-6d4e-4a8b-9e52-7c1d0a8f4b63';
const draft = { inputKey: 'k', cartId: CART_ID, totalIls: 690 };

describe('setWixCartNote', () => {
  it('PATCHes only the note of the cart, with the cart id in the URL and in the body', async () => {
    const fetchWithAuth = vi.fn(async () => new Response('{}', { status: 200 }));

    await setWixCartNote({ fetchWithAuth }, CART_ID, 'consent stamp', 'failed');

    expect(fetchWithAuth).toHaveBeenCalledTimes(1);
    const [url, init] = fetchWithAuth.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe(`https://www.wixapis.com/ecom/v2/carts/${CART_ID}`);
    expect(init.method).toBe('PATCH');
    expect(JSON.parse(String(init.body))).toEqual({ cart: { id: CART_ID, note: 'consent stamp' } });
  });

  it('throws the caller-supplied localized message when Wix refuses, so nothing proceeds to payment', async () => {
    const fetchWithAuth = vi.fn(async () => new Response('{}', { status: 403 }));
    await expect(setWixCartNote({ fetchWithAuth }, CART_ID, 'x', 'Payment could not start.')).rejects.toThrow('Payment could not start.');
  });
});

describe('recordNoteOnWixDraft', () => {
  it('writes the note to the draft cart through the visitor session', async () => {
    wix.fetchWithAuth.mockResolvedValueOnce(new Response('{}', { status: 200 }));
    await recordNoteOnWixDraft(draft, 'stamp', 'failed');
    const [url, init] = wix.fetchWithAuth.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toContain(CART_ID);
    expect(JSON.parse(String(init.body)).cart.note).toBe('stamp');
  });

  it('propagates the failure', async () => {
    wix.fetchWithAuth.mockResolvedValueOnce(new Response('{}', { status: 500 }));
    await expect(recordNoteOnWixDraft(draft, 'stamp', 'Could not start.')).rejects.toThrow('Could not start.');
  });
});

describe('Wix checkout draft key, consent note, and mission summary formatting', () => {
  const baseDraftKeyInput = {
    packageId: 'pkg-captain-60',
    selectedDate: '2026-12-10',
    slotId: 'slot-1000',
    pilotName: 'Avi',
    pilotEmail: 'avi@example.com',
    pilotPhone: '+972501234567',
    notes: '',
    birthdayValue: '',
  };

  it('flows adventure intent into Wix draft key, booking notes, and cart note', () => {
    expect(buildWixCheckoutDraftKey({ ...baseDraftKeyInput, selectedAdventureId: 'adv-dead-sea' })).not.toBe(
      buildWixCheckoutDraftKey(baseDraftKeyInput)
    );
    expect(
      buildWixMissionNotes('Window seat', [], undefined, [], undefined, {
        id: 'adv-dead-sea',
        title: 'Dead Sea Low Pass',
      })
    ).toBe('Window seat | Adventure: adv-dead-sea (Dead Sea Low Pass)');
    expect(
      appendWixMissionSummaryToNote('Consent ok', [], undefined, [], undefined, undefined, {
        id: 'adv-dead-sea',
        title: 'Dead Sea Low Pass',
      })
    ).toBe('Consent ok | Adventure: adv-dead-sea (Dead Sea Low Pass)');
  });

  it('invalidates unpaid cart key when birthdayDiscountApplied flips', () => {
    const withBirthday = { ...baseDraftKeyInput, birthdayValue: '1990-12-20' };
    expect(buildWixCheckoutDraftKey({ ...withBirthday, birthdayDiscountApplied: false })).not.toBe(
      buildWixCheckoutDraftKey({ ...withBirthday, birthdayDiscountApplied: true })
    );
  });

  it('reflects birthdayDiscountApplied accurately in buildWixConsentNote', () => {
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

  it('preserves mission add-ons and requested route ahead of long pilot notes within 1000 characters', () => {
    const longPilotNote = 'A'.repeat(900);
    const result = appendWixMissionSummaryToNote(
      'Consent ok',
      ['addon-classical-eu'],
      { id: 'route-israel-home-skies', airports: [{ icao: 'LLBG' }, { icao: 'LLHA' }] },
      [{ id: 'addon-classical-eu', name: 'Classical Europe Trio' }],
      90,
      longPilotNote
    );
    expect(result).toBeTruthy();
    expect(result!.length).toBeLessThanOrEqual(1000);
    expect(result).toContain('Requested route: route-israel-home-skies');
    expect(result).toContain('Promo Upgrade (90m) Add-ons: Classical Europe Trio');
    expect(result!.indexOf('Requested route:')).toBeLessThan(result!.indexOf('Pilot note:'));
  });
});
