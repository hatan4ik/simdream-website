'use client';

import React from 'react';
import {
  MapPin,
  Phone,
  Mail,
  Clock,
  Navigation,
  MessageCircle,
  ExternalLink,
  UserCheck,
  ShieldCheck,
  Compass,
} from 'lucide-react';
import { Badge } from '@/components/ui/Badge';
import { Card } from '@/components/ui/Card';
import { ArrivalRoutePlanner } from '@/components/contact/ArrivalRoutePlanner';
import { DispatchInquiryForm } from '@/components/contact/DispatchInquiryForm';
import type { ContactCopy } from '@/components/contact/contact-copy';
import { CONTACT_COPY_HE } from '@/components/contact/contact-copy-he';
import { useLanguage } from '@/lib/i18n/language-context';
import type { Language } from '@/lib/i18n/languages';
import { useNamespaceCopy } from '@/lib/i18n/use-namespace-copy';
import {
  FACILITY_INFO,
  formatFacilityStatusHeadline,
  formatFacilityStatusSubline,
} from '@/lib/config/facility-info';
import { useLiveFacilityStatus } from '@/lib/config/use-live-facility-status';

interface ContactPageViewProps {
  initialLanguage?: Language;
  initialCopy?: ContactCopy;
}

export function ContactPageView({ initialLanguage, initialCopy }: ContactPageViewProps) {
  const { t, language } = useLanguage();
  const c = useNamespaceCopy(
    'contact',
    initialCopy ? (initialLanguage ?? 'he') : 'he',
    initialCopy ?? CONTACT_COPY_HE
  );

  // Live Israel Time & Facility Open/Closed Status (browser-only; null until mounted)
  const liveStatus = useLiveFacilityStatus(30_000);

  const liveStatusHeadline = liveStatus ? formatFacilityStatusHeadline(liveStatus, language) : '';
  const liveStatusSubline = liveStatus ? formatFacilityStatusSubline(liveStatus, language) : '';

  return (
    <div className="flex-1 w-full min-w-0 py-12 sm:py-16 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto space-y-14">
      {/* 1. HEADER */}
      <div className="text-center max-w-3xl mx-auto space-y-4">
        <Badge variant="sky">{t.contact.badge}</Badge>
        <h1 className="text-4xl sm:text-6xl font-bold text-white tracking-tight">
          {t.contact.title}
        </h1>
        <p className="text-slate-300 text-base sm:text-lg leading-relaxed">
          {t.contact.subtitle}
        </p>
      </div>

      {/* 2. KEY FACILITY RULES & MINIMUM AGE RIBBON (10+) */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 p-4 sm:p-5 rounded-2xl border border-slate-800 bg-slate-900/80 sd-panel-lift">
        <div className="flex items-center gap-3.5">
          <div className="w-10 h-10 rounded-xl bg-amber-500/15 border border-amber-500/40 text-amber-400 flex items-center justify-center shrink-0">
            <UserCheck aria-hidden="true" className="w-5 h-5" />
          </div>
          <div>
            <div className="text-xs font-mono text-amber-400 font-bold">
              {c.minAgeLabel}
            </div>
            <div className="text-sm sm:text-base font-bold text-white">
              {c.minAgeValue}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-3.5">
          <div className="w-10 h-10 rounded-xl bg-sky-500/15 border border-sky-500/40 text-sky-400 flex items-center justify-center shrink-0">
            <ShieldCheck aria-hidden="true" className="w-5 h-5" />
          </div>
          <div>
            <div className="text-xs font-mono text-sky-400 font-bold">
              {c.reservationPolicyLabel}
            </div>
            <div className="text-sm font-bold text-white">
              {c.reservationPolicyValue}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-3.5">
          <div className="w-10 h-10 rounded-xl bg-emerald-500/15 border border-emerald-500/40 text-emerald-400 flex items-center justify-center shrink-0">
            <Compass aria-hidden="true" className="w-5 h-5" />
          </div>
          <div>
            <div className="text-xs font-mono text-emerald-400 font-bold">
              {c.cockpitJumpseatsLabel}
            </div>
            <div className="text-sm font-bold text-white">
              {c.cockpitJumpseatsValue}
            </div>
          </div>
        </div>
      </div>

      {/* 3. CORE BUSINESS CARDS (ADDRESS, DYNAMIC HOURS, DIRECT PHONE & EMAIL) */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {/* Card 1: Facility address and directions */}
        <Card className="space-y-4 flex flex-col justify-between sd-card-lift" borderAccent="sky">
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <div className="w-10 h-10 rounded-lg bg-sky-500/10 border border-sky-500/30 text-sky-400 flex items-center justify-center">
                <MapPin aria-hidden="true" className="w-5 h-5" />
              </div>
            </div>
            <h2 className="text-lg font-bold text-white">{t.contact.addressTitle}</h2>
            <div className="text-slate-200 text-sm font-semibold space-y-0.5">
              <p>{t.contact.addressLine1}</p>
              <p className="text-slate-400 font-normal">{t.contact.addressLine2}</p>
            </div>
            <p className="text-xs text-slate-400 leading-relaxed">{t.contact.addressNote}</p>
          </div>

          <div className="pt-3 border-t border-slate-800/80 flex flex-wrap gap-2">
            <a
              href={FACILITY_INFO.googleMapsUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-sky-500/15 hover:bg-sky-500/25 border border-sky-500/40 text-sky-300 text-xs font-mono font-bold transition-colors"
            >
              <span>Google Maps</span>
              <ExternalLink aria-hidden="true" className="w-3.5 h-3.5" />
            </a>
            <a
              href={FACILITY_INFO.wazeNavigationUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 text-xs font-mono font-bold transition-colors"
            >
              <span>Waze</span>
              <Navigation aria-hidden="true" className="w-3.5 h-3.5 text-sky-400" />
            </a>
          </div>
        </Card>

        {/* Card 2: Dynamic Operating Hours & Real-Time IST Status */}
        <Card className="space-y-4 flex flex-col justify-between sd-card-lift" borderAccent="emerald">
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <div className="w-10 h-10 rounded-lg bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 flex items-center justify-center">
                <Clock aria-hidden="true" className="w-5 h-5" />
              </div>
              {liveStatus && (
                <span
                  className={`inline-flex items-center gap-1.5 text-xs px-2.5 py-0.5 rounded-full font-bold border ${
                    liveStatus.isOpen
                      ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
                      : 'bg-amber-500/15 border-amber-500/40 text-amber-300'
                  }`}
                >
                  <span
                    className={`w-1.5 h-1.5 rounded-full ${
                      liveStatus.isOpen ? 'bg-emerald-400' : 'bg-amber-400'
                    }`}
                  />
                  <span>{liveStatus.isOpen ? c.openNow : c.closedNow}</span>
                </span>
              )}
            </div>

            <h2 className="text-lg font-bold text-white">{t.contact.hoursTitle}</h2>

            <div className="text-slate-200 text-xs font-mono space-y-1.5 bg-slate-950/70 p-3 rounded-xl border border-slate-800/80">
              <div className="flex justify-between">
                <span className="text-slate-400">{c.sunThu}</span>
                <span className="font-bold text-white tabular-nums" dir="ltr">09:00 – 24:00</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">{c.friday}</span>
                <span className="font-bold text-white tabular-nums" dir="ltr">09:00 – 24:00</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">{c.saturday}</span>
                <span className="font-bold text-amber-300 tabular-nums" dir="ltr">09:00 – 24:00</span>
              </div>
            </div>
          </div>

          <div className="pt-3 border-t border-slate-800/80 space-y-0.5 text-xs leading-relaxed min-h-12">
            <p className={liveStatus?.isOpen ? 'text-emerald-400 font-bold' : 'text-amber-400 font-bold'}>
              {liveStatusHeadline}
            </p>
            <p className="text-slate-400">
              {liveStatusSubline}
            </p>
          </div>
        </Card>

        {/* Card 3: Direct Dispatch Phone, WhatsApp & Email */}
        <Card className="space-y-4 flex flex-col justify-between sd-card-lift" borderAccent="amber">
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <div className="w-10 h-10 rounded-lg bg-amber-500/10 border border-amber-500/30 text-amber-400 flex items-center justify-center">
                <Phone aria-hidden="true" className="w-5 h-5" />
              </div>
              <span className="text-xs font-mono px-2.5 py-0.5 rounded-full bg-amber-500/10 border border-amber-500/30 text-amber-300 font-bold">
                {t.contact.dispatchTitle}
              </span>
            </div>

            <h2 className="text-lg font-bold text-white">{t.contact.dispatchTitle}</h2>

            <div className="space-y-2 text-sm font-mono">
              <a
                href={FACILITY_INFO.contact.phoneHref}
                dir="ltr"
                className="flex items-center gap-2 text-white hover:text-sky-400 font-bold transition-colors"
              >
                <Phone aria-hidden="true" className="w-4 h-4 text-sky-400 shrink-0" />
                <span>{FACILITY_INFO.contact.phoneDisplay}</span>
                <span className="text-xs text-slate-400 font-normal">
                  ({FACILITY_INFO.contact.phoneInternational})
                </span>
              </a>

              <a
                href={FACILITY_INFO.contact.emailHref}
                dir="ltr"
                className="flex items-center gap-2 text-slate-200 hover:text-sky-400 transition-colors"
              >
                <Mail aria-hidden="true" className="w-4 h-4 text-amber-400 shrink-0" />
                <span>{FACILITY_INFO.contact.email}</span>
              </a>
            </div>
          </div>

          <div className="pt-3 border-t border-slate-800/80">
            <a
              href={FACILITY_INFO.contact.whatsappHref}
              target="_blank"
              rel="noopener noreferrer"
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/40 text-emerald-300 text-xs font-mono font-bold transition-colors"
            >
              <MessageCircle aria-hidden="true" className="w-4 h-4" />
              <span>{t.contact.chatWhatsApp}</span>
            </a>
          </div>
        </Card>
      </div>

      {/* 4. DYNAMIC GOOGLE MAPS ARRIVAL ROUTE PLANNER & TRANSIT CARDS */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
        <ArrivalRoutePlanner initialLanguage={initialLanguage} initialCopy={initialCopy} />

        {/* Right 5 Columns: Live Google Map Embed + Direct Inquiry Form */}
        <div className="lg:col-span-5 space-y-6">
          {/* Interactive Google Maps Embed for Gershon Shatz 36 */}
          <div className="rounded-2xl border border-slate-800 bg-slate-900/80 p-3 shadow-2xl space-y-2">
            <div className="flex items-center justify-between px-1 text-xs font-mono text-slate-300">
              <span className="inline-flex items-center gap-1.5">
                <MapPin aria-hidden="true" className="w-3.5 h-3.5 text-sky-400 shrink-0" />
                <span>{t.contact.addressLine1}</span>
              </span>
              <a
                href={FACILITY_INFO.googleMapsUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="text-sky-400 hover:underline"
              >
                Google Maps ↗
              </a>
            </div>
            <iframe
              title={`${t.contact.addressTitle} — ${t.contact.addressLine1}`}
              src={FACILITY_INFO.googleEmbedUrl.replace('&hl=en&', `&hl=${encodeURIComponent(language)}&`)}
              className="w-full h-64 rounded-xl border border-slate-800"
              loading="lazy"
              referrerPolicy="no-referrer-when-downgrade"
            />
          </div>

          {/* Direct Dispatch Contact Form */}
          <DispatchInquiryForm />
        </div>
      </div>
    </div>
  );
}
