import type { GroundSchoolCourseId } from '@/types';

export type GroundSchoolReferenceTier = 'private' | 'instrument' | 'commercial' | 'cfi';
export type GroundSchoolReferenceRole = 'primary' | 'companion' | 'reference';

interface GroundSchoolReadingAssignment {
  id: string;
  weeksLabel: string;
  lessonRange: string;
  title: string;
  phakChapters: string;
  topics: readonly string[];
  references: readonly string[];
}

interface GroundSchoolFaaReference {
  id: string;
  tier: GroundSchoolReferenceTier;
  role: GroundSchoolReferenceRole;
  code: string;
  title: string;
  scope: string;
  url: string;
}

/**
 * Week-by-week Private Pilot reading schedule aligned 1-to-1 with GL1–GL16 and
 * covering all 17 chapters of the FAA Pilot's Handbook of Aeronautical Knowledge
 * (PHAK, FAA-H-8083-25C).
 */
export const GROUND_SCHOOL_READING_ASSIGNMENTS: readonly GroundSchoolReadingAssignment[] = [
  {
    id: 'stage-1-foundations',
    weeksLabel: 'Weeks 1–2',
    lessonRange: 'GL1–GL4',
    title: 'Regulations, Aerodynamics, Controls & Flight Instruments',
    phakChapters: 'FAA-H-8083-25C · Ch. 1, 3, 4, 5, 6 & 8',
    topics: [
      'Pilot certification rules (14 CFR Part 61) and operating basics (Part 91)',
      'Airframe construction, four forces, stalls, stability, and control surfaces',
      'Pitot-static, gyroscopic, magnetic compass, and glass-cockpit instruments',
    ],
    references: [
      'Pilot’s Handbook of Aeronautical Knowledge (FAA-H-8083-25C) — Ch. 1, 3, 4, 5, 6 & 8',
      '14 CFR Parts 61 & 91 · FAA-S-ACS-6C',
    ],
  },
  {
    id: 'stage-2-systems-performance',
    weeksLabel: 'Weeks 3–4',
    lessonRange: 'GL5–GL8',
    title: 'Aircraft Systems, Airworthiness, Weight & Balance & Performance',
    phakChapters: 'FAA-H-8083-25C · Ch. 7, 9, 10 & 11',
    topics: [
      'Powerplants, propellers, electrical, fuel, and landing-gear systems',
      'POH/AFM limitations, required onboard documents, inspections, and ADs',
      'Weight & balance CG calculations and density-altitude performance charts',
    ],
    references: [
      'Pilot’s Handbook of Aeronautical Knowledge (FAA-H-8083-25C) — Ch. 7, 9, 10 & 11',
      '14 CFR Part 91 · FAA-H-8083-1B (optional W&B deep dive)',
    ],
  },
  {
    id: 'stage-3-airspace-weather',
    weeksLabel: 'Weeks 5–6',
    lessonRange: 'GL9–GL12',
    title: 'Airport Operations, National Airspace & Aviation Weather',
    phakChapters: 'FAA-H-8083-25C · Ch. 12, 13, 14 & 15',
    topics: [
      'Towered/non-towered traffic patterns, markings, lighting, and ATC phraseology',
      'Airspace classes (A–G), special-use airspace, Sectional Charts, and NOTAMs',
      'Weather theory, METAR/TAF/PIREPs, advisories, and go/no-go decision-making',
    ],
    references: [
      'Pilot’s Handbook of Aeronautical Knowledge (FAA-H-8083-25C) — Ch. 12, 13, 14 & 15',
      'FAA AIM · FAA-H-8083-28A (Aviation Weather Handbook)',
    ],
  },
  {
    id: 'stage-4-human-factors-nav',
    weeksLabel: 'Weeks 7–8',
    lessonRange: 'GL13–GL16',
    title: 'Aeromedical, ADM, Cross-Country Navigation & Test Readiness',
    phakChapters: 'FAA-H-8083-25C · Ch. 2, 16 & 17',
    topics: [
      'Aeromedical fitness (IMSAFE), hypoxia, illusions, and alcohol/drug rules',
      'Aeronautical Decision-Making (ADM), SRM, and risk-management models',
      'Pilotage, dead reckoning, E6B/plotter/EFB planning, emergencies & Knowledge Test prep',
    ],
    references: [
      'Pilot’s Handbook of Aeronautical Knowledge (FAA-H-8083-25C) — Ch. 2, 16 & 17',
      'FAA-S-ACS-6C · Airplane Flying Handbook (FAA-H-8083-3C) Ch. 18',
    ],
  },
];

