import 'server-only';

import { z } from 'zod';
import { israelDateMinutes } from '@/lib/scheduler/israel-clock';
import { queryWixExtendedBookings } from './bookings-reader';
import { packageIdForWixService } from './catalog';
import {
  adjustWixLoyaltyPoints,
  formatTaggedLoyaltyDescription,
  type WixLoyaltyAccountSummary,
  type WixLoyaltyTransaction,
} from './loyalty';

/** Abandoned checkout holds expire after 20 minutes unless matched by a confirmed booking. */
export const LOYALTY_HOLD_TTL_MS = 20 * 60 * 1000;

const HOLD_DESCRIPTION_PATTERN =
  /^Crew Club checkout hold \(([a-zA-Z0-9_-]+) (\d{4}-\d{2}-\d{2})\) \[hold:([a-zA-Z0-9_-]+)\]$/;
const RESOLVED_TAG_PATTERN = /\[hold-(?:release|settled):([a-zA-Z0-9_-]+)\]/g;
const ROLLBACK_HOLD_TAG_PATTERN = /\[hold(?:-release)?:([a-zA-Z0-9_-]+)\]/g;

const confirmedBookingEntrySchema = z
  .object({
    booking: z
      .object({
        status: z.string().optional(),
        startDate: z.string().optional(),
        bookedEntity: z
          .object({
            slot: z.object({ serviceId: z.string().optional() }).loose().optional(),
          })
          .loose()
          .optional(),
      })
      .loose()
      .optional(),
  })
  .loose();

export interface ParsedLoyaltyHold {
  holdId: string;
  packageId: string;
  flightDate: string;
  amountIls: number;
}

export interface ReconcileLoyaltyHoldsResult {
  releasedCount: number;
  releasedIls: number;
  updatedBalanceIls: number;
}

/** Formats the canonical checkout hold ledger description parsed during reconciliation. */
export function formatLoyaltyHoldDescription(packageId: string, flightDate: string, holdId: string): string {
  return formatTaggedLoyaltyDescription(`Crew Club checkout hold (${packageId} ${flightDate})`, `[hold:${holdId}]`);
}

/** Parses a negative checkout hold transaction into its hold metadata, or null if unrelated. */
export function parseLoyaltyHoldTransaction(tx: WixLoyaltyTransaction): ParsedLoyaltyHold | null {
  if (!Number.isFinite(tx.amountIls) || tx.amountIls >= 0) return null;
  const match = HOLD_DESCRIPTION_PATTERN.exec(tx.description.trim());
  if (!match) return null;
  const [, packageId, flightDate, holdId] = match;
  if (!packageId || !flightDate || !holdId) return null;
  return {
    holdId,
    packageId,
    flightDate,
    amountIls: Math.abs(Math.round(tx.amountIls)),
  };
}

/** Collects every hold ID already released, settled, or rolled back in the ledger. */
export function extractResolvedHoldIds(transactions: readonly WixLoyaltyTransaction[]): Set<string> {
  const resolved = new Set<string>();
  for (const tx of transactions) {
    const desc = tx.description;
    if (!desc) continue;
    for (const match of desc.matchAll(RESOLVED_TAG_PATTERN)) {
      if (match[1]) resolved.add(match[1]);
    }
    if (/rollback/i.test(desc)) {
      for (const match of desc.matchAll(ROLLBACK_HOLD_TAG_PATTERN)) {
        if (match[1]) resolved.add(match[1]);
      }
    }
  }
  return resolved;
}

function startDateLowerBoundIso(oldestHoldDate: string): string {
  const utcMidnightMs = Date.parse(`${oldestHoldDate}T00:00:00.000Z`);
  if (!Number.isFinite(utcMidnightMs)) return `${oldestHoldDate}T00:00:00.000Z`;
  // Subtract 1 day so early-morning Israel-clock flights (UTC+2/+3) on `oldestHoldDate` are never excluded.
  return new Date(utcMidnightMs - 24 * 60 * 60 * 1000).toISOString();
}

async function fetchConfirmedPackageDatePairs(contactId: string, oldestHoldDate: string): Promise<Set<string>> {
  const { extendedBookings } = await queryWixExtendedBookings(
    {
      $and: [
        { 'booking.contactDetails.contactId': { $eq: contactId } },
        { 'booking.status': { $eq: 'CONFIRMED' } },
        { 'booking.startDate': { $gte: startDateLowerBoundIso(oldestHoldDate) } },
      ],
    },
    100,
    3
  );

  const pairs = new Set<string>();
  for (const rawEntry of extendedBookings) {
    const parsed = confirmedBookingEntrySchema.safeParse(rawEntry);
    const booking = parsed.success ? parsed.data.booking : undefined;
    if (!booking || booking.status?.toUpperCase() !== 'CONFIRMED') continue;
    const serviceId = booking.bookedEntity?.slot?.serviceId?.trim();
    const packageId = serviceId ? packageIdForWixService(serviceId) : null;
    const flightDate = booking.startDate ? israelDateMinutes(booking.startDate)?.date : null;
    if (packageId && flightDate) {
      pairs.add(`${packageId}|${flightDate}`);
    }
  }
  return pairs;
}

/**
 * Releases expired, unresolved checkout holds whose package + Israel flight date have no
 * confirmed booking for this contact. Makes zero upstream calls when no expired holds exist.
 */
export async function reconcileExpiredLoyaltyHolds(
  account: WixLoyaltyAccountSummary,
  now: Date = new Date()
): Promise<ReconcileLoyaltyHoldsResult> {
  const nowMs = now.getTime();
  const resolvedIds = extractResolvedHoldIds(account.transactions);
  const seenHoldIds = new Set<string>();
  const expiredHolds: ParsedLoyaltyHold[] = [];

  for (const tx of account.transactions) {
    const hold = parseLoyaltyHoldTransaction(tx);
    if (!hold || resolvedIds.has(hold.holdId) || seenHoldIds.has(hold.holdId)) continue;
    const createdMs = Date.parse(tx.createdAt);
    if (!Number.isFinite(createdMs) || nowMs - createdMs < LOYALTY_HOLD_TTL_MS) continue;
    seenHoldIds.add(hold.holdId);
    expiredHolds.push(hold);
  }

  if (expiredHolds.length === 0) {
    return {
      releasedCount: 0,
      releasedIls: 0,
      updatedBalanceIls: account.balanceIls,
    };
  }

  const oldestHoldDate = expiredHolds.map((hold) => hold.flightDate).sort()[0]!;
  const confirmedPairs = await fetchConfirmedPackageDatePairs(account.contactId, oldestHoldDate);

  let releasedCount = 0;
  let releasedIls = 0;
  let updatedBalanceIls = account.balanceIls;
  let currentRevision = account.revision;

  for (const hold of expiredHolds) {
    if (confirmedPairs.has(`${hold.packageId}|${hold.flightDate}`)) continue;
    const adjusted = await adjustWixLoyaltyPoints({
      accountId: account.accountId,
      amount: hold.amountIls,
      description: formatTaggedLoyaltyDescription(
        `Crew Club expired hold release (${hold.packageId} ${hold.flightDate})`,
        `[hold-release:${hold.holdId}]`
      ),
      idempotencyKey: `hold-release:${hold.holdId}`,
      ...(currentRevision !== undefined ? { revision: currentRevision } : {}),
    });
    releasedCount += 1;
    releasedIls += hold.amountIls;
    updatedBalanceIls = adjusted.newBalanceIls;
    if (adjusted.revision !== undefined) currentRevision = adjusted.revision;
  }

  return {
    releasedCount,
    releasedIls,
    updatedBalanceIls,
  };
}
