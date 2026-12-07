import 'server-only';

import { z } from 'zod';
import { UPSTREAM_READ_TIMEOUT_MS } from '@/lib/http/timeouts';
import {
  CREW_RANKS,
  CURRENCY_BONUS_DAYS,
  RANK_ROLLING_MONTHS,
  isWithinCurrencyWindow,
  resolveCrewRank,
  type CrewRankSpec,
} from '@/lib/loyalty/loyalty-rules';
import {
  getManagedWixAppCredentials,
  getManagedWixAppToken,
  invalidateManagedWixAppToken,
  WixManagedAppAuthError,
} from './managed-app-auth';

const LOYALTY_ACCOUNTS_QUERY_URL = 'https://www.wixapis.com/loyalty/v2/accounts/query';
const LOYALTY_ACCOUNTS_BASE_URL = 'https://www.wixapis.com/loyalty/v2/accounts';
const TRANSACTIONS_LIMIT = 25;
const MS_PER_DAY = 24 * 60 * 60 * 1000;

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

const loyaltyAccountSchema = z
  .object({
    id: z.string().min(1),
    contactId: z.string().optional(),
    revision: numericLike.optional(),
    lastActivityDate: z.string().nullable().optional(),
    updatedDate: z.string().nullable().optional(),
    points: z.object({ balance: numericLike.optional(), totalEarned: numericLike.optional() }).loose().optional(),
  })
  .loose();

const accountsQueryResponseSchema = z.object({ accounts: z.array(loyaltyAccountSchema).default([]) }).loose();

const loyaltyTransactionSchema = z
  .object({
    id: z.string().optional(),
    _id: z.string().optional(),
    type: z.string().optional(),
    amount: numericLike.optional(),
    description: z.string().optional(),
    createdDate: z.string().optional(),
    _createdDate: z.string().optional(),
  })
  .loose();

const transactionsQueryResponseSchema = z
  .object({ transactions: z.array(loyaltyTransactionSchema).default([]) })
  .loose();

const adjustPointsResponseSchema = z
  .object({
    account: loyaltyAccountSchema.optional(),
    transaction: z.object({ id: z.string().optional(), _id: z.string().optional() }).loose().optional(),
  })
  .loose();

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

async function postWixLoyaltyApi(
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
      method: 'POST',
      headers: { Authorization: token, 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      ...(readOnly ? { signal: AbortSignal.timeout(UPSTREAM_READ_TIMEOUT_MS) } : {}),
    });
  } catch (error) {
    if (error instanceof DOMException && error.name === 'TimeoutError') {
      throw new WixLoyaltyUpstreamError('Wix Loyalty API read timed out.', 504);
    }
    throw new WixLoyaltyUpstreamError('Wix Loyalty API request failed.', 502);
  }

  if (response.status === 401 && !forceRefresh) {
    invalidateManagedWixAppToken();
    return postWixLoyaltyApi(url, body, readOnly, true);
  }
  return response;
}

async function queryAccountTransactions(accountId: string): Promise<WixLoyaltyTransaction[]> {
  try {
    const url = `${LOYALTY_ACCOUNTS_BASE_URL}/${encodeURIComponent(accountId)}/transactions/query`;
    const response = await postWixLoyaltyApi(
      url,
      { query: { sort: [{ fieldName: 'createdDate', order: 'DESC' }], paging: { limit: TRANSACTIONS_LIMIT } } },
      true
    );
    if (!response.ok) return [];
    const parsed = transactionsQueryResponseSchema.parse(await response.json());
    return parsed.transactions.map((tx) => ({
      id: (tx.id ?? tx._id ?? '').trim(),
      type: normalizeTransactionType(tx.type),
      amountIls: parseRoundedInt(tx.amount, false),
      description: tx.description?.trim() ?? '',
      createdAt: tx.createdDate ?? tx._createdDate ?? '',
    }));
  } catch {
    return [];
  }
}

