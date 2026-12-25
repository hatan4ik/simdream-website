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
import { useLocalizedInternalHref } from './navbar/use-localized-internal-href';

export function Footer() {
  const { t, language, isRTL } = useLanguage();
  const localHref = useLocalizedInternalHref();
  const liveStatus = useLiveFacilityStatus();
  // Read in the browser: a render-time read froze the build year into prerendered pages (E2E-12).
  const year = useClientValue(() => new Date().getFullYear());
  const legalEntityName =
    language === 'he' ? FACILITY_INFO.legalNameHe : FACILITY_INFO.legalNameEn;
  const regLabel = t.footer.companyRegLabel;

  return (
    // Safe-area padding below clears the iPhone home indicator when installed.
    <footer className="bg-slate-950 border-t border-slate-900 text-slate-400 text-sm">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-10 pb-[max(2.5rem,env(safe-area-inset-bottom))] md:pt-16 md:pb-[max(4rem,env(safe-area-inset-bottom))]">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8 md:gap-10">
          {/* Brand & Mission */}
          <div className="space-y-4">
            <div>
              <BrandLogo className="h-7 w-auto" />
              <p className="mt-1.5 text-xs text-orange-400 font-semibold leading-relaxed">{t.nav.brandSub}</p>
            </div>
            <p className="text-sm text-slate-400 leading-relaxed">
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
          <div>
            <h2 className="text-sm font-semibold text-white mb-4">
              {t.footer.flightExperiences}
            </h2>
            <ul className="space-y-1 text-sm">
              <li>
                <Link href={localHref('/book?package=discovery-30')} className="inline-flex min-h-11 md:min-h-0 items-center py-1.5 md:py-1 hover:text-sky-400 transition-colors">
                  {t.packages['pkg-discovery-30'].title}
                </Link>
              </li>
              <li>
                <Link href={localHref('/book?package=captains-command-60')} className="inline-flex min-h-11 md:min-h-0 items-center py-1.5 md:py-1 hover:text-sky-400 transition-colors">
                  {t.packages['pkg-captain-60'].title}
                </Link>
              </li>
              <li>
                <Link href={localHref('/book?package=ultimate-aviator-90')} className="inline-flex min-h-11 md:min-h-0 items-center py-1.5 md:py-1 hover:text-sky-400 transition-colors">
                  {t.packages['pkg-ultimate-90'].title}
                </Link>
              </li>
              <li>
                <Link href={localHref('/book?package=grand-odyssey-120')} className="inline-flex min-h-11 md:min-h-0 items-center py-1.5 md:py-1 hover:text-sky-400 transition-colors">
                  {t.packages['pkg-grand-120'].title}
                </Link>
              </li>
              <li>
                <Link href={localHref('/experiences')} className="inline-flex min-h-11 md:min-h-0 items-center py-1.5 md:py-1 hover:text-sky-400 transition-colors">
                  {t.nav.experiences}
                </Link>
              </li>
              <li>
                <Link href={localHref('/subscriptions')} className="inline-flex min-h-11 md:min-h-0 items-center py-1.5 md:py-1 hover:text-sky-400 transition-colors">
                  {t.nav.subscriptions}
                </Link>
              </li>
              <li>
                <Link href={localHref('/fear-of-flying')} className="inline-flex min-h-11 md:min-h-0 items-center py-1.5 md:py-1 hover:text-sky-400 transition-colors">
                  {t.nav.fearOfFlying}
                </Link>
              </li>
              <li>
                <Link href={localHref('/offers')} className="inline-flex min-h-11 md:min-h-0 items-center py-1.5 md:py-1 hover:text-sky-400 transition-colors">
                  {getOffersNavLabel(language)}
                </Link>
              </li>
              <li>
                <Link href={localHref('/crew-club')} className="inline-flex min-h-11 md:min-h-0 items-center py-1.5 md:py-1 hover:text-sky-400 transition-colors">
                  {getCrewClubNavLabel(language)}
                </Link>
              </li>
              <li>
                <Link href={localHref('/gifts')} className="inline-flex min-h-11 md:min-h-0 items-center gap-1 py-1.5 md:py-1 hover:text-sky-400 transition-colors text-sky-400 font-semibold">
                  <span>{t.nav.vouchers}</span>
                  <ArrowRight className={`w-3.5 h-3.5 shrink-0 ${isRTL ? 'rotate-180' : ''}`} aria-hidden="true" />
                </Link>
              </li>
            </ul>
          </div>

          {/* Corporate, About & Legal */}
          <div>
            <h2 className="text-sm font-semibold text-white mb-4">
              {t.footer.aviationCorporate}
            </h2>
            <ul className="space-y-1 text-sm">
              <li>
                <Link href={localHref('/about')} className="inline-flex min-h-11 md:min-h-0 items-center py-1.5 md:py-1 hover:text-sky-400 transition-colors">
                  {t.nav.about}
                </Link>
              </li>
              <li>
                <Link href={localHref('/pro')} className="inline-flex min-h-11 md:min-h-0 items-center py-1.5 md:py-1 hover:text-sky-400 transition-colors">
                  {t.nav.simulator}
                </Link>
              </li>
              <li>
                <Link href={localHref('/book?package=airline-assessment-prep')} className="inline-flex min-h-11 md:min-h-0 items-center py-1.5 md:py-1 hover:text-sky-400 transition-colors">
                  {t.packages['pkg-assessment-prep-120'].title}
                </Link>
              </li>
              <li>
                <Link href={localHref('/ground-school')} className="inline-flex min-h-11 md:min-h-0 items-center py-1.5 md:py-1 hover:text-sky-400 transition-colors">
                  {t.nav.groundSchool}
                </Link>
              </li>
              <li>
                <Link href={localHref('/workshops')} className="inline-flex min-h-11 md:min-h-0 items-center py-1.5 md:py-1 hover:text-sky-400 transition-colors">
                  {t.nav.workshops}
                </Link>
              </li>
              <li>
                <Link href={localHref('/blog')} className="inline-flex min-h-11 md:min-h-0 items-center py-1.5 md:py-1 hover:text-sky-400 transition-colors">
                  {t.nav.blog}
                </Link>
              </li>
              <li>
                <Link href={localHref('/rules')} className="inline-flex min-h-11 md:min-h-0 items-center gap-1.5 py-1.5 md:py-1 hover:text-sky-400 transition-colors text-slate-300">
                  <FileText className="w-3.5 h-3.5 text-sky-400 shrink-0" aria-hidden="true" />
                  <span>{t.footer.termsRules}</span>
                </Link>
              </li>
              <li>
                <Link href={localHref('/privacy-policy')} className="inline-flex min-h-11 md:min-h-0 items-center gap-1.5 py-1.5 md:py-1 hover:text-sky-400 transition-colors text-slate-300">
                  <ShieldCheck className="w-3.5 h-3.5 text-emerald-400 shrink-0" aria-hidden="true" />
                  <span>{t.footer.privacyPolicy}</span>
                </Link>
              </li>
              <li>
                <Link href={localHref('/accessibility')} className="inline-flex min-h-11 md:min-h-0 items-center gap-1.5 py-1.5 md:py-1 hover:text-sky-400 transition-colors text-slate-300">
                  <Accessibility className="w-3.5 h-3.5 text-sky-400 shrink-0" aria-hidden="true" />
                  <span>{ACCESSIBILITY_FOOTER_LABEL[language] ?? ACCESSIBILITY_FOOTER_LABEL.en}</span>
                </Link>
              </li>
              <li>
                <Link href={localHref('/refund')} className="inline-flex min-h-11 md:min-h-0 items-center gap-1.5 py-1.5 md:py-1 hover:text-sky-400 transition-colors text-slate-300">
                  <RotateCcw className="w-3.5 h-3.5 text-amber-400 shrink-0" aria-hidden="true" />
                  <span>{t.footer.cancelTransaction}</span>
                </Link>
              </li>
              <li>
                <Link href={localHref('/dashboard')} className="inline-flex min-h-11 md:min-h-0 items-center py-1.5 md:py-1 hover:text-sky-400 transition-colors">
                  {t.nav.logbook}
                </Link>
              </li>
            </ul>
          </div>

          {/* Contact & Hours */}
          <div>
            <h2 className="text-sm font-semibold text-white mb-4">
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
                  <br />
                  <span className="text-xs leading-relaxed text-slate-400">{t.contact.addressNote}</span>
                </a>
              </li>
              <li className="flex items-center gap-2.5">
                <Phone className="w-4 h-4 text-sky-400 shrink-0" aria-hidden="true" />
                <a
                  href={FACILITY_INFO.contact.phoneHref}
                  dir="ltr"
                  className="inline-flex min-h-11 md:min-h-0 items-center hover:text-sky-400 transition-colors font-mono tabular-nums break-words min-w-0"
                >
                  {FACILITY_INFO.contact.phoneDisplay} ({FACILITY_INFO.contact.phoneInternational})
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
                <p className="font-mono tabular-nums text-xs sm:text-sm"><BidiText text={t.footer.hoursWeek} /></p>
              </li>
            </ul>
          </div>
        </div>

        {/* Official Facility Rules & Privacy Policy Summary Drawer at the Bottom */}
        <div className="border-t border-slate-900 mt-10 md:mt-12 pt-6 space-y-3">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <details
              {...({ name: 'footer-legal' } as React.DetailsHTMLAttributes<HTMLDetailsElement>)}
              className="group rounded-xl border border-slate-800/80 bg-slate-900/40 px-4 py-3 text-xs"
            >
              <summary className="min-h-11 cursor-pointer list-none flex items-center justify-between gap-2 text-xs sm:text-sm font-medium text-slate-300 hover:text-white rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400">
                <span className="flex items-center gap-2">
                  <FileText aria-hidden="true" className="w-3.5 h-3.5 text-sky-400 shrink-0" />
                  <span>{t.footer.rulesDrawerTitle}</span>
                </span>
                <ChevronDown
                  aria-hidden="true"
                  className="w-4 h-4 text-slate-500 transition-transform group-open:rotate-180 shrink-0"
                />
              </summary>
              <div className="mt-3 pt-3 border-t border-slate-800/80 space-y-2 text-xs leading-relaxed text-slate-400">
                <p>{t.footer.rulesPoint1}</p>
                <p>{t.footer.rulesPoint2}</p>
                <p>{t.footer.rulesPoint3}</p>
                <p className="pt-1">
                  <Link href={localHref('/rules')} className="inline-flex min-h-11 md:min-h-0 items-center text-sky-400 hover:underline font-semibold">
                    {t.footer.readFullRules}
                  </Link>
                </p>
              </div>
            </details>

            <details
              {...({ name: 'footer-legal' } as React.DetailsHTMLAttributes<HTMLDetailsElement>)}
              className="group rounded-xl border border-slate-800/80 bg-slate-900/40 px-4 py-3 text-xs"
            >
              <summary className="min-h-11 cursor-pointer list-none flex items-center justify-between gap-2 text-xs sm:text-sm font-medium text-slate-300 hover:text-white rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400">
                <span className="flex items-center gap-2">
                  <ShieldCheck aria-hidden="true" className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                  <span>{t.footer.privacyDrawerTitle}</span>
                </span>
                <ChevronDown
                  aria-hidden="true"
                  className="w-4 h-4 text-slate-500 transition-transform group-open:rotate-180 shrink-0"
                />
              </summary>
              <div className="mt-3 pt-3 border-t border-slate-800/80 space-y-2 text-xs leading-relaxed text-slate-400">
                <p>{t.footer.privacyPoint1}</p>
                <p>{t.footer.privacyPoint2}</p>
                <p className="pt-1">
                  <Link href={localHref('/privacy-policy')} className="inline-flex min-h-11 md:min-h-0 items-center text-emerald-400 hover:underline font-semibold">
                    {t.footer.readFullPrivacy}
                  </Link>
                </p>
              </div>
            </details>
          </div>
        </div>

        {/* Bottom Bar & Disclaimer */}
        <div className="border-t border-slate-900 mt-6 pt-6 flex flex-col md:flex-row items-center justify-between gap-4 text-xs leading-relaxed text-slate-400">
          <div className="flex flex-wrap items-center justify-center md:justify-start gap-x-4 gap-y-2">
            <p>
              &copy; {year} {legalEntityName} ({regLabel}{' '}
              <bdi dir="ltr" className="font-mono tabular-nums">{FACILITY_INFO.companyRegistrationNumber}</bdi>). {t.footer.rightsReserved}
            </p>
            <Link href={localHref('/rules')} className="inline-flex min-h-11 md:min-h-0 items-center text-slate-400 hover:text-sky-400 underline underline-offset-2">
              {t.footer.termsRules}
            </Link>
            <Link href={localHref('/privacy-policy')} className="inline-flex min-h-11 md:min-h-0 items-center text-slate-400 hover:text-sky-400 underline underline-offset-2">
              {t.footer.privacyPolicy}
            </Link>
            <Link href={localHref('/accessibility')} className="inline-flex min-h-11 md:min-h-0 items-center text-slate-400 hover:text-sky-400 underline underline-offset-2">
              {ACCESSIBILITY_FOOTER_LABEL[language] ?? ACCESSIBILITY_FOOTER_LABEL.en}
            </Link>
            <Link href={localHref('/refund')} className="inline-flex min-h-11 md:min-h-0 items-center text-slate-400 hover:text-sky-400 underline underline-offset-2">
              {t.footer.cancelTransaction}
            </Link>
            <ConsentSettingsLink className="inline-flex min-h-11 md:min-h-0 items-center text-slate-400 hover:text-sky-400 underline underline-offset-2" />
            <Link href={localHref('/pro')} className="inline-flex min-h-11 md:min-h-0 items-center text-slate-400 hover:text-sky-400 underline underline-offset-2">
              {t.footer.proTraining}
            </Link>
          </div>
          <p className="max-w-xl text-center md:text-end">
            {t.footer.disclaimer}
          </p>
        </div>
      </div>
    </footer>
  );
}
