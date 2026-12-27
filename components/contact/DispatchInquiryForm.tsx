'use client';

import React from 'react';
import { CheckCircle2, Send } from 'lucide-react';
import { BidiText } from '@/components/ui/BidiText';
import { Button } from '@/components/ui/Button';
import { HoneypotField } from '@/components/ui/HoneypotField';
import { LeadFormPrivacyNotice } from '@/components/legal/LeadFormPrivacyNotice';
import { useLanguage } from '@/lib/i18n/language-context';
import type { Language } from '@/lib/i18n/languages';
import { useNamespaceCopy } from '@/lib/i18n/use-namespace-copy';
import type { ContactCopy } from '@/components/contact/contact-copy';
import { CONTACT_COPY_HE } from '@/components/contact/contact-copy-he';
import { useDispatchInquiryForm } from '@/components/contact/use-dispatch-inquiry';
import { useContactUrlPrefill } from '@/components/contact/use-contact-url-prefill';

interface DispatchInquiryFormProps {
  initialLanguage?: Language;
  initialCopy?: ContactCopy;
}

/** Direct Contact Form card rendered on `/contact`. */
export function DispatchInquiryForm({ initialLanguage, initialCopy }: DispatchInquiryFormProps = {}) {
  const { t } = useLanguage();
  const c = useNamespaceCopy(
    'contact',
    initialCopy ? (initialLanguage ?? 'he') : 'he',
    initialCopy ?? CONTACT_COPY_HE
  );
  const { formData, setFormData, updateFormData, honeypot, setHoneypot, isSubmitting, isSuccess, formError, handleSubmit } =
    useDispatchInquiryForm(t.contact.formDeliveryError);

  useContactUrlPrefill(setFormData);

  return (
    <div
      id="contact-inquiry-form"
      className="scroll-mt-24 rounded-2xl border border-slate-800 bg-slate-900/80 p-6 sm:p-8 shadow-2xl space-y-6"
    >
      <div className="space-y-1">
        <h2 id="contact-form-heading" className="text-xl font-bold text-white">
          {t.contact.messageTitle}
        </h2>
        <p className="text-xs sm:text-sm text-slate-400 leading-relaxed">
          <BidiText text={t.contact.messageSubtitle} />
        </p>
      </div>

      {isSuccess ? (
        <div
          role="status"
          aria-live="polite"
          className="p-8 rounded-xl border border-emerald-500/40 bg-emerald-950/20 text-center space-y-3"
        >
          <CheckCircle2 aria-hidden="true" className="w-10 h-10 text-emerald-400 mx-auto" />
          <h3 className="text-lg font-bold text-white">{t.contact.formSuccessTitle}</h3>
          <p className="text-xs sm:text-sm text-slate-300">
            <BidiText text={t.contact.formSuccessDesc} />
          </p>
        </div>
      ) : (
        <form onSubmit={handleSubmit} aria-labelledby="contact-form-heading" className="space-y-4 text-sm">
          <div className="space-y-1.5">
            <label htmlFor="contact-name" className="block text-xs text-slate-300 font-semibold">
              {t.contact.formName}
            </label>
            <input
              id="contact-name"
              name="name"
              data-testid="contact-name"
              type="text"
              required
              autoComplete="name"
              enterKeyHint="next"
              value={formData.name}
              onChange={(e) => updateFormData('name', e.target.value)}
              placeholder={t.contact.formNamePlaceholder}
              className="w-full min-h-11 rounded-lg bg-slate-950 border border-slate-800 px-3 py-2.5 text-base text-white focus:outline-none focus:border-sky-500"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label htmlFor="contact-email" className="block text-xs text-slate-300 font-semibold">
                {t.contact.formEmail}
              </label>
              <input
                id="contact-email"
                name="email"
                data-testid="contact-email"
                type="email"
                required
                autoComplete="email"
                autoCorrect="off"
                autoCapitalize="off"
                spellCheck={false}
                enterKeyHint="next"
                value={formData.email}
                onChange={(e) => updateFormData('email', e.target.value)}
                placeholder={t.contact.formEmailPlaceholder}
                dir="ltr"
                className="w-full min-h-11 rounded-lg bg-slate-950 border border-slate-800 px-3 py-2.5 text-base text-white focus:outline-none focus:border-sky-500 text-start"
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="contact-phone" className="block text-xs text-slate-300 font-semibold">
                {t.contact.formPhone}
              </label>
              <input
                id="contact-phone"
                name="phone"
                data-testid="contact-phone"
                type="tel"
                inputMode="tel"
                autoComplete="tel"
                enterKeyHint="next"
                value={formData.phone}
                onChange={(e) => updateFormData('phone', e.target.value)}
                placeholder="+972-54-000-0000"
                dir="ltr"
                className="w-full min-h-11 rounded-lg bg-slate-950 border border-slate-800 px-3 py-2.5 text-base text-white focus:outline-none focus:border-sky-500 text-start"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="contact-subject" className="block text-xs text-slate-300 font-semibold">
              {t.contact.formSubject}
            </label>
            <select
              id="contact-subject"
              name="subject"
              value={formData.subject}
              onChange={(e) => updateFormData('subject', e.target.value)}
              className="w-full min-h-11 rounded-lg bg-slate-950 border border-slate-800 px-3 py-2.5 text-base text-white focus:outline-none focus:border-sky-500"
            >
              <option value="General Question">{t.contact.subjectGeneral}</option>
              <option value="Pilot Assessment Screening">{t.contact.subjectTraining}</option>
              <option value="Corporate Offsite">{t.contact.subjectCorporate}</option>
              <option value="Gift Voucher Support">{t.contact.subjectVoucher}</option>
              <option value="Flight Track Enrollment">{t.contact.subjectSubscription}</option>
              <option value="World Route or Adventure Request">{t.contact.subjectRoute}</option>
              <option value="Aerophobia & CBT Consultation">{c.subjectAerophobia}</option>
            </select>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="contact-message" className="block text-xs text-slate-300 font-semibold">
              {t.contact.formMessage}
            </label>
            <textarea
              id="contact-message"
              name="message"
              data-testid="contact-message"
              rows={4}
              required
              value={formData.message}
              onChange={(e) => updateFormData('message', e.target.value)}
              placeholder={t.contact.formMessagePlaceholder}
              className="w-full rounded-lg bg-slate-950 border border-slate-800 p-3 text-base text-white focus:outline-none focus:border-sky-500"
            />
          </div>

          <HoneypotField label={t.workshops.honeypotLabel} value={honeypot} onChange={setHoneypot} />

          {formError ? (
            <p role="alert" className="rounded-lg border border-red-500/50 bg-red-950/30 p-3 text-sm text-red-100">
              {formError}
            </p>
          ) : null}

          <LeadFormPrivacyNotice />

          <Button type="submit" size="md" data-testid="contact-submit" isLoading={isSubmitting} className="w-full">
            <Send aria-hidden="true" className="w-4 h-4 rtl:rotate-180" />
            <span>{isSubmitting ? t.contact.formSending : t.contact.formSubmit}</span>
          </Button>
        </form>
      )}
    </div>
  );
}
