import type { FieldErrorCode, RefundProductKind, RefundPurchaseChannel, RefundReason } from '@/lib/refund';
import { HONEYPOT_FIELD } from '@/lib/security/honeypot';

export type RefundStep = 1 | 2 | 3;
export type RefundIntent = 'cancel' | 'reschedule';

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
  reason: RefundReason | '';
  extendedConsumerRight: boolean;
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
  reason: '',
  extendedConsumerRight: false,
  message: '',
  acceptedTruth: false,
  acceptedRules: false,
  [HONEYPOT_FIELD]: '',
};
