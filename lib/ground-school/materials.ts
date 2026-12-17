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
    phakChapters: 'PHAK Ch. 1, 3, 4, 5, 6 & 8',
    topics: [
      'Pilot certification rules (14 CFR Part 61) and operating basics (Part 91)',
      'Airframe construction, four forces, stalls, stability, and control surfaces',
      'Pitot-static, gyroscopic, magnetic compass, and glass-cockpit instruments',
    ],
    references: [
      'FAA-H-8083-25C (PHAK) — Chapters 1, 3, 4, 5, 6 & 8',
      '14 CFR Parts 61 & 91 · FAA-S-ACS-6C',
    ],
  },
  {
    id: 'stage-2-systems-performance',
    weeksLabel: 'Weeks 3–4',
    lessonRange: 'GL5–GL8',
    title: 'Aircraft Systems, Airworthiness, Weight & Balance & Performance',
    phakChapters: 'PHAK Ch. 7, 9, 10 & 11',
    topics: [
      'Powerplants, propellers, electrical, fuel, and landing-gear systems',
      'POH/AFM limitations, required onboard documents, inspections, and ADs',
      'Weight & balance CG calculations and density-altitude performance charts',
    ],
    references: [
      'FAA-H-8083-25C (PHAK) — Chapters 7, 9, 10 & 11',
      '14 CFR Part 91 · FAA-H-8083-1B (optional W&B deep dive)',
    ],
  },
  {
    id: 'stage-3-airspace-weather',
    weeksLabel: 'Weeks 5–6',
    lessonRange: 'GL9–GL12',
    title: 'Airport Operations, National Airspace & Aviation Weather',
    phakChapters: 'PHAK Ch. 12, 13, 14 & 15',
    topics: [
      'Towered/non-towered traffic patterns, markings, lighting, and ATC phraseology',
      'Airspace classes (A–G), special-use airspace, Sectional Charts, and NOTAMs',
      'Weather theory, METAR/TAF/PIREPs, advisories, and go/no-go decision-making',
    ],
    references: [
      'FAA-H-8083-25C (PHAK) — Chapters 12, 13, 14 & 15',
      'FAA AIM · FAA-H-8083-28A (Aviation Weather Handbook)',
    ],
  },
  {
    id: 'stage-4-human-factors-nav',
    weeksLabel: 'Weeks 7–8',
    lessonRange: 'GL13–GL16',
    title: 'Aeromedical, ADM, Cross-Country Navigation & Test Readiness',
    phakChapters: 'PHAK Ch. 2, 16 & 17',
    topics: [
      'Aeromedical fitness (IMSAFE), hypoxia, illusions, and alcohol/drug rules',
      'Aeronautical Decision-Making (ADM), SRM, and risk-management models',
      'Pilotage, dead reckoning, E6B/plotter/EFB planning, emergencies & PAR test prep',
    ],
    references: [
      'FAA-H-8083-25C (PHAK) — Chapters 2, 16 & 17',
      'FAA-S-ACS-6C · FAA-H-8083-3C (AFH Ch. 18 Emergencies)',
    ],
  },
];

/**
 * Official FAA publications grouped by certificate / rating tier so new student
 * pilots immediately know which publications are required for Private Pilot Ground
 * School versus advanced ratings they will study later in their flying career.
 */
