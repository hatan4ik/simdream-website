'use client';

import { useId, useState, type FormEvent } from 'react';
import Link from 'next/link';
import { CheckCircle2, CircleAlert, Send } from 'lucide-react';
import { useLocalizedInternalHref } from '@/components/layout/navbar/use-localized-internal-href';
import { Badge } from '@/components/ui/Badge';
import { BidiText } from '@/components/ui/BidiText';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { HoneypotField } from '@/components/ui/HoneypotField';
import { useCustomerContactSeed } from '@/lib/customer/customer-draft';
import type { GroundSchoolCopy } from '@/lib/ground-school/copy/types';
import { useLanguage } from '@/lib/i18n/language-context';
import { HONEYPOT_FIELD } from '@/lib/security/honeypot';
import type { GroundSchoolModality, GroundSchoolPathway } from '@/types';

interface GroundSchoolInquiryCardProps {
  copy: GroundSchoolCopy;
}

interface InquiryFormState {
  fullName: string;
  email: string;
  phone: string;
  pathway: GroundSchoolPathway;
  modality: GroundSchoolModality;
  focusTopics: string;
  consent: boolean;
}

const initialInquiryState: InquiryFormState = {
  fullName: '',
  email: '',
  phone: '',
  pathway: 'faa',
  modality: 'hybrid',
  focusTopics: '',
  consent: false,
};

