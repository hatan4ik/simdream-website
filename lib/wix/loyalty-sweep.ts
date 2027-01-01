import 'server-only';

import { parseLedgerNoteTag } from './gift-certificate-codec';
import { queryWixCouponsByCodes } from './gift-certificate-coupons';
import { queryWixGiftCardsByIds, sendWixGiftCardEmail } from './gift-cards-v1';
import { getManagedWixAppCredentials } from './managed-app-auth';
import { queryPromoLedgerItemsPaginated, upsertPromoLedgerEntry } from './promo-traceability-ledger';

const SWEEP_LOOKBACK_DAYS = 14;
const SWEEP_RECONCILE_WINGMAN_DAYS = 90;
const SWEEP_MISSING_COUPON_GRACE_MS = 10 * 60_000;
const SWEEP_MAX_RETRIES_PER_RUN = 10;
const SWEEP_PAGE_LIMIT = 100;
const SWEEP_MAX_PAGES = 5;

interface LedgerReconciliationSummary {
  inspectedCount: number;
  updatedCount: number;
  skippedCount: number;
  failedCount: number;
}

interface LoyaltyEmailRetrySweepResult {
  inspectedCount: number;
  retriedCount: number;
  failedCount: number;
  skippedCount: number;
  hasMore: boolean;
  reconciliation: LedgerReconciliationSummary;
}

const isDeliveredNote = (notes: string): boolean =>
  parseLedgerNoteTag(notes, 'emailSent') === '1' || parseLedgerNoteTag(notes, 'wixEmailSent') === '1';

const strField = (data: Record<string, unknown>, key: string): string =>
  typeof data[key] === 'string' ? data[key].trim() : '';

const dateFieldMs = (value: unknown): number => {
  if (typeof value === 'string') return Date.parse(value);
  if (value && typeof value === 'object' && '$date' in value && typeof (value as { $date?: unknown }).$date === 'string') {
    return Date.parse((value as { $date: string }).$date);
  }
  return NaN;
};

/**
 * One-way reconciliation from live Wix Coupons V2 & Gift Cards V1 into `PromoAndReferralLedger`.
 * Never deletes audit rows, never mutates live Wix coupons/cards, and preserves `PAYOUT_SENT` on
 * `WINGMAN_REFERRAL` rows so settlement never double-issues a second Gift Card.
 */
