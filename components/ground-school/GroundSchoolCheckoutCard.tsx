'use client';

import { useEffect, useId, useRef, useState, type FormEvent } from 'react';
import { CircleAlert, CreditCard, Lock } from 'lucide-react';
import { ConsentBlock } from '@/components/booking/ConsentBlock';
import { useBookingConsent } from '@/components/booking/hooks';
import { Badge } from '@/components/ui/Badge';
import { BidiText } from '@/components/ui/BidiText';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { IntlText } from '@/components/ui/IntlText';
import { useCustomerContactSeed } from '@/lib/customer/customer-draft';
import { GROUND_SCHOOL_OFFERING_IDS } from '@/lib/ground-school/constants';
import type { GroundSchoolCopy } from '@/lib/ground-school/copy/types';
import type { Language } from '@/lib/i18n/languages';
import type { ConsentCopy } from '@/lib/legal/consent-copy-he';
import { CONSENT_VERSION, LEGAL_DOCUMENT_VERSION } from '@/lib/legal/versions';
import type { GroundSchoolOfferingId } from '@/types';
import { formatGroundSchoolTuition } from './format-tuition';
import { GroundSchoolStudentFields, type GroundSchoolStudentValues } from './GroundSchoolStudentFields';

interface GroundSchoolCheckoutCardProps {
  copy: GroundSchoolCopy;
  language: Language;
  courseId?: GroundSchoolOfferingId;
  onSelectCourse?: (courseId: GroundSchoolOfferingId) => void;
  initialLanguage?: Language;
  initialConsentCopy?: ConsentCopy;
  initialOpensInNewTab?: string;
}

const initialCheckoutState: GroundSchoolStudentValues = {
  fullName: '',
  email: '',
  phone: '',
  pathway: 'faa',
  modality: 'hybrid',
};

