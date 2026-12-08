import 'server-only';

import { z } from 'zod';
import { UPSTREAM_READ_TIMEOUT_MS } from '@/lib/http/timeouts';
import { CREW_RANKS, type CrewRankSpec } from '@/lib/loyalty/loyalty-rules';
import {
  getManagedWixAppCredentials,
  getManagedWixAppToken,
  invalidateManagedWixAppToken,
  WixManagedAppAuthError,
} from './managed-app-auth';
import { reconcileExpiredLoyaltyHolds } from './loyalty-hold-reconcile';
import { computeCrewClubRankState, fetchMember24mRankHistory } from './loyalty-rank-history';

export { computeCrewClubRankState } from './loyalty-rank-history';

const LOYALTY_ACCOUNTS_QUERY_URL = 'https://www.wixapis.com/loyalty-accounts/v1/accounts/query';
const LOYALTY_ACCOUNTS_BASE_URL = 'https://www.wixapis.com/loyalty-accounts/v1/accounts';
const LOYALTY_TRANSACTIONS_QUERY_URL = 'https://www.wixapis.com/loyalty-transactions/v1/loyalty-transactions/query';
const TRANSACTIONS_LIMIT = 25;
const MAX_LOYALTY_DESCRIPTION_LENGTH = 100;

export interface LoyaltyAccountQueryOptions {
  strict?: boolean;
  maxPages?: number;
}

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
  balanceIls: number;
  totalEarnedIls: number;
  revision?: string;
  lastActivityAt: string | null;
  transactions: WixLoyaltyTransaction[];
}

export interface MemberCrewClubAccountSnapshot {
  accountId: string | null;
  balanceIls: number;
  totalEarnedIls: number;
  rank: CrewRankSpec;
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
  revision: numericLike.optional(),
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
  id: z.string().optional(),
  _id: z.string().optional(),
  transactionType: z.string().optional(),
  type: z.string().optional(),
  amount: numericLike.optional(),
  description: z.string().optional(),
  createdDate: z.string().optional(),
  _createdDate: z.string().optional(),
}).loose();
const transactionsQueryResponseSchema = z.object({
  loyaltyTransactions: z.array(loyaltyTransactionSchema).optional(),
  transactions: z.array(loyaltyTransactionSchema).optional(),
}).loose();
const adjustPointsResponseSchema = z.object({
  account: loyaltyAccountSchema.optional(),
  transactionId: z.string().optional(),
  transaction: z.object({ id: z.string().optional(), _id: z.string().optional() }).loose().optional(),
}).loose();

function parseRoundedInt(value: number | string | undefined, nonNegative: boolean): number {
  const numeric = typeof value === 'number' ? value : typeof value === 'string' && value.trim() ? Number(value) : NaN;
  if (!Number.isFinite(numeric)) return 0;
  const rounded = Math.round(numeric);
  return nonNegative ? Math.max(0, rounded) : rounded;
}

function normalizeTransactionType(rawType: string | undefined): 'EARN' | 'REDEEM' | 'ADJUST' {
  const upper = rawType?.trim().toUpperCase();
  return upper === 'EARN' || upper === 'REDEEM' || upper === 'ADJUST' ? upper : 'ADJUST';
}

async function callWixLoyaltyApi(
  method: 'GET' | 'POST',
  url: string,
  body: unknown,
  readOnly: boolean,
  forceRefresh = false
): Promise<Response> {
  const creds = getManagedWixAppCredentials();
  if (!creds) throw new WixLoyaltyUpstreamError('Wix managed app credentials are required for Loyalty API calls.', 503);
  let token: string;
  try {
    token = await getManagedWixAppToken(creds, forceRefresh);
  } catch (error) {
    if (error instanceof WixManagedAppAuthError) throw new WixLoyaltyUpstreamError(error.message, error.status);
    throw new WixLoyaltyUpstreamError('Wix Loyalty authentication failed.', 503);
  }

  let response: Response;
  try {
    response = await fetch(url, {
      method,
      headers: { Authorization: token, ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}) },
      ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
      ...(readOnly ? { signal: AbortSignal.timeout(UPSTREAM_READ_TIMEOUT_MS) } : {}),
    });
  } catch (error) {
    const timedOut = error instanceof DOMException && error.name === 'TimeoutError';
    throw new WixLoyaltyUpstreamError(timedOut ? 'Wix Loyalty API read timed out.' : 'Wix Loyalty API request failed.', timedOut ? 504 : 502);
  }
  if (response.status === 401 && !forceRefresh) {
    invalidateManagedWixAppToken();
    return callWixLoyaltyApi(method, url, body, readOnly, true);
  }
  return response;
}

