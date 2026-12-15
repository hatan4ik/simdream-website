/**
 * Public, client-safe entry of the refund module (`/refund`).
 * Server-only service, schema, mail, and request guards live behind `@/lib/refund/server`.
 */
export {
  REFUND_POLICY,
  REFUND_PRODUCT_KINDS,
  REFUND_SERVICE_TIERS,
  type RefundEvaluation,
  type RefundProductKind,
  type RefundReason,
  type RefundServiceTier,
} from './policy';
export { evaluateRefundEligibility } from './eligibility';
export {
  REFUND_FIELD_LIMITS,
  REFUND_REASONS_BY_KIND,
  checkEmail,
  checkName,
  checkOrderReference,
  checkPhone,
  checkSessionDate,
  checkSessionTime,
  normalizeOrderReference,
  reasonFitsProduct,
  type FieldErrorCode,
} from './validation';
export { describeEvaluation, formatInstantInIsrael, formatSessionDate, type PanelTone } from './presenter';
export type { RefundCopy } from './copy/refund-copy-types';
