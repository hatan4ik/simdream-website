'use client';

import { useEffect, useRef, useState } from 'react';
import { AlertCircle, Check, Clock, Copy, Lock, Users } from 'lucide-react';
import { useLocalizedInternalHref } from '@/components/layout/navbar/use-localized-internal-href';
import { Button } from '@/components/ui/Button';
import { useAuth } from '@/lib/auth/auth-context';
import type { Language } from '@/lib/i18n/translations';
import { useLocalizedCopy } from '@/lib/i18n/use-localized-copy';
import { useNamespaceCopyForLanguage } from '@/lib/i18n/use-namespace-copy';
import type { DashboardVouchersCopy } from '@/lib/loyalty/dashboard-vouchers-copy';
import {
  WINGMAN_ANNUAL_CAP,
  WINGMAN_FRIEND_PROMO_ILS,
  WINGMAN_REFERRAL_MIN_DURATION_MINUTES,
  WINGMAN_REFERRER_GIFTCARD_ILS,
} from '@/lib/loyalty/loyalty-rules';
import { loadCrewClubPhase2Copy } from '@/lib/loyalty/load-phase2-copy';
import { CREW_CLUB_PHASE2_COPY_EN } from '@/lib/loyalty/phase2-copy/en';
import { getWixMemberAuthHeaders } from '@/lib/wix/member-auth-headers';
import { BidiText } from './BidiText';
import { WingmanInviteComposer } from './WingmanInviteComposer';

export interface WingmanReferralStatusSummary {
  unlocked: boolean;
  referralCode: string | null;
  annualRewardedCount: number;
  pendingCount: number;
  annualCap: number;
  friendDiscountIls: number;
  referrerGiftCardIls: number;
  minFlightMinutes: number;
}

interface ReferralStatusResponse extends WingmanReferralStatusSummary {
  enabled: true;
}

interface MemberWingmanReferralCardProps {
  language: Language;
  /** Pre-fetched referral summary from `/api/loyalty/account?include=referral` to avoid a duplicate snapshot round-trip. */
  prefetchedStatus?: WingmanReferralStatusSummary | null;
  vouchersCopy?: DashboardVouchersCopy;
}

function normalizeReferralFields(parsed: Record<string, unknown>): ReferralStatusResponse {
  return {
    enabled: true,
    unlocked: parsed.unlocked === true,
    referralCode: typeof parsed.referralCode === 'string' && parsed.referralCode.trim() ? parsed.referralCode.trim() : null,
    annualRewardedCount:
      typeof parsed.annualRewardedCount === 'number' && Number.isFinite(parsed.annualRewardedCount)
        ? Math.max(0, Math.floor(parsed.annualRewardedCount))
        : 0,
    pendingCount:
      typeof parsed.pendingCount === 'number' && Number.isFinite(parsed.pendingCount)
        ? Math.max(0, Math.floor(parsed.pendingCount))
        : 0,
    annualCap:
      typeof parsed.annualCap === 'number' && Number.isFinite(parsed.annualCap)
        ? Math.max(1, Math.floor(parsed.annualCap))
        : WINGMAN_ANNUAL_CAP,
    friendDiscountIls:
      typeof parsed.friendDiscountIls === 'number' && Number.isFinite(parsed.friendDiscountIls)
        ? Math.max(0, Math.floor(parsed.friendDiscountIls))
        : WINGMAN_FRIEND_PROMO_ILS,
    referrerGiftCardIls:
      typeof parsed.referrerGiftCardIls === 'number' && Number.isFinite(parsed.referrerGiftCardIls)
        ? Math.max(0, Math.floor(parsed.referrerGiftCardIls))
        : WINGMAN_REFERRER_GIFTCARD_ILS,
    minFlightMinutes:
      typeof parsed.minFlightMinutes === 'number' && Number.isFinite(parsed.minFlightMinutes)
        ? Math.max(0, Math.floor(parsed.minFlightMinutes))
        : WINGMAN_REFERRAL_MIN_DURATION_MINUTES,
  };
}

function parseReferralStatus(data: unknown): ReferralStatusResponse | null {
  if (!data || typeof data !== 'object') return null;
  const parsed = data as Record<string, unknown>;
  if (parsed.enabled !== true) return null;
  return normalizeReferralFields(parsed);
}

