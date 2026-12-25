'use client';

import { useEffect, useState } from 'react';
import { Mail, MessageCircle, Share2 } from 'lucide-react';
import { Button, buttonClassName } from '@/components/ui/Button';
import type { Language } from '@/lib/i18n/translations';
import { OPENS_IN_NEW_TAB_LABELS } from '@/lib/i18n/opens-in-new-tab';
import { useNamespaceCopyForLanguage } from '@/lib/i18n/use-namespace-copy';
import { DASHBOARD_VOUCHERS_COPY_HE, type DashboardVouchersCopy } from '@/lib/loyalty/dashboard-vouchers-he';
import { BidiText } from '@/components/ui/BidiText';
import { isValidEmail } from './voucher-converter-helpers';
import { formatCrewNumber } from './format-crew-date';

interface WingmanInviteComposerProps {
  language: Language;
  shareUrl: string;
  friendDiscountIls: number;
  vouchersCopy?: DashboardVouchersCopy;
}

const INPUT_CLASS =
  'w-full rounded-lg bg-slate-950 border border-slate-700 px-3 py-2 text-base sm:text-sm text-white placeholder:text-slate-400 focus:outline-none focus:border-sky-500';

/**
 * Normalizes a phone number into E.164 digits (without leading `+`) for `https://wa.me/<digits>`.
 * Converts Israeli local numbers (`05X-XXX-XXXX`, `0X-XXX-XXXX`) to `972...` and strips
 * formatting characters. Returns `""` when blank or invalid so WhatsApp opens the contact picker.
 */
export function normalizeWhatsAppPhone(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return '';
  const hasLeadingPlus = trimmed.startsWith('+');
  let digits = trimmed.replace(/\D/g, '');
  if (!digits) return '';

  if (!hasLeadingPlus && digits.startsWith('00')) {
    digits = digits.slice(2);
  }
  if (!hasLeadingPlus && /^0[2-9]\d{7,8}$/.test(digits)) {
    digits = `972${digits.slice(1)}`;
  } else if (digits.startsWith('9720') && digits.length >= 12) {
    digits = `972${digits.slice(4)}`;
  }

  if (digits.length < 7 || digits.length > 15) return '';
  return digits;
}

function formatNameInsert(language: Language, rawName: string): string {
  const clean = rawName.trim();
  if (!clean) return '';
  return language === 'ru' ? `, ${clean}` : ` ${clean}`;
}

function sanitizeMailtoRecipient(raw: string): string {
  return raw.replace(/[\r\n]/g, '').trim();
}

