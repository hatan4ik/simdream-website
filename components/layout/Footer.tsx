'use client';

import React from 'react';
import Link from 'next/link';
import { MapPin, Phone, Mail, Clock, ChevronDown, FileText, ShieldCheck, ArrowRight, RotateCcw, Accessibility } from 'lucide-react';
import { BrandLogo } from '@/components/brand/BrandLogo';
import { BidiText } from '@/components/ui/BidiText';
import { useLanguage } from '@/lib/i18n/language-context';
import { LanguageSelector } from './LanguageSelector';
import { UiThemeSwitcher } from './UiThemeSwitcher';
import { CockpitToneSwitcher } from './CockpitToneSwitcher';
import { FACILITY_INFO, formatFacilityStatusHeadline } from '@/lib/config/facility-info';
import { useLiveFacilityStatus } from '@/lib/config/use-live-facility-status';
import { useClientValue } from '@/lib/ui/use-client-value';
import { SOCIAL_CHANNELS } from './social-channels';
import { getCrewClubNavLabel } from '@/lib/loyalty/nav-label';
import { getOffersNavLabel } from '@/lib/offers/nav-label';
import { ConsentSettingsLink } from '@/components/consent';
import { ACCESSIBILITY_FOOTER_LABEL } from '@/lib/legal/accessibility-label';
import { LEGAL_PATHS } from '@/lib/legal/anchors';
import { useLocalizedInternalHref } from './navbar/use-localized-internal-href';

interface FooterLinkItem {
  href: string;
  label: string;
  icon?: React.ElementType;
  iconClassName?: string;
  linkClassName?: string;
  trailingArrow?: boolean;
  desktopOnly?: boolean;
}

function FooterCollapsibleColumn({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <div>
      <h2 className="hidden md:block text-sm font-semibold text-white mb-4">{title}</h2>
      <div className="hidden md:block">{children}</div>
      {/* Non-exclusive mobile disclosure keeps every link in the DOM while cutting scroll wall. */}
      <details className="group md:hidden border-b border-slate-800/80 pb-2">
        <summary className="min-h-12 cursor-pointer list-none flex items-center justify-between gap-2 text-base font-semibold text-white rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400">
          <span>{title}</span>
          <ChevronDown
            aria-hidden="true"
            className="w-4 h-4 text-slate-400 transition-transform group-open:rotate-180 shrink-0"
          />
        </summary>
        <div className="pt-2 pb-2">{children}</div>
      </details>
    </div>
  );
}

const FOOTER_LINK_CLASS = 'inline-flex min-h-11 md:min-h-0 items-center py-1.5 md:py-1 hover:text-sky-400 transition-colors';
const FOOTER_LEGAL_LINK_CLASS = 'inline-flex min-h-11 md:min-h-0 items-center text-slate-400 hover:text-sky-400 underline underline-offset-2';

function FooterLegalDrawer({
  icon: Icon,
  iconClassName,
  title,
  points,
  href,
  linkLabel,
  linkClassName,
}: {
  icon: React.ElementType;
  iconClassName: string;
  title: string;
  points: readonly string[];
  href: string;
  linkLabel: string;
  linkClassName: string;
}) {
  return (
    <details
      {...({ name: 'footer-legal' } as React.DetailsHTMLAttributes<HTMLDetailsElement>)}
      className="group rounded-xl border border-slate-800/80 bg-slate-900/40 px-4 py-3 text-xs"
    >
      <summary className="min-h-11 cursor-pointer list-none flex items-center justify-between gap-2 text-xs sm:text-sm font-medium text-slate-300 hover:text-white rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400">
        <span className="flex items-center gap-2">
          <Icon aria-hidden="true" className={`w-3.5 h-3.5 shrink-0 ${iconClassName}`} />
          <span>{title}</span>
        </span>
        <ChevronDown
          aria-hidden="true"
          className="w-4 h-4 text-slate-500 transition-transform group-open:rotate-180 shrink-0"
        />
      </summary>
      <div className="mt-3 pt-3 border-t border-slate-800/80 space-y-2 text-xs leading-relaxed text-slate-400">
        {points.map((point) => (
          <p key={point}>{point}</p>
        ))}
        <p className="pt-1">
          <Link href={href} className={`inline-flex min-h-11 md:min-h-0 items-center hover:underline font-semibold ${linkClassName}`}>
            {linkLabel}
          </Link>
        </p>
      </div>
    </details>
  );
}

