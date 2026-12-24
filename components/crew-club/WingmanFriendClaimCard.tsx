'use client';

import { useRef, useState, type FormEvent } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Check, Copy, Gift } from 'lucide-react';
import { useLocalizedInternalHref } from '@/components/layout/navbar/use-localized-internal-href';
import { Badge } from '@/components/ui/Badge';
import { Button, buttonClassName } from '@/components/ui/Button';
import { useAuth } from '@/lib/auth/auth-context';
import { useLanguage } from '@/lib/i18n/language-context';
import { useBookingSchedulerCopy } from '@/lib/i18n/use-booking-scheduler-copy';
import { useNamespaceCopy, useNamespaceCopyForLanguage } from '@/lib/i18n/use-namespace-copy';
import { DASHBOARD_VOUCHERS_COPY_HE, type DashboardVouchersCopy } from '@/lib/loyalty/dashboard-vouchers-he';
import { CREW_CLUB_PHASE2_COPY_HE } from '@/lib/loyalty/phase2-copy/he';
import type { CrewClubReferralClaimCopy } from '@/lib/loyalty/phase2-copy/types';
import { useCopyToClipboard } from '@/lib/ui/use-copy-to-clipboard';
import { getWixMemberAuthHeaders } from '@/lib/wix/member-client-config';
import { BidiText } from '@/components/ui/BidiText';
import { isValidEmail } from './voucher-converter-helpers';
import { formatCrewNumber } from './format-crew-date';

export function resolveReferralClaim409Message(
  code: unknown,
  copy: Pick<
    CrewClubReferralClaimCopy,
    'errorSelfReferral' | 'errorExistingCustomer' | 'errorAnnualCap' | 'errorSelfOrExisting'
  >
): string {
  if (code === 'self-referral') return copy.errorSelfReferral;
  if (code === 'existing-customer') return copy.errorExistingCustomer;
  if (code === 'annual-cap') return copy.errorAnnualCap;
  return copy.errorSelfOrExisting;
}

interface ClaimedReferralCode {
  code: string;
  discountIls: number;
  minOrderIls: number;
}

const INPUT_CLASS =
  'w-full rounded-lg bg-slate-950 border border-slate-700 px-3 py-2.5 text-base sm:text-sm text-white focus:outline-none focus:border-sky-500';

export function WingmanFriendClaimCard({ vouchersCopy }: { vouchersCopy?: DashboardVouchersCopy } = {}) {
  const searchParams = useSearchParams();
  const referralCode = searchParams.get('ref')?.trim() ?? '';
  if (!referralCode) return null;
  return <WingmanFriendClaimCardContent key={referralCode} referralCode={referralCode} vouchersCopy={vouchersCopy} />;
}