const GROUND_SCHOOL_IFR_READINGS: readonly GroundSchoolReadingAssignment[] = [
  {
    id: 'ifr-stage-1-attitude',
    weeksLabel: 'Weeks 1–2',
    lessonRange: 'IR1–IR4',
    title: 'IFR Regulations, Human Factors, Instruments & Attitude Flying',
    phakChapters: 'FAA-H-8083-15B · Ch. 1–7',
    topics: [
      'Instrument prerequisites (61.65), currency (6 HITS / IPC), and required equipment',
      'Spatial disorientation, vestibular illusions, and single-pilot IFR workload',
      'Pitot-static, gyro/AHRS avionics, instrument scan, and partial-panel recoveries',
    ],
    references: [
      'Instrument Flying Handbook (FAA-H-8083-15B) — Chapters 1–7',
      '14 CFR 61.65 & Part 91 · FAA-S-ACS-8C',
    ],
  },
  {
    id: 'ifr-stage-2-nav-departures',
    weeksLabel: 'Week 3',
    lessonRange: 'IR5–IR6',
    title: 'IFR Navigation Systems, Clearances & Departures (ODP / SID)',
    phakChapters: 'FAA-H-8083-15B Ch. 9–10 · FAA-H-8083-16B Ch. 1',
    topics: [
      'VOR, DME, ILS, RNAV/GPS, WAAS/RAIM, and PBN database requirements',
      'CRAFT IFR clearances, release/void times, and climb-gradient math',
      'Obstacle Departure Procedures (ODPs), SIDs, and ATC radar handoffs',
    ],
    references: [
      'Instrument Flying Handbook (FAA-H-8083-15B) — Chapters 9 & 10',
      'Instrument Procedures Handbook (FAA-H-8083-16B) — Chapter 1 · FAA AIM',
    ],
  },
  {
    id: 'ifr-stage-3-enroute-approaches',
    weeksLabel: 'Weeks 4–5',
    lessonRange: 'IR7–IR10',
    title: 'En Route Airways, Holds, STARs, Approaches & IFR Weather',
    phakChapters: 'FAA-H-8083-16B Ch. 2–4 · Weather',
    topics: [
      'Low-altitude en route charts, MEAs/MOCAs, holding entries, and EFC timing',
      'STARs, feeder routes, ILS precision approaches, and RNAV/VOR non-precision IAPs',
      '14 CFR 91.175 minimums, missed approaches, structural icing, and embedded convection',
    ],
    references: [
      'Instrument Procedures Handbook (FAA-H-8083-16B) — Chapters 2, 3 & 4',
      'FAA-H-8083-28A (Aviation Weather Handbook) · 14 CFR 91.175',
    ],
  },
  {
    id: 'ifr-stage-4-planning-emergencies',
    weeksLabel: 'Week 6',
    lessonRange: 'IR11–IR12',
    title: 'IFR Cross-Country Planning, Lost Comms & IRA Test Mastery',
    phakChapters: 'FAA-H-8083-15B Ch. 8, 10–11 · FAA-H-8083-16B Ch. 5–6',
    topics: [
      '1-2-3 alternate rule, 600-2 / 800-2 minimums, fuel reserves (91.167), and ICAO filing',
      'Lost-communications AVEF / MEA rules (14 CFR 91.185) and IMC emergencies',
      'IRA Knowledge Test figure drills, pacing, and checkride oral debriefs',
    ],
    references: [
      'Instrument Flying Handbook (FAA-H-8083-15B) Ch. 8, 10 & 11 · Instrument Procedures Handbook (FAA-H-8083-16B) Ch. 5–6',
      '14 CFR 91.167–91.185 · FAA-S-ACS-8C',
    ],
  },
];

