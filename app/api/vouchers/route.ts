import { NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/auth/admin-guard';
import { store } from '@/lib/db/store';
import { readJsonBody } from '@/lib/http/read-json-body';
import { adminVoucherRedemptionSchema, validationError, voucherVerificationSchema } from '@/lib/validation';
import { UNKNOWN_CLIENT } from '@/lib/security/client-address';
import { consumeRateLimit, rateLimitClientAddress, rateLimitHeaders, RateLimitUnavailableError } from '@/lib/security/rate-limit';
import { rejectCrossOrigin } from '@/lib/security/same-origin';

/** A verification is one code, well under 1 KiB. */
const VERIFY_MAX_BODY_BYTES = 16 * 1024;
/** Admin requests come from an authenticated operator, so they get a looser cap. */
const ADMIN_MAX_BODY_BYTES = 64 * 1024;

function publicVoucherView(voucher: { code: string; currentBalanceIls: number; expiryDate: string }) {
  return { code: voucher.code, currentBalanceIls: voucher.currentBalanceIls, expiryDate: voucher.expiryDate };
}

export async function GET(request: Request) {
  try {
    const denied = await requireAdmin(request);
    if (denied) return denied;
    const code = new URL(request.url).searchParams.get('code')?.trim().toUpperCase();
    if (code) {
      const voucher = await store.getVoucherByCode(code);
      if (!voucher) {
        return NextResponse.json(
          { error: 'Voucher not found.' },
          { status: 404, headers: { 'Cache-Control': 'private, no-store' } }
        );
      }
      return NextResponse.json(voucher, {
        headers: { 'Cache-Control': 'private, no-store' },
      });
    }
    return NextResponse.json(await store.getVouchers(), {
      headers: { 'Cache-Control': 'private, no-store' },
    });
  } catch (error) {
    console.error('Voucher lookup failed', error);
    return NextResponse.json({ error: 'Voucher data is temporarily unavailable.' }, { status: 503 });
  }
}

export async function POST(request: Request) {
  const crossOrigin = rejectCrossOrigin(request);
  if (crossOrigin) return crossOrigin;

  const read = await readJsonBody(request, { maxBytes: VERIFY_MAX_BODY_BYTES, requireJsonContentType: true });
  if (!read.ok) return read.response;
  const parsed = voucherVerificationSchema.safeParse(read.body);
  if (!parsed.success) return NextResponse.json(validationError(parsed.error), { status: 400 });

  try {
    const client = rateLimitClientAddress(request);
    const [byClient, byCode] = await Promise.all([
      consumeRateLimit({
        scope: 'voucher-verify-ip',
        subject: client,
        limit: client === UNKNOWN_CLIENT ? 60 : 20,
        windowSeconds: 15 * 60,
      }),
      consumeRateLimit({ scope: 'voucher-verify-code', subject: parsed.data.code, limit: 5, windowSeconds: 15 * 60 }),
    ]);
    const blocked = !byClient.allowed ? byClient : !byCode.allowed ? byCode : null;
    if (blocked) {
      return NextResponse.json(
        { error: 'Too many voucher verification attempts. Please try again later.' },
        { status: 429, headers: rateLimitHeaders(blocked) }
      );
    }
  } catch (error) {
    if (!(error instanceof RateLimitUnavailableError)) console.error('Voucher rate limiter failed', error);
    return NextResponse.json(
      { error: 'Voucher verification is temporarily unavailable.' },
      { status: 503, headers: { 'Cache-Control': 'no-store' } }
    );
  }

  try {
    // A code is an unguessable bearer credential. Never expose PII or payment metadata.
    const voucher = await store.getVoucherByCode(parsed.data.code);
    if (!voucher || voucher.paymentStatus !== 'paid') {
      return NextResponse.json({ error: 'Invalid voucher code.' }, { status: 404 });
    }
    if (new Date(voucher.expiryDate).getTime() < Date.now()) {
      return NextResponse.json({ error: 'This voucher has expired.', expired: true }, { status: 400 });
    }
    if (voucher.currentBalanceIls <= 0 || voucher.isRedeemed) {
      return NextResponse.json({ error: 'This voucher has already been fully redeemed.', redeemed: true }, { status: 400 });
    }
    return NextResponse.json(publicVoucherView(voucher), { headers: { 'Cache-Control': 'private, no-store' } });
  } catch (error) {
    console.error('Voucher verification failed', error);
    return NextResponse.json({ error: 'Voucher data is temporarily unavailable.' }, { status: 503 });
  }
}

export async function PATCH(request: Request) {
  const denied = await requireAdmin(request);
  if (denied) return denied;

  const read = await readJsonBody(request, { maxBytes: ADMIN_MAX_BODY_BYTES });
  if (!read.ok) return read.response;
  const parsed = adminVoucherRedemptionSchema.safeParse(read.body);
  if (!parsed.success) return NextResponse.json(validationError(parsed.error), { status: 400 });

  try {
    const result = await store.redeemVoucher(parsed.data.code, parsed.data.amount);
    if (!result.success) return NextResponse.json({ error: result.message }, { status: 409 });
    return NextResponse.json(result, { headers: { 'Cache-Control': 'private, no-store' } });
  } catch (error) {
    // Storage failures stay generic: the raw driver message is for server logs only.
    console.error('Voucher redemption failed', error);
    return NextResponse.json({ error: 'Unable to redeem voucher.' }, { status: 503 });
  }
}
