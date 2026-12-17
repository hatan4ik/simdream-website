import type { GroundSchoolCourseId } from '@/types';
import { GROUND_SCHOOL_CPL_LESSONS, GROUND_SCHOOL_IFR_LESSONS } from './curriculum-advanced';

export type GroundSchoolTopicCategory =
  | 'regulations'
  | 'aerodynamics'
  | 'systems'
  | 'performance'
  | 'operations'
  | 'weather'
  | 'human-factors'
  | 'navigation';

export interface GroundSchoolLesson {
  /** Official lesson identifier (GL1–GL16). */
  code: string;
  /** Week within the 8-week cohort sequence (1–8). */
  week: number;
  /** Classroom hours assigned to this lesson (sum = 60). */
  academicHours: number;
  /** US FAA aviation-standard lesson title anchored to PHAK (FAA-H-8083-25C). */
  title: string;
  /** Primary subject pillar for interactive filtering. */
  category: GroundSchoolTopicCategory;
  /** Detailed syllabus sub-topics covered in this lesson. */
  topics: readonly string[];
  /** Official FAA handbook / CFR / ACS references mapped to this lesson. */
  faaRefs: readonly string[];
}

/**
 * Complete 16-lesson, 60-hour FAA Private Pilot Ground School syllabus structured
 * across 8 weeks (2 classroom sessions per week) and anchored to all 17 chapters of
 * the Pilot's Handbook of Aeronautical Knowledge (PHAK, FAA-H-8083-25C), 14 CFR
 * Parts 61 & 91, the FAA AIM, and the Private Pilot – Airplane ACS (FAA-S-ACS-6C).
 */
