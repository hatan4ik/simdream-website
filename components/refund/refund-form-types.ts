import type { FieldErrorCode, RefundProductKind, RefundReason, RefundServiceTier } from '@/lib/refund';
import { HONEYPOT_FIELD } from '@/lib/security/honeypot';

export type RefundStep = 1 | 2 | 3;

export interface RefundFormValues {
  productKind: RefundProductKind;
  serviceTier: RefundServiceTier;
  orderReference: string;
  email: string;
  name: string;
  phone: string;
  sessionDate: string;
  sessionTime: string;
  reason: RefundReason | '';
  message: string;
  acceptedTruth: boolean;
  acceptedRules: boolean;
  /** Honeypot: stays empty for a person. */
  [HONEYPOT_FIELD]: string;
}

export type FormErrors = Partial<Record<keyof RefundFormValues, FieldErrorCode>>;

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
  productKind: 'flight',
  serviceTier: 'leisure',
  orderReference: '',
  email: '',
  name: '',
  phone: '',
  sessionDate: '',
  sessionTime: '',
  reason: '',
  message: '',
  acceptedTruth: false,
  acceptedRules: false,
  [HONEYPOT_FIELD]: '',
};
