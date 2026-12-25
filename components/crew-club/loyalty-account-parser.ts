import {
  ENGAGEMENT_SOCIAL_FOLLOW_POINTS,
  FRIEND_GIFTCARD_CONVERSION_POINTS,
  formatSocialFollowTag,
  type CrewRankId,
  type CrewRankSpec,
  type SocialFollowChannel,
} from '@/lib/loyalty/loyalty-rules';
import type { MemberLedgerTransaction } from './MemberLedgerList';
import type { MemberGiftCardItem, MemberVoucherItem, MemberVoucherStatus } from './MemberVouchersTracker';
import type { WingmanReferralStatusSummary } from './MemberWingmanReferralCard';

export interface LoyaltyAccountResponse {
  enabled: true;
  accountId: string | null;
  balanceIls: number;
  totalEarnedIls: number;
  rank: CrewRankSpec;
  couponRank?: CrewRankId;
  nextRank: CrewRankSpec | null;
  qualifyingFlights24m: number;
  qualifyingSpendIls24m: number;
  withinCurrencyWindow: boolean;
  currencyWindowEndsAt: string | null;
  recentTransactions: MemberLedgerTransaction[];
  referral?: WingmanReferralStatusSummary | null;
  vouchers?: MemberVoucherItem[];
  giftCards?: MemberGiftCardItem[];
}

const VALID_CREW_RANK_IDS = new Set<CrewRankId>(['cadet', 'first_officer', 'captain', 'fleet_captain']);
const VALID_VOUCHER_STATUSES = new Set<MemberVoucherStatus>(['ACTIVE', 'APPLIED', 'PENDING', 'ARCHIVED']);

function parseCrewRankId(value: unknown): CrewRankId | undefined {
  return typeof value === 'string' && VALID_CREW_RANK_IDS.has(value as CrewRankId)
    ? (value as CrewRankId)
    : undefined;
}

export function resolveConverterRankId(account: Pick<LoyaltyAccountResponse, 'rank' | 'couponRank'>): CrewRankId {
  return account.couponRank ?? account.rank.id;
}

function asFiniteInt(value: unknown, fallback: number): number {
  return typeof value === 'number' && Number.isFinite(value) ? Math.round(value) : fallback;
}

function parseVouchers(raw: unknown): MemberVoucherItem[] {
  if (!Array.isArray(raw)) return [];
  const items: MemberVoucherItem[] = [];
  for (const entry of raw) {
    if (!entry || typeof entry !== 'object') continue;
    const row = entry as Record<string, unknown>;
    const code = typeof row.code === 'string' ? row.code.trim() : '';
    if (!code) continue;
    const rawStatus = typeof row.status === 'string' ? (row.status.trim().toUpperCase() as MemberVoucherStatus) : 'ACTIVE';
    const status: MemberVoucherStatus = VALID_VOUCHER_STATUSES.has(rawStatus) ? rawStatus : 'ACTIVE';
    const createdAt = typeof row.createdAt === 'string' ? row.createdAt : typeof row.createdDate === 'string' ? row.createdDate : '';
    const packageId = typeof row.packageId === 'string' && row.packageId.trim() ? row.packageId.trim() : undefined;
    items.push({
      id: typeof row.id === 'string' ? row.id : code,
      code,
      amountIls: asFiniteInt(row.amountIls, 0),
      scope: row.scope === 'plan' ? 'plan' : row.scope === 'other' ? 'other' : 'flight',
      status,
      ...(createdAt ? { createdAt } : {}),
      ...(packageId ? { packageId } : {}),
    });
  }
  return items;
}

function parseGiftCards(raw: unknown): MemberGiftCardItem[] {
  if (!Array.isArray(raw)) return [];
  const items: MemberGiftCardItem[] = [];
  for (const entry of raw) {
    if (!entry || typeof entry !== 'object') continue;
    const row = entry as Record<string, unknown>;
    const codeSuffix = typeof row.codeSuffix === 'string' ? row.codeSuffix.trim() : '';
    if (!codeSuffix) continue;
    const initialValueIls = asFiniteInt(row.initialValueIls, asFiniteInt(row.amountIls, 200));
    const createdAt = typeof row.createdAt === 'string' ? row.createdAt : typeof row.createdDate === 'string' ? row.createdDate : '';
    items.push({
      id: typeof row.id === 'string' ? row.id : codeSuffix,
      codeSuffix,
      initialValueIls,
      balanceIls: asFiniteInt(row.balanceIls, initialValueIls),
      disabled: row.disabled === true || (typeof row.status === 'string' && row.status.toUpperCase() === 'DISABLED'),
      recipientEmail: typeof row.recipientEmail === 'string' ? row.recipientEmail : null,
      recipientName: typeof row.recipientName === 'string' ? row.recipientName : null,
      senderEmail: typeof row.senderEmail === 'string' ? row.senderEmail : null,
      senderName: typeof row.senderName === 'string' ? row.senderName : null,
      ...(createdAt ? { createdAt } : {}),
    });
  }
  return items;
}