export const GROUND_SCHOOL_LESSONS: readonly GroundSchoolLesson[] = [
  {
    code: 'GL1',
    week: 1,
    academicHours: 3,
    title: 'Introduction to Flying & FAA Regulations',
    category: 'regulations',
    topics: [
      'Private Pilot certificate prerequisites & training roadmap',
      '14 CFR Part 61 privileges, limitations, and currency',
      '14 CFR Part 91 general operating rules & FAA AIM',
      'Private Pilot Knowledge Test (PAR) & ACS overview',
    ],
    faaRefs: ['PHAK (FAA-H-8083-25C) Ch. 1', '14 CFR Parts 61 & 91', 'FAA-S-ACS-6C'],
  },
  {
    code: 'GL2',
    week: 1,
    academicHours: 6,
    title: 'Aircraft Construction & Principles of Flight',
    category: 'aerodynamics',
    topics: [
      'Airframe structures, fuselage, wings, and empennage',
      'Four forces of flight & airfoil aerodynamics',
      'Angle of attack, stalls, and spin awareness',
      'Load factors, turning tendencies, and stability',
      'Energy management & wake turbulence avoidance',
    ],
    faaRefs: ['PHAK (FAA-H-8083-25C) Ch. 3–5', 'AFH (FAA-H-8083-3C) Ch. 4'],
  },
  {
    code: 'GL3',
    week: 2,
    academicHours: 3,
    title: 'Primary & Secondary Flight Controls',
    category: 'aerodynamics',
    topics: [
      'Three axes of rotation and flight control mechanics',
      'Ailerons, elevator, stabilator, and rudder',
      'Flaps, trim systems, spoilers, and high-lift devices',
      'Control effectiveness across airspeed regimes',
    ],
    faaRefs: ['PHAK (FAA-H-8083-25C) Ch. 6'],
  },
  {
    code: 'GL4',
    week: 2,
    academicHours: 4,
    title: 'Flight Instruments & Avionics',
    category: 'systems',
    topics: [
      'Pitot-static system, altimeter, VSI, and airspeed indicator',
      'Gyroscopic instruments & attitude/heading systems',
      'Magnetic compass errors (variation, deviation, dip)',
      'Electronic flight displays (glass cockpit / PFD & MFD)',
    ],
    faaRefs: ['PHAK (FAA-H-8083-25C) Ch. 8'],
  },
  {
    code: 'GL5',
    week: 3,
    academicHours: 4,
    title: 'Aircraft Systems',
    category: 'systems',
    topics: [
      'Reciprocating engines, ignition, and fuel/induction systems',
      'Fixed-pitch and constant-speed propellers',
      'Electrical, vacuum, hydraulic, and brake systems',
      'Landing gear configurations & environmental systems',
    ],
    faaRefs: ['PHAK (FAA-H-8083-25C) Ch. 7'],
  },
  {
    code: 'GL6',
    week: 3,
    academicHours: 4,
    title: 'Flight Manuals, Airworthiness & Required Documents',
    category: 'regulations',
    topics: [
      'POH / AFM sections, limitations, and placards',
      'Required onboard documents (ARROW) & maintenance logs',
      'Required inspections, Airworthiness Directives (ADs), and MEL',
      'Preventive maintenance & preflight airworthiness checks',
    ],
    faaRefs: ['PHAK (FAA-H-8083-25C) Ch. 9', '14 CFR Part 91', 'FAA ADs & ACs'],
  },
  {
    code: 'GL7',
    week: 4,
    academicHours: 3,
    title: 'Weight and Balance',
    category: 'performance',
    topics: [
      'Datum, arm, moment, and center of gravity (CG) limits',
      'Effects of forward, aft, and overweight loading on flight',
      'Computation, loading graphs, and tabulated CG charts',
      'Hands-on weight shift & flight-plan loading workshop',
    ],
    faaRefs: ['PHAK (FAA-H-8083-25C) Ch. 10', 'FAA-H-8083-1B'],
  },
  {
    code: 'GL8',
    week: 4,
    academicHours: 4,
    title: 'Aircraft Performance & Limitations',
    category: 'performance',
    topics: [
      'Pressure altitude, density altitude, and atmospheric effects',
      'Takeoff and landing distance charts & wind corrections',
      'Climb, cruise, range, and endurance performance tables',
      'High-density-altitude and short/soft-field operations',
    ],
    faaRefs: ['PHAK (FAA-H-8083-25C) Ch. 11'],
  },
  {
    code: 'GL9',
    week: 5,
    academicHours: 3,
    title: 'Airport Operations & Communications',
    category: 'operations',
    topics: [
      'Towered vs. non-towered airports & CTAF procedures',
      'Traffic patterns, entries, and right-of-way rules',
      'Runway/taxiway signage, markings, and lighting',
      'ATC phraseology, light-gun signals, and runway incursion avoidance',
    ],
    faaRefs: ['PHAK (FAA-H-8083-25C) Ch. 14', 'FAA AIM'],
  },
  {
    code: 'GL10',
    week: 5,
    academicHours: 4,
    title: 'National Airspace System (NAS) & Sectional Charts',
    category: 'regulations',
    topics: [
      'Controlled airspace classes (A, B, C, D, E) & entry rules',
      'Class G uncontrolled airspace & VFR weather minimums',
      'Special use airspace (MOA, Restricted, Prohibited, TFR)',
      'Sectional Charts, the Chart Supplement, and NOTAMs',
    ],
    faaRefs: ['PHAK (FAA-H-8083-25C) Ch. 15', '14 CFR Part 91', 'FAA AIM'],
  },
  {
    code: 'GL11',
    week: 6,
    academicHours: 3,
    title: 'Weather Theory',
    category: 'weather',
    topics: [
      'Earth’s atmosphere, pressure systems, and global circulation',
      'Air masses, frontal boundaries, and atmospheric stability',
      'Clouds, fog, precipitation, and visibility restrictions',
      'Turbulence, structural icing, and thunderstorm hazards',
    ],
    faaRefs: ['PHAK (FAA-H-8083-25C) Ch. 12', 'FAA-H-8083-28A'],
  },
  {
    code: 'GL12',
    week: 6,
    academicHours: 4,
    title: 'Aviation Weather Services & Go/No-Go Decisions',
    category: 'weather',
    topics: [
      'Decoding METARs, SPECIs, TAFs, and PIREPs',
      'AIRMETs, SIGMETs, Convective SIGMETs, and winds aloft',
      'Prog charts, radar imagery, and official weather briefings',
      'Personal minimums & real-world go/no-go decision drills',
    ],
    faaRefs: ['PHAK (FAA-H-8083-25C) Ch. 13', 'FAA-H-8083-28A', 'FAA AIM'],
  },
  {
    code: 'GL13',
    week: 7,
    academicHours: 3,
    title: 'Aeromedical Factors & Fitness for Flight',
    category: 'human-factors',
    topics: [
      'Medical certificates, BasicMed, and the IMSAFE checklist',
      'Hypoxia, hyperventilation, and carbon monoxide poisoning',
      'Spatial disorientation, vestibular & visual flight illusions',
      'Alcohol, drugs, and controlled substances (14 CFR 91.17)',
    ],
    faaRefs: ['PHAK (FAA-H-8083-25C) Ch. 17', 'FAA AIM'],
  },
  {
    code: 'GL14',
    week: 7,
    academicHours: 3,
    title: 'Aeronautical Decision-Making (ADM) & SRM',
    category: 'human-factors',
    topics: [
      'Hazardous attitudes, antidotes, and the PAVE / DECIDE models',
      'Single-Pilot Resource Management (SRM) & 5P checklist',
      'Workload management, automation traps, and CFIT prevention',
      'Risk assessment matrices & NASA ASRS safety reporting',
    ],
    faaRefs: ['PHAK (FAA-H-8083-25C) Ch. 2', 'FAA-S-ACS-6C'],
  },
  {
    code: 'GL15',
    week: 8,
    academicHours: 6,
    title: 'VFR Navigation & Cross-Country Flight Planning',
    category: 'navigation',
    topics: [
      'Pilotage, dead reckoning, and Sectional Chart plotting',
      'Wind correction angles, groundspeed, and fuel calculations',
      'Hands-on E6B flight computer, plotter, and EFB workflow',
      'VOR / GPS navigation basics, diversions, and VFR flight plans',
    ],
    faaRefs: ['PHAK (FAA-H-8083-25C) Ch. 16', 'FAA AIM'],
  },
  {
    code: 'GL16',
    week: 8,
    academicHours: 3,
    title: 'Emergency Operations & Knowledge Test Strategy',
    category: 'operations',
    topics: [
      'Engine, electrical, flight-instrument, and system malfunctions',
      'Avoiding and escaping inadvertent flight into IMC (VFR into IMC)',
      'In-flight icing, wind shear, and lost-communication procedures',
      'FAA Private Pilot Knowledge Test (PAR) pacing & final review',
    ],
    faaRefs: ['PHAK (FAA-H-8083-25C) Ch. 12 & 16', 'AFH (FAA-H-8083-3C) Ch. 18', 'FAA-S-ACS-6C'],
  },
];

export const GROUND_SCHOOL_CURRICULA: Readonly<Record<GroundSchoolCourseId, readonly GroundSchoolLesson[]>> = {
  ppl: GROUND_SCHOOL_LESSONS,
  ifr: GROUND_SCHOOL_IFR_LESSONS,
  cpl: GROUND_SCHOOL_CPL_LESSONS,
};
