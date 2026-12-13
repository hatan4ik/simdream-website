import 'server-only';

import { z } from 'zod';
import { cancelResponseBody } from '@/lib/http/timeouts';
import { CREW_RANKS, parseWixTierRankName, resolveWixPointsTierRank, type CrewRankId, type CrewRankSpec } from '@/lib/loyalty/loyalty-rules';
import { fetchManagedWixApi, getManagedWixAppCredentials } from './managed-app-auth';
import { reconcileExpiredLoyaltyHolds } from './loyalty-hold-reconcile';
import { computeCrewClubRankState, fetchMember24mRankHistory } from './loyalty-rank-history';

export { computeCrewClubRankState } from './loyalty-rank-history';

const LOYALTY_ACCOUNTS_QUERY_URL = 'https://www.wixapis.com/loyalty-accounts/v1/accounts/query';
const LOYALTY_ACCOUNTS_BASE_URL = 'https://www.wixapis.com/loyalty-accounts/v1/accounts';
const LOYALTY_TRANSACTIONS_QUERY_URL = 'https://www.wixapis.com/loyalty-transactions/v1/loyalty-transactions/query';
const TRANSACTIONS_LIMIT = 25;
const MAX_LOYALTY_DESCRIPTION_LENGTH = 100;

interface LoyaltyAccountQueryOptions { strict?: boolean; maxPages?: number; }

/** Formats a <=100-char Wix Loyalty description without truncating machine-parsed bracket tags. */
export function formatTaggedLoyaltyDescription(prefix: string, tags: string): string {
  const cleanTags = tags.trim();
  const cleanPrefix = prefix.trim();
  if (!cleanTags) return cleanPrefix.slice(0, MAX_LOYALTY_DESCRIPTION_LENGTH);
  if (cleanTags.length >= MAX_LOYALTY_DESCRIPTION_LENGTH) return cleanTags.slice(0, MAX_LOYALTY_DESCRIPTION_LENGTH);
  const maxPrefixLen = MAX_LOYALTY_DESCRIPTION_LENGTH - cleanTags.length - 1;
  if (!cleanPrefix || maxPrefixLen <= 0) return cleanTags;
  const trimmedPrefix = cleanPrefix.slice(0, maxPrefixLen).trimEnd();
  return trimmedPrefix ? `${trimmedPrefix} ${cleanTags}` : cleanTags;
}

export interface WixLoyaltyTransaction {
  id: string;
  type: 'EARN' | 'REDEEM' | 'ADJUST';
  amountIls: number;
  description: string;
  createdAt: string;
}

export interface WixLoyaltyAccountSummary {
  accountId: string;
  contactId: string;
  memberId?: string;
  balanceIls: number;
  totalEarnedIls: number;
  revision?: string;
  tierId?: string | null;
  tierName?: string;
  tierPoints?: number;
  lastActivityAt: string | null;
  transactions: WixLoyaltyTransaction[];
}

export interface MemberCrewClubAccountSnapshot {
  accountId: string | null;
  balanceIls: number;
  totalEarnedIls: number;
  rank: CrewRankSpec;
  couponRank: CrewRankId;
  nextRank: CrewRankSpec | null;
  qualifyingFlights24m: number;
  qualifyingSpendIls24m: number;
  withinCurrencyWindow: boolean;
  currencyWindowEndsAt: string | null;
  recentTransactions: WixLoyaltyTransaction[];
}

export class WixLoyaltyUpstreamError extends Error {
  constructor(message: string, readonly status?: number) {
    super(message);
    this.name = 'WixLoyaltyUpstreamError';
  }
}

