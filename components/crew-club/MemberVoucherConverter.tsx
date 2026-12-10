'use client';

import { useRef, useState, type FormEvent } from 'react';
import Link from 'next/link';
import { ArrowUpRight, Check, Clock, Copy, Gift, Mail, Send } from 'lucide-react';
import { useLocalizedInternalHref } from '@/components/layout/navbar/use-localized-internal-href';
import { Badge } from '@/components/ui/Badge';
import { Button, buttonClassName } from '@/components/ui/Button';
import type { Language } from '@/lib/i18n/translations';
import { getDashboardVouchersCopy } from '@/lib/loyalty/dashboard-vouchers-copy';
import {
  FLIGHT_VOUCHER_BY_RANK,
  FRIEND_GIFTCARD_CONVERSION_POINTS,
  PLAN_VOUCHER_BY_RANK,
  type CrewRankId,
  type TierVoucherSpec,
} from '@/lib/loyalty/loyalty-rules';
import type { CrewClubDashboardCopy } from '@/lib/loyalty/member-copy/types';
import { getConverterShortLabels } from '@/lib/loyalty/points-unit';
import { getWixMemberAuthHeaders } from '@/lib/wix/member-auth-headers';
import { BidiText } from './BidiText';
import { formatCrewDate } from './format-crew-date';
import {
  acquirePendingIdempotencyKey,
  buildGiftCardConvertPayload,
  isFutureIso,
  parseGiftCardConvertResult,
  resolveCoupon409Error,
  resolveGiftCard409Error,
  shouldClearPendingIdempotencyKey,
  type CreatedGiftCardResult,
  type CreatedVoucherResult,
  type PendingIdempotencyState,
  type VoucherScope,
} from './voucher-converter-helpers';

export {
  acquirePendingIdempotencyKey,
  buildGiftCardConvertPayload,
  parseGiftCardConvertResult,
  resolveCoupon409Error,
  resolveGiftCard409Error,
  shouldClearPendingIdempotencyKey,
  type CreatedGiftCardResult,
  type CreatedVoucherResult,
  type GiftCardConvertPayload,
  type GiftCardConvertPayloadInput,
  type PendingIdempotencyState,
} from './voucher-converter-helpers';

const INPUT_CLASS =
  'w-full rounded-lg bg-slate-950 border border-slate-700 px-3 py-2 text-base sm:text-sm text-white placeholder:text-slate-400 focus:outline-none focus:border-sky-500';

interface MemberVoucherConverterProps {
  language: Language;
  balanceIls: number;
  rankId?: CrewRankId;
  copy: CrewClubDashboardCopy;
  nextGiftCardEligibleAt?: string | null;
  getAuthHeaders?: () => Promise<HeadersInit>;
  onBalanceUpdated: (remainingBalanceIls: number) => void;
  onVoucherCreated?: (voucher: CreatedVoucherResult) => void;
  onGiftCardCreated?: (gc: CreatedGiftCardResult) => void;
}

