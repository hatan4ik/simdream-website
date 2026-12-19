import 'server-only';

import {
  giftCertificateAmount,
  giftCertificatePackageById,
  type GiftCertificatePackageId,
} from '@/lib/catalog/gift-voucher-packages';
import { isSendgridConfiguredNow } from '@/lib/sendgrid-transport';
import { giftCertificatePackageIdForWixProduct, wixServiceIdFor } from './catalog';
import {
  encodeGiftCertificateOrderNote,
  generateGiftCertificateCode,
  parseGiftCertificateOrderNote,
  parseLedgerNoteTag,
  toMemberGiftCertificateVouchers,
  type GiftCertificateOrderMeta,
  type MemberGiftCertificateRecord,
} from './gift-certificate-codec';
import {
  deactivateWixGiftCertificateCoupon,
  mintWixGiftCertificateCoupon,
} from './gift-certificate-coupons';
import { sendGiftCertificateBoardingPassEmails } from './gift-certificate-email';
import type { WixOrderWebhookEvent } from './loyalty-webhooks';
import { getManagedWixAppCredentials, WixUpstreamError } from './managed-app-auth';
import { queryPromoLedgerItems, upsertPromoLedgerEntry } from './promo-traceability-ledger';

export {
  encodeGiftCertificateOrderNote,
  generateGiftCertificateCode,
  parseGiftCertificateOrderNote,
  toMemberGiftCertificateVouchers,
  type GiftCertificateOrderMeta,
  type MemberGiftCertificateRecord,
};

const GIFT_CERT_LEDGER_QUERY_LIMIT = 100;
const VALID_EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function parseSafeEmail(raw?: string): string | undefined {
  const normalized = raw?.trim().toLowerCase();
  if (!normalized || normalized.length > 254 || !VALID_EMAIL_RE.test(normalized)) return undefined;
  return normalized;
}

interface IssuedGiftCertificateSummary {
  orderId: string;
  packageId: GiftCertificatePackageId;
  couponId: string;
  code: string;
  expiresAtIso: string;
  alreadyIssued: boolean;
  emailDelivered: boolean;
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
  const existingRows = await queryPromoLedgerItems(
    { orderId: { $eq: event.orderId }, instrumentKind: { $eq: 'GIFT_CERTIFICATE' } },
    GIFT_CERT_LEDGER_QUERY_LIMIT,
    { strict: true }
  );
  const existingById = new Map(existingRows.map((row) => [row.id, row]));

  const recipientName = meta?.recipientName || event.customerName || 'Captain';
  const recipientEmail = parseSafeEmail(meta?.recipientEmail);
  const senderName = meta?.senderName || event.customerName || 'Sim Dream Guest';
  const senderEmail = parseSafeEmail(event.customerEmail) ?? parseSafeEmail(meta?.senderEmail);
  const targetEmail = recipientEmail || senderEmail;
  const isDirectToRecipient = Boolean(recipientEmail) && recipientEmail !== senderEmail;

  const issued: IssuedGiftCertificateSummary[] = [];
  const nowMs = now.getTime();
  let anyBoardingPassEmailFailed = false;

  const dispatchBoardingPass = async (
    code: string,
    packageId: GiftCertificatePackageId,
    pkg: NonNullable<ReturnType<typeof giftCertificatePackageById>>,
    expiresAtIso: string
  ) =>
    sendGiftCertificateBoardingPassEmails({
      code,
      packageId,
      packageTitle: pkg.title,
      durationMinutes: pkg.durationMinutes,
      amountIls: giftCertificateAmount(pkg),
      hidePrice: Boolean(meta?.hidePrice),
      expiresAtIso,
      recipientName,
      recipientEmail,
      senderName,
      senderEmail,
      personalMessage: meta?.personalMessage,
      orderNumber: event.orderNumber,
      orderId: event.orderId,
      language: meta?.language,
    });

