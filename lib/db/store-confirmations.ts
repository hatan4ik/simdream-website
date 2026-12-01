import 'server-only';

import type { Booking, GiftVoucher } from '@/types';
import { requireSupabaseAdmin } from './supabase-admin';
import { assertPersistentWrite, isPersistentStore, type DatabaseRow } from './store-mappers';

export type ConfirmationKind = 'booking' | 'voucher';
export type ConfirmationClaim = 'claimed' | 'sent' | 'busy';

const CONFIRMATION_TABLES: Record<ConfirmationKind, string> = { booking: 'bookings', voucher: 'gift_vouchers' };
const CONFIRMATION_CLAIM_TTL_MS = 10 * 60 * 1000;

export interface ConfirmationMemory {
  bookings: Booking[];
  vouchers: GiftVoucher[];
}

async function confirmationRecord(
  getMemory: () => Promise<ConfirmationMemory>,
  kind: ConfirmationKind,
  id: string
): Promise<Booking | GiftVoucher | undefined> {
  const mem = await getMemory();
  return kind === 'booking' ? mem.bookings.find((b) => b.id === id) : mem.vouchers.find((v) => v.id === id);
}

export async function claimConfirmationOp(
  getMemory: () => Promise<ConfirmationMemory>,
  kind: ConfirmationKind,
  id: string
): Promise<ConfirmationClaim> {
  const now = Date.now();
  if (!isPersistentStore()) {
    const record = await confirmationRecord(getMemory, kind, id);
    if (!record || record.confirmationSentAt) return 'sent';
    if (record.confirmationClaimedAt && now - Date.parse(record.confirmationClaimedAt) < CONFIRMATION_CLAIM_TTL_MS) {
      return 'busy';
    }
    record.confirmationClaimedAt = new Date(now).toISOString();
    return 'claimed';
  }
  const table = CONFIRMATION_TABLES[kind];
  const staleBefore = new Date(now - CONFIRMATION_CLAIM_TTL_MS).toISOString();
  const { data, error } = await requireSupabaseAdmin()
    .from(table)
    .update({ confirmation_claimed_at: new Date(now).toISOString() })
    .eq('id', id)
    .is('confirmation_sent_at', null)
    .or(`confirmation_claimed_at.is.null,confirmation_claimed_at.lt.${staleBefore}`)
    .select('id');
  assertPersistentWrite(error);
  if (Array.isArray(data) && data.length > 0) return 'claimed';
  const { data: current, error: readError } = await requireSupabaseAdmin()
    .from(table)
    .select('confirmation_sent_at')
    .eq('id', id)
    .maybeSingle();
  assertPersistentWrite(readError);
  return !current || (current as DatabaseRow).confirmation_sent_at ? 'sent' : 'busy';
}

export async function completeConfirmationOp(
  getMemory: () => Promise<ConfirmationMemory>,
  kind: ConfirmationKind,
  id: string
): Promise<void> {
  const sentAt = new Date().toISOString();
  if (!isPersistentStore()) {
    const record = await confirmationRecord(getMemory, kind, id);
    if (record) {
      record.confirmationSentAt = sentAt;
      record.confirmationClaimedAt = undefined;
    }
    return;
  }
  const { error } = await requireSupabaseAdmin()
    .from(CONFIRMATION_TABLES[kind])
    .update({ confirmation_sent_at: sentAt, confirmation_claimed_at: null })
    .eq('id', id);
  assertPersistentWrite(error);
}

export async function releaseConfirmationOp(
  getMemory: () => Promise<ConfirmationMemory>,
  kind: ConfirmationKind,
  id: string
): Promise<void> {
  if (!isPersistentStore()) {
    const record = await confirmationRecord(getMemory, kind, id);
    if (record && !record.confirmationSentAt) record.confirmationClaimedAt = undefined;
    return;
  }
  const { error } = await requireSupabaseAdmin()
    .from(CONFIRMATION_TABLES[kind])
    .update({ confirmation_claimed_at: null })
    .eq('id', id)
    .is('confirmation_sent_at', null);
  assertPersistentWrite(error);
}
