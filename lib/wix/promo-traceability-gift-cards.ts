import 'server-only';

import { z } from 'zod';
import { fetchManagedWixJson, getManagedWixAppCredentials } from './managed-app-auth';
import { maskGiftCardCode } from './promo-traceability-ledger';
import { numericLike, parseNonNegativeIls } from './schemas';

export interface OrderGiftCardPayment {
  giftCardPaymentId?: string;
  giftCardId?: string;
  appId?: string;
  obfuscatedCode: string;
  amountIls: number;
}

const WIX_ECOM_ORDER_PAYMENTS_BASE_URL = 'https://www.wixapis.com/ecom/v1/payments/orders';

const giftCardDetailsSchema = z.object({
  giftCardPaymentId: z.string().optional(),
  giftCardId: z.string().optional(),
  appId: z.string().optional(),
  voided: z.boolean().optional(),
  obfuscatedCode: z.string().optional(),
}).loose();

const orderPaymentSchema = z.object({
  status: z.string().optional(),
  amount: z.object({ amount: numericLike.optional() }).loose().optional(),
  giftcardPaymentDetails: giftCardDetailsSchema.optional(),
  giftCardPaymentDetails: giftCardDetailsSchema.optional(),
}).loose();

const orderPaymentsResponseSchema = z.object({
  orderTransactions: z.object({ payments: z.array(orderPaymentSchema).default([]) }).loose().optional(),
  payments: z.array(orderPaymentSchema).optional(),
}).loose();

/**
 * Fetches approved, non-voided Gift Card payments on a Wix eCom order via Order Transactions V1.
 * Reads lowercase `giftcardPaymentDetails` (with `giftCardPaymentDetails` fallback) and masks codes.
 * Best-effort: returns `[]` on any error and never throws.
 */
export async function fetchOrderGiftCardPayments(orderId: string): Promise<OrderGiftCardPayment[]> {
  const trimmedOrderId = orderId.trim();
  if (!trimmedOrderId || !getManagedWixAppCredentials()) return [];
  try {
    const parsed = await fetchManagedWixJson(
      `${WIX_ECOM_ORDER_PAYMENTS_BASE_URL}/${encodeURIComponent(trimmedOrderId)}`,
      {
        method: 'GET',
        readOnly: true,
        operation: 'Order gift card payments lookup',
        parse: orderPaymentsResponseSchema,
      }
    );
    const results: OrderGiftCardPayment[] = [];
    for (const payment of parsed.orderTransactions?.payments ?? parsed.payments ?? []) {
      if (payment.status?.trim().toUpperCase() !== 'APPROVED') continue;
      const details = payment.giftcardPaymentDetails ?? payment.giftCardPaymentDetails;
      if (!details || details.voided === true) continue;
      const giftCardPaymentId = details.giftCardPaymentId?.trim();
      const giftCardId = details.giftCardId?.trim();
      const appId = details.appId?.trim();
      results.push({
        ...(giftCardPaymentId ? { giftCardPaymentId } : {}),
        ...(giftCardId ? { giftCardId } : {}),
        ...(appId ? { appId } : {}),
        obfuscatedCode: maskGiftCardCode(details.obfuscatedCode),
        amountIls: parseNonNegativeIls(payment.amount?.amount) ?? 0,
      });
    }
    return results;
  } catch (error) {
    console.warn('Order gift card payments error', error instanceof Error ? error.name : 'unknown');
    return [];
  }
}
