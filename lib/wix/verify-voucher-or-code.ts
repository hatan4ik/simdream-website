'use client';

export interface VerifiedVoucherOrCodeResult {
  kind: 'wix-gift-card' | 'wix-coupon';
  code: string;
  currentBalanceIls?: number;
  initialValueIls?: number;
  expiryDate?: string;
  discountIls?: number;
  percentageOff?: number;
  scopedPackageId?: string;
  isGiftCertificate?: boolean;
  isActive?: boolean;
}

/**
 * Verifies a Wix Gift Card (`8AQMJWNT1V5RK98D`) or Wix Coupon (`100-OFF`, `15-OFF`)
 * from the `/vouchers` verification drawer using the read-only server endpoint.
 * Never creates a probe Wix booking or temporary Cart V2.
 */
export async function verifyVoucherOrWixCode(
  rawCode: string,
  fallbackError = 'Invalid Gift Card, Coupon, or Voucher code. Check the code and try again.',
  signal?: AbortSignal
): Promise<VerifiedVoucherOrCodeResult> {
  const trimmed = rawCode.trim().toUpperCase();
  if (!trimmed) {
    throw new Error(fallbackError);
  }

  const res = await fetch('/api/wix/vouchers/verify', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ code: trimmed }),
    ...(signal ? { signal } : {}),
  });
  const payload = (await res.json().catch(() => ({}))) as Partial<VerifiedVoucherOrCodeResult> & { error?: string };
  if (res.ok && (payload.kind === 'wix-gift-card' || payload.kind === 'wix-coupon') && payload.code) {
    return payload as VerifiedVoucherOrCodeResult;
  }

  throw new Error(payload.error || fallbackError);
}
