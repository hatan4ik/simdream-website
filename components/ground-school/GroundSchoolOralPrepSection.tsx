'use client';

import {
  BookCheck,
  CalendarClock,
  ClipboardCheck,
  CloudSun,
  Compass,
  CreditCard,
  GraduationCap,
  Languages,
  MapPin,
  MessageSquareText,
  ShieldCheck,
  Target,
  Wallet,
} from 'lucide-react';
import { Badge } from '@/components/ui/Badge';
import { BidiText } from '@/components/ui/BidiText';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { IntlText } from '@/components/ui/IntlText';
import { GROUND_SCHOOL_INSTRUCTOR, GROUND_SCHOOL_ORAL_PREP } from '@/lib/ground-school/constants';
import type { GroundSchoolOralPrepCopy } from '@/lib/ground-school/copy/types';
import type { Language } from '@/lib/i18n/languages';
import { formatGroundSchoolTuition } from './format-tuition';

interface GroundSchoolOralPrepSectionProps {
  copy: GroundSchoolOralPrepCopy;
  language: Language;
  onSelectCheckout: () => void;
  onSelectInquiry: () => void;
}

const sessionIcons = [ClipboardCheck, CloudSun, Target] as const;
const benefitIcons = [Compass, GraduationCap, Languages, Wallet, BookCheck] as const;

