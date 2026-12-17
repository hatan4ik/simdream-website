import { vi } from 'vitest';
import type { submitRefundRequest } from '@/lib/refund/service';
import { lookupWixOrderForRefund, type WixRefundOrderLookupResult } from '@/lib/refund/wix-order-lookup';
import * as bookingsReader from '@/lib/wix/bookings-reader';
import * as managedAppAuth from '@/lib/wix/managed-app-auth';

export type MatchedWixOrder = Extract<WixRefundOrderLookupResult, { status: 'matched' }>;

export const atIsrael = (date: string, time = '10:00') => new Date(`${date}T${time}:00+02:00`);

export const MANAGED_WIX_TEST_CREDS = {
  clientId: 'cid',
  clientSecret: 'sec',
  instanceId: 'inst',
} as const;

export const matchedWixOrder = (overrides: Partial<MatchedWixOrder> = {}): MatchedWixOrder => ({
  status: 'matched',
  orderNumber: '10042',
  orderDate: '2026-12-01',
  paidIls: 690,
  alreadyRefundedIls: 0,
  alreadyCanceled: false,
  detectedProductKind: 'flight',
  sessionDate: '2026-12-10',
  sessionTime: '14:00',
  ...overrides,
});

export const makeRefundSubmission = (
  overrides: Partial<Parameters<typeof submitRefundRequest>[0]> = {}
) => ({
  clientRequestId: '11111111-1111-4111-8111-111111111111',
  productKind: 'flight' as const,
  reason: 'change_of_plans' as const,
  orderReference: 'SD-737-ORDER123',
  contactName: 'Aviad Pilot',
  email: 'aviad@example.com',
  phone: '+972541234567',
  language: 'en' as const,
  acceptedTruth: true as const,
  acceptedRules: true as const,
  ...overrides,
});

export function makeWixRefundOrder(overrides: Record<string, unknown> = {}) {
  return {
    number: '10042',
    status: 'APPROVED',
    paymentStatus: 'PAID',
    purchasedDate: '2026-12-01T10:00:00Z',
    buyerInfo: { email: 'secret@example.com' },
    balanceSummary: { paid: { amount: '690' }, refunded: { amount: '0' } },
    lineItems: [],
    ...overrides,
  };
}

export async function lookupWithOrder(
  orderOverrides: Record<string, unknown>,
  args: {
    ref?: string;
    date?: string;
    email?: string;
    fetchError?: Error;
    extendedBookings?: Array<{ booking: { id: string; startDate?: string; bookedEntity?: { slot?: { serviceId?: string } } } }>;
    bookingsError?: Error;
  } = {}
) {
  vi.spyOn(managedAppAuth, 'getManagedWixAppCredentials').mockReturnValue({ ...MANAGED_WIX_TEST_CREDS });
  const fetchSpy = args.fetchError
    ? vi.spyOn(managedAppAuth, 'fetchManagedWixJson').mockRejectedValueOnce(args.fetchError)
    : vi.spyOn(managedAppAuth, 'fetchManagedWixJson').mockResolvedValueOnce({ orders: [makeWixRefundOrder(orderOverrides)] });
  const bookingsSpy = vi.spyOn(bookingsReader, 'queryWixExtendedBookings');
  bookingsSpy.mockClear();
  if (args.bookingsError) bookingsSpy.mockRejectedValueOnce(args.bookingsError);
  else if (args.extendedBookings) bookingsSpy.mockResolvedValueOnce({ extendedBookings: args.extendedBookings });
  const result = await lookupWixOrderForRefund(
    args.ref ?? (typeof orderOverrides?.number === 'string' ? orderOverrides.number : '10042'),
    args.date ?? '2026-12-01',
    args.email ?? 'secret@example.com'
  );
  return { result, fetchSpy, bookingsSpy };
}
