import { GROUND_SCHOOL_INSTRUCTOR, GROUND_SCHOOL_INSTRUCTOR_OLEG } from '../../constants';
import type {
  GroundSchoolAdditionalInstructorCopy,
  GroundSchoolInstructorProfileCopy,
} from '../types';

const PASS_RATE = `${GROUND_SCHOOL_INSTRUCTOR.firstTimePassRatePercent} %`;

export const GROUND_SCHOOL_INSTRUCTOR_PROFILE_DE: GroundSchoolInstructorProfileCopy = {
  photoAlt: `${GROUND_SCHOOL_INSTRUCTOR.name} (${GROUND_SCHOOL_INSTRUCTOR.credentials}), leitender FAA-Theorie- und Fluglehrer, vor einem zweimotorigen Schulflugzeug auf dem Vorfeld`,
  highlights: [
    { value: PASS_RATE, label: 'Bestehensquote im ersten Checkride-Anlauf' },
    { value: 'Hawker 800XPi', label: 'HS-125 Type Rating · Part-135-Medevac-Erster Offizier' },
    { value: 'Part 141 & 61', label: 'Aviator College & Royal Flight Academy (Florida)' },
    { value: 'BSc · MBA', label: 'Universität Tel Aviv · Technion · NASA Langley' },
  ],
  bioParagraphs: [
    `${GROUND_SCHOOL_INSTRUCTOR.name} verbindet Flugausbildung und professionelles Fliegen mit Ingenieurwesen und Unternehmensführung. Er ist FAA-Berufspilot (Commercial Pilot) mit Instrumentenflugberechtigung (Instrument), den Lehrberechtigungen CFI, CFII und MEI sowie einem HS-125 Type Rating.`,
    `Seine Laufbahn als Ausbilder begann er am Aviator College of Aeronautical Science & Technology, einer Part-141-Flugschule in Fort Pierce, Florida, wo er Hochschul-Theoriekurse in Commercial, Instrument Airplane, Flugmeteorologie, Unterrichtsgrundlagen (Fundamentals of Instruction) und CFI/CFII unterrichtete. Zudem flog er als Fluglehrer an der Royal Flight Academy (Part 61 in Vero Beach) und bereitete Dutzende Flugschüler bis zur Prüfungsreife vor – mit einer Bestehensquote von ${PASS_RATE} im ersten Checkride-Versuch.`,
    'Über den Unterrichtsraum hinaus flog Idan als Erster Offizier auf dem Geschäftsreisejet Hawker 800XPi im Part-135-Ambulanzflugbetrieb (Medevac), bei dem SOP-Disziplin, Crew Resource Management (CRM) und verlässliches Urteilsvermögen unter Zeitdruck zum Alltag gehören. Diese operative Perspektive bringt er direkt in die Theorieschule ein, damit Theorie nahtlos zu fundierten Cockpit-Entscheidungen wird.',
    'Idan hält einen BSc in Maschinenbau der Universität Tel Aviv sowie einen MBA in Technologiemanagement vom Technion. Während seines Studiums forschte er im Aerodynamik-Labor der Universität und nahm am Young Researchers Program des NASA Langley Research Center teil. Seit zwei Jahrzehnten führt er Technologieunternehmen – unter anderem als CEO eines Medizintechnik-Start-ups, Mitgründer von Surgiteca, Managing Director von HiTech Strategies und Leiter der Beratungsfirma Eisenberg Ventures – und ist derzeit Chief Marketing Manager bei Gadfin Ltd., einem Luftfahrttechnologie-Unternehmen für schwere eVTOL-Drohnen.',
  ],
};

export const GROUND_SCHOOL_ADDITIONAL_INSTRUCTORS_DE: GroundSchoolAdditionalInstructorCopy[] = [
  {
    id: GROUND_SCHOOL_INSTRUCTOR_OLEG.id,
    badge: 'FAA Gold Seal Ausbilder',
    role: 'FAA Gold Seal Fluglehrer · Ehemaliger Chief Flight Instructor · ATP',
    photoAlt: `${GROUND_SCHOOL_INSTRUCTOR_OLEG.name} (${GROUND_SCHOOL_INSTRUCTOR_OLEG.credentials}), erfahrener FAA-Theorie- und Fluglehrer, im Cockpit mit Headset und Vier-Streifen-Uniform`,
    highlights: [
      { value: `${GROUND_SCHOOL_INSTRUCTOR_OLEG.yearsExperience}+ Jahre`, label: 'Erfahrung in Flug- und Theorieausbildung' },
      { value: `${GROUND_SCHOOL_INSTRUCTOR_OLEG.studentsEndorsedMin}+ Checkrides`, label: 'PPL · IR · CPL · CFI · CFII · ME · MEI · ATP' },
      { value: 'Gold Seal · ATP', label: 'FAA CFI / CFII / MEI · Jet Type Rating' },
      { value: 'Chief CFI · MBA', label: 'Ehem. Chief Flight Instructor · MBA in Marketing' },
    ],
    bioParagraphs: [
      `Mit über ${GROUND_SCHOOL_INSTRUCTOR_OLEG.yearsExperience} Jahren Erfahrung als Fluglehrer ist ${GROUND_SCHOOL_INSTRUCTOR_OLEG.name} ein FAA Gold Seal Flight Instructor (CFI, CFII, MEI), Verkehrspilot (ATP) und Jet-Pilot mit Musterberechtigung (Type Rating).`,
      `Im Laufe seiner Karriere hat er mehr als ${GROUND_SCHOOL_INSTRUCTOR_OLEG.studentsEndorsedMin} Flugschüler erfolgreich auf praktische FAA-Prüfungen über alle Lizenzstufen hinweg vorbereitet – darunter Private Pilot, Instrument Rating, Commercial Pilot, CFI, CFII, Multi-Engine, MEI und ATP. Zu seinem beruflichen Hintergrund gehören die Tätigkeit als Chief Flight Instructor sowie Flugbetrieb auf Kolbenmotor- und Strahlflugzeugen.`,
      'Oleg ist darauf spezialisiert, angehenden Piloten ein belastbares Fundament an Luftfahrtwissen zu vermitteln, sie gezielt auf schriftliche FAA-Prüfungen (Knowledge Tests) und mündliche Prüfungen vorzubereiten und sie sicher auf ihrem Weg in die Luftfahrtkarriere zu begleiten. Zudem besitzt er einen MBA in Marketing.',
    ],
  },
];
