import 'server-only';

import { z } from 'zod';
import { SIMULATOR_PACKAGES } from '@/lib/catalog/flight-catalog';
import { cancelResponseBody } from '@/lib/http/timeouts';
import { israelDateMinutes } from '@/lib/scheduler/israel-clock';
import { decodeBase64Url, verifyPromotionClaimForSettlement } from './birthday-pricing-claim';
import { queryWixExtendedBookings } from './bookings-reader';
import { packageIdForWixService } from './catalog';
import {
  adjustWixLoyaltyPoints,
  formatTaggedLoyaltyDescription,
  getWixLoyaltyAccountByContactId,
  WixLoyaltyUpstreamError,
  type WixLoyaltyAccountSummary,
  type WixLoyaltyTransaction,
} from './loyalty';
import { fetchManagedWixApi, getManagedWixAppCredentials } from './managed-app-auth';

/** Abandoned checkout holds expire after 20 minutes unless matched by a confirmed booking. */
export const LOYALTY_HOLD_TTL_MS = 20 * 60 * 1000;

const LEGACY_HOLD_CLOCK_SKEW_MS = 60 * 1000;
const LEGACY_HOLD_MATCH_WINDOW_MS = LOYALTY_HOLD_TTL_MS + 10 * 60 * 1000;
const LOYALTY_ACCOUNTS_BASE_URL = 'https://www.wixapis.com/loyalty-accounts/v1/accounts';
const MINIMUM_CLAIM_SECRET_BYTES = 32;
const HOLD_DESCRIPTION_PATTERN =
  /^Crew Club checkout hold \(([a-zA-Z0-9_-]+) (\d{4}-\d{2}-\d{2})\) \[hold:([a-zA-Z0-9_-]+)\]$/;
const RESOLVED_TAG_PATTERN = /\[hold-(?:release|settled):([a-zA-Z0-9_-]+)\]/g;
const RELEASED_TAG_PATTERN = /\[hold-release:([a-zA-Z0-9_-]+)\]/g;
const ROLLBACK_HOLD_TAG_PATTERN = /\[hold(?:-release)?:([a-zA-Z0-9_-]+)\]/g;

const numericLike = z.union([z.number(), z.string()]);
const moneyLike = z.union([numericLike, z.object({ amount: numericLike.optional() }).loose()]);
const confirmedBookingEntrySchema = z.object({
  booking: z.object({
    status: z.string().optional(),
    startDate: z.string().optional(),
    createdDate: z.string().optional(),
    _createdDate: z.string().optional(),
    price: moneyLike.optional(),
    finalPrice: moneyLike.optional(),
    bookedAddOns: z.array(z.unknown()).optional(),
    bookedEntity: z.object({
      slot: z.object({ serviceId: z.string().optional() }).loose().optional(),
      planOrderId: z.string().optional(),
    }).loose().optional(),
    paymentDetails: z.object({
      state: z.string().optional(),
      planOrderId: z.string().optional(),
      wixPayDetails: z.object({ orderAmount: moneyLike.optional() }).loose().optional(),
      balance: z.object({ finalPrice: z.object({ amount: numericLike.optional() }).loose().optional() }).loose().optional(),
    }).loose().optional(),
    additionalFields: z.array(z.object({ id: z.string().optional(), _id: z.string().optional(), value: z.string().optional() }).loose()).optional(),
  }).loose().optional(),
}).loose();

interface ParsedLoyaltyHold { holdId: string; packageId: string; flightDate: string; amountIls: number; }
interface ReconcileLoyaltyHoldsResult { releasedCount: number; releasedIls: number; updatedBalanceIls: number; }
interface LegacyConfirmedBooking { createdMs: number | null; }
interface ConfirmedBookingsMatchState { confirmedHoldIds: Set<string>; legacyConfirmedByPair: Map<string, LegacyConfirmedBooking[]>; }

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