  for (const { packageId, quantity, lineIdx } of certItems) {
    const pkg = giftCertificatePackageById(packageId);
    const wixServiceId = wixServiceIdFor(packageId);
    if (!pkg || !wixServiceId) continue;

    for (let unitIdx = 0; unitIdx < quantity; unitIdx++) {
      const deterministicId = `giftcert_${event.orderId}_${lineIdx}_${unitIdx}`;
      const existing = existingById.get(deterministicId);
      if (existing) {
        const existingStatus = String(existing.data.status ?? '').toUpperCase();
        const existingCode = String(existing.data.code ?? '').trim();
        const existingNotes = String(existing.data.notes ?? '');
        const existingCouponId = parseLedgerNoteTag(existingNotes, 'couponId') ?? '';
        const existingExpiresAt = parseLedgerNoteTag(existingNotes, 'expiresAt') ?? '';
        let emailDelivered = false;
        if (existingStatus === 'ISSUED' && existingCode && parseLedgerNoteTag(existingNotes, 'emailSent') !== '1') {
          const emailResult = await dispatchBoardingPass(existingCode, packageId, pkg, existingExpiresAt);
          emailDelivered = isDirectToRecipient ? emailResult.recipientDelivered : emailResult.senderDelivered;
          if (emailDelivered) {
            await upsertPromoLedgerEntry({
              existingItem: existing,
              deterministicId,
              code: existingCode,
              instrumentKind: 'GIFT_CERTIFICATE',
              status: 'ISSUED',
              orderId: event.orderId,
              notes: 'emailSent:1',
            });
          } else if (targetEmail && isSendgridConfiguredNow()) {
            anyBoardingPassEmailFailed = true;
          }
        }
        issued.push({
          orderId: event.orderId,
          packageId,
          couponId: existingCouponId,
          code: existingCode,
          expiresAtIso: existingExpiresAt,
          alreadyIssued: true,
          emailDelivered,
        });
        continue;
      }

      const minted = await mintWixGiftCertificateCoupon({
        orderId: event.orderId,
        orderNumber: event.orderNumber,
        lineIdx,
        unitIdx,
        packageId,
        durationMinutes: pkg.durationMinutes,
        wixServiceId,
        nowMs,
      });

      const notes = [
        `couponId:${minted.couponId}`,
        `pkg:${packageId}`,
        `dur:${pkg.durationMinutes}`,
        `design:${meta?.designId ?? 'skyline'}`,
        `hide:${meta?.hidePrice ? '1' : '0'}`,
        `expiresAt:${minted.expiresAtIso}`,
      ].join(';');

      const ledgerPayload = {
        deterministicId,
        code: minted.code,
        instrumentKind: 'GIFT_CERTIFICATE' as const,
        status: 'ISSUED' as const,
        orderId: event.orderId,
        ...(event.orderNumber ? { orderNumber: event.orderNumber } : {}),
        ...(event.contactId ? { customerContactId: event.contactId } : {}),
        ...(targetEmail ? { customerEmail: targetEmail } : {}),
        ...(recipientName ? { customerName: recipientName } : {}),
        ...(senderEmail && recipientEmail && senderEmail !== recipientEmail ? { referrerEmail: senderEmail } : {}),
        discountIls: giftCertificateAmount(pkg),
        orderTotalIls: event.orderTotalIls ?? giftCertificateAmount(pkg),
        claimedAt: now.toISOString(),
        notes,
      };
      const saved = await upsertPromoLedgerEntry(ledgerPayload);
      if (!saved) {
        throw new WixUpstreamError('Failed to persist Gift Certificate ledger entry.', 503);
      }

      const emailResult = await dispatchBoardingPass(minted.code, packageId, pkg, minted.expiresAtIso);
      const boardingPassDelivered = isDirectToRecipient ? emailResult.recipientDelivered : emailResult.senderDelivered;
      if (boardingPassDelivered) {
        await upsertPromoLedgerEntry({ ...ledgerPayload, notes: `${notes} | emailSent:1` });
      } else if (targetEmail && isSendgridConfiguredNow()) {
        anyBoardingPassEmailFailed = true;
      }

      issued.push({
        orderId: event.orderId,
        packageId,
        couponId: minted.couponId,
        code: minted.code,
        expiresAtIso: minted.expiresAtIso,
        alreadyIssued: false,
        emailDelivered: boardingPassDelivered,
      });
    }
  }

  if (anyBoardingPassEmailFailed) {
    throw new WixUpstreamError('Gift certificate boarding pass delivery failed.', 503);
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

  const rows = await queryPromoLedgerItems(
    { orderId: { $eq: event.orderId }, instrumentKind: { $eq: 'GIFT_CERTIFICATE' } },
    GIFT_CERT_LEDGER_QUERY_LIMIT,
    { strict: true }
  );
  let revokedCount = 0;

  for (const row of rows) {
    const status = String(row.data.status ?? '').toUpperCase();
    if (status === 'REDEEMED' || status === 'REVERSED') continue;
    const notes = String(row.data.notes ?? '');
    const couponId = parseLedgerNoteTag(notes, 'couponId');
    if (couponId) {
      await deactivateWixGiftCertificateCoupon(couponId);
    }

    const saved = await upsertPromoLedgerEntry({
      existingItem: row,
      code: String(row.data.code ?? '').trim() || undefined,
      instrumentKind: 'GIFT_CERTIFICATE',
      status: 'REVERSED',
      orderId: event.orderId,
      reversedAt: now.toISOString(),
      notes: 'revokedByOrderReversal',
    });
    if (!saved) {
      throw new WixUpstreamError('Failed to persist Gift Certificate reversal in ledger.', 503);
    }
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
    queries.push(queryPromoLedgerItems({ customerContactId: { $eq: contactId }, instrumentKind: { $eq: 'GIFT_CERTIFICATE' } }, GIFT_CERT_LEDGER_QUERY_LIMIT));
  }
  if (normalizedEmail) {
    queries.push(queryPromoLedgerItems({ customerEmail: { $eq: normalizedEmail }, instrumentKind: { $eq: 'GIFT_CERTIFICATE' } }, GIFT_CERT_LEDGER_QUERY_LIMIT));
    queries.push(queryPromoLedgerItems({ referrerEmail: { $eq: normalizedEmail }, instrumentKind: { $eq: 'GIFT_CERTIFICATE' } }, GIFT_CERT_LEDGER_QUERY_LIMIT));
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
