import '@wix/design-system/styles.global.css';

import { useCallback, useMemo, useState, type FC } from 'react';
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
import { dashboard } from '@wix/dashboard';
import { httpClient } from '@wix/essentials';
import {
  expectedConfirmationText,
  type CustomerLookupResponse,
  type WipeRequest,
  type WipeResponse,
} from '../../../backend/shared/admin-customer-rules.ts';
import {
  BookingsSection,
  CouponsSection,
  GiftCardsSection,
  LedgerSection,
  LoyaltySection,
  toggleInSet,
} from './CustomerSections.tsx';
import { WipeConfirmModal } from './WipeConfirmModal.tsx';

function apiEndpointUrl(path: string): string {
  const origin = new URL(import.meta.url).origin;
  const rawBase = (import.meta as { env?: { WIX_SERVER_BASE_PATH?: string } }).env?.WIX_SERVER_BASE_PATH || '/';
  const base = rawBase.endsWith('/') ? rawBase : `${rawBase}/`;
  return `${origin}${base}${path.replace(/^\/+/, '')}`;
}

const CustomerResetPage: FC = () => {
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [snapshot, setSnapshot] = useState<CustomerLookupResponse | null>(null);
  const [activeTab, setActiveTab] = useState<string>('coupons');

  const [selectedCoupons, setSelectedCoupons] = useState<Set<string>>(new Set());
  const [couponDeleteMode, setCouponDeleteMode] = useState(false);
  const [selectedGiftCards, setSelectedGiftCards] = useState<Set<string>>(new Set());
  const [selectedBookings, setSelectedBookings] = useState<Set<string>>(new Set());
  const [selectedLedger, setSelectedLedger] = useState<Set<string>>(new Set());
  const [ledgerDeleteMode, setLedgerDeleteMode] = useState(false);
  const [clearContactFields, setClearContactFields] = useState(false);
  const [zeroLoyalty, setZeroLoyalty] = useState(false);

  const [modalOpen, setModalOpen] = useState(false);
  const [reason, setReason] = useState('');
  const [confirmText, setConfirmText] = useState('');
  const [notifyParticipants, setNotifyParticipants] = useState(false);
  const [waiveCancellationFee, setWaiveCancellationFee] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [wipeError, setWipeError] = useState<string | null>(null);
  const [wipeResult, setWipeResult] = useState<WipeResponse | null>(null);

  const resetSelection = () => {
    setSelectedCoupons(new Set());
    setSelectedGiftCards(new Set());
    setSelectedBookings(new Set());
    setSelectedLedger(new Set());
    setClearContactFields(false);
    setZeroLoyalty(false);
  };

  const runLookup = useCallback(async (payload: { query?: string; contactId?: string }) => {
    setLoading(true);
    setError(null);
    resetSelection();
    try {
      const res = await httpClient.fetchWithAuth(apiEndpointUrl('admin-customer/lookup'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const json = (await res.json().catch(() => ({}))) as CustomerLookupResponse & { error?: string };
      if (!res.ok) {
        setError(json.error ?? `Lookup failed (HTTP ${res.status}).`);
        return;
      }
      setSnapshot(json);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to reach lookup endpoint.');
    } finally {
      setLoading(false);
    }
  }, []);

  const totalSelected =
    selectedCoupons.size +
    selectedGiftCards.size +
    selectedBookings.size +
    selectedLedger.size +
    (clearContactFields ? 1 : 0) +
    (zeroLoyalty ? 1 : 0);

  const selectAllSafe = () => {
    if (!snapshot?.contact) return;
    setSelectedCoupons(new Set(snapshot.coupons.data.filter((c) => !c.protected && c.active && !c.expired).map((c) => c.id)));
    setSelectedGiftCards(new Set(snapshot.giftCards.data.filter((g) => !g.disabled).map((g) => g.id)));
    setSelectedBookings(new Set(snapshot.bookings.data.filter((b) => b.cancelable).map((b) => b.id)));
    setSelectedLedger(
      new Set(
        snapshot.ledger.data
          .filter((l) => l.instrumentKind !== 'ADMIN_AUDIT' && (ledgerDeleteMode || l.status !== 'REVERSED'))
          .map((l) => l.id)
      )
    );
    setClearContactFields(snapshot.contact.extendedFieldKeysToClear.length > 0);
    setZeroLoyalty(Boolean(snapshot.loyalty.data && snapshot.loyalty.data.balanceIls > 0));
  };

  const expectedConfirm = useMemo(() => {
    if (!snapshot?.contact) return '';
    return expectedConfirmationText({
      isStaging: snapshot.environment.isStaging,
      email: snapshot.contact.email,
      contactId: snapshot.contact.id,
    });
  }, [snapshot]);

  const openModal = () => {
    setWipeError(null);
    setWipeResult(null);
    setConfirmText('');
    setReason('');
    setModalOpen(true);
  };

  const handleExecuteWipe = async () => {
    if (!snapshot?.contact) return;
    setSubmitting(true);
    setWipeError(null);
    const selectedLoyaltyCoupons = snapshot?.coupons.data
      .filter((c) => selectedCoupons.has(c.id) && c.loyaltyCouponId)
      .map((c) => ({ id: c.loyaltyCouponId!, revision: c.loyaltyCouponRevision ?? '', code: c.code })) ?? [];
    const body: WipeRequest = {
      contactId: snapshot.contact.id, confirmText, reason,
      actions: {
        ...(couponDeleteMode
          ? { couponIdsToDelete: [...selectedCoupons], ...(selectedLoyaltyCoupons.length > 0 ? { loyaltyCouponsToDelete: selectedLoyaltyCoupons } : {}) }
          : { couponIdsToDeactivate: [...selectedCoupons] }),
        giftCardIdsToDisable: [...selectedGiftCards],
        bookingIdsToCancel: [...selectedBookings],
        cancelNotifyParticipants: notifyParticipants,
        waiveCancellationFee,
        ...(ledgerDeleteMode
          ? { ledgerIdsToDelete: [...selectedLedger] }
          : { ledgerIdsToReverse: [...selectedLedger] }),
        clearContactFields,
        zeroLoyalty,
      },
    };
    try {
      const res = await httpClient.fetchWithAuth(apiEndpointUrl('admin-customer/wipe'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      const json = (await res.json().catch(() => ({}))) as WipeResponse & { error?: string };
      if (!res.ok) {
        setWipeError(json.error ?? `Reset failed (HTTP ${res.status}).`);
        return;
      }
      setWipeResult(json);
      dashboard.showToast({
        message: `Reset finished: ${json.counts.succeeded} succeeded, ${json.counts.failed} failed.`,
        type: json.counts.failed > 0 ? 'warning' : 'success',
      });
      await runLookup({ contactId: snapshot.contact.id });
    } catch (err) {
      setWipeError(err instanceof Error ? err.message : 'Unable to execute reset.');
    } finally {
      setSubmitting(false);
    }
  };

  const contact = snapshot?.contact ?? null;

  return (
    <WixDesignSystemProvider features={{ newColorsBranding: true }}>
      <Page>
        <Page.Header
          title="Customer Inspector & Reset"
          subtitle="Owner/Admin tool to inspect and clean loyalty points, coupons, gift cards, and flights."
          actionsBar={
            <Box gap="SP2" verticalAlign="middle">
              {snapshot && (
                <Badge skin={snapshot.environment.isStaging ? 'warning' : 'danger'}>
                  {snapshot.environment.isStaging ? 'STAGING' : 'PRODUCTION — LIVE'}
                </Badge>
              )}
              {contact && (
                <Button
                  size="small"
                  priority="secondary"
                  prefixIcon={<Refresh />}
                  disabled={loading}
                  onClick={() => runLookup({ contactId: contact.id })}
                >
                  Refresh
                </Button>
              )}
              <Button
                size="small"
                priority="primary"
                skin="destructive"
                prefixIcon={<Delete />}
                disabled={!contact || totalSelected === 0 || loading}
                onClick={openModal}
              >
                Clean Selected ({totalSelected})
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
                    if (query.trim()) void runLookup({ query: query.trim() });
                  }}
                >
                  <Box gap="SP2" verticalAlign="bottom">
                    <Box width="100%">
                      <FormField label="Customer email or phone number">
                        <Input
                          value={query}
                          onChange={(e) => setQuery(e.target.value)}
                          placeholder="pilot@example.com or 050-123-4567"
                          prefix={<Search />}
                        />
                      </FormField>
                    </Box>
                    <Button type="submit" disabled={loading || !query.trim()}>
                      Lookup
                    </Button>
                  </Box>
                </form>
              </Card.Content>
            </Card>

            {error && <SectionHelper skin="danger">{error}</SectionHelper>}

            {loading && (
              <Box align="center" padding="SP6">
                <Loader text="Loading customer data from Wix..." />
              </Box>
            )}

            {!loading && snapshot && !contact && snapshot.matches.length > 1 && (
              <Card>
                <Card.Header title={`Multiple Contacts Found (${snapshot.matches.length})`} subtitle="Choose the exact contact to inspect." />
                <Card.Divider />
                <Card.Content>
                  <Box direction="vertical" gap="SP2">
                    {snapshot.matches.map((m) => (
                      <Box key={m.id} align="space-between" verticalAlign="middle" gap="SP2">
                        <Box direction="vertical">
                          <Text size="small" weight="bold">{m.fullName}</Text>
                          <Text size="tiny" secondary>{m.email || 'No email'} · {m.phone || 'No phone'}</Text>
                        </Box>
                        <Button size="tiny" priority="secondary" onClick={() => runLookup({ contactId: m.id })}>
                          Inspect
                        </Button>
                      </Box>
                    ))}
                  </Box>
                </Card.Content>
              </Card>
            )}

            {!loading && snapshot && !contact && snapshot.matches.length === 0 && !error && (
              <EmptyState title="No matching customer" subtitle="Check the email address or Israeli/international phone format and retry." />
            )}

            {!loading && snapshot && contact && (
              <>
                <Card>
                  <Card.Header
                    title={contact.fullName}
                    subtitle={`${contact.email || 'No email'} · ${contact.phone || 'No phone'} · Contact ${contact.id}`}
                    suffix={
                      <Box gap="SP2" verticalAlign="middle">
                        <Button size="tiny" priority="secondary" onClick={selectAllSafe}>
                          Select All Active
                        </Button>
                        <Button size="tiny" priority="secondary" onClick={resetSelection} disabled={totalSelected === 0}>
                          Clear Selection
                        </Button>
                      </Box>
                    }
                  />
                  <Card.Divider />
                  <Card.Content>
                    <Box gap="SP4" verticalAlign="middle" align="space-between">
                      <Box gap="SP4">
                        <Text size="small">Loyalty: <strong>₪{snapshot.loyalty.data?.balanceIls ?? 0}</strong></Text>
                        <Text size="small">Coupons: <strong>{snapshot.coupons.data.length}</strong></Text>
                        <Text size="small">Gift Cards: <strong>{snapshot.giftCards.data.length}</strong></Text>
                        <Text size="small">Flights: <strong>{snapshot.bookings.data.length}</strong></Text>
                        <Text size="small">Ledger: <strong>{snapshot.ledger.data.length}</strong></Text>
                      </Box>
                      {contact.extendedFieldKeysToClear.length > 0 && (
                        <Checkbox checked={clearContactFields} onChange={(e) => setClearContactFields(e.target.checked)}>
                          Clear {contact.extendedFieldKeysToClear.length} promo tracking field(s)
                        </Checkbox>
                      )}
                    </Box>
                  </Card.Content>
                </Card>

                <Tabs
                  activeId={activeTab}
                  onClick={(tab) => setActiveTab(String(tab.id))}
                  items={[
                    { id: 'coupons', title: `Coupons & Certs (${snapshot.coupons.data.length})` },
                    { id: 'gift-cards', title: `Gift Cards (${snapshot.giftCards.data.length})` },
                    { id: 'bookings', title: `Flights (${snapshot.bookings.data.length})` },
                    { id: 'loyalty', title: `Loyalty (₪${snapshot.loyalty.data?.balanceIls ?? 0})` },
                    { id: 'ledger', title: `Ledger (${snapshot.ledger.data.length})` },
                  ]}
                />

                {activeTab === 'coupons' && (
                  <CouponsSection section={snapshot.coupons} selectedIds={selectedCoupons} deleteMode={couponDeleteMode} onToggleId={(id) => setSelectedCoupons((prev) => toggleInSet(prev, id))} onDeleteModeChange={setCouponDeleteMode} />
                )}
                {activeTab === 'gift-cards' && (
                  <GiftCardsSection section={snapshot.giftCards} selectedIds={selectedGiftCards} onToggleId={(id) => setSelectedGiftCards((prev) => toggleInSet(prev, id))} />
                )}
                {activeTab === 'bookings' && (
                  <BookingsSection section={snapshot.bookings} selectedIds={selectedBookings} onToggleId={(id) => setSelectedBookings((prev) => toggleInSet(prev, id))} />
                )}
                {activeTab === 'loyalty' && (
                  <LoyaltySection section={snapshot.loyalty} zeroLoyalty={zeroLoyalty} onZeroLoyaltyChange={setZeroLoyalty} />
                )}
                {activeTab === 'ledger' && (
                  <LedgerSection section={snapshot.ledger} selectedIds={selectedLedger} deleteMode={ledgerDeleteMode} onToggleId={(id) => setSelectedLedger((prev) => toggleInSet(prev, id))} onDeleteModeChange={setLedgerDeleteMode} />
                )}
              </>
            )}
          </Box>
        </Page.Content>
      </Page>

      <WipeConfirmModal
        isOpen={modalOpen}
        isStaging={snapshot?.environment.isStaging ?? false}
        expectedConfirm={expectedConfirm}
        selection={{
          couponMode: couponDeleteMode ? 'delete' : 'deactivate',
          couponCount: selectedCoupons.size,
          loyaltyCouponCount: snapshot?.coupons.data.filter((c) => selectedCoupons.has(c.id) && c.loyaltyCouponId).length ?? 0,
          giftCardCount: selectedGiftCards.size,
          bookingCount: selectedBookings.size,
          ledgerMode: ledgerDeleteMode ? 'delete' : 'reverse',
          ledgerCount: selectedLedger.size,
          clearContactFields,
          zeroLoyalty,
          loyaltyBalanceIls: snapshot?.loyalty.data?.balanceIls ?? 0,
        }}
        reason={reason}
        confirmText={confirmText}
        notifyParticipants={notifyParticipants}
        waiveCancellationFee={waiveCancellationFee}
        submitting={submitting}
        error={wipeError}
        result={wipeResult}
        onReasonChange={setReason}
        onConfirmTextChange={setConfirmText}
        onNotifyParticipantsChange={setNotifyParticipants}
        onWaiveCancellationFeeChange={setWaiveCancellationFee}
        onSubmit={() => void handleExecuteWipe()}
        onClose={() => setModalOpen(false)}
      />
    </WixDesignSystemProvider>
  );
};

export default CustomerResetPage;
