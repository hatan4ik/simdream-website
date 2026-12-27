'use client';

import { useEffect, useRef, useState, type KeyboardEvent } from 'react';
import Link from 'next/link';
import { AlertCircle, ArrowUpRight, Award, History, Ticket, Users, Zap } from 'lucide-react';
import { useLocalizedInternalHref } from '@/components/layout/navbar/use-localized-internal-href';
import { Badge } from '@/components/ui/Badge';
import { Button, buttonClassName } from '@/components/ui/Button';
import { useAuth } from '@/lib/auth/auth-context';
import { useLanguage } from '@/lib/i18n/language-context';
import { useNamespaceCopy, useNamespaceCopyForLanguage } from '@/lib/i18n/use-namespace-copy';
import { DASHBOARD_VOUCHERS_COPY_HE, type DashboardVouchersCopy } from '@/lib/loyalty/dashboard-vouchers-he';
import { DIRECT_REDEEM_POINTS_PER_ILS, REDEEM_MIN_POINTS } from '@/lib/loyalty/loyalty-rules';
import { CREW_CLUB_MEMBER_COPY_HE } from '@/lib/loyalty/member-copy/he';
import { getConverterShortLabels } from '@/lib/loyalty/points-unit';
import { clearUnauthorizedWixSession, getWixMemberAuthHeaders, isWixBrowserClientConfigured } from '@/lib/wix/member-client-config';
import { BidiText } from '@/components/ui/BidiText';
import { formatCrewDate, formatCrewNumber } from './format-crew-date';
import {
  applyLocalGiftCardCreated,
  applyLocalSocialClaim,
  applyLocalVoucherCreated,
  parseLoyaltyAccountResponse,
  resolveConverterRankId,
  type LoyaltyAccountResponse,
} from './loyalty-account-parser';
import { MemberLedgerList } from './MemberLedgerList';
import { MemberRankPerksBar } from './MemberRankPerksBar';
import { MemberSocialFollowCard } from './MemberSocialFollowCard';
import { MemberVoucherConverter } from './MemberVoucherConverter';
import { MemberVouchersTracker } from './MemberVouchersTracker';
import { MemberWingmanReferralCard } from './MemberWingmanReferralCard';

