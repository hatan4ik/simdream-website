'use client';

import React, { useState } from 'react';
import { ArrowDown, Gift, ShieldCheck, CreditCard } from 'lucide-react';
import type { SimulatorPackage } from '@/types';
import { ConsentBlock } from '@/components/booking/ConsentBlock';
import { PackageInclusionsDialog } from '@/components/scheduler/PackageInclusionsDialog';
import { VoucherDeliverySection } from '@/components/vouchers/VoucherDeliverySection';
import { VoucherSenderFields } from '@/components/vouchers/VoucherSenderFields';
import { VoucherBalanceCheckDrawer, OPEN_VOUCHER_BALANCE_EVENT } from '@/components/vouchers/VoucherBalanceCheckDrawer';
import { VOUCHER_BALANCE_JUMP_COPY } from '@/components/vouchers/voucher-balance-jump-copy';
import { VoucherFormatSwitcher } from '@/components/vouchers/VoucherFormatSwitcher';
import { VoucherValueStep } from '@/components/vouchers/VoucherValueStep';
import { VoucherLivePreview } from '@/components/vouchers/VoucherLivePreview';
import { VoucherReturnBanner } from '@/components/vouchers/VoucherReturnBanner';
import { useVoucherCheckout } from '@/components/vouchers/use-voucher-checkout';
import { Button, buttonClassName } from '@/components/ui/Button';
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
    recipientEmailError, handleRecipientEmailBlur,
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
          <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
            <a
              href="#gift-details"
              data-testid="gift-hero-jump-cta"
              data-ui-control="button"
              data-button-variant="primary"
              className={buttonClassName('primary', 'md')}
            >
              <span>{detailsTitle}</span>
              <ArrowDown className="w-4 h-4 shrink-0" aria-hidden="true" />
            </a>
            <button
              type="button"
              data-voucher-balance-jump
              onClick={() => {
                if (typeof window !== 'undefined') {
                  window.dispatchEvent(new CustomEvent(OPEN_VOUCHER_BALANCE_EVENT));
                }
              }}
              className="inline-flex min-h-11 items-center gap-1.5 rounded-full border border-slate-700/80 bg-slate-900/70 px-4 py-2 text-xs sm:text-sm font-medium text-sky-300 hover:border-sky-500/50 hover:text-white transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 touch-manipulation cursor-pointer"
            >
              <span>{VOUCHER_BALANCE_JUMP_COPY[language] ?? VOUCHER_BALANCE_JUMP_COPY.en}</span>
            </button>
          </div>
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

            {/* Mobile & tablet sticky summary bar keeps selected gift + jump CTA reachable while browsing */}
            <div
              data-testid="gift-sticky-bar"
              className="lg:hidden sticky bottom-safe-area-3 z-30 flex items-center justify-between gap-3 rounded-2xl border border-slate-800 bg-slate-950/95 p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] shadow-2xl backdrop-blur-md"
            >
              <div className="min-w-0">
                <p className="truncate text-xs font-semibold text-white">
                  {activeTierObj?.label ?? t.vouchers.giftTeaserBadge}
                </p>
                <bdi dir="ltr" className="text-sm font-mono font-bold tabular-nums text-sky-400">
                  {checkoutAmount}
                </bdi>
              </div>
              <a
                href="#gift-details"
                data-ui-control="button"
                data-button-variant="primary"
                className={buttonClassName('primary', 'sm', 'shrink-0')}
              >
                <span>{detailsTitle}</span>
                <ArrowDown className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              </a>
            </div>

            {/* Step 2: Personalize Details (Gift Cards carry their own title and subtitle) */}
            <div
              id="gift-details"
              data-voucher-section="details"
              className={`${formBlockSpan} scroll-mt-28 bg-slate-900/70 border border-slate-800 rounded-2xl p-6 sm:p-8 space-y-5`}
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

              <VoucherDeliverySection
                deliveryMethod={deliveryMethod}
                onSelectDeliveryMethod={setDeliveryMethod}
                recipientName={recipientName}
                onRecipientNameChange={setRecipientName}
                recipientEmail={recipientEmail}
                onRecipientEmailChange={setRecipientEmail}
                recipientEmailError={recipientEmailError}
                onRecipientEmailBlur={handleRecipientEmailBlur}
                senderEmail={senderEmail}
                onFieldBlur={syncAriaInvalid}
              />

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
                  className="w-full max-sm:min-h-11 px-4 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-white text-base focus:outline-none focus:border-sky-500"
                />
              </div>
            </div>

            <div className={`${formBlockSpan} rounded-2xl bg-slate-900/70 border border-slate-800 p-6 sm:p-8`}>
              <ConsentBlock
                variant="gift"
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
