'use client';

import React, { useState } from 'react';
import { Gift, ShieldCheck, Mail, User, CreditCard, Printer } from 'lucide-react';
import type { SimulatorPackage } from '@/types';
import { ConsentBlock } from '@/components/booking/ConsentBlock';
import { PackageInclusionsDialog } from '@/components/scheduler/PackageInclusionsDialog';
import { VoucherSenderFields } from '@/components/vouchers/VoucherSenderFields';
import { VoucherBalanceCheckDrawer } from '@/components/vouchers/VoucherBalanceCheckDrawer';
import { VoucherFormatSwitcher } from '@/components/vouchers/VoucherFormatSwitcher';
import { VoucherValueStep } from '@/components/vouchers/VoucherValueStep';
import { VoucherLivePreview } from '@/components/vouchers/VoucherLivePreview';
import { VoucherReturnBanner } from '@/components/vouchers/VoucherReturnBanner';
import { useVoucherCheckout } from '@/components/vouchers/use-voucher-checkout';
import { Button } from '@/components/ui/Button';
import { FaqAccordion } from '@/components/ui/FaqAccordion';
import { RelatedGuidesSection } from '@/components/seo/RelatedGuidesSection';
import { giftCertificateAmount } from '@/lib/catalog/gift-voucher-packages';
import { FACILITY_INFO } from '@/lib/config/facility-info';
import type { BookingSchedulerNamespaceCopy } from '@/lib/i18n/booking-scheduler-meta';
import { useLanguage } from '@/lib/i18n/language-context';
import type { Language } from '@/lib/i18n/languages';
import { localizeInternalHref } from '@/lib/i18n/locale-routing';
import { useBookingSchedulerCopy } from '@/lib/i18n/use-booking-scheduler-copy';
import { useNamespaceCopy } from '@/lib/i18n/use-namespace-copy';
import type { ConsentCopy } from '@/lib/legal/consent-copy-he';
import { PAGE_FAQS_COPY_HE } from '@/lib/seo/page-faqs/he';
import type { PageFaqsNamespaceCopy } from '@/lib/seo/page-faqs/types';
import type { RelatedGuideCard } from '@/lib/seo/related-guides';
import { PAGE_SEO_PATHS } from '@/lib/seo/seo-config';
import { siteUrl } from '@/lib/seo/site-routes';

interface GiftVouchersViewProps {
  initialLanguage?: Language;
  initialPageFaqs?: PageFaqsNamespaceCopy;
  initialConsentCopy?: ConsentCopy;
  initialSchedulerCopy?: BookingSchedulerNamespaceCopy;
  relatedGuides?: readonly RelatedGuideCard[];
}