export const GROUND_SCHOOL_FAA_REFERENCES: readonly GroundSchoolFaaReference[] = [
  // Private Pilot (used in this course)
  {
    id: 'ppl-phak',
    tier: 'private',
    role: 'primary',
    code: 'FAA-H-8083-25C',
    title: 'Pilot’s Handbook of Aeronautical Knowledge (PHAK)',
    scope:
      'Primary course textbook. Covers every aeronautical knowledge area tested on the FAA Private Pilot Knowledge Test (Chapters 1–17).',
    url: 'https://www.faa.gov/regulations_policies/handbooks_manuals/aviation/phak',
  },
  {
    id: 'ppl-far-aim',
    tier: 'private',
    role: 'primary',
    code: '14 CFR Parts 61 & 91 · FAA AIM',
    title: 'Federal Aviation Regulations & Aeronautical Information Manual',
    scope:
      'Required regulatory reference for Private Pilot certification rules (Part 61), operating rules (Part 91), airspace, and ATC procedures.',
    url: 'https://www.faa.gov/air_traffic/publications/atpubs/aim_html/',
  },
  {
    id: 'ppl-acs',
    tier: 'private',
    role: 'primary',
    code: 'FAA-S-ACS-6C',
    title: 'Private Pilot – Airplane Airman Certification Standards (ACS)',
    scope:
      'Official FAA testing blueprint listing the exact knowledge, risk-management, and flight standards evaluated on your written test and checkride.',
    url: 'https://www.faa.gov/training_testing/testing/acs',
  },
  {
    id: 'ppl-afh',
    tier: 'private',
    role: 'companion',
    code: 'FAA-H-8083-3C',
    title: 'Airplane Flying Handbook (AFH)',
    scope:
      'Flight-training companion (separate from written-test ground knowledge): covers maneuvers, takeoffs/landings, stalls, night flying, and emergencies.',
    url: 'https://www.faa.gov/regulations_policies/handbooks_manuals/aviation/airplane_handbook',
  },
  {
    id: 'ppl-weather',
    tier: 'private',
    role: 'reference',
    code: 'FAA-H-8083-28A',
    title: 'Aviation Weather Handbook',
    scope:
      'Optional deep-dive reference expanding on PHAK Chapters 12–13 for meteorology, weather hazards, and aviation weather products.',
    url: 'https://www.faa.gov/regulations_policies/handbooks_manuals/aviation',
  },
  {
    id: 'ppl-wb',
    tier: 'private',
    role: 'reference',
    code: 'FAA-H-8083-1B',
    title: 'Aircraft Weight and Balance Handbook',
    scope:
      'Optional deep-dive reference with extra center-of-gravity (CG) calculation examples supplementing PHAK Chapter 10.',
    url: 'https://www.faa.gov/regulations_policies/handbooks_manuals/aviation',
  },

  // Instrument Rating (future progression — not required for Private Pilot)
  {
    id: 'ir-ifh',
    tier: 'instrument',
    role: 'primary',
    code: 'FAA-H-8083-15B',
    title: 'Instrument Flying Handbook (IFH)',
    scope:
      'Core textbook for the Instrument Rating (IRA) after Private Pilot: attitude instrument flying, IFR navigation systems, and IMC operations.',
    url: 'https://www.faa.gov/regulations_policies/handbooks_manuals/aviation/instrument_flying_handbook',
  },
  {
    id: 'ir-iph',
    tier: 'instrument',
    role: 'primary',
    code: 'FAA-H-8083-16B',
    title: 'Instrument Procedures Handbook (IPH)',
    scope:
      'Companion IFR handbook covering departures (DPs), en route charts, arrivals (STARs), holding patterns, and instrument approaches.',
    url: 'https://www.faa.gov/regulations_policies/handbooks_manuals/aviation/instrument_procedures_handbook',
  },
  {
    id: 'ir-acs',
    tier: 'instrument',
    role: 'primary',
    code: 'FAA-S-ACS-8C',
    title: 'Instrument Rating – Airplane ACS',
    scope:
      'Official FAA testing standards for the Instrument Rating knowledge test and practical checkride.',
    url: 'https://www.faa.gov/training_testing/testing/acs',
  },

  // Commercial Pilot (future progression — not required for Private Pilot)
  {
    id: 'cpl-acs',
    tier: 'commercial',
    role: 'primary',
    code: 'FAA-S-ACS-7B',
    title: 'Commercial Pilot – Airplane ACS',
    scope:
      'Official standards for the Commercial Pilot Knowledge Test (CAX) and practical checkride, including commercial privileges and tolerances.',
    url: 'https://www.faa.gov/training_testing/testing/acs',
  },
  {
    id: 'cpl-afh',
    tier: 'commercial',
    role: 'companion',
    code: 'FAA-H-8083-3C',
    title: 'Airplane Flying Handbook (Commercial Maneuvers)',
    scope:
      'Commercial flight maneuvers: chandelles, lazy eights, steep spirals, eights on pylons, and power-off 180° accuracy approaches.',
    url: 'https://www.faa.gov/regulations_policies/handbooks_manuals/aviation/airplane_handbook',
  },
  {
    id: 'cpl-phak-regs',
    tier: 'commercial',
    role: 'reference',
    code: 'PHAK · 14 CFR Parts 61, 91 & 119',
    title: 'Advanced Systems & Commercial Operating Rules',
    scope:
      'High-altitude operations, pressurization, turbine/complex systems, and common-carriage boundaries (Part 119 / AC 120-12A).',
    url: 'https://www.faa.gov/regulations_policies/handbooks_manuals/aviation/phak',
  },

  // Flight Instructor / CFI (future progression — not required for Private Pilot)
  {
    id: 'cfi-aih',
    tier: 'cfi',
    role: 'primary',
    code: 'FAA-H-8083-9B',
    title: 'Aviation Instructor’s Handbook (AIH — FOI)',
    scope:
      'Primary textbook for the FAA Fundamentals of Instructing (FOI) Knowledge Test — for Flight Instructor (CFI) candidates only, not Private Pilot.',
    url: 'https://www.faa.gov/regulations_policies/handbooks_manuals/aviation/aviation_instructors_handbook',
  },
  {
    id: 'cfi-acs',
    tier: 'cfi',
    role: 'primary',
    code: 'FAA-S-ACS-25',
    title: 'Flight Instructor – Airplane ACS',
    scope:
      'Official CFI certification standards covering lesson planning, ground instruction delivery, and right-seat maneuver demonstration.',
    url: 'https://www.faa.gov/training_testing/testing/acs',
  },
  {
    id: 'cfi-ac6165',
    tier: 'cfi',
    role: 'reference',
    code: 'AC 61-65',
    title: 'Certification: Pilots and Flight and Ground Instructors',
    scope:
      'Official FAA advisory circular detailing student pilot logbook endorsements, solo sign-offs, and test recommendations.',
    url: 'https://www.faa.gov/regulations_policies/advisory_circulars',
  },
];
