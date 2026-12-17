interface GroundSchoolReadingAssignment {
  id: string;
  track: 'ppl' | 'cfi-foi';
  lessonLabel: string;
  stageLabel: string;
  topics: readonly string[];
  references: readonly string[];
}

interface GroundSchoolFaaReference {
  code: string;
  title: string;
  scope: string;
  url: string;
}

/**
 * Structured FAA Reading Assignments derived from the program study sheets:
 * Core Aeronautical Knowledge modules plus optional CFI Fundamentals of Instructing (FOI) track.
 */
export const GROUND_SCHOOL_READING_ASSIGNMENTS: readonly GroundSchoolReadingAssignment[] = [
  {
    id: 'ak-aerodynamics-systems',
    track: 'ppl',
    stageLabel: 'Core Aeronautical Knowledge',
    lessonLabel: 'Module A · Aerodynamics, Controls & Systems',
    topics: [
      'Principles of flight',
      'Airplane flight controls',
      'Operation of aircraft systems & flight instruments',
    ],
    references: ['FAA-H-8083-25B (PHAK) — Chapters 4, 5, 6, 7 & 8', 'FAA AIM', 'FAA Advisory Circulars (ACs)'],
  },
  {
    id: 'ak-performance-aeromedical',
    track: 'ppl',
    stageLabel: 'Core Aeronautical Knowledge',
    lessonLabel: 'Module B · Performance, Weight & Balance & Aeromedical',
    topics: [
      'Performance and aircraft limitations',
      'Airplane weight and balance',
      'Aeromedical factors & fitness for flight',
    ],
    references: [
      'FAA-H-8083-1B (Weight & Balance) — Chapters 1, 2 & 5',
      'FAA-H-8083-25B (PHAK) — Chapters 10, 11 & 17',
      'FAA-H-8083-3C (AFH)',
    ],
  },
  {
    id: 'ak-nav-airspace-airports',
    track: 'ppl',
    stageLabel: 'Core Aeronautical Knowledge',
    lessonLabel: 'Module C · Navigation, Airspace & Airport Operations',
    topics: [
      'Navigation and cross-country flight planning',
      'National Airspace System (NAS)',
      'Airport operations and runway incursion avoidance',
    ],
    references: ['FAA-H-8083-25B (PHAK) — Chapters 14, 15 & 16', '14 CFR Parts 61 & 91', 'FAA AIM'],
  },
  {
    id: 'ak-night-endorsements-stage',
    track: 'ppl',
    stageLabel: 'Core Aeronautical Knowledge',
    lessonLabel: 'Module D · Night Ops, Nav Aids, Endorsements & Exam Prep',
    topics: [
      'Night operations & navigation aids',
      'Logbook entries and certificate endorsements',
      'IACRA application, NASA ASRS reporting & internal stage check / FAA Knowledge Test prep',
    ],
    references: [
      'AC 61-65H — Certification: Pilots and Flight & Ground Instructors',
      'FAA-H-8083-3C (AFH) — Chapter 10',
      'FAA-H-8083-15B (IFH) — Chapter 9',
      'IACRA · ASRS · FAA Airworthiness Directives (ADs)',
    ],
  },
  {
    id: 'foi-1',
    track: 'cfi-foi',
    stageLabel: 'CFI Track · Stage 1 (FOI)',
    lessonLabel: 'FOI Ground Lesson 1 · Communication & Instructor Role',
    topics: [
      'Introduction to flight instruction',
      'Being a flight instructor',
      'Human behavior and effective communication',
    ],
    references: [
      'FAA-H-8083-3C (Airplane Flying Handbook) — Chapter 1',
      'FAA-H-8083-9B (Aviation Instructor’s Handbook) — Chapters 2, 4 & 8',
    ],
  },
  {
    id: 'foi-2',
    track: 'cfi-foi',
    stageLabel: 'CFI Track · Stage 1 (FOI)',
    lessonLabel: 'FOI Ground Lesson 2 · Learning, Teaching & Assessment',
    topics: ['The learning process', 'The teaching process', 'Assessment and critique'],
    references: ['FAA-H-8083-9B (Aviation Instructor’s Handbook) — Chapters 3, 5 & 6'],
  },
  {
    id: 'foi-3',
    track: 'cfi-foi',
    stageLabel: 'CFI Track · Stage 1 (FOI)',
    lessonLabel: 'FOI Ground Lesson 3 · Risk Management, Planning & Stage Check',
    topics: [
      'Techniques of flight instruction and risk management',
      'Planning instructional activity',
      'Stage 1 FOI practice check & FAA FOI Knowledge Test readiness',
    ],
    references: ['FAA-H-8083-9B (Aviation Instructor’s Handbook) — Chapters 1, 7 & 9'],
  },
];

/** Official FAA publications & regulatory references used throughout the course. */
export const GROUND_SCHOOL_FAA_REFERENCES: readonly GroundSchoolFaaReference[] = [
  {
    code: 'FAA-H-8083-25B',
    title: 'Pilot’s Handbook of Aeronautical Knowledge (PHAK)',
    scope: 'Core Private Pilot theory: aerodynamics, systems, performance, weather, airspace, navigation & ADM',
    url: 'https://www.faa.gov/regulations_policies/handbooks_manuals/aviation/phak',
  },
  {
    code: 'FAA-H-8083-3C',
    title: 'Airplane Flying Handbook (AFH)',
    scope: 'Flight maneuvers, night operations (Ch. 10), stalls, emergencies & instructor standards (Ch. 1)',
    url: 'https://www.faa.gov/regulations_policies/handbooks_manuals/aviation/airplane_handbook',
  },
  {
    code: 'FAA-H-8083-1B',
    title: 'Aircraft Weight and Balance Handbook',
    scope: 'Weight & balance fundamentals, center of gravity limits, tabulated charts & loading calculations (Ch. 1, 2, 5)',
    url: 'https://www.faa.gov/regulations_policies/handbooks_manuals/aviation',
  },
  {
    code: 'FAA-H-8083-15B',
    title: 'Instrument Flying Handbook (IFH)',
    scope: 'Navigation aids (Ch. 9), flight instruments & inadvertent IMC recovery awareness',
    url: 'https://www.faa.gov/regulations_policies/handbooks_manuals/aviation/instrument_flying_handbook',
  },
  {
    code: 'FAA-H-8083-9B',
    title: 'Aviation Instructor’s Handbook (AIH)',
    scope: 'CFI Track Fundamentals of Instructing (FOI): learning theory, communication, assessment & risk management',
    url: 'https://www.faa.gov/regulations_policies/handbooks_manuals/aviation/aviation_instructors_handbook',
  },
  {
    code: '14 CFR Parts 61 & 91 · FAA AIM',
    title: 'Federal Aviation Regulations & Aeronautical Information Manual',
    scope: 'Certification prerequisites, airworthiness, airspace rules, AC 61-65H endorsements, ADs, IACRA & ASRS',
    url: 'https://www.faa.gov/air_traffic/publications/atpubs/aim_html/',
  },
];
