import type { submitRefundRequest } from '@/lib/refund/service';
import type { WixRefundOrderLookupResult } from '@/lib/refund/wix-order-lookup';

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