export function MemberVoucherConverter({
  language,
  balanceIls,
  rankId = 'cadet',
  copy,
  nextGiftCardEligibleAt,
  getAuthHeaders = getWixMemberAuthHeaders,
  onBalanceUpdated,
  onVoucherCreated,
  onGiftCardCreated,
}: MemberVoucherConverterProps) {
  const localHref = useLocalizedInternalHref();
  const vCopy = getDashboardVouchersCopy(language);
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
  const [createdGiftCard, setCreatedGiftCard] = useState<CreatedGiftCardResult | null>(null);
  const [localCooldownAt, setLocalCooldownAt] = useState<string | null>(null);
  const pendingCouponKeyRef = useRef<PendingIdempotencyState | null>(null);
  const pendingGiftCardKeyRef = useRef<PendingIdempotencyState | null>(null);

  const effectiveCooldownAt = isFutureIso(localCooldownAt)
    ? localCooldownAt
    : isFutureIso(nextGiftCardEligibleAt)
      ? nextGiftCardEligibleAt
      : null;
  const canStartGiftCard = balanceIls >= FRIEND_GIFTCARD_CONVERSION_POINTS && !effectiveCooldownAt && !issuingGiftCard;

  const flightSpec = FLIGHT_VOUCHER_BY_RANK[rankId] ?? FLIGHT_VOUCHER_BY_RANK.cadet;
  const planSpec = PLAN_VOUCHER_BY_RANK[rankId] ?? PLAN_VOUCHER_BY_RANK.cadet;
  const formatPts = (pts: number) => `${pts.toLocaleString('en-US')} ${shortLabels.ptsUnit}`;

  const options: Array<{ scope: VoucherScope; spec: TierVoucherSpec; label: string }> = [
    {
      scope: 'flight',
      spec: flightSpec,
      label: shortLabels.flightVoucherCta
        .replace('{pts}', formatPts(flightSpec.pointsCost))
        .replace('{ils}', flightSpec.amountIls.toLocaleString('en-US')),
    },
    {
      scope: 'plan',
      spec: planSpec,
      label: shortLabels.planVoucherCta
        .replace('{pts}', formatPts(planSpec.pointsCost))
        .replace('{ils}', planSpec.amountIls.toLocaleString('en-US')),
    },
  ];
  const friendGiftCardButtonLabel = shortLabels.friendGiftCardCta.replace(
    '{pts}',
    formatPts(FRIEND_GIFTCARD_CONVERSION_POINTS)
  );

  const handleCopy = async (code: string) => {
    if (!code || typeof navigator === 'undefined' || !navigator.clipboard) return;
    try {
      await navigator.clipboard.writeText(code);
      setCopiedCode(code);
    } catch {
      // Clipboard may be unavailable; code stays visible for manual copy.
    }
  };

  const handleConvert = async (spec: TierVoucherSpec, scope: VoucherScope) => {
    const optionKey = `${scope}:${spec.amountIls}`;
    if (balanceIls < spec.pointsCost || convertingKey !== null) return;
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
      const data: unknown = await response.json().catch(() => null);
      const parsed = data && typeof data === 'object' ? (data as Record<string, unknown>) : null;
      if (response.status === 409) return setConvertError(resolveCoupon409Error(parsed, copy));
      if (!response.ok || !parsed || typeof parsed.code !== 'string' || typeof parsed.remainingBalanceIls !== 'number') {
        return setConvertError(copy.convertError);
      }
      const id = typeof parsed.id === 'string' ? parsed.id : typeof parsed.couponId === 'string' ? parsed.couponId : undefined;
      const amountIls = typeof parsed.amountIls === 'number' && Number.isFinite(parsed.amountIls) ? parsed.amountIls : spec.amountIls;
      const voucher: CreatedVoucherResult = { ...(id ? { id } : {}), code: parsed.code, amountIls, scope };
      setConvertedVoucher(voucher);
      onBalanceUpdated(parsed.remainingBalanceIls);
      onVoucherCreated?.(voucher);
    } catch {
      setConvertError(copy.convertError);
    } finally {
      setConvertingKey(null);
    }
  };

  const handleIssueGiftCard = async (event: FormEvent) => {
    event.preventDefault();
    if (!canStartGiftCard) return;
    setIssuingGiftCard(true);
    setGiftCardError(null);
    setCopiedCode(null);
    try {
      const authHeaders = await getAuthHeaders();
      const trimmedName = friendName.trim();
      const trimmedEmail = friendEmail.trim();
      const pending = acquirePendingIdempotencyKey(pendingGiftCardKeyRef.current, 'gift-card');
      pendingGiftCardKeyRef.current = pending;
      const payload = buildGiftCardConvertPayload({
        friendName: trimmedName,
        friendEmail: trimmedEmail,
        personalMessage,
        idempotencyKey: pending.idempotencyKey,
      });
      const response = await fetch('/api/loyalty/convert-gift-card', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...authHeaders },
        body: JSON.stringify(payload),
      });
      if (shouldClearPendingIdempotencyKey(response.status)) pendingGiftCardKeyRef.current = null;
      const data: unknown = await response.json().catch(() => null);
      const parsed = data && typeof data === 'object' ? (data as Record<string, unknown>) : null;
      if (response.status === 409) {
        const resolved = resolveGiftCard409Error(
          parsed,
          { insufficientBalanceError: copy.insufficientBalanceError, giftCardError: vCopy.giftCardError, cooldownNotice: vCopy.cooldownNotice },
          language
        );
        if (resolved.cooldownAt) {
          setLocalCooldownAt(resolved.cooldownAt);
          setGiftCardOpen(false);
        }
        return setGiftCardError(resolved.message);
      }
      const converted = response.ok ? parseGiftCardConvertResult(data, { friendName: trimmedName, friendEmail: trimmedEmail }) : null;
      if (!converted) return setGiftCardError(vCopy.giftCardError);
      setCreatedGiftCard(converted.result);
      if (converted.result.nextEligibleAt) setLocalCooldownAt(converted.result.nextEligibleAt);
      setGiftCardOpen(false);
      setFriendName('');
      setFriendEmail('');
      setPersonalMessage('');
      onBalanceUpdated(converted.remainingBalanceIls);
      onGiftCardCreated?.(converted.result);
    } catch {
      setGiftCardError(vCopy.giftCardError);
    } finally {
      setIssuingGiftCard(false);
    }
  };

  const [cooldownBefore, cooldownAfter = ''] = vCopy.cooldownNotice.split('{date}');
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
        </div>
        <div className="flex flex-wrap gap-2">
          {options.map(({ scope, spec, label }) => {
            const optionKey = `${scope}:${spec.amountIls}`;
            return (
              <Button
                key={optionKey}
                type="button"
                variant="outline"
                size="sm"
                disabled={balanceIls < spec.pointsCost || convertingKey !== null}
                onClick={() => void handleConvert(spec, scope)}
                className="text-start"
              >
                <span>{convertingKey === optionKey ? copy.convertingLabel : <BidiText text={label} />}</span>
              </Button>
            );
          })}
        </div>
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
              <Link
                href={voucherRedeemHref}
                data-ui-control="button"
                data-button-variant="outline"
                className={buttonClassName('outline', 'sm')}
              >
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

        <div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            aria-expanded={giftCardOpen}
            disabled={!canStartGiftCard}
            onClick={() => { setGiftCardError(null); setGiftCardOpen((prev) => !prev); }}
          >
            <span><BidiText text={friendGiftCardButtonLabel} /></span>
          </Button>
        </div>

        {effectiveCooldownAt && (
          <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-2 flex items-center gap-2 text-xs text-amber-300" data-gift-card-cooldown>
            <Clock className="w-3.5 h-3.5 shrink-0 text-amber-400" aria-hidden="true" />
            <span>
              <BidiText text={cooldownBefore} />
              <bdi className="font-semibold">{formatCrewDate(effectiveCooldownAt, language)}</bdi>
              <BidiText text={cooldownAfter} />
            </span>
          </div>
        )}

        {giftCardOpen && canStartGiftCard && (
          <form onSubmit={(event) => void handleIssueGiftCard(event)} className="pt-3 border-t border-slate-800 space-y-3" data-gift-card-form noValidate>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <label htmlFor="crew-gc-friend-name" className="block text-xs font-semibold text-slate-300">{vCopy.friendNameLabel}</label>
                <input id="crew-gc-friend-name" type="text" maxLength={80} value={friendName} onChange={(e) => setFriendName(e.target.value)} placeholder={vCopy.friendNamePlaceholder} className={INPUT_CLASS} />
              </div>
              <div className="space-y-1">
                <label htmlFor="crew-gc-friend-email" className="block text-xs font-semibold text-slate-300">{vCopy.friendEmailLabel}</label>
                <input id="crew-gc-friend-email" type="email" dir="ltr" maxLength={120} value={friendEmail} onChange={(e) => setFriendEmail(e.target.value)} placeholder={vCopy.friendEmailPlaceholder} className={INPUT_CLASS} />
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
                  <BidiText text={vCopy.giftCardCodeEmailedOnly.replace('{suffix}', createdGiftCard.codeSuffix)} />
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
