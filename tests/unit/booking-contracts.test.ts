import assert from 'node:assert/strict';
import { test } from 'vitest';
import { calculateMissionManifest } from '@/lib/scheduler/mission-calculator';
import { getReservedMinutesForFlight, canTileIntervalZeroWaste } from '@/lib/scheduler/kantorovich-engine';
import { voucherCheckoutSchema } from '@/lib/validation';
import { CONSENT_VERSION, LEGAL_DOCUMENT_VERSION } from '@/lib/legal/versions';

test('mission pricing and end time are calculated from server-owned package and add-on data', () => {
  const manifest = calculateMissionManifest({
    pkg: { title: "Captain's Command Flight (60m)", durationMinutes: 60, priceIls: 690 },
    slot: { startTime: '18:00', endTime: '19:30', isPrimeTime: true, maxAvailableMinutes: 120 },
    selectedAddonIds: ['weather', 'guest'],
    availableAddons: [
      { id: 'weather', name: 'Weather', description: '', priceIls: 250, durationMinutes: 15, icon: 'CloudLightning' },
      { id: 'guest', name: 'Extra Cockpit Guest', description: '', priceIls: 120, durationMinutes: 0, icon: 'Users' },
    ],
  });

  assert.equal(manifest.cleanPackageTitle, "Captain's Command Flight");
  assert.equal(manifest.totalDurationMinutes, 75);
  assert.equal(manifest.effectiveEndTime, '19:15');
  assert.equal(manifest.subtotalIls, 1060);
  assert.equal(manifest.totalIls, 1060);
});

test('reserved scheduling capacity includes the mandatory and package-specific turnaround buffer', () => {
  assert.equal(getReservedMinutesForFlight(20), 45);
  assert.equal(getReservedMinutesForFlight(45), 60);
  assert.equal(getReservedMinutesForFlight(60), 75);
  assert.equal(getReservedMinutesForFlight(90), 105);
  assert.equal(getReservedMinutesForFlight(120), 150);
  assert.equal(canTileIntervalZeroWaste(150, true), true);
  assert.equal(canTileIntervalZeroWaste(30, false), false);
});

test('checkout accepts only the server-priced voucher command shape with consent', () => {
  const parsed = voucherCheckoutSchema.safeParse({
    kind: 'voucher',
    amountIls: 500,
    recipientName: 'Gift Pilot',
    recipientEmail: 'pilot@example.com',
    senderName: 'Gift Sender',
    senderEmail: 'sender@example.com',
    senderPhone: '+972555071307',
    consent: {
      rulesAccepted: true,
      legalVersion: LEGAL_DOCUMENT_VERSION,
      consentVersion: CONSENT_VERSION,
      language: 'en',
      acceptedAt: '2026-12-10T18:00:00.000Z',
    },
    totalIls: 1,
    discountIls: 9999,
  });

  assert.equal(parsed.success, true);
  if (!parsed.success) return;
  assert.equal('totalIls' in parsed.data, false);
  assert.equal('discountIls' in parsed.data, false);
});
