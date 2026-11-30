'use client';

import { isWixBrowserClientConfigured } from './member-client-config';

export interface VerifiedVoucherOrCodeResult {
  kind: 'local-voucher' | 'wix-gift-card' | 'wix-coupon';
  code: string;
  currentBalanceIls?: number;
  initialValueIls?: number;
  expiryDate?: string;
  discountIls?: number;
  percentageOff?: number;
  isActive?: boolean;
}

/**
 * Verifies a Gift Voucher (`SD-VOUCH-...`), Wix Gift Card (`8AQMJWNT1V5RK98D`), or Wix Coupon
 * (`100-OFF`, `15-OFF`) from the `/vouchers` verification drawer using read-only server lookups.
 * Never creates a probe Wix booking or temporary Cart V2.
 */
export async function verifyVoucherOrWixCode(rawCode: string): Promise<VerifiedVoucherOrCodeResult> {
  const trimmed = rawCode.trim().toUpperCase();
  if (!trimmed) {
    throw new Error('Invalid voucher code.');
  }

  const wixConfigured = isWixBrowserClientConfigured();

  // Check local `/api/vouchers` first when the code is a local `SD-VOUCH-...` or when Wix is not configured.
  if (!wixConfigured || trimmed.startsWith('SD-VOUCH-')) {
    const res = await fetch('/api/vouchers', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'verify', code: trimmed }),
    });
    const data = (await res.json().catch(() => ({}))) as {
      code?: string;
      currentBalanceIls?: number;
      initialValueIls?: number;
      expiryDate?: string;
      error?: string;
    };
    if (res.ok && data.code) {
      return {
        kind: 'local-voucher',
        code: data.code,
        currentBalanceIls: data.currentBalanceIls,
        initialValueIls: data.initialValueIls,
        expiryDate: data.expiryDate,
        isActive: true,
      };
    }
    if (!wixConfigured) {
      throw new Error(data.error || 'Invalid voucher code.');
    }
  }

  const res = await fetch('/api/wix/vouchers/verify', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ code: trimmed }),
  });
  const payload = (await res.json().catch(() => ({}))) as Partial<VerifiedVoucherOrCodeResult> & { error?: string };
  if (res.ok && (payload.kind === 'wix-gift-card' || payload.kind === 'wix-coupon') && payload.code) {
    return payload as VerifiedVoucherOrCodeResult;
  }

  throw new Error(payload.error || 'Invalid Gift Card, Coupon, or Voucher code. Check the code and try again.');
}
