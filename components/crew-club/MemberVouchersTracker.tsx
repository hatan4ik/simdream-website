'use client';

import { useState } from 'react';
import Link from 'next/link';
import { ArrowUpRight, Check, Copy, Gift, Mail, MessageCircle, Ticket } from 'lucide-react';
import { useLocalizedInternalHref } from '@/components/layout/navbar/use-localized-internal-href';
import { Badge, type BadgeProps } from '@/components/ui/Badge';
import { Button, buttonClassName } from '@/components/ui/Button';
import type { Language } from '@/lib/i18n/translations';
import { getDashboardVouchersCopy, type DashboardVouchersCopy } from '@/lib/loyalty/dashboard-vouchers-copy';
import { BidiText } from './BidiText';
import { formatCrewDate } from './format-crew-date';

export type MemberVoucherStatus = 'ACTIVE' | 'APPLIED' | 'PENDING' | 'ARCHIVED';

export interface MemberVoucherItem {
  id: string;
  code: string;
  amountIls: number;
  scope: 'flight' | 'plan';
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

export function MemberVouchersTracker({
  language,
  vouchers,
  giftCards,
  memberEmail,
}: MemberVouchersTrackerProps) {
  const copy = getDashboardVouchersCopy(language);
  const localHref = useLocalizedInternalHref();
  const [copiedCode, setCopiedCode] = useState<string | null>(null);
  const origin = typeof window !== 'undefined' && window.location.origin ? window.location.origin : 'https://simdream.co.il';
  const normalizedMemberEmail = memberEmail?.trim().toLowerCase() ?? '';

  const handleCopy = async (code: string) => {
    if (!code || typeof navigator === 'undefined' || !navigator.clipboard) return;
    try {
      await navigator.clipboard.writeText(code);
      setCopiedCode(code);
    } catch {
      // Clipboard may be unavailable; code stays visible for manual copy.
    }
  };

  const buildShareText = (voucher: MemberVoucherItem): string => {
    const url = `${origin}${localHref(voucher.scope === 'plan' ? '/subscriptions' : '/book')}`;
    return copy.voucherShareMessage
      .replace('{code}', voucher.code)
      .replace('{amount}', `₪${voucher.amountIls.toLocaleString('en-US')}`)
      .replace('{url}', url);
  };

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
                const scopeLabel = voucher.scope === 'plan' ? copy.planVoucherLabel : copy.flightVoucherLabel;
                const redeemHref = localHref(
                  voucher.scope === 'plan' ? '/subscriptions' : `/book?voucher=${encodeURIComponent(voucher.code)}`
                );
                const shareText = voucher.status === 'ACTIVE' ? buildShareText(voucher) : '';
                const waHref = shareText ? `https://wa.me/?text=${encodeURIComponent(shareText)}` : '';
                const mailHref = shareText
                  ? `mailto:?subject=${encodeURIComponent(`Sim Dream ${scopeLabel} (₪${voucher.amountIls})`)}&body=${encodeURIComponent(shareText)}`
                  : '';

                return (
                  <li
                    key={voucher.id || `${voucher.code}-${index}`}
                    className="py-3 first:pt-0 last:pb-0 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                    data-crew-club-voucher-row
                  >
                    <div className="min-w-0 space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-mono font-bold text-white"><bdi dir="ltr">{voucher.code}</bdi></span>
                        <span className="text-xs font-mono font-semibold text-sky-400 tabular-nums">
                          <bdi dir="ltr">₪{voucher.amountIls.toLocaleString('en-US')}</bdi>
                        </span>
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
                        <Link
                          href={redeemHref}
                          data-ui-control="button"
                          data-button-variant="outline"
                          className={buttonClassName('outline', 'sm')}
                        >
                          <span>{copy.redeemVoucherCta}</span>
                          <ArrowUpRight className="w-3.5 h-3.5 rtl:-scale-x-100" aria-hidden="true" />
                        </Link>
                        <Button type="button" variant="secondary" size="sm" onClick={() => void handleCopy(voucher.code)}>
                          {copiedCode === voucher.code
                            ? <Check className="w-3.5 h-3.5 text-emerald-400" aria-hidden="true" />
                            : <Copy className="w-3.5 h-3.5" aria-hidden="true" />}
                          <span>{copiedCode === voucher.code ? copy.copiedCta : copy.copyCodeCta}</span>
                        </Button>
                        <a href={waHref} target="_blank" rel="noopener noreferrer" data-ui-control="button" data-button-variant="ghost" className={buttonClassName('ghost', 'sm')}>
                          <MessageCircle className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>{copy.shareWhatsappCta}</span>
                        </a>
                        <a href={mailHref} data-ui-control="button" data-button-variant="ghost" className={buttonClassName('ghost', 'sm')}>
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

          {giftCards.length > 0 && (
            <div className={vouchers.length > 0 ? 'pt-3 border-t border-slate-800 space-y-2.5' : 'space-y-2.5'}>
              <h4 className="text-xs font-bold text-slate-200 flex items-center gap-1.5">
                <Gift className="w-3.5 h-3.5 text-orange-400 shrink-0" aria-hidden="true" />
                <span>{copy.myGiftCardsTitle}</span>
              </h4>
              <ul className="divide-y divide-slate-800" data-crew-club-giftcards-list>
                {giftCards.map((gc, index) => {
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
                          <p className="text-xs text-slate-400 break-words">
                            <BidiText
                              text={
                                senderLabel
                                  ? copy.fromSenderLabel.replace('{sender}', senderLabel)
                                  : copy.receivedForYouLabel
                              }
                            />
                          </p>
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
                      <span className="text-xs font-semibold text-sky-400 tabular-nums whitespace-nowrap shrink-0">
                        <BidiText text={balanceText} />
                      </span>
                    </li>
                  );
                })}
              </ul>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
