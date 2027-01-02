import type { FC } from 'react';
import {
  Badge,
  Box,
  Checkbox,
  CustomModalLayout,
  FormField,
  Input,
  Modal,
  SectionHelper,
  Text,
} from '@wix/design-system';
import { StatusWarningFilled } from '@wix/wix-ui-icons-common';
import type { WipeResponse } from '../../../backend/shared/admin-customer-rules.ts';

export interface WipeModalSelectionSummary {
  couponMode: 'deactivate' | 'delete';
  couponCount: number;
  loyaltyCouponCount: number;
  giftCardCount: number;
  bookingCount: number;
  ledgerMode: 'reverse' | 'delete';
  ledgerCount: number;
  clearContactFields: boolean;
  zeroLoyalty: boolean;
  loyaltyBalanceIls: number;
}

interface WipeConfirmModalProps {
  isOpen: boolean;
  isStaging: boolean;
  expectedConfirm: string;
  selection: WipeModalSelectionSummary;
  reason: string;
  confirmText: string;
  notifyParticipants: boolean;
  waiveCancellationFee: boolean;
  submitting: boolean;
  error: string | null;
  refreshError?: string | null;
  result: WipeResponse | null;
  onReasonChange: (value: string) => void;
  onConfirmTextChange: (value: string) => void;
  onNotifyParticipantsChange: (checked: boolean) => void;
  onWaiveCancellationFeeChange: (checked: boolean) => void;
  onSubmit: () => void;
  onClose: () => void;
}