/** Looks up a Wix Loyalty V2 account and recent transactions for one Wix Contact ID. */
export async function getWixLoyaltyAccountByContactId(contactId: string): Promise<WixLoyaltyAccountSummary | null> {
  const trimmedContactId = contactId.trim();
  if (!trimmedContactId) return null;

  const response = await postWixLoyaltyApi(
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

  const account = parsed.accounts[0];
  if (!account) return null;

  const transactions = await queryAccountTransactions(account.id);
  const revision = account.revision !== undefined ? String(account.revision).trim() : '';

  return {
    accountId: account.id,
    contactId: account.contactId?.trim() || trimmedContactId,
    balanceIls: parseRoundedInt(account.points?.balance, true),
    totalEarnedIls: parseRoundedInt(account.points?.totalEarned, true),
    ...(revision ? { revision } : {}),
    lastActivityAt: account.lastActivityDate ?? account.updatedDate ?? null,
    transactions,
  };
}

/**
 * Mutating point adjustment against Wix Loyalty V2 `adjust-points`.
 * Deliberately carries no abort timeout so an in-flight write is never dropped client-side.
 */
export async function adjustWixLoyaltyPoints(input: {
  accountId: string;
  amount: number;
  description: string;
  idempotencyKey: string;
  revision?: string;
}): Promise<{ newBalanceIls: number; transactionId?: string }> {
  const accountId = input.accountId.trim();
  const idempotencyKey = input.idempotencyKey.trim();
  if (!accountId || !idempotencyKey || !Number.isSafeInteger(input.amount) || input.amount === 0) {
    throw new WixLoyaltyUpstreamError('Invalid Wix Loyalty point adjustment parameters.', 400);
  }

  const url = `${LOYALTY_ACCOUNTS_BASE_URL}/${encodeURIComponent(accountId)}/adjust-points`;
  const response = await postWixLoyaltyApi(
    url,
    { amount: input.amount, description: input.description, idempotencyKey, ...(input.revision ? { revision: input.revision } : {}) },
    false
  );
  if (!response.ok) throw new WixLoyaltyUpstreamError(`Wix Loyalty adjust-points returned HTTP ${response.status}.`, response.status);

  let parsed: z.infer<typeof adjustPointsResponseSchema>;
  try {
    parsed = adjustPointsResponseSchema.parse(await response.json());
  } catch {
    throw new WixLoyaltyUpstreamError('Wix Loyalty adjust-points returned a malformed payload.', 502);
  }

  const rawBalance = parsed.account?.points?.balance;
  if (rawBalance === undefined) {
    throw new WixLoyaltyUpstreamError('Wix Loyalty adjust-points response missing updated balance.', 502);
  }

  const transactionId = (parsed.transaction?.id ?? parsed.transaction?._id ?? '').trim();
  return {
    newBalanceIls: parseRoundedInt(rawBalance, true),
    ...(transactionId ? { transactionId } : {}),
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

  const cutoff = new Date(now.getTime());
  cutoff.setUTCMonth(cutoff.getUTCMonth() - RANK_ROLLING_MONTHS);
  const cutoffMs = cutoff.getTime();
  const nowMs = now.getTime();

  let qualifyingFlights24m = 0;
  let lastEarnMs: number | null = null;
  for (const tx of account.transactions) {
    if (tx.type !== 'EARN' || tx.amountIls <= 0) continue;
    const createdMs = Date.parse(tx.createdAt);
    if (!Number.isFinite(createdMs) || createdMs > nowMs) continue;
    if (createdMs >= cutoffMs) qualifyingFlights24m += 1;
    if (lastEarnMs === null || createdMs > lastEarnMs) lastEarnMs = createdMs;
  }

  const qualifyingSpendIls24m = 0;
  const rank = resolveCrewRank({ qualifyingFlights24m, qualifyingSpendIls24m });
  const rankIndex = CREW_RANKS.findIndex((candidate) => candidate.id === rank.id);
  const nextRank = rankIndex >= 0 && rankIndex + 1 < CREW_RANKS.length ? CREW_RANKS[rankIndex + 1] : null;
  const lastEarnDate = lastEarnMs !== null ? new Date(lastEarnMs) : null;
  const withinCurrencyWindow = isWithinCurrencyWindow(lastEarnDate, now);
  const currencyWindowEndsAt =
    withinCurrencyWindow && lastEarnDate
      ? new Date(lastEarnDate.getTime() + CURRENCY_BONUS_DAYS * MS_PER_DAY).toISOString().slice(0, 10)
      : null;

  return {
    accountId: account.accountId,
    balanceIls: account.balanceIls,
    totalEarnedIls: account.totalEarnedIls,
    rank,
    nextRank,
    qualifyingFlights24m,
    qualifyingSpendIls24m,
    withinCurrencyWindow,
    currencyWindowEndsAt,
    recentTransactions: account.transactions,
  };
}
