import type { CSSProperties, FC } from 'react';
import {
  Badge,
  Box,
  Card,
  Checkbox,
  EmptyState,
  SectionHelper,
  Table,
  Text,
  ToggleSwitch,
} from '@wix/design-system';
import { LockLockedSmall } from '@wix/wix-ui-icons-common';
import type {
  AdminBookingSummary,
  AdminCouponSummary,
  AdminGiftCardSummary,
  AdminLedgerRowSummary,
  AdminLoyaltySummary,
  SectionResult,
} from '../../../backend/shared/admin-customer-rules.ts';

const srOnlyStyle: CSSProperties = {
  position: 'absolute', width: 1, height: 1, padding: 0, margin: -1,
  overflow: 'hidden', clip: 'rect(0, 0, 0, 0)', whiteSpace: 'nowrap', border: 0,
};

function formatDate(iso?: string | null): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.valueOf())) return iso;
  return d.toLocaleString('en-GB', { timeZone: 'Asia/Jerusalem', dateStyle: 'medium', timeStyle: 'short' });
}

function toggleInSet(prev: Set<string>, id: string): Set<string> {
  const next = new Set(prev);
  if (next.has(id)) next.delete(id);
  else next.add(id);
  return next;
}

export const CouponsSection: FC<{
  section: SectionResult<AdminCouponSummary[]>;
  selectedIds: Set<string>;
  deleteMode: boolean;
  onToggleId: (id: string) => void;
  onDeleteModeChange: (val: boolean) => void;
}> = ({ section, selectedIds, deleteMode, onToggleId, onDeleteModeChange }) => (
  <Card>
    <Card.Header
      title={`Coupons, Flight Certs & Loyalty Vouchers (${section.data.length})`}
      subtitle="Shared/multi-use codes (e.g. BRAVO15) are protected. Enable Hard delete to also remove Loyalty Vouchers from /dashboard."
      suffix={
        <Box verticalAlign="middle" gap="SP2">
          <Text size="small">Hard delete instead of deactivate</Text>
          <ToggleSwitch size="small" ariaLabel="Hard delete coupons instead of deactivate" checked={deleteMode} onChange={(e) => onDeleteModeChange(e.target.checked)} />
        </Box>
      }
    />
    <Card.Divider />
    <Card.Content>
      {section.error && <SectionHelper skin="warning">{section.error}</SectionHelper>}
      {!deleteMode && section.data.some((c) => c.source === 'loyalty') && (
        <Box marginBottom="SP3">
          <SectionHelper skin="warning">
            Loyalty Vouchers stay Active on /dashboard unless you toggle Hard delete ON — deactivating only disables checkout redemption.
          </SectionHelper>
        </Box>
      )}
      {section.data.length === 0 ? (
        <EmptyState title="No coupons found" subtitle="No ledger-linked coupons or SDGC certificates for this customer." />
      ) : (
        <Table
          data={section.data}
          columns={[
            {
              title: 'Select',
              width: '70px',
              render: (row) => (
                <Checkbox
                  checked={selectedIds.has(row.id)}
                  disabled={row.protected}
                  onChange={() => onToggleId(row.id)}
                >
                  <span style={srOnlyStyle}>{`Select coupon ${row.code}`}</span>
                </Checkbox>
              ),
            },
            {
              title: 'Code',
              render: (row) => (
                <Box direction="vertical" gap="SP1">
                  <Text size="small" weight="bold">
                    {row.code}
                  </Text>
                  {(row.name || row.createdDate) && (
                    <Text size="tiny" secondary>
                      {[row.name, row.createdDate ? `Created ${formatDate(row.createdDate)}` : ''].filter(Boolean).join(' · ')}
                    </Text>
                  )}
                </Box>
              ),
            },
            {
              title: 'Status',
              render: (row) => (
                <Box gap="SP1" verticalAlign="middle">
                  <Badge size="tiny" skin={row.protected ? 'warning' : row.active && !row.expired ? 'success' : 'neutral'}>
                    {row.protected ? 'Protected' : row.expired ? 'Expired' : row.active ? 'Active' : 'Inactive'}
                  </Badge>
                  {row.protected && <LockLockedSmall />}
                </Box>
              ),
            },
            {
              title: 'Usage',
              render: (row) => (
                <Text size="small">
                  {row.numberOfUsages} / {row.usageLimit ?? '∞'}
                </Text>
              ),
            },
            {
              title: 'Tags / Guard',
              render: (row) => (
                <Box gap="SP1" verticalAlign="middle">
                  {row.source === 'loyalty' && (
                    <Badge size="tiny" skin="standard">
                      {row.id.startsWith('v1:') ? 'V1 only (orphan)' : 'Loyalty Voucher'}
                    </Badge>
                  )}
                  <Text size="tiny" secondary>
                    {row.protectionReason ??
                      (row.tags.join(', ') ||
                        (row.loyaltyCouponId ? `V1: ${row.loyaltyCouponId.slice(0, 8)}…` : row.source === 'loyalty' ? 'Single-use Loyalty V1' : '—'))}
                  </Text>
                </Box>
              ),
            },
          ]}
        />
      )}
    </Card.Content>
  </Card>
);