export const WipeConfirmModal: FC<WipeConfirmModalProps> = ({
  isOpen,
  isStaging,
  expectedConfirm,
  selection,
  reason,
  confirmText,
  notifyParticipants,
  waiveCancellationFee,
  submitting,
  error,
  refreshError,
  result,
  onReasonChange,
  onConfirmTextChange,
  onNotifyParticipantsChange,
  onWaiveCancellationFeeChange,
  onSubmit,
  onClose,
}) => {
  const hasIrreversible =
    selection.giftCardCount > 0 ||
    (selection.couponMode === 'delete' && selection.couponCount > 0) ||
    (selection.ledgerMode === 'delete' && selection.ledgerCount > 0) ||
    selection.zeroLoyalty;

  const confirmMatches = isStaging
    ? confirmText.trim().toLowerCase() === expectedConfirm.toLowerCase()
    : confirmText.trim().toUpperCase() === expectedConfirm.toUpperCase();
  const canSubmit = !submitting && !result && confirmMatches && reason.trim().length >= 3;

  const allFailed = Boolean(result && result.counts.succeeded === 0 && result.counts.failed > 0);
  const resultSkin = result && (allFailed || !result.auditLogged)
    ? 'danger'
    : result && result.counts.failed > 0
      ? 'warning'
      : 'success';
  const hasLoyaltyMismatchWarning = selection.loyaltyCouponCount > 0 && selection.couponMode === 'deactivate';
  const hasLoyaltyDualDeleteNote = selection.loyaltyCouponCount > 0 && selection.couponMode === 'delete';

  return (
    <Modal isOpen={isOpen} onRequestClose={submitting ? undefined : onClose} shouldCloseOnOverlayClick={!submitting}>
      <CustomModalLayout
        width="640px"
        title={result ? (allFailed ? 'Reset Failed' : 'Reset Complete') : isStaging ? 'Confirm Staging Account Reset' : 'Confirm LIVE Production Reset'}
        subtitle={result ? `Logged in audit ledger: ${result.auditLogged ? 'Yes' : 'No'}` : 'Review every affected item before executing.'}
        primaryButtonText={result ? 'Done' : submitting ? 'Executing...' : 'Execute Reset'}
        primaryButtonOnClick={result ? onClose : onSubmit}
        primaryButtonProps={{
          disabled: result ? false : !canSubmit,
          priority: 'primary',
          skin: result ? 'standard' : 'destructive',
        }}
        secondaryButtonText={result ? undefined : 'Cancel'}
        secondaryButtonOnClick={onClose}
        secondaryButtonProps={{ disabled: submitting }}
        closeButtonProps={{ onClick: submitting ? undefined : onClose }}
        content={
          result ? (
            <Box direction="vertical" gap="SP3">
              <SectionHelper
                skin={resultSkin}
                title={`${result.counts.succeeded} succeeded · ${result.counts.skipped} skipped · ${result.counts.failed} failed`}
              >
                {result.auditLogged
                  ? 'Audit log entry recorded in PromoAndReferralLedger.'
                  : `Warning: audit log write failed (${result.auditError ?? 'unknown error'}).`}
              </SectionHelper>
              {refreshError && (
                <SectionHelper skin="warning" title="View behind modal may be stale">
                  {`Post-reset refresh failed: ${refreshError}. Click Refresh after closing.`}
                </SectionHelper>
              )}
              <Box direction="vertical" gap="SP2">
                {result.results.map((item, idx) => (
                  <Box key={`${item.kind}-${item.targetId}-${idx}`} direction="vertical" gap="SP1">
                    <Box align="space-between" verticalAlign="middle" gap="SP2" flexWrap="wrap">
                      <Text size="small" weight="bold">
                        {item.label}
                      </Text>
                      <Badge
                        size="tiny"
                        skin={item.outcome === 'succeeded' ? 'success' : item.outcome === 'skipped' ? 'neutral' : 'danger'}
                      >
                        {item.outcome}
                      </Badge>
                    </Box>
                    <Text size="tiny" secondary>
                      {item.message}
                    </Text>
                  </Box>
                ))}
              </Box>
            </Box>
          ) : (
            <Box direction="vertical" gap="SP3">
              <SectionHelper
                skin={hasIrreversible || !isStaging ? 'danger' : 'warning'}
                title={isStaging ? 'SimDream-Staging Environment' : 'PRODUCTION — LIVE SITE WARNING'}
                prefixIcon={<StatusWarningFilled />}
              >
                {[
                  hasIrreversible
                    ? 'Disabled gift cards, deleted coupons, deleted ledger rows, and loyalty resets to 0 cannot be undone in Wix.'
                    : 'Deactivated coupons and reversed ledger rows can be reviewed in Wix later.',
                  hasLoyaltyMismatchWarning
                    ? 'Selected Loyalty V1 vouchers STAY Active on /dashboard unless Hard delete is ON.'
                    : '',
                  hasLoyaltyDualDeleteNote
                    ? 'Loyalty V1 vouchers delete before Stores V2 mirrors so partial failures remain visible.'
                    : '',
                ].filter(Boolean).join(' ')}
              </SectionHelper>

              <Box direction="vertical" gap="SP1">
                <Text size="small" weight="bold">
                  Planned actions
                </Text>
                {selection.couponCount > 0 && (
                  <Text size="small">
                    • Coupons / Flight Certs: {selection.couponCount} ({selection.couponMode === 'delete' ? 'HARD DELETE' : 'deactivate'})
                  </Text>
                )}
                {selection.loyaltyCouponCount > 0 && (
                  <Text size="small">
                    • Loyalty Vouchers (V1): {selection.loyaltyCouponCount} (
                    {selection.couponMode === 'delete'
                      ? 'HARD DELETE — removes card from /dashboard'
                      : 'deactivate only — card STAYS Active on /dashboard unless Hard delete is ON'}
                    )
                  </Text>
                )}
                {selection.giftCardCount > 0 && (
                  <Text size="small">• Gift Cards: {selection.giftCardCount} (permanently disable — Wix has no delete)</Text>
                )}
                {selection.bookingCount > 0 && (
                  <Text size="small">• Bookings / Flights: {selection.bookingCount} (cancel — Wix has no delete)</Text>
                )}
                {selection.ledgerCount > 0 && (
                  <Text size="small">
                    • Ledger Rows: {selection.ledgerCount} ({selection.ledgerMode === 'delete' ? 'HARD DELETE' : 'mark REVERSED'})
                  </Text>
                )}
                {selection.clearContactFields && <Text size="small">• Clear 5 promo tracking fields on Contact</Text>}
                {selection.zeroLoyalty && (
                  <Text size="small">• Reset Loyalty balance from ₪{selection.loyaltyBalanceIls} to ₪0</Text>
                )}
              </Box>

              {selection.bookingCount > 0 && (
                <Box direction="vertical" gap="SP1">
                  <Checkbox checked={waiveCancellationFee} onChange={(e) => onWaiveCancellationFeeChange(e.target.checked)}>
                    Waive cancellation fee (admin override)
                  </Checkbox>
                  <Checkbox checked={notifyParticipants} onChange={(e) => onNotifyParticipantsChange(e.target.checked)}>
                    Send Wix cancellation email to customer
                  </Checkbox>
                </Box>
              )}

              <FormField label="Reason (stored in audit log)" required>
                <Input
                  value={reason}
                  onChange={(e) => onReasonChange(e.target.value)}
                  placeholder="e.g., QA reset after gift-card test"
                  maxLength={200}
                />
              </FormField>

              <FormField label={`Type exactly to confirm: ${expectedConfirm}`} required>
                <Input
                  value={confirmText}
                  onChange={(e) => onConfirmTextChange(e.target.value)}
                  placeholder={expectedConfirm}
                  autocomplete="off"
                />
              </FormField>

              {error && <SectionHelper skin="danger">{error}</SectionHelper>}
            </Box>
          )
        }
      />
    </Modal>
  );
};
