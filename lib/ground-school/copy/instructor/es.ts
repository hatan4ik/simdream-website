import { GROUND_SCHOOL_INSTRUCTOR, GROUND_SCHOOL_INSTRUCTOR_OLEG } from '../../constants';
import type {
  GroundSchoolAdditionalInstructorCopy,
  GroundSchoolInstructorProfileCopy,
} from '../types';

const PASS_RATE = `${GROUND_SCHOOL_INSTRUCTOR.firstTimePassRatePercent}%`;

export const GROUND_SCHOOL_INSTRUCTOR_PROFILE_ES: GroundSchoolInstructorProfileCopy = {
  photoAlt: `${GROUND_SCHOOL_INSTRUCTOR.name} (${GROUND_SCHOOL_INSTRUCTOR.credentials}), instructor principal de escuela teórica FAA, frente a un avión bimotor de entrenamiento en plataforma`,
  highlights: [
    { value: PASS_RATE, label: 'Aprobados en el examen práctico al 1.er intento' },
    { value: 'Hawker 800XPi', label: 'Habilitación de tipo HS-125 · Copiloto medevac Part 135' },
    { value: 'Part 141 & 61', label: 'Aviator College y Royal Flight Academy (Florida)' },
    { value: 'BSc · MBA', label: 'Univ. de Tel Aviv · Technion · NASA Langley' },
  ],
  bioParagraphs: [
    `${GROUND_SCHOOL_INSTRUCTOR.name} combina la instrucción de vuelo y la aviación profesional con la ingeniería y el liderazgo empresarial. Es piloto comercial FAA con habilitación de vuelo por instrumentos (Instrument), certificaciones de instructor CFI, CFII y MEI, y habilitación de tipo HS-125.`,
    `Inició su carrera docente en Aviator College of Aeronautical Science & Technology, escuela Part 141 en Fort Pierce (Florida), donde impartió cursos universitarios de teoría en Piloto Comercial, Vuelo por Instrumentos (Instrument Airplane), Meteorología Aeronáutica, Fundamentos de Instrucción (Fundamentals of Instruction) y programas CFI/CFII. También voló como instructor en Royal Flight Academy, escuela Part 61 en Vero Beach, preparando y avalando a decenas de alumnos para sus exámenes prácticos (checkrides) con un ${PASS_RATE} de aprobados en el primer intento.`,
    'Más allá del aula, Idan voló como primer oficial en el reactor ejecutivo Hawker 800XPi en operaciones de evacuación médica (medevac) bajo Part 135, donde la disciplina de procedimientos estándar (SOP), la gestión de recursos de cabina (CRM) y el buen criterio bajo presión de tiempo forman parte de cada misión. Esa experiencia operativa la traslada directamente a la escuela de tierra para conectar la teoría con las decisiones reales en cabina.',
    'Idan es graduado en Ingeniería Mecánica (BSc) por la Universidad de Tel Aviv y tiene un MBA en Gestión Tecnológica por el Technion. Durante sus estudios trabajó en el Laboratorio de Aerodinámica universitario y participó en el Programa de Jóvenes Investigadores del centro NASA Langley Research Center. Durante dos décadas ha dirigido proyectos tecnológicos — fue CEO de una startup de dispositivos médicos, cofundó Surgiteca, ejerció como director general de HiTech Strategies y dirige la consultora Eisenberg Ventures — y actualmente es Chief Marketing Manager en Gadfin Ltd., empresa de tecnología aeronáutica que desarrolla drones pesados eVTOL.',
  ],
};

export const GROUND_SCHOOL_ADDITIONAL_INSTRUCTORS_ES: GroundSchoolAdditionalInstructorCopy[] = [
  {
    id: GROUND_SCHOOL_INSTRUCTOR_OLEG.id,
    badge: 'Instructor FAA Gold Seal',
    role: 'Instructor FAA Gold Seal · Ex Jefe de Instructores de Vuelo · ATP',
    photoAlt: `${GROUND_SCHOOL_INSTRUCTOR_OLEG.name} (${GROUND_SCHOOL_INSTRUCTOR_OLEG.credentials}), instructor sénior de escuela teórica FAA, en cabina con auriculares y uniforme de cuatro galones`,
    highlights: [
      { value: `${GROUND_SCHOOL_INSTRUCTOR_OLEG.yearsExperience}+ años`, label: 'Experiencia en instrucción de vuelo y tierra' },
      { value: `${GROUND_SCHOOL_INSTRUCTOR_OLEG.studentsEndorsedMin}+ exámenes`, label: 'PPL · IR · CPL · CFI · CFII · ME · MEI · ATP' },
      { value: 'Gold Seal · ATP', label: 'FAA CFI / CFII / MEI · Habilitación de tipo jet' },
      { value: 'Chief CFI · MBA', label: 'Ex Chief Flight Instructor · MBA en Marketing' },
    ],
    bioParagraphs: [
      `Con más de ${GROUND_SCHOOL_INSTRUCTOR_OLEG.yearsExperience} años de experiencia en instrucción de vuelo, ${GROUND_SCHOOL_INSTRUCTOR_OLEG.name} es instructor FAA Gold Seal (CFI, CFII, MEI), piloto de transporte de línea aérea (ATP) y piloto de reactor con habilitación de tipo.`,
      `A lo largo de su carrera ha preparado con éxito a más de ${GROUND_SCHOOL_INSTRUCTOR_OLEG.studentsEndorsedMin} alumnos para los exámenes prácticos de la FAA en todos los niveles de certificación: Private Pilot, Instrument Rating, Commercial Pilot, CFI, CFII, Multi-Engine, MEI y ATP. Su trayectoria incluye el cargo de Chief Flight Instructor y operaciones de vuelo tanto en aviones de pistón como en reactores.`,
      'Oleg se especializa en ayudar a futuros pilotos a construir una base sólida de conocimientos aeronáuticos, preparar los exámenes escritos (Knowledge Tests) y orales de la FAA, y avanzar con seguridad hacia sus metas profesionales en aviación. Además, cuenta con un MBA en Marketing.',
    ],
  },
];
