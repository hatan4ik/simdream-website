import 'server-only';

/** Server entry of the refund module: submission schema, service, lookup, mail, and request guards. */
export {
  isRefundMailConfigured,
  readRefundJson,
  refundClientAddress,
  refundDeskContact,
  refundInbox,
  refundSubmissionSchema,
  rejectCrossOrigin,
  RefundInProgressError,
  RefundUnavailableError,
  resetRefundRequestsForTests,
  submitRefundRequest,
  throttleRefundRequest,
  type RefundReceipt,
  type RefundStatus,
  type RefundSubmission,
  type RefundVerification,
  type StoredRefundRequest,
} from './service';
export {
  lookupWixOrderForRefund,
  parseWixOrderNumber,
  type DetectedLookupProductKind,
  type WixRefundOrderLookupResult,
} from './wix-order-lookup';
