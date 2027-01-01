import 'server-only';

import { parseLedgerNoteTag } from './gift-certificate-codec';
import { sendWixGiftCardEmail } from './gift-cards-v1';
import { getManagedWixAppCredentials } from './managed-app-auth';
import { queryPromoLedgerItemsPaginated, upsertPromoLedgerEntry } from './promo-traceability-ledger';

const SWEEP_LOOKBACK_DAYS = 14;
const SWEEP_MAX_RETRIES_PER_RUN = 10;
const SWEEP_PAGE_LIMIT = 100;
const SWEEP_MAX_PAGES = 5;

interface LoyaltyEmailRetrySweepResult {
  inspectedCount: number;
  retriedCount: number;
  failedCount: number;
  skippedCount: number;
  hasMore: boolean;
}

const isDeliveredNote = (notes: string): boolean =>
  parseLedgerNoteTag(notes, 'emailSent') === '1' || parseLedgerNoteTag(notes, 'wixEmailSent') === '1';

const strField = (data: Record<string, unknown>, key: string): string =>
  typeof data[key] === 'string' ? data[key].trim() : '';

/**
 * Retries native Wix Gift Card email delivery for recent (<= 14d) `WINGMAN_REFERRAL` / `PAYOUT_SENT`
 * and `GIFT_CARD` / `ISSUED` ledger rows stamped with `emailFailedAt:*` and lacking a delivery flag.
 * Never logs raw codes or recipient email addresses.
 */
export async function runLoyaltyEmailRetrySweep(now: Date = new Date()): Promise<LoyaltyEmailRetrySweepResult> {
  if (!getManagedWixAppCredentials()) {
    return { inspectedCount: 0, retriedCount: 0, failedCount: 0, skippedCount: 0, hasMore: false };
  }
  const sinceIso = `${new Date(now.getTime() - SWEEP_LOOKBACK_DAYS * 86_400_000).toISOString().slice(0, 10)}T00:00:00.000Z`;
  const [wingmanRows, giftCardRows] = await Promise.all([
    queryPromoLedgerItemsPaginated(
      { instrumentKind: { $eq: 'WINGMAN_REFERRAL' }, status: { $eq: 'PAYOUT_SENT' }, settledAt: { $gte: { $date: sinceIso } } },
      { limit: SWEEP_PAGE_LIMIT, maxPages: SWEEP_MAX_PAGES, strict: true }
    ),
    queryPromoLedgerItemsPaginated(
      { instrumentKind: { $eq: 'GIFT_CARD' }, status: { $eq: 'ISSUED' }, claimedAt: { $gte: { $date: sinceIso } } },
      { limit: SWEEP_PAGE_LIMIT, maxPages: SWEEP_MAX_PAGES, strict: true }
    ),
  ]);

  let inspectedCount = 0;
  let retriedCount = 0;
  let failedCount = 0;
  let skippedCount = 0;
  let hasMore = false;

  const candidates = [
    ...wingmanRows.map((row) => ({
      row,
      kind: 'WINGMAN_REFERRAL' as const,
      status: 'PAYOUT_SENT' as const,
      giftCardId: strField(row.data, 'payoutGiftCardId'),
      email: strField(row.data, 'referrerEmail'),
    })),
    ...giftCardRows.map((row) => ({
      row,
      kind: 'GIFT_CARD' as const,
      status: 'ISSUED' as const,
      giftCardId: parseLedgerNoteTag(strField(row.data, 'notes'), 'giftCardId') ?? '',
      email: strField(row.data, 'customerEmail'),
    })),
  ];

  for (const item of candidates) {
    const notes = strField(item.row.data, 'notes');
    if (!parseLedgerNoteTag(notes, 'emailFailedAt') || isDeliveredNote(notes)) continue;
    if (retriedCount + failedCount >= SWEEP_MAX_RETRIES_PER_RUN) {
      hasMore = true;
      break;
    }
    inspectedCount += 1;
    if (!item.giftCardId || !item.email) {
      skippedCount += 1;
      continue;
    }
    const delivered = await sendWixGiftCardEmail(item.giftCardId, item.email).catch(() => false);
    if (delivered) {
      await upsertPromoLedgerEntry({
        existingItem: item.row,
        instrumentKind: item.kind,
        status: item.status,
        notes: 'wixEmailSent:1',
      });
      retriedCount += 1;
    } else {
      console.error('Loyalty email retry sweep failed', { ledgerId: item.row.id, kind: item.kind });
      failedCount += 1;
    }
  }

  return { inspectedCount, retriedCount, failedCount, skippedCount, hasMore };
}
