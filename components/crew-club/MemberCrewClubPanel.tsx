'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Award, Zap } from 'lucide-react';
import { useLocalizedInternalHref } from '@/components/layout/navbar/use-localized-internal-href';
import { Badge } from '@/components/ui/Badge';
import { buttonClassName } from '@/components/ui/Button';
import { useAuth } from '@/lib/auth/auth-context';
import { useLanguage } from '@/lib/i18n/language-context';
import { useLocalizedCopy } from '@/lib/i18n/use-localized-copy';
import { DIRECT_REDEEM_POINTS_PER_ILS, type CrewRankId, type CrewRankSpec } from '@/lib/loyalty/loyalty-rules';
import { loadCrewClubMemberCopy } from '@/lib/loyalty/load-member-copy';
import { CREW_CLUB_MEMBER_COPY_EN } from '@/lib/loyalty/member-copy/en';
import { getConverterShortLabels } from '@/lib/loyalty/points-unit';
import { getWixMemberAuthHeaders } from '@/lib/wix/member-auth-headers';
import { BidiText } from './BidiText';
import { formatCrewDate } from './format-crew-date';
import { MemberLedgerList, type MemberLedgerTransaction } from './MemberLedgerList';
import { MemberRankPerksBar } from './MemberRankPerksBar';
import { MemberVoucherConverter } from './MemberVoucherConverter';
import { MemberVouchersTracker, type MemberGiftCardItem, type MemberVoucherItem, type MemberVoucherStatus } from './MemberVouchersTracker';
import { MemberWingmanReferralCard, type WingmanReferralStatusSummary } from './MemberWingmanReferralCard';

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
  nextGiftCardEligibleAt?: string | null;
}

const VALID_CREW_RANK_IDS = new Set<CrewRankId>(['cadet', 'first_officer', 'captain', 'fleet_captain']);
const VALID_VOUCHER_STATUSES = new Set<MemberVoucherStatus>(['ACTIVE', 'APPLIED', 'PENDING', 'ARCHIVED']);

