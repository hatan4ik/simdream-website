import 'server-only';

import { z } from 'zod';
import { AVAILABILITY_TOTAL_TIMEOUT_MS, cancelResponseBody, UPSTREAM_READ_TIMEOUT_MS } from '@/lib/http/timeouts';
import { WINGMAN_REFERRER_GIFTCARD_ILS } from '@/lib/loyalty/loyalty-rules';
import { fetchManagedWixApi, fetchManagedWixJson, WixUpstreamError } from './managed-app-auth';
import { paginateWixCursor } from './pagination';
import { cursorMetaSchema, numericLike } from './schemas';

const WIX_GIFT_CARDS_BASE_URL = 'https://www.wixapis.com/gift-cards/v1/gift-cards';
const WIX_GIFT_CARDS_QUERY_URL = `${WIX_GIFT_CARDS_BASE_URL}/query`;

const amountSchema = z.object({ amount: numericLike.optional() }).loose();
const partySchema = z.object({ email: z.string().optional(), name: z.string().optional() }).loose();

const wixGiftCardEntitySchema = z
  .object({
    id: z.string().optional(),
    _id: z.string().optional(),
    code: z.string().optional(),
    codeSuffix: z.string().optional(),
    currency: z.string().optional(),
    initialValue: amountSchema.optional(),
    balance: amountSchema.optional(),
    createdDate: z.string().optional(),
    _createdDate: z.string().optional(),
    expirationDate: z.string().nullable().optional(),
    disabledDate: z.string().nullable().optional(),
    notificationInfo: z
      .object({
        personalizedMessage: z.string().optional(),
        recipient: partySchema.optional(),
        sender: partySchema.optional(),
      })
      .loose()
      .optional(),
  })
  .loose();

type WixGiftCardEntity = z.infer<typeof wixGiftCardEntitySchema>;

const createGiftCardResponseSchema = z
  .object({
    giftCard: wixGiftCardEntitySchema.optional(),
    id: z.string().optional(),
    code: z.string().optional(),
  })
  .loose();

const queryGiftCardsResponseSchema = z
  .object({
    giftCards: z.array(wixGiftCardEntitySchema).default([]),
    pagingMetadata: cursorMetaSchema.optional(),
  })
  .loose();

export interface WixGiftCardRecord {
  id: string;
  createdDate?: string;
  disabledDate?: string;
  recipientEmail?: string;
  personalizedMessage?: string;
}

export class WixGiftCardIssueError extends WixUpstreamError {}

const onGiftCardIssueError = (status: number, message: string) => new WixGiftCardIssueError(message, status);

interface CreateWixGiftCardV1Input {
  amountIls: number;
  idempotencyKey: string;
  notificationInfo: Record<string, unknown>;
  onError?: (status: number, message: string) => Error;
  onDispatchStateChange?: (dispatched: boolean) => void;
  onHttpStatus?: (status: number) => void;
  /** Invoked as soon as an issued `giftCardId` is parsed from the response, even if `code` is missing. */
  onGiftCardId?: (giftCardId: string) => void;
}

interface CreatedWixGiftCardV1 {
  giftCardId: string;
  code: string;
  codeSuffix: string;
}

/** Mints a manual ILS Gift Card via Wix Gift Cards V1 and returns its validated id, code, and codeSuffix. */
export async function createWixGiftCardV1(input: CreateWixGiftCardV1Input): Promise<CreatedWixGiftCardV1> {
  const makeError = input.onError ?? onGiftCardIssueError;
  const response = await fetchManagedWixApi(WIX_GIFT_CARDS_BASE_URL, {
    method: 'POST',
    body: {
      giftCard: {
        initialValue: { amount: String(input.amountIls) },
        currency: 'ILS',
        source: 'MANUAL',
        notificationInfo: input.notificationInfo,
      },
      idempotencyKey: input.idempotencyKey,
    },
    readOnly: false,
    onError: makeError,
    ...(input.onDispatchStateChange ? { onDispatchStateChange: input.onDispatchStateChange } : {}),
  });
  if (!response.ok) {
    input.onHttpStatus?.(response.status);
    await cancelResponseBody(response);
    throw makeError(response.status, `Wix Gift Card creation returned HTTP ${response.status}.`);
  }
  let parsed: z.infer<typeof createGiftCardResponseSchema>;
  try {
    parsed = createGiftCardResponseSchema.parse(await response.json());
  } catch {
    throw makeError(502, 'Wix Gift Card creation returned a malformed payload.');
  }
  const giftCardId = (parsed.giftCard?.id ?? parsed.giftCard?._id ?? parsed.id ?? '').trim();
  if (giftCardId) input.onGiftCardId?.(giftCardId);
  const code = (parsed.giftCard?.code ?? parsed.code ?? '').trim();
  const codeSuffix = (parsed.giftCard?.codeSuffix ?? '').trim() || code.slice(-4);
  if (!giftCardId || !code) {
    throw makeError(502, 'Wix Gift Card creation response missing id or code.');
  }
  return { giftCardId, code, codeSuffix };
}

/** Disables an issued Wix Gift Card V1 by ID (returns true on HTTP 2xx, never throws). */
export async function disableWixGiftCardV1(
  giftCardId: string,
  onError: (status: number, message: string) => Error = onGiftCardIssueError
): Promise<boolean> {
  const id = giftCardId.trim();
  if (!id) return false;
  try {
    const res = await fetchManagedWixApi(`${WIX_GIFT_CARDS_BASE_URL}/${encodeURIComponent(id)}/disable`, {
      method: 'POST',
      body: {},
      readOnly: false,
      onError,
    });
    const ok = res.ok;
    await cancelResponseBody(res);
    return ok;
  } catch {
    return false;
  }
}