const GROUND_SCHOOL_CPL_READINGS: readonly GroundSchoolReadingAssignment[] = [
  {
    id: 'cpl-stage-1-regs-systems',
    weeksLabel: 'Week 1',
    lessonRange: 'CP1–CP2',
    title: 'Commercial Privileges, Part 119 & Complex Systems',
    phakChapters: '14 CFR 61/119 · FAA-H-8083-25C Ch. 7',
    topics: [
      'Commercial privileges, common vs. private carriage, holding out, and leases',
      'Constant-speed propellers, retractable gear, turbocharging, and fuel injection',
      'Multi-bus electrical systems and Commercial ACS (FAA-S-ACS-7B) standards',
    ],
    references: [
      '14 CFR Part 61 Subpart F · Part 119 · AC 120-12A',
      'FAA-H-8083-25C Ch. 7 · Airplane Flying Handbook (FAA-H-8083-3C) Ch. 12',
    ],
  },
  {
    id: 'cpl-stage-2-altitude-maneuvers',
    weeksLabel: 'Week 2',
    lessonRange: 'CP3–CP4',
    title: 'Pressurization, Oxygen, High Altitude & Commercial Maneuvers',
    phakChapters: 'FAA-H-8083-25C Ch. 5, 7, 17 · FAA-H-8083-3C Ch. 7, 10, 16',
    topics: [
      'Cabin pressurization, rapid decompression, and oxygen rules (14 CFR 91.211)',
      'Accelerated stalls, Va weight scaling, Vg diagrams, and high-altitude aerodynamics',
      'Chandelles, Lazy Eights, Steep Spirals, and Steep Turns energy theory',
    ],
    references: [
      'FAA-H-8083-25C Ch. 5, 7 & 17 · 14 CFR 91.211',
      'Airplane Flying Handbook (FAA-H-8083-3C) Chapters 7, 10 & 16',
    ],
  },
  {
    id: 'cpl-stage-3-perf-weather',
    weeksLabel: 'Week 3',
    lessonRange: 'CP5–CP6',
    title: 'Advanced Weight & Balance, Performance & High-Altitude Weather',
    phakChapters: 'FAA-H-8083-25C · Ch. 10–13',
    topics: [
      'Commercial payload shifts, % MAC, multi-leg fuel burn, and complex chart interpolation',
      'Maximum range (L/Dmax), endurance, and wind-optimized cruise altitudes',
      'Jet streams, Clear-Air Turbulence, mountain waves, and severe convective systems',
    ],
    references: [
      'FAA-H-8083-25C Chapters 10–13 · FAA-H-8083-1B',
      'FAA-H-8083-28A (Aviation Weather Handbook)',
    ],
  },
  {
    id: 'cpl-stage-4-nav-emergencies',
    weeksLabel: 'Week 4',
    lessonRange: 'CP7–CP8',
    title: 'Commercial Navigation, Emergencies & CAX Test Mastery',
    phakChapters: 'FAA-H-8083-25C Ch. 15–16 · FAA-H-8083-3C Ch. 7, 9, 11, 18',
    topics: [
      'Pivotal altitude (GS² / 11.3), Class A/RVSM/ADIZ airspace, and MELs (91.213)',
      'Power-Off 180° energy control, emergency descents, gear failures, and NTSB 830',
      'CAX Knowledge Test pacing, complex figure drills, and commercial oral readiness',
    ],
    references: [
      'FAA-H-8083-25C Ch. 15–16 · Airplane Flying Handbook (FAA-H-8083-3C) Ch. 7, 9, 11 & 18',
      '14 CFR 91.213 · 49 CFR 830 · FAA-S-ACS-7B',
    ],
  },
];

