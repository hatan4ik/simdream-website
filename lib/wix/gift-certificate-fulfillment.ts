import 'server-only';

import {
  giftCertificateAmount,
  giftCertificatePackageById,
  type GiftCertificatePackageId,
} from '@/lib/catalog/gift-voucher-packages';
import { isSendgridConfiguredNow } from '@/lib/sendgrid-transport';
import { isBasicEmailAddress, normalizeMemberEmail } from '@/lib/utils';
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
  queryWixCouponsByCodes,
} from './gift-certificate-coupons';
import { sendGiftCertificateBoardingPassEmails } from './gift-certificate-email';
import { resolveGiftCertPackageTitle } from './gift-certificate-email-copy';
import type { WixOrderWebhookEvent } from './loyalty-webhooks';
import { getManagedWixAppCredentials, WixUpstreamError } from './managed-app-auth';
import { insertPromoLedgerEntry, queryPromoLedgerItems, queryPromoLedgerItemsPaginated, upsertPromoLedgerEntry } from './promo-traceability-ledger';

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

function shouldRetryEmailTag(notes: string, sentTag: string, failedTag: string, nowMs: number): boolean {
  if (parseLedgerNoteTag(notes, sentTag) === '1') return false;
  const failedAtMs = Number(parseLedgerNoteTag(notes, failedTag) ?? NaN);
  const claimedAtMs = Number(parseLedgerNoteTag(notes, 'emailClaimedAt') ?? NaN);
  if (Number.isFinite(failedAtMs) && (!Number.isFinite(claimedAtMs) || failedAtMs >= claimedAtMs)) return true;
  if (Number.isFinite(claimedAtMs) && nowMs - claimedAtMs <= EMAIL_CLAIM_RETRY_COOLDOWN_MS) return false;
  return true;
}