const numericLike = z.union([z.number(), z.string()]);
const loyaltyAccountSchema = z.object({
  id: z.string().min(1),
  contactId: z.string().optional(),
  memberId: z.string().optional(),
  revision: numericLike.optional(),
  tierName: z.string().optional(),
  tier: z.object({ id: z.string().optional(), name: z.string().optional(), points: numericLike.optional() }).loose().optional(),
  lastActivityDate: z.string().nullable().optional(),
  updatedDate: z.string().nullable().optional(),
  points: z.object({ balance: numericLike.optional(), earned: numericLike.optional(), totalEarned: numericLike.optional() }).loose().optional(),
}).loose();
const accountsQueryResponseSchema = z.object({
  loyaltyAccounts: z.array(loyaltyAccountSchema).optional(),
  accounts: z.array(loyaltyAccountSchema).optional(),
}).loose();
const createAccountResponseSchema = z.object({ account: loyaltyAccountSchema.optional() }).loose();
const loyaltyTransactionSchema = z.object({
  id: z.string().optional(), _id: z.string().optional(), transactionType: z.string().optional(), type: z.string().optional(),
  amount: numericLike.optional(), description: z.string().optional(), createdDate: z.string().optional(), _createdDate: z.string().optional(),
}).loose();
const cursorMetaSchema = z.object({ hasNext: z.boolean().optional(), cursors: z.object({ next: z.string().optional() }).loose().optional() }).loose();
const transactionsQueryResponseSchema = z.object({
  loyaltyTransactions: z.array(loyaltyTransactionSchema).optional(), transactions: z.array(loyaltyTransactionSchema).optional(),
  pagingMetadata: cursorMetaSchema.optional(), metadata: cursorMetaSchema.optional(),
}).loose();
const adjustPointsResponseSchema = z.object({
  account: loyaltyAccountSchema.optional(), transactionId: z.string().optional(),
  transaction: z.object({ id: z.string().optional(), _id: z.string().optional() }).loose().optional(),
}).loose();

function parseRoundedInt(value: number | string | undefined, nonNegative: boolean): number {
  const numeric = typeof value === 'number' ? value : typeof value === 'string' && value.trim() ? Number(value) : NaN;
  if (!Number.isFinite(numeric)) return 0;
  const rounded = Math.round(numeric);
  return nonNegative ? Math.max(0, rounded) : rounded;
}

function parseOptionalNonNegativeInt(value: number | string | undefined): number | undefined {
  const numeric = typeof value === 'number' ? value : typeof value === 'string' && value.trim() ? Number(value) : NaN;
  return Number.isFinite(numeric) ? Math.max(0, Math.round(numeric)) : undefined;
}

/** Resolves a live Wix Loyalty V1 account's Crew Club tier rank (tierName -> tier.points -> spend/earned fallback). */
export function resolveLiveWixAccountRank(
  account: { tierName?: string; tierPoints?: number; totalEarnedIls?: number; lifetimeEarnedIls?: number } | null | undefined,
  fallbackSpendIls = 0
): CrewRankId {
  const byName = parseWixTierRankName(account?.tierName);
  if (byName) return byName;
  if (typeof account?.tierPoints === 'number' && Number.isFinite(account.tierPoints)) {
    return resolveWixPointsTierRank(account.tierPoints);
  }
  return resolveWixPointsTierRank(fallbackSpendIls || account?.totalEarnedIls || account?.lifetimeEarnedIls || 0);
}

const onLoyaltyError = (status: number, message: string) => new WixLoyaltyUpstreamError(message, status);
const callWixLoyaltyApi = (method: 'GET' | 'POST', url: string, body: unknown, readOnly: boolean): Promise<Response> =>
  fetchManagedWixApi(url, { method, body, readOnly, onError: onLoyaltyError });

async function throwForBadLoyaltyResponse(response: Response, operation: string): Promise<never> {
  await cancelResponseBody(response);
  throw new WixLoyaltyUpstreamError(`${operation} returned HTTP ${response.status}.`, response.status);
}

function normalizeTransactionType(rawType: string | undefined): 'EARN' | 'REDEEM' | 'ADJUST' {
  const upper = rawType?.trim().toUpperCase();
  return upper === 'EARN' || upper === 'REDEEM' || upper === 'ADJUST' ? upper : 'ADJUST';
}

