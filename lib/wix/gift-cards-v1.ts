import 'server-only';

import { z } from 'zod';
import { AVAILABILITY_TOTAL_TIMEOUT_MS, cancelResponseBody, UPSTREAM_READ_TIMEOUT_MS } from '@/lib/http/timeouts';
import { WINGMAN_REFERRER_GIFTCARD_ILS } from '@/lib/loyalty/loyalty-rules';
import { fetchManagedWixApi, fetchManagedWixJson, WixUpstreamError } from './managed-app-auth';
import { paginateWixCursor } from './pagination';
import { cursorMetaSchema, numericLike } from './schemas';

const WIX_GIFT_CARDS_BASE_URL = 'https://www.wixapis.com/gift-cards/v1/gift-cards';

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
    source: z.string().optional(),
    sourceInfo: z
      .object({
        orderInfo: z.object({ orderId: z.string().optional(), orderNumber: z.string().optional() }).loose().optional(),
      })
      .loose()
      .optional(),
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

export class WixGiftCardIssueError extends WixUpstreamError {}

const onGiftCardIssueError = (status: number, message: string) => new WixGiftCardIssueError(message, status);

interface CreateWixGiftCardV1Input {
  amountIls: number;
  expirationDate?: string;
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
        ...(input.expirationDate ? { expirationDate: input.expirationDate } : {}),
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
  } catch (error) {
    console.warn('Wix Gift Card disable failed', error instanceof Error ? error.name : 'unknown');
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
  } catch (error) {
    console.warn('Wix Gift Card email send failed', error instanceof Error ? error.name : 'unknown');
    return false;
  }
}

interface ListWixGiftCardsByEmailOptions {
  maxPages?: number;
  deadlineAtMs?: number;
  strict?: boolean;
}

/**
 * Lists Wix Gift Cards V1 associated with an email address.
 * Note: Wix's `GET /gift-cards/v1/gift-cards?email=...` is deprecated (use List Gift Cards By Contact Details).
 * shortcut: keep GET email route until Wix REST docs expose the Contact Details endpoint URL/schema.
 */
export async function listWixGiftCardsByEmail(
  email: string,
  onError: (status: number, message: string) => Error = onGiftCardIssueError,
  options: ListWixGiftCardsByEmailOptions = {}
): Promise<WixGiftCardEntity[]> {
  const trimmed = email.trim();
  if (!trimmed) return [];
  const deadlineAtMs = options.deadlineAtMs ?? Date.now() + AVAILABILITY_TOTAL_TIMEOUT_MS;
  const { items } = await paginateWixCursor<WixGiftCardEntity>({
    maxPages: options.maxPages ?? 10,
    deadlineAtMs,
    strict: options.strict ?? true,
    onError,
    operation: 'Wix Gift Cards list',
    fetchPage: async ({ cursor, remainingMs }) => {
      const baseUrl = `${WIX_GIFT_CARDS_BASE_URL}?email=${encodeURIComponent(trimmed)}`;
      const url = cursor ? `${baseUrl}&cursorPaging.cursor=${encodeURIComponent(cursor)}` : baseUrl;
      const parsed = await fetchManagedWixJson(url, {
        method: 'GET',
        readOnly: true,
        timeoutMs: Math.min(UPSTREAM_READ_TIMEOUT_MS, remainingMs),
        onError,
        operation: 'Wix Gift Cards list',
        parse: queryGiftCardsResponseSchema,
      });
      return {
        items: parsed.giftCards,
        hasNext: Boolean(parsed.pagingMetadata?.hasNext),
        nextCursor: parsed.pagingMetadata?.cursors?.next,
      };
    },
  });
  return items;
}

const GIFT_CARD_ID_QUERY_BATCH_SIZE = 100;

