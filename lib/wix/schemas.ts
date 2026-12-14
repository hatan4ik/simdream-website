import { z } from 'zod';
export { emptyToUndefined } from './cart-v2-shared';

/** Number or numeric string commonly returned by Wix REST APIs. */
export const numericLike = z.union([z.number(), z.string()]);

/** Plain numeric value or `{ amount }` wrapper used across Wix Bookings, eCom, Gift Cards, and Loyalty. */
export const moneyLike = z.union([numericLike, z.object({ amount: numericLike.optional() }).loose()]);

export type MoneyLikeValue = z.infer<typeof moneyLike>;

/** Standard Wix cursor-pagination metadata envelope (`pagingMetadata` / `metadata` / `cursorPagingMetadata`). */
export const cursorMetaSchema = z
  .object({
    hasNext: z.boolean().optional(),
    cursors: z.object({ next: z.string().optional() }).loose().optional(),
  })
  .loose();

export const bookingAdditionalFieldSchema = z
  .object({
    id: z.string().optional(),
    _id: z.string().optional(),
    fieldId: z.string().optional(),
    key: z.string().optional(),
    value: z.string().optional(),
  })
  .loose();

/** Superset schema for Wix Bookings Reader V2 `extendedBookings[]` items (including optional `order` price fields). */
export const extendedBookingWithOrderSchema = z
  .object({
    order: z
      .object({
        bookingPrice: moneyLike.optional(),
        totalPrice: moneyLike.optional(),
      })
      .loose()
      .optional(),
    booking: z
      .object({
        id: z.string().optional(),
        status: z.string().optional(),
        startDate: z.string().optional(),
        endDate: z.string().optional(),
        createdDate: z.string().optional(),
        _createdDate: z.string().optional(),
        selectedPaymentOption: z.string().optional(),
        price: moneyLike.optional(),
        finalPrice: moneyLike.optional(),
        bookedAddOns: z.array(z.unknown()).optional(),
        additionalFields: z.array(bookingAdditionalFieldSchema).optional(),
        bookedEntity: z
          .object({
            slot: z
              .object({
                serviceId: z.string().optional(),
                resource: z.object({ id: z.string().optional() }).loose().optional(),
              })
              .loose()
              .optional(),
            planOrderId: z.string().optional(),
          })
          .loose()
          .optional(),
        contactDetails: z
          .object({
            contactId: z.string().optional(),
            email: z.string().optional(),
            phone: z.string().optional(),
          })
          .loose()
          .optional(),
        paymentDetails: z
          .object({
            state: z.string().optional(),
            planOrderId: z.string().optional(),
            wixPayDetails: z
              .object({
                orderId: z.string().optional(),
                orderAmount: moneyLike.optional(),
              })
              .loose()
              .optional(),
            balance: z
              .object({
                finalPrice: z.object({ amount: numericLike.optional() }).loose().optional(),
              })
              .loose()
              .optional(),
          })
          .loose()
          .optional(),
      })
      .loose()
      .optional(),
  })
  .loose();

/** Narrowing guard for non-null plain JSON objects (excludes arrays). */
export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/** Extracts a finite numeric value from a `numericLike` or `{ amount }` wrapper, or `undefined`. */
export function parseMoneyNumber(value: unknown): number | undefined {
  if (value === undefined || value === null) return undefined;
  const raw = typeof value === 'object' ? (value as { amount?: unknown }).amount : value;
  const num = typeof raw === 'number' ? raw : typeof raw === 'string' && raw.trim() ? Number(raw) : NaN;
  return Number.isFinite(num) ? num : undefined;
}

/** Parses a non-negative `moneyLike` value and rounds to integer ILS (optionally scaled by `multiplier`). */
export function parseNonNegativeIls(value: unknown, multiplier = 1): number | undefined {
  const num = parseMoneyNumber(value);
  return num !== undefined && num >= 0 ? Math.round(num * multiplier) : undefined;
}
