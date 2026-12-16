/**
 * Public, client-safe entry of the refund module (`/refund`).
 * Server-only service, schema, lookup, mail, and request guards live behind `@/lib/refund/server`.
 */
export {
  REFUND_POLICY,
  REFUND_PRODUCT_KINDS,
  REFUND_PURCHASE_CHANNELS,
  computeCancellationFee,
  type RefundEvaluation,
  type RefundProductKind,
  type RefundPurchaseChannel,
  type RefundReason,
  type SubscriptionAudience,
  type SubscriptionSessionMinutes,
} from './policy';
export { evaluateRefundEligibility } from './eligibility';
export {
  REFUND_FIELD_LIMITS,
  REFUND_REASONS_BY_KIND,
  SUBSCRIPTION_AUDIENCES,
  SUBSCRIPTION_MINUTES_BY_AUDIENCE,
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
  normalizeOrderReference,
  parsePaidIls,
  parseUsedSessionsCount,
  reasonFitsProduct,
  type FieldErrorCode,
} from './validation';
export {
  describeEvaluation,
  formatInstantInIsrael,
  formatRefundIls,
  formatSessionDate,
  type PanelTone,
} from './presenter';
export type { RefundCopy } from './copy/refund-copy-types';
