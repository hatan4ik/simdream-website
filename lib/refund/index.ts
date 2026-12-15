/**
 * Public, client-safe entry of the refund module (`/refund`).
 * Server-only service, schema, lookup, mail, and request guards live behind `@/lib/refund/server`.
 */
export {
  REFUND_POLICY,
  REFUND_PRODUCT_KINDS,
  REFUND_PURCHASE_CHANNELS,
  computeCancellationFee,
  type CancellationFeeBreakdown,
  type RefundEvaluation,
  type RefundProductKind,
  type RefundPurchaseChannel,
  type RefundReason,
} from './policy';
export { evaluateRefundEligibility } from './eligibility';
export {
  REFUND_FIELD_LIMITS,
  REFUND_REASONS_BY_KIND,
  checkEmail,
  checkName,
  checkOrderDate,
  checkOrderReference,
  checkPaidIls,
  checkPhone,
  checkSessionDate,
  checkSessionTime,
  hasSessionFields,
  normalizeOrderReference,
  parsePaidIls,
  reasonFitsProduct,
  type FieldErrorCode,
} from './validation';
export {
  describeEvaluation,
  formatInstantInIsrael,
  formatRefundIls,
  formatSessionDate,
  type PanelAmountSummary,
  type PanelTone,
  type PanelView,
} from './presenter';
export type { RefundCopy } from './copy/refund-copy-types';
