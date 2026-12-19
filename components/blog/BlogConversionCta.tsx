'use client';

import React from 'react';
import Link from 'next/link';
import { Plane, Award, Gift, Compass, HeartPulse, GraduationCap, Users, ArrowLeft, ArrowRight } from 'lucide-react';
import { BrandMark } from '@/components/brand/BrandLogo';
import { buttonClassName } from '@/components/ui/Button';
import { FACILITY_INFO } from '@/lib/config/facility-info';
import type { BlogCtaTarget } from '@/lib/data/blog-categories';
import type { Language } from '@/lib/i18n/languages';
import { localizeInternalHref } from '@/lib/i18n/locale-routing';
import { useNamespaceCopyForLanguage } from '@/lib/i18n/use-namespace-copy';
import { BLOG_CTA_NAMESPACE_COPY_HE, type BlogCtaNamespaceCopy } from './blog-cta-he';

interface BlogConversionCtaProps {
  target: BlogCtaTarget;
  language?: Language;
  initialCopy?: BlogCtaNamespaceCopy;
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
    accentColor: 'border-sky-500/25 text-sky-400',
  },
  experiences: {
    href: '/experiences#world-routes',
    icon: Compass,
    accentColor: 'border-orange-500/30 text-orange-400',
  },
  vouchers: {
    href: '/gifts',
    icon: Gift,
    accentColor: 'border-amber-500/30 text-amber-400',
  },
  fear_of_flying: {
    href: '/fear-of-flying',
    icon: HeartPulse,
    accentColor: 'border-emerald-500/30 text-emerald-400',
  },
  ground_school: {
    href: '/ground-school',
    icon: GraduationCap,
    accentColor: 'border-sky-500/30 text-sky-400',
  },
  workshops: {
    href: '/workshops',
    icon: Users,
    accentColor: 'border-amber-500/30 text-amber-400',
  },
  general_booking: {
    href: '/book?package=captains-command-60',
    icon: Plane,
    accentColor: 'border-sky-500/25 text-sky-400',
  },
};

export function BlogConversionCta({ target, language = 'he', initialCopy }: BlogConversionCtaProps) {
  const meta = CTA_META[target] ?? CTA_META.general_booking;
  const namespaceCopy = useNamespaceCopyForLanguage(
    'blog-cta',
    language,
    initialCopy ? language : 'he',
    initialCopy ?? BLOG_CTA_NAMESPACE_COPY_HE
  );
  const copy = namespaceCopy.targets[target] ?? namespaceCopy.targets.general_booking;
  const Icon = meta.icon;
  const isRTL = language === 'he' || language === 'ar';
  const ArrowIcon = isRTL ? ArrowLeft : ArrowRight;
  const localizedHref = localizeInternalHref(meta.href, language);
  const whatsappLabel = namespaceCopy.whatsappLabel;

  return (
    <aside
      aria-label={copy.title}
      className={`my-12 p-6 sm:p-8 rounded-3xl bg-slate-900/80 border ${meta.accentColor} relative overflow-hidden`}
    >
      <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div className="max-w-xl">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-mono font-semibold bg-slate-900/80 border border-slate-700/60 mb-3">
            <Icon className="w-3.5 h-3.5 shrink-0" />
            <span>{copy.badge}</span>
          </div>
          <h3 className="text-xl sm:text-2xl font-bold text-white tracking-tight mb-2">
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