export function GiftVouchersView({ initialLanguage, initialPageFaqs, initialConsentCopy, initialSchedulerCopy, relatedGuides }: GiftVouchersViewProps) {
  const { language } = useLanguage();
  const pageFaqs = useNamespaceCopy(
    'page-faqs',
    initialPageFaqs ? (initialLanguage ?? 'he') : 'he',
    initialPageFaqs ?? PAGE_FAQS_COPY_HE
  );
  const faqSection = pageFaqs.vouchers;
  const canonicalUrl = siteUrl(
    FACILITY_INFO.primaryDomain,
    localizeInternalHref(PAGE_SEO_PATHS.vouchers, language)
  );

  const {
    t, isRTL, voucherTiers, giftMode, selectedCertificateAmount, selectedGiftCardAmount,
    deliveryMethod, setDeliveryMethod, certificateDesignId, hidePrice, setHidePrice, giftCardDesignId,
    recipientName, setRecipientName, recipientEmail, setRecipientEmail,
    senderName, setSenderName, senderEmail, setSenderEmail, senderPhone, setSenderPhone,
    personalMessage, setPersonalMessage, updateCustomerDraft,
    isSubmitting, checkoutError, returnBanner, syncAriaInvalid, activeAmount, activeTierObj,
    isCardMode, checkoutAmount, detailsTitle, detailsSubtitle,
    selectCertificateFormat, selectGiftCardFormat, handleSelectCertificateTier,
    handleSelectCertificateDesign, handleSelectCardPreset, handleSelectGiftCardDesign,
    consent, handlePurchase,
  } = useVoucherCheckout();

  const { blueprint: bpCopy } = useBookingSchedulerCopy(initialLanguage, initialSchedulerCopy);
  const [infoPackage, setInfoPackage] = useState<SimulatorPackage | null>(null);
  const formBlockSpan = isCardMode ? 'lg:col-span-7 lg:mt-8' : 'lg:col-span-12 lg:mt-8 max-w-[56rem] mx-auto w-full';

  return (
    <div className="min-h-dvh bg-slate-950 pt-12 pb-24">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Header */}
        <div className="text-center max-w-3xl mx-auto mb-10">
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-amber-500/10 border border-amber-500/30 text-amber-400 text-xs font-mono mb-4">
            <Gift className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{t.vouchers.giftTeaserBadge}</span>
          </div>
          <h1 className="text-3xl sm:text-5xl font-bold text-white tracking-tight mb-4">
            {t.vouchers.giftTeaserTitle}
          </h1>
          <p className="text-slate-400 text-base sm:text-lg leading-relaxed">
            {t.vouchers.giftTeaserDesc}
          </p>
        </div>

        {/* Post-Checkout Return Status Banner */}
        <VoucherReturnBanner
          returnBanner={returnBanner}
          purchaseSuccessTitle={t.vouchers.purchaseSuccessTitle}
          purchaseSuccessDesc={t.vouchers.purchaseSuccessDesc}
          purchaseCancelledTitle={t.vouchers.purchaseCancelledTitle}
          purchaseCancelledDesc={t.vouchers.purchaseCancelledDesc}
        />

        {/* SMM Gift Format Switcher: Flight Gift Certificate vs Flexible Monetary Gift Card */}
        <VoucherFormatSwitcher
          giftMode={giftMode}
          onSelectCertificate={selectCertificateFormat}
          onSelectCard={selectGiftCardFormat}
        />

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-start">
          {/* Left Column: Customization Form */}
          <form onSubmit={handlePurchase} className="grid grid-cols-1 gap-y-8 lg:col-span-12 lg:grid-cols-12 lg:items-start lg:gap-x-12 lg:gap-y-0">
            <VoucherValueStep
              isCardMode={isCardMode}
              giftMode={giftMode}
              selectedGiftCardAmount={selectedGiftCardAmount}
              selectedCertificateAmount={selectedCertificateAmount}
              voucherTiers={voucherTiers}
              onSelectCardPreset={handleSelectCardPreset}
              onSelectCertificateTier={handleSelectCertificateTier}
              onOpenTierInfo={setInfoPackage}
              whatIncludedLabel={bpCopy.whatIncludedBtn}
            />

            <VoucherLivePreview
              giftMode={giftMode}
              activeAmount={activeAmount}
              activeTierObj={activeTierObj}
              certificateDesignId={certificateDesignId}
              onSelectCertificateDesign={handleSelectCertificateDesign}
              hidePrice={hidePrice}
              onToggleHidePrice={setHidePrice}
              giftCardDesignId={giftCardDesignId}
              onSelectGiftCardDesign={handleSelectGiftCardDesign}
              recipientName={recipientName}
              senderName={senderName}
              personalMessage={personalMessage}
            />

            {/* Step 2: Personalize Details (Gift Cards carry their own title and subtitle) */}
            <div
              data-voucher-section="details"
              className={`${formBlockSpan} bg-slate-900/70 border border-slate-800 rounded-2xl p-6 sm:p-8 space-y-5`}
            >
              <div className="flex items-center gap-3 mb-2">
                <div data-voucher-step-badge className="w-8 h-8 shrink-0 rounded-lg bg-sky-500/10 border border-sky-500/30 flex items-center justify-center text-sky-400 font-bold text-sm">
                  2
                </div>
                <div className="min-w-0">
                  <h2 className="text-lg font-bold text-white">{detailsTitle}</h2>
                  <p className="text-xs text-slate-400">{detailsSubtitle}</p>
                </div>
              </div>

              {/* Delivery Method Cards */}
              <div>
                <p className="text-xs font-medium text-slate-300 mb-2">{t.vouchers.deliveryModeLabel}</p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={() => setDeliveryMethod('direct')}
                    aria-pressed={deliveryMethod === 'direct'}
                    className={`p-3.5 rounded-xl border text-start transition-colors ${
                      deliveryMethod === 'direct'
                        ? 'bg-sky-500/15 border-sky-500 text-white'
                        : 'bg-slate-950/60 border-slate-800 text-slate-300 hover:border-slate-700'
                    }`}
                  >
                    <span className="flex items-center gap-2 font-bold text-xs mb-1">
                      <Mail className="w-3.5 h-3.5 text-sky-400 shrink-0" aria-hidden="true" />
                      <span>{t.vouchers.deliveryDirectTitle}</span>
                    </span>
                    <span className="block text-xs leading-relaxed text-slate-400">{t.vouchers.deliveryDirectDesc}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setDeliveryMethod('print')}
                    aria-pressed={deliveryMethod === 'print'}
                    className={`p-3.5 rounded-xl border text-start transition-colors ${
                      deliveryMethod === 'print'
                        ? 'bg-sky-500/15 border-sky-500 text-white'
                        : 'bg-slate-950/60 border-slate-800 text-slate-300 hover:border-slate-700'
                    }`}
                  >
                    <span className="flex items-center gap-2 font-bold text-xs mb-1">
                      <Printer className="w-3.5 h-3.5 text-orange-400 shrink-0" aria-hidden="true" />
                      <span>{t.vouchers.deliveryPrintTitle}</span>
                    </span>
                    <span className="block text-xs leading-relaxed text-slate-400">{t.vouchers.deliveryPrintDesc}</span>
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="voucher-recipient-name" className="block text-xs font-medium text-slate-300 mb-1.5">
                    {t.vouchers.recipientNameLabel}
                  </label>
                  <div className="relative">
                    <User className="w-4 h-4 text-slate-500 absolute start-3.5 top-1/2 -translate-y-1/2 pointer-events-none" aria-hidden="true" />
                    <input
                      id="voucher-recipient-name"
                      name="recipientName"
                      data-testid="gift-recipient-name"
                      type="text"
                      required
                      autoComplete="section-recipient name"
                      value={recipientName}
                      onChange={(e) => setRecipientName(e.target.value)}
                      onBlur={syncAriaInvalid}
                      placeholder={t.vouchers.recipientNamePlaceholder}
                      className="w-full max-sm:min-h-11 ps-10 pe-4 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-white text-base sm:text-sm focus:outline-none focus:border-sky-500"
                    />
                  </div>
                </div>
                <div>
                  <label htmlFor="voucher-recipient-email" className="block text-xs font-medium text-slate-300 mb-1.5">
                    {t.vouchers.recipientEmailLabel}
                  </label>
                  <div className="relative">
                    <Mail className="w-4 h-4 text-slate-500 absolute start-3.5 top-1/2 -translate-y-1/2 pointer-events-none" aria-hidden="true" />
                    <input
                      id="voucher-recipient-email"
                      name="recipientEmail"
                      data-testid="gift-recipient-email"
                      type="email"
                      autoComplete="section-recipient email"
                      autoCorrect="off"
                      autoCapitalize="off"
                      spellCheck={false}
                      value={recipientEmail}
                      onChange={(e) => setRecipientEmail(e.target.value)}
                      onBlur={syncAriaInvalid}
                      placeholder={t.vouchers.recipientEmailPlaceholder}
                      className="w-full max-sm:min-h-11 ps-10 pe-4 rtl:pe-10 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-white text-base sm:text-sm focus:outline-none focus:border-sky-500 text-start"
                      dir="ltr"
                    />
                  </div>
                  <p className="text-xs leading-relaxed text-slate-400 mt-1">{t.vouchers.recipientEmailHint}</p>
                </div>
              </div>

              <VoucherSenderFields
                senderName={senderName}
                onSenderNameChange={(value) => { setSenderName(value); updateCustomerDraft({ fullName: value }); }}
                senderEmail={senderEmail}
                onSenderEmailChange={(value) => { setSenderEmail(value); updateCustomerDraft({ email: value }); }}
                senderPhone={senderPhone}
                onSenderPhoneChange={(value) => { setSenderPhone(value); updateCustomerDraft({ phone: value }); }}
                onFieldBlur={syncAriaInvalid}
              />

              {/* Occasion Quick-Templates + Personal Message */}
              <div>
                <div className="mb-2.5">
                  <span className="block text-xs font-medium text-slate-400 mb-2">
                    {t.vouchers.occasionLabel}
                  </span>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => setPersonalMessage(t.vouchers.msgBirthday)}
                      className="max-sm:min-h-11 px-3 py-1.5 rounded-lg bg-slate-950 border border-slate-800 hover:border-sky-500/50 text-xs text-slate-300 transition-colors"
                    >
                      {t.vouchers.occasionBirthday}
                    </button>
                    <button
                      type="button"
                      onClick={() => setPersonalMessage(t.vouchers.msgAnniversary)}
                      className="max-sm:min-h-11 px-3 py-1.5 rounded-lg bg-slate-950 border border-slate-800 hover:border-sky-500/50 text-xs text-slate-300 transition-colors"
                    >
                      {t.vouchers.occasionAnniversary}
                    </button>
                    <button
                      type="button"
                      onClick={() => setPersonalMessage(t.vouchers.msgGraduation)}
                      className="max-sm:min-h-11 px-3 py-1.5 rounded-lg bg-slate-950 border border-slate-800 hover:border-sky-500/50 text-xs text-slate-300 transition-colors"
                    >
                      {t.vouchers.occasionGraduation}
                    </button>
                    <button
                      type="button"
                      onClick={() => setPersonalMessage(t.vouchers.msgVip)}
                      className="max-sm:min-h-11 px-3 py-1.5 rounded-lg bg-slate-950 border border-slate-800 hover:border-sky-500/50 text-xs text-slate-300 transition-colors"
                    >
                      {t.vouchers.occasionVip}
                    </button>
                  </div>
                </div>

                <label htmlFor="voucher-greeting" className="block text-xs font-medium text-slate-300 mb-1.5">
                  {t.vouchers.greetingLabel}
                </label>
                <textarea
                  id="voucher-greeting"
                  name="personalMessage"
                  rows={3}
                  maxLength={200}
                  value={personalMessage}
                  onChange={(e) => setPersonalMessage(e.target.value)}
                  className="w-full max-sm:min-h-11 px-4 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-white text-base sm:text-sm focus:outline-none focus:border-sky-500"
                />
              </div>
            </div>

            <div className={`${formBlockSpan} rounded-2xl bg-slate-900/70 border border-slate-800 p-6 sm:p-8`}>
              <ConsentBlock
                consent={consent}
                initialLanguage={initialLanguage}
                initialCopy={initialConsentCopy}
                initialOpensInNewTab={initialSchedulerCopy?.extras.opensInNewTab}
              />
            </div>

            {checkoutError && (
              <div
                role="alert"
                className={`${formBlockSpan} rounded-xl bg-red-500/10 border border-red-500/30 px-4 py-3 text-xs text-red-300 font-medium`}
              >
                {checkoutError}
              </div>
            )}

            {/* The site's primary action pill, the same component as the navbar Book button and the /book checkout. */}
            <Button type="submit" size="lg" data-testid="gift-checkout-submit" isLoading={isSubmitting} className={`w-full ${formBlockSpan}`}>
              <CreditCard className="w-5 h-5" aria-hidden="true" />
              <span>
                {isSubmitting ? (
                  t.vouchers.processing
                ) : (
                  <>
                    {t.vouchers.proceedToPayment} (<bdi dir="ltr" className="tabular-nums">{checkoutAmount}</bdi>)
                  </>
                )}
              </span>
            </Button>
            <p className={`${formBlockSpan} text-center text-xs text-slate-400 flex items-center justify-center gap-1.5`}>
              <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0" aria-hidden="true" />
              <span>{t.vouchers.securePaymentNotice}</span>
            </p>
          </form>
        </div>

        {/* Recipient Voucher Balance Check & 1-Click Redemption Drawer */}
        <VoucherBalanceCheckDrawer />

        <FaqAccordion
          groupName="gifts-faq"
          id="faq"
          titleId="gifts-faq-title"
          eyebrow={faqSection.eyebrow}
          title={faqSection.title}
          subtitle={faqSection.subtitle}
          faqs={faqSection.faqs}
          canonicalUrl={canonicalUrl}
          language={language}
          useBidiText
          sectionClassName="mt-16 scroll-mt-28 max-w-3xl mx-auto space-y-8 pt-4"
        />
        <RelatedGuidesSection guides={relatedGuides} language={language} className="mt-16" />

        {/* Mission Blueprint / What's Included Dialog triggered by each flight package's (i) button */}
        {infoPackage && (
          <PackageInclusionsDialog
            pkg={infoPackage}
            copy={bpCopy}
            isRTL={isRTL}
            onClose={() => setInfoPackage(null)}
            onSelect={(pkg) => handleSelectCertificateTier(giftCertificateAmount(pkg))}
            overlayClassName="bg-slate-950/80 backdrop-blur-md items-center justify-center p-4 px-safe-area-4 pb-safe-area-4 animate-in fade-in"
            panelClassName="relative max-w-2xl w-full rounded-2xl border border-sky-500/40 bg-slate-900 shadow-2xl p-6 sm:p-8 space-y-6 max-h-[90dvh] overflow-y-auto overscroll-contain text-start"
            selectButtonClassName="w-full sm:w-auto"
          />
        )}
      </div>
    </div>
  );
}
