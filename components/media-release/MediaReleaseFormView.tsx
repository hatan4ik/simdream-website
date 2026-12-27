'use client';

import { useId, useState, type FormEvent, type InputHTMLAttributes } from 'react';
import Link from 'next/link';
import { CheckCircle2, FileSignature, Printer, ShieldCheck } from 'lucide-react';
import { Badge } from '@/components/ui/Badge';
import { BidiText } from '@/components/ui/BidiText';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { ErrorAlert } from '@/components/ui/ErrorAlert';
import { HoneypotField } from '@/components/ui/HoneypotField';
import { inputClassName } from '@/components/refund/FormField';
import { useLocalizedInternalHref } from '@/components/layout/navbar/use-localized-internal-href';
import { useCustomerContactSeed } from '@/lib/customer/customer-draft';
import { useLanguage } from '@/lib/i18n/language-context';
import { useNamespaceCopy } from '@/lib/i18n/use-namespace-copy';
import { LEGAL_PATHS } from '@/lib/legal/anchors';
import { LEGAL_DOCUMENT_VERSION } from '@/lib/legal/versions';
import { MEDIA_RELEASE_COPY_HE, type SignatureInput } from '@/lib/media-release';
import { israelToday } from '@/lib/scheduler/israel-clock';
import { HONEYPOT_FIELD } from '@/lib/security/honeypot';
import { SignaturePadField } from './SignaturePadField';

interface ReceiptState {
  referenceId: string;
  signedAtIso: string;
  fullName: string;
  signedDate: string;
}

interface MediaFieldProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'id' | 'className'> {
  id: string;
  label: string;
  wrapperClassName?: string;
}

function MediaField({ id, label, wrapperClassName, ...inputProps }: MediaFieldProps) {
  return (
    <div className={wrapperClassName ? `space-y-1.5 ${wrapperClassName}` : 'space-y-1.5'}>
      <label htmlFor={id} className="text-sm font-semibold text-white">
        {label} <span className="text-orange-400">*</span>
      </label>
      <input id={id} className={inputClassName} {...inputProps} />
    </div>
  );
}

