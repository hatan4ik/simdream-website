import {
  GROUND_SCHOOL_ADDITIONAL_INSTRUCTORS_EN,
  GROUND_SCHOOL_INSTRUCTOR_PROFILE_EN,
} from './instructor/en';
import { GROUND_SCHOOL_ORAL_PREP_EN } from './oral-prep/en';
import type { GroundSchoolCopy } from './types';

export const GROUND_SCHOOL_COPY_EN: GroundSchoolCopy = {
  navLabel: 'Ground School',
  courseSelectorLabel: 'Choose Your FAA Ground School Track',
  courseTabs: {
    ppl: {
      tabLabel: 'Private Pilot (PPL)',
      tabMeta: '8 Weeks · 60h · 16 Lessons',
      tabSummary: 'All 17 chapters of the official FAA Pilot’s Handbook for first-time pilots and Knowledge Test prep.',
    },
    ifr: {
      tabLabel: 'Instrument Rating (IFR)',
      tabMeta: '6 Weeks · 50h · 12 Lessons',
      tabSummary: 'Complete IFR ground training: clearances, holds, approaches, weather, and Instrument Knowledge Test prep.',
    },
    cpl: {
      tabLabel: 'Commercial Pilot (CPL)',
      tabMeta: '4 Weeks · 40h · 8 Lessons',
      tabSummary: 'Part 119 commercial rules, complex and high-altitude systems, commercial maneuvers, and Knowledge Test prep.',
    },
  },
  heroBadge: 'FAA PRIVATE PILOT GROUND SCHOOL · 8 WEEKS · 60 CLASSROOM HOURS',
  heroTitle: 'FAA Private Pilot Ground School & Knowledge Test Preparation',
  heroSubtitle:
    'An 8-week, 60-hour live Private Pilot Ground School built directly on all 17 chapters of the official FAA Pilot’s Handbook of Aeronautical Knowledge (FAA-H-8083-25C), 14 CFR Parts 61 & 91, and the Private Pilot ACS.',
  heroPrimaryCta: 'Register & Pay Online',
  heroSecondaryCta: 'View 8-Week Syllabus',
  heroInquiryCta: 'Ask About Next Cohort',
  stats: {
    durationLabel: 'Duration',
    durationValue: '8 Weeks',
    hoursLabel: 'Curriculum',
    hoursValue: '60 Classroom Hours · 16 Lessons',
    instructorLabel: 'Lead Instructor',
    instructorRole: 'FAA Certified Flight, Instrument & Multi-Engine Instructor',
    tuitionLabel: 'Course Tuition',
    tuitionNote: 'Full 8-week program in ILS (VAT included)',
  },
  whyUsBadge: 'WHY STUDY WITH US · 20 YEARS OF AVIATION INSTRUCTION',
  whyUsTitle: 'Built From 20 Years of Ground and Flight Instruction',
  whyUsLead:
    'Many student pilots start ground school the hard way: memorizing disconnected question banks, decoding technical FAA English alone, or paying for flights and hotels abroad just to sit in a classroom. Drawing on 20 years of instruction, we teach you to brief, calculate, and reason through the entire FAA handbook from Day 1 so you walk into the FAA Knowledge Test and checkride oral genuinely ready.',
  whyUsPillars: [
    {
      title: '20 Years of Instruction: Understanding Over Rote Memorization',
      description:
        'Memorizing question banks falls apart the moment a test item is reworded or an examiner asks "why?" during your checkride oral. Two decades of teaching pilots build solid first-principles command across aerodynamics, weather, airspace, and performance.',
    },
    {
      title: 'Master Aviation English Before Test Day',
      description:
        'Federal Aviation Regulations, aviation chart legends, weather briefings, and FAA test items rely on precise technical English. Throughout your course you train directly in official FAA handbook and FAR/AIM terminology until reading and briefing in aviation English feels natural.',
    },
    {
      title: 'Save Thousands on Travel by Completing Ground School at Home',
      description:
        'Studying ground school overseas burns budget on airfare, hotels, rental cars, and waiting days before you log a single flight hour. Complete every classroom hour from Israel (Tel Aviv classroom, live online, or hybrid) and save your travel budget for airplane time.',
    },
    {
      title: 'Guided FAA Knowledge Test Walkthrough',
      description:
        'We walk step by step through the actual FAA Knowledge Test workflow: cross-checking the Airman Knowledge Testing Supplement, pacing E6B and performance calculations under time pressure, and avoiding common distractor traps.',
    },
    {
      title: 'Targeted Weak-Spot Diagnostics Across Every Lesson',
      description:
        'Instead of re-reading chapters you already know, your instructor pinpoints your exact gaps across every handbook topic and closes them with targeted drills, practice exams, and 1-on-1 debriefs before you schedule the test.',
    },
  ],
  overviewBadge: 'CLASSROOM ENVIRONMENT',
  overviewTitle: 'Structured Ground Instruction Taught by Active Pilots',
  overview:
    'Our instructors bring official FAA handbooks off the page through live classroom discussions, Sectional and IFR chart labs, and real cockpit scenarios. Attend in Tel Aviv, live online, or hybrid without relocating abroad for ground school.',
  classroomTitle: 'Interactive Sessions With Fellow Student Pilots',
  classroomDescription:
    'Every class leaves time to ask questions, brief Sectional and IFR charts, work E6B and performance problems, and decode live METARs and TAFs so sharp cockpit habits start before you step into the aircraft.',
  instructorCardBadge: 'LEAD FLIGHT INSTRUCTOR',
  instructorCardDescription:
    'Active FAA flight instructor guiding student pilots week by week through every handbook chapter, from aerodynamics and airspace to cross-country planning, ADM, and checkride oral readiness.',
  learnBadge: '8-WEEK ROADMAP · ALL 17 HANDBOOK CHAPTERS',
  learnTitle: 'What You Will Learn, Week by Week',
  learnSubtitle:
    'Every week maps directly to specific chapters of the FAA Pilot’s Handbook of Aeronautical Knowledge (FAA-H-8083-25C), 14 CFR Parts 61 & 91, and the Private Pilot – Airplane ACS (FAA-S-ACS-6C).',
  learnPillars: [
    {
      weekTag: 'Week 1 · Ch. 1, 3–5',
      title: 'FAA Rules, Airframes & Aerodynamics',
      description: 'Pilot certification rules (Part 61), operating rules (Part 91), aircraft construction, four forces of flight, stalls, stability, and wake turbulence.',
    },
    {
      weekTag: 'Week 2 · Ch. 6 & 8',
      title: 'Flight Controls & Flight Instruments',
      description: 'Primary and secondary flight controls, trim and flaps, pitot-static and gyroscopic instruments, magnetic compass errors, and glass cockpits.',
    },
    {
      weekTag: 'Week 3 · Ch. 7 & 9',
      title: 'Aircraft Systems & Airworthiness',
      description: 'Engines, propellers, electrical and fuel systems, landing gear, POH/AFM limitations, required onboard documents, inspections, and ADs.',
    },
    {
      weekTag: 'Week 4 · Ch. 10–11',
      title: 'Weight & Balance and Performance',
      description: 'Center of gravity (CG) calculations, loading graphs, density altitude, takeoff/landing distance charts, climb, cruise, and range tables.',
    },
    {
      weekTag: 'Week 5 · Ch. 14–15',
      title: 'Airport Operations & Airspace (NAS)',
      description: 'Towered and non-towered airports, traffic patterns, signage, ATC communications, airspace classes (A–G), Sectional Charts, and NOTAMs.',
    },
    {
      weekTag: 'Week 6 · Ch. 12–13',
      title: 'Weather Theory & Weather Services',
      description: 'Atmosphere, fronts, icing, turbulence, thunderstorms, METAR/TAF/PIREPs, AIRMET/SIGMET advisories, and practical go/no-go decisions.',
    },
    {
      weekTag: 'Week 7 · Ch. 2 & 17',
      title: 'Aeromedical Factors & ADM',
      description: 'Pilot fitness checks, medical certificates, hypoxia, spatial disorientation, flight illusions, structured risk models, and Single-Pilot Resource Management.',
    },
    {
      weekTag: 'Week 8 · Ch. 16 & Test Prep',
      title: 'VFR Navigation, Emergencies & Exam Prep',
      description: 'Pilotage, dead reckoning, E6B flight planning, VFR flight plans, system malfunctions, inadvertent IMC avoidance, and Knowledge Test pacing.',
    },
  ],
  learnMoreNote:
    'The Pilot’s Handbook of Aeronautical Knowledge (FAA-H-8083-25C) is the single core textbook for the FAA Private Pilot Knowledge Test. The Airplane Flying Handbook (FAA-H-8083-3C) is referenced separately for flight maneuvers and emergency procedures.',
  audienceBadge: 'WHO SHOULD ATTEND',
  audienceTitle: 'Built for Aspiring Pilots & Active Students',
  audienceSubtitle: 'No prior flight hours are required for PPL (IFR and CPL tracks build on a Private Pilot foundation).',
  audienceItems: [
    {
      title: 'Anyone Planning to Earn a Private Pilot Certificate',
      description: 'Build a complete aeronautical foundation before paying for airplane hours and understand FAA certification requirements from Day 1.',
    },
    {
      title: 'Students Starting or Currently in Flight Training',
      description: 'Pair your flight training with structured weekly ground school so every preflight briefing and maneuver makes immediate sense.',
    },
    {
      title: 'Candidates Preparing for the FAA Private Pilot Knowledge Test',
      description: 'Cover all 17 handbook chapters systematically, practice chart and E6B calculations, and resolve weak areas with an instructor.',
    },
    {
      title: 'Aviation Enthusiasts Deepening Their Knowledge',
      description: 'Strengthen your command of airspace, meteorology, aircraft systems, and cockpit decision-making in a supportive classroom.',
    },
  ],
  syllabusBadge: 'COMPLETE SYLLABUS · GL1–GL16 · ALL 17 CHAPTERS',
  syllabusTitle: '8-Week Program Syllabus (60 Classroom Hours)',
  syllabusSubtitle:
    'Built directly on the FAA Pilot’s Handbook of Aeronautical Knowledge (FAA-H-8083-25C, Chapters 1–17), 14 CFR Parts 61 & 91, and the Private Pilot – Airplane ACS (FAA-S-ACS-6C). Two structured classroom sessions per week.',
  syllabusAllFilter: 'All 16 Lessons (60h)',
  syllabusCategoryLabels: {
    regulations: 'Regulations & Airspace',
    aerodynamics: 'Aerodynamics & Controls',
    systems: 'Systems & Instruments',
    performance: 'Performance & W&B',
    operations: 'Airports & Emergencies',
    weather: 'Weather',
    'human-factors': 'ADM & Aeromedical',
    navigation: 'Navigation',
  },
  syllabusWeekPrefix: 'Week',
  syllabusHoursUnit: 'h',
  syllabusTotalLabel: 'Total Classroom Hours',
  syllabusTopicCol: 'Topics & Scope',
  syllabusRefsLabel: 'FAA Refs',
  materialsBadge: 'STUDY MATERIALS & FAA HANDBOOK GUIDE',
  materialsTitle: 'Weekly Reading Plan & Official FAA Library by Rating',
  materialsSubtitle:
    'Your Private Pilot reading schedule tracks the 8-week syllabus across all 17 chapters of the official FAA handbook. Below it, official FAA publications are organized by certificate and rating so you know exactly which books apply at each stage.',
  materialsReadingLabel: 'Assigned Chapters & Official Sources',
  materialsReferencesTitle: 'Official FAA Handbooks by Pilot Certificate & Rating',
  materialsReferencesSubtitle:
    'New to FAA training? Start only with the Private Pilot tab below. Instrument, Commercial, and Flight Instructor (CFI) handbooks are listed separately as a progression roadmap.',
  materialsTierLabels: {
    private: 'Private Pilot (PPL)',
    instrument: 'Instrument Rating (IFR)',
    commercial: 'Commercial Pilot (CPL)',
    cfi: 'Flight Instructor (CFI)',
  },
  materialsTierDescriptions: {
    private:
      'Required and companion publications for Private Pilot Ground School: FAA-H-8083-25C covers all Knowledge Test material; FAR/AIM and ACS define rules and standards; the Airplane Flying Handbook supports flight maneuvers.',
    instrument:
      'Used in our Instrument Rating Ground School (not required for Private Pilot): built around the Instrument Flying Handbook (FAA-H-8083-15B) and Instrument Procedures Handbook (FAA-H-8083-16B).',
    commercial:
      'Used in our Commercial Pilot Ground School (not required for Private Pilot): built around the Commercial Pilot ACS (FAA-S-ACS-7B), Part 119 rules, and commercial maneuvers.',
    cfi:
      'Not required for PPL, IFR, or CPL. Fundamentals of Instructing (FOI) and AC 61-65 instructor endorsement guidance apply specifically to Flight Instructor (CFI) candidates.',
  },
  materialsRoleLabels: {
    primary: 'Core Textbook / Standard',
    companion: 'Flight Training Companion',
    reference: 'Optional Reference',
  },
  materialsOpenManual: 'Open Official FAA Page',
  formatTitle: 'Delivery Options',
  formatItems: ['Live online sessions', 'In-person classroom in Tel Aviv', 'Hybrid schedule arranged with coordinator'],
  checkoutBadge: 'ONLINE REGISTRATION & PAYMENT',
  checkoutTitle: 'Reserve Your Seat & Pay Tuition',
  checkoutSubtitle:
    'Enter your student details and confirm program policies to proceed to secure online checkout for the full 8-week (60-hour) Private Pilot Ground School.',
  tuitionLabel: 'Full 8-Week Course Tuition',
  tuitionDetail:
    'Total tuition shown in Israeli shekels, VAT included (60 classroom hours, GL1–GL16, covering Chapters 1–17 of FAA-H-8083-25C). Cohort dates and delivery format are confirmed upon registration.',
  checkoutSubmit: 'Continue to Secure Payment',
  checkoutSubmitting: 'Opening Checkout…',
  checkoutRedirecting: 'Redirecting to secure payment…',
  checkoutError: 'We could not open checkout right now. Check your details or use the inquiry form below.',
  invalidPhoneError: 'Enter a phone number with a country code, for example +972…',
  requestBadge: 'COHORT INQUIRY & QUESTIONS',
  requestTitle: 'Have Questions Before Registering?',
  requestDescription:
    'Ask about the next cohort start date, evening class schedule, or which FAA or EASA track fits your flying goals. Your inquiry goes directly to our training coordinator.',
  formName: 'Full Name',
  formEmail: 'Email',
  formPhone: 'Phone / WhatsApp',
  formPathway: 'Training Pathway',
  formModality: 'Preferred Format',
  formFocus: 'Topics or Questions',
  formFocusPlaceholder: 'For example: next cohort start date, evening schedule, or choosing between PPL, IFR, and CPL…',
  formConsent: 'I agree that SimDream may use these details to respond to my Ground School inquiry, as described in the Privacy Policy.',
  formSubmit: 'Send Cohort Inquiry',
  formSubmitting: 'Sending…',
  formSuccessTitle: 'Inquiry Received',
  formSuccessDescription: 'Our training coordinator received your inquiry and will reply with upcoming cohort dates and class times.',
  formError: 'Your request could not be sent. Check the fields and try again.',
  pathwayOptions: {
    faa: 'FAA Ground School (PPL / IFR / CPL)',
    easa: 'EASA Ground Knowledge / Oral Prep',
    exploring: 'Unsure / Pathway Consultation',
  },
  modalityOptions: {
    online: 'Online (Live)',
    in_person: 'In Person in Tel Aviv',
    hybrid: 'Hybrid',
  },
  disclosureTitle: 'Important Program Disclosure',
  disclosure:
    'Ground School is independent educational coaching and knowledge-test preparation. It is not an FAA- or EASA-approved flight school, does not issue a pilot certificate, rating, official training credit, or examination result, and does not guarantee passing an external written or oral test. Final cohort dates and schedule details are confirmed with each enrolled student.',
  advancedTracks: {
    ifr: {
      heroBadge: 'FAA INSTRUMENT RATING GROUND SCHOOL · 6 WEEKS · 50 CLASSROOM HOURS',
      heroTitle: 'FAA Instrument Rating (IFR) Ground School & Knowledge Test Preparation',
      heroSubtitle:
        'A 6-week, 50-hour live Instrument Ground School built directly on the Instrument Flying Handbook (FAA-H-8083-15B, Ch. 1–11), the Instrument Procedures Handbook (FAA-H-8083-16B, Ch. 1–6), 14 CFR Part 91 IFR rules, and the Instrument Rating ACS.',
      heroSecondaryCta: 'View 6-Week IFR Syllabus',
      durationValue: '6 Weeks',
      hoursValue: '50 Classroom Hours · 12 Lessons',
      tuitionNote: 'Full 6-week IFR program in ILS (VAT included)',
      learnBadge: '6-WEEK IFR ROADMAP · FAA INSTRUMENT HANDBOOKS',
      learnTitle: 'What You Will Master in IFR Ground School',
      learnSubtitle:
        'Every week progresses from attitude instrument flying and IFR regulations to en route charts, holding patterns, ILS and RNAV approaches, icing weather, and lost-communications procedures.',
      learnPillars: [
        {
          weekTag: 'Week 1 · Regs & Human Factors',
          title: 'IFR Regulations, Currency & Spatial Disorientation',
          description: '14 CFR 61.65 prerequisites, instrument currency and required avionics, spatial disorientation in IMC, and single-pilot IFR risk management.',
        },
        {
          weekTag: 'Week 2 · Instruments & Scan',
          title: 'Flight Instruments, Glass Cockpits & Attitude Scan',
          description: 'Pitot-static and gyro/AHRS failure modes, PFD reversionary displays, disciplined instrument scan, and partial-panel unusual-attitude recovery.',
        },
        {
          weekTag: 'Week 3 · Nav & Departures',
          title: 'IFR Navigation, Clearances & Departures (ODP/SID)',
          description: 'VOR, DME, ILS, and RNAV/WAAS GPS minimums, copying IFR clearances, climb gradients, Obstacle Departure Procedures, and SIDs.',
        },
        {
          weekTag: 'Week 4 · En Route & Holds',
          title: 'En Route Charts, Holding Patterns & Arrivals (STARs)',
          description: 'Low-altitude en route airways, minimum safe altitudes, direct/parallel/teardrop holding entries, STARs, and procedure turns.',
        },
        {
          weekTag: 'Week 5 · Approaches & Weather',
          title: 'Instrument Approaches & IFR Weather Hazards',
          description: 'Briefing ILS precision and RNAV/VOR non-precision plates, 14 CFR 91.175 minimums, missed approaches, structural icing, and embedded convection.',
        },
        {
          weekTag: 'Week 6 · Planning & Emergencies',
          title: 'IFR Cross-Country, Lost Comms & Test Mastery',
          description: 'Alternate airport rules (1-2-3), legal fuel reserves (91.167), lost-communications procedures (14 CFR 91.185), and Instrument Knowledge Test pacing.',
        },
      ],
      learnMoreNote:
        'Anchored directly to the Instrument Flying Handbook (FAA-H-8083-15B) and Instrument Procedures Handbook (FAA-H-8083-16B), paired with the Instrument Rating – Airplane ACS (FAA-S-ACS-8C).',
      syllabusBadge: 'COMPLETE IFR SYLLABUS · IR1–IR12 · 50 HOURS',
      syllabusTitle: '6-Week Instrument Rating Syllabus (50 Classroom Hours)',
      syllabusSubtitle:
        '12 structured lessons (2 sessions per week) covering every chapter of FAA-H-8083-15B and FAA-H-8083-16B, real-world approach plate briefings, and FAA Instrument Knowledge Test drills.',
      syllabusAllFilter: 'All 12 Lessons (50h)',
      materialsSubtitle:
        'Your 4-stage Instrument Rating reading schedule maps directly to Lessons IR1–IR12 across FAA-H-8083-15B and FAA-H-8083-16B. Official FAA handbooks are grouped by rating below.',
      checkoutTitle: 'Reserve Your IFR Seat & Pay Tuition',
      checkoutSubtitle:
        'Enter your details and confirm program policies to proceed to secure online checkout for the 6-week (50-hour) FAA Instrument Rating Ground School.',
      tuitionLabel: 'Full 6-Week IFR Tuition',
      tuitionDetail:
        'Total tuition shown in Israeli shekels, VAT included (50 classroom hours, IR1–IR12, covering FAA-H-8083-15B & 16B). Cohort dates and format are confirmed upon registration.',
    },
    cpl: {
      heroBadge: 'FAA COMMERCIAL PILOT GROUND SCHOOL · 4 WEEKS · 40 CLASSROOM HOURS',
      heroTitle: 'FAA Commercial Pilot (CPL) Ground School & Knowledge Test Preparation',
      heroSubtitle:
        'A 4-week, 40-hour live Commercial Ground School built directly on the Commercial Pilot – Airplane ACS (FAA-S-ACS-7B), 14 CFR Parts 61, 91 & 119 / AC 120-12A, complex and high-altitude aircraft systems, and commercial maneuvers.',
      heroSecondaryCta: 'View 4-Week CPL Syllabus',
      durationValue: '4 Weeks',
      hoursValue: '40 Classroom Hours · 8 Lessons',
      tuitionNote: 'Full 4-week CPL program in ILS (VAT included)',
      learnBadge: '4-WEEK CPL ROADMAP · ACS-7B & PART 119',
      learnTitle: 'What You Will Master in CPL Ground School',
      learnSubtitle:
        'Designed for licensed Private Pilots stepping up to commercial standards: regulatory boundaries, complex and high-altitude aircraft systems, commercial maneuvers, and Knowledge Test mastery.',
      learnPillars: [
        {
          weekTag: 'Week 1 · Regs & Complex Systems',
          title: 'Commercial Privileges, Part 119 & Complex Systems',
          description: 'Common vs. private carriage (AC 120-12A), wet and dry leases, constant-speed propellers, retractable gear, turbocharging, and multi-bus electrics.',
        },
        {
          weekTag: 'Week 2 · High Altitude & Maneuvers',
          title: 'Pressurization, Oxygen & Commercial Maneuvers',
          description: 'Cabin pressurization, 14 CFR 91.211 oxygen rules, high-altitude physiology, maneuvering speed (Va) and V-g diagrams, Chandelles, Lazy Eights, and Steep Spirals.',
        },
        {
          weekTag: 'Week 3 · Performance & Upper Weather',
          title: 'Advanced W&B, Performance & High-Altitude Weather',
          description: 'Commercial weight-shift math, % MAC, multi-leg fuel burn, maximum-range performance, jet streams, Clear-Air Turbulence, and severe convection.',
        },
        {
          weekTag: 'Week 4 · Nav, Emergencies & Exam',
          title: 'Commercial Navigation, Emergencies & Test Prep',
          description: 'Pivotal altitude (Eights on Pylons), Class A/RVSM and inoperative equipment (91.213), Power-Off 180° accuracy landings, NTSB 830, and Knowledge Test pacing.',
        },
      ],
      learnMoreNote:
        'Anchored to the Commercial Pilot – Airplane ACS (FAA-S-ACS-7B), 14 CFR Part 119 / AC 120-12A, advanced systems and performance chapters of FAA-H-8083-25C, and Airplane Flying Handbook commercial maneuvers.',
      syllabusBadge: 'COMPLETE CPL SYLLABUS · CP1–CP8 · 40 HOURS',
      syllabusTitle: '4-Week Commercial Pilot Syllabus (40 Classroom Hours)',
      syllabusSubtitle:
        '8 intensive lessons (2 sessions per week) covering commercial regulations, complex and high-altitude systems, precision performance math, and FAA Commercial Knowledge Test strategy.',
      syllabusAllFilter: 'All 8 Lessons (40h)',
      materialsSubtitle:
        'Your 4-week Commercial Pilot reading schedule maps directly to Lessons CP1–CP8 across ACS-7B, Part 119, and official FAA handbooks. Publications are grouped by rating below.',
      checkoutTitle: 'Reserve Your CPL Seat & Pay Tuition',
      checkoutSubtitle:
        'Enter your details and confirm program policies to proceed to secure online checkout for the 4-week (40-hour) FAA Commercial Pilot Ground School.',
      tuitionLabel: 'Full 4-Week CPL Tuition',
      tuitionDetail:
        'Total tuition shown in Israeli shekels, VAT included (40 classroom hours, CP1–CP8, covering Commercial ACS-7B & Part 119). Cohort dates and format are confirmed upon registration.',
    },
  },
  oralPrep: GROUND_SCHOOL_ORAL_PREP_EN,
  instructorProfile: GROUND_SCHOOL_INSTRUCTOR_PROFILE_EN,
  additionalInstructors: GROUND_SCHOOL_ADDITIONAL_INSTRUCTORS_EN,
};
