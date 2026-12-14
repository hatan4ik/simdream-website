'use client';

import { useEffect, useRef, useState, type FormEvent } from 'react';
import Link from 'next/link';
import { ArrowUpRight, Check, Copy, Gift, Mail, Send } from 'lucide-react';
import { useLocalizedInternalHref } from '@/components/layout/navbar/use-localized-internal-href';
import { Badge } from '@/components/ui/Badge';
import { Button, buttonClassName } from '@/components/ui/Button';
import type { Language } from '@/lib/i18n/translations';
import { useNamespaceCopyForLanguage } from '@/lib/i18n/use-namespace-copy';
import { DASHBOARD_VOUCHERS_COPY_HE, type DashboardVouchersCopy } from '@/lib/loyalty/dashboard-vouchers-he';
import {
  FRIEND_GIFTCARD_CONVERSION_POINTS,
  REDEEM_MIN_POINTS,
  type CrewRankId,
  type TierVoucherSpec,
} from '@/lib/loyalty/loyalty-rules';
import type { CrewClubDashboardCopy } from '@/lib/loyalty/member-copy/types';
import { getConverterShortLabels } from '@/lib/loyalty/points-unit';
import { getWixMemberAuthHeaders } from '@/lib/wix/member-client-config';
import { BidiText } from '@/components/ui/BidiText';
import {
  acquirePendingIdempotencyKey, buildGiftCardConvertPayload, buildVoucherConverterOptions,
  clearUnauthorizedWixSession, formatPointsLabel, isValidEmail, parseCouponConvertResult,
  parseGiftCardConvertResult, resolveCoupon409Error, resolveGiftCard409Error,
  shouldClearPendingIdempotencyKey, type CreatedGiftCardResult, type CreatedVoucherResult,
  type PendingIdempotencyState, type VoucherScope,
} from './voucher-converter-helpers';

export {
  acquirePendingIdempotencyKey, buildGiftCardConvertPayload, parseGiftCardConvertResult,
  resolveCoupon409Error, resolveGiftCard409Error, shouldClearPendingIdempotencyKey,
  type CreatedGiftCardResult, type CreatedVoucherResult, type PendingIdempotencyState,
} from './voucher-converter-helpers';

const INPUT_CLASS =
  'w-full rounded-lg bg-slate-950 border border-slate-700 px-3 py-2 text-base sm:text-sm text-white placeholder:text-slate-400 focus:outline-none focus:border-sky-500';

interface MemberVoucherConverterProps {
  language: Language;
  balanceIls: number;
  rankId?: CrewRankId;
  memberRankId?: CrewRankId;
  copy: CrewClubDashboardCopy;
  vouchersCopy?: DashboardVouchersCopy;
  getAuthHeaders?: () => Promise<HeadersInit>;
  onBalanceUpdated: (remainingBalanceIls: number) => void;
  onVoucherCreated?: (voucher: CreatedVoucherResult, pointsSpent: number) => void;
  onGiftCardCreated?: (gc: CreatedGiftCardResult) => void;
  onRefreshAccount?: () => void;
  onUnauthorized?: () => void | Promise<void>;
}