export const GiftCardsSection: FC<{
  section: SectionResult<AdminGiftCardSummary[]>;
  selectedIds: Set<string>;
  onToggleId: (id: string) => void;
}> = ({ section, selectedIds, onToggleId }) => (
  <Card>
    <Card.Header
      title={`Digital Gift Cards (${section.data.length})`}
      subtitle="Wix Gift Cards V1 has no delete API — selected cards will be permanently disabled."
    />
    <Card.Divider />
    <Card.Content>
      {section.error && <SectionHelper skin="warning">{section.error}</SectionHelper>}
      {section.data.length === 0 ? (
        <EmptyState title="No gift cards found" subtitle="Checked both recipient email and ledger giftCardId references." />
      ) : (
        <Table
          data={section.data}
          columns={[
            {
              title: 'Select',
              width: '70px',
              render: (row) => (
                <Checkbox checked={selectedIds.has(row.id)} disabled={row.disabled} onChange={() => onToggleId(row.id)}>
                  <span style={srOnlyStyle}>{`Select gift card ${row.maskedCode}`}</span>
                </Checkbox>
              ),
            },
            { title: 'Card', render: (row) => <Text size="small" weight="bold">{row.maskedCode}</Text> },
            {
              title: 'Balance',
              render: (row) => (
                <Text size="small">
                  ₪{row.balanceIls} / ₪{row.initialValueIls}
                </Text>
              ),
            },
            {
              title: 'Status',
              render: (row) => (
                <Badge size="tiny" skin={row.disabled ? 'neutral' : row.balanceIls > 0 ? 'success' : 'warning'}>
                  {row.disabled ? 'Disabled' : row.balanceIls > 0 ? 'Active' : 'Empty'}
                </Badge>
              ),
            },
            { title: 'Source', render: (row) => <Text size="tiny" secondary>{row.orderNumber ? `Order #${row.orderNumber}` : row.source ?? '—'}</Text> },
            { title: 'Created', render: (row) => <Text size="tiny" secondary>{formatDate(row.createdDate)}</Text> },
          ]}
        />
      )}
    </Card.Content>
  </Card>
);

export const BookingsSection: FC<{
  section: SectionResult<AdminBookingSummary[]>;
  selectedIds: Set<string>;
  onToggleId: (id: string) => void;
}> = ({ section, selectedIds, onToggleId }) => (
  <Card>
    <Card.Header
      title={`Flights / Bookings (${section.data.length})`}
      subtitle="Wix Bookings V2 has no delete API — selected bookings will be canceled."
    />
    <Card.Divider />
    <Card.Content>
      {section.error && <SectionHelper skin="warning">{section.error}</SectionHelper>}
      {section.data.length === 0 ? (
        <EmptyState title="No bookings found" subtitle="No flight sessions linked to this contact ID or email." />
      ) : (
        <Table
          data={section.data}
          columns={[
            {
              title: 'Select',
              width: '70px',
              render: (row) => (
                <Checkbox checked={selectedIds.has(row.id)} disabled={!row.cancelable} onChange={() => onToggleId(row.id)}>
                  <span style={srOnlyStyle}>{`Select booking ${row.serviceTitle}`}</span>
                </Checkbox>
              ),
            },
            { title: 'Session', render: (row) => <Text size="small" weight="bold">{row.serviceTitle}</Text> },
            { title: 'Start (IL)', render: (row) => <Text size="small">{formatDate(row.startDate)}</Text> },
            {
              title: 'Status',
              render: (row) => (
                <Badge size="tiny" skin={row.cancelable ? 'success' : 'neutral'}>
                  {row.status}
                </Badge>
              ),
            },
            { title: 'Payment', render: (row) => <Text size="tiny" secondary>{row.paymentStatus}</Text> },
          ]}
        />
      )}
    </Card.Content>
  </Card>
);

