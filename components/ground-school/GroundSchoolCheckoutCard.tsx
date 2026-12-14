'use client';

import { useId, useState, type FormEvent } from 'react';
import { CircleAlert, CreditCard, Lock } from 'lucide-react';
import { ConsentBlock } from '@/components/booking/ConsentBlock';
import { useBookingConsent } from '@/components/booking/hooks';
import { Badge } from '@/components/ui/Badge';
import { BidiText } from '@/components/ui/BidiText';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { IntlText } from '@/components/ui/IntlText';
import { useCustomerContactSeed } from '@/lib/customer/customer-draft';
import type { GroundSchoolCopy } from '@/lib/ground-school/copy/types';
import type { Language } from '@/lib/i18n/languages';
import { CONSENT_VERSION, LEGAL_DOCUMENT_VERSION } from '@/lib/legal/versions';
import type { GroundSchoolModality, GroundSchoolPathway } from '@/types';
import { formatGroundSchoolTuition } from './format-tuition';

interface GroundSchoolCheckoutCardProps {
  copy: GroundSchoolCopy;
  language: Language;
}

interface CheckoutFormState {
  fullName: string;
  email: string;
  phone: string;
  pathway: GroundSchoolPathway;
  modality: GroundSchoolModality;
}

const initialCheckoutState: CheckoutFormState = {
  fullName: '',
  email: '',
  phone: '',
  pathway: 'faa',
  modality: 'hybrid',
};

export function GroundSchoolCheckoutCard({ copy, language }: GroundSchoolCheckoutCardProps) {
  const fieldId = useId();
  const consent = useBookingConsent();
  const [form, setForm] = useState<CheckoutFormState>(initialCheckoutState);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isRedirecting, setIsRedirecting] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');

  const { updateCustomerDraft } = useCustomerContactSeed((contact) => {
    setForm((current) => ({
      ...current,
      fullName: current.fullName || contact.fullName,
      email: current.email || contact.email,
      phone: current.phone || contact.phone,
    }));
  });

  const update = <Key extends keyof CheckoutFormState>(key: Key, value: CheckoutFormState[Key]) => {
    setForm((current) => ({ ...current, [key]: value }));
    if (key === 'fullName' || key === 'email' || key === 'phone') {
      updateCustomerDraft({ [key]: String(value) });
    }
  };

  const submitCheckout = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setErrorMessage('');
    const consentError = consent.validate(true);
    if (consentError) {
      setErrorMessage(consentError);
      return;
    }

    setIsSubmitting(true);
    try {
      const response = await fetch('/api/ground-school/checkout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...form,
          consent: {
            rulesAccepted: true,
            legalVersion: LEGAL_DOCUMENT_VERSION,
            consentVersion: CONSENT_VERSION,
            language,
            acceptedAt: new Date().toISOString(),
          },
        }),
      });
      const payload = (await response.json().catch(() => null)) as { url?: string; error?: string } | null;
      if (!response.ok || !payload?.url) {
        throw new Error(payload?.error || copy.checkoutError);
      }
      setIsRedirecting(true);
      window.location.assign(payload.url);
    } catch (error) {
      setIsRedirecting(false);
      setErrorMessage(error instanceof Error ? error.message : copy.checkoutError);
    } finally {
      setIsSubmitting(false);
    }
  };

  const formattedTuition = formatGroundSchoolTuition(language);

  return (
    <Card
      id="register-checkout"
      borderAccent="emerald"
      className="scroll-mt-28 flex min-w-0 flex-col gap-6 p-5 sm:p-8"
    >
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Badge variant="emerald">{copy.checkoutBadge}</Badge>
          <div className="rounded-xl border border-emerald-500/30 bg-emerald-950/20 px-3.5 py-1.5">
            <span className="sr-only">{copy.tuitionLabel}: </span>
            <bdi dir="ltr" className="text-xl font-bold text-white">
              <IntlText>{formattedTuition}</IntlText>
            </bdi>
          </div>
        </div>
        <h2 id="ground-school-checkout" className="text-pretty text-2xl font-bold tracking-tight text-white sm:text-3xl">
          {copy.checkoutTitle}
        </h2>
        <p className="text-sm leading-7 text-slate-300">
          <BidiText text={copy.checkoutSubtitle} />
        </p>
        <p className="text-xs leading-6 text-slate-400">
          <BidiText text={copy.tuitionDetail} />
        </p>
      </div>

      <form onSubmit={submitCheckout} className="min-w-0 space-y-4">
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

        <div className="rounded-2xl border border-slate-800 bg-slate-900/50 p-4">
          <ConsentBlock consent={consent} />
        </div>

        {errorMessage && (
          <p role="alert" className="flex gap-2 rounded-xl border border-red-500/30 bg-red-950/20 p-3 text-sm text-red-100">
            <CircleAlert className="h-5 w-5 shrink-0" aria-hidden="true" />
            <span>{errorMessage}</span>
          </p>
        )}

        <Button
          type="submit"
          variant="primary"
          size="lg"
          isLoading={isSubmitting || isRedirecting}
          disabled={!consent.checked || isSubmitting || isRedirecting}
          className="w-full"
        >
          {isRedirecting ? <Lock className="h-4 w-4" aria-hidden="true" /> : <CreditCard className="h-4 w-4" aria-hidden="true" />}
          {isRedirecting ? copy.checkoutRedirecting : isSubmitting ? copy.checkoutSubmitting : copy.checkoutSubmit}
        </Button>
      </form>
    </Card>
  );
}
