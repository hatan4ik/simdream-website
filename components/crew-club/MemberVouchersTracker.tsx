'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { ArrowUpRight, Check, Copy, Gift, Mail, MessageCircle, Ticket } from 'lucide-react';
import { useLocalizedInternalHref } from '@/components/layout/navbar/use-localized-internal-href';
import { Badge, type BadgeProps } from '@/components/ui/Badge';
import { Button, buttonClassName } from '@/components/ui/Button';
import type { Language } from '@/lib/i18n/translations';
import { useNamespaceCopyForLanguage } from '@/lib/i18n/use-namespace-copy';
import { DASHBOARD_VOUCHERS_COPY_HE, type DashboardVouchersCopy } from '@/lib/loyalty/dashboard-vouchers-he';
import { BidiText } from '@/components/ui/BidiText';
import { formatCrewDate } from './format-crew-date';

export type MemberVoucherStatus = 'ACTIVE' | 'APPLIED' | 'PENDING' | 'ARCHIVED';
type MemberVoucherScope = 'flight' | 'plan' | 'other';

export interface MemberVoucherItem {
  id: string;
  code: string;
  amountIls: number;
  scope: MemberVoucherScope;
  status: MemberVoucherStatus;
  createdAt?: string;
}

export interface MemberGiftCardItem {
  id: string;
  codeSuffix: string;
  initialValueIls: number;
  balanceIls: number;
  disabled?: boolean;
  recipientEmail?: string | null;
  recipientName?: string | null;
  senderEmail?: string | null;
  senderName?: string | null;
  createdAt?: string;
}

interface MemberVouchersTrackerProps {
  language: Language;
  vouchers: readonly MemberVoucherItem[];
  giftCards: readonly MemberGiftCardItem[];
  memberEmail?: string | null;
  vouchersCopy?: DashboardVouchersCopy;
}

function voucherStatusBadge(
  status: MemberVoucherStatus,
  copy: DashboardVouchersCopy
): { variant: NonNullable<BadgeProps['variant']>; label: string } {
  if (status === 'ACTIVE') return { variant: 'emerald', label: copy.statusActive };
  if (status === 'PENDING') return { variant: 'amber', label: copy.statusPending };
  if (status === 'ARCHIVED') return { variant: 'slate', label: copy.statusArchived };
  return { variant: 'slate', label: copy.statusUsed };
}

function giftCardStatusBadge(
  gc: MemberGiftCardItem,
  copy: DashboardVouchersCopy
): { variant: NonNullable<BadgeProps['variant']>; label: string } {
  if (gc.disabled) return { variant: 'slate', label: copy.giftCardDisabledBadge };
  if (gc.balanceIls <= 0) return { variant: 'slate', label: copy.statusUsed };
  return { variant: 'emerald', label: copy.statusActive };
}

const MAX_VISIBLE_GIFT_CARDS = 5;
const COPIED_RESET_MS = 2500;

function isActiveGiftCard(gc: MemberGiftCardItem): boolean {
  return !gc.disabled && gc.balanceIls > 0;
}

function giftCardCreatedMs(gc: MemberGiftCardItem): number {
  const ms = gc.createdAt ? Date.parse(gc.createdAt) : NaN;
  return Number.isFinite(ms) ? ms : 0;
}

