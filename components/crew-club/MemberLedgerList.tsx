'use client';

import { useState } from 'react';
import { History } from 'lucide-react';
import { Badge, type BadgeProps } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import type { Language } from '@/lib/i18n/languages';
import { useNamespaceCopyForLanguage } from '@/lib/i18n/use-namespace-copy';
import { DASHBOARD_VOUCHERS_COPY_HE, type DashboardVouchersCopy } from '@/lib/loyalty/dashboard-vouchers-he';
import { CREW_CLUB_PHASE2_COPY_HE } from '@/lib/loyalty/phase2-copy/he';
import { getPtsUnit } from '@/lib/loyalty/points-unit';
import { BidiText } from '@/components/ui/BidiText';
import { formatCrewDate, formatCrewNumber } from './format-crew-date';

export interface MemberLedgerTransaction {
  id: string;
  type: 'EARN' | 'REDEEM' | 'ADJUST';
  amountIls: number;
  description: string;
  createdAt: string;
}

interface MemberLedgerListProps {
  transactions: readonly MemberLedgerTransaction[];
  language: Language;
  vouchersCopy?: DashboardVouchersCopy;
}

const MAX_VISIBLE_TRANSACTIONS = 8;
const INTERNAL_TAG_PATTERN =
  /\s*\[(?:hold|hold-release|hold-settled|wingman-gc|ref|order|restore|revoke|conv|gc-conv|social-follow):[^\]]+\]/gi;

export function stripInternalLedgerTags(description: string): string {
  return description.replace(INTERNAL_TAG_PATTERN, '').trim();
}

function badgeMetaFor(
  type: MemberLedgerTransaction['type'],
  copy: { typeEarn: string; typeRedeem: string; typeAdjust: string }
): { variant: NonNullable<BadgeProps['variant']>; label: string } {
  if (type === 'EARN') return { variant: 'emerald', label: copy.typeEarn };
  if (type === 'REDEEM') return { variant: 'amber', label: copy.typeRedeem };
  return { variant: 'slate', label: copy.typeAdjust };
}

export function MemberLedgerList({ transactions, language, vouchersCopy }: MemberLedgerListProps) {
  const copy = useNamespaceCopyForLanguage('crew-club-phase2', language, 'he', CREW_CLUB_PHASE2_COPY_HE).ledger;
  const vCopy = useNamespaceCopyForLanguage(
    'dashboard-vouchers',
    language,
    vouchersCopy ? undefined : 'he',
    vouchersCopy ?? DASHBOARD_VOUCHERS_COPY_HE
  );
  const ptsUnit = getPtsUnit(language);
  const [showAll, setShowAll] = useState(false);
  const hasMore = transactions.length > MAX_VISIBLE_TRANSACTIONS;
  const visible = showAll ? transactions : transactions.slice(0, MAX_VISIBLE_TRANSACTIONS);

  return (
    <div
      className="rounded-xl border border-slate-800 bg-slate-950/60 p-4 space-y-3"
      data-crew-club-ledger
    >
      <h3 className="text-sm font-bold text-white flex items-center gap-2">
        <History className="w-4 h-4 text-sky-400 shrink-0" aria-hidden="true" />
        <span>{copy.title}</span>
      </h3>

      {visible.length === 0 ? (
        <p className="text-xs text-slate-400 leading-relaxed" data-crew-club-ledger-empty>
          <BidiText text={copy.empty} />
        </p>
      ) : (
        <ul className="divide-y divide-slate-800">
          {visible.map((tx, index) => {
            const { variant, label } = badgeMetaFor(tx.type, copy);
            const cleanDescription = stripInternalLedgerTags(tx.description) || label;
            const formattedDate = formatCrewDate(tx.createdAt, language);
            const signedAmount = tx.type === 'REDEEM' ? -Math.abs(tx.amountIls) : tx.amountIls;
            const isPositive = signedAmount >= 0;
            const amountText = `${isPositive ? '+' : '-'}${formatCrewNumber(Math.abs(signedAmount), language)}`;

            return (
              <li
                key={tx.id || `${tx.createdAt}-${index}`}
                className="py-2.5 first:pt-0 last:pb-0 flex items-start justify-between gap-3"
                data-crew-club-ledger-row
              >
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge variant={variant}>{label}</Badge>
                    {formattedDate && (
                      <time dateTime={tx.createdAt} className="text-xs text-slate-400">
                        <bdi>{formattedDate}</bdi>
                      </time>
                    )}
                  </div>
                  <p className="text-sm text-slate-200 leading-relaxed break-words">
                    <BidiText text={cleanDescription} />
                  </p>
                </div>
                <span
                  className={`text-sm font-bold font-mono tabular-nums whitespace-nowrap shrink-0 ${
                    isPositive ? 'text-emerald-400' : 'text-amber-400'
                  }`}
                >
                  <bdi dir="ltr">{amountText}</bdi> {ptsUnit}
                </span>
              </li>
            );
          })}
        </ul>
      )}

      {hasMore && (
        <div>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => setShowAll((prev) => !prev)}
            data-crew-club-ledger-toggle
          >
            {showAll
              ? vCopy.showFewerLabel
              : vCopy.showAllLabel.replace('{count}', String(transactions.length))}
          </Button>
        </div>
      )}
    </div>
  );
}
