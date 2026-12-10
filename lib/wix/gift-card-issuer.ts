import 'server-only';

import { z } from 'zod';
import { AVAILABILITY_TOTAL_TIMEOUT_MS, cancelResponseBody, UPSTREAM_READ_TIMEOUT_MS } from '@/lib/http/timeouts';
import { WINGMAN_REFERRER_GIFTCARD_ILS } from '@/lib/loyalty/loyalty-rules';
import { fetchManagedWixApi } from './managed-app-auth';

const WIX_GIFT_CARDS_CREATE_URL = 'https://www.wixapis.com/gift-cards/v1/gift-cards';
const WIX_GIFT_CARDS_QUERY_URL = 'https://www.wixapis.com/gift-cards/v1/gift-cards/query';

const giftCardEntitySchema = z
  .object({
    id: z.string().optional(),
    _id: z.string().optional(),
    code: z.string().optional(),
    createdDate: z.string().optional(),
    _createdDate: z.string().optional(),
    disabledDate: z.string().nullable().optional(),
    notificationInfo: z.object({ personalizedMessage: z.string().optional(), recipient: z.object({ email: z.string().optional() }).loose().optional() }).loose().optional(),
  })
  .loose();

const createGiftCardResponseSchema = z.object({ giftCard: giftCardEntitySchema.optional(), id: z.string().optional(), code: z.string().optional() }).loose();
const queryGiftCardsResponseSchema = z.object({
  giftCards: z.array(giftCardEntitySchema).default([]),
  pagingMetadata: z.object({ hasNext: z.boolean().optional(), cursors: z.object({ next: z.string().optional() }).loose().optional() }).loose().optional(),
}).loose();

export interface IssueWingmanReferrerGiftCardInput {
  referrerContactId: string;
  friendOrderId: string;
  amountIls?: number;
  recipientEmail?: string;
  recipientName?: string;
}

export interface IssuedWingmanGiftCard {
  giftCardId: string;
  code: string;
  amountIls: number;
}

export interface WixGiftCardRecord {
  id: string;
  createdDate?: string;
  disabledDate?: string;
  recipientEmail?: string;
  personalizedMessage?: string;
}

export class WixGiftCardIssueError extends Error {
  constructor(message: string, readonly status?: number) {
    super(message);
    this.name = 'WixGiftCardIssueError';
  }
}

const onGiftCardIssueError = (status: number, message: string) => new WixGiftCardIssueError(message, status);

function postGiftCardsApi(url: string, body: unknown, readOnly: boolean, timeoutMs?: number): Promise<Response> {
  return fetchManagedWixApi(url, {
    method: 'POST',
    body,
    readOnly,
    ...(timeoutMs !== undefined ? { timeoutMs } : {}),
    onError: onGiftCardIssueError,
  });
}

/** Mints a never-expiring Wix Gift Card (default ₪100) via Gift Cards V1 with idempotency key `referral-gc:<friendOrderId>`. */
export async function issueWingmanReferrerGiftCard(
  input: IssueWingmanReferrerGiftCardInput
): Promise<IssuedWingmanGiftCard> {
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
  const response = await postGiftCardsApi(
    WIX_GIFT_CARDS_CREATE_URL,
    {
      giftCard: { initialValue: { amount: String(amountIls) }, currency: 'ILS', source: 'MANUAL', notificationInfo },
      idempotencyKey: `referral-gc:${friendOrderId}`,
    },
    false
  );
  if (!response.ok) {
    await cancelResponseBody(response);
    throw new WixGiftCardIssueError(`Wix Gift Card creation returned HTTP ${response.status}.`, response.status);
  }
  let parsed: z.infer<typeof createGiftCardResponseSchema>;
  try {
    parsed = createGiftCardResponseSchema.parse(await response.json());
  } catch {
    throw new WixGiftCardIssueError('Wix Gift Card creation returned a malformed payload.', 502);
  }
  const giftCardId = (parsed.giftCard?.id ?? parsed.giftCard?._id ?? parsed.id ?? '').trim();
  const code = (parsed.giftCard?.code ?? parsed.code ?? '').trim();
  if (!giftCardId || !code) throw new WixGiftCardIssueError('Wix Gift Card creation response missing id or code.', 502);
  return { giftCardId, code, amountIls };
}

