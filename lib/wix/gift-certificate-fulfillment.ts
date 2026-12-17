import 'server-only';

import { z } from 'zod';
import {
  giftCertificateAmount,
  giftCertificatePackageById,
  type GiftCertificatePackageId,
} from '@/lib/catalog/gift-voucher-packages';
import { cancelResponseBody } from '@/lib/http/timeouts';
import {
  giftCertificatePackageIdForWixProduct,
  wixServiceIdFor,
} from './catalog';
import {
  encodeGiftCertificateOrderNote,
  generateGiftCertificateCode,
  parseGiftCertificateOrderNote,
  parseLedgerNoteTag,
  toMemberGiftCertificateVouchers,
  type GiftCertificateOrderMeta,
  type MemberGiftCertificateRecord,
} from './gift-certificate-codec';
import { sendGiftCertificateBoardingPassEmails } from './gift-certificate-email';
import type { WixOrderWebhookEvent } from './loyalty-webhooks';
import { fetchManagedWixApi, getManagedWixAppCredentials, WixUpstreamError } from './managed-app-auth';
import {
  queryPromoLedgerItems,
  upsertPromoLedgerEntry,
} from './promo-traceability-ledger';

export {
  encodeGiftCertificateOrderNote,
  generateGiftCertificateCode,
  parseGiftCertificateOrderNote,
  toMemberGiftCertificateVouchers,
  type GiftCertificateOrderMeta,
  type MemberGiftCertificateRecord,
};

const WIX_COUPONS_BASE_URL = 'https://www.wixapis.com/stores/v2/coupons';
const GIFT_CERT_TTL_MS = 2 * 365 * 86_400_000;
const DUPLICATE_COUPON_RE = /duplicate|already\s*exists|unique|conflict/i;
const MAX_CODE_MINT_ATTEMPTS = 4;

const createCouponResponseSchema = z
  .object({
    id: z.string().optional(),
    coupon: z.object({ id: z.string().optional(), _id: z.string().optional() }).loose().optional(),
  })
  .loose();

export interface IssuedGiftCertificateSummary {
  orderId: string;
  packageId: GiftCertificatePackageId;
  couponId: string;
  code: string;
  expiresAtIso: string;
  alreadyIssued: boolean;
  emailDelivered: boolean;
}

async function mintWixGiftCertificateCoupon(input: {
  orderId: string;
  orderNumber?: string;
  packageId: GiftCertificatePackageId;
  durationMinutes: number;
  wixServiceId: string;
  nowMs: number;
}): Promise<{ couponId: string; code: string; expiresAtIso: string }> {
  const expiresMs = input.nowMs + GIFT_CERT_TTL_MS;
  const expiresAtIso = new Date(expiresMs).toISOString();
  const orderLabel = input.orderNumber?.trim() ? `#${input.orderNumber.trim()}` : input.orderId.slice(0, 12);
  const couponName = `Gift Cert ${input.durationMinutes}m | Order ${orderLabel}`.slice(0, 80);

  for (let attempt = 0; attempt < MAX_CODE_MINT_ATTEMPTS; attempt++) {
    const code = generateGiftCertificateCode(input.durationMinutes);
    const specification = {
      name: couponName,
      code,
      active: true,
      startTime: String(input.nowMs),
      expirationTime: String(expiresMs),
      scope: {
        namespace: 'bookings',
        group: {
          name: 'service',
          entityId: input.wixServiceId,
        },
      },
      percentOffRate: 100,
      usageLimit: 1,
      limitedToOneItem: true,
      tags: ['gift-certificate', `pkg:${input.packageId}`, `order:${input.orderId}`],
    };

    const response = await fetchManagedWixApi(WIX_COUPONS_BASE_URL, {
      method: 'POST',
      body: { specification },
      readOnly: false,
      onError: (status, message) => new WixUpstreamError(message, status),
    });

    if (!response.ok) {
      const errText = await response.text().catch(() => '');
      if ((response.status === 400 || response.status === 409) && (response.status === 409 || DUPLICATE_COUPON_RE.test(errText))) {
        continue;
      }
      throw new WixUpstreamError(`Wix Gift Certificate coupon creation returned HTTP ${response.status}.`, response.status);
    }

    const parsed = createCouponResponseSchema.safeParse(await response.json().catch(() => null));
    const couponId = parsed.success ? (parsed.data.id ?? parsed.data.coupon?.id ?? parsed.data.coupon?._id ?? '').trim() : '';
    if (!couponId) {
      throw new WixUpstreamError('Wix Gift Certificate coupon creation returned no coupon ID.', 502);
    }
    return { couponId, code, expiresAtIso };
  }

  throw new WixUpstreamError('Failed to generate a unique Gift Certificate coupon code.', 409);
}

/**
 * Idempotently mints single-use, 2-year, 100%-off package-scoped Wix Coupons V2 for any
 * Flight Gift Certificate line items in a paid order, records them in `PromoAndReferralLedger`,
 * and dispatches personalized SendGrid Digital Boarding Pass emails.
 */
