'use client';

import React, { useEffect, useId, useRef, useState } from 'react';
import Link from 'next/link';
import { ArrowRight, Check, ChevronDown, ChevronUp, Search } from 'lucide-react';
import { Button, buttonClassName } from '@/components/ui/Button';
import { SIMULATOR_PACKAGES } from '@/lib/catalog/flight-catalog';
import { formatCurrency } from '@/lib/utils';
import { useLanguage } from '@/lib/i18n/language-context';
import { useLocalizedInternalHref } from '@/components/layout/navbar/use-localized-internal-href';
import { formatCrewDate } from '@/components/crew-club/format-crew-date';
import { verifyVoucherOrWixCode, type VerifiedVoucherOrCodeResult } from '@/lib/wix/verify-voucher-or-code';

/** Custom event dispatched by the top-of-page `/gifts` jump link to open, scroll to, and focus the balance drawer. */
export const OPEN_VOUCHER_BALANCE_EVENT = 'simdream:open-voucher-balance';

/** Builds the `/book` handoff path for a verified code: preserves promo coupons in `?code=`, never bearer Gift Cards. */
export function buildBalanceBookNowPath(
  verified: Pick<VerifiedVoucherOrCodeResult, 'kind' | 'code' | 'scopedPackageId'> | null,
  matchedPackageSlug?: string
): string {
  if (verified?.kind !== 'wix-coupon' || !verified.code.trim()) return '/book';
  const params = new URLSearchParams();
  if (verified.scopedPackageId) {
    params.set('package', matchedPackageSlug ?? verified.scopedPackageId);
  }
  params.set('code', verified.code.trim());
  return `/book?${params.toString()}`;
}

