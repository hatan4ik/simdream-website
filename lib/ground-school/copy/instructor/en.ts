import { GROUND_SCHOOL_INSTRUCTOR } from '../../constants';
import type { GroundSchoolInstructorProfileCopy } from '../types';

const PASS_RATE = `${GROUND_SCHOOL_INSTRUCTOR.firstTimePassRatePercent}%`;

export const GROUND_SCHOOL_INSTRUCTOR_PROFILE_EN: GroundSchoolInstructorProfileCopy = {
  photoAlt: `${GROUND_SCHOOL_INSTRUCTOR.name}, FAA CFI / CFII / MEI lead ground school instructor, standing in front of a twin-engine training aircraft on the ramp`,
  highlights: [
    { value: PASS_RATE, label: 'First-Time Checkride Pass Rate' },
    { value: 'Hawker 800XPi', label: 'HS-125 Type Rating · Part 135 Medevac FO' },
    { value: 'Part 141 & 61', label: 'Aviator College & Royal Flight Academy' },
    { value: 'BSc · MBA', label: 'Tel Aviv Univ. · Technion · NASA Langley' },
  ],
  bioParagraphs: [
    `${GROUND_SCHOOL_INSTRUCTOR.name} combines flight instruction and professional flying with engineering and business leadership. He is an FAA Commercial Pilot with Instrument, CFI, CFII, and MEI ratings, plus an HS-125 type rating.`,
    `Idan began his instructing career at Aviator College of Aeronautical Science & Technology, a Part 141 school in Ft. Pierce, Florida, where he taught college ground courses in Commercial, Instrument Airplane, Aviation Meteorology, Fundamentals of Instruction, and CFI/CFII. He also flew as a flight instructor at Royal Flight Academy, a Part 61 school in Vero Beach, preparing and endorsing dozens of students for checkrides with an ${PASS_RATE} first-time pass rate.`,
    'Beyond the classroom, Idan has flown as First Officer on the Hawker 800XPi in Part 135 medevac operations, where SOP discipline, CRM, and sound judgment under time pressure are part of every mission. He brings that real-world perspective to ground school, helping students connect theory to the decisions they will make in the cockpit.',
    'Idan holds a BSc in Mechanical Engineering from Tel Aviv University and an MBA in Technology Management from the Technion. During his studies he worked in the university’s Aerodynamic Laboratory and took part in the Young Researchers Program at NASA Langley Research Center. He has spent two decades leading technology ventures — serving as CEO of a medical device startup, co-founding Surgiteca, serving as Managing Director of HiTech Strategies, and heading the consulting firm Eisenberg Ventures — and currently serves as Chief Marketing Manager at Gadfin Ltd., an aviation-technology company developing heavy eVTOL drones.',
  ],
};
