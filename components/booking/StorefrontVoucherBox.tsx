'use client';

import type { BookingVoucher } from './hooks';
import { VoucherRedeem } from './VoucherRedeem';

interface StorefrontVoucherBoxProps {
  voucher?: BookingVoucher;
  voucherCode: string;
  onChangeVoucherCode: (value: string) => void;
  voucherDiscount: number;
  voucherError: string;
  voucherSuccess: string;
  isVerifyingVoucher: boolean;
  onVerifyVoucher: () => void;
  onRemoveVoucher?: () => void;
}

/** Express Shop voucher box: delegates to the shared `VoucherRedeem` component in compact mode. */
export function StorefrontVoucherBox({ voucher }: StorefrontVoucherBoxProps) {
  if (!voucher) return null;
  return (
    <VoucherRedeem
      formId="storefront"
      inputId="storefront-voucher-code"
      voucher={voucher}
      canUseWixNativeCheckout={voucher.canUseWixNativeCheckout}
      compact
    />
  );
}