async function queryAccountTransactions(
  accountId: string,
  options: LoyaltyAccountQueryOptions = {}
): Promise<WixLoyaltyTransaction[]> {
  const maxPages = Math.max(1, options.maxPages ?? 1);
  const strict = options.strict === true;
  const collected: WixLoyaltyTransaction[] = [];
  let cursor: string | undefined;
  try {
    for (let page = 0; page < maxPages; page += 1) {
      const response = await callWixLoyaltyApi('POST', LOYALTY_TRANSACTIONS_QUERY_URL, {
        query: {
          filter: { accountId: { $eq: accountId } },
          sort: [{ fieldName: 'createdDate', order: 'DESC' }],
          cursorPaging: cursor ? { limit: TRANSACTIONS_LIMIT, cursor } : { limit: TRANSACTIONS_LIMIT },
        },
      }, true);
      if (!response.ok) {
        if (strict) await throwForBadLoyaltyResponse(response, 'Wix Loyalty transactions query');
        await cancelResponseBody(response);
        return collected;
      }
      const parsed = transactionsQueryResponseSchema.parse(await response.json());
      const rows = parsed.loyaltyTransactions ?? parsed.transactions ?? [];
      for (const tx of rows) {
        collected.push({
          id: (tx.id ?? tx._id ?? '').trim(),
          type: normalizeTransactionType(tx.transactionType ?? tx.type),
          amountIls: parseRoundedInt(tx.amount, false),
          description: tx.description?.trim() ?? '',
          createdAt: tx.createdDate ?? tx._createdDate ?? '',
        });
      }
      const meta = parsed.pagingMetadata ?? parsed.metadata;
      const nextCursor = meta?.cursors?.next?.trim();
      if (rows.length < TRANSACTIONS_LIMIT || !meta?.hasNext || !nextCursor) break;
      cursor = nextCursor;
    }
    return collected;
  } catch (error) {
    if (!strict) return collected;
    throw error instanceof WixLoyaltyUpstreamError ? error : new WixLoyaltyUpstreamError('Wix Loyalty transactions query failed.', 502);
  }
}

function normalizeLoyaltyAccount(
  account: z.infer<typeof loyaltyAccountSchema>,
  fallbackContactId: string,
  transactions: WixLoyaltyTransaction[]
): WixLoyaltyAccountSummary {
  const memberId = account.memberId?.trim();
  const revision = account.revision !== undefined ? String(account.revision).trim() : '';
  const tierId = account.tier?.id?.trim() || null;
  const tierName = (account.tier?.name ?? account.tierName ?? '').trim();
  const tierPoints = parseOptionalNonNegativeInt(account.tier?.points);
  return {
    accountId: account.id,
    contactId: account.contactId?.trim() || fallbackContactId,
    ...(memberId ? { memberId } : {}),
    balanceIls: parseRoundedInt(account.points?.balance, true),
    totalEarnedIls: parseRoundedInt(account.points?.earned ?? account.points?.totalEarned, true),
    ...(revision ? { revision } : {}),
    tierId,
    ...(tierName ? { tierName } : {}),
    ...(tierPoints !== undefined ? { tierPoints } : {}),
    lastActivityAt: account.lastActivityDate ?? account.updatedDate ?? null,
    transactions,
  };
}

/** Looks up a Wix Loyalty V1 account and recent transactions for one Wix Contact ID. */
export async function getWixLoyaltyAccountByContactId(
  contactId: string,
  options: LoyaltyAccountQueryOptions = {}
): Promise<WixLoyaltyAccountSummary | null> {
  const trimmedContactId = contactId.trim();
  if (!trimmedContactId) return null;
  const response = await callWixLoyaltyApi('POST', LOYALTY_ACCOUNTS_QUERY_URL, { query: { filter: { contactId: { $eq: trimmedContactId } }, paging: { limit: 1 } } }, true);
  if (!response.ok) await throwForBadLoyaltyResponse(response, 'Wix Loyalty accounts query');

  let parsed: z.infer<typeof accountsQueryResponseSchema>;
  try {
    parsed = accountsQueryResponseSchema.parse(await response.json());
  } catch {
    throw new WixLoyaltyUpstreamError('Wix Loyalty accounts query returned a malformed payload.', 502);
  }
  const account = (parsed.loyaltyAccounts ?? parsed.accounts ?? [])[0];
  if (!account) return null;
  return normalizeLoyaltyAccount(account, trimmedContactId, await queryAccountTransactions(account.id, options));
}

