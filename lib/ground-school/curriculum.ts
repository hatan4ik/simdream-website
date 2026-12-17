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
  /** Academic hours assigned to this lesson (sum = 60). */
  academicHours: number;
  /** English aviation-standard lesson title from the FAA Private Pilot syllabus. */
  title: string;
  /** Primary subject pillar for interactive filtering. */
  category: GroundSchoolTopicCategory;
  /** Detailed syllabus sub-topics covered in this lesson. */
  topics: readonly string[];
  /** Official FAA handbook / CFR references mapped to this lesson. */
  faaRefs: readonly string[];
}

/**
 * Complete 16-lesson, 60-hour FAA Private Pilot Ground School syllabus
 * structured across the 8-week program (2 ground lessons per week).
 */
export const GROUND_SCHOOL_LESSONS: readonly GroundSchoolLesson[] = [
  {
    code: 'GL1',
    week: 1,
    academicHours: 3,
    title: 'Introduction',
    category: 'regulations',
    topics: [
      'Private Pilot Course Overview',
      'Certification requirements and prerequisites',
      'US FAA Regulations and publications',
    ],
    faaRefs: ['14 CFR Part 61', '14 CFR Part 91', 'FAA AIM'],
  },
  {
    code: 'GL2',
    week: 1,
    academicHours: 6,
    title: 'Aerodynamics and Principles of Flight',
    category: 'aerodynamics',
    topics: [
      'Aircraft structure and design',
      'Basic aerodynamic concepts',
      'Forces in flight',
      'Stall and recovery',
      'Performance',
      'Energy management',
      'Wake turbulence awareness',
    ],
    faaRefs: ['FAA-H-8083-25B Ch. 4–5', 'FAA-H-8083-3C'],
  },
  {
    code: 'GL3',
    week: 2,
    academicHours: 3,
    title: 'Primary and Secondary Flight Controls',
    category: 'aerodynamics',
    topics: ['Axes of motion', 'Primary control surfaces', 'Secondary controls', 'Stability'],
    faaRefs: ['FAA-H-8083-25B Ch. 6'],
  },
  {
    code: 'GL4',
    week: 2,
    academicHours: 4,
    title: 'Flight Instruments',
    category: 'systems',
    topics: [
      'Pitot-static system and instruments',
      'Gyroscopic instruments',
      'Magnetic compass and errors',
      'Introduction to glass cockpit',
    ],
    faaRefs: ['FAA-H-8083-25B Ch. 8'],
  },
  {
    code: 'GL5',
    week: 3,
    academicHours: 4,
    title: 'Aircraft Systems',
    category: 'systems',
    topics: ['Engine', 'Propeller', 'Electrical system', 'Landing gear'],
    faaRefs: ['FAA-H-8083-25B Ch. 7'],
  },
  {
    code: 'GL6',
    week: 3,
    academicHours: 4,
    title: 'Airworthiness Requirements',
    category: 'regulations',
    topics: ['Regulations', 'Aircraft documents', 'Preventive maintenance', 'Pre-flight inspections'],
    faaRefs: ['14 CFR Part 91', 'FAA ADs & ACs', 'FAA-H-8083-25B Ch. 9'],
  },
  {
    code: 'GL7',
    week: 4,
    academicHours: 3,
    title: 'Weight and Balance',
    category: 'performance',
    topics: [
      'Basic concepts',
      'Center of gravity vs. center of pressure',
      'Use of tabulated data and charts',
      'Practical weight & balance exercise',
    ],
    faaRefs: ['FAA-H-8083-1B Ch. 1, 2 & 5', 'FAA-H-8083-25B Ch. 10'],
  },
  {
    code: 'GL8',
    week: 4,
    academicHours: 4,
    title: 'Determining Aircraft Performance and Limitations',
    category: 'performance',
    topics: ['Takeoff and landing', 'Climb', 'Cruise', 'High altitude operations'],
    faaRefs: ['FAA-H-8083-25B Ch. 11'],
  },
  {
    code: 'GL9',
    week: 5,
    academicHours: 3,
    title: 'Airport Operations',
    category: 'operations',
    topics: [
      'Airport information',
      'Towered vs. non-towered operations',
      'Ground operations',
      'Day and night operations',
      'Signage and lighting',
      'Traffic pattern',
      'Runway incursion awareness',
    ],
    faaRefs: ['FAA-H-8083-25B Ch. 14', 'FAA AIM', 'FAA-H-8083-3C Ch. 10'],
  },
  {
    code: 'GL10',
    week: 5,
    academicHours: 4,
    title: 'USA National Airspace System',
    category: 'regulations',
    topics: [
      'Controlled airspace',
      'Uncontrolled airspace',
      'Special use airspace',
      'Sectional Charts and the Chart Supplement',
      'NOTAMs',
    ],
    faaRefs: ['FAA-H-8083-25B Ch. 15', '14 CFR Part 91'],
  },
  {
    code: 'GL11',
    week: 6,
    academicHours: 3,
    title: 'Weather Theory',
    category: 'weather',
    topics: [
      'Earth’s atmosphere',
      'Weather in the northern hemisphere',
      'Fronts',
      'Turbulence',
      'Icing',
      'Thunderstorms',
    ],
    faaRefs: ['FAA-H-8083-25B Ch. 12'],
  },
  {
    code: 'GL12',
    week: 6,
    academicHours: 4,
    title: 'Weather Information and Services',
    category: 'weather',
    topics: [
      'Weather information outlets',
      'Severe and adverse weather',
      'Forecasts',
      'Local weather services',
      'Winds aloft',
      'Graphical services',
      'Making go/no-go decisions',
    ],
    faaRefs: ['FAA-H-8083-25B Ch. 13', 'FAA AIM'],
  },
  {
    code: 'GL13',
    week: 7,
    academicHours: 3,
    title: 'Aeromedical Factors',
    category: 'human-factors',
    topics: [
      'IMSAFE checklist',
      'Medical certificate',
      'Hypoxia',
      'Illusions in flight',
      'Alcohol, drugs, and controlled substances',
    ],
    faaRefs: ['FAA-H-8083-25B Ch. 17', 'FAA AIM'],
  },
  {
    code: 'GL14',
    week: 7,
    academicHours: 3,
    title: 'Aeronautical Decision Making',
    category: 'human-factors',
    topics: [
      'Aeronautical Decision-Making (ADM)',
      'Single-Pilot Resource Management (SRM)',
      'Flight safety practices',
    ],
    faaRefs: ['FAA-H-8083-25B Ch. 2', 'ASRS'],
  },
  {
    code: 'GL15',
    week: 8,
    academicHours: 6,
    title: 'Navigation',
    category: 'navigation',
    topics: [
      'Principles of navigation',
      'Wind correction',
      'Use of E6B flight computer, plotter, and EFB',
      'VFR flight planning',
      'Filing a VFR flight plan',
      'Cross-country navigation exercise',
    ],
    faaRefs: ['FAA-H-8083-25B Ch. 16', 'FAA-H-8083-15B Ch. 9'],
  },
  {
    code: 'GL16',
    week: 8,
    academicHours: 3,
    title: 'Emergency Procedures',
    category: 'operations',
    topics: [
      'Engine and system malfunctions',
      'Inadvertent flight into IMC (VFR into IMC)',
      'In-flight icing',
      'Wind shear',
    ],
    faaRefs: ['FAA-H-8083-3C', 'FAA AIM'],
  },
];
