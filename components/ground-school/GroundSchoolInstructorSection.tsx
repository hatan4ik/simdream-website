'use client';

import { Award, Briefcase, GraduationCap, Plane } from 'lucide-react';
import { Badge } from '@/components/ui/Badge';
import { BidiText } from '@/components/ui/BidiText';
import { Card } from '@/components/ui/Card';
import {
  GROUND_SCHOOL_ADDITIONAL_INSTRUCTORS,
  GROUND_SCHOOL_INSTRUCTOR,
} from '@/lib/ground-school/constants';
import type {
  GroundSchoolCopy,
  GroundSchoolInstructorProfileCopy,
} from '@/lib/ground-school/copy/types';

interface GroundSchoolInstructorSectionProps {
  copy: GroundSchoolCopy;
}

const highlightIcons = [Award, Plane, GraduationCap, Briefcase] as const;

interface InstructorSpotlightCardProps {
  cardId?: string;
  headingId?: string;
  badge: string;
  name: string;
  fullCredentials: string;
  role: string;
  photoSrc: string;
  photoWidth: number;
  photoHeight: number;
  photoClassName: string;
  profile: GroundSchoolInstructorProfileCopy;
}

function InstructorSpotlightCard({
  cardId,
  headingId,
  badge,
  name,
  fullCredentials,
  role,
  photoSrc,
  photoWidth,
  photoHeight,
  photoClassName,
  profile,
}: InstructorSpotlightCardProps) {
  return (
    <Card id={cardId} borderAccent="sky" className="scroll-mt-28 p-5 sm:p-8 lg:p-10">
      <div className="grid min-w-0 items-start gap-8 lg:grid-cols-[minmax(0,0.92fr)_minmax(0,1.08fr)] lg:gap-10">
        <div className="min-w-0 space-y-5">
          <figure className="overflow-hidden rounded-2xl border border-slate-800 bg-slate-950">
            <img
              src={photoSrc}
              alt={profile.photoAlt}
              width={photoWidth}
              height={photoHeight}
              loading="lazy"
              decoding="async"
              className={photoClassName}
            />
          </figure>

          <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {profile.highlights.map((item, index) => {
              const Icon = highlightIcons[index % highlightIcons.length]!;
              return (
                <li
                  key={item.label}
                  className="flex min-w-0 items-start gap-3 rounded-2xl border border-slate-800 bg-slate-900/50 p-3.5"
                >
                  <Icon className="mt-0.5 h-5 w-5 shrink-0 text-sky-400" aria-hidden="true" />
                  <div className="min-w-0">
                    <p className="text-xs leading-5 text-slate-400">
                      <BidiText text={item.label} />
                    </p>
                    <p className="mt-0.5 font-mono text-sm font-bold text-white">
                      <BidiText text={item.value} />
                    </p>
                  </div>
                </li>
              );
            })}
          </ul>
        </div>

        <div className="min-w-0 space-y-5">
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <Badge variant="amber">{badge}</Badge>
              <GraduationCap className="h-7 w-7 shrink-0 text-sky-400" aria-hidden="true" />
            </div>

            <div>
              <h2
                id={headingId}
                className="text-pretty text-3xl font-bold tracking-tight text-white sm:text-4xl"
              >
                <bdi dir="ltr">{name}</bdi>
              </h2>
              <p className="mt-1.5 font-mono text-sm font-semibold text-sky-400">
                <bdi dir="ltr">{fullCredentials}</bdi>
              </p>
              <p className="mt-1 text-xs font-medium text-slate-400">
                <BidiText text={role} />
              </p>
            </div>
          </div>

          <div className="space-y-4 text-sm leading-7 text-slate-300 sm:text-base sm:leading-8">
            {profile.bioParagraphs.map((paragraph, index) => (
              <p key={index}>
                <BidiText text={paragraph} />
              </p>
            ))}
          </div>
        </div>
      </div>
    </Card>
  );
}

export function GroundSchoolInstructorSection({ copy }: GroundSchoolInstructorSectionProps) {
  return (
    <section
      id="lead-instructor"
      aria-labelledby="ground-school-instructor-heading"
      className="scroll-mt-28 space-y-8"
    >
      <InstructorSpotlightCard
        headingId="ground-school-instructor-heading"
        badge={copy.instructorCardBadge}
        name={GROUND_SCHOOL_INSTRUCTOR.name}
        fullCredentials={GROUND_SCHOOL_INSTRUCTOR.fullCredentials}
        role={copy.stats.instructorRole}
        photoSrc={GROUND_SCHOOL_INSTRUCTOR.photoSrc}
        photoWidth={GROUND_SCHOOL_INSTRUCTOR.photoWidth}
        photoHeight={GROUND_SCHOOL_INSTRUCTOR.photoHeight}
        photoClassName="aspect-[4/3] w-full object-cover object-center"
        profile={copy.instructorProfile}
      />

      {GROUND_SCHOOL_ADDITIONAL_INSTRUCTORS.map((meta) => {
        const facultyCopy = copy.additionalInstructors.find((entry) => entry.id === meta.id);
        if (!facultyCopy) return null;
        return (
          <InstructorSpotlightCard
            key={meta.id}
            cardId={`instructor-${meta.id}`}
            badge={facultyCopy.badge}
            name={meta.name}
            fullCredentials={meta.fullCredentials}
            role={facultyCopy.role}
            photoSrc={meta.photoSrc}
            photoWidth={meta.photoWidth}
            photoHeight={meta.photoHeight}
            photoClassName="aspect-square w-full object-cover object-top"
            profile={facultyCopy}
          />
        );
      })}
    </section>
  );
}
