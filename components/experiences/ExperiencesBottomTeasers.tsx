import React from 'react';
import Link from 'next/link';
import { ArrowRight, Gift } from 'lucide-react';
import { Badge } from '@/components/ui/Badge';
import { buttonClassName } from '@/components/ui/Button';
import { GIFT_CARD_ART, getGiftCardDesign } from '@/lib/catalog/gift-card-designs';

interface ExperiencesBottomTeasersProps {
  isRTL: boolean;
  localHref: (href: string) => string;
  proBridgeBadge: string;
  proBridgeTitle: string;
  proBridgeDesc: string;
  proBridgeButton: string;
  b2bBadge: string;
  b2bTitle: string;
  b2bDesc: string;
  b2bButton: string;
  giftTeaserBadge: string;
  giftTeaserTitle: string;
  giftTeaserDesc: string;
  customizeVoucher: string;
}

const SKYLINE_GIFT_CARD = getGiftCardDesign('skyline');

/**
 * Framed bridge cards (/pro, /workshops) and Gift Voucher teaser on /experiences,
 * pairing verified owned SimDream cockpit photography and gift-card art with
 * existing registry-driven copy.
 */
export function ExperiencesBridgeCards({
  isRTL,
  localHref,
  proBridgeBadge,
  proBridgeTitle,
  proBridgeDesc,
  proBridgeButton,
  b2bBadge,
  b2bTitle,
  b2bDesc,
  b2bButton,
}: Pick<
  ExperiencesBottomTeasersProps,
  | 'isRTL'
  | 'localHref'
  | 'proBridgeBadge'
  | 'proBridgeTitle'
  | 'proBridgeDesc'
  | 'proBridgeButton'
  | 'b2bBadge'
  | 'b2bTitle'
  | 'b2bDesc'
  | 'b2bButton'
>) {
  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
      <div className="rounded-2xl border border-orange-500/30 bg-slate-900/80 p-6 sm:p-8 flex flex-col justify-between gap-6 overflow-hidden sd-panel-lift">
        <div className="-mx-6 -mt-6 sm:-mx-8 sm:-mt-8 overflow-hidden border-b border-slate-800 aspect-[16/7]">
          <img
            src="/media/cockpit/captain-mentorship.webp"
            alt=""
            aria-hidden="true"
            width={1200}
            height={900}
            loading="lazy"
            decoding="async"
            className="h-full w-full object-cover object-center"
          />
        </div>
        <div className="space-y-2.5 text-start">
          <Badge variant="amber">{proBridgeBadge}</Badge>
          <h2 className="text-xl sm:text-2xl font-bold text-white leading-snug">
            {proBridgeTitle}
          </h2>
          <p className="text-slate-300 text-sm leading-relaxed">{proBridgeDesc}</p>
        </div>
        <div>
          <Link
            href={localHref('/pro')}
            data-ui-control="button"
            data-button-variant="outline"
            className={buttonClassName('outline', 'lg', 'shrink-0 min-h-[44px]')}
          >
            <span>{proBridgeButton}</span>
            <ArrowRight className={`w-4 h-4 ${isRTL ? 'rotate-180' : ''}`} aria-hidden="true" />
          </Link>
        </div>
      </div>

      <div className="rounded-2xl border border-slate-800 bg-slate-900/80 p-6 sm:p-8 flex flex-col justify-between gap-6 overflow-hidden sd-panel-lift">
        <div className="-mx-6 -mt-6 sm:-mx-8 sm:-mt-8 overflow-hidden border-b border-slate-800 aspect-[16/7]">
          <img
            src="/media/cockpit/captain-seat-daylight.webp"
            alt=""
            aria-hidden="true"
            width={1200}
            height={900}
            loading="lazy"
            decoding="async"
            className="h-full w-full object-cover object-center"
          />
        </div>
        <div className="space-y-2.5 text-start">
          <Badge variant="amber">{b2bBadge}</Badge>
          <h2 className="text-xl sm:text-2xl font-bold text-white leading-snug">{b2bTitle}</h2>
          <p className="text-slate-300 text-sm leading-relaxed">{b2bDesc}</p>
        </div>
        <div>
          <Link
            href={localHref('/workshops')}
            data-ui-control="button"
            data-button-variant="outline"
            className={buttonClassName('outline', 'lg', 'shrink-0 min-h-[44px]')}
          >
            <span>{b2bButton}</span>
            <ArrowRight className={`w-4 h-4 ${isRTL ? 'rotate-180' : ''}`} aria-hidden="true" />
          </Link>
        </div>
      </div>
    </div>
  );
}

export function ExperiencesGiftTeaser({
  localHref,
  giftTeaserBadge,
  giftTeaserTitle,
  giftTeaserDesc,
  customizeVoucher,
}: Pick<
  ExperiencesBottomTeasersProps,
  'localHref' | 'giftTeaserBadge' | 'giftTeaserTitle' | 'giftTeaserDesc' | 'customizeVoucher'
>) {
  return (
    <div className="rounded-2xl border border-sky-500/25 bg-slate-900/80 p-6 sm:p-10 flex flex-col md:flex-row items-center justify-between gap-6 sd-panel-lift">
      <div className="flex flex-col sm:flex-row items-center gap-6 min-w-0">
        <div className="w-40 sm:w-44 shrink-0">
          <img
            src={SKYLINE_GIFT_CARD.image}
            alt=""
            aria-hidden="true"
            width={GIFT_CARD_ART.width}
            height={GIFT_CARD_ART.height}
            loading="lazy"
            decoding="async"
            className="w-full h-auto block rounded-xl"
          />
        </div>
        <div className="space-y-2 text-center sm:text-start min-w-0">
          <div className="inline-flex items-center gap-2 text-xs font-mono text-sky-400 font-semibold">
            <Gift className="w-4 h-4" aria-hidden="true" />
            <span>{giftTeaserBadge}</span>
          </div>
          <h2 className="text-2xl sm:text-3xl font-bold text-white leading-[1.2]">
            {giftTeaserTitle}
          </h2>
          <p className="text-slate-300 text-sm max-w-xl">{giftTeaserDesc}</p>
        </div>
      </div>
      {/* Wraps on phones: a no-wrap label made the page ~359px wide at 320px. */}
      <Link
        href={localHref('/gifts')}
        data-ui-control="button"
        data-button-variant="primary"
        className={buttonClassName('primary', 'lg', 'text-center sm:whitespace-nowrap shrink-0 min-h-[44px]')}
      >
        <Gift className="w-5 h-5" aria-hidden="true" />
        <span>{customizeVoucher}</span>
      </Link>
    </div>
  );
}
