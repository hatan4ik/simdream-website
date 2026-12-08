'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Award, Sparkles, Zap } from 'lucide-react';
import { useLocalizedInternalHref } from '@/components/layout/navbar/use-localized-internal-href';
import { Badge } from '@/components/ui/Badge';
import { buttonClassName } from '@/components/ui/Button';
import { useAuth } from '@/lib/auth/auth-context';
import { useLanguage, type Language } from '@/lib/i18n/language-context';
import type { CrewRankSpec } from '@/lib/loyalty/loyalty-rules';
import { getCrewClubMemberCopy } from '@/lib/loyalty/member-copy';
import { BidiText } from './BidiText';
import { MemberLedgerList, type MemberLedgerTransaction } from './MemberLedgerList';
import { MemberRankPerksBar } from './MemberRankPerksBar';
import { MemberVoucherConverter } from './MemberVoucherConverter';
import {
  MemberWingmanReferralCard,
  type WingmanReferralStatusSummary,
} from './MemberWingmanReferralCard';

interface LoyaltyAccountResponse {
  enabled: true;
  accountId: string | null;
  balanceIls: number;
  totalEarnedIls: number;
  rank: CrewRankSpec;
  nextRank: CrewRankSpec | null;
  qualifyingFlights24m: number;
  qualifyingSpendIls24m: number;
  withinCurrencyWindow: boolean;
  currencyWindowEndsAt: string | null;
  recentTransactions: MemberLedgerTransaction[];
  referral?: WingmanReferralStatusSummary | null;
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
    const amountIls =
      typeof row.amountIls === 'number' && Number.isFinite(row.amountIls) ? Math.round(row.amountIls) : 0;
    items.push({
      id: typeof row.id === 'string' ? row.id : '',
      type,
      amountIls,
      description: typeof row.description === 'string' ? row.description : '',
      createdAt: typeof row.createdAt === 'string' ? row.createdAt : '',
    });
  }
  return items;
}

const DATE_LOCALES: Record<Language, string> = {
  en: 'en-GB',
  he: 'he-IL',
  ru: 'ru-RU',
  fr: 'fr-FR',
  ar: 'ar-u-nu-latn',
  es: 'es-ES',
  de: 'de-DE',
};

