import React from 'react';
import Link from 'next/link';
import { Plane, Award, Gift, Compass, HeartPulse, ArrowLeft, ArrowRight } from 'lucide-react';
import { BrandMark } from '@/components/brand/BrandLogo';
import { buttonClassName } from '@/components/ui/Button';
import { FACILITY_INFO } from '@/lib/config/facility-info';
import type { BlogCtaTarget } from '@/lib/data/blog-categories';
import { localizeInternalHref } from '@/lib/i18n/locale-routing';
import type { Language } from '@/lib/i18n/translations';
import { BLOG_CTA_COPY, BLOG_CTA_WHATSAPP_LABELS } from './blog-cta-copy';

interface BlogConversionCtaProps {
  target: BlogCtaTarget;
  language?: Language;
}

interface CtaMeta {
  href: string;
  icon: React.ComponentType<{ className?: string }>;
  accentColor: string;
}

const CTA_META: Record<BlogCtaTarget, CtaMeta> = {
  pro: {
    href: '/pro',
    icon: Award,
    accentColor: 'from-sky-950/40 border-sky-500/40 text-sky-400',
  },
  experiences: {
    href: '/experiences#world-routes',
    icon: Compass,
    accentColor: 'from-orange-950/40 border-orange-500/40 text-orange-400',
  },
  vouchers: {
    href: '/vouchers',
    icon: Gift,
    accentColor: 'from-amber-950/40 border-amber-500/40 text-amber-400',
  },
  fear_of_flying: {
    href: '/fear-of-flying',
    icon: HeartPulse,
    accentColor: 'from-emerald-950/40 border-emerald-500/40 text-emerald-400',
  },
  general_booking: {
    href: '/book?package=pkg-captain-60',
    icon: Plane,
    accentColor: 'from-sky-950/40 border-sky-500/40 text-sky-400',
  },
};

export function BlogConversionCta({ target, language = 'he' }: BlogConversionCtaProps) {
  const meta = CTA_META[target] ?? CTA_META.general_booking;
  const copyByTarget = BLOG_CTA_COPY[language] ?? BLOG_CTA_COPY.he;
  const copy = copyByTarget[target] ?? copyByTarget.general_booking;
  const Icon = meta.icon;
  const isRTL = language === 'he' || language === 'ar';
  const ArrowIcon = isRTL ? ArrowLeft : ArrowRight;
  const localizedHref = localizeInternalHref(meta.href, language);
  const whatsappLabel = BLOG_CTA_WHATSAPP_LABELS[language] ?? BLOG_CTA_WHATSAPP_LABELS.he;

  return (
    <aside
      aria-label={copy.title}
      className={`my-12 p-6 sm:p-8 rounded-3xl bg-gradient-to-br ${meta.accentColor} to-slate-950 border shadow-2xl relative overflow-hidden`}
    >
      <div className="absolute top-0 right-0 -mt-8 -mr-8 w-40 h-40 bg-sky-500/10 rounded-full blur-3xl pointer-events-none" />
      <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div className="max-w-xl">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-mono font-bold uppercase tracking-wider bg-slate-900/80 border border-slate-700/60 mb-3">
            <Icon className="w-3.5 h-3.5 shrink-0" />
            <span>{copy.badge}</span>
          </div>
          <h3 className="text-xl sm:text-2xl font-extrabold text-white tracking-tight mb-2">
            {copy.title}
          </h3>
          <p className="text-slate-300 text-sm sm:text-base leading-relaxed">
            {copy.description}
          </p>
        </div>

        <div className="flex flex-col sm:flex-row md:flex-col gap-3 shrink-0">
          <Link
            href={localizedHref}
            data-ui-control="button"
            data-button-variant="primary"
            className={buttonClassName('primary', 'lg')}
          >
            <BrandMark className="w-5 h-5 shrink-0" />
            <span>{copy.buttonLabel}</span>
            <ArrowIcon className="w-4 h-4 shrink-0" />
          </Link>
          <a
            href={FACILITY_INFO.contact.whatsappHref}
            target="_blank"
            rel="noopener noreferrer"
            data-ui-control="button"
            data-button-variant="secondary"
            className={buttonClassName('secondary', 'md')}
          >
            <span>{whatsappLabel}</span>
          </a>
        </div>
      </div>
    </aside>
  );
}
