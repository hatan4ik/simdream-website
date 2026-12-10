'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowUpRight, Award, History, Ticket, Users, Zap } from 'lucide-react';
import { useLocalizedInternalHref } from '@/components/layout/navbar/use-localized-internal-href';
import { Badge } from '@/components/ui/Badge';
import { buttonClassName } from '@/components/ui/Button';
import { useAuth } from '@/lib/auth/auth-context';
import { useLanguage } from '@/lib/i18n/language-context';
import { useLocalizedCopy } from '@/lib/i18n/use-localized-copy';
import { getDashboardVouchersCopy } from '@/lib/loyalty/dashboard-vouchers-copy';
import { DIRECT_REDEEM_POINTS_PER_ILS } from '@/lib/loyalty/loyalty-rules';
import { loadCrewClubMemberCopy } from '@/lib/loyalty/load-member-copy';
import { CREW_CLUB_MEMBER_COPY_EN } from '@/lib/loyalty/member-copy/en';
import { getConverterShortLabels } from '@/lib/loyalty/points-unit';
import { getWixMemberAuthHeaders } from '@/lib/wix/member-auth-headers';
import { BidiText } from './BidiText';
import { formatCrewDate } from './format-crew-date';
import {
  parseLoyaltyAccountResponse,
  resolveConverterRankId,
  type LoyaltyAccountResponse,
} from './loyalty-account-parser';
import { MemberLedgerList } from './MemberLedgerList';
import { MemberRankPerksBar } from './MemberRankPerksBar';
import { MemberVoucherConverter } from './MemberVoucherConverter';
import {
  MemberVouchersTracker,
  type MemberGiftCardItem,
  type MemberVoucherItem,
} from './MemberVouchersTracker';
import { MemberWingmanReferralCard } from './MemberWingmanReferralCard';

export {
  parseCrewRankId,
  parseLoyaltyAccountResponse,
  resolveConverterRankId,
  type LoyaltyAccountResponse,
} from './loyalty-account-parser';

type CrewClubTab = 'wallet' | 'wingman' | 'activity';

function renderRankProgress(
  template: string,
  flights: string,
  spend: string
) {
  const parts = template.split(/(\{flights\}|\{spend\})/);
  return parts.map((part, idx) => {
    if (part === '{flights}') return <bdi key={idx} dir="ltr" className="font-semibold text-slate-200">{flights}</bdi>;
    if (part === '{spend}') return <bdi key={idx} dir="ltr" className="font-semibold text-slate-200">{spend}</bdi>;
    return <BidiText key={idx} text={part} />;
  });
}