function formatCurrencyEndDate(iso: string, language: Language): string {
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return iso.slice(0, 10);
  return new Intl.DateTimeFormat(DATE_LOCALES[language] ?? DATE_LOCALES.en, {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(parsed);
}

async function getMemberAuthHeaders(): Promise<HeadersInit> {
  const headers: Record<string, string> = {};
  const { isWixBrowserClientConfigured, getWixMemberAccessToken } = await import('@/lib/wix/member-client');
  if (isWixBrowserClientConfigured()) {
    const token = await getWixMemberAccessToken();
    if (token) headers.Authorization = `Bearer ${token}`;
  }
  return headers;
}

export function MemberCrewClubPanel() {
  const { user } = useAuth();
  const { language } = useLanguage();
  const localHref = useLocalizedInternalHref();
  const copy = getCrewClubMemberCopy(language).dashboard;

  const [loading, setLoading] = useState(true);
  const [account, setAccount] = useState<LoyaltyAccountResponse | null>(null);

  useEffect(() => {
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
        const headers = await getMemberAuthHeaders();
        const response = await fetch('/api/loyalty/account?include=referral', { headers, cache: 'no-store' });
        const data: unknown = await response.json().catch(() => null);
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
        if (active) {
          const enabled = Boolean(
            data && typeof data === 'object' && 'enabled' in data && (data as { enabled?: unknown }).enabled === true
          );
          setAccount(
            enabled
              ? {
                  ...(data as LoyaltyAccountResponse),
                  recentTransactions: parseRecentTransactions(
                    (data as { recentTransactions?: unknown }).recentTransactions
                  ),
                }
              : null
          );
        }
      } catch {
        if (active) setAccount(null);
      } finally {
        if (active) setLoading(false);
      }
    }

    void loadAccount();
    return () => {
      active = false;
    };
  }, [user?.id]);

  if (loading) {
    return (
      <section
        aria-label={copy.title}
        className="rounded-2xl border border-slate-800 bg-slate-900/60 p-5 text-sm text-slate-400"
      >
        {copy.loading}
      </section>
    );
  }

  if (!account) {
    return (
      <section
        aria-label={copy.previewTitle}
        className="rounded-2xl border border-slate-800 bg-slate-900/60 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
      >
        <div className="space-y-1 min-w-0">
          <div className="inline-flex items-center gap-2 text-xs font-semibold text-sky-400">
            <Award className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>{copy.previewTitle}</span>
          </div>
          <p className="text-sm text-slate-300 leading-relaxed">
            <BidiText text={copy.previewSubtitle} />
          </p>
        </div>
        <Link
          href={localHref('/crew-club')}
          data-ui-control="button"
          data-button-variant="outline"
          className={buttonClassName('outline', 'sm', 'whitespace-nowrap shrink-0')}
        >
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
        .replace(
          '{spend}',
          `₪${account.qualifyingSpendIls24m.toLocaleString('en-US')}/₪${nextRank.minSpendIls24m.toLocaleString('en-US')}`
        )
    : null;
  const [currencyBefore, currencyAfter = ''] = copy.currencyActive.split('{date}');

  return (
    <section
      aria-label={copy.title}
      className="rounded-2xl border border-sky-500/25 bg-slate-900/80 p-5 sm:p-6 space-y-5"
      data-crew-club-panel
    >
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
        <div className="space-y-1.5 min-w-0">
          <Badge variant="sky">
            <Award className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{copy.rankNames[account.rank.id]}</span>
          </Badge>
          <h2 className="text-xl font-bold text-white">{copy.title}</h2>
          <p className="text-sm text-slate-300"><BidiText text={copy.subtitle} /></p>
        </div>
        <Link href={localHref('/crew-club')} className="text-xs font-semibold text-sky-400 hover:underline shrink-0">
          {copy.rulesLink}
        </Link>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="rounded-xl border border-slate-800 bg-slate-950/60 p-4 space-y-1 sd-card-lift">
          <span className="text-xs font-semibold text-slate-400">{copy.balanceLabel}</span>
          <p className="text-2xl font-black text-sky-400 font-mono tabular-nums">
            <bdi dir="ltr">₪{account.balanceIls.toLocaleString('en-US')}</bdi>
          </p>
          <p className="text-xs text-slate-400 leading-relaxed"><BidiText text={copy.neverExpiresHint} /></p>
        </div>

        <div className="rounded-xl border border-slate-800 bg-slate-950/60 p-4 space-y-2 sd-card-lift">
          <span className="text-xs font-semibold text-slate-400">{copy.rankLabel}</span>
          <p className="text-lg font-bold text-white">{copy.rankNames[account.rank.id]}</p>
          {nextRank && progressSummary ? (
            <div className="space-y-1.5">
              <div
                role="progressbar"
                aria-valuenow={progressPercent}
                aria-valuemin={0}
                aria-valuemax={100}
                aria-label={copy.rankLabel}
                className="h-2 w-full rounded-full bg-slate-800 overflow-hidden"
              >
                <div className="h-full rounded-full bg-sky-400" style={{ width: `${progressPercent}%` }} />
              </div>
              <p className="text-xs text-slate-400"><BidiText text={progressSummary} /></p>
            </div>
          ) : (
            <Badge variant="emerald">
              <Sparkles className="w-3 h-3" aria-hidden="true" />
              <span>{copy.topRankBadge}</span>
            </Badge>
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
              <bdi dir="ltr">{formatCurrencyEndDate(account.currencyWindowEndsAt, language)}</bdi>
              <BidiText text={currencyAfter} />
            </p>
          ) : (
            <p className="text-xs text-slate-300 leading-relaxed"><BidiText text={copy.currencyInactive} /></p>
          )}
        </div>
      </div>

      <MemberRankPerksBar rank={account.rank} language={language} />

      <MemberVoucherConverter
        balanceIls={account.balanceIls}
        copy={copy}
        getAuthHeaders={getMemberAuthHeaders}
        onBalanceUpdated={(remainingBalanceIls) =>
          setAccount((prev) => (prev ? { ...prev, balanceIls: remainingBalanceIls } : prev))
        }
      />

      <MemberWingmanReferralCard language={language} prefetchedStatus={account.referral ?? null} />

      <MemberLedgerList transactions={account.recentTransactions} language={language} />
    </section>
  );
}
