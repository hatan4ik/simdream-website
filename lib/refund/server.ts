import 'server-only';

/** Server entry of the refund module: submission schema, service, lookup, mail, and request guards. */
export { refundSubmissionSchema, type RefundSubmission } from './schema';
export {
  isRefundMailConfigured,
  readRefundJson,
  refundDeskContact,
  refundInbox,
  rejectCrossOrigin,
  RefundInProgressError,
  RefundUnavailableError,
  resetRefundRequestsForTests,
  submitRefundRequest,
  type RefundReceipt,
  type RefundStatus,
  type RefundVerification,
  type StoredRefundRequest,
} from './service';
export {
  lookupWixOrderForRefund,
  parseWixOrderNumber,
  type DetectedLookupProductKind,
  type WixRefundOrderLookupResult,
} from './wix-order-lookup';