export function MemberCrewClubPanel() {
  const { user } = useAuth();
  const { language } = useLanguage();
  const localHref = useLocalizedInternalHref();
  const copy = useLocalizedCopy(language, 'en', CREW_CLUB_MEMBER_COPY_EN, loadCrewClubMemberCopy).dashboard;
  const vCopy = getDashboardVouchersCopy(language);
  const shortLabels = getConverterShortLabels(language);

  const [loading, setLoading] = useState(true);
  const [account, setAccount] = useState<LoyaltyAccountResponse | null>(null);
  const [activeTab, setActiveTab] = useState<CrewClubTab>('wallet');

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
  const [currencyBefore, currencyAfter = ''] = copy.currencyActive.split('{date}');
  const activeVouchersCount = (account.vouchers ?? []).filter((v) => v.status === 'ACTIVE').length;
  const activeGiftCardsCount = (account.giftCards ?? []).filter((gc) => !gc.disabled && gc.balanceIls > 0).length;
  const walletActiveCount = activeVouchersCount + activeGiftCardsCount;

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
    id: string;
    codeSuffix: string;
    amountIls: number;
    recipientEmail?: string;
    recipientName?: string;
    nextEligibleAt: string;
  }) =>
    setAccount((prev) => {
      if (!prev) return prev;
      const nextCard: MemberGiftCardItem = {
        id: gc.id,
        codeSuffix: gc.codeSuffix,
        initialValueIls: gc.amountIls,
        balanceIls: gc.amountIls,
        disabled: false,
        recipientEmail: gc.recipientEmail ?? null,
        recipientName: gc.recipientName ?? null,
        senderEmail: user?.email ?? null,
        senderName: user?.fullName ?? null,
        createdAt: new Date().toISOString(),
      };
      return {
        ...prev,
        giftCards: [nextCard, ...(prev.giftCards ?? []).filter((item) => item.id !== gc.id)],
        nextGiftCardEligibleAt: gc.nextEligibleAt || prev.nextGiftCardEligibleAt || null,
      };
    });

  const tabs: Array<{ id: CrewClubTab; label: string; count?: number; icon: typeof Ticket }> = [
    { id: 'wallet', label: vCopy.tabWallet, ...(walletActiveCount > 0 ? { count: walletActiveCount } : {}), icon: Ticket },
    { id: 'wingman', label: vCopy.tabWingman, icon: Users },
    { id: 'activity', label: vCopy.tabActivity, ...(account.recentTransactions.length > 0 ? { count: account.recentTransactions.length } : {}), icon: History },
  ];

  return (
    <section aria-label={copy.title} className="rounded-2xl border border-sky-500/25 bg-slate-900/80 p-5 sm:p-6 space-y-5" data-crew-club-panel>
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
        <div className="space-y-1.5 min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-xl font-bold text-white">{copy.title}</h2>
            <Badge variant="sky"><Award className="w-3.5 h-3.5" aria-hidden="true" /><span>{copy.rankNames[account.rank.id]}</span></Badge>
          </div>
          <p className="text-xs sm:text-sm text-slate-300 leading-relaxed"><BidiText text={copy.subtitle} /></p>
        </div>
        <Link href={localHref('/crew-club')} className="text-xs font-semibold text-sky-400 hover:underline shrink-0">{copy.rulesLink}</Link>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        <div className="rounded-xl border border-slate-800 bg-slate-950/60 p-4 space-y-1.5">
          <span className="text-xs font-semibold text-slate-400">{copy.balanceLabel}</span>
          <p className="text-2xl font-bold text-sky-400 tabular-nums">
            <bdi dir="ltr">{account.balanceIls.toLocaleString('en-US')}</bdi>{' '}
            <span className="text-base font-semibold">{shortLabels.ptsUnit}</span>
          </p>
          <p className="text-xs text-slate-300 tabular-nums">
            <BidiText
              text={shortLabels.checkoutValueHint.replace(
                '{ils}',
                Math.floor(account.balanceIls / DIRECT_REDEEM_POINTS_PER_ILS).toLocaleString('en-US')
              )}
            />
          </p>
          <p className="text-xs text-slate-400 leading-relaxed"><BidiText text={copy.neverExpiresHint} /></p>
          {account.balanceIls >= 250 && (
            <Link href={localHref('/book')} className="inline-flex items-center gap-1 pt-1 text-xs font-semibold text-sky-400 hover:underline">
              <span>{vCopy.useAtCheckoutCta}</span>
              <ArrowUpRight className="w-3.5 h-3.5 rtl:-scale-x-100" aria-hidden="true" />
            </Link>
          )}
        </div>

        <div className="rounded-xl border border-slate-800 bg-slate-950/60 p-4 space-y-2">
          <span className="text-xs font-semibold text-slate-400">{copy.rankLabel}</span>
          <p className="text-lg font-bold text-white">{copy.rankNames[account.rank.id]}</p>
          {nextRank ? (
            <div className="space-y-1.5">
              <div role="progressbar" aria-valuenow={progressPercent} aria-valuemin={0} aria-valuemax={100} aria-label={copy.rankLabel} className="h-2 w-full rounded-full bg-slate-800 overflow-hidden">
                <div className="h-full rounded-full bg-sky-400" style={{ width: `${progressPercent}%` }} />
              </div>
              <p className="text-xs text-slate-400 tabular-nums">
                {renderRankProgress(
                  copy.nextRankProgress,
                  `${account.qualifyingFlights24m}/${nextRank.minFlights24m}`,
                  `₪${account.qualifyingSpendIls24m.toLocaleString('en-US')}/₪${nextRank.minSpendIls24m.toLocaleString('en-US')}`
                )}
              </p>
            </div>
          ) : (
            <Badge variant="emerald"><Award className="w-3 h-3" aria-hidden="true" /><span>{copy.topRankBadge}</span></Badge>
          )}
        </div>

        <div className="rounded-xl border border-slate-800 bg-slate-950/60 p-4 space-y-1.5">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-400">
            <Zap className="w-3.5 h-3.5 text-orange-400 shrink-0" aria-hidden="true" />
            <span><BidiText text={copy.currencyLabel} /></span>
          </div>
          {account.withinCurrencyWindow && account.currencyWindowEndsAt ? (
            <p className="text-sm font-semibold text-emerald-400">
              <BidiText text={currencyBefore} />
              <bdi>{formatCrewDate(account.currencyWindowEndsAt, language)}</bdi>
              <BidiText text={currencyAfter} />
            </p>
          ) : (
            <p className="text-xs text-slate-300 leading-relaxed"><BidiText text={copy.currencyInactive} /></p>
          )}
        </div>
      </div>

      <MemberRankPerksBar rank={account.rank} language={language} />

      <div className="space-y-4">
        <div
          role="tablist"
          aria-label={copy.title}
          className="flex flex-wrap gap-1.5 rounded-xl border border-slate-800 bg-slate-950/60 p-1.5"
        >
          {tabs.map(({ id, label, count, icon: Icon }) => {
            const selected = activeTab === id;
            return (
              <button
                key={id}
                id={`crew-tab-${id}`}
                type="button"
                role="tab"
                aria-selected={selected}
                aria-controls={`crew-panel-${id}`}
                onClick={() => setActiveTab(id)}
                className={`flex-1 min-w-[120px] inline-flex items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold transition-colors ${
                  selected
                    ? 'bg-sky-500/15 text-sky-400 border border-sky-500/30'
                    : 'text-slate-400 hover:text-white hover:bg-slate-800/60 border border-transparent'
                }`}
              >
                <Icon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>{label}</span>
                {count !== undefined && (
                  <span className="rounded-full bg-slate-800 px-1.5 py-0.5 text-xs font-mono tabular-nums text-slate-300">
                    {count}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {activeTab === 'wallet' && (
          <div id="crew-panel-wallet" role="tabpanel" aria-labelledby="crew-tab-wallet" className="space-y-4">
            <MemberVouchersTracker
              language={language}
              vouchers={account.vouchers ?? []}
              giftCards={account.giftCards ?? []}
              memberEmail={user?.email ?? null}
            />
            <MemberVoucherConverter
              language={language}
              balanceIls={account.balanceIls}
              rankId={resolveConverterRankId(account)}
              copy={copy}
              nextGiftCardEligibleAt={account.nextGiftCardEligibleAt ?? null}
              getAuthHeaders={getWixMemberAuthHeaders}
              onBalanceUpdated={(remainingBalanceIls) =>
                setAccount((prev) => (prev ? { ...prev, balanceIls: remainingBalanceIls } : prev))
              }
              onVoucherCreated={handleVoucherCreated}
              onGiftCardCreated={handleGiftCardCreated}
            />
          </div>
        )}

        {activeTab === 'wingman' && (
          <div id="crew-panel-wingman" role="tabpanel" aria-labelledby="crew-tab-wingman">
            <MemberWingmanReferralCard language={language} prefetchedStatus={account.referral ?? null} />
          </div>
        )}

        {activeTab === 'activity' && (
          <div id="crew-panel-activity" role="tabpanel" aria-labelledby="crew-tab-activity">
            <MemberLedgerList transactions={account.recentTransactions} language={language} />
          </div>
        )}
      </div>
    </section>
  );
}