export function MemberVouchersTracker({
  language,
  vouchers,
  giftCards,
  memberEmail,
  vouchersCopy,
}: MemberVouchersTrackerProps) {
  const copy = useNamespaceCopyForLanguage(
    'dashboard-vouchers',
    language,
    vouchersCopy ? undefined : 'he',
    vouchersCopy ?? DASHBOARD_VOUCHERS_COPY_HE
  );
  const localHref = useLocalizedInternalHref();
  const [copiedCode, setCopiedCode] = useState<string | null>(null);
  const [showAllGiftCards, setShowAllGiftCards] = useState(false);
  const copiedTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const origin = typeof window !== 'undefined' && window.location.origin ? window.location.origin : 'https://simdream.co.il';
  const normalizedMemberEmail = memberEmail?.trim().toLowerCase() ?? '';

  useEffect(() => () => {
    if (copiedTimerRef.current) clearTimeout(copiedTimerRef.current);
  }, []);

  const handleCopy = async (code: string) => {
    if (!code || typeof navigator === 'undefined' || !navigator.clipboard) return;
    try {
      await navigator.clipboard.writeText(code);
      setCopiedCode(code);
      if (copiedTimerRef.current) clearTimeout(copiedTimerRef.current);
      copiedTimerRef.current = setTimeout(() => setCopiedCode(null), COPIED_RESET_MS);
    } catch {
      // Clipboard may be unavailable; code stays visible for manual copy.
    }
  };

  const buildShareText = (voucher: MemberVoucherItem): string => {
    const url = `${origin}${localHref(voucher.scope === 'plan' ? '/subscriptions' : '/book')}`;
    const amount = voucher.amountIls > 0 ? `₪${voucher.amountIls.toLocaleString('en-US')}` : '';
    return copy.voucherShareMessage
      .replace('{code}', voucher.code)
      .replace('{amount}', amount)
      .replace('{url}', url)
      .replace(/\s{2,}/g, ' ')
      .trim();
  };

  const sortedGiftCards = [...giftCards].sort((a, b) => {
    const activeDiff = Number(isActiveGiftCard(b)) - Number(isActiveGiftCard(a));
    return activeDiff !== 0 ? activeDiff : giftCardCreatedMs(b) - giftCardCreatedMs(a);
  });
  const hasMoreGiftCards = sortedGiftCards.length > MAX_VISIBLE_GIFT_CARDS;
  const visibleGiftCards = showAllGiftCards ? sortedGiftCards : sortedGiftCards.slice(0, MAX_VISIBLE_GIFT_CARDS);

  return (
    <div className="rounded-xl border border-slate-800 bg-slate-950/60 p-4 space-y-4" data-crew-club-vouchers-tracker>
      <div className="space-y-1">
        <h3 className="text-sm font-bold text-white flex items-center gap-2">
          <Ticket className="w-4 h-4 text-sky-400 shrink-0" aria-hidden="true" />
          <span>{copy.myVouchersTitle}</span>
        </h3>
        <p className="text-xs text-slate-400"><BidiText text={copy.myVouchersSubtitle} /></p>
      </div>

      {vouchers.length === 0 && giftCards.length === 0 ? (
        <p className="text-xs text-slate-400 leading-relaxed" data-crew-club-vouchers-empty>
          <BidiText text={copy.emptyVouchers} />
        </p>
      ) : (
        <div className="space-y-4">
          {vouchers.length > 0 && (
            <ul className="divide-y divide-slate-800" data-crew-club-vouchers-list>
              {vouchers.map((voucher, index) => {
                const statusMeta = voucherStatusBadge(voucher.status, copy);
                const dateLabel = formatCrewDate(voucher.createdAt, language);
                const scopeLabel =
                  voucher.scope === 'plan'
                    ? copy.planVoucherLabel
                    : voucher.scope === 'other'
                      ? copy.otherVoucherLabel
                      : copy.flightVoucherLabel;
                const redeemHref =
                  voucher.scope === 'other'
                    ? ''
                    : localHref(
                        voucher.scope === 'plan' ? '/subscriptions' : `/book?voucher=${encodeURIComponent(voucher.code)}`
                      );
                const shareText = voucher.status === 'ACTIVE' ? buildShareText(voucher) : '';
                const waHref = shareText ? `https://wa.me/?text=${encodeURIComponent(shareText)}` : '';
                const subjectAmount = voucher.amountIls > 0 ? ` (₪${voucher.amountIls})` : '';
                const mailHref = shareText
                  ? `mailto:?subject=${encodeURIComponent(`Sim Dream ${scopeLabel}${subjectAmount}`)}&body=${encodeURIComponent(shareText)}`
                  : '';
                const copyLabel = copiedCode === voucher.code ? copy.copiedCta : copy.copyCodeCta;

                return (
                  <li
                    key={voucher.id || `${voucher.code}-${index}`}
                    className="py-3 first:pt-0 last:pb-0 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                    data-crew-club-voucher-row
                  >
                    <div className="min-w-0 space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-mono font-bold text-white"><bdi dir="ltr">{voucher.code}</bdi></span>
                        {voucher.amountIls > 0 && (
                          <span className="text-xs font-mono font-semibold text-sky-400 tabular-nums">
                            <bdi dir="ltr">₪{voucher.amountIls.toLocaleString('en-US')}</bdi>
                          </span>
                        )}
                        <Badge variant="sky">{scopeLabel}</Badge>
                        <Badge variant={statusMeta.variant}>{statusMeta.label}</Badge>
                      </div>
                      {dateLabel && (
                        <time dateTime={voucher.createdAt} className="block text-xs text-slate-400">
                          <bdi>{dateLabel}</bdi>
                        </time>
                      )}
                    </div>
                    {voucher.status === 'ACTIVE' && (
                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        {redeemHref && (
                          <Link
                            href={redeemHref}
                            aria-label={`${copy.redeemVoucherCta} (${voucher.code})`}
                            onClick={voucher.scope === 'plan' ? () => void handleCopy(voucher.code) : undefined}
                            data-ui-control="button"
                            data-button-variant="outline"
                            className={buttonClassName('outline', 'sm')}
                          >
                            <span>{copy.redeemVoucherCta}</span>
                            <ArrowUpRight className="w-3.5 h-3.5 rtl:-scale-x-100" aria-hidden="true" />
                          </Link>
                        )}
                        <Button
                          type="button"
                          variant="secondary"
                          size="sm"
                          aria-label={`${copyLabel} (${voucher.code})`}
                          onClick={() => void handleCopy(voucher.code)}
                        >
                          {copiedCode === voucher.code
                            ? <Check className="w-3.5 h-3.5 text-emerald-400" aria-hidden="true" />
                            : <Copy className="w-3.5 h-3.5" aria-hidden="true" />}
                          <span>{copyLabel}</span>
                        </Button>
                        <a
                          href={waHref}
                          target="_blank"
                          rel="noopener noreferrer"
                          aria-label={`${copy.shareWhatsappCta} (${voucher.code})`}
                          data-ui-control="button"
                          data-button-variant="ghost"
                          className={buttonClassName('ghost', 'sm')}
                        >
                          <MessageCircle className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>{copy.shareWhatsappCta}</span>
                        </a>
                        <a
                          href={mailHref}
                          aria-label={`${copy.shareEmailCta} (${voucher.code})`}
                          data-ui-control="button"
                          data-button-variant="ghost"
                          className={buttonClassName('ghost', 'sm')}
                        >
                          <Mail className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>{copy.shareEmailCta}</span>
                        </a>
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          )}

          {sortedGiftCards.length > 0 && (
            <div className={vouchers.length > 0 ? 'pt-3 border-t border-slate-800 space-y-2.5' : 'space-y-2.5'}>
              <h4 className="text-xs font-bold text-slate-200 flex items-center gap-1.5">
                <Gift className="w-3.5 h-3.5 text-orange-400 shrink-0" aria-hidden="true" />
                <span>{copy.myGiftCardsTitle}</span>
              </h4>
              <ul className="divide-y divide-slate-800" data-crew-club-giftcards-list>
                {visibleGiftCards.map((gc, index) => {
                  const active = isActiveGiftCard(gc);
                  const statusMeta = giftCardStatusBadge(gc, copy);
                  const dateLabel = formatCrewDate(gc.createdAt, language);
                  const balanceText = copy.balanceRemainingLabel
                    .replace('{balance}', `₪${gc.balanceIls.toLocaleString('en-US')}`)
                    .replace('{initial}', `₪${gc.initialValueIls.toLocaleString('en-US')}`);
                  const recipientEmail = gc.recipientEmail?.trim() ?? '';
                  const recipientName = gc.recipientName?.trim() ?? '';
                  const isForSelf = Boolean(
                    normalizedMemberEmail && recipientEmail && recipientEmail.toLowerCase() === normalizedMemberEmail
                  );
                  const senderLabel =
                    gc.senderEmail?.trim().toLowerCase() !== normalizedMemberEmail
                      ? (gc.senderName?.trim() || gc.senderEmail?.trim() || '')
                      : '';
                  const [sentBefore, sentAfter = ''] = copy.sentToLabel.split('{recipient}');
                  const [fromBefore, fromAfter = ''] = copy.fromSenderLabel.split('{sender}');

                  return (
                    <li
                      key={gc.id || `${gc.codeSuffix}-${index}`}
                      className="py-2.5 first:pt-0 last:pb-0 flex flex-wrap items-center justify-between gap-2"
                      data-crew-club-giftcard-row
                    >
                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-sm font-mono font-bold text-white"><bdi dir="ltr">****-{gc.codeSuffix}</bdi></span>
                          <Badge variant={statusMeta.variant}>{statusMeta.label}</Badge>
                          {dateLabel && (
                            <time dateTime={gc.createdAt} className="text-xs text-slate-400"><bdi>{dateLabel}</bdi></time>
                          )}
                        </div>
                        {isForSelf ? (
                          senderLabel ? (
                            <p className="text-xs text-slate-400 break-words">
                              <BidiText text={fromBefore} />
                              <bdi dir="ltr" className="text-slate-300">{senderLabel}</bdi>
                              <BidiText text={fromAfter} />
                            </p>
                          ) : active ? (
                            <p className="text-xs text-slate-400 break-words">
                              <BidiText text={copy.receivedForYouLabel} />
                            </p>
                          ) : null
                        ) : (recipientName || recipientEmail) ? (
                          <p className="text-xs text-slate-400 break-words">
                            <BidiText text={sentBefore} />
                            {recipientName && <bdi className="text-slate-300">{recipientName}</bdi>}
                            {recipientName && recipientEmail ? ' · ' : null}
                            {recipientEmail && <bdi dir="ltr" className="text-slate-300">{recipientEmail}</bdi>}
                            <BidiText text={sentAfter} />
                          </p>
                        ) : null}
                      </div>
                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        <span className="text-xs font-semibold text-sky-400 tabular-nums whitespace-nowrap">
                          <BidiText text={balanceText} />
                        </span>
                        {isForSelf && active && (
                          <Link
                            href={localHref('/book')}
                            aria-label={`${copy.redeemVoucherCta} (****-${gc.codeSuffix})`}
                            data-ui-control="button"
                            data-button-variant="outline"
                            className={buttonClassName('outline', 'sm')}
                          >
                            <span>{copy.redeemVoucherCta}</span>
                            <ArrowUpRight className="w-3.5 h-3.5 rtl:-scale-x-100" aria-hidden="true" />
                          </Link>
                        )}
                      </div>
                    </li>
                  );
                })}
              </ul>
              {hasMoreGiftCards && (
                <div>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => setShowAllGiftCards((prev) => !prev)}
                    data-crew-club-giftcards-toggle
                  >
                    {showAllGiftCards
                      ? copy.showFewerLabel
                      : copy.showAllLabel.replace('{count}', String(sortedGiftCards.length))}
                  </Button>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