export const GROUND_SCHOOL_READING_PLANS: Readonly<
  Record<GroundSchoolCourseId, readonly GroundSchoolReadingAssignment[]>
> = {
  ppl: GROUND_SCHOOL_READING_ASSIGNMENTS,
  ifr: GROUND_SCHOOL_IFR_READINGS,
  cpl: GROUND_SCHOOL_CPL_READINGS,
};

/**
 * Official FAA publications grouped by certificate / rating tier so student pilots
 * immediately know which publications apply to Private Pilot, Instrument Rating,
 * Commercial Pilot, or Flight Instructor (CFI) training.
 */
export const GROUND_SCHOOL_FAA_REFERENCES: readonly GroundSchoolFaaReference[] = [
  // Private Pilot
  {
    id: 'ppl-phak',
    tier: 'private',
    role: 'primary',
    code: 'FAA-H-8083-25C',
    title: 'Pilot’s Handbook of Aeronautical Knowledge',
    scope: 'Primary Private Pilot textbook. Covers every aeronautical knowledge area tested on the FAA Private Pilot Knowledge Test (Chapters 1–17).',
    url: 'https://www.faa.gov/regulations_policies/handbooks_manuals/aviation/phak',
  },
  {
    id: 'ppl-far-aim',
    tier: 'private',
    role: 'primary',
    code: '14 CFR Parts 61 & 91 · FAA AIM',
    title: 'Federal Aviation Regulations & Aeronautical Information Manual',
    scope: 'Required regulatory reference for Private Pilot certification rules (Part 61), operating rules (Part 91), airspace, and ATC procedures.',
    url: 'https://www.faa.gov/air_traffic/publications/atpubs/aim_html/',
  },
  {
    id: 'ppl-acs',
    tier: 'private',
    role: 'primary',
    code: 'FAA-S-ACS-6C',
    title: 'Private Pilot – Airplane Airman Certification Standards (ACS)',
    scope: 'Official FAA testing blueprint listing the exact knowledge, risk-management, and flight standards evaluated on your written test and checkride.',
    url: 'https://www.faa.gov/training_testing/testing/acs',
  },
  {
    id: 'ppl-afh',
    tier: 'private',
    role: 'companion',
    code: 'FAA-H-8083-3C',
    title: 'Airplane Flying Handbook',
    scope: 'Flight-training companion (separate from written-test ground knowledge): covers maneuvers, takeoffs/landings, stalls, night flying, and emergencies.',
    url: 'https://www.faa.gov/regulations_policies/handbooks_manuals/aviation/airplane_handbook',
  },
  {
    id: 'ppl-weather',
    tier: 'private',
    role: 'reference',
    code: 'FAA-H-8083-28A',
    title: 'Aviation Weather Handbook',
    scope: 'Optional deep-dive reference expanding on Chapters 12–13 of the Pilot’s Handbook for meteorology, weather hazards, and aviation weather products.',
    url: 'https://www.faa.gov/regulations_policies/handbooks_manuals/aviation',
  },
  {
    id: 'ppl-wb',
    tier: 'private',
    role: 'reference',
    code: 'FAA-H-8083-1B',
    title: 'Aircraft Weight and Balance Handbook',
    scope: 'Optional deep-dive reference with extra center-of-gravity (CG) calculation examples supplementing Chapter 10 of the Pilot’s Handbook.',
    url: 'https://www.faa.gov/regulations_policies/handbooks_manuals/aviation',
  },

  // Instrument Rating
  {
    id: 'ir-ifh',
    tier: 'instrument',
    role: 'primary',
    code: 'FAA-H-8083-15B',
    title: 'Instrument Flying Handbook',
    scope: 'Primary textbook for the Instrument Rating (IRA): attitude instrument flying, flight instruments, navigation systems, IFR regulations, and IMC emergencies (Ch. 1–11).',
    url: 'https://www.faa.gov/regulations_policies/handbooks_manuals/aviation/instrument_flying_handbook',
  },
  {
    id: 'ir-iph',
    tier: 'instrument',
    role: 'primary',
    code: 'FAA-H-8083-16B',
    title: 'Instrument Procedures Handbook',
    scope: 'Core operational IFR textbook covering departures (ODPs/SIDs), en route charts, arrivals (STARs), holding patterns, and instrument approaches (Ch. 1–6).',
    url: 'https://www.faa.gov/regulations_policies/handbooks_manuals/aviation/instrument_procedures_handbook',
  },
  {
    id: 'ir-acs',
    tier: 'instrument',
    role: 'primary',
    code: 'FAA-S-ACS-8C',
    title: 'Instrument Rating – Airplane ACS',
    scope: 'Official FAA testing standards for the Instrument Rating Knowledge Test (IRA) and practical checkride.',
    url: 'https://www.faa.gov/training_testing/testing/acs',
  },

  // Commercial Pilot
  {
    id: 'cpl-acs',
    tier: 'commercial',
    role: 'primary',
    code: 'FAA-S-ACS-7B',
    title: 'Commercial Pilot – Airplane ACS',
    scope: 'Official standards for the Commercial Pilot Knowledge Test (CAX) and practical checkride, including commercial privileges and tolerances.',
    url: 'https://www.faa.gov/training_testing/testing/acs',
  },
  {
    id: 'cpl-afh',
    tier: 'commercial',
    role: 'companion',
    code: 'FAA-H-8083-3C',
    title: 'Airplane Flying Handbook (Commercial Maneuvers)',
    scope: 'Commercial flight maneuvers: chandelles, lazy eights, steep spirals, eights on pylons, high-altitude ops, and power-off 180° accuracy approaches.',
    url: 'https://www.faa.gov/regulations_policies/handbooks_manuals/aviation/airplane_handbook',
  },
  {
    id: 'cpl-phak-regs',
    tier: 'commercial',
    role: 'primary',
    code: 'FAA-H-8083-25C · 14 CFR 61, 91 & 119',
    title: 'Advanced Systems & Commercial Operating Rules (AC 120-12A)',
    scope: 'Pressurization, supplemental oxygen (91.211), complex/high-performance systems, and private vs. common carriage rules (Part 119 / AC 120-12A).',
    url: 'https://www.faa.gov/regulations_policies/handbooks_manuals/aviation/phak',
  },

  // Flight Instructor / CFI
  {
    id: 'cfi-aih',
    tier: 'cfi',
    role: 'primary',
    code: 'FAA-H-8083-9B',
    title: 'Aviation Instructor’s Handbook (Fundamentals of Instructing)',
    scope: 'Primary textbook for the FAA Fundamentals of Instructing (FOI) Knowledge Test — for Flight Instructor (CFI) candidates only, not PPL/IFR/CPL.',
    url: 'https://www.faa.gov/regulations_policies/handbooks_manuals/aviation/aviation_instructors_handbook',
  },
  {
    id: 'cfi-acs',
    tier: 'cfi',
    role: 'primary',
    code: 'FAA-S-ACS-25',
    title: 'Flight Instructor – Airplane ACS',
    scope: 'Official CFI certification standards covering lesson planning, ground instruction delivery, and right-seat maneuver demonstration.',
    url: 'https://www.faa.gov/training_testing/testing/acs',
  },
  {
    id: 'cfi-ac6165',
    tier: 'cfi',
    role: 'reference',
    code: 'AC 61-65',
    title: 'Certification: Pilots and Flight and Ground Instructors',
    scope: 'Official FAA advisory circular detailing student pilot logbook endorsements, solo sign-offs, and test recommendations.',
    url: 'https://www.faa.gov/regulations_policies/advisory_circulars',
  },
];
