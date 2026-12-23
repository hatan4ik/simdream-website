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
import { insertPromoLedgerEntry, queryPromoLedgerItems, upsertPromoLedgerEntry } from './promo-traceability-ledger';

export {
  encodeGiftCertificateOrderNote,
  generateGiftCertificateCode,
  parseGiftCertificateOrderNote,
  toMemberGiftCertificateVouchers,
  type GiftCertificateOrderMeta,
  type MemberGiftCertificateRecord,
};

const GIFT_CERT_LEDGER_QUERY_LIMIT = 100;
const MAX_GIFT_CERT_QUANTITY_PER_LINE = 100;
const EMAIL_CLAIM_RETRY_COOLDOWN_MS = 60_000;
const VALID_EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const RU_GIFT_CERT_PACKAGE_TITLES: Readonly<Record<string, string>> = {
  'pkg-discovery-30': 'Первый полёт (30 мин)',
  'pkg-captain-60': 'Час за штурвалом (60 мин)',
  'pkg-ultimate-90': 'Испытание командира (90 мин)',
  'pkg-grand-120': 'Большой рейс (120 мин)',
  'pkg-promo-45': 'Дневной полёт · Вс–Вт (45 мин)',
};

function shouldRetryExistingBoardingPassEmail(existingNotes: string, nowMs: number): boolean {
  if (parseLedgerNoteTag(existingNotes, 'emailSent') === '1') return false;
  const failedAtMs = Number(parseLedgerNoteTag(existingNotes, 'emailFailedAt') ?? NaN);
  const claimedAtMs = Number(parseLedgerNoteTag(existingNotes, 'emailClaimedAt') ?? NaN);
  if (Number.isFinite(failedAtMs) && (!Number.isFinite(claimedAtMs) || failedAtMs >= claimedAtMs)) return true;
  if (Number.isFinite(claimedAtMs) && nowMs - claimedAtMs <= EMAIL_CLAIM_RETRY_COOLDOWN_MS) return false;
  return true;
}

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
      const rawQuantity = Math.round(item.quantity || 1);
      if (rawQuantity > MAX_GIFT_CERT_QUANTITY_PER_LINE) {
        console.error('[gift-cert] Line item quantity exceeded cap', {
          orderId: event.orderId,
          lineIdx,
          rawQuantity,
          cap: MAX_GIFT_CERT_QUANTITY_PER_LINE,
        });
      }
      certItems.push({
        packageId: matchedPkgId as GiftCertificatePackageId,
        quantity: Math.max(1, Math.min(MAX_GIFT_CERT_QUANTITY_PER_LINE, rawQuantity)),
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

  const recipientName = meta?.recipientName || event.customerName || '';
  const recipientEmail = parseSafeEmail(meta?.recipientEmail);
  const senderName = meta?.senderName || event.customerName || '';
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
      packageTitle: meta?.language?.trim().toLowerCase() === 'ru'
        ? (RU_GIFT_CERT_PACKAGE_TITLES[packageId] ?? pkg.title)
        : pkg.title,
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

  const handleExistingUnit = async (
    existing: { id: string; data: Record<string, unknown> },
    deterministicId: string,
    packageId: GiftCertificatePackageId,
    pkg: NonNullable<ReturnType<typeof giftCertificatePackageById>>
  ): Promise<IssuedGiftCertificateSummary> => {
    const existingStatus = String(existing.data.status ?? '').toUpperCase();
    const existingCode = String(existing.data.code ?? '').trim();
    const existingNotes = String(existing.data.notes ?? '');
    const existingCouponId = parseLedgerNoteTag(existingNotes, 'couponId') ?? '';
    const existingExpiresAt = parseLedgerNoteTag(existingNotes, 'expiresAt') ?? '';
    let emailDelivered = false;
    if (existingStatus === 'ISSUED' && existingCode && shouldRetryExistingBoardingPassEmail(existingNotes, nowMs)) {
      const emailResult = await dispatchBoardingPass(existingCode, packageId, pkg, existingExpiresAt);
      emailDelivered = isDirectToRecipient ? emailResult.recipientDelivered : emailResult.senderDelivered;
      if (emailDelivered) {
        const stamped = await upsertPromoLedgerEntry({
          existingItem: existing,
          deterministicId,
          code: existingCode,
          instrumentKind: 'GIFT_CERTIFICATE',
          status: 'ISSUED',
          orderId: event.orderId,
          notes: 'emailSent:1',
        });
        if (!stamped) {
          console.warn('[gift-cert] Failed to record emailSent:1 on ledger entry', { orderId: event.orderId, deterministicId });
        }
      } else if (targetEmail && isSendgridConfiguredNow()) {
        anyBoardingPassEmailFailed = true;
      }
    }
    return { orderId: event.orderId, packageId, couponId: existingCouponId, code: existingCode, expiresAtIso: existingExpiresAt, alreadyIssued: true, emailDelivered };
  };

  for (const { packageId, quantity, lineIdx } of certItems) {
    const pkg = giftCertificatePackageById(packageId);
    const wixServiceId = wixServiceIdFor(packageId);
    if (!pkg || !wixServiceId) continue;

    for (let unitIdx = 0; unitIdx < quantity; unitIdx++) {
      const deterministicId = `giftcert_${event.orderId}_${lineIdx}_${unitIdx}`;
      const existing = existingById.get(deterministicId);
      if (existing) {
        issued.push(await handleExistingUnit(existing, deterministicId, packageId, pkg));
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
        `emailClaimedAt:${nowMs}`,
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
      const insertOutcome = await insertPromoLedgerEntry(ledgerPayload);
      if (insertOutcome === 'failed') {
        throw new WixUpstreamError('Failed to persist Gift Certificate ledger entry.', 503);
      }
      if (insertOutcome === 'conflict') {
        const refreshedRows = await queryPromoLedgerItems(
          { orderId: { $eq: event.orderId }, instrumentKind: { $eq: 'GIFT_CERTIFICATE' } },
          GIFT_CERT_LEDGER_QUERY_LIMIT,
          { strict: true }
        );
        const racedExisting = refreshedRows.find((row) => row.id === deterministicId);
        if (!racedExisting) {
          throw new WixUpstreamError('Failed to reload conflicting Gift Certificate ledger entry.', 503);
        }
        existingById.set(deterministicId, racedExisting);
        issued.push(await handleExistingUnit(racedExisting, deterministicId, packageId, pkg));
        continue;
      }

      const emailResult = await dispatchBoardingPass(minted.code, packageId, pkg, minted.expiresAtIso);
      const boardingPassDelivered = isDirectToRecipient ? emailResult.recipientDelivered : emailResult.senderDelivered;
      if (boardingPassDelivered) {
        const stamped = await upsertPromoLedgerEntry({ ...ledgerPayload, notes: `${notes} | emailSent:1` });
        if (!stamped) {
          console.warn('[gift-cert] Failed to record emailSent:1 on ledger entry', {
            orderId: event.orderId,
            deterministicId,
          });
        }
      } else if (targetEmail && isSendgridConfiguredNow()) {
        // Stamp emailFailedAt so fast Wix retries (<60s) retry delivery immediately instead of returning 200.
        await upsertPromoLedgerEntry({ ...ledgerPayload, notes: `${notes} | emailFailedAt:${nowMs}` });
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
    if (status === 'REVERSED') continue;
    const notes = String(row.data.notes ?? '');
    const code = String(row.data.code ?? '').trim() || undefined;
    if (status === 'REDEEMED') {
      if (parseLedgerNoteTag(notes, 'purchaseRefunded') === '1') continue;
      const stamped = await upsertPromoLedgerEntry({ existingItem: row, code, instrumentKind: 'GIFT_CERTIFICATE', status: 'REDEEMED', orderId: event.orderId, notes: 'purchaseRefunded:1' });
      if (!stamped) throw new WixUpstreamError('Failed to stamp purchaseRefunded on redeemed Gift Certificate.', 503);
      continue;
    }
    const couponId = parseLedgerNoteTag(notes, 'couponId');
    if (couponId) await deactivateWixGiftCertificateCoupon(couponId);
    const saved = await upsertPromoLedgerEntry({ existingItem: row, code, instrumentKind: 'GIFT_CERTIFICATE', status: 'REVERSED', orderId: event.orderId, reversedAt: now.toISOString(), notes: 'revokedByOrderReversal' });
    if (!saved) throw new WixUpstreamError('Failed to persist Gift Certificate reversal in ledger.', 503);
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