export async function fulfillGiftCertificateOrderPaid(
  event: WixOrderWebhookEvent,
  now: Date = new Date()
): Promise<IssuedGiftCertificateSummary[]> {
  if (!getManagedWixAppCredentials()) return [];

  const certItems: Array<{ packageId: GiftCertificatePackageId; quantity: number; lineIdx: number }> = [];
  event.lineItems.forEach((item, lineIdx) => {
    const rawId = item.serviceId?.trim();
    if (!rawId) return;
    const matchedPkgId = giftCertificatePackageIdForWixProduct(rawId);
    if (matchedPkgId) {
      certItems.push({
        packageId: matchedPkgId as GiftCertificatePackageId,
        quantity: Math.max(1, Math.min(10, Math.round(item.quantity || 1))),
        lineIdx,
      });
    }
  });

  if (certItems.length === 0) return [];

  const meta = parseGiftCertificateOrderNote(event.buyerNote);
  const existingRows = await queryPromoLedgerItems({
    orderId: { $eq: event.orderId },
    instrumentKind: { $eq: 'GIFT_CERTIFICATE' },
  });
  const existingById = new Map(existingRows.map((row) => [row.id, row]));

  const issued: IssuedGiftCertificateSummary[] = [];
  const nowMs = now.getTime();

  for (const { packageId, quantity, lineIdx } of certItems) {
    const pkg = giftCertificatePackageById(packageId);
    const wixServiceId = wixServiceIdFor(packageId);
    if (!pkg || !wixServiceId) continue;

    for (let unitIdx = 0; unitIdx < quantity; unitIdx++) {
      const deterministicId = `giftcert_${event.orderId}_${lineIdx}_${unitIdx}`;
      const existing = existingById.get(deterministicId);
      if (existing) {
        const existingCode = String(existing.data.code ?? '').trim();
        const existingNotes = String(existing.data.notes ?? '');
        issued.push({
          orderId: event.orderId,
          packageId,
          couponId: parseLedgerNoteTag(existingNotes, 'couponId') ?? '',
          code: existingCode,
          expiresAtIso: parseLedgerNoteTag(existingNotes, 'expiresAt') ?? '',
          alreadyIssued: true,
          emailDelivered: false,
        });
        continue;
      }

      const minted = await mintWixGiftCertificateCoupon({
        orderId: event.orderId,
        orderNumber: event.orderNumber,
        packageId,
        durationMinutes: pkg.durationMinutes,
        wixServiceId,
        nowMs,
      });

      const recipientName = meta?.recipientName || event.customerName || 'Captain';
      const recipientEmail = meta?.recipientEmail || undefined;
      const senderName = meta?.senderName || event.customerName || 'Sim Dream Guest';
      const senderEmail = meta?.senderEmail || event.customerEmail || undefined;
      const targetEmail = recipientEmail || senderEmail;
      const notes = [
        `couponId:${minted.couponId}`,
        `pkg:${packageId}`,
        `dur:${pkg.durationMinutes}`,
        `design:${meta?.designId ?? 'skyline'}`,
        `hide:${meta?.hidePrice ? '1' : '0'}`,
        `expiresAt:${minted.expiresAtIso}`,
      ].join(';');

      await upsertPromoLedgerEntry({
        deterministicId,
        code: minted.code,
        instrumentKind: 'GIFT_CERTIFICATE',
        status: 'ISSUED',
        orderId: event.orderId,
        ...(event.orderNumber ? { orderNumber: event.orderNumber } : {}),
        ...(event.contactId ? { customerContactId: event.contactId } : {}),
        ...(targetEmail ? { customerEmail: targetEmail } : {}),
        ...(recipientName ? { customerName: recipientName } : {}),
        ...(senderEmail && recipientEmail && senderEmail.toLowerCase() !== recipientEmail.toLowerCase()
          ? { referrerEmail: senderEmail }
          : {}),
        discountIls: giftCertificateAmount(pkg),
        orderTotalIls: event.orderTotalIls ?? giftCertificateAmount(pkg),
        claimedAt: now.toISOString(),
        notes,
      });

      const emailResult = await sendGiftCertificateBoardingPassEmails({
        code: minted.code,
        packageId,
        packageTitle: pkg.title,
        durationMinutes: pkg.durationMinutes,
        amountIls: giftCertificateAmount(pkg),
        hidePrice: Boolean(meta?.hidePrice),
        expiresAtIso: minted.expiresAtIso,
        recipientName,
        recipientEmail,
        senderName,
        senderEmail,
        personalMessage: meta?.personalMessage,
        orderNumber: event.orderNumber,
        orderId: event.orderId,
        language: meta?.language,
      });

      issued.push({
        orderId: event.orderId,
        packageId,
        couponId: minted.couponId,
        code: minted.code,
        expiresAtIso: minted.expiresAtIso,
        alreadyIssued: false,
        emailDelivered: emailResult.recipientDelivered || emailResult.senderDelivered,
      });
    }
  }

  return issued;
}

