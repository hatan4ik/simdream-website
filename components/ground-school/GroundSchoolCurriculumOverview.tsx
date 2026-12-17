'use client';

import {
  AlertTriangle,
  Award,
  Brain,
  CloudSun,
  Compass,
  Gauge,
  GraduationCap,
  Map,
  Plane,
  Scale,
  Users,
  Wind,
} from 'lucide-react';
import { Badge } from '@/components/ui/Badge';
import { BidiText } from '@/components/ui/BidiText';
import { Card } from '@/components/ui/Card';
import { GROUND_SCHOOL_INSTRUCTOR } from '@/lib/ground-school/constants';
import type { GroundSchoolCopy } from '@/lib/ground-school/copy/types';

interface GroundSchoolCurriculumOverviewProps {
  copy: GroundSchoolCopy;
}

const learnIcons = [Scale, CloudSun, Compass, Gauge, Wind, Map, Brain, AlertTriangle] as const;
const audienceIcons = [Plane, GraduationCap, Award, Users] as const;

export function GroundSchoolCurriculumOverview({ copy }: GroundSchoolCurriculumOverviewProps) {
  return (
    <div className="space-y-16">
      <section
        aria-labelledby="ground-school-overview"
        className="grid items-start gap-6 lg:grid-cols-[minmax(0,1.15fr)_minmax(20rem,0.85fr)]"
      >
        <div className="space-y-4">
          <Badge variant="emerald">{copy.overviewBadge}</Badge>
          <h2 id="ground-school-overview" className="text-pretty text-3xl font-bold tracking-tight text-white sm:text-4xl">
            <BidiText text={copy.overviewTitle} />
          </h2>
          <p className="max-w-3xl text-pretty text-base leading-8 text-slate-300">
            <BidiText text={copy.overview} />
          </p>
          <Card borderAccent="none" className="space-y-2 p-5">
            <h3 className="text-base font-bold text-white">{copy.classroomTitle}</h3>
            <p className="text-sm leading-7 text-slate-300">
              <BidiText text={copy.classroomDescription} />
            </p>
          </Card>
        </div>

        <Card borderAccent="sky" className="space-y-4 p-6 sm:p-8">
          <div className="flex items-center justify-between gap-3">
            <Badge variant="amber">{copy.instructorCardBadge}</Badge>
            <GraduationCap className="h-8 w-8 shrink-0 text-sky-400" aria-hidden="true" />
          </div>
          <div>
            <h3 className="text-2xl font-bold tracking-tight text-white" dir="ltr">
              {GROUND_SCHOOL_INSTRUCTOR.name}
            </h3>
            <p className="mt-1 font-mono text-sm font-semibold text-sky-400" dir="ltr">
              {GROUND_SCHOOL_INSTRUCTOR.credentials}
            </p>
            <p className="mt-1 text-xs font-medium text-slate-400">{copy.stats.instructorRole}</p>
          </div>
          <p className="text-sm leading-7 text-slate-300">
            <BidiText text={copy.instructorCardDescription} />
          </p>
        </Card>
      </section>

      <section aria-labelledby="ground-school-learn" className="space-y-6">
        <div className="space-y-3">
          <Badge variant="sky">
            <BidiText text={copy.learnBadge} />
          </Badge>
          <h2 id="ground-school-learn" className="text-pretty text-3xl font-bold tracking-tight text-white sm:text-4xl">
            {copy.learnTitle}
          </h2>
          <p className="max-w-3xl text-pretty text-base leading-7 text-slate-300">
            <BidiText text={copy.learnSubtitle} />
          </p>
        </div>

        <div
          className={`grid gap-4 sm:grid-cols-2 ${
            copy.learnPillars.length === 6 ? 'lg:grid-cols-3' : 'lg:grid-cols-4'
          }`}
        >
          {copy.learnPillars.map((pillar, index) => {
            const Icon = learnIcons[index % learnIcons.length]!;
            return (
              <Card key={pillar.title} borderAccent="sky" className="min-w-0 space-y-3 p-5">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-xs font-semibold text-sky-400">
                    <BidiText text={pillar.weekTag} />
                  </span>
                  <Icon className="h-5 w-5 shrink-0 text-sky-400" aria-hidden="true" />
                </div>
                <h3 className="text-base font-bold text-white">
                  <BidiText text={pillar.title} />
                </h3>
                <p className="text-sm leading-6 text-slate-300">
                  <BidiText text={pillar.description} />
                </p>
              </Card>
            );
          })}
        </div>

        <p className="rounded-2xl border border-slate-800 bg-slate-900/50 px-5 py-3.5 text-sm font-medium text-slate-200">
          <BidiText text={copy.learnMoreNote} />
        </p>
      </section>

      <section aria-labelledby="ground-school-audience" className="space-y-6">
        <div className="space-y-3">
          <Badge variant="emerald">{copy.audienceBadge}</Badge>
          <h2 id="ground-school-audience" className="text-pretty text-3xl font-bold tracking-tight text-white sm:text-4xl">
            {copy.audienceTitle}
          </h2>
          <p className="max-w-3xl text-pretty text-base leading-7 text-slate-300">{copy.audienceSubtitle}</p>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {copy.audienceItems.map((item, index) => {
            const Icon = audienceIcons[index % audienceIcons.length]!;
            return (
              <Card key={item.title} borderAccent="emerald" className="space-y-3 p-5">
                <Icon className="h-6 w-6 text-emerald-400" aria-hidden="true" />
                <h3 className="text-base font-bold text-white">
                  <BidiText text={item.title} />
                </h3>
                <p className="text-sm leading-6 text-slate-300">
                  <BidiText text={item.description} />
                </p>
              </Card>
            );
          })}
        </div>
      </section>
    </div>
  );
}
