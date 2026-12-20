'use client';

import { Cake, Info, TriangleAlert } from 'lucide-react';
import type { BirthdayStatusKind } from '@/lib/booking/client';
import type { BirthdayReason } from '@/lib/discounts/birthday';
import { useBookingSchedulerCopy } from '@/lib/i18n/use-booking-scheduler-copy';
import { formatCurrency } from '@/lib/utils';
import type { BookingBirthday } from './hooks';

const OPT_OUT_LINK_CLASS =
  'inline-flex items-center text-xs font-semibold text-sky-400 underline underline-offset-2 hover:text-sky-300 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-400';

/**
 * The congratulations shown while the birthday discount applies: the slogan and one sentence saying the
 * discount is already in the total. It never appears on a checkout path that cannot apply the discount.
 */
function BirthdayBanner({
  reason,
  percent,
  optOutLabel,
  onOptOut,
}: {
  reason: BirthdayReason;
  percent?: number;
  optOutLabel: string;
  onOptOut?: () => void;
}) {
  const { birthday } = useBookingSchedulerCopy();
  const text = birthday.bannerText(reason, percent);
  if (!text) return null;
  return (
    <div
      data-birthday-banner
      className="flex items-start gap-3 rounded-xl border border-emerald-500/40 bg-emerald-500/10 p-3.5"
    >
      <Cake className="mt-0.5 h-5 w-5 shrink-0 text-emerald-400" aria-hidden="true" />
      <div className="min-w-0 space-y-1">
        <p className="text-sm font-bold text-emerald-300">{text.title}</p>
        <p className="text-xs leading-relaxed text-slate-200">{text.body}</p>
        {onOptOut && (
          <button type="button" data-birthday-opt-out onClick={onOptOut} className={OPT_OUT_LINK_CLASS}>
            {optOutLabel}
          </button>
        )}
      </div>
    </div>
  );
}

/**
 * What the entered date means for this booking, directly under the date control. The region is a polite
 * live region that is always in the DOM, so a message that appears is announced. A neutral note explains
 * a date that earns nothing; the Wix-hosted checkout always carries its honest non-promise.
 */
export function BirthdayStatus({ id, birthday }: { id: string; birthday: BookingBirthday }) {
  const { extras, birthday: copy } = useBookingSchedulerCopy();
  const kind: BirthdayStatusKind = birthday.statusKind;

  const note =
    kind === 'not_eligible'
      ? copy.notEligible
      : kind === 'not_applicable'
        ? extras.birthdayNotApplicable
        : kind === 'wix_notice'
          ? extras.birthdayWixNotice
          : '';

  return (
    <div id={id} aria-live="polite" data-birthday-status-region={kind}>
      {kind === 'promo_picked' && (
        <p
          data-birthday-promo-notice
          className="flex items-start gap-2 rounded-lg border border-orange-500 bg-slate-950/50 p-3 text-sm font-semibold leading-relaxed text-orange-400"
        >
          <TriangleAlert className="mt-0.5 h-4 w-4 shrink-0 text-orange-400" aria-hidden="true" />
          <span>{extras.birthdayPromoPicked}</span>
        </p>
      )}
      {kind === 'banner' && birthday.state.reason && (
        <BirthdayBanner
          reason={birthday.state.reason}
          percent={birthday.state.percent}
          optOutLabel={copy.optOutLabel}
          onOptOut={() => birthday.setBirthdayOptOut(true)}
        />
      )}
      {kind === 'opted_out' && (
        <div
          data-birthday-opted-out
          className="flex items-start gap-2 rounded-lg border border-slate-700 bg-slate-950/50 p-3 text-xs leading-relaxed text-slate-300"
        >
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-sky-400" aria-hidden="true" />
          <div className="min-w-0 space-y-1">
            <p>{birthday.suppressedByGiftCert ? copy.suppressedByGiftCertNote : copy.optedOutNote}</p>
            {!birthday.suppressedByGiftCert && (
              <button
                type="button"
                data-birthday-reenable
                onClick={() => birthday.setBirthdayOptOut(false)}
                className={OPT_OUT_LINK_CLASS}
              >
                {copy.reenableLabel}
              </button>
            )}
          </div>
        </div>
      )}
      {note && (
        <p className="flex items-start gap-2 rounded-lg border border-slate-700 bg-slate-950/50 p-3 text-xs leading-relaxed text-slate-300">
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-sky-400" aria-hidden="true" />
          <span>{note}</span>
        </p>
      )}
    </div>
  );
}

/**
 * The order-summary row for the birthday discount, styled like the voucher row beside it. Renders nothing
 * unless the discount applies (or space is reserved for it), so the Wix-hosted checkout never shows a price
 * reduction it cannot enforce.
 */
export function BirthdayDiscountLine({
  discountIls,
  discountPercent,
  reserveSpace = false,
}: {
  discountIls: number;
  discountPercent?: number;
  reserveSpace?: boolean;
}) {
  const { birthday } = useBookingSchedulerCopy();
  // `reserveSpace`: the Express Shop lists this row above the pilot fields, so an empty row of the same height
  // is kept while the discount is still possible, and the field the visitor types in never jumps.
  if (discountIls <= 0) {
    return reserveSpace ? <div aria-hidden="true" data-birthday-discount-reserve className="h-4" /> : null;
  }
  return (
    <div data-birthday-discount-line className="flex justify-between gap-2 text-emerald-400 font-semibold">
      <span>{birthday.discountLineFor(discountPercent)}</span>
      <span className="font-mono shrink-0" dir="ltr">
        -{formatCurrency(discountIls)}
      </span>
    </div>
  );
}