export const LoyaltySection: FC<{
  section: SectionResult<AdminLoyaltySummary | null>;
  zeroLoyalty: boolean;
  onZeroLoyaltyChange: (val: boolean) => void;
}> = ({ section, zeroLoyalty, onZeroLoyaltyChange }) => (
  <Card>
    <Card.Header
      title="Crew Club Loyalty Account"
      subtitle={section.data ? `Current balance: ₪${section.data.balanceIls} (Lifetime earned: ₪${section.data.totalEarnedIls})` : 'No loyalty account'}
      suffix={
        section.data && section.data.balanceIls > 0 ? (
          <Checkbox checked={zeroLoyalty} onChange={(e) => onZeroLoyaltyChange(e.target.checked)}>
            Reset balance to ₪0
          </Checkbox>
        ) : undefined
      }
    />
    <Card.Divider />
    <Card.Content>
      {section.error && <SectionHelper skin="warning">{section.error}</SectionHelper>}
      {!section.data ? (
        <EmptyState title="No loyalty account" subtitle="Customer has not enrolled or earned Crew Club points." />
      ) : (
        <Table
          data={section.data.recentTransactions}
          columns={[
            { title: 'Type', render: (row) => <Badge size="tiny" skin={row.type === 'EARN' ? 'success' : row.type === 'REDEEM' ? 'warning' : 'neutral'}>{row.type}</Badge> },
            { title: 'Amount', render: (row) => <Text size="small" weight="bold">{row.amountIls >= 0 ? `+₪${row.amountIls}` : `-₪${Math.abs(row.amountIls)}`}</Text> },
            { title: 'Description', render: (row) => <Text size="small">{row.description || '—'}</Text> },
            { title: 'Date', render: (row) => <Text size="tiny" secondary>{formatDate(row.createdDate)}</Text> },
          ]}
        />
      )}
    </Card.Content>
  </Card>
);

export const LedgerSection: FC<{
  section: SectionResult<AdminLedgerRowSummary[]>;
  selectedIds: Set<string>;
  deleteMode: boolean;
  onToggleId: (id: string) => void;
  onDeleteModeChange: (val: boolean) => void;
}> = ({ section, selectedIds, deleteMode, onToggleId, onDeleteModeChange }) => (
  <Card>
    <Card.Header
      title={`Promo & Referral Ledger (${section.data.length})`}
      subtitle="Audit rows (ADMIN_AUDIT) are immutable and excluded from cleanup."
      suffix={
        <Box verticalAlign="middle" gap="SP2">
          <Text size="small">Hard delete instead of REVERSED</Text>
          <ToggleSwitch size="small" ariaLabel="Hard delete ledger rows instead of marking REVERSED" checked={deleteMode} onChange={(e) => onDeleteModeChange(e.target.checked)} />
        </Box>
      }
    />
    <Card.Divider />
    <Card.Content>
      {section.error && <SectionHelper skin="warning">{section.error}</SectionHelper>}
      {section.data.length === 0 ? (
        <EmptyState title="No ledger rows" subtitle="No PromoAndReferralLedger items reference this customer." />
      ) : (
        <Table
          data={section.data}
          columns={[
            {
              title: 'Select',
              width: '70px',
              render: (row) => {
                const blocked = row.instrumentKind === 'ADMIN_AUDIT' || (!deleteMode && row.status === 'REVERSED');
                return (
                  <Checkbox checked={selectedIds.has(row.id)} disabled={blocked} onChange={() => onToggleId(row.id)}>
                    <span style={srOnlyStyle}>{`Select ledger row ${row.code || row.id}`}</span>
                  </Checkbox>
                );
              },
            },
            { title: 'Kind', render: (row) => <Badge size="tiny" skin={row.instrumentKind === 'ADMIN_AUDIT' ? 'standard' : 'neutral'}>{row.instrumentKind || '—'}</Badge> },
            { title: 'Code', render: (row) => <Text size="small" weight="bold">{row.code || '—'}</Text> },
            { title: 'Status', render: (row) => <Badge size="tiny" skin={row.status === 'REVERSED' ? 'neutral' : 'success'}>{row.status || '—'}</Badge> },
            { title: 'Order', render: (row) => <Text size="tiny" secondary>{row.orderNumber ? `#${row.orderNumber}` : row.orderId ?? '—'}</Text> },
            { title: 'Notes', render: (row) => <Text size="tiny" secondary>{row.notes ?? '—'}</Text> },
          ]}
        />
      )}
    </Card.Content>
  </Card>
);

export { toggleInSet };
