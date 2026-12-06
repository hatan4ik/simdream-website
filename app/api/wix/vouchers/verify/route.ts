import { NextResponse } from 'next/server';
import { z } from 'zod';
import { readJsonBody } from '@/lib/http/read-json-body';
import { shouldUseSharedRateLimit } from '@/lib/security/client-address';
import { rateLimitClientAddress } from '@/lib/security/rate-limit';
import { rejectCrossOrigin } from '@/lib/security/same-origin';
import { throttleWixCheckoutStart, throttleWixSubject, wixCheckoutThrottledResponse } from '@/lib/wix/checkout-start-throttle';
import { verifyWixVoucherOrCouponCode, WixVoucherVerifyUnavailableError } from '@/lib/wix/voucher-verify-server';

export const dynamic = 'force-dynamic';

/** One gift-card or coupon code is well under 1 KiB. */
const VOUCHER_VERIFY_MAX_BODY_BYTES = 4 * 1024;
const NO_STORE = { 'Cache-Control': 'private, no-store' };

const verifyCodeSchema = z.object({
  code: z.string().trim().min(2).max(64),
});

/**
 * Read-only verification for Wix Gift Cards and Coupons from the `/vouchers` drawer.
 * Never creates a Wix booking or Cart V2, and never returns a raw bearer Gift Card code.
 */
export async function POST(request: Request) {
  const crossOrigin = rejectCrossOrigin(request);
  if (crossOrigin) return crossOrigin;

  const read = await readJsonBody(request, {
    maxBytes: VOUCHER_VERIFY_MAX_BODY_BYTES,
    requireJsonContentType: true,
  });
  if (!read.ok) return read.response;

  const parsed = verifyCodeSchema.safeParse(read.body);
  if (!parsed.success) {
    return NextResponse.json({ error: 'Enter a valid Gift Card or Coupon code.' }, { status: 400, headers: NO_STORE });
  }

  const throttle = await throttleWixCheckoutStart(request, 'wix-voucher-verify-ip');
  if (!throttle.allowed) {
    return wixCheckoutThrottledResponse(throttle, 'Too many verification attempts. Please wait and try again.');
  }
  const client = rateLimitClientAddress(request);
  const normalizedCode = parsed.data.code.trim().toUpperCase();
  const codeThrottle = await throttleWixSubject(
    'wix-voucher-verify-code',
    `${client}:${normalizedCode}`,
    shouldUseSharedRateLimit(client) ? 120 : 20
  );
  if (!codeThrottle.allowed) {
    return wixCheckoutThrottledResponse(codeThrottle, 'Too many verification attempts. Please wait and try again.');
  }

  try {
    const result = await verifyWixVoucherOrCouponCode(parsed.data.code);
    if (!result) {
      return NextResponse.json(
        { error: 'Invalid Gift Card, Coupon, or Voucher code. Check the code and try again.' },
        { status: 404, headers: NO_STORE }
      );
    }
    return NextResponse.json(result, { headers: NO_STORE });
  } catch (error) {
    if (!(error instanceof WixVoucherVerifyUnavailableError)) {
      console.error('Wix voucher verification failed', error instanceof Error ? error.name : 'unknown');
    }
    return NextResponse.json(
      { error: 'Code verification is temporarily unavailable. You can still apply your code directly at checkout.' },
      { status: 503, headers: NO_STORE }
    );
  }
}