export {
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

export function MemberCrewClubPanel({ vouchersCopy }: { vouchersCopy?: DashboardVouchersCopy } = {}) {
  const { user } = useAuth();
  const { language, isRTL } = useLanguage();
  const localHref = useLocalizedInternalHref();
  const copy = useNamespaceCopy('crew-club-member', 'he', CREW_CLUB_MEMBER_COPY_HE).dashboard;
  const vCopy = useNamespaceCopyForLanguage(
    'dashboard-vouchers',
    language,
    vouchersCopy ? undefined : 'he',
    vouchersCopy ?? DASHBOARD_VOUCHERS_COPY_HE
  );
  const shortLabels = getConverterShortLabels(language);

  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [reloadSeq, setReloadSeq] = useState(0);
  const [account, setAccount] = useState<LoyaltyAccountResponse | null>(null);
  const [activeTab, setActiveTab] = useState<CrewClubTab>('wallet');
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const handleRefreshAccount = () => setReloadSeq((n) => n + 1);

  useEffect(() => {
    const controller = new AbortController();
    let active = true;

    async function loadAccount() {
      if (!user) {
        if (active) { setAccount(null); setLoadError(false); setLoading(false); }
        return;
      }
      setLoading(true);
      setLoadError(false);
      try {
        const headers = await getWixMemberAuthHeaders();
        if (!active || controller.signal.aborted) return;
        if (isWixBrowserClientConfigured() && !headers.Authorization) {
          if (active) { setAccount(null); setLoadError(false); }
          return;
        }
        const response = await fetch('/api/loyalty/account?include=referral,vouchers', {
          headers,
          cache: 'no-store',
          signal: controller.signal,
        });
        const data: unknown = await response.json().catch(() => null);
        if (!active || controller.signal.aborted) return;
        if (!response.ok) {
          if (response.status === 401) {
            await clearUnauthorizedWixSession();
            if (active) { setAccount(null); setLoadError(false); }
            return;
          }
          if (active) setLoadError(true);
          return;
        }
        if (!data || typeof data !== 'object') {
          if (active) setLoadError(true);
          return;
        }
        if (active) {
          setAccount(parseLoyaltyAccountResponse(data));
          setLoadError(false);
        }
      } catch (err: unknown) {
        if (err instanceof Error && err.name === 'AbortError') return;
        if (active) setLoadError(true);
      } finally {
        if (active) setLoading(false);
      }
    }

    void loadAccount();
    return () => {
      active = false;
      controller.abort();
    };
  }, [user?.id, reloadSeq]);

  if (loading && !account) {
    return (
      <section role="status" aria-busy="true" aria-label={copy.title} className="rounded-2xl border border-slate-800 bg-slate-900/60 p-5 text-sm text-slate-400">
        {copy.loading}
      </section>
    );
  }

  if (!account && loadError) {
    return (
      <section
        aria-label={copy.title}
        data-crew-club-load-error
        className="rounded-2xl border border-slate-800 bg-slate-900/60 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
      >
        <div className="flex items-start gap-2.5 min-w-0">
          <AlertCircle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" aria-hidden="true" />
          <p className="text-sm text-slate-300 leading-relaxed"><BidiText text={vCopy.loadErrorNotice} /></p>
        </div>
        <Button type="button" variant="outline" size="sm" onClick={handleRefreshAccount} className="whitespace-nowrap shrink-0">
          {vCopy.retryCta}
        </Button>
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

  const handleVoucherCreated = (
    voucher: { id?: string; code: string; amountIls: number; scope: 'flight' | 'plan' },
    pointsSpent: number
  ) => setAccount((prev) => (prev ? applyLocalVoucherCreated(prev, voucher, pointsSpent, vCopy) : prev));

  const handleGiftCardCreated = (gc: {
    id: string;
    codeSuffix: string;
    amountIls: number;
    recipientEmail?: string;
    recipientName?: string;
    nextEligibleAt: string | null;
  }) => setAccount((prev) => (prev ? applyLocalGiftCardCreated(prev, gc, user, vCopy.giftCardTitle) : prev));

  const tabs: Array<{ id: CrewClubTab; label: string; count?: number; icon: typeof Ticket }> = [
    { id: 'wallet', label: vCopy.tabWallet, ...(walletActiveCount > 0 ? { count: walletActiveCount } : {}), icon: Ticket },
    { id: 'wingman', label: vCopy.tabWingman, icon: Users },
    { id: 'activity', label: vCopy.tabActivity, ...(account.recentTransactions.length > 0 ? { count: account.recentTransactions.length } : {}), icon: History },
  ];

  const handleTabKeyDown = (event: KeyboardEvent<HTMLButtonElement>, index: number) => {
    let nextIndex = -1;
    if (event.key === 'ArrowRight') nextIndex = (index + (isRTL ? -1 : 1) + tabs.length) % tabs.length;
    else if (event.key === 'ArrowLeft') nextIndex = (index + (isRTL ? 1 : -1) + tabs.length) % tabs.length;
    else if (event.key === 'Home') nextIndex = 0;
    else if (event.key === 'End') nextIndex = tabs.length - 1;
    if (nextIndex < 0) return;
    event.preventDefault();
    setActiveTab(tabs[nextIndex].id);
    tabRefs.current[nextIndex]?.focus();
  };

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
            <bdi dir="ltr">{formatCrewNumber(account.balanceIls, language)}</bdi>{' '}
            <span className="text-base font-semibold">{shortLabels.ptsUnit}</span>
          </p>
          <p className="text-xs text-slate-300 tabular-nums">
            <BidiText
              text={shortLabels.checkoutValueHint.replace(
                '{ils}',
                formatCrewNumber(Math.floor(account.balanceIls / DIRECT_REDEEM_POINTS_PER_ILS), language)
              )}
            />
          </p>
          <p className="text-xs text-slate-400 leading-relaxed"><BidiText text={copy.neverExpiresHint} /></p>
          {account.balanceIls >= REDEEM_MIN_POINTS && (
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
                  `₪${formatCrewNumber(account.qualifyingSpendIls24m, language)}/₪${formatCrewNumber(nextRank.minSpendIls24m, language)}`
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
          {tabs.map(({ id, label, count, icon: Icon }, index) => {
            const selected = activeTab === id;
            return (
              <button
                key={id}
                ref={(el) => { tabRefs.current[index] = el; }}
                id={`crew-tab-${id}`}
                type="button"
                role="tab"
                tabIndex={selected ? 0 : -1}
                aria-selected={selected}
                aria-controls={selected ? `crew-panel-${id}` : undefined}
                onClick={() => setActiveTab(id)}
                onKeyDown={(event) => handleTabKeyDown(event, index)}
                className={`flex-1 min-h-[44px] min-w-[120px] inline-flex items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 ${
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
            <MemberSocialFollowCard
              language={language}
              transactions={account.recentTransactions}
              getAuthHeaders={getWixMemberAuthHeaders}
              onSocialClaimed={(channel, balanceIls, pointsAwarded) =>
                setAccount((prev) => (prev ? applyLocalSocialClaim(prev, channel, balanceIls, pointsAwarded) : prev))
              }
              onUnauthorized={clearUnauthorizedWixSession}
            />
            <MemberVouchersTracker
              language={language}
              vouchers={account.vouchers ?? []}
              giftCards={account.giftCards ?? []}
              memberEmail={user?.email ?? null}
              vouchersCopy={vCopy}
            />
            <MemberVoucherConverter
              language={language}
              balanceIls={account.balanceIls}
              rankId={resolveConverterRankId(account)}
              memberRankId={account.rank.id}
              copy={copy}
              vouchersCopy={vCopy}
              getAuthHeaders={getWixMemberAuthHeaders}
              onBalanceUpdated={(remainingBalanceIls) =>
                setAccount((prev) => (prev ? { ...prev, balanceIls: remainingBalanceIls } : prev))
              }
              onVoucherCreated={handleVoucherCreated}
              onGiftCardCreated={handleGiftCardCreated}
              onRefreshAccount={handleRefreshAccount}
              onUnauthorized={clearUnauthorizedWixSession}
            />
          </div>
        )}

        {activeTab === 'wingman' && (
          <div id="crew-panel-wingman" role="tabpanel" aria-labelledby="crew-tab-wingman">
            <MemberWingmanReferralCard language={language} prefetchedStatus={account.referral} vouchersCopy={vCopy} />
          </div>
        )}

        {activeTab === 'activity' && (
          <div id="crew-panel-activity" role="tabpanel" aria-labelledby="crew-tab-activity">
            <MemberLedgerList transactions={account.recentTransactions} language={language} vouchersCopy={vCopy} />
          </div>
        )}
      </div>
    </section>
  );
}
