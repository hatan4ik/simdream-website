import '@wix/design-system/styles.global.css';

import type { FC } from 'react';
import {
  Badge,
  Box,
  Button,
  Card,
  Checkbox,
  EmptyState,
  FormField,
  Input,
  Loader,
  Page,
  SectionHelper,
  Tabs,
  Text,
  WixDesignSystemProvider,
} from '@wix/design-system';
import { Delete, Refresh, Search } from '@wix/wix-ui-icons-common';
import {
  BookingsSection,
  CouponsSection,
  GiftCardsSection,
  LedgerSection,
  LoyaltySection,
  toggleInSet,
} from './CustomerSections.tsx';
import { useCustomerReset } from './useCustomerReset.ts';
import { WipeConfirmModal } from './WipeConfirmModal.tsx';

const CustomerResetPage: FC = () => {
  const s = useCustomerReset();
  const contact = s.snapshot?.contact ?? null;
  const lookupError = s.error ?? (!contact ? s.snapshot?.loyalty.error ?? null : null);
  const anyHardDelete = s.couponDeleteMode || s.ledgerDeleteMode;

  return (
    <WixDesignSystemProvider features={{ newColorsBranding: true }}>
      <Page>
        <Page.Header
          title="Customer Inspector & Reset"
          subtitle="Owner/Admin tool to inspect and clean loyalty points, coupons, gift cards, and flights."
          actionsBar={
            <Box gap="SP2" verticalAlign="middle">
              {s.snapshot && (
                <Badge skin={s.snapshot.environment.isStaging ? 'warning' : 'danger'}>
                  {s.snapshot.environment.isStaging ? 'STAGING' : 'PRODUCTION — LIVE'}
                </Badge>
              )}
              {contact && (
                <Button size="small" priority="secondary" prefixIcon={<Refresh />} disabled={s.loading} onClick={() => void s.runLookup({ contactId: contact.id })}>
                  Refresh
                </Button>
              )}
              <Button size="small" priority="primary" skin="destructive" prefixIcon={<Delete />} disabled={!contact || s.totalSelected === 0 || s.loading} onClick={s.openModal}>
                Clean Selected ({s.totalSelected})
              </Button>
            </Box>
          }
        />
        <Page.Content>
          <Box direction="vertical" gap="SP4">
            <Card>
              <Card.Content>
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (s.query.trim()) void s.runLookup({ query: s.query.trim() });
                  }}
                >
                  <Box gap="SP2" verticalAlign="bottom">
                    <Box width="100%">
                      <FormField label="Customer email or phone number">
                        <Input value={s.query} onChange={(e) => s.setQuery(e.target.value)} placeholder="pilot@example.com or 050-123-4567" prefix={<Search />} />
                      </FormField>
                    </Box>
                    <Button type="submit" disabled={s.loading || !s.query.trim()}>
                      Lookup
                    </Button>
                  </Box>
                </form>
              </Card.Content>
            </Card>

            {lookupError && <SectionHelper skin="danger">{lookupError}</SectionHelper>}

            {s.loading && (
              <Box align="center" padding="SP6">
                <Loader text="Loading customer data from Wix..." />
              </Box>
            )}

            {!s.loading && s.snapshot && !contact && s.snapshot.matches.length > 1 && (
              <Card>
                <Card.Header title={`Multiple Contacts Found (${s.snapshot.matches.length})`} subtitle="Choose the exact contact to inspect." />
                <Card.Divider />
                <Card.Content>
                  <Box direction="vertical" gap="SP2">
                    {s.snapshot.matches.map((m) => (
                      <Box key={m.id} align="space-between" verticalAlign="middle" gap="SP2">
                        <Box direction="vertical">
                          <Text size="small" weight="bold">{m.fullName}</Text>
                          <Text size="tiny" secondary>{m.email || 'No email'} · {m.phone || 'No phone'}</Text>
                        </Box>
                        <Button size="tiny" priority="secondary" onClick={() => void s.runLookup({ contactId: m.id })}>
                          Inspect
                        </Button>
                      </Box>
                    ))}
                  </Box>
                </Card.Content>
              </Card>
            )}

            {!s.loading && s.snapshot && !contact && s.snapshot.matches.length === 0 && !lookupError && (
              <EmptyState title="No matching customer" subtitle="Check the email address or Israeli/international phone format and retry." />
            )}

            {!s.loading && s.snapshot && contact && (
              <>
                <Card>
                  <Card.Header
                    title={contact.fullName}
                    subtitle={`${contact.email || 'No email'} · ${contact.phone || 'No phone'} · Contact ${contact.id}`}
                    suffix={
                      <Box gap="SP2" verticalAlign="middle">
                        <Button size="tiny" priority="secondary" onClick={s.selectAllSafe}>
                          {anyHardDelete ? 'Select Active (Hard Delete)' : 'Select All Active'}
                        </Button>
                        <Button size="tiny" priority="secondary" onClick={s.resetSelection} disabled={s.totalSelected === 0}>
                          Clear Selection
                        </Button>
                      </Box>
                    }
                  />
                  <Card.Divider />
                  <Card.Content>
                    <Box gap="SP4" verticalAlign="middle" align="space-between">
                      <Box gap="SP4">
                        <Text size="small">Loyalty: <strong>₪{s.snapshot.loyalty.data?.balanceIls ?? 0}</strong></Text>
                        <Text size="small">Coupons: <strong>{s.snapshot.coupons.data.length}</strong></Text>
                        <Text size="small">Gift Cards: <strong>{s.snapshot.giftCards.data.length}</strong></Text>
                        <Text size="small">Flights: <strong>{s.snapshot.bookings.data.length}</strong></Text>
                        <Text size="small">Ledger: <strong>{s.snapshot.ledger.data.length}</strong></Text>
                      </Box>
                      {contact.extendedFieldKeysToClear.length > 0 && (
                        <Checkbox checked={s.clearContactFields} onChange={(e) => s.setClearContactFields(e.target.checked)}>
                          Clear {contact.extendedFieldKeysToClear.length} promo tracking field(s)
                        </Checkbox>
                      )}
                    </Box>
                  </Card.Content>
                </Card>

                <Tabs
                  activeId={s.activeTab}
                  onClick={(tab) => s.setActiveTab(String(tab.id))}
                  items={[
                    { id: 'coupons', title: `Coupons & Certs (${s.snapshot.coupons.data.length})` },
                    { id: 'gift-cards', title: `Gift Cards (${s.snapshot.giftCards.data.length})` },
                    { id: 'bookings', title: `Flights (${s.snapshot.bookings.data.length})` },
                    { id: 'loyalty', title: `Loyalty (₪${s.snapshot.loyalty.data?.balanceIls ?? 0})` },
                    { id: 'ledger', title: `Ledger (${s.snapshot.ledger.data.length})` },
                  ]}
                />

                {s.activeTab === 'coupons' && (
                  <CouponsSection section={s.snapshot.coupons} selectedIds={s.selectedCoupons} deleteMode={s.couponDeleteMode} onToggleId={(id) => s.setSelectedCoupons((prev) => toggleInSet(prev, id))} onDeleteModeChange={s.setCouponDeleteMode} />
                )}
                {s.activeTab === 'gift-cards' && (
                  <GiftCardsSection section={s.snapshot.giftCards} selectedIds={s.selectedGiftCards} onToggleId={(id) => s.setSelectedGiftCards((prev) => toggleInSet(prev, id))} />
                )}
                {s.activeTab === 'bookings' && (
                  <BookingsSection section={s.snapshot.bookings} selectedIds={s.selectedBookings} onToggleId={(id) => s.setSelectedBookings((prev) => toggleInSet(prev, id))} />
                )}
                {s.activeTab === 'loyalty' && (
                  <LoyaltySection section={s.snapshot.loyalty} zeroLoyalty={s.zeroLoyalty} onZeroLoyaltyChange={s.setZeroLoyalty} />
                )}
                {s.activeTab === 'ledger' && (
                  <LedgerSection section={s.snapshot.ledger} selectedIds={s.selectedLedger} deleteMode={s.ledgerDeleteMode} onToggleId={(id) => s.setSelectedLedger((prev) => toggleInSet(prev, id))} onDeleteModeChange={s.setLedgerDeleteMode} />
                )}
              </>
            )}
          </Box>
        </Page.Content>
      </Page>

      <WipeConfirmModal
        isOpen={s.modalOpen}
        isStaging={s.snapshot?.environment.isStaging ?? false}
        expectedConfirm={s.expectedConfirm}
        selection={{
          couponMode: s.couponDeleteMode ? 'delete' : 'deactivate',
          couponCount: s.selectedCoupons.size,
          loyaltyCouponCount: s.snapshot?.coupons.data.filter((c) => s.selectedCoupons.has(c.id) && c.loyaltyCouponId).length ?? 0,
          giftCardCount: s.selectedGiftCards.size,
          bookingCount: s.selectedBookings.size,
          ledgerMode: s.ledgerDeleteMode ? 'delete' : 'reverse',
          ledgerCount: s.selectedLedger.size,
          clearContactFields: s.clearContactFields,
          zeroLoyalty: s.zeroLoyalty,
          loyaltyBalanceIls: s.snapshot?.loyalty.data?.balanceIls ?? 0,
        }}
        reason={s.reason}
        confirmText={s.confirmText}
        notifyParticipants={s.notifyParticipants}
        waiveCancellationFee={s.waiveCancellationFee}
        submitting={s.submitting}
        error={s.wipeError}
        refreshError={s.refreshError}
        result={s.wipeResult}
        onReasonChange={s.setReason}
        onConfirmTextChange={s.setConfirmText}
        onNotifyParticipantsChange={s.setNotifyParticipants}
        onWaiveCancellationFeeChange={s.setWaiveCancellationFee}
        onSubmit={() => void s.handleExecuteWipe()}
        onClose={() => { if (!s.submitting) s.setModalOpen(false); }}
      />
    </WixDesignSystemProvider>
  );
};

export default CustomerResetPage;
