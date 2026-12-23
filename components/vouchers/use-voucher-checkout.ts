'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import type { SimulatorPackage } from '@/types';
import { useBookingConsent } from '@/components/booking/hooks';
import { CONSENT_VERSION, LEGAL_DOCUMENT_VERSION } from '@/lib/legal/versions';
import { formatCurrency } from '@/lib/utils';
import { useBfcacheReset } from '@/lib/ui/use-bfcache-reset';
import { useLanguage } from '@/lib/i18n/language-context';
import { useCustomerContactSeed } from '@/lib/customer/customer-draft';
import {
  DEFAULT_GIFT_CERTIFICATE_AMOUNT,
  giftCertificateAmount,
  orderGiftCertificatePackages,
  type GiftCertificatePackageId,
} from '@/lib/catalog/gift-voucher-packages';
import {
  DEFAULT_CERTIFICATE_DESIGN_ID,
  DEFAULT_GIFT_CARD_DESIGN_ID,
  GIFT_CARD_DESIGNS,
  getGiftCardDesign,
  giftCardDesignForAmount,
  type GiftCardDesignId,
} from '@/lib/catalog/gift-card-designs';
import {
  VOUCHER_DELIVERY_COPY,
  validateVoucherRecipientEmail,
  type VoucherRecipientEmailError,
} from './voucher-delivery-copy';

export type GiftFormatMode = 'certificate' | 'card';

export interface VoucherTierOption {
  amount: number;
  label: string;
  description: string;
  durationMinutes: number;
  popular: boolean;
  packageId: string;
  pkg: SimulatorPackage;
}

/**
 * A Gift Card carries an open NIS balance. Keep this intentionally separate
 * from the named flight-certificate amounts below: a buyer should never see a
 * flight package selected as the monetary-card default. Each preset is the balance of one card
 * design, so the quick-select chips, the card colours and the credit shown are one choice.
 */
export const GIFT_CARD_PRESETS = GIFT_CARD_DESIGNS.map((design) => design.amountIls);
const DEFAULT_GIFT_CARD_AMOUNT = 200;
export const POPULAR_GIFT_CARD_AMOUNT = 200;
const INITIAL_GIFT_CARD_DESIGN_ID =
  giftCardDesignForAmount(DEFAULT_GIFT_CARD_AMOUNT)?.id ?? DEFAULT_GIFT_CARD_DESIGN_ID;