export function GroundSchoolInquiryCard({ copy }: GroundSchoolInquiryCardProps) {
  const { isRTL, t } = useLanguage();
  const localHref = useLocalizedInternalHref();
  const fieldId = useId();
  const [form, setForm] = useState<InquiryFormState>(initialInquiryState);
  const [honeypot, setHoneypot] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');

  const { updateCustomerDraft } = useCustomerContactSeed((contact) => {
    setForm((current) => ({
      ...current,
      fullName: current.fullName || contact.fullName,
      email: current.email || contact.email,
      phone: current.phone || contact.phone,
    }));
  });

  const update = <Key extends keyof InquiryFormState>(key: Key, value: InquiryFormState[Key]) => {
    setForm((current) => ({ ...current, [key]: value }));
    if (key === 'fullName' || key === 'email' || key === 'phone') {
      updateCustomerDraft({ [key]: String(value) });
    }
  };

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setIsSubmitting(true);
    setErrorMessage('');

    try {
      const response = await fetch('/api/ground-school/inquiries', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...form,
          focusTopics: form.focusTopics.trim() || undefined,
          ...(honeypot ? { [HONEYPOT_FIELD]: honeypot } : {}),
        }),
      });
      if (!response.ok) {
        const responseBody = (await response.json().catch(() => null)) as { error?: string } | null;
        throw new Error(responseBody?.error || copy.formError);
      }
      setSubmitted(true);
      setForm(initialInquiryState);
      setHoneypot('');
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : copy.formError);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Card id="enrollment" borderAccent="sky" className="scroll-mt-28 flex min-w-0 flex-col gap-6 p-5 sm:p-8">
      <div className="space-y-3">
        <Badge variant="sky">{copy.requestBadge}</Badge>
        <h2 id="ground-school-request" className="text-pretty text-2xl font-bold tracking-tight text-white sm:text-3xl">
          {copy.requestTitle}
        </h2>
        <p className="text-sm leading-7 text-slate-300">
          <BidiText text={copy.requestDescription} />
        </p>
      </div>

      {submitted ? (
        <div
          role="status"
          aria-live="polite"
          className="flex min-h-80 flex-col items-center justify-center rounded-2xl border border-emerald-500/30 bg-emerald-950/20 p-8 text-center"
        >
          <CheckCircle2 className="h-12 w-12 text-emerald-400" aria-hidden="true" />
          <h3 className="mt-4 text-2xl font-bold text-white">{copy.formSuccessTitle}</h3>
          <p className="mt-3 max-w-md leading-7 text-slate-300">{copy.formSuccessDescription}</p>
        </div>
      ) : (
        <form onSubmit={submit} className="min-w-0 space-y-4" aria-describedby={`${fieldId}-privacy`}>
          <div className="grid min-w-0 gap-4 sm:grid-cols-2">
            <label className="grid min-w-0 gap-1.5 text-sm font-medium text-slate-100" htmlFor={`${fieldId}-name`}>
              {copy.formName}
              <input
                id={`${fieldId}-name`}
                name="fullName"
                value={form.fullName}
                onChange={(event) => update('fullName', event.target.value)}
                autoComplete="name"
                required
                maxLength={120}
                className="min-h-12 w-full min-w-0 rounded-xl border border-slate-700 bg-slate-950 px-3 text-base text-white outline-none transition-colors focus:border-sky-400 focus:ring-2 focus:ring-sky-400/30"
              />
            </label>
            <label className="grid min-w-0 gap-1.5 text-sm font-medium text-slate-100" htmlFor={`${fieldId}-email`}>
              {copy.formEmail}
              <input
                id={`${fieldId}-email`}
                name="email"
                type="email"
                value={form.email}
                onChange={(event) => update('email', event.target.value)}
                autoComplete="email"
                required
                maxLength={254}
                dir="ltr"
                className="min-h-12 w-full min-w-0 rounded-xl border border-slate-700 bg-slate-950 px-3 text-base text-white outline-none transition-colors focus:border-sky-400 focus:ring-2 focus:ring-sky-400/30"
              />
            </label>
          </div>

          <label className="grid min-w-0 gap-1.5 text-sm font-medium text-slate-100" htmlFor={`${fieldId}-phone`}>
            {copy.formPhone}
            <input
              id={`${fieldId}-phone`}
              name="phone"
              type="tel"
              value={form.phone}
              onChange={(event) => update('phone', event.target.value)}
              autoComplete="tel"
              required
              minLength={6}
              maxLength={32}
              dir="ltr"
              placeholder="+972-50-000-0000"
              className="min-h-12 w-full min-w-0 rounded-xl border border-slate-700 bg-slate-950 px-3 text-base text-white outline-none transition-colors placeholder:text-slate-500 focus:border-sky-400 focus:ring-2 focus:ring-sky-400/30"
            />
          </label>

          <div className="grid min-w-0 gap-4 sm:grid-cols-2">
            <label className="grid min-w-0 gap-1.5 text-sm font-medium text-slate-100" htmlFor={`${fieldId}-pathway`}>
              {copy.formPathway}
              <select
                id={`${fieldId}-pathway`}
                name="pathway"
                value={form.pathway}
                onChange={(event) => update('pathway', event.target.value as GroundSchoolPathway)}
                className="min-h-12 w-full min-w-0 rounded-xl border border-slate-700 bg-slate-950 px-3 text-base text-white outline-none transition-colors focus:border-sky-400 focus:ring-2 focus:ring-sky-400/30"
              >
                {(Object.keys(copy.pathwayOptions) as GroundSchoolPathway[]).map((pathway) => (
                  <option key={pathway} value={pathway}>
                    {copy.pathwayOptions[pathway]}
                  </option>
                ))}
              </select>
            </label>
            <label className="grid min-w-0 gap-1.5 text-sm font-medium text-slate-100" htmlFor={`${fieldId}-modality`}>
              {copy.formModality}
              <select
                id={`${fieldId}-modality`}
                name="modality"
                value={form.modality}
                onChange={(event) => update('modality', event.target.value as GroundSchoolModality)}
                className="min-h-12 w-full min-w-0 rounded-xl border border-slate-700 bg-slate-950 px-3 text-base text-white outline-none transition-colors focus:border-sky-400 focus:ring-2 focus:ring-sky-400/30"
              >
                {(Object.keys(copy.modalityOptions) as GroundSchoolModality[]).map((modality) => (
                  <option key={modality} value={modality}>
                    {copy.modalityOptions[modality]}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <label className="grid min-w-0 gap-1.5 text-sm font-medium text-slate-100" htmlFor={`${fieldId}-focus`}>
            {copy.formFocus}
            <textarea
              id={`${fieldId}-focus`}
              name="focusTopics"
              value={form.focusTopics}
              onChange={(event) => update('focusTopics', event.target.value)}
              maxLength={2_000}
              rows={4}
              placeholder={copy.formFocusPlaceholder}
              className="w-full min-w-0 rounded-xl border border-slate-700 bg-slate-950 px-3 py-2.5 text-base text-white outline-none transition-colors placeholder:text-slate-500 focus:border-sky-400 focus:ring-2 focus:ring-sky-400/30"
            />
          </label>

          <div className="flex items-start gap-3">
            <input
              id={`${fieldId}-consent`}
              name="consent"
              type="checkbox"
              checked={form.consent}
              onChange={(event) => update('consent', event.target.checked)}
              required
              className="mt-1 h-5 w-5 shrink-0 rounded border-slate-600 bg-slate-950 text-sky-500 focus:ring-2 focus:ring-sky-400"
            />
            <label htmlFor={`${fieldId}-consent`} className="text-sm leading-6 text-slate-300">
              {copy.formConsent}
            </label>
          </div>

          <p id={`${fieldId}-privacy`} className="text-sm text-slate-400">
            <Link href={localHref('/privacy-policy')} className="text-sky-400 underline underline-offset-4 hover:text-sky-300">
              {t.footer.privacyPolicy}
            </Link>
          </p>

          <HoneypotField label={copy.formFocus} value={honeypot} onChange={setHoneypot} />

          {errorMessage && (
            <p role="alert" className="flex gap-2 rounded-xl border border-red-500/30 bg-red-950/20 p-3 text-sm text-red-100">
              <CircleAlert className="h-5 w-5 shrink-0" aria-hidden="true" />
              <span>{errorMessage}</span>
            </p>
          )}

          <Button type="submit" variant="secondary" size="lg" isLoading={isSubmitting} className="w-full" disabled={!form.consent}>
            <Send className={`h-4 w-4 ${isRTL ? 'rotate-180' : ''}`} aria-hidden="true" />
            {isSubmitting ? copy.formSubmitting : copy.formSubmit}
          </Button>
        </form>
      )}
    </Card>
  );
}