export function MemberWingmanReferralCard({ language, prefetchedStatus, vouchersCopy }: MemberWingmanReferralCardProps) {
  const { user } = useAuth();
  const localHref = useLocalizedInternalHref();
  const copy = useLocalizedCopy(language, 'en', CREW_CLUB_PHASE2_COPY_EN, loadCrewClubPhase2Copy).referralDashboard;
  const vCopy = useNamespaceCopyForLanguage('dashboard-vouchers', language, undefined, vouchersCopy);

  const [status, setStatus] = useState<ReferralStatusResponse | null>(() =>
    prefetchedStatus ? normalizeReferralFields(prefetchedStatus as unknown as Record<string, unknown>) : null
  );
  const [copied, setCopied] = useState(false);
  const copiedTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => () => {
    if (copiedTimerRef.current) clearTimeout(copiedTimerRef.current);
  }, []);

  useEffect(() => {
    if (prefetchedStatus !== undefined) {
      setStatus(
        prefetchedStatus ? normalizeReferralFields(prefetchedStatus as unknown as Record<string, unknown>) : null
      );
      return;
    }
    if (!user) {
      setStatus(null);
      return;
    }
    const controller = new AbortController();
    let active = true;

    void (async () => {
      try {
        const headers = await getWixMemberAuthHeaders();
        if (!active || controller.signal.aborted) return;
        const response = await fetch('/api/loyalty/referral', {
          headers,
          cache: 'no-store',
          signal: controller.signal,
        });
        const data: unknown = await response.json().catch(() => null);
        if (active) setStatus(response.ok ? parseReferralStatus(data) : null);
      } catch (err: unknown) {
        if (err instanceof Error && err.name === 'AbortError') return;
        if (active) setStatus(null);
      }
    })();

    return () => {
      active = false;
      controller.abort();
    };
  }, [user?.id, prefetchedStatus]);

  const sharePath = status?.referralCode
    ? `${localHref('/crew-club')}?ref=${encodeURIComponent(status.referralCode)}`
    : '';
  const origin = typeof window !== 'undefined' ? window.location.origin : '';
  const shareUrl = sharePath ? `${origin}${sharePath}` : '';

  const handleCopyLink = async () => {
    if (!shareUrl || typeof navigator === 'undefined' || !navigator.clipboard) return;
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      if (copiedTimerRef.current) clearTimeout(copiedTimerRef.current);
      copiedTimerRef.current = setTimeout(() => setCopied(false), 2500);
    } catch {
      // Clipboard may be unavailable; the link remains visible for manual copy.
    }
  };

  const [capBefore, capAfter = ''] = copy.annualCapLabel.split('{used} / {cap}');

  return (
    <div
      className="rounded-xl border border-slate-800 bg-slate-950/60 p-4 space-y-3"
      data-wingman-referral-card
    >
      <div className="space-y-1">
        <h3 className="text-sm font-bold text-white flex items-center gap-2">
          <Users className="w-4 h-4 text-sky-400 shrink-0" aria-hidden="true" />
          <span>{copy.title}</span>
        </h3>
        <p className="text-xs text-slate-400">
          <BidiText text={copy.subtitle} />
        </p>
      </div>

      {!status ? (
        <div
          className="rounded-lg border border-slate-800 bg-slate-950/50 p-3 flex items-start gap-2.5 text-xs text-slate-300"
          data-wingman-unavailable
        >
          <AlertCircle className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" aria-hidden="true" />
          <p className="leading-relaxed">
            <BidiText text={vCopy.referralUnavailableNotice} />
          </p>
        </div>
      ) : !status.unlocked ? (
        <div
          className="rounded-lg border border-slate-800 bg-slate-950/50 p-3 flex items-start gap-2.5 text-xs text-slate-300"
          data-wingman-locked
        >
          <Lock className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" aria-hidden="true" />
          <p className="leading-relaxed">
            <BidiText text={copy.lockedNotice} />
          </p>
        </div>
      ) : !status.referralCode ? (
        <div
          className="rounded-lg border border-slate-800 bg-slate-950/50 p-3 flex items-start gap-2.5 text-xs text-slate-300"
          data-wingman-unavailable
        >
          <AlertCircle className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" aria-hidden="true" />
          <p className="leading-relaxed">
            <BidiText text={vCopy.referralUnavailableNotice} />
          </p>
        </div>
      ) : (
        <div className="space-y-3" data-wingman-unlocked>
          <div className="space-y-1.5">
            <p className="text-xs font-medium text-slate-300">{copy.linkLabel}</p>
            <div className="flex flex-col sm:flex-row sm:items-center gap-2">
              <div className="flex-1 min-w-0 rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs font-mono text-slate-200 overflow-x-auto whitespace-nowrap">
                <bdi dir="ltr">{shareUrl}</bdi>
              </div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => void handleCopyLink()}
                className="whitespace-nowrap shrink-0"
              >
                {copied ? (
                  <Check className="w-3.5 h-3.5 text-emerald-400" aria-hidden="true" />
                ) : (
                  <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                )}
                <span>{copied ? copy.copiedLabel : copy.copyLinkCta}</span>
              </Button>
            </div>
          </div>

          <WingmanInviteComposer
            language={language}
            shareUrl={shareUrl}
            friendDiscountIls={status.friendDiscountIls}
            vouchersCopy={vCopy}
          />

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <div className="rounded-lg border border-slate-800 bg-slate-950/50 p-3 space-y-0.5">
              <p className="text-xs text-slate-400">
                <BidiText text={copy.friendGetsLabel} />
              </p>
              <p className="text-base font-bold font-mono text-sky-400 tabular-nums">
                <bdi dir="ltr">₪{status.friendDiscountIls.toLocaleString('en-US')}</bdi>
              </p>
            </div>
            <div className="rounded-lg border border-slate-800 bg-slate-950/50 p-3 space-y-0.5">
              <p className="text-xs text-slate-400">
                <BidiText text={copy.youGetLabel} />
              </p>
              <p className="text-base font-bold font-mono text-emerald-400 tabular-nums">
                <bdi dir="ltr">₪{status.referrerGiftCardIls.toLocaleString('en-US')}</bdi>
              </p>
            </div>
          </div>

          {status.pendingCount > 0 && (
            <div
              data-wingman-pending
              className="rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-2 flex items-center gap-2 text-xs font-medium text-amber-300"
            >
              <Clock className="w-3.5 h-3.5 shrink-0 text-amber-400" aria-hidden="true" />
              <span>
                <BidiText
                  text={copy.pendingLabel
                    .replace('{count}', String(status.pendingCount))
                    .replace('{amount}', (status.pendingCount * status.referrerGiftCardIls).toLocaleString('en-US'))}
                />
              </span>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400">
            <span>
              <BidiText text={capBefore} />
              <bdi dir="ltr" className="font-mono font-semibold text-white">
                {status.annualRewardedCount} / {status.annualCap}
              </bdi>
              <BidiText text={capAfter} />
            </span>
            <span className="font-mono text-slate-300">
              <bdi dir="ltr">{status.referralCode}</bdi>
            </span>
          </div>
        </div>
      )}
    </div>
  );
}
