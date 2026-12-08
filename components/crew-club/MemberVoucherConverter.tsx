'use client';

import { useState } from 'react';
import { Check, Copy, Gift } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { PLAN_VOUCHER_CONVERSION_TIERS, PROMOCODE_CONVERSION_TIERS } from '@/lib/loyalty/loyalty-rules';
import type { CrewClubDashboardCopy } from '@/lib/loyalty/member-copy';
import { BidiText } from './BidiText';

type VoucherScope = 'flight' | 'plan';
type FlightConversionTier = (typeof PROMOCODE_CONVERSION_TIERS)[number];
type PlanConversionTier = (typeof PLAN_VOUCHER_CONVERSION_TIERS)[number];
type ConversionTier = FlightConversionTier | PlanConversionTier;

interface ConversionOption {
  scope: VoucherScope;
  tier: ConversionTier;
  label: string;
}

interface ConvertedVoucher {
  code: string;
  amountIls: ConversionTier;
  scope: VoucherScope;
}

interface MemberVoucherConverterProps {
  balanceIls: number;
  copy: CrewClubDashboardCopy;
  getAuthHeaders: () => Promise<HeadersInit>;
  onBalanceUpdated: (remainingBalanceIls: number) => void;
}

function makeIdempotencyKey(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `crew-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

export function MemberVoucherConverter({
  balanceIls,
  copy,
  getAuthHeaders,
  onBalanceUpdated,
}: MemberVoucherConverterProps) {
  const [convertingKey, setConvertingKey] = useState<string | null>(null);
  const [convertError, setConvertError] = useState<string | null>(null);
  const [convertedVoucher, setConvertedVoucher] = useState<ConvertedVoucher | null>(null);
  const [copied, setCopied] = useState(false);

  const options: ConversionOption[] = [
    ...PROMOCODE_CONVERSION_TIERS.map((tier) => ({
      scope: 'flight' as const,
      tier,
      label: copy.convertTierCta.replace('{amount}', String(tier)),
    })),
    ...PLAN_VOUCHER_CONVERSION_TIERS.map((tier) => ({
      scope: 'plan' as const,
      tier,
      label: copy.convertPlanCta.replace('{amount}', String(tier)),
    })),
  ];

  const handleConvert = async (tier: ConversionTier, scope: VoucherScope) => {
    const optionKey = `${scope}:${tier}`;
    if (balanceIls < tier || convertingKey !== null) return;
    setConvertingKey(optionKey);
    setConvertError(null);
    setCopied(false);
    try {
      const authHeaders = await getAuthHeaders();
      const response = await fetch('/api/loyalty/convert-coupon', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...authHeaders },
        body: JSON.stringify({ amountIls: tier, scope, idempotencyKey: makeIdempotencyKey() }),
      });
      const data: unknown = await response.json().catch(() => null);
      if (response.status === 409) {
        setConvertError(copy.insufficientBalanceError);
        return;
      }
      if (!response.ok || !data || typeof data !== 'object') {
        setConvertError(copy.convertError);
        return;
      }
      const parsed = data as { code?: unknown; remainingBalanceIls?: unknown };
      if (typeof parsed.code !== 'string' || typeof parsed.remainingBalanceIls !== 'number') {
        setConvertError(copy.convertError);
        return;
      }
      setConvertedVoucher({ code: parsed.code, amountIls: tier, scope });
      onBalanceUpdated(parsed.remainingBalanceIls);
    } catch {
      setConvertError(copy.convertError);
    } finally {
      setConvertingKey(null);
    }
  };

  const handleCopyCode = async () => {
    if (!convertedVoucher || typeof navigator === 'undefined' || !navigator.clipboard) return;
    try {
      await navigator.clipboard.writeText(convertedVoucher.code);
      setCopied(true);
    } catch {
      // Clipboard may be unavailable; the code stays visible for manual copy.
    }
  };

  return (
    <div className="rounded-xl border border-slate-800 bg-slate-950/60 p-4 space-y-3">
      <div className="space-y-1">
        <h3 className="text-sm font-bold text-white flex items-center gap-2">
          <Gift className="w-4 h-4 text-sky-400 shrink-0" aria-hidden="true" />
          <span><BidiText text={copy.convertTitle} /></span>
        </h3>
        <p className="text-xs text-slate-400"><BidiText text={copy.convertSubtitle} /></p>
      </div>

      <div className="flex flex-wrap gap-2">
        {options.map(({ scope, tier, label }) => {
          const optionKey = `${scope}:${tier}`;
          return (
            <Button
              key={optionKey}
              type="button"
              variant="outline"
              size="sm"
              disabled={balanceIls < tier || convertingKey !== null}
              onClick={() => void handleConvert(tier, scope)}
            >
              {convertingKey === optionKey
                ? copy.convertingLabel
                : <BidiText text={label} />}
            </Button>
          );
        })}
      </div>

      <p className="text-xs text-slate-400"><BidiText text={copy.convertMinOrderHint} /></p>

      {convertError && (
        <p role="alert" className="text-xs font-semibold text-red-300">{convertError}</p>
      )}

      {convertedVoucher && (
        <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3 flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-0.5 min-w-0">
            <p className="text-xs text-emerald-400 font-semibold">{copy.convertedCodeTitle}</p>
            <p className="text-sm font-mono font-bold text-white">
              <bdi dir="ltr">{convertedVoucher.code}</bdi>{' '}
              <span className="text-xs text-slate-300 font-normal">
                (<bdi dir="ltr">₪{convertedVoucher.amountIls}</bdi>)
              </span>
            </p>
          </div>
          <Button type="button" variant="secondary" size="sm" onClick={() => void handleCopyCode()}>
            {copied
              ? <Check className="w-3.5 h-3.5 text-emerald-400" aria-hidden="true" />
              : <Copy className="w-3.5 h-3.5" aria-hidden="true" />}
            <span>{copied ? copy.copiedLabel : copy.copyCodeLabel}</span>
          </Button>
        </div>
      )}
    </div>
  );
}