export function GroundSchoolCheckoutCard({
  copy,
  language,
  courseId = 'ppl',
  onSelectCourse,
  initialLanguage,
  initialConsentCopy,
  initialOpensInNewTab,
}: GroundSchoolCheckoutCardProps) {
  const fieldId = useId();
  const consent = useBookingConsent();
  const [form, setForm] = useState<GroundSchoolStudentValues>(initialCheckoutState);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isRedirecting, setIsRedirecting] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const inFlightRef = useRef(false);

  // Reset pending/redirecting state when mobile browsers restore this page from bfcache after Back from Wix Checkout.
  useEffect(() => {
    const onPageShow = (event: PageTransitionEvent) => {
      if (event.persisted) {
        inFlightRef.current = false;
        setIsSubmitting(false);
        setIsRedirecting(false);
      }
    };
    window.addEventListener('pageshow', onPageShow);
    return () => window.removeEventListener('pageshow', onPageShow);
  }, []);

  const { draft: customerDraft, updateCustomerDraft } = useCustomerContactSeed((contact) => {
    setForm((current) => ({
      ...current,
      fullName: current.fullName || contact.fullName,
      email: current.email || contact.email,
      phone: current.phone || contact.phone,
    }));
  });

  const update = <Key extends keyof GroundSchoolStudentValues>(
    key: Key,
    value: GroundSchoolStudentValues[Key]
  ) => {
    setForm((current) => ({ ...current, [key]: value }));
    if (key === 'fullName' || key === 'email' || key === 'phone') {
      updateCustomerDraft({ [key]: String(value) });
    }
  };

  const submitCheckout = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (inFlightRef.current) return;
    setErrorMessage('');
    const consentError = consent.validate(true);
    if (consentError) {
      setErrorMessage(consentError);
      return;
    }

    inFlightRef.current = true;
    setIsSubmitting(true);
    let redirecting = false;
    try {
      const response = await fetch('/api/ground-school/checkout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          courseId,
          ...form,
          ...(/^\d{4}-\d{2}-\d{2}$/.test(customerDraft?.birthDate ?? '')
            ? { birthDate: customerDraft.birthDate }
            : {}),
          consent: {
            rulesAccepted: true,
            legalVersion: LEGAL_DOCUMENT_VERSION,
            consentVersion: CONSENT_VERSION,
            language,
            acceptedAt: new Date().toISOString(),
          },
        }),
      });
      const payload = (await response.json().catch(() => null)) as {
        url?: string;
        error?: string;
        code?: string;
      } | null;
      if (!response.ok || !payload?.url) {
        const message =
          payload?.code === 'invalid_phone'
            ? copy.invalidPhoneError
            : payload?.error || copy.checkoutError;
        throw new Error(message);
      }
      redirecting = true;
      setIsRedirecting(true);
      window.location.assign(payload.url);
    } catch (error) {
      setIsRedirecting(false);
      setErrorMessage(error instanceof Error ? error.message : copy.checkoutError);
    } finally {
      if (!redirecting) inFlightRef.current = false;
      setIsSubmitting(false);
    }
  };

  const isOralPrep = courseId === 'ppl-oral';
  const checkoutTitle = isOralPrep ? copy.oralPrep.checkoutTitle : copy.checkoutTitle;
  const checkoutSubtitle = isOralPrep ? copy.oralPrep.checkoutSubtitle : copy.checkoutSubtitle;
  const tuitionLabel = isOralPrep ? copy.oralPrep.tuitionLabel : copy.tuitionLabel;
  const tuitionDetail = isOralPrep ? copy.oralPrep.tuitionDetail : copy.tuitionDetail;
  const formattedTuition = formatGroundSchoolTuition(language, courseId);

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
            <span className="sr-only">{tuitionLabel}: </span>
            <bdi dir="ltr" className="text-xl font-bold text-white">
              <IntlText>{formattedTuition}</IntlText>
            </bdi>
          </div>
        </div>
        {onSelectCourse && (
          <div className="flex flex-wrap gap-2" role="group" aria-label={copy.courseSelectorLabel}>
            {GROUND_SCHOOL_OFFERING_IDS.map((id) => {
              const active = id === courseId;
              const label = id === 'ppl-oral' ? copy.oralPrep.checkoutOptionLabel : copy.courseTabs[id].tabLabel;
              return (
                <button
                  key={id}
                  type="button"
                  data-testid={`ground-school-checkout-${id}`}
                  aria-pressed={active}
                  onClick={() => onSelectCourse(id)}
                  className={`min-h-10 rounded-full border px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                    active
                      ? 'border-sky-400 bg-sky-500/20 text-white'
                      : 'border-slate-700 bg-slate-950 text-slate-300 hover:border-sky-400/60 hover:text-white'
                  }`}
                >
                  <BidiText text={label} />
                </button>
              );
            })}
          </div>
        )}
        <h2 id="ground-school-checkout" className="text-pretty text-2xl font-bold tracking-tight text-white sm:text-3xl">
          <BidiText text={checkoutTitle} />
        </h2>
        <p className="text-sm leading-7 text-slate-300">
          <BidiText text={checkoutSubtitle} />
        </p>
        <p className="text-xs leading-6 text-slate-400">
          <BidiText text={tuitionDetail} />
        </p>
      </div>

      <form onSubmit={submitCheckout} className="min-w-0 space-y-4" aria-labelledby="ground-school-checkout">
        <GroundSchoolStudentFields fieldId={fieldId} copy={copy} values={form} onChange={update} />

        <div className="rounded-2xl border border-slate-800 bg-slate-900/50 p-4">
          <ConsentBlock
            consent={consent}
            initialLanguage={initialLanguage}
            initialCopy={initialConsentCopy}
            initialOpensInNewTab={initialOpensInNewTab}
          />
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
          disabled={isSubmitting || isRedirecting}
          className="w-full"
        >
          {isRedirecting ? <Lock className="h-4 w-4" aria-hidden="true" /> : <CreditCard className="h-4 w-4" aria-hidden="true" />}
          {isRedirecting ? copy.checkoutRedirecting : isSubmitting ? copy.checkoutSubmitting : copy.checkoutSubmit}
        </Button>
      </form>
    </Card>
  );
}
