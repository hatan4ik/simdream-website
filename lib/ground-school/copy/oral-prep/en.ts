import { formatWholeIls } from '@/lib/utils';
import { GROUND_SCHOOL_INSTRUCTOR, GROUND_SCHOOL_ORAL_PREP } from '../../constants';
import type { GroundSchoolOralPrepCopy } from '../types';

const { acsCode, sessionCount, hoursPerSession, totalHours, hourlyRateIls, tuitionIls } = GROUND_SCHOOL_ORAL_PREP;
const hourlyRate = formatWholeIls(hourlyRateIls);
const tuition = formatWholeIls(tuitionIls);

export const GROUND_SCHOOL_ORAL_PREP_EN: GroundSchoolOralPrepCopy = {
  badge: `1-ON-1 CHECKRIDE COACHING · ${acsCode}`,
  title: 'FAA Private Pilot Oral Exam Preparation (1-on-1)',
  subtitle: `Focused ${totalHours}-hour private coaching built directly on the FAA Private Pilot – Airplane Airman Certification Standards (${acsCode}). Rehearse scenario-based examiner questioning from Israel before you fly to the United States for your checkride.`,
  priceCardLabel: 'Turnkey 1-on-1 Oral Prep Package',
  hourlyRateNote: `${hourlyRate}/hour · Complete ${totalHours}-hour package (VAT included)`,
  sessionsMeta: `${totalHours} hours total · ${sessionCount} × ${hoursPerSession}-hour private 1-on-1 sessions`,
  deliveryMeta: 'Live online or in-person at SimDream Tel Aviv',
  primaryCta: 'Register & Pay Online',
  inquiryCta: 'Ask About Oral Prep',
  sessionsTitle: `${sessionCount}-Session Checkride Blueprint (${acsCode})`,
  sessions: [
    {
      sessionTag: `Session 1 · ${hoursPerSession} Hours`,
      title: 'Preflight, Regulations, Airworthiness & Checkride Binder',
      description:
        'Verify pilot qualifications (14 CFR Part 61), currency, medicals, required onboard documents (ARROW), inspections, Airworthiness Directives, and the 14 CFR 91.213 inoperative equipment flow while tabbing your checkride binder.',
    },
    {
      sessionTag: `Session 2 · ${hoursPerSession} Hours`,
      title: 'Weather, Airspace, Cross-Country & Aircraft Systems',
      description:
        'Brief live METARs, TAFs, and prog charts, work through VFR/SVFR and special-use airspace on your Sectional Chart, and defend your cross-country navlog, weight and balance, performance tables, and POH emergency scenarios.',
    },
    {
      sessionTag: `Session 3 · ${hoursPerSession} Hours`,
      title: 'Full Timed DPE-Style Mock Oral & Written ACS Debrief',
      description: `Complete a realistic ${hoursPerSession}-hour mock oral exam modeled on ${acsCode} Area I and scenario follow-ups, closing with a written ACS task-code gap sheet and a targeted pre-checkride remediation checklist.`,
    },
  ],
  whyUsTitle: 'Why Prepare for Your FAA Oral With Us',
  benefits: [
    {
      title: 'Real DPE Scenario Questioning, Not Flashcard Memorization',
      description:
        'Designated Pilot Examiners probe applied judgment, risk management, and "why?" follow-ups rather than recited definitions. Every session trains you to reason through realistic checkride scenarios under pressure.',
    },
    {
      title: `20 Years of FAA Instruction (${GROUND_SCHOOL_INSTRUCTOR.credentials})`,
      description: `Work directly 1-on-1 with ${GROUND_SCHOOL_INSTRUCTOR.name} (${GROUND_SCHOOL_INSTRUCTOR.credentials}), focused exclusively on your specific training aircraft POH, planned cross-country route, and individual knowledge gaps.`,
    },
    {
      title: 'Checkride-Fluent Aviation English Before You Fly to the US',
      description:
        'Practice briefing regulations, weather products, airspace minimums, and aircraft systems cleanly in natural FAA terminology from Israel so language hesitation never slows you down at the checkride table.',
    },
    {
      title: 'Protect Your Checkride Budget Abroad',
      description:
        'Walking into the oral unprepared risks a $700–$1,200 DPE retest fee plus extra hotel nights, flight changes, and aircraft rental days in the US. Thorough preparation at home protects both your schedule and your budget.',
    },
    {
      title: 'Actionable ACS Weak-Spot Debrief',
      description: `Finish Session ${sessionCount} with a clear written report mapped to ${acsCode} task codes showing the exact areas you command and the specific items to tighten before checkride morning.`,
    },
  ],
  checkoutOptionLabel: `Private Oral Prep (${totalHours}h)`,
  checkoutTitle: 'Reserve Private Pilot Oral Prep & Pay Online',
  checkoutSubtitle: `Enter your student details and confirm program policies to proceed to secure online checkout for the ${totalHours}-hour (${sessionCount} × ${hoursPerSession}-hour 1-on-1) FAA Private Pilot Oral Exam Preparation package.`,
  tuitionLabel: `Turnkey Oral Prep Package (${totalHours} Hours)`,
  tuitionDetail: `Total package price ${tuition} in Israeli shekels, VAT included (${totalHours} hours · ${sessionCount} × ${hoursPerSession}-hour 1-on-1 sessions at ${hourlyRate}/hour, mapped to ${acsCode}). Individual session times are scheduled directly with your instructor after registration.`,
  disclosureNote:
    'SimDream provides independent instructor-led oral exam coaching and mock checkride evaluation. The official FAA Practical Test and final pass/fail determination are administered solely by an independent FAA Designated Pilot Examiner (DPE).',
};