export function parseCrewRankId(value: unknown): CrewRankId | undefined {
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
    items.push({
      id: typeof row.id === 'string' ? row.id : code,
      code,
      amountIls: asFiniteInt(row.amountIls, 200),
      scope: row.scope === 'plan' ? 'plan' : 'flight',
      status,
      ...(createdAt ? { createdAt } : {}),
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
    nextGiftCardEligibleAt: typeof raw.nextGiftCardEligibleAt === 'string' ? raw.nextGiftCardEligibleAt : null,
  };
}

export function MemberCrewClubPanel() {
  const { user } = useAuth();
  const { language } = useLanguage();
  const localHref = useLocalizedInternalHref();
  const copy = useLocalizedCopy(language, 'en', CREW_CLUB_MEMBER_COPY_EN, loadCrewClubMemberCopy).dashboard;
  const shortLabels = getConverterShortLabels(language);

  const [loading, setLoading] = useState(true);
  const [account, setAccount] = useState<LoyaltyAccountResponse | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    let active = true;

    async function loadAccount() {
      if (!user) {
        if (active) {
          setAccount(null);
          setLoading(false);
        }
        return;
      }
      setLoading(true);
      try {
        const headers = await getWixMemberAuthHeaders();
        if (!active || controller.signal.aborted) return;
        const response = await fetch('/api/loyalty/account?include=referral,vouchers', {
          headers,
          cache: 'no-store',
          signal: controller.signal,
        });
        const data: unknown = await response.json().catch(() => null);
        if (!active || controller.signal.aborted) return;
        if (!response.ok) {
          if (response.status === 401) {
            const { isWixBrowserClientConfigured, clearWixMemberSession, notifyWixMemberSessionChanged } = await import(
              '@/lib/wix/member-client'
            );
            if (isWixBrowserClientConfigured()) {
              clearWixMemberSession();
              notifyWixMemberSessionChanged();
            }
          }
          if (active) setAccount(null);
          return;
        }
        if (active) setAccount(parseLoyaltyAccountResponse(data));
      } catch (err: unknown) {
        if (err instanceof Error && err.name === 'AbortError') return;
        if (active) setAccount(null);
      } finally {
        if (active) setLoading(false);
      }
    }

    void loadAccount();
    return () => {
      active = false;
      controller.abort();
    };
  }, [user?.id]);

  if (loading) {
    return (
      <section aria-label={copy.title} className="rounded-2xl border border-slate-800 bg-slate-900/60 p-5 text-sm text-slate-400">
        {copy.loading}
      </section>
    );
  }

  if (!account) {
    return (
      <section aria-label={copy.previewTitle} className="rounded-2xl border border-slate-800 bg-slate-900/60 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1 min-w-0">
          <div className="inline-flex items-center gap-2 text-xs font-semibold text-sky-400">
            <Award className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>{copy.previewTitle}</span>
          </div>
          <p className="text-sm text-slate-300 leading-relaxed"><BidiText text={copy.previewSubtitle} /></p>
        </div>
        <Link href={localHref('/crew-club')} data-ui-control="button" data-button-variant="outline" className={buttonClassName('outline', 'sm', 'whitespace-nowrap shrink-0')}>
          {copy.previewCta}
        </Link>
      </section>
    );
  }

  const nextRank = account.nextRank;
  const flightPct = nextRank && nextRank.minFlights24m > 0 ? account.qualifyingFlights24m / nextRank.minFlights24m : 0;
  const spendPct = nextRank && nextRank.minSpendIls24m > 0 ? account.qualifyingSpendIls24m / nextRank.minSpendIls24m : 0;
  const progressPercent = nextRank ? Math.min(100, Math.round(Math.max(flightPct, spendPct) * 100)) : 100;
  const progressSummary = nextRank
    ? copy.nextRankProgress
        .replace('{flights}', `${account.qualifyingFlights24m}/${nextRank.minFlights24m}`)
        .replace('{spend}', `₪${account.qualifyingSpendIls24m.toLocaleString('en-US')}/₪${nextRank.minSpendIls24m.toLocaleString('en-US')}`)
    : null;
  const [currencyBefore, currencyAfter = ''] = copy.currencyActive.split('{date}');

  const handleVoucherCreated = (voucher: { id?: string; code: string; amountIls: number; scope: 'flight' | 'plan' }) =>
    setAccount((prev) => {
      if (!prev) return prev;
      const nextItem: MemberVoucherItem = {
        id: voucher.id ?? `voucher-${Date.now()}`,
        code: voucher.code,
        amountIls: voucher.amountIls,
        scope: voucher.scope,
        status: 'ACTIVE',
        createdAt: new Date().toISOString(),
      };
      return { ...prev, vouchers: [nextItem, ...(prev.vouchers ?? []).filter((item) => item.code !== voucher.code)] };
    });

  const handleGiftCardCreated = (gc: {
    id: string; codeSuffix: string; amountIls: number; recipientEmail?: string; recipientName?: string; nextEligibleAt: string;
  }) =>
    setAccount((prev) => {
      if (!prev) return prev;
      const nextCard: MemberGiftCardItem = {
        id: gc.id, codeSuffix: gc.codeSuffix, initialValueIls: gc.amountIls, balanceIls: gc.amountIls,
        disabled: false, recipientEmail: gc.recipientEmail ?? null, recipientName: gc.recipientName ?? null,
        createdAt: new Date().toISOString(),
      };
      return {
        ...prev,
        giftCards: [nextCard, ...(prev.giftCards ?? []).filter((item) => item.id !== gc.id)],
        nextGiftCardEligibleAt: gc.nextEligibleAt || prev.nextGiftCardEligibleAt || null,
      };
    });

  return (
    <section aria-label={copy.title} className="rounded-2xl border border-sky-500/25 bg-slate-900/80 p-5 sm:p-6 space-y-5" data-crew-club-panel>
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
        <div className="space-y-1.5 min-w-0">
          <Badge variant="sky"><Award className="w-3.5 h-3.5" aria-hidden="true" /><span>{copy.rankNames[account.rank.id]}</span></Badge>
          <h2 className="text-xl font-bold text-white">{copy.title}</h2>
          <p className="text-sm text-slate-300"><BidiText text={copy.subtitle} /></p>
        </div>
        <Link href={localHref('/crew-club')} className="text-xs font-semibold text-sky-400 hover:underline shrink-0">{copy.rulesLink}</Link>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="rounded-xl border border-slate-800 bg-slate-950/60 p-4 space-y-1 sd-card-lift">
          <span className="text-xs font-semibold text-slate-400">{copy.balanceLabel}</span>
          <p className="text-2xl font-bold text-sky-400 font-mono tabular-nums">
            <bdi dir="ltr">
              {account.balanceIls.toLocaleString('en-US')} {shortLabels.ptsUnit}
            </bdi>
          </p>
          <p className="text-xs font-mono text-slate-300 tabular-nums">
            <BidiText
              text={shortLabels.checkoutValueHint.replace(
                '{ils}',
                Math.floor(account.balanceIls / DIRECT_REDEEM_POINTS_PER_ILS).toLocaleString('en-US')
              )}
            />
          </p>
          <p className="text-xs text-slate-400 leading-relaxed"><BidiText text={copy.neverExpiresHint} /></p>
        </div>

        <div className="rounded-xl border border-slate-800 bg-slate-950/60 p-4 space-y-2 sd-card-lift">
          <span className="text-xs font-semibold text-slate-400">{copy.rankLabel}</span>
          <p className="text-lg font-bold text-white">{copy.rankNames[account.rank.id]}</p>
          {nextRank && progressSummary ? (
            <div className="space-y-1.5">
              <div role="progressbar" aria-valuenow={progressPercent} aria-valuemin={0} aria-valuemax={100} aria-label={copy.rankLabel} className="h-2 w-full rounded-full bg-slate-800 overflow-hidden">
                <div className="h-full rounded-full bg-sky-400" style={{ width: `${progressPercent}%` }} />
              </div>
              <p className="text-xs text-slate-400"><BidiText text={progressSummary} /></p>
            </div>
          ) : (
            <Badge variant="emerald"><Award className="w-3 h-3" aria-hidden="true" /><span>{copy.topRankBadge}</span></Badge>
          )}
        </div>

        <div className="rounded-xl border border-slate-800 bg-slate-950/60 p-4 space-y-1.5 sd-card-lift">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-400">
            <Zap className="w-3.5 h-3.5 text-orange-400 shrink-0" aria-hidden="true" />
            <span><BidiText text={copy.currencyLabel} /></span>
          </div>
          {account.withinCurrencyWindow && account.currencyWindowEndsAt ? (
            <p className="text-sm font-semibold text-emerald-400">
              <BidiText text={currencyBefore} />
              <bdi dir="ltr">{formatCrewDate(account.currencyWindowEndsAt, language)}</bdi>
              <BidiText text={currencyAfter} />
            </p>
          ) : (
            <p className="text-xs text-slate-300 leading-relaxed"><BidiText text={copy.currencyInactive} /></p>
          )}
        </div>
      </div>

      <MemberRankPerksBar rank={account.rank} language={language} />

      <MemberVoucherConverter
        language={language}
        balanceIls={account.balanceIls}
        rankId={resolveConverterRankId(account)}
        copy={copy}
        nextGiftCardEligibleAt={account.nextGiftCardEligibleAt ?? null}
        getAuthHeaders={getWixMemberAuthHeaders}
        onBalanceUpdated={(remainingBalanceIls) => setAccount((prev) => (prev ? { ...prev, balanceIls: remainingBalanceIls } : prev))}
        onVoucherCreated={handleVoucherCreated}
        onGiftCardCreated={handleGiftCardCreated}
      />

      <MemberVouchersTracker language={language} vouchers={account.vouchers ?? []} giftCards={account.giftCards ?? []} />
      <MemberWingmanReferralCard language={language} prefetchedStatus={account.referral ?? null} />
      <MemberLedgerList transactions={account.recentTransactions} language={language} />
    </section>
  );
}