function parseRecentTransactions(raw: unknown): MemberLedgerTransaction[] {
  if (!Array.isArray(raw)) return [];
  const items: MemberLedgerTransaction[] = [];
  for (const entry of raw) {
    if (!entry || typeof entry !== 'object') continue;
    const row = entry as Record<string, unknown>;
    const rawType = typeof row.type === 'string' ? row.type.trim().toUpperCase() : '';
    const type: MemberLedgerTransaction['type'] =
      rawType === 'EARN' || rawType === 'REDEEM' || rawType === 'ADJUST' ? rawType : 'ADJUST';
    items.push({
      id: typeof row.id === 'string' ? row.id : '',
      type,
      amountIls: asFiniteInt(row.amountIls, 0),
      description: typeof row.description === 'string' ? row.description : '',
      createdAt: typeof row.createdAt === 'string' ? row.createdAt : '',
    });
  }
  return items;
}

export function parseLoyaltyAccountResponse(data: unknown): LoyaltyAccountResponse | null {
  if (!data || typeof data !== 'object' || !('enabled' in data) || (data as { enabled?: unknown }).enabled !== true) {
    return null;
  }
  const raw = data as Record<string, unknown>;
  const couponRank = parseCrewRankId(raw.couponRank);
  return {
    ...(raw as unknown as LoyaltyAccountResponse),
    couponRank,
    recentTransactions: parseRecentTransactions(raw.recentTransactions),
    vouchers: parseVouchers(raw.vouchers),
    giftCards: parseGiftCards(raw.giftCards),
  };
}

export function applyLocalVoucherCreated(
  prev: LoyaltyAccountResponse,
  voucher: { id?: string; code: string; amountIls: number; scope: 'flight' | 'plan' },
  pointsSpent: number,
  labels: { flightVoucherLabel: string; planVoucherLabel: string }
): LoyaltyAccountResponse {
  const nowIso = new Date().toISOString();
  const nextItem: MemberVoucherItem = {
    id: voucher.id ?? `voucher-${Date.now()}`,
    code: voucher.code,
    amountIls: voucher.amountIls,
    scope: voucher.scope,
    status: 'ACTIVE',
    createdAt: nowIso,
  };
  const localTx: MemberLedgerTransaction = {
    id: `local-voucher-${nextItem.id}`,
    type: 'REDEEM',
    amountIls: pointsSpent,
    description: `${voucher.scope === 'plan' ? labels.planVoucherLabel : labels.flightVoucherLabel} ₪${voucher.amountIls}`,
    createdAt: nowIso,
  };
  return {
    ...prev,
    vouchers: [nextItem, ...(prev.vouchers ?? []).filter((item) => item.code !== voucher.code)],
    recentTransactions: [localTx, ...prev.recentTransactions],
  };
}

export function applyLocalGiftCardCreated(
  prev: LoyaltyAccountResponse,
  gc: { id: string; codeSuffix: string; amountIls: number; recipientEmail?: string; recipientName?: string },
  sender: { email?: string | null; fullName?: string | null } | null | undefined,
  giftCardTitle: string
): LoyaltyAccountResponse {
  const nowIso = new Date().toISOString();
  const nextCard: MemberGiftCardItem = {
    id: gc.id,
    codeSuffix: gc.codeSuffix,
    initialValueIls: gc.amountIls,
    balanceIls: gc.amountIls,
    disabled: false,
    recipientEmail: gc.recipientEmail ?? null,
    recipientName: gc.recipientName ?? null,
    senderEmail: sender?.email ?? null,
    senderName: sender?.fullName ?? null,
    createdAt: nowIso,
  };
  const localTx: MemberLedgerTransaction = {
    id: `local-gc-${gc.id}`,
    type: 'REDEEM',
    amountIls: FRIEND_GIFTCARD_CONVERSION_POINTS,
    description: giftCardTitle,
    createdAt: nowIso,
  };
  return {
    ...prev,
    giftCards: [nextCard, ...(prev.giftCards ?? []).filter((item) => item.id !== gc.id)],
    recentTransactions: [localTx, ...prev.recentTransactions],
  };
}

export function applyLocalSocialClaim(
  prev: LoyaltyAccountResponse,
  channel: SocialFollowChannel,
  balanceIls: number,
  pointsAwarded: number
): LoyaltyAccountResponse {
  const tag = formatSocialFollowTag(channel);
  const alreadyHasTag = prev.recentTransactions.some((tx) => tx.description.includes(tag));
  if (alreadyHasTag) return { ...prev, balanceIls };
  const label = channel === 'youtube' ? 'YouTube' : channel === 'instagram' ? 'Instagram' : 'Facebook';
  const localTx: MemberLedgerTransaction = {
    id: `local-social-${channel}`,
    type: 'EARN',
    amountIls: pointsAwarded || ENGAGEMENT_SOCIAL_FOLLOW_POINTS,
    description: `Social Follow Bonus (${label}) ${tag}`,
    createdAt: new Date().toISOString(),
  };
  return {
    ...prev,
    balanceIls,
    recentTransactions: [localTx, ...prev.recentTransactions],
  };
}