export function Footer() {
  const { t, language, isRTL } = useLanguage();
  const localHref = useLocalizedInternalHref();
  const liveStatus = useLiveFacilityStatus();
  // Read in the browser: a render-time read froze the build year into prerendered pages (E2E-12).
  const year = useClientValue(() => new Date().getFullYear());
  const legalEntityName =
    language === 'he' ? FACILITY_INFO.legalNameHe : FACILITY_INFO.legalNameEn;
  const regLabel = t.footer.companyRegLabel;
  const accessibilityLabel = ACCESSIBILITY_FOOTER_LABEL[language] ?? ACCESSIBILITY_FOOTER_LABEL.en;

  const quickLinks: readonly FooterLinkItem[] = [
    { href: '/book?package=discovery-30', label: t.packages['pkg-discovery-30'].title },
    { href: '/book?package=captains-command-60', label: t.packages['pkg-captain-60'].title },
    { href: '/book?package=ultimate-aviator-90', label: t.packages['pkg-ultimate-90'].title },
    { href: '/book?package=grand-odyssey-120', label: t.packages['pkg-grand-120'].title },
    { href: '/experiences', label: t.nav.experiences },
    { href: '/subscriptions', label: t.nav.subscriptions },
    { href: '/fear-of-flying', label: t.nav.fearOfFlying },
    { href: '/offers', label: getOffersNavLabel(language) },
    { href: '/crew-club', label: getCrewClubNavLabel(language) },
    { href: '/gifts', label: t.nav.vouchers, linkClassName: 'gap-1 text-sky-400 font-semibold', trailingArrow: true },
  ];

  const corporateLinks: readonly FooterLinkItem[] = [
    { href: '/about', label: t.nav.about },
    { href: '/pro', label: t.nav.simulator },
    { href: '/book?package=airline-assessment-prep', label: t.packages['pkg-assessment-prep-120'].title },
    { href: '/ground-school', label: t.nav.groundSchool },
    { href: '/workshops', label: t.nav.workshops },
    { href: '/blog', label: t.nav.blog },
    { href: '/rules', label: t.footer.termsRules, icon: FileText, iconClassName: 'text-sky-400', linkClassName: 'gap-1.5 text-slate-300', desktopOnly: true },
    { href: '/privacy-policy', label: t.footer.privacyPolicy, icon: ShieldCheck, iconClassName: 'text-emerald-400', linkClassName: 'gap-1.5 text-slate-300', desktopOnly: true },
    { href: '/accessibility', label: accessibilityLabel, icon: Accessibility, iconClassName: 'text-sky-400', linkClassName: 'gap-1.5 text-slate-300', desktopOnly: true },
    { href: '/refund', label: t.footer.cancelTransaction, icon: RotateCcw, iconClassName: 'text-amber-400', linkClassName: 'gap-1.5 text-slate-300', desktopOnly: true },
    { href: '/dashboard', label: t.nav.logbook },
  ];

  const bottomLegalLinks: readonly { href: string; label: string }[] = [
    { href: '/rules', label: t.footer.termsRules },
    { href: LEGAL_PATHS.intellectualProperty, label: t.footer.ipNoticeLink },
    { href: '/privacy-policy', label: t.footer.privacyPolicy },
    { href: '/accessibility', label: accessibilityLabel },
    { href: '/refund', label: t.footer.cancelTransaction },
  ];

  const renderColumnLinks = (items: readonly FooterLinkItem[]) => (
    <ul className="space-y-1 text-sm">
      {items.map(({ href, label, icon: Icon, iconClassName, linkClassName, trailingArrow, desktopOnly }) => (
        <li key={href} className={desktopOnly ? 'hidden md:block' : undefined}>
          <Link
            href={localHref(href)}
            className={linkClassName ? `${FOOTER_LINK_CLASS} ${linkClassName}` : FOOTER_LINK_CLASS}
          >
            {Icon && <Icon className={`w-3.5 h-3.5 shrink-0 ${iconClassName ?? ''}`} aria-hidden="true" />}
            {Icon || trailingArrow ? <span>{label}</span> : label}
            {trailingArrow && (
              <ArrowRight className={`w-3.5 h-3.5 shrink-0 ${isRTL ? 'rotate-180' : ''}`} aria-hidden="true" />
            )}
          </Link>
        </li>
      ))}
    </ul>
  );

  return (
    // Safe-area padding below clears the iPhone home indicator when installed.
    <footer className="bg-slate-950 border-t border-slate-900 text-slate-400 text-sm">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-10 pb-[max(2.5rem,env(safe-area-inset-bottom))] md:pt-16 md:pb-[max(4rem,env(safe-area-inset-bottom))]">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8 md:gap-10">
          {/* Brand & Mission */}
          <div className="space-y-4">
            <div>
              <BrandLogo className="h-7 w-auto" />
              <p className="hidden sm:block mt-1.5 text-xs text-orange-400 font-semibold leading-relaxed">{t.nav.brandSub}</p>
            </div>
            <p className="hidden sm:block text-sm text-slate-400 leading-relaxed">
              {t.footer.missionDesc}
            </p>
            {/* Reserved height so the status appearing after mount causes no layout shift. */}
            <div className="min-h-6 pt-2">
              {liveStatus && (
                <div
                  className={`flex items-center gap-2 text-xs font-medium tabular-nums ${
                    liveStatus.isOpen ? 'text-emerald-400' : 'text-amber-400'
                  }`}
                >
                  <span
                    aria-hidden="true"
                    className={`h-2 w-2 rounded-full shrink-0 ${
                      liveStatus.isOpen ? 'bg-emerald-500' : 'bg-amber-400'
                    }`}
                  />
                  <span><BidiText text={formatFacilityStatusHeadline(liveStatus, language)} /></span>
                </div>
              )}
            </div>

            {/* Official channels, as on the live site's header. Brand names need no translation. */}
            <ul className="flex items-center gap-2" aria-label={t.footer.socialChannelsLabel}>
              {SOCIAL_CHANNELS.map(({ name, href, icon: Icon, iconClassName, hoverClassName }) => (
                <li key={name}>
                  <a
                    href={href}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={name}
                    className={`flex h-11 w-11 items-center justify-center rounded-lg border border-slate-800 bg-slate-900/70 transition-colors ${iconClassName} ${hoverClassName}`}
                  >
                    <Icon aria-hidden="true" className="h-4 w-4" />
                  </a>
                </li>
              ))}
            </ul>

            <div className="pt-2 flex items-center gap-2 flex-wrap">
              <UiThemeSwitcher variant="compact" />
              <CockpitToneSwitcher variant="compact" />
              <LanguageSelector placement="up" />
            </div>
          </div>

          {/* Quick Links */}
          <FooterCollapsibleColumn title={t.footer.flightExperiences}>
            {renderColumnLinks(quickLinks)}
          </FooterCollapsibleColumn>

          {/* Corporate, About & Legal */}
          <FooterCollapsibleColumn title={t.footer.aviationCorporate}>
            {renderColumnLinks(corporateLinks)}
          </FooterCollapsibleColumn>

          {/* Contact & Hours */}
          <div>
            <h2 className="text-base md:text-sm font-semibold text-white mb-4">
              {t.footer.locationHours}
            </h2>
            <ul className="space-y-3 text-sm leading-relaxed">
              <li className="flex items-start gap-2.5">
                <MapPin className="w-4 h-4 text-sky-400 shrink-0 mt-1" aria-hidden="true" />
                <a
                  href={FACILITY_INFO.googleMapsUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="hover:text-sky-400 transition-colors min-w-0"
                >
                  {t.contact.addressLine1}, {t.contact.addressLine2}
                  <span className="hidden sm:inline">
                    <br />
                    <span className="text-xs leading-relaxed text-slate-400">{t.contact.addressNote}</span>
                  </span>
                </a>
              </li>
              <li className="flex items-center gap-2.5">
                <Phone className="w-4 h-4 text-sky-400 shrink-0" aria-hidden="true" />
                <a
                  href={FACILITY_INFO.contact.phoneHref}
                  dir="ltr"
                  className="inline-flex min-h-11 md:min-h-0 items-center hover:text-sky-400 transition-colors font-mono tabular-nums break-words min-w-0"
                >
                  {FACILITY_INFO.contact.phoneDisplay}
                  <span className="hidden sm:inline">&nbsp;({FACILITY_INFO.contact.phoneInternational})</span>
                </a>
              </li>
              <li className="flex items-center gap-2.5">
                <Mail className="w-4 h-4 text-sky-400 shrink-0" aria-hidden="true" />
                <a
                  href={FACILITY_INFO.contact.emailHref}
                  dir="ltr"
                  className="inline-flex min-h-11 md:min-h-0 items-center hover:text-sky-400 transition-colors break-all sm:break-normal min-w-0"
                >
                  {FACILITY_INFO.contact.email}
                </a>
              </li>
              <li className="flex items-center gap-2.5">
                <Clock className="w-4 h-4 text-sky-400 shrink-0" aria-hidden="true" />
                <p className="font-mono tabular-nums text-sm"><BidiText text={t.footer.hoursWeek} /></p>
              </li>
            </ul>
          </div>
        </div>

        {/* Official Facility Rules & Privacy Policy Summary Drawer at the Bottom (desktop; mobile has direct links below) */}
        <div className="hidden md:block border-t border-slate-900 mt-12 pt-6 space-y-3">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <FooterLegalDrawer
              icon={FileText}
              iconClassName="text-sky-400"
              title={t.footer.rulesDrawerTitle}
              points={[t.footer.rulesPoint1, t.footer.rulesPoint2, t.footer.rulesPoint3]}
              href={localHref('/rules')}
              linkLabel={t.footer.readFullRules}
              linkClassName="text-sky-400"
            />
            <FooterLegalDrawer
              icon={ShieldCheck}
              iconClassName="text-emerald-400"
              title={t.footer.privacyDrawerTitle}
              points={[t.footer.privacyPoint1, t.footer.privacyPoint2]}
              href={localHref('/privacy-policy')}
              linkLabel={t.footer.readFullPrivacy}
              linkClassName="text-emerald-400"
            />
          </div>
        </div>

        {/* Bottom Bar & Disclaimer */}
        <div className="border-t border-slate-900 mt-8 md:mt-6 pt-6 space-y-3 text-sm sm:text-xs leading-relaxed text-slate-400">
          <div className="flex flex-col md:flex-row items-center justify-between gap-4">
            <div className="flex flex-wrap items-center justify-center md:justify-start gap-x-4 gap-y-1 sm:gap-y-2">
              <p>
                &copy; {year} {legalEntityName} ({regLabel}{' '}
                <bdi dir="ltr" className="font-mono tabular-nums">{FACILITY_INFO.companyRegistrationNumber}</bdi>). {t.footer.rightsReserved}
              </p>
              {bottomLegalLinks.map(({ href, label }) => (
                <Link key={href} href={localHref(href)} className={FOOTER_LEGAL_LINK_CLASS}>
                  {label}
                </Link>
              ))}
              <ConsentSettingsLink className={FOOTER_LEGAL_LINK_CLASS} />
              <Link href={localHref('/pro')} className={FOOTER_LEGAL_LINK_CLASS}>
                {t.footer.proTraining}
              </Link>
            </div>
            <p className="max-w-xl text-center md:text-end">
              {t.footer.disclaimer}
            </p>
          </div>
          <p className="hidden sm:block text-center md:text-start text-slate-400">
            {t.footer.proprietaryNotice}{' '}
            <Link
              href={localHref(LEGAL_PATHS.intellectualProperty)}
              className="text-sky-400 hover:text-sky-300 underline underline-offset-2 whitespace-nowrap"
            >
              {t.footer.ipNoticeLink}
            </Link>
          </p>
        </div>
      </div>
    </footer>
  );
}
