import 'server-only';

import type { CorporateInquiry, GiftVoucher, GroundSchoolInquiry } from '@/types';
import { generateVoucherCode } from '@/lib/utils';
import { requireSupabaseAdmin } from './supabase-admin';
import {
  assertPersistentWrite,
  isPersistentStore,
  toCorporateInquiry,
  toGroundSchoolInquiry,
  toVoucher,
  voucherInsertRow,
  type DatabaseRow,
} from './store-mappers';

export interface VoucherInquiryMemory {
  vouchers: GiftVoucher[];
  inquiries: CorporateInquiry[];
  groundSchoolInquiries: GroundSchoolInquiry[];
}

export async function recordPaymentForVoidedVoucherOp(
  getMemory: () => Promise<VoucherInquiryMemory>,
  id: string,
  checkoutSessionId: string
): Promise<GiftVoucher | undefined> {
  if (!isPersistentStore()) {
    const voucher = (await getMemory()).vouchers.find((item) => item.id === id);
    if (!voucher || voucher.paymentStatus !== 'refunded' || voucher.stripeCheckoutSessionId) return undefined;
    voucher.stripeCheckoutSessionId = checkoutSessionId;
    return voucher;
  }
  const { data, error } = await requireSupabaseAdmin()
    .from('gift_vouchers')
    .update({ stripe_checkout_session_id: checkoutSessionId })
    .eq('id', id)
    .eq('payment_status', 'refunded')
    .is('stripe_checkout_session_id', null)
    .select('*')
    .maybeSingle();
  assertPersistentWrite(error);
  return data ? toVoucher(data as DatabaseRow) : undefined;
}

export async function getVouchersOp(getMemory: () => Promise<VoucherInquiryMemory>): Promise<GiftVoucher[]> {
  if (!isPersistentStore()) return (await getMemory()).vouchers;
  const { data, error } = await requireSupabaseAdmin()
    .from('gift_vouchers')
    .select('*')
    .order('created_at', { ascending: false });
  assertPersistentWrite(error);
  return (data as DatabaseRow[]).map(toVoucher);
}

export async function getVoucherByCodeOp(
  getMemory: () => Promise<VoucherInquiryMemory>,
  code: string
): Promise<GiftVoucher | undefined> {
  const normalized = code.trim().toUpperCase();
  if (!isPersistentStore()) return (await getMemory()).vouchers.find((voucher) => voucher.code === normalized);
  const { data, error } = await requireSupabaseAdmin()
    .from('gift_vouchers')
    .select('*')
    .eq('code', normalized)
    .maybeSingle();
  assertPersistentWrite(error);
  return data ? toVoucher(data as DatabaseRow) : undefined;
}

export async function getVoucherByIdOp(
  getMemory: () => Promise<VoucherInquiryMemory>,
  id: string
): Promise<GiftVoucher | undefined> {
  if (!isPersistentStore()) return (await getMemory()).vouchers.find((voucher) => voucher.id === id);
  const { data, error } = await requireSupabaseAdmin()
    .from('gift_vouchers')
    .select('*')
    .eq('id', id)
    .maybeSingle();
  assertPersistentWrite(error);
  return data ? toVoucher(data as DatabaseRow) : undefined;
}

export async function createPendingVoucherOp(
  getMemory: () => Promise<VoucherInquiryMemory>,
  data: Omit<GiftVoucher, 'id' | 'code' | 'createdAt' | 'isRedeemed' | 'currentBalanceIls' | 'paymentStatus'>
): Promise<GiftVoucher> {
  const voucher: GiftVoucher = {
    ...data,
    id: crypto.randomUUID(),
    code: generateVoucherCode(),
    currentBalanceIls: 0,
    isRedeemed: false,
    paymentStatus: 'pending',
    createdAt: new Date().toISOString(),
  };
  if (!isPersistentStore()) {
    (await getMemory()).vouchers.unshift(voucher);
    return voucher;
  }
  const { data: inserted, error } = await requireSupabaseAdmin()
    .from('gift_vouchers')
    .insert(voucherInsertRow(voucher))
    .select('*')
    .single();
  assertPersistentWrite(error);
  return toVoucher(inserted as DatabaseRow);
}