function WingmanFriendClaimCardContent({
  referralCode,
  vouchersCopy,
}: {
  referralCode: string;
  vouchersCopy?: DashboardVouchersCopy;
}) {
  const { user } = useAuth();
  const { language } = useLanguage();
  const localHref = useLocalizedInternalHref();
  const copy = useNamespaceCopy('crew-club-phase2', 'he', CREW_CLUB_PHASE2_COPY_HE).referralClaim;
  const { guestBenefits: guestBenefitsCopy } = useBookingSchedulerCopy();
  const vCopy = useNamespaceCopyForLanguage(
    'dashboard-vouchers',
    language,
    vouchersCopy ? undefined : 'he',
    vouchersCopy ?? DASHBOARD_VOUCHERS_COPY_HE
  );

  const [friendName, setFriendName] = useState('');
  const [friendEmail, setFriendEmail] = useState('');
  const [friendPhone, setFriendPhone] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const inFlightRef = useRef(false);
  const emailInputRef = useRef<HTMLInputElement>(null);
  const phoneInputRef = useRef<HTMLInputElement>(null);
  const [emailInvalid, setEmailInvalid] = useState(false);
  const [phoneInvalid, setPhoneInvalid] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isExistingCustomerError, setIsExistingCustomerError] = useState(false);
  const [claimed, setClaimed] = useState<ClaimedReferralCode | null>(null);
  const { copied, copy: copyCode, reset: resetCopied } = useCopyToClipboard();

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (inFlightRef.current || submitting) return;
    const email = friendEmail.trim();
    const phone = friendPhone.trim();
    const emailBad = !isValidEmail(email);
    const phoneBad = phone.replace(/\D/g, '').length < 7;
    if (emailBad || phoneBad) {
      setEmailInvalid(emailBad);
      setPhoneInvalid(phoneBad);
      setErrorMessage(copy.errorInvalid);
      (emailBad ? emailInputRef : phoneInputRef).current?.focus();
      return;
    }

    inFlightRef.current = true;
    setEmailInvalid(false);
    setPhoneInvalid(false);
    setSubmitting(true);
    setErrorMessage(null);
    setIsExistingCustomerError(false);
    resetCopied();

    try {
      // Only attach the active member token when the signed-in member IS the friend claiming
      // (never send a logged-in referrer's own session token for a friend's invite claim).
      const signedInMatchesFriend =
        Boolean(user?.email) && user!.email.trim().toLowerCase() === email.toLowerCase();
      const authHeaders = signedInMatchesFriend ? await getWixMemberAuthHeaders() : {};
      const trimmedName = friendName.trim();
      const response = await fetch('/api/loyalty/referral/claim', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...authHeaders },
        body: JSON.stringify({
          referralCode,
          ...(trimmedName ? { friendName: trimmedName } : {}),
          friendEmail: email,
          friendPhone: phone,
        }),
      });
      const data: unknown = await response.json().catch(() => null);

      if (response.status === 409) {
        const errorCode = data && typeof data === 'object' ? (data as { code?: unknown }).code : undefined;
        setIsExistingCustomerError(errorCode === 'existing-customer');
        setErrorMessage(resolveReferralClaim409Message(errorCode, copy));
        return;
      }
      if (response.status === 400) {
        setErrorMessage(copy.errorInvalid);
        return;
      }
      if (response.status === 503 || !response.ok || !data || typeof data !== 'object') {
        setErrorMessage(copy.errorUnavailable);
        return;
      }

      const parsed = data as { code?: unknown; discountIls?: unknown; minOrderIls?: unknown };
      if (typeof parsed.code !== 'string' || !parsed.code.trim() || typeof parsed.discountIls !== 'number') {
        setErrorMessage(copy.errorUnavailable);
        return;
      }

      setClaimed({
        code: parsed.code.trim(),
        discountIls: parsed.discountIls,
        minOrderIls: typeof parsed.minOrderIls === 'number' ? parsed.minOrderIls : 0,
      });
    } catch {
      setErrorMessage(copy.errorUnavailable);
    } finally {
      inFlightRef.current = false;
      setSubmitting(false);
    }
  };

  return (
    <section
      aria-labelledby="wingman-claim-title"
      className="rounded-2xl border border-sky-500/30 bg-slate-900/80 p-5 sm:p-6 space-y-4"
      data-wingman-friend-claim-card
    >
      <div className="space-y-2">
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant="sky">
            <Gift className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{copy.badge}</span>
          </Badge>
          <span className="text-xs font-mono text-slate-400">
            <bdi dir="ltr">{referralCode}</bdi>
          </span>
        </div>
        <h2 id="wingman-claim-title" className="text-xl sm:text-2xl font-bold text-white">
          <BidiText text={copy.title} />
        </h2>
        <p className="text-sm text-slate-300 leading-relaxed">
          <BidiText text={copy.subtitle} />
        </p>
      </div>

      {claimed ? (
        <div
          role="status"
          className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-4 space-y-3"
          data-wingman-claimed-code
        >
          <div className="space-y-1">
            <p className="text-sm font-semibold text-emerald-400"><BidiText text={copy.successTitle} /></p>
            <p className="text-lg font-mono font-bold text-white">
              <bdi dir="ltr">{claimed.code}</bdi>{' '}
              <span className="text-xs font-normal text-slate-300">
                (<bdi dir="ltr">₪{formatCrewNumber(claimed.discountIls, language)}</bdi>)
              </span>
            </p>
            <p className="text-xs text-slate-300 leading-relaxed"><BidiText text={copy.successHint} /></p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <Button type="button" variant="secondary" size="sm" onClick={() => void copyCode(claimed.code)}>
              {copied
                ? <Check className="w-3.5 h-3.5 text-emerald-400" aria-hidden="true" />
                : <Copy className="w-3.5 h-3.5" aria-hidden="true" />}
              <span>{copied ? copy.copiedLabel : copy.copyCodeLabel}</span>
            </Button>
            <Link
              href={localHref(`/book?voucher=${encodeURIComponent(claimed.code)}`)}
              data-ui-control="button"
              data-button-variant="primary"
              className={buttonClassName('primary', 'sm')}
            >
              {copy.bookNowCta}
            </Link>
          </div>
        </div>
      ) : (
        <form onSubmit={(event) => void handleSubmit(event)} className="space-y-3" noValidate>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="space-y-1">
              <label htmlFor="wingman-claim-name" className="block text-xs font-semibold text-slate-300">
                {copy.nameLabel}
              </label>
              <input
                id="wingman-claim-name"
                name="friendName"
                type="text"
                autoComplete="name"
                maxLength={100}
                value={friendName}
                onChange={(event) => setFriendName(event.target.value)}
                className={INPUT_CLASS}
              />
            </div>
            <div className="space-y-1">
              <label htmlFor="wingman-claim-email" className="block text-xs font-semibold text-slate-300">
                {copy.emailLabel}
              </label>
              <input
                ref={emailInputRef}
                id="wingman-claim-email"
                name="friendEmail"
                type="email"
                required
                autoComplete="email"
                autoCorrect="off"
                autoCapitalize="none"
                spellCheck={false}
                maxLength={254}
                dir="ltr"
                aria-invalid={emailInvalid || undefined}
                aria-describedby={emailInvalid && errorMessage ? 'wingman-claim-error' : undefined}
                value={friendEmail}
                onChange={(event) => {
                  setFriendEmail(event.target.value);
                  if (emailInvalid) setEmailInvalid(false);
                }}
                className={INPUT_CLASS}
              />
            </div>
            <div className="space-y-1">
              <label htmlFor="wingman-claim-phone" className="block text-xs font-semibold text-slate-300">
                {copy.phoneLabel}
              </label>
              <input
                ref={phoneInputRef}
                id="wingman-claim-phone"
                name="friendPhone"
                type="tel"
                inputMode="tel"
                required
                autoComplete="tel"
                maxLength={40}
                dir="ltr"
                aria-invalid={phoneInvalid || undefined}
                aria-describedby={phoneInvalid && errorMessage ? 'wingman-claim-error' : undefined}
                value={friendPhone}
                onChange={(event) => {
                  setFriendPhone(event.target.value);
                  if (phoneInvalid) setPhoneInvalid(false);
                }}
                className={INPUT_CLASS}
              />
            </div>
          </div>

          {errorMessage && (
            <div id="wingman-claim-error" role="alert" className="text-xs font-semibold text-red-300 space-y-1.5">
              <p>
                <BidiText text={errorMessage} />
              </p>
              {isExistingCustomerError && (
                <p>
                  <Link
                    href={localHref(user ? '/dashboard' : '/login')}
                    data-wingman-existing-customer-login={!user ? '' : undefined}
                    data-wingman-existing-customer-dashboard={user ? '' : undefined}
                    className="text-sky-400 hover:text-sky-300 underline underline-offset-2"
                  >
                    <BidiText text={user ? vCopy.openFlightDeckCta : guestBenefitsCopy.existingCustomerSignInCta} />
                  </Link>
                </p>
              )}
            </div>
          )}

          <Button type="submit" variant="primary" size="md" disabled={submitting}>
            <BidiText text={submitting ? copy.submittingLabel : copy.submitCta} />
          </Button>
        </form>
      )}
    </section>
  );
}