export function GroundSchoolOralPrepSection({
  copy,
  language,
  onSelectCheckout,
  onSelectInquiry,
}: GroundSchoolOralPrepSectionProps) {
  const formattedTuition = formatGroundSchoolTuition(language, 'ppl-oral');

  return (
    <section
      id="oral-exam-prep"
      aria-labelledby="ground-school-oral-prep-title"
      className="scroll-mt-28 space-y-10 rounded-3xl border border-amber-500/30 bg-slate-900/40 p-5 sm:p-8"
    >
      <div className="grid min-w-0 items-start gap-6 lg:grid-cols-[minmax(0,1.15fr)_minmax(20rem,0.85fr)]">
        <div className="min-w-0 space-y-4">
          <Badge variant="amber">
            <BidiText text={copy.badge} />
          </Badge>
          <h2
            id="ground-school-oral-prep-title"
            className="text-pretty text-3xl font-bold tracking-tight text-white sm:text-4xl"
          >
            <BidiText text={copy.title} />
          </h2>
          <p className="max-w-3xl text-pretty text-base leading-8 text-slate-200">
            <BidiText text={copy.subtitle} />
          </p>
          <div className="flex items-center gap-3 rounded-2xl border border-slate-800 bg-slate-900/50 p-4">
            <GraduationCap className="h-6 w-6 shrink-0 text-amber-400" aria-hidden="true" />
            <div className="min-w-0 space-y-0.5">
              <p className="text-sm font-bold text-white">
                <bdi dir="ltr">{GROUND_SCHOOL_INSTRUCTOR.name}</bdi>
              </p>
              <p className="font-mono text-xs font-semibold text-sky-400">
                <bdi dir="ltr">
                  {GROUND_SCHOOL_INSTRUCTOR.credentials} · {GROUND_SCHOOL_ORAL_PREP.acsCode}
                </bdi>
              </p>
            </div>
          </div>
        </div>

        <Card borderAccent="emerald" className="min-w-0 space-y-5 p-5 sm:p-6">
          <div className="space-y-2.5">
            <p className="text-xs font-semibold tracking-wider text-emerald-400 uppercase">
              <BidiText text={copy.priceCardLabel} />
            </p>
            <div className="flex flex-wrap items-baseline justify-between gap-2 rounded-xl border border-emerald-500/30 bg-emerald-950/20 px-4 py-3">
              <bdi dir="ltr" className="text-3xl font-bold tracking-tight text-white">
                <IntlText>{formattedTuition}</IntlText>
              </bdi>
              <bdi dir="ltr" className="font-mono text-xs font-semibold text-emerald-400">
                {GROUND_SCHOOL_ORAL_PREP.acsCode}
              </bdi>
            </div>
            <p className="text-xs leading-5 text-slate-300">
              <BidiText text={copy.hourlyRateNote} />
            </p>
          </div>

          <ul className="space-y-2.5 text-sm text-slate-200">
            <li className="flex items-start gap-2.5">
              <CalendarClock className="mt-0.5 h-4 w-4 shrink-0 text-sky-400" aria-hidden="true" />
              <span>
                <BidiText text={copy.sessionsMeta} />
              </span>
            </li>
            <li className="flex items-start gap-2.5">
              <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-sky-400" aria-hidden="true" />
              <span>
                <BidiText text={copy.deliveryMeta} />
              </span>
            </li>
          </ul>

          <div className="flex flex-col gap-2.5 pt-1">
            <Button
              type="button"
              variant="primary"
              size="lg"
              onClick={onSelectCheckout}
              data-testid="ground-school-oral-checkout-cta"
              className="w-full"
            >
              <CreditCard className="h-4 w-4" aria-hidden="true" />
              {copy.primaryCta}
            </Button>
            <Button
              type="button"
              variant="secondary"
              size="md"
              onClick={onSelectInquiry}
              data-testid="ground-school-oral-inquiry-cta"
              className="w-full"
            >
              <MessageSquareText className="h-4 w-4" aria-hidden="true" />
              {copy.inquiryCta}
            </Button>
          </div>
        </Card>
      </div>

      <div className="space-y-4">
        <h3 className="text-pretty text-xl font-bold tracking-tight text-white sm:text-2xl">
          <BidiText text={copy.sessionsTitle} />
        </h3>
        <ol className="grid min-w-0 gap-4 md:grid-cols-3">
          {copy.sessions.map((session, index) => {
            const Icon = sessionIcons[index % sessionIcons.length]!;
            return (
              <li key={session.title} className="min-w-0">
                <Card borderAccent="sky" className="flex h-full min-w-0 flex-col gap-3 p-5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-xs font-semibold text-sky-400">
                      <BidiText text={session.sessionTag} />
                    </span>
                    <Icon className="h-5 w-5 shrink-0 text-sky-400" aria-hidden="true" />
                  </div>
                  <h4 className="text-base font-bold text-white">
                    <BidiText text={session.title} />
                  </h4>
                  <p className="text-sm leading-6 text-slate-300">
                    <BidiText text={session.description} />
                  </p>
                </Card>
              </li>
            );
          })}
        </ol>
      </div>

      <div className="space-y-4">
        <h3 className="text-pretty text-xl font-bold tracking-tight text-white sm:text-2xl">
          <BidiText text={copy.whyUsTitle} />
        </h3>
        <ol className="grid min-w-0 gap-4 sm:grid-cols-2 lg:grid-cols-6">
          {copy.benefits.map((benefit, index) => {
            const Icon = benefitIcons[index % benefitIcons.length]!;
            const spanClass = index < 3 ? 'lg:col-span-2' : 'lg:col-span-3';
            return (
              <li key={benefit.title} className={`min-w-0 ${spanClass}`}>
                <Card borderAccent={index === 0 ? 'amber' : 'sky'} className="flex h-full min-w-0 flex-col gap-3 p-5">
                  <div className="flex items-center justify-between gap-2">
                    <Icon className="h-5 w-5 shrink-0 text-sky-400" aria-hidden="true" />
                    <span className="font-mono text-xs font-semibold text-slate-400" dir="ltr">
                      0{index + 1}
                    </span>
                  </div>
                  <h4 className="text-base font-bold text-white">
                    <BidiText text={benefit.title} />
                  </h4>
                  <p className="text-sm leading-6 text-slate-300">
                    <BidiText text={benefit.description} />
                  </p>
                </Card>
              </li>
            );
          })}
        </ol>
      </div>

      <div
        role="note"
        className="flex gap-3 rounded-2xl border border-slate-800 bg-slate-900/50 p-4 text-xs leading-6 text-slate-300"
      >
        <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" aria-hidden="true" />
        <p>
          <BidiText text={copy.disclosureNote} />
        </p>
      </div>
    </section>
  );
}
