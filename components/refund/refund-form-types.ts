import {
  checkEmail,
  checkName,
  checkOrderDate,
  checkOrderReference,
  checkPaidIls,
  checkPhone,
  checkSessionDate,
  checkSessionTime,
  checkUsedSessionsCount,
  hasSessionFields,
  type FieldErrorCode,
  type RefundProductKind,
  type RefundPurchaseChannel,
  type RefundReason,
  type SubscriptionAudience,
  type SubscriptionSessionMinutes,
} from '@/lib/refund';
import { HONEYPOT_FIELD } from '@/lib/security/honeypot';

export type RefundStep = 1 | 2 | 3;
type RefundIntent = 'cancel' | 'reschedule';

export interface RefundFormValues {
  intent: RefundIntent;
  productKind: RefundProductKind;
  purchaseChannel: RefundPurchaseChannel;
  orderReference: string;
  orderDate: string;
  paidIls: string;
  email: string;
  name: string;
  phone: string;
  sessionDate: string;
  sessionTime: string;
  subscriptionAudience: SubscriptionAudience;
  subscriptionMinutes: SubscriptionSessionMinutes;
  subscriptionUsedSessions: string;
  reason: RefundReason | '';
  extendedConsumerRight: boolean;
  hadStaffConversation: boolean;
  paidWithGiftVoucher: boolean;
  message: string;
  acceptedTruth: boolean;
  acceptedRules: boolean;
  /** Honeypot: stays empty for a person. */
  [HONEYPOT_FIELD]: string;
}

export type FormErrors = Partial<Record<keyof RefundFormValues, FieldErrorCode>>;

export type OrderLookupState =
  | { status: 'idle' }
  | { status: 'checking' }
  | { status: 'need_both' }
  | {
      status: 'matched';
      orderNumber: string;
      orderDate: string;
      paidIls: number;
      alreadyRefundedIls: number;
      alreadyCanceled: boolean;
    }
  | { status: 'not_found' }
  | { status: 'unavailable' };

export interface RefundReceiptView {
  reference: string;
  receivedAt: string;
  duplicate: boolean;
  acknowledged: boolean;
  urgent: boolean;
}

export type SubmitPhase =
  | { phase: 'editing' }
  | { phase: 'sending' }
  | { phase: 'done'; receipt: RefundReceiptView }
  | { phase: 'unavailable' };

export type BannerKind = 'network' | 'server' | 'rateLimited' | 'invalid' | null;

export const EMPTY_VALUES: RefundFormValues = {
  intent: 'cancel',
  productKind: 'flight',
  purchaseChannel: 'distance',
  orderReference: '',
  orderDate: '',
  paidIls: '',
  email: '',
  name: '',
  phone: '',
  sessionDate: '',
  sessionTime: '',
  subscriptionAudience: 'consumer',
  subscriptionMinutes: 60,
  subscriptionUsedSessions: '0',
  reason: '',
  extendedConsumerRight: false,
  hadStaffConversation: false,
  paidWithGiftVoucher: false,
  message: '',
  acceptedTruth: false,
  acceptedRules: false,
  [HONEYPOT_FIELD]: '',
};

export const DEFAULT_REASON: Record<RefundProductKind, RefundReason> = {
  flight: 'change_of_plans',
  pro_flight: 'change_of_plans',
  ground_school: 'change_of_plans',
  corporate_b2b: 'change_of_plans',
  voucher: 'gift_voucher',
  voucher_booking: 'change_of_plans',
  subscription: 'subscription',
};

/** A random UUID, with a fallback for browsers that only expose randomUUID in secure contexts. */
export function newRequestId(): string {
  if (typeof crypto.randomUUID === 'function') return crypto.randomUUID();
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

export function validateOrderStep(values: RefundFormValues): FormErrors {
  const errors: FormErrors = {};
  const sessionActive = hasSessionFields(values.productKind);
  const found = {
    orderReference: checkOrderReference(values.orderReference),
    orderDate: checkOrderDate(values.orderDate),
    paidIls: checkPaidIls(values.paidIls),
    subscriptionUsedSessions:
      values.productKind === 'subscription' ? checkUsedSessionsCount(values.subscriptionUsedSessions) : null,
    email: checkEmail(values.email),
    name: checkName(values.name),
    phone: checkPhone(values.phone),
    sessionDate: sessionActive ? checkSessionDate(values.sessionDate) : null,
    sessionTime: sessionActive
      ? checkSessionTime(values.sessionTime) ?? (values.sessionTime && !values.sessionDate ? 'invalid' : null)
      : null,
  } as const;
  for (const [field, code] of Object.entries(found)) if (code) errors[field as keyof FormErrors] = code;
  return errors;
}