/**
 * Deactivates any unredeemed Wix Gift Certificate coupons minted for a cancelled/refunded order
 * (`PATCH /stores/v2/coupons/{id}` with `active: false`) and marks the ledger entries `REVERSED`.
 */
export async function revokeGiftCertificateOrderReversed(
  event: WixOrderWebhookEvent,
  now: Date = new Date()
): Promise<number> {
  if (!getManagedWixAppCredentials()) return 0;

  const rows = await queryPromoLedgerItems({
    orderId: { $eq: event.orderId },
    instrumentKind: { $eq: 'GIFT_CERTIFICATE' },
  });
  let revokedCount = 0;

  for (const row of rows) {
    const status = String(row.data.status ?? '').toUpperCase();
    if (status === 'REDEEMED' || status === 'REVERSED') continue;
    const notes = String(row.data.notes ?? '');
    const couponId = parseLedgerNoteTag(notes, 'couponId');
    if (couponId) {
      const response = await fetchManagedWixApi(
        `${WIX_COUPONS_BASE_URL}/${encodeURIComponent(couponId)}`,
        {
          method: 'PATCH',
          body: { specification: { active: false } },
          readOnly: false,
        }
      );
      await cancelResponseBody(response);
      if (!response.ok && response.status !== 404) {
        console.warn('Gift certificate coupon deactivation failed', response.status);
        continue;
      }
    }

    await upsertPromoLedgerEntry({
      existingItem: row,
      code: String(row.data.code ?? '').trim() || undefined,
      instrumentKind: 'GIFT_CERTIFICATE',
      status: 'REVERSED',
      orderId: event.orderId,
      reversedAt: now.toISOString(),
      notes: `${notes}${notes ? ';' : ''}revokedByOrderReversal`,
    });
    revokedCount += 1;
  }

  return revokedCount;
}

/** Lists Flight Gift Certificates issued to or purchased by the signed-in member for `/dashboard`. */
export async function listMemberGiftCertificates(input: {
  contactId?: string | null;
  email?: string | null;
}): Promise<MemberGiftCertificateRecord[]> {
  if (!getManagedWixAppCredentials()) return [];
  const normalizedEmail = input.email?.trim().toLowerCase() || '';
  const contactId = input.contactId?.trim() || '';
  if (!contactId && !normalizedEmail) return [];

  const queries: Array<Promise<Array<{ id: string; data: Record<string, unknown> }>>> = [];
  if (contactId) {
    queries.push(queryPromoLedgerItems({ customerContactId: { $eq: contactId }, instrumentKind: { $eq: 'GIFT_CERTIFICATE' } }));
  }
  if (normalizedEmail) {
    queries.push(queryPromoLedgerItems({ customerEmail: { $eq: normalizedEmail }, instrumentKind: { $eq: 'GIFT_CERTIFICATE' } }));
    queries.push(queryPromoLedgerItems({ referrerEmail: { $eq: normalizedEmail }, instrumentKind: { $eq: 'GIFT_CERTIFICATE' } }));
  }

  let settled: Array<Array<{ id: string; data: Record<string, unknown> }>>;
  try {
    settled = await Promise.all(queries);
  } catch {
    return [];
  }
  const byId = new Map<string, MemberGiftCertificateRecord>();

  for (const list of settled) {
    for (const item of list) {
      if (byId.has(item.id)) continue;
      const code = String(item.data.code ?? '').trim();
      if (!code) continue;
      const rawStatus = String(item.data.status ?? 'ISSUED').toUpperCase();
      const status: MemberGiftCertificateRecord['status'] =
        rawStatus === 'REDEEMED' ? 'REDEEMED' : rawStatus === 'REVERSED' ? 'REVERSED' : 'ISSUED';
      const notes = String(item.data.notes ?? '');
      const durStr = parseLedgerNoteTag(notes, 'dur');
      const durationMinutes = durStr && Number.isFinite(Number(durStr)) ? Number(durStr) : undefined;
      const packageId = parseLedgerNoteTag(notes, 'pkg');
      const expiresAtIso = parseLedgerNoteTag(notes, 'expiresAt');
      const recipientName = String(item.data.customerName ?? '').trim() || undefined;
      const orderNumber = String(item.data.orderNumber ?? '').trim() || undefined;
      const createdAt = String(item.data.claimedAt ?? item.data._createdDate ?? '').trim() || new Date(0).toISOString();

      byId.set(item.id, {
        id: item.id,
        code,
        ...(packageId ? { packageId } : {}),
        ...(durationMinutes ? { durationMinutes } : {}),
        status,
        ...(recipientName ? { recipientName } : {}),
        ...(expiresAtIso ? { expiresAtIso } : {}),
        createdAt,
        ...(orderNumber ? { orderNumber } : {}),
      });
    }
  }

  return [...byId.values()].sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
}