export async function activateVoucherIfPendingOp(
  getMemory: () => Promise<VoucherInquiryMemory>,
  id: string,
  checkoutSessionId: string
): Promise<GiftVoucher | undefined> {
  const voucher = await getVoucherByIdOp(getMemory, id);
  if (!voucher || voucher.paymentStatus !== 'pending') return undefined;
  if (!isPersistentStore()) {
    voucher.paymentStatus = 'paid';
    voucher.currentBalanceIls = voucher.initialValueIls;
    voucher.stripeCheckoutSessionId = checkoutSessionId;
    voucher.activatedAt = new Date().toISOString();
    return voucher;
  }
  const { data, error } = await requireSupabaseAdmin()
    .from('gift_vouchers')
    .update({
      payment_status: 'paid',
      current_balance_ils: voucher.initialValueIls,
      stripe_checkout_session_id: checkoutSessionId,
      activated_at: new Date().toISOString(),
    })
    .eq('id', id)
    .eq('payment_status', 'pending')
    .select('*')
    .maybeSingle();
  assertPersistentWrite(error);
  return data ? toVoucher(data as DatabaseRow) : undefined;
}

export async function cancelPendingVoucherOp(
  getMemory: () => Promise<VoucherInquiryMemory>,
  id: string
): Promise<void> {
  if (!isPersistentStore()) {
    const voucher = (await getMemory()).vouchers.find((item) => item.id === id);
    if (voucher?.paymentStatus === 'pending') voucher.paymentStatus = 'refunded';
    return;
  }
  const { error } = await requireSupabaseAdmin()
    .from('gift_vouchers')
    .update({ payment_status: 'refunded' })
    .eq('id', id)
    .eq('payment_status', 'pending');
  assertPersistentWrite(error);
}

export async function redeemVoucherOp(
  getMemory: () => Promise<VoucherInquiryMemory>,
  code: string,
  amountToDeduct: number
): Promise<{ success: boolean; newBalance: number; message: string }> {
  if (!Number.isFinite(amountToDeduct) || amountToDeduct <= 0) {
    return { success: false, newBalance: 0, message: 'Voucher deduction must be a positive amount.' };
  }
  if (!isPersistentStore()) {
    const voucher = await getVoucherByCodeOp(getMemory, code);
    const balanceAgorot = voucher ? Math.round(voucher.currentBalanceIls * 100) : 0;
    const deductionAgorot = Math.round(amountToDeduct * 100);
    const expired = voucher ? Date.parse(voucher.expiryDate) < Date.now() : false;
    if (!voucher || voucher.paymentStatus !== 'paid' || voucher.isRedeemed || expired || balanceAgorot < deductionAgorot) {
      return { success: false, newBalance: 0, message: 'Voucher cannot cover this purchase.' };
    }
    voucher.currentBalanceIls = (balanceAgorot - deductionAgorot) / 100;
    voucher.isRedeemed = balanceAgorot === deductionAgorot;
    return { success: true, newBalance: voucher.currentBalanceIls, message: 'Voucher redeemed.' };
  }
  const { data, error } = await requireSupabaseAdmin().rpc('redeem_gift_voucher', {
    p_code: code.trim().toUpperCase(),
    p_amount: amountToDeduct,
  });
  assertPersistentWrite(error);
  const row = Array.isArray(data) ? data[0] : data;
  if (!row) return { success: false, newBalance: 0, message: 'Voucher cannot cover this purchase.' };
  const voucher = toVoucher(row as DatabaseRow);
  return { success: true, newBalance: voucher.currentBalanceIls, message: 'Voucher redeemed.' };
}

export async function getCorporateInquiriesOp(
  getMemory: () => Promise<VoucherInquiryMemory>
): Promise<CorporateInquiry[]> {
  if (!isPersistentStore()) return (await getMemory()).inquiries;
  const { data, error } = await requireSupabaseAdmin()
    .from('corporate_inquiries')
    .select('*')
    .order('created_at', { ascending: false });
  assertPersistentWrite(error);
  return (data as DatabaseRow[]).map(toCorporateInquiry);
}

