'use client';

import { useRef, useState, type FormEvent } from 'react';
import { Check, Clock, Copy, Gift, Mail, Send } from 'lucide-react';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import type { Language } from '@/lib/i18n/translations';
import { getDashboardVouchersCopy } from '@/lib/loyalty/dashboard-vouchers-copy';
import {
  FLIGHT_VOUCHER_BY_RANK, FRIEND_GIFTCARD_CONVERSION_ILS, FRIEND_GIFTCARD_CONVERSION_POINTS,
  PLAN_VOUCHER_BY_RANK, type CrewRankId, type TierVoucherSpec,
} from '@/lib/loyalty/loyalty-rules';
import type { CrewClubDashboardCopy } from '@/lib/loyalty/member-copy/types';
import { getConverterShortLabels } from '@/lib/loyalty/points-unit';
import { getWixMemberAuthHeaders } from '@/lib/wix/member-auth-headers';
import { BidiText } from './BidiText';
import { formatCrewDate } from './format-crew-date';

type VoucherScope = 'flight' | 'plan';

const INPUT_CLASS =
  'w-full rounded-lg bg-slate-950 border border-slate-700 px-3 py-2 text-base sm:text-sm text-white placeholder:text-slate-400 focus:outline-none focus:border-sky-500';

export interface CreatedVoucherResult { id?: string; code: string; amountIls: number; scope: VoucherScope; }
export interface CreatedGiftCardResult {
  id: string; code: string; codeSuffix: string; amountIls: number;
  recipientEmail?: string; recipientName?: string; emailSent: boolean; nextEligibleAt: string;
}
export interface GiftCardConvertPayloadInput { friendName?: string; friendEmail?: string; personalMessage?: string; idempotencyKey?: string; }
export interface GiftCardConvertPayload {
  amountIls: typeof FRIEND_GIFTCARD_CONVERSION_ILS; idempotencyKey: string;
  friendName?: string; friendEmail?: string; personalMessage?: string;
}
interface MemberVoucherConverterProps {
  language: Language; balanceIls: number; rankId?: CrewRankId; copy: CrewClubDashboardCopy;
  nextGiftCardEligibleAt?: string | null; getAuthHeaders?: () => Promise<HeadersInit>;
  onBalanceUpdated: (remainingBalanceIls: number) => void;
  onVoucherCreated?: (voucher: CreatedVoucherResult) => void;
  onGiftCardCreated?: (gc: CreatedGiftCardResult) => void;
}