export function VoucherBalanceCheckDrawer() {
  const { t, language, isRTL, localizedPackages } = useLanguage();
  const localHref = useLocalizedInternalHref();
  const panelId = useId();
  const [isBalanceOpen, setIsBalanceOpen] = useState(false);
  const [lookupCode, setLookupCode] = useState('');
  const [isCheckingBalance, setIsCheckingBalance] = useState(false);
  const [lookupError, setLookupError] = useState<string | null>(null);
  const [verifiedVoucher, setVerifiedVoucher] = useState<VerifiedVoucherOrCodeResult | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const requestSeqRef = useRef(0);
  const drawerRef = useRef<HTMLDivElement>(null);
  const [focusRequestSeq, setFocusRequestSeq] = useState(0);

  useEffect(() => {
    if (typeof window === 'undefined') return undefined;
    const openAndFocus = () => {
      setIsBalanceOpen(true);
      setFocusRequestSeq((seq) => seq + 1);
      drawerRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    };
    const params = new URLSearchParams(window.location.search);
    if (params.get('check') === '1') {
      setIsBalanceOpen(true);
    } else if (window.location.hash === '#voucher-balance') {
      openAndFocus();
    }
    const handleHashChange = () => {
      if (window.location.hash === '#voucher-balance') {
        openAndFocus();
      }
    };
    window.addEventListener(OPEN_VOUCHER_BALANCE_EVENT, openAndFocus);
    window.addEventListener('hashchange', handleHashChange);
    return () => {
      window.removeEventListener(OPEN_VOUCHER_BALANCE_EVENT, openAndFocus);
      window.removeEventListener('hashchange', handleHashChange);
    };
  }, []);

  useEffect(() => {
    if (!isBalanceOpen || focusRequestSeq === 0) return;
    const focusInput = () => {
      const input = document.getElementById('voucher-balance-code');
      input?.focus({ preventScroll: true });
    };
    if (typeof requestAnimationFrame === 'function') {
      requestAnimationFrame(focusInput);
    } else {
      focusInput();
    }
  }, [isBalanceOpen, focusRequestSeq]);

  useEffect(() => () => {
    abortRef.current?.abort();
  }, []);

  const handleCheckBalance = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = lookupCode.trim();
    if (!trimmed) return;
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    const seq = ++requestSeqRef.current;
    setIsCheckingBalance(true);
    setLookupError(null);
    setVerifiedVoucher(null);
    try {
      const result = await verifyVoucherOrWixCode(trimmed, t.vouchers.balanceCheckError, controller.signal);
      if (requestSeqRef.current !== seq) return;
      setVerifiedVoucher(result);
    } catch (err: unknown) {
      if (requestSeqRef.current !== seq || (err instanceof Error && err.name === 'AbortError')) return;
      setLookupError(err instanceof Error && err.message ? err.message : t.vouchers.balanceCheckError);
    } finally {
      if (requestSeqRef.current === seq) {
        setIsCheckingBalance(false);
      }
    }
  };

  const matchedScopedPackage =
    verifiedVoucher?.kind === 'wix-coupon' && verifiedVoucher.scopedPackageId
      ? localizedPackages.find((p) => p.id === verifiedVoucher.scopedPackageId) ??
        SIMULATOR_PACKAGES.find((p) => p.id === verifiedVoucher.scopedPackageId)
      : undefined;
  const bookNowHref = localHref(buildBalanceBookNowPath(verifiedVoucher, matchedScopedPackage?.slug));

  return (
    <div id="voucher-balance" ref={drawerRef} className="mt-16 max-w-4xl mx-auto scroll-mt-28" data-voucher-balance-drawer>
      <div className="rounded-2xl bg-slate-900/70 border border-slate-800 overflow-hidden">
        <h2 className="m-0">
          <button
            type="button"
            onClick={() => setIsBalanceOpen((prev) => !prev)}
            aria-expanded={isBalanceOpen}
            aria-controls={panelId}
            className="w-full p-6 flex items-center justify-between gap-4 text-start hover:bg-slate-900 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 focus-visible:ring-inset cursor-pointer"
          >
            <span className="flex items-center gap-4">
              <span className="w-11 h-11 rounded-xl bg-sky-500/10 border border-sky-500/30 flex items-center justify-center text-sky-400 shrink-0" aria-hidden="true">
                <Search className="w-5 h-5" />
              </span>
              <span className="block">
                <span className="text-xs font-mono text-orange-400 font-semibold block">
                  {t.vouchers.balanceCheckBadge}
                </span>
                <span className="text-base sm:text-lg font-bold text-white block">{t.vouchers.balanceCheckTitle}</span>
                <span className="text-xs text-slate-400 mt-0.5 block font-normal">{t.vouchers.balanceCheckDesc}</span>
              </span>
            </span>
            <span className="text-slate-400 shrink-0" aria-hidden="true">
              {isBalanceOpen ? <ChevronUp className="w-5 h-5" /> : <ChevronDown className="w-5 h-5" />}
            </span>
          </button>
        </h2>

        {isBalanceOpen && (
          <div id={panelId} className="px-6 pb-6 pt-2 border-t border-slate-800/80 space-y-4">
            <form onSubmit={handleCheckBalance} className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-end">
              <div className="flex-1">
                <label htmlFor="voucher-balance-code" className="block text-xs font-medium text-slate-300 mb-1.5">
                  {t.vouchers.balanceInputLabel}
                </label>
                <input
                  id="voucher-balance-code"
                  name="voucherBalanceCode"
                  type="text"
                  required
                  autoComplete="off"
                  autoCorrect="off"
                  autoCapitalize="characters"
                  spellCheck={false}
                  value={lookupCode}
                  onChange={(e) => setLookupCode(e.target.value)}
                  placeholder={t.vouchers.balanceInputPlaceholder}
                  className="w-full px-4 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-white font-mono text-base sm:text-sm focus:outline-none focus:border-sky-500"
                  dir="ltr"
                />
              </div>
              <Button
                type="submit"
                variant="primary"
                size="md"
                isLoading={isCheckingBalance}
                className="shrink-0"
              >
                {isCheckingBalance ? t.vouchers.balanceChecking : t.vouchers.balanceCheckBtn}
              </Button>
            </form>

            {lookupError && (
              <div
                role="alert"
                className="rounded-xl bg-red-500/10 border border-red-500/30 px-4 py-3 text-xs text-red-300 font-medium"
              >
                {lookupError}
              </div>
            )}

            {verifiedVoucher && (
              <div
                role="status"
                aria-live="polite"
                data-verified-voucher-kind={verifiedVoucher.kind}
                className="p-4 rounded-xl bg-emerald-500/10 border border-emerald-500/30 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
              >
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2 text-xs font-mono font-bold text-emerald-300">
                    <span className="inline-flex items-center gap-1">
                      <Check className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      <bdi dir="ltr">{verifiedVoucher.code}</bdi>
                    </span>
                    <span className="px-2 py-0.5 rounded-full bg-emerald-500/20 border border-emerald-500/40 text-xs text-emerald-200">
                      {t.vouchers.balanceStatusActive}
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-4 text-xs text-slate-300">
                    {verifiedVoucher.currentBalanceIls !== undefined && (
                      <span>
                        {t.vouchers.balanceAvailable}:{' '}
                        <bdi dir="ltr" className="font-bold text-white font-mono tabular-nums">
                          {formatCurrency(verifiedVoucher.currentBalanceIls)}
                        </bdi>
                      </span>
                    )}
                    {verifiedVoucher.initialValueIls !== undefined && (
                      <span>
                        {t.vouchers.balanceInitial}:{' '}
                        <bdi dir="ltr" className="font-bold text-slate-200 font-mono tabular-nums">
                          {formatCurrency(verifiedVoucher.initialValueIls)}
                        </bdi>
                      </span>
                    )}
                    {verifiedVoucher.expiryDate && formatCrewDate(verifiedVoucher.expiryDate, language) && (
                      <span>
                        {t.vouchers.balanceExpires}:{' '}
                        <strong className="text-slate-200 font-mono tabular-nums">
                          {formatCrewDate(verifiedVoucher.expiryDate, language)}
                        </strong>
                      </span>
                    )}
                    {matchedScopedPackage && (
                      <span className="font-medium text-sky-300">
                        {matchedScopedPackage.title}
                      </span>
                    )}
                    {verifiedVoucher.kind === 'wix-coupon' && (
                      <span>
                        {t.booking.wixCouponCodeType}:{' '}
                        <strong className="text-white font-mono tabular-nums">
                          {verifiedVoucher.percentageOff ? (
                            <>
                              {t.vouchers.balancePercentOff.replace('{percent}', String(verifiedVoucher.percentageOff))}
                              {verifiedVoucher.discountIls && verifiedVoucher.discountIls > 0 ? (
                                <> (<bdi dir="ltr">-{formatCurrency(verifiedVoucher.discountIls)}</bdi>)</>
                              ) : null}
                            </>
                          ) : verifiedVoucher.discountIls && verifiedVoucher.discountIls > 0 ? (
                            <bdi dir="ltr">-{formatCurrency(verifiedVoucher.discountIls)}</bdi>
                          ) : (
                            t.booking.discountApplied
                          )}
                        </strong>
                      </span>
                    )}
                  </div>
                </div>
                <Link
                  href={bookNowHref}
                  data-ui-control="button"
                  data-button-variant="primary"
                  className={buttonClassName('primary', 'sm', 'shrink-0')}
                >
                  <span>{t.vouchers.balanceBookNow}</span>
                  <ArrowRight className={`w-3.5 h-3.5 ${isRTL ? 'rotate-180' : ''}`} aria-hidden="true" />
                </Link>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