async function queryAccountTransactions(
  accountId: string,
  options: LoyaltyAccountQueryOptions = {}
): Promise<WixLoyaltyTransaction[]> {
  const maxPages = Math.max(1, options.maxPages ?? 1);
  const strict = options.strict === true;
  const collected: WixLoyaltyTransaction[] = [];
  try {
    for (let page = 0; page < maxPages; page += 1) {
      const offset = page * TRANSACTIONS_LIMIT;
      const response = await callWixLoyaltyApi(
        'POST',
        LOYALTY_TRANSACTIONS_QUERY_URL,
        {
          query: {
            filter: { accountId: { $eq: accountId } },
            sort: [{ fieldName: 'createdDate', order: 'DESC' }],
            paging: offset > 0 ? { limit: TRANSACTIONS_LIMIT, offset } : { limit: TRANSACTIONS_LIMIT },
          },
        },
        true
      );
      if (!response.ok) {
        if (strict) throw new WixLoyaltyUpstreamError(`Wix Loyalty transactions query returned HTTP ${response.status}.`, response.status);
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
      if (rows.length < TRANSACTIONS_LIMIT) break;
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
  const revision = account.revision !== undefined ? String(account.revision).trim() : '';
  return {
    accountId: account.id,
    contactId: account.contactId?.trim() || fallbackContactId,
    balanceIls: parseRoundedInt(account.points?.balance, true),
    totalEarnedIls: parseRoundedInt(account.points?.earned ?? account.points?.totalEarned, true),
    ...(revision ? { revision } : {}),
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

  const response = await callWixLoyaltyApi(
    'POST',
    LOYALTY_ACCOUNTS_QUERY_URL,
    { query: { filter: { contactId: { $eq: trimmedContactId } }, paging: { limit: 1 } } },
    true
  );
  if (!response.ok) throw new WixLoyaltyUpstreamError(`Wix Loyalty accounts query returned HTTP ${response.status}.`, response.status);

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
  if (!response.ok) throw new WixLoyaltyUpstreamError(`Wix Loyalty account creation returned HTTP ${response.status}.`, response.status);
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
    if (!res.ok) return undefined;
    const raw = (await res.json()) as { account?: { revision?: number | string } };
    return parseRevisionNumber(raw.account?.revision !== undefined ? String(raw.account.revision) : undefined);
  } catch {
    return undefined;
  }
}

/**
 * Mutating point write against Wix Loyalty Accounts V1:
 * - `mode: 'earn'` (positive amounts) calls `earn-points` with `appId` + `idempotencyKey` (`EARN` tx).
 * - Default (`adjust-points`) sends numeric `revision` and <= 100-char `description`.
 * Deliberately carries no abort timeout so an in-flight write is never dropped client-side.
 */
export async function adjustWixLoyaltyPoints(input: {
  accountId: string;
  amount: number;
  description: string;
  idempotencyKey?: string;
  revision?: string;
  mode?: 'adjust' | 'earn';
}): Promise<{ newBalanceIls: number; transactionId?: string; revision?: string }> {
  const accountId = input.accountId.trim();
  const useEarn = input.mode === 'earn' && input.amount > 0;
  const rawKey = input.idempotencyKey;
  const idempotencyKey = rawKey?.trim() ?? '';
  if (
    !accountId ||
    !Number.isSafeInteger(input.amount) ||
    input.amount === 0 ||
    (useEarn && !idempotencyKey) ||
    (rawKey !== undefined && !idempotencyKey)
  ) {
    throw new WixLoyaltyUpstreamError('Invalid Wix Loyalty point adjustment parameters.', 400);
  }

  const description = input.description.trim().slice(0, MAX_LOYALTY_DESCRIPTION_LENGTH);
  let response: Response;
  if (useEarn) {
    const creds = getManagedWixAppCredentials();
    if (!creds) throw new WixLoyaltyUpstreamError('Wix managed app credentials are required for Loyalty API calls.', 503);
    response = await callWixLoyaltyApi('POST', `${LOYALTY_ACCOUNTS_BASE_URL}/${encodeURIComponent(accountId)}/earn-points`, { amount: input.amount, description, appId: creds.clientId, idempotencyKey }, false);
  } else {
    const revision = input.revision !== undefined ? parseRevisionNumber(input.revision) : await fetchAccountRevision(accountId);
    response = await callWixLoyaltyApi('POST', `${LOYALTY_ACCOUNTS_BASE_URL}/${encodeURIComponent(accountId)}/adjust-points`, { amount: input.amount, description, ...(revision !== undefined ? { revision } : {}) }, false);
  }
  if (!response.ok) throw new WixLoyaltyUpstreamError(`Wix Loyalty adjust-points returned HTTP ${response.status}.`, response.status);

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
    accountId: null,
    balanceIls: 0,
    totalEarnedIls: 0,
    rank: CREW_RANKS[0],
    nextRank: CREW_RANKS[1] ?? null,
    qualifyingFlights24m: 0,
    qualifyingSpendIls24m: 0,
    withinCurrencyWindow: false,
    currencyWindowEndsAt: null,
    recentTransactions: [],
  };
}

/** Resolves a member's Crew Club balance, rank progression, and 90-day currency window. */
export async function resolveMemberCrewClubSnapshot(
  member: { id: string; contactId?: string },
  now: Date = new Date()
): Promise<MemberCrewClubAccountSnapshot> {
  if (!member.contactId?.trim()) return defaultCadetSnapshot();
  const account = await getWixLoyaltyAccountByContactId(member.contactId);
  if (!account) return defaultCadetSnapshot();

  const [reconciled, history] = await Promise.all([
    reconcileExpiredLoyaltyHolds(account, now).catch(() => ({ releasedCount: 0, releasedIls: 0, updatedBalanceIls: account.balanceIls })),
    fetchMember24mRankHistory(account.contactId, now, { memberId: member.id }),
  ]);

  return {
    accountId: account.accountId,
    balanceIls: reconciled.updatedBalanceIls,
    totalEarnedIls: account.totalEarnedIls,
    ...computeCrewClubRankState(account.transactions, history, now),
    recentTransactions: account.transactions,
  };
}