export function MediaReleaseFormView() {
  const { language, isRTL } = useLanguage();
  const copy = useNamespaceCopy('media-release', 'he', MEDIA_RELEASE_COPY_HE);
  const localHref = useLocalizedInternalHref();
  const baseId = useId();
  const defaultDate = israelToday();
  const padLabels = {
    drawTabLabel: copy.signatureDrawTab,
    typeTabLabel: copy.signatureTypeTab,
    clearLabel: copy.signatureClearBtn,
    drawHint: copy.signatureDrawHint,
    typePlaceholder: copy.signatureTypePlaceholder,
  };

  const [signedDate, setSignedDate] = useState(defaultDate);
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [idNumber, setIdNumber] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [honeypot, setHoneypot] = useState('');
  const [participantSignature, setParticipantSignature] = useState<SignatureInput | null>(null);

  const [isMinor, setIsMinor] = useState(false);
  const [guardianFullName, setGuardianFullName] = useState('');
  const [guardianIdNumber, setGuardianIdNumber] = useState('');
  const [guardianDate, setGuardianDate] = useState(defaultDate);
  const [guardianSignature, setGuardianSignature] = useState<SignatureInput | null>(null);

  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [receipt, setReceipt] = useState<ReceiptState | null>(null);

  useCustomerContactSeed((contact) => {
    if (!firstName && !lastName && contact.fullName) {
      const parts = contact.fullName.trim().split(/\s+/);
      setFirstName(parts[0] ?? '');
      setLastName(parts.slice(1).join(' '));
    }
    if (!email && contact.email) setEmail(contact.email);
    if (!phone && contact.phone) setPhone(contact.phone);
  });

  const resetForm = () => {
    const today = israelToday();
    setSignedDate(today);
    setFirstName('');
    setLastName('');
    setIdNumber('');
    setPhone('');
    setEmail('');
    setParticipantSignature(null);
    setIsMinor(false);
    setGuardianFullName('');
    setGuardianIdNumber('');
    setGuardianDate(today);
    setGuardianSignature(null);
    setAcceptedTerms(false);
    setErrorMessage('');
    setReceipt(null);
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (submitting) return;
    setErrorMessage('');

    if (!participantSignature) {
      setErrorMessage(copy.errorRequiredSignature);
      return;
    }
    if (isMinor && (!guardianFullName.trim() || !guardianIdNumber.trim() || !guardianDate || !guardianSignature)) {
      setErrorMessage(copy.errorGuardianRequired);
      return;
    }
    if (!acceptedTerms) {
      setErrorMessage(copy.errorConfirmRequired);
      return;
    }

    setSubmitting(true);
    try {
      const response = await fetch('/api/media-release', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          signedDate,
          firstName,
          lastName,
          idNumber,
          phone,
          email,
          participantSignature,
          isMinor,
          ...(isMinor && guardianSignature
            ? {
                guardian: {
                  fullName: guardianFullName,
                  idNumber: guardianIdNumber,
                  signedDate: guardianDate,
                  signature: guardianSignature,
                },
              }
            : {}),
          acceptedTerms: true,
          language,
          legalDocumentVersion: LEGAL_DOCUMENT_VERSION,
          [HONEYPOT_FIELD]: honeypot,
        }),
      });
      const payload = (await response.json().catch(() => null)) as {
        accepted?: boolean;
        referenceId?: string;
        signedAtIso?: string;
        error?: string;
      } | null;

      if (!response.ok || !payload?.accepted || !payload.referenceId) {
        setErrorMessage(payload?.error || copy.errorSubmitFallback);
        return;
      }
      setReceipt({
        referenceId: payload.referenceId,
        signedAtIso: payload.signedAtIso ?? new Date().toISOString(),
        fullName: `${firstName.trim()} ${lastName.trim()}`.trim(),
        signedDate,
      });
    } catch {
      setErrorMessage(copy.errorSubmitFallback);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div dir={isRTL ? 'rtl' : 'ltr'} className="mx-auto w-full max-w-3xl space-y-8 text-start">
      <header className="space-y-3 border-b border-slate-800 pb-6">
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant="sky">
            <FileSignature className="me-1.5 inline h-3.5 w-3.5" aria-hidden="true" />
            <span>{copy.badge}</span>
          </Badge>
          <span className="font-mono text-xs text-slate-400">
            <bdi dir="ltr">v{LEGAL_DOCUMENT_VERSION}</bdi>
          </span>
        </div>
        <h1 className="text-2xl font-bold tracking-tight text-white sm:text-3xl">{copy.title}</h1>
        <p className="text-sm leading-relaxed text-slate-300">{copy.subtitle}</p>
        <p className="text-xs font-semibold text-sky-400">{copy.companyLine}</p>
      </header>

      {/* Formal Verbatim Document Clauses (1-5) */}
      <Card className="space-y-5 p-5 sm:p-6">
        <div className="space-y-2 text-sm leading-relaxed text-slate-300">
          {copy.preamble.map((line, index) => (
            <p key={index}>{line}</p>
          ))}
        </div>
        <ol className="space-y-4">
          {copy.clauses.map((clause) => (
            <li key={clause.number} className="space-y-1.5 text-sm leading-relaxed text-slate-200">
              <p>
                <span dir="ltr" className="me-1.5 inline-block font-mono font-semibold text-sky-400">
                  {clause.number}.
                </span>
                <strong className="text-white">{clause.title}:</strong> {clause.body}
              </p>
              {clause.bullets && (
                <ul className="list-disc space-y-1 ps-6 text-slate-300">
                  {clause.bullets.map((bullet, idx) => (
                    <li key={idx}>{bullet}</li>
                  ))}
                </ul>
              )}
            </li>
          ))}
        </ol>
      </Card>

      {receipt ? (
        <Card className="space-y-5 border-emerald-500/40 bg-emerald-500/10 p-6" data-testid="media-release-success">
          <div className="flex items-start gap-3">
            <CheckCircle2 className="mt-0.5 h-6 w-6 shrink-0 text-emerald-400" aria-hidden="true" />
            <div className="space-y-1.5">
              <h2 className="text-xl font-bold text-white">{copy.successTitle}</h2>
              <p className="text-sm leading-relaxed text-slate-200">{copy.successBody}</p>
            </div>
          </div>
          <dl className="grid grid-cols-1 gap-3 rounded-xl border border-slate-700 bg-slate-950/70 p-4 text-sm sm:grid-cols-2">
            <div>
              <dt className="text-xs text-slate-400">{copy.referenceLabel}</dt>
              <dd className="font-mono font-bold text-sky-400">
                <bdi dir="ltr">{receipt.referenceId}</bdi>
              </dd>
            </div>
            <div>
              <dt className="text-xs text-slate-400">{copy.signedAtLabel}</dt>
              <dd className="font-mono text-white">
                <bdi dir="ltr">{receipt.signedDate}</bdi>
              </dd>
            </div>
          </dl>
          <div className="flex flex-wrap gap-3 print:hidden">
            <Button type="button" variant="primary" onClick={() => window.print()}>
              <Printer className="h-4 w-4" aria-hidden="true" />
              <span>{copy.printBtn}</span>
            </Button>
            <Button type="button" variant="secondary" onClick={resetForm}>
              <span>{copy.newFormBtn}</span>
            </Button>
          </div>
        </Card>
      ) : (
        <Card className="p-5 sm:p-6">
          <form onSubmit={handleSubmit} className="space-y-6" data-testid="media-release-form">
            <h2 className="text-lg font-bold text-white">{copy.formHeading}</h2>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <MediaField id={`${baseId}-date`} label={copy.dateLabel} type="date" required value={signedDate} onChange={(e) => setSignedDate(e.target.value)} />
              <MediaField id={`${baseId}-id`} label={copy.idNumberLabel} type="text" inputMode="numeric" required minLength={5} maxLength={24} value={idNumber} onChange={(e) => setIdNumber(e.target.value)} placeholder={copy.idNumberPlaceholder} />
              <MediaField id={`${baseId}-first`} label={copy.firstNameLabel} type="text" autoComplete="given-name" required maxLength={80} value={firstName} onChange={(e) => setFirstName(e.target.value)} />
              <MediaField id={`${baseId}-last`} label={copy.lastNameLabel} type="text" autoComplete="family-name" required maxLength={80} value={lastName} onChange={(e) => setLastName(e.target.value)} />
              <MediaField id={`${baseId}-phone`} label={copy.phoneLabel} type="tel" autoComplete="tel" dir="ltr" required minLength={6} maxLength={32} value={phone} onChange={(e) => setPhone(e.target.value)} />
              <MediaField id={`${baseId}-email`} label={copy.emailLabel} type="email" autoComplete="email" dir="ltr" required maxLength={254} value={email} onChange={(e) => setEmail(e.target.value)} />
            </div>

            <SignaturePadField
              label={copy.signatureLabel}
              {...padLabels}
              required
              value={participantSignature}
              onChange={setParticipantSignature}
              testIdPrefix="participant"
            />

            {/* Optional Parent / Legal Guardian Block (Minors < 18) */}
            <div className="space-y-4 rounded-xl border border-slate-700 bg-slate-950/50 p-4">
              <label className="flex min-h-11 cursor-pointer items-start gap-3">
                <input
                  type="checkbox"
                  checked={isMinor}
                  onChange={(e) => setIsMinor(e.target.checked)}
                  data-testid="media-release-minor-toggle"
                  className="mt-0.5 size-6 shrink-0 cursor-pointer accent-sky-500"
                />
                <span className="space-y-0.5">
                  <span className="block text-sm font-bold text-white">{copy.minorSectionTitle}</span>
                  <span className="block text-xs text-slate-300">{copy.minorToggleLabel}</span>
                </span>
              </label>

              {isMinor && (
                <div className="space-y-4 border-t border-slate-800 pt-4">
                  <p className="text-xs leading-relaxed text-slate-300">{copy.guardianIntro}</p>
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                    <MediaField id={`${baseId}-gname`} wrapperClassName="sm:col-span-1" label={copy.guardianFullNameLabel} type="text" required={isMinor} maxLength={120} value={guardianFullName} onChange={(e) => setGuardianFullName(e.target.value)} />
                    <MediaField id={`${baseId}-gid`} label={copy.guardianIdLabel} type="text" inputMode="numeric" required={isMinor} minLength={5} maxLength={24} value={guardianIdNumber} onChange={(e) => setGuardianIdNumber(e.target.value)} />
                    <MediaField id={`${baseId}-gdate`} label={copy.guardianDateLabel} type="date" required={isMinor} value={guardianDate} onChange={(e) => setGuardianDate(e.target.value)} />
                  </div>
                  <SignaturePadField
                    label={copy.guardianSignatureLabel}
                    {...padLabels}
                    required={isMinor}
                    value={guardianSignature}
                    onChange={setGuardianSignature}
                    testIdPrefix="guardian"
                  />
                </div>
              )}
            </div>

            <label className="flex min-h-11 cursor-pointer items-start gap-3 rounded-xl border border-slate-700 bg-slate-950/50 p-3.5">
              <input
                type="checkbox"
                checked={acceptedTerms}
                onChange={(e) => setAcceptedTerms(e.target.checked)}
                data-testid="media-release-confirm"
                className="mt-0.5 size-6 shrink-0 cursor-pointer accent-sky-500"
              />
              <span className="text-sm font-semibold leading-snug text-white">{copy.confirmLabel}</span>
            </label>

            {errorMessage && (
              <ErrorAlert className="border-red-500/40 text-red-200" iconClassName="h-5 w-5">
                {errorMessage}
              </ErrorAlert>
            )}

            <Button type="submit" variant="primary" size="lg" isLoading={submitting} disabled={submitting} className="w-full">
              <ShieldCheck className="h-4 w-4" aria-hidden="true" />
              <span>{submitting ? copy.submittingBtn : copy.submitBtn}</span>
            </Button>

            <HoneypotField label={copy.formHeading} value={honeypot} onChange={setHoneypot} />
          </form>
        </Card>
      )}

      <footer className="space-y-2 text-xs leading-relaxed text-slate-400">
        <p>
          <BidiText text={copy.withdrawalNote} />
        </p>
        <p>
          <Link href={localHref(LEGAL_PATHS.mediaRelease)} className="font-semibold text-sky-400 underline underline-offset-2 hover:text-sky-300">
            {copy.rulesLinkLabel}
          </Link>
        </p>
      </footer>
    </div>
  );
}