/** Client state machine and checkout orchestration for `/gifts`. */
export function useVoucherCheckout() {
  const { t, language, isRTL, localizedPackages } = useLanguage();

  const voucherTiers = useMemo<VoucherTierOption[]>(() => {
    const labels: Record<GiftCertificatePackageId, string> = {
      'pkg-discovery-30': t.vouchers.tier1Label,
      'pkg-captain-60': t.vouchers.tier2Label,
      'pkg-ultimate-90': t.vouchers.tier3Label,
      'pkg-grand-120': t.vouchers.tier4Label,
    };

    return orderGiftCertificatePackages(localizedPackages).map((pkg) => ({
      amount: giftCertificateAmount(pkg),
      label: labels[pkg.id as GiftCertificatePackageId],
      description: pkg.shortDesc,
      durationMinutes: pkg.durationMinutes,
      popular: pkg.id === 'pkg-captain-60',
      packageId: pkg.id,
      pkg,
    }));
  }, [
    localizedPackages,
    t.vouchers.tier1Label,
    t.vouchers.tier2Label,
    t.vouchers.tier3Label,
    t.vouchers.tier4Label,
  ]);

  const [giftMode, setGiftMode] = useState<GiftFormatMode>('certificate');
  const [selectedCertificateAmount, setSelectedCertificateAmount] = useState<number>(
    DEFAULT_GIFT_CERTIFICATE_AMOUNT
  );
  const [deliveryMethod, setDeliveryMethodState] = useState<'direct' | 'print'>('direct');
  const [certificateDesignId, setCertificateDesignId] = useState<GiftCardDesignId>(
    DEFAULT_CERTIFICATE_DESIGN_ID
  );
  const [hidePrice, setHidePrice] = useState(false);
  const [giftCardDesignId, setGiftCardDesignId] = useState<GiftCardDesignId>(INITIAL_GIFT_CARD_DESIGN_ID);

  // Real names are the buyer's to type; the preview shows a labelled sample until they do (never a pre-filled value).
  const [recipientName, setRecipientName] = useState('');
  const [recipientEmail, setRecipientEmailState] = useState('');
  const [recipientEmailError, setRecipientEmailError] = useState<VoucherRecipientEmailError>(null);
  const [recipientEmailTouched, setRecipientEmailTouched] = useState(false);

  const setDeliveryMethod = (method: 'direct' | 'print') => {
    setDeliveryMethodState(method);
    if (method === 'print') {
      // Clear stale/malformed recipient email when switching to sender-only mode.
      setRecipientEmailState('');
      setRecipientEmailError(null);
      setRecipientEmailTouched(false);
      setCheckoutError(null);
    }
  };

  const setRecipientEmail = (value: string) => {
    setRecipientEmailState(value);
    if (recipientEmailTouched || recipientEmailError) {
      setRecipientEmailError(validateVoucherRecipientEmail(deliveryMethod, value));
    }
  };

  const handleRecipientEmailBlur = (event: React.FocusEvent<HTMLInputElement>) => {
    syncAriaInvalid(event);
    if (deliveryMethod !== 'direct') return;
    setRecipientEmailTouched(true);
    setRecipientEmailError(validateVoucherRecipientEmail('direct', event.currentTarget.value));
  };
  const [senderName, setSenderName] = useState('');
  const [senderEmail, setSenderEmail] = useState('');
  const [senderPhone, setSenderPhone] = useState('');
  const [personalMessage, setPersonalMessage] = useState(t.vouchers.defaultMessage);
  const prevDefaultRef = useRef(t.vouchers.defaultMessage);

  const { draft: customerDraft, updateCustomerDraft } = useCustomerContactSeed((contact) => {
    setSenderName((current) => current || contact.fullName);
    setSenderEmail((current) => current || contact.email);
    setSenderPhone((current) => current || contact.phone);
  });

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [checkoutError, setCheckoutError] = useState<string | null>(null);
  const [returnBanner, setReturnBanner] = useState<'processing' | 'cancelled' | null>(null);

  const rawConsent = useBookingConsent('gift');
  const consent = useMemo(
    () => ({
      ...rawConsent,
      setRules: (checked: boolean) => {
        rawConsent.setRules(checked);
        if (checked) setCheckoutError(null);
      },
    }),
    [rawConsent]
  );

  useEffect(() => {
    const previousDefault = prevDefaultRef.current;
    prevDefaultRef.current = t.vouchers.defaultMessage;
    setPersonalMessage((current) =>
      current === '' || current === previousDefault ? t.vouchers.defaultMessage : current
    );
  }, [t.vouchers.defaultMessage]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    if (params.get('purchase') === 'processing') {
      setReturnBanner('processing');
    } else if (params.get('cancelled') === 'true') {
      setReturnBanner('cancelled');
    }
  }, []);

  const syncAriaInvalid = (
    event:
      | React.FocusEvent<HTMLInputElement | HTMLTextAreaElement>
      | React.FormEvent<HTMLInputElement | HTMLTextAreaElement>
  ) => {
    const field = event.currentTarget;
    if (field.validity.valid) {
      field.removeAttribute('aria-invalid');
    } else if (event.type === 'blur' && field.value.trim() !== '') {
      field.setAttribute('aria-invalid', 'true');
    }
  };

  // A card design is sold at one balance, so the design is the Gift Card's selected amount.
  const selectedGiftCardAmount = getGiftCardDesign(giftCardDesignId).amountIls;
  // There is no custom amount: a certificate is a named package and a Gift Card is one of the preset balances.
  const activeAmount = giftMode === 'certificate' ? selectedCertificateAmount : selectedGiftCardAmount;
  const activeTierObj =
    giftMode === 'certificate' ? voucherTiers.find((tier) => tier.amount === selectedCertificateAmount) : undefined;

  const isCardMode = giftMode === 'card';
  // The he-IL currency format embeds right-to-left marks that add a stray gap inside the button label.
  const checkoutAmount = formatCurrency(activeAmount).replace(/[\u200e\u200f]/g, '');
  // The Gift Card flow has its own step copy; the certificate flow keeps the original strings.
  const detailsTitle = isCardMode ? t.vouchers.cardDetailsTitle : t.vouchers.customizeDesignTitle;
  const detailsSubtitle = isCardMode ? t.vouchers.cardDetailsSubtitle : t.vouchers.customizeDesignSubtitle;

  const selectCertificateFormat = () => setGiftMode('certificate');
  const selectGiftCardFormat = () => setGiftMode('card');

  const handleSelectCertificateTier = (amount: number) => {
    selectCertificateFormat();
    setSelectedCertificateAmount(amount);
  };

  const handleSelectCardPreset = (amount: number) => {
    selectGiftCardFormat();
    const design = giftCardDesignForAmount(amount);
    if (design) setGiftCardDesignId(design.id);
  };

  const handleSelectCertificateDesign = (designId: GiftCardDesignId) => setCertificateDesignId(designId);
  const handleSelectGiftCardDesign = (designId: GiftCardDesignId) => setGiftCardDesignId(designId);

  const inFlightRef = useRef(false);

  useBfcacheReset(() => {
    inFlightRef.current = false;
    setIsSubmitting(false);
  });

  const handlePurchase = async (e: React.FormEvent) => {
    e.preventDefault();
    if (inFlightRef.current) return;

    const emailValidation = validateVoucherRecipientEmail(deliveryMethod, recipientEmail);
    if (emailValidation) {
      setRecipientEmailTouched(true);
      setRecipientEmailError(emailValidation);
      const deliveryCopy = VOUCHER_DELIVERY_COPY[language] ?? VOUCHER_DELIVERY_COPY.en;
      setCheckoutError(
        emailValidation === 'required'
          ? deliveryCopy.recipientEmailRequiredError
          : deliveryCopy.recipientEmailInvalidError
      );
      if (typeof document !== 'undefined') {
        document.getElementById('voucher-recipient-email')?.focus();
      }
      return;
    }

    const consentError = consent.validate(true);
    if (consentError) {
      setCheckoutError(consentError);
      return;
    }

    inFlightRef.current = true;

    setIsSubmitting(true);
    setCheckoutError(null);
    try {
      const payload: Record<string, unknown> = {
        kind: 'voucher',
        deliveryMethod,
        amountIls: activeAmount,
        recipientName,
        recipientEmail: deliveryMethod === 'print' ? '' : recipientEmail.trim(),
        senderName,
        senderEmail,
        senderPhone,
        ...(/^\d{4}-\d{2}-\d{2}$/.test(customerDraft.birthDate)
          ? { senderBirthDate: customerDraft.birthDate }
          : {}),
        personalMessage,
        consent: {
          rulesAccepted: true,
          legalVersion: LEGAL_DOCUMENT_VERSION,
          consentVersion: CONSENT_VERSION,
          language,
          acceptedAt: new Date().toISOString(),
        },
      };

      if (giftMode === 'certificate' && activeTierObj) {
        payload.packageId = activeTierObj.packageId;
        payload.certificateDesignId = certificateDesignId;
        if (hidePrice) {
          payload.hidePrice = true;
        }
      }
      if (giftMode === 'card') {
        payload.giftCardDesignId = giftCardDesignId;
      }

      const res = await fetch('/api/checkout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      const data = (await res.json().catch(() => ({}))) as {
        url?: string;
        error?: string;
        code?: string;
      };
      if (!res.ok || !data.url) {
        setCheckoutError(
          data.code === 'invalid_phone'
            ? t.booking.errorValidPhoneRequired
            : data.error || t.vouchers.checkoutStartFailed
        );
        inFlightRef.current = false;
        setIsSubmitting(false);
        return;
      }
      window.location.assign(data.url);
    } catch (error: unknown) {
      // Browser fetch rejects with TypeError on a dropped connection. Give customers
      // an actionable, translated explanation instead of a browser-shaped error.
      const offline =
        error instanceof TypeError || (typeof navigator !== 'undefined' && !navigator.onLine);
      setCheckoutError(
        offline
          ? t.booking.offlineError
          : t.vouchers.checkoutStartFailed
      );
      inFlightRef.current = false;
      setIsSubmitting(false);
    }
  };

  return {
    t,
    isRTL,
    voucherTiers,
    giftMode,
    selectedCertificateAmount,
    selectedGiftCardAmount,
    deliveryMethod,
    setDeliveryMethod,
    certificateDesignId,
    hidePrice,
    setHidePrice,
    giftCardDesignId,
    recipientName,
    setRecipientName,
    recipientEmail,
    setRecipientEmail,
    recipientEmailError,
    handleRecipientEmailBlur,
    senderName,
    setSenderName,
    senderEmail,
    setSenderEmail,
    senderPhone,
    setSenderPhone,
    personalMessage,
    setPersonalMessage,
    updateCustomerDraft,
    isSubmitting,
    checkoutError,
    returnBanner,
    syncAriaInvalid,
    activeAmount,
    activeTierObj,
    isCardMode,
    checkoutAmount,
    detailsTitle,
    detailsSubtitle,
    selectCertificateFormat,
    selectGiftCardFormat,
    handleSelectCertificateTier,
    handleSelectCertificateDesign,
    handleSelectCardPreset,
    handleSelectGiftCardDesign,
    consent,
    handlePurchase,
  };
}