function parseSafeEmail(raw?: string): string | undefined {
  if (!raw) return undefined;
  const normalized = normalizeMemberEmail(raw);
  return isBasicEmailAddress(normalized) ? normalized : undefined;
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
  now: Date = new Date(),
  options?: { siteOrigin?: string }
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
  const existingRows = await queryPromoLedgerItemsPaginated(
    { orderId: { $eq: event.orderId }, instrumentKind: { $eq: 'GIFT_CERTIFICATE' } },
    { limit: GIFT_CERT_LEDGER_QUERY_LIMIT, strict: true }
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
  const pdfDeadlineAtMs = Date.now() + 2_500;
  let anyBoardingPassEmailFailed = false;
  const safeSenderNote = senderName.replace(/[;|]/g, ' ').trim().slice(0, 80);

  const dispatchBoardingPass = async (
    code: string,
    packageId: GiftCertificatePackageId,
    pkg: NonNullable<ReturnType<typeof giftCertificatePackageById>>,
    expiresAtIso: string,
    opts?: { skipRecipient?: boolean; skipBuyerReceipt?: boolean }
  ) =>
    sendGiftCertificateBoardingPassEmails({
      code, packageId, packageTitle: resolveGiftCertPackageTitle(packageId, meta?.language, pkg.title),
      durationMinutes: pkg.durationMinutes, amountIls: giftCertificateAmount(pkg), designId: meta?.designId,
      hidePrice: Boolean(meta?.hidePrice), expiresAtIso, recipientName, recipientEmail, senderName, senderEmail,
      personalMessage: meta?.personalMessage, orderNumber: event.orderNumber, orderId: event.orderId,
      language: meta?.language, siteOrigin: options?.siteOrigin, pdfDeadlineAtMs, ...opts,
    });

  const buildBasePayload = (deterministicId: string, packageId: GiftCertificatePackageId, pkg: NonNullable<ReturnType<typeof giftCertificatePackageById>>, code: string, notes: string) => ({
    deterministicId, code, instrumentKind: 'GIFT_CERTIFICATE' as const, status: 'ISSUED' as const, orderId: event.orderId,
    ...(event.orderNumber ? { orderNumber: event.orderNumber } : {}), ...(event.contactId ? { customerContactId: event.contactId } : {}),
    ...(targetEmail ? { customerEmail: targetEmail } : {}), ...(recipientName ? { customerName: recipientName } : {}),
    ...(senderEmail && recipientEmail && senderEmail !== recipientEmail ? { referrerEmail: senderEmail } : {}),
    discountIls: giftCertificateAmount(pkg), orderTotalIls: event.orderTotalIls ?? giftCertificateAmount(pkg), claimedAt: now.toISOString(), notes,
  });

  const finishMintAndEmail = async (
    deterministicId: string, lineIdx: number, unitIdx: number, packageId: GiftCertificatePackageId,
    pkg: NonNullable<ReturnType<typeof giftCertificatePackageById>>, wixServiceId: string, baseNotes: string, existingItem?: { id: string; data: Record<string, unknown> }
  ): Promise<IssuedGiftCertificateSummary> => {
    let minted: Awaited<ReturnType<typeof mintWixGiftCertificateCoupon>>;
    try {
      minted = await mintWixGiftCertificateCoupon({ orderId: event.orderId, orderNumber: event.orderNumber, lineIdx, unitIdx, packageId, durationMinutes: pkg.durationMinutes, wixServiceId, nowMs });
    } catch (error) {
      await upsertPromoLedgerEntry({ ...(existingItem ? { existingItem } : {}), ...buildBasePayload(deterministicId, packageId, pkg, '', `mintFailedAt:${nowMs}`) });
      throw error;
    }
    const mintedNotes = `${baseNotes} | couponId:${minted.couponId};expiresAt:${minted.expiresAtIso} | minting:0`;
    // Re-read after minting so a concurrent ORDER_CANCELED reversal deactivates the coupon instead of overwriting REVERSED.
    // On a transient query error, keep existingItem so minted couponId metadata is still persisted.
    let afterMintRow = existingItem;
    try {
      const afterMintRows = await queryPromoLedgerItemsPaginated(
        { orderId: { $eq: event.orderId }, instrumentKind: { $eq: 'GIFT_CERTIFICATE' } },
        { limit: GIFT_CERT_LEDGER_QUERY_LIMIT, strict: true }
      );
      afterMintRow = afterMintRows.find((row) => row.id === deterministicId) ?? existingItem;
    } catch (err) {
      console.warn('[gift-cert] Post-mint reversal check query failed; saving minted coupon', err instanceof Error ? err.name : 'unknown');
    }
    if (String(afterMintRow?.data.status ?? '').toUpperCase() === 'REVERSED') {
      await deactivateWixGiftCertificateCoupon(minted.couponId);
      const revoked = await upsertPromoLedgerEntry({ existingItem: afterMintRow, ...buildBasePayload(deterministicId, packageId, pkg, minted.code, mintedNotes), status: 'REVERSED', reversedAt: now.toISOString() });
      if (!revoked) throw new WixUpstreamError('Failed to persist deactivated Gift Certificate reversal.', 503);
      return { orderId: event.orderId, packageId, couponId: minted.couponId, code: minted.code, expiresAtIso: minted.expiresAtIso, alreadyIssued: false, emailDelivered: false };
    }
    const ledgerPayload = buildBasePayload(deterministicId, packageId, pkg, minted.code, mintedNotes);
    const saved = await upsertPromoLedgerEntry({ ...(afterMintRow ? { existingItem: afterMintRow } : {}), ...ledgerPayload });
    if (!saved) throw new WixUpstreamError('Failed to persist minted Gift Certificate coupon in ledger.', 503);

    const emailResult = await dispatchBoardingPass(minted.code, packageId, pkg, minted.expiresAtIso);
    const boardingPassDelivered = isDirectToRecipient ? emailResult.recipientDelivered : emailResult.senderDelivered;
    const receiptNeeded = isDirectToRecipient && Boolean(senderEmail);
    const tags = [
      ...(boardingPassDelivered ? ['emailSent:1'] : []), ...(receiptNeeded && emailResult.senderDelivered ? ['buyerReceiptSent:1'] : []),
      ...(!boardingPassDelivered && targetEmail && isSendgridConfiguredNow() ? [`emailFailedAt:${nowMs}`] : []),
      ...(boardingPassDelivered && receiptNeeded && !emailResult.senderDelivered && isSendgridConfiguredNow() ? [`buyerReceiptFailedAt:${nowMs}`] : []),
    ];
    if (tags.length > 0 && !(await upsertPromoLedgerEntry({ ...ledgerPayload, notes: `${mintedNotes} | ${tags.join(' | ')}` })) && boardingPassDelivered) {
      console.warn('[gift-cert] Failed to record emailSent:1 on ledger entry', { orderId: event.orderId, deterministicId });
    }
    if ((!boardingPassDelivered || (receiptNeeded && !emailResult.senderDelivered)) && targetEmail && isSendgridConfiguredNow()) anyBoardingPassEmailFailed = true;
    return { orderId: event.orderId, packageId, couponId: minted.couponId, code: minted.code, expiresAtIso: minted.expiresAtIso, alreadyIssued: false, emailDelivered: boardingPassDelivered };
  };

  const handleExistingUnit = async (
    existing: { id: string; data: Record<string, unknown> }, deterministicId: string, lineIdx: number, unitIdx: number,
    packageId: GiftCertificatePackageId, pkg: NonNullable<ReturnType<typeof giftCertificatePackageById>>, wixServiceId: string
  ): Promise<IssuedGiftCertificateSummary> => {
    const existingStatus = String(existing.data.status ?? '').toUpperCase();
    const existingCode = String(existing.data.code ?? '').trim();
    const existingNotes = String(existing.data.notes ?? '');
    const existingCouponId = parseLedgerNoteTag(existingNotes, 'couponId') ?? '';
    const existingExpiresAt = parseLedgerNoteTag(existingNotes, 'expiresAt') ?? '';
    if (existingStatus === 'ISSUED' && !existingCode) {
      const claimedAtMs = Number(parseLedgerNoteTag(existingNotes, 'emailClaimedAt') ?? NaN);
      const canRecover = Boolean(parseLedgerNoteTag(existingNotes, 'mintFailedAt')) || !Number.isFinite(claimedAtMs) || nowMs - claimedAtMs > EMAIL_CLAIM_RETRY_COOLDOWN_MS;
      if (!canRecover) throw new WixUpstreamError('Gift certificate minting is currently in progress.', 503);
      return finishMintAndEmail(deterministicId, lineIdx, unitIdx, packageId, pkg, wixServiceId, existingNotes, existing);
    }
    let emailDelivered = false;
    if (existingStatus === 'ISSUED' && existingCode) {
      const needsPass = shouldRetryEmailTag(existingNotes, 'emailSent', 'emailFailedAt', nowMs);
      const needsReceipt = isDirectToRecipient && Boolean(senderEmail) && shouldRetryEmailTag(existingNotes, 'buyerReceiptSent', 'buyerReceiptFailedAt', nowMs);
      if (needsPass || needsReceipt) {
        // shortcut: Wix Data V2 lacks CAS, so concurrent retries before emailSent:1 is persisted are best-effort.
        const emailResult = await dispatchBoardingPass(existingCode, packageId, pkg, existingExpiresAt, { skipRecipient: !needsPass, skipBuyerReceipt: !needsReceipt });
        const passOk = !needsPass || (isDirectToRecipient ? emailResult.recipientDelivered : emailResult.senderDelivered);
        const receiptOk = !needsReceipt || emailResult.senderDelivered;
        emailDelivered = (needsPass ? passOk : false) || (needsReceipt ? emailResult.senderDelivered : false);
        const tags = [
          `emailClaimedAt:${nowMs}`,
          ...(needsPass && passOk ? ['emailSent:1'] : []),
          ...(needsPass && !passOk && isSendgridConfiguredNow() ? [`emailFailedAt:${nowMs}`] : []),
          ...(needsReceipt && emailResult.senderDelivered ? ['buyerReceiptSent:1'] : []),
          ...(needsPass && passOk && needsReceipt && !emailResult.senderDelivered && isSendgridConfiguredNow() ? [`buyerReceiptFailedAt:${nowMs}`] : []),
        ];
        const stamped = await upsertPromoLedgerEntry({ existingItem: existing, deterministicId, code: existingCode, instrumentKind: 'GIFT_CERTIFICATE', status: 'ISSUED', orderId: event.orderId, notes: tags.join(' | ') });
        if (!stamped) console.warn('[gift-cert] Failed to record emailSent:1 on ledger entry', { orderId: event.orderId, deterministicId });
        if (((needsPass && !passOk) || (needsReceipt && !receiptOk)) && targetEmail && isSendgridConfiguredNow()) anyBoardingPassEmailFailed = true;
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
      if (existing) { issued.push(await handleExistingUnit(existing, deterministicId, lineIdx, unitIdx, packageId, pkg, wixServiceId)); continue; }
      const baseNotes = [`pkg:${packageId}`, `dur:${pkg.durationMinutes}`, `design:${meta?.designId ?? 'skyline'}`, `hide:${meta?.hidePrice ? '1' : '0'}`, ...(safeSenderNote ? [`from:${safeSenderNote}`] : []), `emailClaimedAt:${nowMs}`, 'minting:1'].join(';');
      const insertOutcome = await insertPromoLedgerEntry(buildBasePayload(deterministicId, packageId, pkg, '', baseNotes));
      if (insertOutcome === 'failed') throw new WixUpstreamError('Failed to persist Gift Certificate ledger entry.', 503);
      if (insertOutcome === 'conflict') {
        const refreshedRows = await queryPromoLedgerItemsPaginated({ orderId: { $eq: event.orderId }, instrumentKind: { $eq: 'GIFT_CERTIFICATE' } }, { limit: GIFT_CERT_LEDGER_QUERY_LIMIT, strict: true });
        const racedExisting = refreshedRows.find((row) => row.id === deterministicId);
        if (!racedExisting) throw new WixUpstreamError('Failed to reload conflicting Gift Certificate ledger entry.', 503);
        existingById.set(deterministicId, racedExisting);
        issued.push(await handleExistingUnit(racedExisting, deterministicId, lineIdx, unitIdx, packageId, pkg, wixServiceId));
        continue;
      }
      issued.push(await finishMintAndEmail(deterministicId, lineIdx, unitIdx, packageId, pkg, wixServiceId, baseNotes));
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

  const rows = await queryPromoLedgerItemsPaginated(
    { orderId: { $eq: event.orderId }, instrumentKind: { $eq: 'GIFT_CERTIFICATE' } },
    { limit: GIFT_CERT_LEDGER_QUERY_LIMIT, strict: true }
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

const readWixDateIso = (value: unknown): string | undefined => {
  if (typeof value === 'string' && value.trim()) return value.trim();
  if (value && typeof value === 'object' && '$date' in value && typeof (value as { $date?: unknown }).$date === 'string') {
    return (value as { $date: string }).$date.trim() || undefined;
  }
  return undefined;
};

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
      const createdAt =
        readWixDateIso(item.data.claimedAt) ??
        readWixDateIso(item.data._createdDate) ??
        new Date(0).toISOString();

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

  const certs = [...byId.values()].sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
  const issuedCodes = certs.filter((c) => c.status === 'ISSUED').map((c) => c.code);
  if (issuedCodes.length === 0) return certs;

  const liveByCode = await queryWixCouponsByCodes(issuedCodes).catch(() => null);
  if (!liveByCode) return certs;
  const nowMs = Date.now();
  return certs.map((cert) => {
    if (cert.status !== 'ISSUED') return cert;
    const live = liveByCode.get(cert.code.trim().toUpperCase());
    if (!live) {
      const createdMs = Date.parse(cert.createdAt);
      const isOldEnough = Number.isFinite(createdMs) && nowMs - createdMs >= 5 * 60_000;
      return isOldEnough ? { ...cert, status: 'REVERSED' as const } : cert;
    }
    if (live.numberOfUsages > 0 && (live.usageLimit === undefined || live.numberOfUsages >= live.usageLimit)) {
      return { ...cert, status: 'REDEEMED' as const };
    }
    if (!live.active || live.expired) return { ...cert, status: 'REVERSED' as const };
    return cert;
  });
}
