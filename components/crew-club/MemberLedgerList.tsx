'use client';

import { History } from 'lucide-react';
import { Badge, type BadgeProps } from '@/components/ui/Badge';
import { CALENDAR_LOCALES } from '@/lib/i18n/calendar-presentation';
import type { Language } from '@/lib/i18n/translations';
import { getCrewClubPhase2Copy } from '@/lib/loyalty/phase2-copy';
import { getPointsGuideCopy } from '@/lib/loyalty/points-guide-copy';
import { BidiText } from './BidiText';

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
}

const MAX_VISIBLE_TRANSACTIONS = 8;
const INTERNAL_TAG_PATTERN = /\s*\[(?:hold|hold-release|wingman-gc|ref):[^\]]+\]/gi;

const ledgerDateFormatters = new Map<Language, Intl.DateTimeFormat>();

export function stripInternalLedgerTags(description: string): string {
  return description.replace(INTERNAL_TAG_PATTERN, '').trim();
}

function formatTransactionDate(iso: string, language: Language): string {
  if (!iso) return '';
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return iso.slice(0, 10);
  let formatter = ledgerDateFormatters.get(language);
  if (!formatter) {
    const baseLocale = CALENDAR_LOCALES[language] ?? CALENDAR_LOCALES.en;
    const locale = language === 'ar' ? `${baseLocale}-u-nu-latn` : baseLocale;
    formatter = new Intl.DateTimeFormat(locale, {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    });
    ledgerDateFormatters.set(language, formatter);
  }
  return formatter.format(parsed);
}

function badgeMetaFor(
  type: MemberLedgerTransaction['type'],
  copy: { typeEarn: string; typeRedeem: string; typeAdjust: string }
): { variant: NonNullable<BadgeProps['variant']>; label: string } {
  if (type === 'EARN') return { variant: 'emerald', label: copy.typeEarn };
  if (type === 'REDEEM') return { variant: 'amber', label: copy.typeRedeem };
  return { variant: 'slate', label: copy.typeAdjust };
}

export function MemberLedgerList({ transactions, language }: MemberLedgerListProps) {
  const copy = getCrewClubPhase2Copy(language).ledger;
  const { ptsUnit } = getPointsGuideCopy(language);
  const visible = transactions.slice(0, MAX_VISIBLE_TRANSACTIONS);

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
            const formattedDate = formatTransactionDate(tx.createdAt, language);
            const signedAmount = tx.type === 'REDEEM' ? -Math.abs(tx.amountIls) : tx.amountIls;
            const isPositive = signedAmount >= 0;
            const amountText = `${isPositive ? '+' : '-'}${Math.abs(signedAmount).toLocaleString('en-US')} ${ptsUnit}`;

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
                        <bdi dir="ltr">{formattedDate}</bdi>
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
                  <bdi dir="ltr">{amountText}</bdi>
                </span>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