/** Queries Wix Gift Cards V1 by IDs via `POST /gift-cards/v1/gift-cards/query` (`id: { $in: [...] }`, chunks <= 100). */
export async function queryWixGiftCardsByIds(
  giftCardIds: readonly string[],
  onError: (status: number, message: string) => Error = onGiftCardIssueError,
  options: ListWixGiftCardsByEmailOptions = {}
): Promise<WixGiftCardEntity[]> {
  const uniqueIds = [...new Set(giftCardIds.map((id) => id.trim()).filter(Boolean))];
  if (uniqueIds.length === 0) return [];
  const deadlineAtMs = options.deadlineAtMs ?? Date.now() + AVAILABILITY_TOTAL_TIMEOUT_MS;
  const collected: WixGiftCardEntity[] = [];
  for (let i = 0; i < uniqueIds.length; i += GIFT_CARD_ID_QUERY_BATCH_SIZE) {
    const chunk = uniqueIds.slice(i, i + GIFT_CARD_ID_QUERY_BATCH_SIZE);
    const { items } = await paginateWixCursor<WixGiftCardEntity>({
      maxPages: options.maxPages ?? 5,
      deadlineAtMs,
      strict: options.strict ?? true,
      onError,
      operation: 'Wix Gift Cards ID query',
      fetchPage: async ({ cursor, remainingMs }) => {
        const parsed = await fetchManagedWixJson(`${WIX_GIFT_CARDS_BASE_URL}/query`, {
          method: 'POST',
          body: {
            query: {
              ...(cursor ? {} : { filter: { id: { $in: chunk } } }),
              cursorPaging: cursor ? { limit: GIFT_CARD_ID_QUERY_BATCH_SIZE, cursor } : { limit: GIFT_CARD_ID_QUERY_BATCH_SIZE },
            },
          },
          readOnly: true,
          timeoutMs: Math.min(UPSTREAM_READ_TIMEOUT_MS, remainingMs),
          onError,
          operation: 'Wix Gift Cards ID query',
          parse: queryGiftCardsResponseSchema,
        });
        return {
          items: parsed.giftCards,
          hasNext: Boolean(parsed.pagingMetadata?.hasNext),
          nextCursor: parsed.pagingMetadata?.cursors?.next,
        };
      },
    });
    collected.push(...items);
  }
  return collected;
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

/** Finds native `source: "ORDER"` Gift Cards already created by Wix for a specific eCom order ID (newest first). */
export async function findWixOrderGiftCards(
  orderId: string,
  options: { createdAfterIso?: string; maxPages?: number } = {}
): Promise<WixGiftCardEntity[]> {
  const targetOrderId = orderId.trim();
  if (!targetOrderId) return [];
  const deadlineAtMs = Date.now() + AVAILABILITY_TOTAL_TIMEOUT_MS;
  const filter = options.createdAfterIso ? { createdDate: { $gte: options.createdAfterIso } } : undefined;
  const { items } = await paginateWixCursor<WixGiftCardEntity>({
    maxPages: options.maxPages ?? 10,
    deadlineAtMs,
    strict: true,
    onError: onGiftCardIssueError,
    operation: 'Wix Gift Cards order lookup',
    fetchPage: async ({ cursor, remainingMs }) => {
      const parsed = await fetchManagedWixJson(`${WIX_GIFT_CARDS_BASE_URL}/query`, {
        method: 'POST',
        body: {
          query: {
            ...(filter && !cursor ? { filter } : {}),
            sort: [{ fieldName: 'createdDate', order: 'DESC' }],
            cursorPaging: cursor ? { limit: 100, cursor } : { limit: 100 },
          },
        },
        readOnly: true,
        timeoutMs: Math.min(UPSTREAM_READ_TIMEOUT_MS, remainingMs),
        onError: onGiftCardIssueError,
        operation: 'Wix Gift Cards order lookup',
        parse: queryGiftCardsResponseSchema,
      });
      return {
        items: parsed.giftCards,
        hasNext: Boolean(parsed.pagingMetadata?.hasNext),
        nextCursor: parsed.pagingMetadata?.cursors?.next,
      };
    },
  });
  return items.filter(
    (card) => card.source === 'ORDER' && card.sourceInfo?.orderInfo?.orderId === targetOrderId
  );
}