/** Triggers Wix Gift Cards V1 native email delivery (best-effort) so recipients receive the real unmasked code. */
export async function sendWixGiftCardEmail(giftCardId: string, recipientEmail?: string): Promise<boolean> {
  const id = giftCardId.trim();
  if (!id) return false;
  const email = recipientEmail?.trim();
  try {
    const response = await fetchManagedWixApi(`${WIX_GIFT_CARDS_BASE_URL}/${encodeURIComponent(id)}/send-email`, {
      method: 'POST',
      body: email ? { recipientEmail: email } : {},
      readOnly: false,
      onError: onGiftCardIssueError,
    });
    const ok = response.ok;
    await cancelResponseBody(response);
    return ok;
  } catch {
    return false;
  }
}

/** Lists Wix Gift Cards V1 associated with an email address. */
export async function listWixGiftCardsByEmail(
  email: string,
  onError: (status: number, message: string) => Error = onGiftCardIssueError
): Promise<WixGiftCardEntity[]> {
  const trimmed = email.trim();
  if (!trimmed) return [];
  const parsed = await fetchManagedWixJson(`${WIX_GIFT_CARDS_BASE_URL}?email=${encodeURIComponent(trimmed)}`, {
    method: 'GET',
    readOnly: true,
    onError,
    operation: 'Wix Gift Cards list',
    parse: queryGiftCardsResponseSchema,
  });
  return parsed.giftCards;
}

/** Mints a never-expiring Wix Gift Card (default ₪100) via Gift Cards V1 with idempotency key `referral-gc:<friendOrderId>`. */
export async function issueWingmanReferrerGiftCard(input: {
  referrerContactId: string;
  friendOrderId: string;
  amountIls?: number;
  recipientEmail?: string;
  recipientName?: string;
}): Promise<{ giftCardId: string; code: string; amountIls: number }> {
  const referrerContactId = input.referrerContactId.trim();
  const friendOrderId = input.friendOrderId.trim();
  const amountIls = input.amountIls ?? WINGMAN_REFERRER_GIFTCARD_ILS;
  if (!referrerContactId || !friendOrderId || !Number.isSafeInteger(amountIls) || amountIls <= 0) {
    throw new WixGiftCardIssueError('Invalid Wingman referrer gift card parameters.', 400);
  }
  const recipientEmail = input.recipientEmail?.trim();
  const recipientName = input.recipientName?.trim();
  const notificationInfo: Record<string, unknown> = {
    personalizedMessage: `SimDream Crew Club Wingman Reward [wingman-gc:${friendOrderId}] [ref:${referrerContactId}]`,
    ...(recipientEmail ? { recipient: { email: recipientEmail, ...(recipientName ? { name: recipientName } : {}) } } : {}),
  };
  const { giftCardId, code } = await createWixGiftCardV1({
    amountIls,
    idempotencyKey: `referral-gc:${friendOrderId}`,
    notificationInfo,
    onError: onGiftCardIssueError,
  });
  return { giftCardId, code, amountIls };
}

/** Queries Wix Gift Cards V1 created on or after `sinceIso` (read-only, bounded cursor pages). */
export async function queryWixGiftCardsSince(
  sinceIso: string,
  optionsOrMaxPages: number | { maxPages?: number; strict?: boolean } = 20
): Promise<WixGiftCardRecord[]> {
  const maxPages = typeof optionsOrMaxPages === 'number' ? optionsOrMaxPages : (optionsOrMaxPages.maxPages ?? 20);
  const strict = typeof optionsOrMaxPages === 'object' && optionsOrMaxPages.strict === true;
  const { items } = await paginateWixCursor<WixGiftCardRecord>({
    maxPages,
    timeoutMs: AVAILABILITY_TOTAL_TIMEOUT_MS,
    strict,
    onError: onGiftCardIssueError,
    operation: 'Wix Gift Cards query',
    fetchPage: async ({ cursor, remainingMs }) => {
      const query = cursor
        ? { cursorPaging: { limit: 100, cursor } }
        : { filter: { createdDate: { $gte: sinceIso } }, sort: [{ fieldName: 'createdDate', order: 'DESC' }], cursorPaging: { limit: 100 } };
      const parsed = await fetchManagedWixJson(WIX_GIFT_CARDS_QUERY_URL, {
        method: 'POST',
        body: { query },
        readOnly: true,
        timeoutMs: Math.min(UPSTREAM_READ_TIMEOUT_MS, remainingMs),
        onError: onGiftCardIssueError,
        operation: 'Wix Gift Cards query',
        parse: queryGiftCardsResponseSchema,
      });
      const pageRecords: WixGiftCardRecord[] = [];
      for (const c of parsed.giftCards) {
        const id = (c.id ?? c._id ?? '').trim();
        if (!id) continue;
        pageRecords.push({
          id,
          ...(c.createdDate ?? c._createdDate ? { createdDate: c.createdDate ?? c._createdDate } : {}),
          ...(c.disabledDate ? { disabledDate: c.disabledDate } : {}),
          ...(c.notificationInfo?.recipient?.email ? { recipientEmail: c.notificationInfo.recipient.email } : {}),
          ...(c.notificationInfo?.personalizedMessage ? { personalizedMessage: c.notificationInfo.personalizedMessage } : {}),
        });
      }
      return {
        items: pageRecords,
        hasNext: Boolean(parsed.pagingMetadata?.hasNext && parsed.pagingMetadata.cursors?.next),
        nextCursor: parsed.pagingMetadata?.cursors?.next,
      };
    },
  });
  return items;
}
