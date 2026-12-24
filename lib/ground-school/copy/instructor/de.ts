import { GROUND_SCHOOL_INSTRUCTOR } from '../../constants';
import type { GroundSchoolInstructorProfileCopy } from '../types';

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