async function reconcileLedgerStatuses(now: Date): Promise<LedgerReconciliationSummary> {
  const summary: LedgerReconciliationSummary = { inspectedCount: 0, updatedCount: 0, skippedCount: 0, failedCount: 0 };
  const nowMs = now.getTime();
  const nowIso = now.toISOString();
  const wingmanSinceIso = `${new Date(nowMs - SWEEP_RECONCILE_WINGMAN_DAYS * 86_400_000).toISOString().slice(0, 10)}T00:00:00.000Z`;

  const [certRows, loyaltyRows, gcIssuedRows, wmSettledRows] = await Promise.all([
    queryPromoLedgerItemsPaginated({ instrumentKind: { $eq: 'GIFT_CERTIFICATE' }, status: { $eq: 'ISSUED' } }, { limit: SWEEP_PAGE_LIMIT, maxPages: SWEEP_MAX_PAGES, strict: true }),
    queryPromoLedgerItemsPaginated({ instrumentKind: { $eq: 'LOYALTY_VOUCHER' }, status: { $eq: 'ISSUED' } }, { limit: SWEEP_PAGE_LIMIT, maxPages: SWEEP_MAX_PAGES, strict: true }),
    queryPromoLedgerItemsPaginated({ instrumentKind: { $eq: 'GIFT_CARD' }, status: { $eq: 'ISSUED' } }, { limit: SWEEP_PAGE_LIMIT, maxPages: SWEEP_MAX_PAGES, strict: true }),
    queryPromoLedgerItemsPaginated({ instrumentKind: { $eq: 'WINGMAN_REFERRAL' }, status: { $eq: 'PAYOUT_SENT' }, settledAt: { $gte: { $date: wingmanSinceIso } } }, { limit: SWEEP_PAGE_LIMIT, maxPages: SWEEP_MAX_PAGES, strict: true }),
  ]);

  const couponRows = [
    ...certRows.map((row) => ({ row, kind: 'GIFT_CERTIFICATE' as const })),
    ...loyaltyRows.map((row) => ({ row, kind: 'LOYALTY_VOUCHER' as const })),
  ];
  const codes = couponRows.map((c) => strField(c.row.data, 'code')).filter(Boolean);
  if (codes.length > 0) {
    try {
      const liveCoupons = await queryWixCouponsByCodes(codes);
      for (const { row, kind } of couponRows) {
        const code = strField(row.data, 'code').toUpperCase();
        if (!code) { summary.skippedCount += 1; continue; }
        summary.inspectedCount += 1;
        const live = liveCoupons.get(code);
        if (!live) {
          const claimedMs = dateFieldMs(row.data.claimedAt ?? row.data._createdDate);
          if (!Number.isFinite(claimedMs) || nowMs - claimedMs < SWEEP_MISSING_COUPON_GRACE_MS) {
            summary.skippedCount += 1;
            continue;
          }
          const ok = await upsertPromoLedgerEntry({ existingItem: row, instrumentKind: kind, status: 'REVERSED', reversedAt: nowIso, notes: 'reconciledBySweep:1;reason:coupon_missing' });
          if (ok) summary.updatedCount += 1; else summary.failedCount += 1;
          continue;
        }
        if (live.numberOfUsages > 0 && (live.usageLimit === undefined || live.numberOfUsages >= live.usageLimit)) {
          const ok = await upsertPromoLedgerEntry({ existingItem: row, instrumentKind: kind, status: 'REDEEMED', redeemedAt: nowIso, notes: 'reconciledBySweep:1;reason:coupon_used' });
          if (ok) summary.updatedCount += 1; else summary.failedCount += 1;
        } else if (!live.active || live.expired) {
          const reason = live.expired ? 'coupon_expired' : 'coupon_inactive';
          const ok = await upsertPromoLedgerEntry({ existingItem: row, instrumentKind: kind, status: 'REVERSED', reversedAt: nowIso, notes: `reconciledBySweep:1;reason:${reason}` });
          if (ok) summary.updatedCount += 1; else summary.failedCount += 1;
        }
      }
    } catch (error) {
      console.warn('Loyalty sweep coupon reconciliation failed', error instanceof Error ? error.name : 'unknown');
      summary.failedCount += 1;
    }
  }

  const cardRows = [
    ...gcIssuedRows.map((row) => ({ row, kind: 'GIFT_CARD' as const, giftCardId: parseLedgerNoteTag(strField(row.data, 'notes'), 'giftCardId') ?? '' })),
    ...wmSettledRows.map((row) => ({ row, kind: 'WINGMAN_REFERRAL' as const, giftCardId: strField(row.data, 'payoutGiftCardId') })),
  ];
  const cardIds = cardRows.map((c) => c.giftCardId).filter(Boolean);
  if (cardIds.length > 0) {
    try {
      const liveCards = await queryWixGiftCardsByIds(cardIds, undefined, { strict: true });
      const byId = new Map(liveCards.map((c) => [(c.id ?? c._id ?? '').trim(), c]));
      for (const { row, kind, giftCardId } of cardRows) {
        if (!giftCardId) { summary.skippedCount += 1; continue; }
        summary.inspectedCount += 1;
        const card = byId.get(giftCardId);
        if (!card) { summary.skippedCount += 1; continue; }
        const disabled = Boolean(card.disabledDate);
        const balance = Number(card.balance?.amount ?? NaN);
        if (kind === 'WINGMAN_REFERRAL') {
          if (disabled && parseLedgerNoteTag(strField(row.data, 'notes'), 'giftCardDisabled') !== '1') {
            const ok = await upsertPromoLedgerEntry({ existingItem: row, instrumentKind: kind, status: 'PAYOUT_SENT', notes: 'giftCardDisabled:1' });
            if (ok) summary.updatedCount += 1; else summary.failedCount += 1;
          }
          continue;
        }
        if (disabled) {
          const ok = await upsertPromoLedgerEntry({ existingItem: row, instrumentKind: kind, status: 'REVERSED', reversedAt: nowIso, notes: 'reconciledBySweep:1;giftCardDisabled:1' });
          if (ok) summary.updatedCount += 1; else summary.failedCount += 1;
        } else if (Number.isFinite(balance) && balance <= 0) {
          const ok = await upsertPromoLedgerEntry({ existingItem: row, instrumentKind: kind, status: 'REDEEMED', redeemedAt: nowIso, notes: 'reconciledBySweep:1;reason:balance_zero' });
          if (ok) summary.updatedCount += 1; else summary.failedCount += 1;
        }
      }
    } catch (error) {
      console.warn('Loyalty sweep gift card reconciliation failed', error instanceof Error ? error.name : 'unknown');
      summary.failedCount += 1;
    }
  }

  return summary;
}

/**
 * Retries native Wix Gift Card email delivery for recent (<= 14d) `WINGMAN_REFERRAL` / `PAYOUT_SENT`
 * and `GIFT_CARD` / `ISSUED` ledger rows stamped with `emailFailedAt:*` and lacking a delivery flag,
 * then runs one-way live Wix -> `PromoAndReferralLedger` status reconciliation.
 * Never logs raw codes or recipient email addresses.
 */
export async function runLoyaltyEmailRetrySweep(now: Date = new Date()): Promise<LoyaltyEmailRetrySweepResult> {
  const emptyReconciliation: LedgerReconciliationSummary = { inspectedCount: 0, updatedCount: 0, skippedCount: 0, failedCount: 0 };
  if (!getManagedWixAppCredentials()) {
    return { inspectedCount: 0, retriedCount: 0, failedCount: 0, skippedCount: 0, hasMore: false, reconciliation: emptyReconciliation };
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

  const reconciliation = await reconcileLedgerStatuses(now);
  return { inspectedCount, retriedCount, failedCount, skippedCount, hasMore, reconciliation };
}