export async function createCorporateInquiryOp(
  getMemory: () => Promise<VoucherInquiryMemory>,
  data: Omit<CorporateInquiry, 'id' | 'createdAt' | 'status'>
): Promise<CorporateInquiry> {
  const inquiry: CorporateInquiry = { ...data, id: crypto.randomUUID(), status: 'new', createdAt: new Date().toISOString() };
  if (!isPersistentStore()) {
    (await getMemory()).inquiries.unshift(inquiry);
    return inquiry;
  }
  const { data: inserted, error } = await requireSupabaseAdmin()
    .from('corporate_inquiries')
    .insert({
      company_name: inquiry.companyName,
      contact_name: inquiry.contactName,
      email: inquiry.email,
      phone: inquiry.phone,
      team_size: inquiry.teamSize,
      target_date: inquiry.targetDate || null,
      primary_goal: inquiry.primaryGoal,
      message: inquiry.message || null,
    })
    .select('*')
    .single();
  assertPersistentWrite(error);
  return toCorporateInquiry(inserted as DatabaseRow);
}

export async function updateInquiryStatusOp(
  getMemory: () => Promise<VoucherInquiryMemory>,
  id: string,
  status: CorporateInquiry['status']
): Promise<CorporateInquiry | undefined> {
  if (!isPersistentStore()) {
    const inquiry = (await getMemory()).inquiries.find((item) => item.id === id);
    if (inquiry) inquiry.status = status;
    return inquiry;
  }
  const { data, error } = await requireSupabaseAdmin()
    .from('corporate_inquiries')
    .update({ status })
    .eq('id', id)
    .select('*')
    .maybeSingle();
  assertPersistentWrite(error);
  return data ? toCorporateInquiry(data as DatabaseRow) : undefined;
}

export async function getGroundSchoolInquiriesOp(
  getMemory: () => Promise<VoucherInquiryMemory>
): Promise<GroundSchoolInquiry[]> {
  if (!isPersistentStore()) return (await getMemory()).groundSchoolInquiries;
  const { data, error } = await requireSupabaseAdmin()
    .from('ground_school_inquiries')
    .select('*')
    .order('created_at', { ascending: false });
  assertPersistentWrite(error);
  return (data as DatabaseRow[]).map(toGroundSchoolInquiry);
}

export async function createGroundSchoolInquiryOp(
  getMemory: () => Promise<VoucherInquiryMemory>,
  data: Omit<GroundSchoolInquiry, 'id' | 'createdAt' | 'consentAt' | 'status'>
): Promise<GroundSchoolInquiry> {
  const now = new Date().toISOString();
  const inquiry: GroundSchoolInquiry = { ...data, id: crypto.randomUUID(), consentAt: now, status: 'new', createdAt: now };
  if (!isPersistentStore()) {
    (await getMemory()).groundSchoolInquiries.unshift(inquiry);
    return inquiry;
  }
  const { data: inserted, error } = await requireSupabaseAdmin()
    .from('ground_school_inquiries')
    .insert({
      full_name: inquiry.fullName,
      email: inquiry.email,
      phone: inquiry.phone,
      pathway: inquiry.pathway,
      modality: inquiry.modality,
      focus_topics: inquiry.focusTopics || null,
      consent_at: inquiry.consentAt,
    })
    .select('*')
    .single();
  assertPersistentWrite(error);
  return toGroundSchoolInquiry(inserted as DatabaseRow);
}

export async function updateGroundSchoolInquiryStatusOp(
  getMemory: () => Promise<VoucherInquiryMemory>,
  id: string,
  status: GroundSchoolInquiry['status']
): Promise<GroundSchoolInquiry | undefined> {
  if (!isPersistentStore()) {
    const inquiry = (await getMemory()).groundSchoolInquiries.find((item) => item.id === id);
    if (inquiry) inquiry.status = status;
    return inquiry;
  }
  const { data, error } = await requireSupabaseAdmin()
    .from('ground_school_inquiries')
    .update({ status })
    .eq('id', id)
    .select('*')
    .maybeSingle();
  assertPersistentWrite(error);
  return data ? toGroundSchoolInquiry(data as DatabaseRow) : undefined;
}