export function MemberVoucherConverter({
  language,
  balanceIls,
  rankId = 'cadet',
  memberRankId,
  copy,
  vouchersCopy,
  getAuthHeaders = getWixMemberAuthHeaders,
  onBalanceUpdated,
  onVoucherCreated,
  onGiftCardCreated,
  onRefreshAccount,
  onUnauthorized,
}: MemberVoucherConverterProps) {
  const localHref = useLocalizedInternalHref();
  const vCopy = useNamespaceCopyForLanguage(
    'dashboard-vouchers',
    language,
    vouchersCopy ? undefined : 'he',
    vouchersCopy ?? DASHBOARD_VOUCHERS_COPY_HE
  );
  const shortLabels = getConverterShortLabels(language);
  const [convertingKey, setConvertingKey] = useState<string | null>(null);
  const [convertError, setConvertError] = useState<string | null>(null);
  const [convertedVoucher, setConvertedVoucher] = useState<CreatedVoucherResult | null>(null);
  const [copiedCode, setCopiedCode] = useState<string | null>(null);
  const [giftCardOpen, setGiftCardOpen] = useState(false);
  const [friendName, setFriendName] = useState('');
  const [friendEmail, setFriendEmail] = useState('');
  const [personalMessage, setPersonalMessage] = useState('');
  const [issuingGiftCard, setIssuingGiftCard] = useState(false);
  const [giftCardError, setGiftCardError] = useState<string | null>(null);
  const [giftCardEmailInvalid, setGiftCardEmailInvalid] = useState(false);
  const [createdGiftCard, setCreatedGiftCard] = useState<CreatedGiftCardResult | null>(null);
  const pendingCouponKeyRef = useRef<PendingIdempotencyState | null>(null);
  const pendingGiftCardKeyRef = useRef<PendingIdempotencyState | null>(null);
  const convertInFlightRef = useRef(false);
  const giftCardInFlightRef = useRef(false);
  const copiedTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => () => {
    if (copiedTimerRef.current) clearTimeout(copiedTimerRef.current);
  }, []);

  const hasEnoughPointsForGiftCard = balanceIls >= FRIEND_GIFTCARD_CONVERSION_POINTS;
  const giftCardMissingPts = Math.max(0, FRIEND_GIFTCARD_CONVERSION_POINTS - balanceIls);
  const showRankMismatchNote = Boolean(memberRankId && memberRankId !== rankId);
  const formatPts = (pts: number) => formatPointsLabel(pts, shortLabels.ptsUnit);
  const options = buildVoucherConverterOptions(rankId, shortLabels);
  const hasInsufficientVoucherOption = options.some((opt) => balanceIls < opt.spec.pointsCost);
  const friendGiftCardButtonLabel = shortLabels.friendGiftCardCta.replace('{pts}', formatPts(FRIEND_GIFTCARD_CONVERSION_POINTS));

  const handleCopy = async (code: string) => {
    if (!code || typeof navigator === 'undefined' || !navigator.clipboard) return;
    try {
      await navigator.clipboard.writeText(code);
      setCopiedCode(code);
      if (copiedTimerRef.current) clearTimeout(copiedTimerRef.current);
      copiedTimerRef.current = setTimeout(() => setCopiedCode(null), 2500);
    } catch {
      // Clipboard may be unavailable; code stays visible for manual copy.
    }
  };

  const handleUnauthorized = () => { void (onUnauthorized ?? clearUnauthorizedWixSession)(); };

  const handleConvert = async (spec: TierVoucherSpec, scope: VoucherScope) => {
    const optionKey = `${scope}:${spec.amountIls}`;
    if (balanceIls < spec.pointsCost || convertingKey !== null || convertInFlightRef.current) return;
    convertInFlightRef.current = true;
    setConvertingKey(optionKey);
    setConvertError(null);
    setCopiedCode(null);
    try {
      const authHeaders = await getAuthHeaders();
      const pending = acquirePendingIdempotencyKey(pendingCouponKeyRef.current, optionKey);
      pendingCouponKeyRef.current = pending;
      const response = await fetch('/api/loyalty/convert-coupon', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...authHeaders },
        body: JSON.stringify({ amountIls: spec.amountIls, scope, idempotencyKey: pending.idempotencyKey }),
      });
      if (shouldClearPendingIdempotencyKey(response.status)) pendingCouponKeyRef.current = null;
      if (response.status === 401) { handleUnauthorized(); return setConvertError(copy.convertError); }
      const data: unknown = await response.json().catch(() => null);
      const parsed = data && typeof data === 'object' ? (data as Record<string, unknown>) : null;
      if (response.status === 409) {
        if (parsed?.code === 'tier-mismatch') onRefreshAccount?.();
        return setConvertError(resolveCoupon409Error(parsed, copy));
      }
      const result = response.ok ? parseCouponConvertResult(parsed, spec.amountIls, scope) : null;
      if (!result) return setConvertError(copy.convertError);
      setConvertedVoucher(result.voucher);
      onBalanceUpdated(result.remainingBalanceIls);
      onVoucherCreated?.(result.voucher, spec.pointsCost);
    } catch {
      setConvertError(copy.convertError);
    } finally {
      convertInFlightRef.current = false;
      setConvertingKey(null);
    }
  };

  const handleIssueGiftCard = async (event: FormEvent) => {
    event.preventDefault();
    if (!hasEnoughPointsForGiftCard || issuingGiftCard || giftCardInFlightRef.current) return;
    const trimmedName = friendName.trim();
    const trimmedEmail = friendEmail.trim();
    if (trimmedEmail && !isValidEmail(trimmedEmail)) {
      setGiftCardEmailInvalid(true);
      setGiftCardError(vCopy.invalidEmailError);
      return;
    }
    giftCardInFlightRef.current = true;
    setGiftCardEmailInvalid(false);
    setIssuingGiftCard(true);
    setGiftCardError(null);
    setCopiedCode(null);
    try {
      const authHeaders = await getAuthHeaders();
      const pending = acquirePendingIdempotencyKey(pendingGiftCardKeyRef.current, 'gift-card');
      pendingGiftCardKeyRef.current = pending;
      const payload = buildGiftCardConvertPayload({
        friendName: trimmedName, friendEmail: trimmedEmail, personalMessage, idempotencyKey: pending.idempotencyKey,
      });
      const response = await fetch('/api/loyalty/convert-gift-card', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...authHeaders },
        body: JSON.stringify(payload),
      });
      if (shouldClearPendingIdempotencyKey(response.status)) pendingGiftCardKeyRef.current = null;
      if (response.status === 401) { handleUnauthorized(); return setGiftCardError(vCopy.giftCardError); }
      const data: unknown = await response.json().catch(() => null);
      const parsed = data && typeof data === 'object' ? (data as Record<string, unknown>) : null;
      if (response.status === 409) {
        return setGiftCardError(
          resolveGiftCard409Error(parsed, { insufficientBalanceError: copy.insufficientBalanceError, giftCardError: vCopy.giftCardError }).message
        );
      }
      const converted = response.ok ? parseGiftCardConvertResult(data, { friendName: trimmedName, friendEmail: trimmedEmail }) : null;
      if (!converted) return setGiftCardError(vCopy.giftCardError);
      setCreatedGiftCard(converted.result);
      setGiftCardOpen(false);
      setFriendName('');
      setFriendEmail('');
      setPersonalMessage('');
      onBalanceUpdated(converted.remainingBalanceIls);
      onGiftCardCreated?.(converted.result);
    } catch {
      setGiftCardError(vCopy.giftCardError);
    } finally {
      giftCardInFlightRef.current = false;
      setIssuingGiftCard(false);
    }
  };

  const voucherRedeemHref = convertedVoucher
    ? localHref(convertedVoucher.scope === 'plan' ? '/subscriptions' : `/book?voucher=${encodeURIComponent(convertedVoucher.code)}`)
    : '';

  return (
    <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
      <div className="rounded-xl border border-slate-800 bg-slate-950/60 p-4 space-y-3">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-sm font-bold text-white flex items-center gap-2">
              <Gift className="w-4 h-4 text-sky-400 shrink-0" aria-hidden="true" />
              <span><BidiText text={copy.convertTitle} /></span>
            </h3>
            <Badge variant="sky">{copy.rankNames[rankId]}</Badge>
          </div>
          <p className="text-xs text-slate-400 leading-relaxed"><BidiText text={copy.convertSubtitle} /></p>
          {showRankMismatchNote && (
            <p className="text-xs text-slate-300 leading-relaxed" data-voucher-tier-note>
              <BidiText text={vCopy.voucherTierNote} />
            </p>
          )}
        </div>
        <div className="flex flex-wrap gap-2">
          {options.map(({ scope, spec, label }) => {
            const optionKey = `${scope}:${spec.amountIls}`;
            const missingPts = Math.max(0, spec.pointsCost - balanceIls);
            return (
              <div key={optionKey} className="inline-flex flex-col items-start gap-1">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={missingPts > 0 || convertingKey !== null}
                  onClick={() => void handleConvert(spec, scope)}
                  className="text-start"
                >
                  <span>{convertingKey === optionKey ? copy.convertingLabel : <BidiText text={label} />}</span>
                </Button>
                {missingPts > 0 && (
                  <span className="text-xs text-slate-400 tabular-nums" data-voucher-deficit>
                    <BidiText text={vCopy.pointsNeededHint.replace('{pts}', formatPts(missingPts))} />
                  </span>
                )}
              </div>
            );
          })}
        </div>
        {hasInsufficientVoucherOption && balanceIls >= REDEEM_MIN_POINTS && (
          <p className="text-xs text-sky-400 leading-relaxed" data-direct-checkout-hint>
            <Link href={localHref('/book')} className="hover:underline">
              <BidiText text={vCopy.directCheckoutAvailableHint} />
            </Link>
          </p>
        )}
        <p className="text-xs text-slate-400 leading-relaxed"><BidiText text={copy.convertMinOrderHint} /></p>
        {convertError && <p role="alert" className="text-xs font-semibold text-red-300">{convertError}</p>}
        {convertedVoucher && (
          <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3 flex flex-wrap items-center justify-between gap-3">
            <div className="space-y-0.5 min-w-0">
              <p className="text-xs text-emerald-400 font-semibold">
                {convertedVoucher.scope === 'plan' ? vCopy.convertedPlanCodeTitle : copy.convertedCodeTitle}
              </p>
              <p className="text-sm font-mono font-bold text-white">
                <bdi dir="ltr">{convertedVoucher.code}</bdi>{' '}
                <span className="text-xs text-slate-300 font-normal">(<bdi dir="ltr">₪{convertedVoucher.amountIls}</bdi>)</span>
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Link href={voucherRedeemHref} data-ui-control="button" data-button-variant="outline" className={buttonClassName('outline', 'sm')}>
                <span>{vCopy.redeemVoucherCta}</span>
                <ArrowUpRight className="w-3.5 h-3.5 rtl:-scale-x-100" aria-hidden="true" />
              </Link>
              <Button type="button" variant="secondary" size="sm" onClick={() => void handleCopy(convertedVoucher.code)}>
                {copiedCode === convertedVoucher.code ? <Check className="w-3.5 h-3.5 text-emerald-400" aria-hidden="true" /> : <Copy className="w-3.5 h-3.5" aria-hidden="true" />}
                <span>{copiedCode === convertedVoucher.code ? copy.copiedLabel : copy.copyCodeLabel}</span>
              </Button>
            </div>
          </div>
        )}
      </div>

      <div className="rounded-xl border border-slate-800 bg-slate-950/60 p-4 space-y-3" data-gift-card-converter>
        <div className="space-y-1">
          <h3 className="text-sm font-bold text-white flex items-center gap-2">
            <Send className="w-4 h-4 text-orange-400 shrink-0 rtl:rotate-180" aria-hidden="true" />
            <span><BidiText text={vCopy.giftCardTitle} /></span>
          </h3>
          <p className="text-xs text-slate-400 leading-relaxed"><BidiText text={vCopy.giftCardSubtitle} /></p>
        </div>

        <div className="space-y-1.5">
          <Button
            type="button"
            variant="outline"
            size="sm"
            aria-expanded={giftCardOpen}
            disabled={!hasEnoughPointsForGiftCard || issuingGiftCard}
            onClick={() => { setGiftCardError(null); setGiftCardEmailInvalid(false); setGiftCardOpen((prev) => !prev); }}
          >
            <span><BidiText text={friendGiftCardButtonLabel} /></span>
          </Button>
          {giftCardMissingPts > 0 && (
            <p className="text-xs text-slate-400 tabular-nums" data-gift-card-deficit>
              <BidiText text={vCopy.pointsNeededHint.replace('{pts}', formatPts(giftCardMissingPts))} />
            </p>
          )}
          {giftCardMissingPts > 0 && balanceIls >= REDEEM_MIN_POINTS && (
            <p className="text-xs text-sky-400 leading-relaxed" data-gift-card-checkout-hint>
              <Link href={localHref('/book')} className="hover:underline">
                <BidiText text={vCopy.directCheckoutAvailableHint} />
              </Link>
            </p>
          )}
        </div>

        {giftCardOpen && hasEnoughPointsForGiftCard && (
          <form onSubmit={(event) => void handleIssueGiftCard(event)} className="pt-3 border-t border-slate-800 space-y-3" data-gift-card-form noValidate>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <label htmlFor="crew-gc-friend-name" className="block text-xs font-semibold text-slate-300">{vCopy.friendNameLabel}</label>
                <input id="crew-gc-friend-name" type="text" maxLength={80} value={friendName} onChange={(e) => setFriendName(e.target.value)} placeholder={vCopy.friendNamePlaceholder} className={INPUT_CLASS} />
              </div>
              <div className="space-y-1">
                <label htmlFor="crew-gc-friend-email" className="block text-xs font-semibold text-slate-300">{vCopy.friendEmailLabel}</label>
                <input id="crew-gc-friend-email" type="email" dir="ltr" maxLength={120} aria-invalid={giftCardEmailInvalid || undefined} value={friendEmail} onChange={(e) => { setFriendEmail(e.target.value); if (giftCardEmailInvalid) setGiftCardEmailInvalid(false); }} placeholder={vCopy.friendEmailPlaceholder} className={INPUT_CLASS} />
              </div>
            </div>
            <div className="space-y-1">
              <label htmlFor="crew-gc-message" className="block text-xs font-semibold text-slate-300">{vCopy.personalMessageLabel}</label>
              <textarea id="crew-gc-message" rows={2} maxLength={300} value={personalMessage} onChange={(e) => setPersonalMessage(e.target.value)} placeholder={vCopy.personalMessagePlaceholder} className={INPUT_CLASS} />
            </div>
            <Button type="submit" variant="primary" size="sm" disabled={issuingGiftCard}>
              <span><BidiText text={issuingGiftCard ? vCopy.sendingLabel : vCopy.sendGiftCardSubmit} /></span>
            </Button>
          </form>
        )}

        {giftCardError && <p role="alert" className="text-xs font-semibold text-red-300"><BidiText text={giftCardError} /></p>}

        {createdGiftCard && (
          <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3 flex flex-wrap items-center justify-between gap-3" data-gift-card-created>
            <div className="space-y-1 min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <p className="text-xs text-emerald-400 font-semibold"><BidiText text={vCopy.giftCardSuccessTitle} /></p>
                {createdGiftCard.emailSent && (
                  <Badge variant="emerald"><Mail className="w-3 h-3" aria-hidden="true" /><span>{vCopy.shareEmailCta}</span></Badge>
                )}
              </div>
              {createdGiftCard.codeObfuscated ? (
                <p className="text-xs text-slate-300">
                  <BidiText text={(createdGiftCard.emailSent ? vCopy.giftCardCodeEmailedOnly : vCopy.giftCardCodeMaskedNoEmail).replace('{suffix}', createdGiftCard.codeSuffix)} />
                </p>
              ) : (
                <>
                  <p className="text-sm font-mono font-bold text-white">
                    <bdi dir="ltr">{createdGiftCard.code}</bdi>{' '}
                    <span className="text-xs text-slate-300 font-normal">(<bdi dir="ltr">₪{createdGiftCard.amountIls}</bdi>)</span>
                  </p>
                  <p className="text-xs text-slate-300">
                    <BidiText text={createdGiftCard.emailSent ? vCopy.giftCardEmailSentNote : vCopy.giftCardManualShareNote} />
                  </p>
                </>
              )}
            </div>
            {!createdGiftCard.codeObfuscated && (
              <Button type="button" variant="secondary" size="sm" onClick={() => void handleCopy(createdGiftCard.code)}>
                {copiedCode === createdGiftCard.code ? <Check className="w-3.5 h-3.5 text-emerald-400" aria-hidden="true" /> : <Copy className="w-3.5 h-3.5" aria-hidden="true" />}
                <span>{copiedCode === createdGiftCard.code ? vCopy.copiedCta : vCopy.copyCodeCta}</span>
              </Button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
