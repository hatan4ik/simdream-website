import { useCallback, useMemo, useState } from 'react';
import { dashboard } from '@wix/dashboard';
import { httpClient } from '@wix/essentials';
import {
  expectedConfirmationText,
  type CustomerLookupResponse,
  type WipeRequest,
  type WipeResponse,
} from '../../../backend/shared/admin-customer-rules';

function apiEndpointUrl(path: string): string {
  const origin = new URL(import.meta.url).origin;
  const rawBase = (import.meta as { env?: { WIX_SERVER_BASE_PATH?: string } }).env?.WIX_SERVER_BASE_PATH || '/';
  const base = rawBase.endsWith('/') ? rawBase : `${rawBase}/`;
  return `${origin}${base}${path.replace(/^\/+/, '')}`;
}

export function buildWipeRequestBody(params: {
  snapshot: CustomerLookupResponse;
  selectedCoupons: ReadonlySet<string>;
  couponDeleteMode: boolean;
  selectedGiftCards: ReadonlySet<string>;
  selectedBookings: ReadonlySet<string>;
  notifyParticipants: boolean;
  waiveCancellationFee: boolean;
  selectedLedger: ReadonlySet<string>;
  ledgerDeleteMode: boolean;
  clearContactFields: boolean;
  zeroLoyalty: boolean;
  confirmText: string;
  reason: string;
}): WipeRequest {
  const storesCouponIds = params.snapshot.coupons.data
    .filter((c) => params.selectedCoupons.has(c.id) && !c.id.startsWith('v1:'))
    .map((c) => c.id);
  const selectedLoyaltyCoupons = params.snapshot.coupons.data
    .filter((c) => params.selectedCoupons.has(c.id) && c.loyaltyCouponId)
    .map((c) => ({ id: c.loyaltyCouponId!, revision: c.loyaltyCouponRevision ?? '', code: c.code }));
  return {
    contactId: params.snapshot.contact!.id,
    confirmText: params.confirmText,
    reason: params.reason,
    actions: {
      ...(params.couponDeleteMode
        ? {
            ...(storesCouponIds.length > 0 ? { couponIdsToDelete: storesCouponIds } : {}),
            ...(selectedLoyaltyCoupons.length > 0 ? { loyaltyCouponsToDelete: selectedLoyaltyCoupons } : {}),
          }
        : storesCouponIds.length > 0
          ? { couponIdsToDeactivate: storesCouponIds }
          : {}),
      giftCardIdsToDisable: [...params.selectedGiftCards],
      bookingIdsToCancel: [...params.selectedBookings],
      cancelNotifyParticipants: params.notifyParticipants,
      waiveCancellationFee: params.waiveCancellationFee,
      ...(params.ledgerDeleteMode
        ? { ledgerIdsToDelete: [...params.selectedLedger] }
        : { ledgerIdsToReverse: [...params.selectedLedger] }),
      clearContactFields: params.clearContactFields,
      zeroLoyalty: params.zeroLoyalty,
    },
  };
}

export function useCustomerReset() {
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
  const [ledgerDeleteMode, setLedgerDeleteModeState] = useState(false);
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
  const [refreshError, setRefreshError] = useState<string | null>(null);

  const resetSelection = useCallback(() => {
    setSelectedCoupons(new Set());
    setSelectedGiftCards(new Set());
    setSelectedBookings(new Set());
    setSelectedLedger(new Set());
    setClearContactFields(false);
    setZeroLoyalty(false);
  }, []);

  const setLedgerDeleteMode = useCallback(
    (nextMode: boolean) => {
      setLedgerDeleteModeState(nextMode);
      if (!nextMode && snapshot) {
        const reversedIds = new Set(snapshot.ledger.data.filter((l) => l.status === 'REVERSED').map((l) => l.id));
        setSelectedLedger((prev) => new Set([...prev].filter((id) => !reversedIds.has(id))));
      }
    },
    [snapshot]
  );

  const runLookup = useCallback(
    async (payload: { query?: string; contactId?: string }): Promise<string | null> => {
      setLoading(true);
      setError(null);
      try {
        const res = await httpClient.fetchWithAuth(apiEndpointUrl('admin-customer/lookup'), {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        });
        const json = (await res.json().catch(() => ({}))) as CustomerLookupResponse & { error?: string };
        if (!res.ok) {
          const msg = json.error ?? `Lookup failed (HTTP ${res.status}).`;
          setError(msg);
          return msg;
        }
        resetSelection();
        setSnapshot(json);
        return null;
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Unable to reach lookup endpoint.';
        setError(msg);
        return msg;
      } finally {
        setLoading(false);
      }
    },
    [resetSelection]
  );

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
    setRefreshError(null);
    setConfirmText('');
    setReason('');
    setModalOpen(true);
  };

  const handleExecuteWipe = async () => {
    if (!snapshot?.contact) return;
    setSubmitting(true);
    setWipeError(null);
    setRefreshError(null);
    const body = buildWipeRequestBody({
      snapshot, selectedCoupons, couponDeleteMode, selectedGiftCards, selectedBookings,
      notifyParticipants, waiveCancellationFee, selectedLedger, ledgerDeleteMode,
      clearContactFields, zeroLoyalty, confirmText, reason,
    });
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
      const allFailed = json.counts.succeeded === 0 && json.counts.failed > 0;
      dashboard.showToast({
        message: `Reset finished: ${json.counts.succeeded} succeeded, ${json.counts.failed} failed.`,
        type: allFailed || !json.auditLogged ? 'error' : json.counts.failed > 0 ? 'warning' : 'success',
      });
      const postRefreshErr = await runLookup({ contactId: snapshot.contact.id });
      if (postRefreshErr) setRefreshError(postRefreshErr);
    } catch (err) {
      setWipeError(err instanceof Error ? err.message : 'Unable to execute reset.');
    } finally {
      setSubmitting(false);
    }
  };

  const totalSelected =
    selectedCoupons.size + selectedGiftCards.size + selectedBookings.size +
    selectedLedger.size + (clearContactFields ? 1 : 0) + (zeroLoyalty ? 1 : 0);

  return {
    query, setQuery, loading, error, snapshot, activeTab, setActiveTab,
    selectedCoupons, setSelectedCoupons, couponDeleteMode, setCouponDeleteMode,
    selectedGiftCards, setSelectedGiftCards, selectedBookings, setSelectedBookings,
    selectedLedger, setSelectedLedger, ledgerDeleteMode, setLedgerDeleteMode,
    clearContactFields, setClearContactFields, zeroLoyalty, setZeroLoyalty,
    modalOpen, setModalOpen, reason, setReason, confirmText, setConfirmText,
    notifyParticipants, setNotifyParticipants, waiveCancellationFee, setWaiveCancellationFee,
    submitting, wipeError, wipeResult, refreshError, totalSelected, expectedConfirm,
    resetSelection, runLookup, selectAllSafe, openModal, handleExecuteWipe,
  };
}