/** Triggers Wix Gift Cards V1 native email delivery (best-effort) so recipients receive the real unmasked code. */
export async function sendWixGiftCardEmail(giftCardId: string, recipientEmail?: string): Promise<boolean> {
  const id = giftCardId.trim();
  if (!id) return false;
  const email = recipientEmail?.trim();
  try {
    const response = await postGiftCardsApi(
      `${WIX_GIFT_CARDS_CREATE_URL}/${encodeURIComponent(id)}/send-email`,
      email ? { recipientEmail: email } : {},
      false
    );
    const ok = response.ok;
    await cancelResponseBody(response);
    return ok;
  } catch {
    return false;
  }
}

/** Queries Wix Gift Cards V1 created on or after `sinceIso` (read-only, bounded cursor pages). */
export async function queryWixGiftCardsSince(
  sinceIso: string,
  optionsOrMaxPages: number | { maxPages?: number; strict?: boolean } = 20
): Promise<WixGiftCardRecord[]> {
  const maxPages = typeof optionsOrMaxPages === 'number' ? optionsOrMaxPages : (optionsOrMaxPages.maxPages ?? 20);
  const strict = typeof optionsOrMaxPages === 'object' && optionsOrMaxPages.strict === true;
  const records: WixGiftCardRecord[] = [];
  let cursor: string | undefined;
  let truncated = false;
  const deadlineMs = Date.now() + AVAILABILITY_TOTAL_TIMEOUT_MS;
  for (let page = 0; page < maxPages; page += 1) {
    const remainingMs = deadlineMs - Date.now();
    if (remainingMs <= 0) {
      throw new WixGiftCardIssueError('Wix Gift Cards query exceeded the total read deadline.', 504);
    }
    const query = cursor
      ? { cursorPaging: { limit: 100, cursor } }
      : { filter: { createdDate: { $gte: sinceIso } }, sort: [{ fieldName: 'createdDate', order: 'DESC' }], cursorPaging: { limit: 100 } };
    const response = await postGiftCardsApi(
      WIX_GIFT_CARDS_QUERY_URL,
      { query },
      true,
      Math.min(UPSTREAM_READ_TIMEOUT_MS, remainingMs)
    );
    if (!response.ok) {
      await cancelResponseBody(response);
      throw new WixGiftCardIssueError(`Wix Gift Cards query returned HTTP ${response.status}.`, response.status);
    }
    const parsed = queryGiftCardsResponseSchema.parse(await response.json());
    for (const c of parsed.giftCards) {
      const id = (c.id ?? c._id ?? '').trim();
      if (!id) continue;
      records.push({
        id,
        ...(c.createdDate ?? c._createdDate ? { createdDate: c.createdDate ?? c._createdDate } : {}),
        ...(c.disabledDate ? { disabledDate: c.disabledDate } : {}),
        ...(c.notificationInfo?.recipient?.email ? { recipientEmail: c.notificationInfo.recipient.email } : {}),
        ...(c.notificationInfo?.personalizedMessage ? { personalizedMessage: c.notificationInfo.personalizedMessage } : {}),
      });
    }
    const hasMore = Boolean(parsed.pagingMetadata?.hasNext && parsed.pagingMetadata.cursors?.next);
    if (!hasMore) {
      truncated = false;
      break;
    }
    if (page === maxPages - 1) {
      truncated = true;
      break;
    }
    cursor = parsed.pagingMetadata?.cursors?.next;
  }
  if (truncated && strict) {
    throw new WixGiftCardIssueError(`Wix Gift Cards query exceeded the safe ${maxPages}-page limit.`, 502);
  }
  return records;
}