/** Creates a new Wix Loyalty V1 account for a contact (`POST /loyalty-accounts/v1/accounts`). */
export async function createWixLoyaltyAccount(contactId: string): Promise<WixLoyaltyAccountSummary> {
  const trimmedContactId = contactId.trim();
  if (!trimmedContactId) throw new WixLoyaltyUpstreamError('Contact ID is required to create a Wix Loyalty account.', 400);
  const response = await callWixLoyaltyApi('POST', LOYALTY_ACCOUNTS_BASE_URL, { contactId: trimmedContactId }, false);
  if (!response.ok) await throwForBadLoyaltyResponse(response, 'Wix Loyalty account creation');
  let rawJson: unknown;
  try {
    rawJson = await response.json();
  } catch {
    throw new WixLoyaltyUpstreamError('Wix Loyalty account creation returned a malformed payload.', 502);
  }
  const wrapped = createAccountResponseSchema.safeParse(rawJson);
  const direct = wrapped.success && wrapped.data.account ? wrapped.data.account : loyaltyAccountSchema.safeParse(rawJson).data;
  if (!direct) throw new WixLoyaltyUpstreamError('Wix Loyalty account creation response missing account.', 502);
  return normalizeLoyaltyAccount(direct, trimmedContactId, []);
}

/** Returns an existing Wix Loyalty V1 account for `contactId` or creates one if absent. */
export async function getOrCreateWixLoyaltyAccountByContactId(
  contactId: string,
  options: LoyaltyAccountQueryOptions = {}
): Promise<WixLoyaltyAccountSummary> {
  const existing = await getWixLoyaltyAccountByContactId(contactId, options);
  if (existing) return existing;
  try {
    return await createWixLoyaltyAccount(contactId);
  } catch (error) {
    if (error instanceof WixLoyaltyUpstreamError && error.status === 409) {
      const raced = await getWixLoyaltyAccountByContactId(contactId, options);
      if (raced) return raced;
    }
    throw error;
  }
}

function parseRevisionNumber(raw: string | undefined): number | undefined {
  if (!raw?.trim()) return undefined;
  const n = Number(raw);
  return Number.isSafeInteger(n) && n >= 0 ? n : undefined;
}

async function fetchAccountRevision(accountId: string): Promise<number | undefined> {
  try {
    const res = await callWixLoyaltyApi('GET', `${LOYALTY_ACCOUNTS_BASE_URL}/${encodeURIComponent(accountId)}`, undefined, true);
    if (!res.ok) { await cancelResponseBody(res); return undefined; }
    const raw = (await res.json()) as { account?: { revision?: number | string } };
    return parseRevisionNumber(raw.account?.revision !== undefined ? String(raw.account.revision) : undefined);
  } catch {
    return undefined;
  }
}

/**
 * Mutating point write against Wix Loyalty Accounts V1:
 * - `mode: 'earn'` (positive amounts) calls `earn-points` with `appId` + `idempotencyKey` (`EARN` tx).
 * - Default (`adjust-points`) sends numeric `revision` and <= 100-char `description`; Wix `adjust-points`
 *   has no `idempotencyKey` field, so `idempotencyKey` is sent ONLY on `mode: 'earn'` (callers in
 *   `adjust` mode rely on optimistic concurrency `revision` + ledger description tags).
 * Deliberately carries no abort timeout so an in-flight write is never dropped client-side.
 */