export function buildWingmanMailtoHref(rawEmail: string, subject: string, body: string): string {
  const cleanEmail = sanitizeMailtoRecipient(rawEmail);
  const recipient = isValidEmail(cleanEmail) ? cleanEmail : '';
  return `mailto:${recipient}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
}

export function WingmanInviteComposer({
  language,
  shareUrl,
  friendDiscountIls,
  vouchersCopy,
}: WingmanInviteComposerProps) {
  const copy = useNamespaceCopyForLanguage(
    'dashboard-vouchers',
    language,
    vouchersCopy ? undefined : 'he',
    vouchersCopy ?? DASHBOARD_VOUCHERS_COPY_HE
  );
  const opensNewTab = OPENS_IN_NEW_TAB_LABELS[language] ?? OPENS_IN_NEW_TAB_LABELS.en;
  const [friendName, setFriendName] = useState('');
  const [phoneInput, setPhoneInput] = useState('');
  const [emailInput, setEmailInput] = useState('');
  const [canNativeShare, setCanNativeShare] = useState(false);

  useEffect(() => {
    setCanNativeShare(typeof navigator !== 'undefined' && typeof navigator.share === 'function');
  }, []);

  if (!shareUrl) return null;

  const discountLabel = `₪${formatCrewNumber(friendDiscountIls, language)}`;
  const inviteMessage = copy.inviteMessageTemplate
    .replace('{name}', formatNameInsert(language, friendName))
    .replace('{discount}', discountLabel)
    .replace('{url}', shareUrl);

  const normalizedPhone = normalizeWhatsAppPhone(phoneInput);
  const whatsappHref = normalizedPhone
    ? `https://wa.me/${normalizedPhone}?text=${encodeURIComponent(inviteMessage)}`
    : `https://wa.me/?text=${encodeURIComponent(inviteMessage)}`;

  const mailtoHref = buildWingmanMailtoHref(emailInput, copy.inviteEmailSubject, inviteMessage);

  const handleNativeShare = async () => {
    if (typeof navigator === 'undefined' || typeof navigator.share !== 'function') return;
    try {
      await navigator.share({
        title: copy.inviteEmailSubject,
        text: inviteMessage,
      });
    } catch {
      // User cancelled or browser blocked native share sheet.
    }
  };

  return (
    <div
      className="pt-3 border-t border-slate-800 space-y-3"
      data-wingman-invite-composer
    >
      <div className="space-y-0.5">
        <h4 className="text-xs font-bold text-white">{copy.inviteComposerTitle}</h4>
        <p className="text-xs text-slate-400 leading-relaxed">
          <BidiText text={copy.inviteComposerHint} />
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
        <div className="space-y-1">
          <label htmlFor="wingman-invite-name" className="block text-xs font-medium text-slate-300">
            {copy.friendNameInputLabel}
          </label>
          <input
            id="wingman-invite-name"
            name="friendName"
            type="text"
            autoComplete="section-friend name"
            maxLength={60}
            value={friendName}
            onChange={(event) => setFriendName(event.target.value)}
            placeholder={copy.friendNameInputPlaceholder}
            className={INPUT_CLASS}
          />
        </div>
        <div className="space-y-1">
          <label htmlFor="wingman-invite-whatsapp" className="block text-xs font-medium text-slate-300">
            {copy.whatsappLabel}
          </label>
          <input
            id="wingman-invite-whatsapp"
            name="friendPhone"
            type="tel"
            inputMode="tel"
            dir="ltr"
            autoComplete="section-friend tel"
            maxLength={32}
            value={phoneInput}
            onChange={(event) => setPhoneInput(event.target.value)}
            placeholder={copy.whatsappPlaceholder}
            className={INPUT_CLASS}
          />
        </div>
        <div className="space-y-1">
          <label htmlFor="wingman-invite-email" className="block text-xs font-medium text-slate-300">
            {copy.emailLabel}
          </label>
          <input
            id="wingman-invite-email"
            name="friendEmail"
            type="email"
            dir="ltr"
            autoComplete="section-friend email"
            autoCorrect="off"
            autoCapitalize="none"
            spellCheck={false}
            maxLength={120}
            value={emailInput}
            onChange={(event) => setEmailInput(event.target.value)}
            placeholder={copy.emailPlaceholder}
            className={INPUT_CLASS}
          />
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <a
          href={whatsappHref}
          target="_blank"
          rel="noopener noreferrer"
          data-ui-control="button"
          data-button-variant="outline"
          data-wingman-send-whatsapp
          className={buttonClassName('outline', 'sm')}
        >
          <MessageCircle className="w-3.5 h-3.5" aria-hidden="true" />
          <span>{copy.whatsappSendCta}<span className="sr-only"> ({opensNewTab})</span></span>
        </a>
        <a
          href={mailtoHref}
          data-ui-control="button"
          data-button-variant="outline"
          data-wingman-send-email
          className={buttonClassName('outline', 'sm')}
        >
          <Mail className="w-3.5 h-3.5" aria-hidden="true" />
          <span>{copy.emailSendCta}</span>
        </a>
        {canNativeShare && (
          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={() => void handleNativeShare()}
            data-wingman-native-share
          >
            <Share2 className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{copy.nativeShareCta}</span>
          </Button>
        )}
      </div>
    </div>
  );
}