function makeIdempotencyKey(): string {
  return typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
    ? crypto.randomUUID()
    : `crew-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

/** Builds the exact request contract accepted by `POST /api/loyalty/convert-gift-card`. */
export function buildGiftCardConvertPayload(input: GiftCardConvertPayloadInput): GiftCardConvertPayload {
  const trimmedName = input.friendName?.trim() ?? '';
  const trimmedEmail = input.friendEmail?.trim() ?? '';
  const trimmedMessage = input.personalMessage?.trim() ?? '';
  return {
    amountIls: FRIEND_GIFTCARD_CONVERSION_ILS,
    idempotencyKey: input.idempotencyKey?.trim() || makeIdempotencyKey(),
    ...(trimmedName ? { friendName: trimmedName } : {}),
    ...(trimmedEmail ? { friendEmail: trimmedEmail } : {}),
    ...(trimmedMessage ? { personalMessage: trimmedMessage } : {}),
  };
}

/** Parses `POST /api/loyalty/convert-gift-card` responses and preserves submitted recipient metadata. */
export function parseGiftCardConvertResult(
  data: unknown,
  submitted?: { friendName?: string; friendEmail?: string }
): { result: CreatedGiftCardResult; remainingBalanceIls: number } | null {
  const parsed = data && typeof data === 'object' ? (data as Record<string, unknown>) : null;
  if (!parsed || typeof parsed.code !== 'string' || typeof parsed.remainingBalanceIls !== 'number') {
    return null;
  }
  const id =
    typeof parsed.giftCardId === 'string' && parsed.giftCardId.trim()
      ? parsed.giftCardId.trim()
      : typeof parsed.id === 'string' && parsed.id.trim()
        ? parsed.id.trim()
        : `gc-${Date.now()}`;
  const recipientEmail =
    typeof parsed.recipientEmail === 'string' && parsed.recipientEmail.trim()
      ? parsed.recipientEmail.trim()
      : submitted?.friendEmail?.trim() || undefined;
  const recipientName =
    typeof parsed.recipientName === 'string' && parsed.recipientName.trim()
      ? parsed.recipientName.trim()
      : submitted?.friendName?.trim() || undefined;
  return {
    remainingBalanceIls: parsed.remainingBalanceIls,
    result: {
      id,
      code: parsed.code,
      codeSuffix: typeof parsed.codeSuffix === 'string' && parsed.codeSuffix ? parsed.codeSuffix : parsed.code.slice(-4),
      amountIls: typeof parsed.amountIls === 'number' ? parsed.amountIls : FRIEND_GIFTCARD_CONVERSION_ILS,
      ...(recipientEmail ? { recipientEmail } : {}),
      ...(recipientName ? { recipientName } : {}),
      emailSent: parsed.emailSent === true,
      nextEligibleAt: typeof parsed.nextEligibleAt === 'string' ? parsed.nextEligibleAt : '',
    },
  };
}

export interface PendingIdempotencyState { actionKey: string; idempotencyKey: string; }

/** Reuses the pending idempotency key for retries of the same action; rotates when switching scope/tier. */
export function acquirePendingIdempotencyKey(
  current: PendingIdempotencyState | null, actionKey: string, makeKey: () => string = makeIdempotencyKey
): PendingIdempotencyState {
  return current && current.actionKey === actionKey ? current : { actionKey, idempotencyKey: makeKey() };
}

/** Clears a pending idempotency key only on 2xx success or 4xx rejection; preserves it on network/5xx failures. */
export function shouldClearPendingIdempotencyKey(status: number | null): boolean {
  return status !== null && ((status >= 200 && status < 300) || (status >= 400 && status < 500));
}

export function resolveCoupon409Error(
  parsed: Record<string, unknown> | null, copy: Pick<CrewClubDashboardCopy, 'convertError' | 'insufficientBalanceError'>
): string {
  return parsed?.code === 'duplicate-request' || parsed?.code === 'tier-mismatch'
    ? copy.convertError
    : copy.insufficientBalanceError;
}

export function resolveGiftCard409Error(
  parsed: Record<string, unknown> | null,
  copy: { insufficientBalanceError: string; giftCardError: string; cooldownNotice: string },
  language: Language
): { message: string; cooldownAt?: string } {
  if (typeof parsed?.nextEligibleAt === 'string' && parsed.nextEligibleAt) {
    return {
      cooldownAt: parsed.nextEligibleAt,
      message: copy.cooldownNotice.replace('{date}', formatCrewDate(parsed.nextEligibleAt, language)),
    };
  }
  return { message: parsed?.code === 'duplicate-request' ? copy.giftCardError : copy.insufficientBalanceError };
}

function isFutureIso(iso: string | null | undefined): iso is string {
  if (!iso) return false;
  const ms = Date.parse(iso);
  return Number.isFinite(ms) && ms > Date.now();
}

export function MemberVoucherConverter({
  language, balanceIls, rankId = 'cadet', copy, nextGiftCardEligibleAt, getAuthHeaders = getWixMemberAuthHeaders, onBalanceUpdated, onVoucherCreated, onGiftCardCreated,
}: MemberVoucherConverterProps) {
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
    : isFutureIso(nextGiftCardEligibleAt) ? nextGiftCardEligibleAt : null;
  const canStartGiftCard = balanceIls >= FRIEND_GIFTCARD_CONVERSION_POINTS && !effectiveCooldownAt && !issuingGiftCard;

  const flightSpec = FLIGHT_VOUCHER_BY_RANK[rankId] ?? FLIGHT_VOUCHER_BY_RANK.cadet;
  const planSpec = PLAN_VOUCHER_BY_RANK[rankId] ?? PLAN_VOUCHER_BY_RANK.cadet;
  const formatPts = (pts: number) => `${pts.toLocaleString('en-US')} ${shortLabels.ptsUnit}`;

  const options: Array<{ scope: VoucherScope; spec: TierVoucherSpec; label: string }> = [
    { scope: 'flight', spec: flightSpec, label: shortLabels.flightVoucherCta.replace('{pts}', formatPts(flightSpec.pointsCost)).replace('{ils}', flightSpec.amountIls.toLocaleString('en-US')) },
    { scope: 'plan', spec: planSpec, label: shortLabels.planVoucherCta.replace('{pts}', formatPts(planSpec.pointsCost)).replace('{ils}', planSpec.amountIls.toLocaleString('en-US')) },
  ];
  const friendGiftCardButtonLabel = shortLabels.friendGiftCardCta.replace('{pts}', formatPts(FRIEND_GIFTCARD_CONVERSION_POINTS));

  const handleCopy = async (code: string) => {
    if (!code || typeof navigator === 'undefined' || !navigator.clipboard) return;
    try {
      await navigator.clipboard.writeText(code);
      setCopiedCode(code);
    } catch {
      // Clipboard may be unavailable; the code stays visible for manual copy.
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

  return (
    <div className="rounded-xl border border-slate-800 bg-slate-950/60 p-4 space-y-4">
      <div className="space-y-3">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-sm font-bold text-white flex items-center gap-2">
              <Gift className="w-4 h-4 text-sky-400 shrink-0" aria-hidden="true" />
              <span><BidiText text={copy.convertTitle} /></span>
            </h3>
            <Badge variant="sky">{copy.rankNames[rankId]}</Badge>
          </div>
          <p className="text-xs text-slate-400"><BidiText text={copy.convertSubtitle} /></p>
        </div>
        <div className="flex flex-wrap gap-2">
          {options.map(({ scope, spec, label }) => {
            const optionKey = `${scope}:${spec.amountIls}`;
            return (
              <Button key={optionKey} type="button" variant="outline" size="sm" disabled={balanceIls < spec.pointsCost || convertingKey !== null} onClick={() => void handleConvert(spec, scope)}>
                {convertingKey === optionKey ? copy.convertingLabel : <BidiText text={label} />}
              </Button>
            );
          })}
        </div>
        <p className="text-xs text-slate-400"><BidiText text={copy.convertMinOrderHint} /></p>
        {convertError && <p role="alert" className="text-xs font-semibold text-red-300">{convertError}</p>}
        {convertedVoucher && (
          <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3 flex flex-wrap items-center justify-between gap-3">
            <div className="space-y-0.5 min-w-0">
              <p className="text-xs text-emerald-400 font-semibold">{copy.convertedCodeTitle}</p>
              <p className="text-sm font-mono font-bold text-white">
                <bdi dir="ltr">{convertedVoucher.code}</bdi>{' '}
                <span className="text-xs text-slate-300 font-normal">(<bdi dir="ltr">₪{convertedVoucher.amountIls}</bdi>)</span>
              </p>
            </div>
            <Button type="button" variant="secondary" size="sm" onClick={() => void handleCopy(convertedVoucher.code)}>
              {copiedCode === convertedVoucher.code ? <Check className="w-3.5 h-3.5 text-emerald-400" aria-hidden="true" /> : <Copy className="w-3.5 h-3.5" aria-hidden="true" />}
              <span>{copiedCode === convertedVoucher.code ? copy.copiedLabel : copy.copyCodeLabel}</span>
            </Button>
          </div>
        )}
      </div>

      <div className="pt-3 border-t border-slate-800 space-y-3" data-gift-card-converter>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
          <div className="space-y-0.5 min-w-0">
            <h4 className="text-sm font-bold text-white flex items-center gap-2">
              <Send className="w-3.5 h-3.5 text-orange-400 shrink-0 rtl:rotate-180" aria-hidden="true" />
              <span><BidiText text={vCopy.giftCardTitle} /></span>
            </h4>
            <p className="text-xs text-slate-400"><BidiText text={vCopy.giftCardSubtitle} /></p>
          </div>
          <Button type="button" variant="outline" size="sm" aria-expanded={giftCardOpen} disabled={!canStartGiftCard} onClick={() => { setGiftCardError(null); setGiftCardOpen((prev) => !prev); }} className="shrink-0 self-start sm:self-center">
            <BidiText text={friendGiftCardButtonLabel} />
          </Button>
        </div>

        {effectiveCooldownAt && (
          <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-2 flex items-center gap-2 text-xs text-amber-300" data-gift-card-cooldown>
            <Clock className="w-3.5 h-3.5 shrink-0 text-amber-400" aria-hidden="true" />
            <span>
              <BidiText text={cooldownBefore} />
              <bdi dir="ltr" className="font-semibold">{formatCrewDate(effectiveCooldownAt, language)}</bdi>
              <BidiText text={cooldownAfter} />
            </span>
          </div>
        )}

        {giftCardOpen && canStartGiftCard && (
          <form onSubmit={(event) => void handleIssueGiftCard(event)} className="rounded-xl border border-slate-800 bg-slate-900/60 p-3.5 space-y-3" data-gift-card-form noValidate>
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
              <BidiText text={issuingGiftCard ? vCopy.sendingLabel : vCopy.sendGiftCardSubmit} />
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
              <p className="text-sm font-mono font-bold text-white">
                <bdi dir="ltr">{createdGiftCard.code}</bdi>{' '}
                <span className="text-xs text-slate-300 font-normal">(<bdi dir="ltr">₪{createdGiftCard.amountIls}</bdi>)</span>
              </p>
              <p className="text-xs text-slate-300">
                <BidiText text={createdGiftCard.emailSent ? vCopy.giftCardEmailSentNote : vCopy.giftCardManualShareNote} />
              </p>
            </div>
            <Button type="button" variant="secondary" size="sm" onClick={() => void handleCopy(createdGiftCard.code)}>
              {copiedCode === createdGiftCard.code ? <Check className="w-3.5 h-3.5 text-emerald-400" aria-hidden="true" /> : <Copy className="w-3.5 h-3.5" aria-hidden="true" />}
              <span>{copiedCode === createdGiftCard.code ? vCopy.copiedCta : vCopy.copyCodeCta}</span>
            </Button>
          </div>
        )}
      </div>
    </div>
  );
}