export async function adjustWixLoyaltyPoints(input: {
  accountId: string;
  amount?: number;
  balance?: number;
  description: string;
  idempotencyKey?: string;
  revision?: string;
  requireRevision?: boolean;
  mode?: 'adjust' | 'earn';
}): Promise<{ newBalanceIls: number; transactionId?: string; revision?: string }> {
  const accountId = input.accountId.trim();
  const hasBalance = input.balance !== undefined;
  const hasAmount = input.amount !== undefined;
  const validDelta = hasBalance
    ? !hasAmount && input.mode !== 'earn' && Number.isSafeInteger(input.balance) && input.balance! >= 0
    : hasAmount && Number.isSafeInteger(input.amount) && input.amount !== 0;
  const useEarn = input.mode === 'earn' && !hasBalance && (input.amount ?? 0) > 0;
  const rawKey = input.idempotencyKey;
  const idempotencyKey = rawKey?.trim() ?? '';
  if (!accountId || !validDelta || (useEarn && !idempotencyKey) || (rawKey !== undefined && !idempotencyKey)) {
    throw new WixLoyaltyUpstreamError('Invalid Wix Loyalty point adjustment parameters.', 400);
  }

  const description = input.description.trim().slice(0, MAX_LOYALTY_DESCRIPTION_LENGTH);
  let response: Response;
  if (useEarn) {
    const creds = getManagedWixAppCredentials();
    if (!creds) throw new WixLoyaltyUpstreamError('Wix managed app credentials are required for Loyalty API calls.', 503);
    response = await callWixLoyaltyApi('POST', `${LOYALTY_ACCOUNTS_BASE_URL}/${encodeURIComponent(accountId)}/earn-points`, { amount: input.amount, description, appId: creds.clientId, idempotencyKey }, false);
  } else {
    const parsedRev = input.revision !== undefined ? parseRevisionNumber(input.revision) : undefined;
    if (input.requireRevision && parsedRev === undefined) {
      throw new WixLoyaltyUpstreamError('Account revision is required for optimistic concurrency.', 409);
    }
    const revision = input.revision !== undefined ? parsedRev : await fetchAccountRevision(accountId);
    const body = hasBalance
      ? { balance: input.balance, description, ...(revision !== undefined ? { revision } : {}) }
      : { amount: input.amount, description, ...(revision !== undefined ? { revision } : {}) };
    response = await callWixLoyaltyApi('POST', `${LOYALTY_ACCOUNTS_BASE_URL}/${encodeURIComponent(accountId)}/adjust-points`, body, false);
  }
  if (!response.ok) await throwForBadLoyaltyResponse(response, 'Wix Loyalty adjust-points');

  let parsed: z.infer<typeof adjustPointsResponseSchema>;
  try {
    parsed = adjustPointsResponseSchema.parse(await response.json());
  } catch {
    throw new WixLoyaltyUpstreamError('Wix Loyalty adjust-points returned a malformed payload.', 502);
  }
  const rawBalance = parsed.account?.points?.balance;
  if (rawBalance === undefined) throw new WixLoyaltyUpstreamError('Wix Loyalty adjust-points response missing updated balance.', 502);
  const transactionId = (parsed.transactionId ?? parsed.transaction?.id ?? parsed.transaction?._id ?? '').trim();
  const nextRevision = parsed.account?.revision !== undefined ? String(parsed.account.revision).trim() : '';
  return {
    newBalanceIls: parseRoundedInt(rawBalance, true),
    ...(transactionId ? { transactionId } : {}),
    ...(nextRevision ? { revision: nextRevision } : {}),
  };
}

function defaultCadetSnapshot(): MemberCrewClubAccountSnapshot {
  return {
    accountId: null, balanceIls: 0, totalEarnedIls: 0, rank: CREW_RANKS[0], couponRank: 'cadet',
    nextRank: CREW_RANKS[1] ?? null, qualifyingFlights24m: 0, qualifyingSpendIls24m: 0,
    withinCurrencyWindow: false, currencyWindowEndsAt: null, recentTransactions: [],
  };
}

/** Resolves a member's Crew Club balance, rank progression, and 90-day currency window. */
export async function resolveMemberCrewClubSnapshot(
  member: { id: string; contactId?: string },
  now: Date = new Date()
): Promise<MemberCrewClubAccountSnapshot> {
  if (!member.contactId?.trim()) return defaultCadetSnapshot();
  const account = await getWixLoyaltyAccountByContactId(member.contactId, { maxPages: 4 });
  if (!account) return defaultCadetSnapshot();

  const [reconciled, history] = await Promise.all([
    reconcileExpiredLoyaltyHolds(account, now).catch(() => ({ releasedCount: 0, releasedIls: 0, updatedBalanceIls: account.balanceIls })),
    fetchMember24mRankHistory(account.contactId, now, { memberId: member.id }),
  ]);

  const rankState = computeCrewClubRankState(account.transactions, history, now);
  const couponRank = resolveLiveWixAccountRank(account, rankState.qualifyingSpendIls24m);

  return {
    accountId: account.accountId,
    balanceIls: reconciled.updatedBalanceIls,
    totalEarnedIls: account.totalEarnedIls,
    ...rankState,
    couponRank,
    recentTransactions: account.transactions,
  };
}