/** Collects hold IDs already released, rolled back, or (when `includeSettled` is true) settled in the ledger. */
export function extractResolvedHoldIds(
  transactions: readonly WixLoyaltyTransaction[],
  options?: { includeSettled?: boolean }
): Set<string> {
  const resolved = new Set<string>();
  const tagPattern = options?.includeSettled === false ? RELEASED_TAG_PATTERN : RESOLVED_TAG_PATTERN;
  for (const tx of transactions) {
    const desc = tx.description;
    if (!desc) continue;
    for (const match of desc.matchAll(tagPattern)) if (match[1]) resolved.add(match[1]);
    if (/rollback/i.test(desc)) {
      for (const match of desc.matchAll(ROLLBACK_HOLD_TAG_PATTERN)) if (match[1]) resolved.add(match[1]);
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

type ConfirmedBookingRecord = NonNullable<z.infer<typeof confirmedBookingEntrySchema>['booking']>;

type BookingPromotionClaimInspection =
  | { kind: 'loyalty'; holdId: string; upgradeId?: string }
  | { kind: 'non-loyalty' }
  | { kind: 'none' };

function inspectUnverifiedPromotionClaim(token: string): BookingPromotionClaimInspection {
  const [encodedPayload, encodedSig, ...rest] = token.trim().split('.');
  if (!encodedPayload || !encodedSig || rest.length > 0) return { kind: 'none' };
  const payloadBytes = decodeBase64Url(encodedPayload);
  if (!payloadBytes) return { kind: 'none' };
  try {
    const parsed = JSON.parse(new TextDecoder().decode(payloadBytes)) as {
      v?: unknown; k?: unknown; h?: unknown; u?: unknown; b?: unknown;
    };
    if (parsed.v !== 1) return { kind: 'none' };
    if (parsed.k === 'loyalty' && typeof parsed.h === 'string' && parsed.h.trim()) {
      const upgradeId = typeof parsed.u === 'string' && parsed.u.trim() ? parsed.u.trim() : undefined;
      return { kind: 'loyalty', holdId: parsed.h.trim(), ...(upgradeId ? { upgradeId } : {}) };
    }
    if (parsed.k === 'birthday' || (parsed.k === undefined && typeof parsed.b === 'string')) {
      return { kind: 'non-loyalty' };
    }
    return { kind: 'none' };
  } catch {
    return { kind: 'none' };
  }
}

async function inspectBookingPromotionClaim(
  fields: ConfirmedBookingRecord['additionalFields'],
  claimFieldId: string | undefined,
  claimSecret: string | undefined
): Promise<BookingPromotionClaimInspection> {
  if (!fields || fields.length === 0) return { kind: 'none' };
  const usableSecret =
    claimSecret && new TextEncoder().encode(claimSecret).byteLength >= MINIMUM_CLAIM_SECRET_BYTES ? claimSecret : undefined;
  let sawNonLoyalty = false;
  for (const field of fields) {
    const fid = (field.id ?? field._id ?? '').trim();
    if (claimFieldId && fid !== claimFieldId) continue;
    const rawValue = field.value?.trim();
    if (!rawValue) continue;
    if (usableSecret) {
      const verified = await verifyPromotionClaimForSettlement(rawValue, usableSecret);
      if (!verified) continue;
      if (verified.promoKind === 'loyalty' && verified.holdId?.trim()) {
        return { kind: 'loyalty', holdId: verified.holdId.trim(), ...(verified.upgradeId ? { upgradeId: verified.upgradeId } : {}) };
      }
      if (verified.promoKind !== 'loyalty') sawNonLoyalty = true;
      continue;
    }
    const inspected = inspectUnverifiedPromotionClaim(rawValue);
    if (inspected.kind === 'loyalty') return inspected;
    if (inspected.kind === 'non-loyalty') sawNonLoyalty = true;
  }
  return sawNonLoyalty ? { kind: 'non-loyalty' } : { kind: 'none' };
}

function parseNonNegativeMoney(value: z.infer<typeof moneyLike> | undefined): number | undefined {
  if (value === undefined) return undefined;
  const raw = typeof value === 'object' ? value.amount : value;
  const num = typeof raw === 'number' ? raw : typeof raw === 'string' && raw.trim() ? Number(raw) : NaN;
  return Number.isFinite(num) && num >= 0 ? Math.round(num) : undefined;
}

function resolveBookingPaidPriceIls(booking: ConfirmedBookingRecord): number | undefined {
  return (
    parseNonNegativeMoney(booking.paymentDetails?.balance?.finalPrice) ??
    parseNonNegativeMoney(booking.paymentDetails?.wixPayDetails?.orderAmount) ??
    parseNonNegativeMoney(booking.finalPrice) ??
    parseNonNegativeMoney(booking.price)
  );
}

function isPlanPaidBooking(booking: ConfirmedBookingRecord): boolean {
  return Boolean(
    booking.bookedEntity?.planOrderId?.trim() ||
      booking.paymentDetails?.planOrderId?.trim() ||
      booking.paymentDetails?.state?.trim().toUpperCase() === 'PAID_WITH_PLAN'
  );
}

function parseOptionalTimestampMs(value: string | undefined): number | null {
  const trimmed = value?.trim();
  if (!trimmed) return null;
  const ms = Date.parse(trimmed);
  return Number.isFinite(ms) ? ms : null;
}

async function fetchConfirmedBookingsMatchState(
  contactId: string,
  oldestHoldDate: string
): Promise<ConfirmedBookingsMatchState> {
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

  const claimFieldId = process.env.WIX_BIRTHDAY_CLAIM_FIELD_ID?.trim() || undefined;
  const claimSecret = process.env.WIX_BIRTHDAY_CLAIM_SECRET?.trim() || undefined;
  const confirmedHoldIds = new Set<string>();
  const legacyConfirmedByPair = new Map<string, LegacyConfirmedBooking[]>();

  for (const rawEntry of extendedBookings) {
    const parsed = confirmedBookingEntrySchema.safeParse(rawEntry);
    const booking = parsed.success ? parsed.data.booking : undefined;
    if (!booking || booking.status?.toUpperCase() !== 'CONFIRMED') continue;

    const serviceId = booking.bookedEntity?.slot?.serviceId?.trim();
    const packageId = serviceId ? packageIdForWixService(serviceId) : null;
    const pkg = packageId ? SIMULATOR_PACKAGES.find((candidate) => candidate.id === packageId) : undefined;
    const paidPriceIls = resolveBookingPaidPriceIls(booking);
    const fullBasePriceIls = pkg ? (pkg.primeTimePriceIls ?? pkg.priceIls) : undefined;

    const claim = await inspectBookingPromotionClaim(booking.additionalFields, claimFieldId, claimSecret);
    if (claim.kind === 'loyalty') {
      const discountNotApplied =
        !claim.upgradeId &&
        !(booking.bookedAddOns && booking.bookedAddOns.length > 0) &&
        paidPriceIls !== undefined &&
        pkg !== undefined &&
        (paidPriceIls === pkg.priceIls || paidPriceIls === fullBasePriceIls);
      if (!discountNotApplied) confirmedHoldIds.add(claim.holdId);
      continue;
    }
    if (claim.kind === 'non-loyalty' || isPlanPaidBooking(booking)) {
      continue;
    }
    if (paidPriceIls !== undefined && pkg && paidPriceIls >= pkg.priceIls) {
      continue;
    }

    const flightDate = booking.startDate ? israelDateMinutes(booking.startDate)?.date : null;
    if (packageId && flightDate) {
      const pairKey = `${packageId}|${flightDate}`;
      const createdMs =
        parseOptionalTimestampMs(booking.createdDate) ?? parseOptionalTimestampMs(booking._createdDate);
      const list = legacyConfirmedByPair.get(pairKey);
      if (list) list.push({ createdMs });
      else legacyConfirmedByPair.set(pairKey, [{ createdMs }]);
    }
  }
  return { confirmedHoldIds, legacyConfirmedByPair };
}

/**
 * Resolves the Wix Loyalty account `revision` upfront when `accounts/query` omitted it,
 * so callers can enforce `requireRevision: true` without fetching a post-decision revision.
 */
export async function ensureWixLoyaltyAccountRevision(
  accountId: string,
  existingRevision?: string
): Promise<string | undefined> {
  const trimmed = existingRevision?.trim();
  if (trimmed) return trimmed;
  const trimmedAccountId = accountId.trim();
  if (!trimmedAccountId) return undefined;
  const response = await fetchManagedWixApi(
    `${LOYALTY_ACCOUNTS_BASE_URL}/${encodeURIComponent(trimmedAccountId)}`,
    {
      method: 'GET',
      readOnly: true,
      onError: (status, message) => new WixLoyaltyUpstreamError(message, status),
    }
  );
  if (!response.ok) {
    await cancelResponseBody(response);
    throw new WixLoyaltyUpstreamError(
      `Wix Loyalty account revision lookup returned HTTP ${response.status}.`,
      response.status
    );
  }
  try {
    const raw = (await response.json()) as {
      account?: { revision?: number | string };
      revision?: number | string;
    };
    const rev = raw.account?.revision ?? raw.revision;
    return rev !== undefined && String(rev).trim() ? String(rev).trim() : undefined;
  } catch {
    return undefined;
  }
}

/**
 * Releases expired, unresolved checkout holds that are not matched by a confirmed booking's
 * signed loyalty claim `holdId` (primary) or an unallocated legacy confirmed booking on the
 * same package + Israel flight date created within the hold's checkout window (excluding
 * non-loyalty/Birthday and plan-paid bookings). Makes zero upstream calls when no expired holds exist.
 */
export async function reconcileExpiredLoyaltyHolds(
  account: WixLoyaltyAccountSummary,
  now: Date = new Date()
): Promise<ReconcileLoyaltyHoldsResult> {
  const nowMs = now.getTime();
  const resolvedIds = extractResolvedHoldIds(account.transactions);
  const seenHoldIds = new Set<string>();
  const expiredHolds: Array<{ hold: ParsedLoyaltyHold; createdMs: number }> = [];

  for (const tx of account.transactions) {
    const hold = parseLoyaltyHoldTransaction(tx);
    if (!hold || resolvedIds.has(hold.holdId) || seenHoldIds.has(hold.holdId)) continue;
    const createdMs = Date.parse(tx.createdAt);
    if (!Number.isFinite(createdMs) || nowMs - createdMs < LOYALTY_HOLD_TTL_MS) continue;
    seenHoldIds.add(hold.holdId);
    expiredHolds.push({ hold, createdMs });
  }

  if (expiredHolds.length === 0) {
    return { releasedCount: 0, releasedIls: 0, updatedBalanceIls: account.balanceIls };
  }

  // Evaluate newest holds first so legacy pair fallback claims only the single newest hold per confirmed booking.
  expiredHolds.sort((a, b) => b.createdMs - a.createdMs);

  const oldestHoldDate = expiredHolds.map((entry) => entry.hold.flightDate).sort()[0]!;
  let currentRevision = await ensureWixLoyaltyAccountRevision(account.accountId, account.revision);
  const { confirmedHoldIds, legacyConfirmedByPair } = await fetchConfirmedBookingsMatchState(
    account.contactId,
    oldestHoldDate
  );

  let releasedCount = 0;
  let releasedIls = 0;
  let updatedBalanceIls = account.balanceIls;

  for (const { hold, createdMs } of expiredHolds) {
    if (confirmedHoldIds.has(hold.holdId)) continue;
    const pairKey = `${hold.packageId}|${hold.flightDate}`;
    const candidates = legacyConfirmedByPair.get(pairKey);
    if (candidates && candidates.length > 0) {
      const matchIndex = candidates.findIndex(
        (candidate) =>
          candidate.createdMs === null ||
          (candidate.createdMs >= createdMs - LEGACY_HOLD_CLOCK_SKEW_MS &&
            candidate.createdMs <= createdMs + LEGACY_HOLD_MATCH_WINDOW_MS)
      );
      if (matchIndex >= 0) {
        candidates.splice(matchIndex, 1);
        continue;
      }
    }
    try {
      const adjusted = await adjustWixLoyaltyPoints({
        accountId: account.accountId,
        amount: hold.amountIls,
        description: formatTaggedLoyaltyDescription(
          `Crew Club expired hold release (${hold.packageId} ${hold.flightDate})`,
          `[hold-release:${hold.holdId}]`
        ),
        idempotencyKey: `hold-release:${hold.holdId}`,
        revision: currentRevision,
        requireRevision: true,
      });
      releasedCount += 1;
      releasedIls += hold.amountIls;
      updatedBalanceIls = adjusted.newBalanceIls;
      if (adjusted.revision !== undefined) currentRevision = adjusted.revision;
    } catch (error) {
      if (error instanceof WixLoyaltyUpstreamError && error.status === 409) break;
      throw error;
    }
  }

  return { releasedCount, releasedIls, updatedBalanceIls };
}

/** Best-effort zero-delta `[hold-settled:<holdId>]` marker so settled holds skip future Bookings Reader scans. */
export async function recordSettledLoyaltyHold(contactId: string, holdId: string | undefined): Promise<void> {
  const trimmedHoldId = holdId?.trim();
  if (!trimmedHoldId || !getManagedWixAppCredentials()) return;
  try {
    const account = await getWixLoyaltyAccountByContactId(contactId, { strict: true, maxPages: 4 });
    if (!account || extractResolvedHoldIds(account.transactions).has(trimmedHoldId)) return;
    const revision = await ensureWixLoyaltyAccountRevision(account.accountId, account.revision);
    if (!revision) return;
    await adjustWixLoyaltyPoints({
      accountId: account.accountId, balance: account.balanceIls,
      description: formatTaggedLoyaltyDescription('Crew Club hold settled', `[hold-settled:${trimmedHoldId}]`),
      revision, requireRevision: true,
    });
  } catch { /* Never fail order-paid settlement on marker/409 error. */ }
}
