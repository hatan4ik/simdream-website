import {
  GROUND_SCHOOL_ADDITIONAL_INSTRUCTORS_ES,
  GROUND_SCHOOL_INSTRUCTOR_PROFILE_ES,
} from './instructor/es';
import { GROUND_SCHOOL_ORAL_PREP_ES } from './oral-prep/es';
import type { GroundSchoolCopy } from './types';

export const GROUND_SCHOOL_COPY_ES: GroundSchoolCopy = {
  navLabel: 'Escuela de tierra',
  courseSelectorLabel: 'Elige tu programa de escuela de tierra FAA',
  courseTabs: {
    ppl: {
      tabLabel: 'Piloto Privado (PPL)',
      tabMeta: '8 semanas · 60 h · 16 lecciones',
      tabSummary: 'Los 17 capítulos del manual oficial de la FAA para pilotos nuevos y examen escrito.',
    },
    ifr: {
      tabLabel: 'Habilitación de Instrumentos (IFR)',
      tabMeta: '6 semanas · 50 h · 12 lecciones',
      tabSummary: 'Escuela de tierra IFR completa: autorizaciones, esperas, aproximaciones, clima y examen.',
    },
    cpl: {
      tabLabel: 'Piloto Comercial (CPL)',
      tabMeta: '4 semanas · 40 h · 8 lecciones',
      tabSummary: 'Normas comerciales Part 119, sistemas complejos y de alta altitud, maniobras y examen.',
    },
  },
  heroBadge: 'ESCUELA DE TIERRA FAA PRIVATE PILOT · 8 SEMANAS · 60 HORAS DE CLASE',
  heroTitle: 'Escuela de tierra FAA Private Pilot y preparación para el examen',
  heroSubtitle:
    'Un curso en directo de 8 semanas (60 horas de clase, 16 lecciones) basado directamente en los 17 capítulos del manual oficial Pilot’s Handbook of Aeronautical Knowledge (FAA-H-8083-25C), las 14 CFR Parts 61 & 91 y el Private Pilot ACS.',
  heroPrimaryCta: 'Inscribirse y pagar en línea',
  heroSecondaryCta: 'Ver temario (8 semanas)',
  heroInquiryCta: 'Consultar próxima convocatoria',
  stats: {
    durationLabel: 'Duración',
    durationValue: '8 semanas',
    hoursLabel: 'Programa',
    hoursValue: '60 horas de clase · 16 lecciones',
    instructorLabel: 'Instructor principal',
    instructorRole: 'Instructor certificado FAA (vuelo, instrumentos y multimotor)',
    tuitionLabel: 'Matrícula completa',
    tuitionNote: 'Programa completo de 8 semanas en ILS (IVA incluido)',
  },
  whyUsBadge: 'POR QUÉ ESTUDIAR CON NOSOTROS · 20 AÑOS FORMANDO PILOTOS',
  whyUsTitle: '20 años de instrucción: empieza con el método correcto desde el día 1',
  whyUsLead:
    'Muchos alumnos empiezan de la manera más cara y lenta: memorizando bancos de preguntas sin entender la lógica, descifrando solos el inglés técnico de la FAA o viajando al extranjero solo para asistir a clases presenciales. Con 20 años de instrucción, te enseñamos a planificar, calcular y razonar todo el manual oficial desde el primer día.',
  whyUsPillars: [
    {
      title: '20 años enseñando: comprensión real en lugar de memorización mecánica',
      description:
        'Memorizar respuestas falla en cuanto cambian el enunciado o el examinador pregunta «¿por qué?» en el examen oral. Dos décadas de docencia construyen dominio real de aerodinámica, meteorología, espacio aéreo y performance.',
    },
    {
      title: 'Domina el inglés aeronáutico antes del examen',
      description:
        'Las normas FAR/AIM, las cartas Sectional, los informes meteorológicos y las preguntas FAA emplean un inglés técnico muy estricto. Durante 8 semanas entrenas directamente con el lenguaje oficial de los manuales FAA.',
    },
    {
      title: 'Ahorra miles en viajes completando la escuela de tierra desde casa',
      description:
        'Estudiar en el extranjero consume presupuesto en vuelos, hoteles y días de espera antes de registrar tu primera hora de vuelo. Completa las 60 horas desde Israel (Tel Aviv, en directo online o híbrido) y reserva tu presupuesto para volar.',
    },
    {
      title: 'Preparación guiada para el examen escrito FAA Private Pilot',
      description:
        'Recorremos paso a paso el formato real del examen FAA: uso del suplemento de figuras (Testing Supplement), gestión del tiempo con el E6B y detección de distractores habituales.',
    },
    {
      title: 'Diagnóstico preciso de tus puntos débiles en las 16 lecciones',
      description:
        'En lugar de repetir capítulos que ya dominas, tu instructor detecta tus lagunas exactas en los 17 capítulos del manual oficial y las cierra con ejercicios dirigidos, simulacros y revisiones individuales.',
    },
  ],
  overviewBadge: 'ENTORNO DE CLASE',
  overviewTitle: 'Formación de tierra estructurada con pilotos en activo',
  overview:
    'Nuestros instructores llevan los manuales oficiales de la FAA a la práctica mediante debates en clase, talleres con cartas Sectional y escenarios reales de cabina. Asiste en Tel Aviv, en directo online o en formato híbrido.',
  classroomTitle: 'Aprende y practica junto a otros alumnos piloto',
  classroomDescription:
    'Cada sesión deja espacio para resolver dudas, trazar rutas en cartas Sectional, calcular correcciones de viento con el E6B y descifrar METAR y TAF reales antes de tu primera clase de vuelo.',
  instructorCardBadge: 'INSTRUCTOR PRINCIPAL',
  instructorCardDescription:
    'Instructor de vuelo FAA en activo que guía a los alumnos semana a semana por los 17 capítulos del manual oficial, desde aerodinámica y espacio aéreo hasta planificación VFR y preparación del examen oral.',
  learnBadge: 'HOJA DE RUTA 8 SEMANAS · LOS 17 CAPÍTULOS DEL MANUAL',
  learnTitle: 'Qué aprenderás, semana a semana',
  learnSubtitle:
    'Cada semana se corresponde directamente con capítulos específicos del Pilot’s Handbook of Aeronautical Knowledge (FAA-H-8083-25C), las 14 CFR Parts 61 & 91 y el Private Pilot – Airplane ACS (FAA-S-ACS-6C).',
  learnPillars: [
    {
      weekTag: 'Semana 1 · Cap. 1, 3–5',
      title: 'Normativa FAA, estructura y aerodinámica',
      description: 'Certificación (Part 61), reglas operativas (Part 91), construcción del avión, cuatro fuerzas en vuelo, pérdida, estabilidad y estela turbulenta.',
    },
    {
      weekTag: 'Semana 2 · Cap. 6 y 8',
      title: 'Mandos e instrumentos de vuelo',
      description: 'Superficies primarias y secundarias, flaps y compensadores, instrumentos pitot-estáticos y giroscópicos, errores de brújula y Glass Cockpit.',
    },
    {
      weekTag: 'Semana 3 · Cap. 7 y 9',
      title: 'Sistemas de aeronave y aeronavegabilidad',
      description: 'Motor, hélice, sistemas eléctrico y de combustible, tren de aterrizaje, limitaciones POH/AFM, documentación obligatoria, inspecciones y AD.',
    },
    {
      weekTag: 'Semana 4 · Cap. 10–11',
      title: 'Peso y balance y performance',
      description: 'Cálculos de centro de gravedad (CG), gráficos de carga, altitud de densidad, distancias de despegue y aterrizaje, ascenso, crucero y alcance.',
    },
    {
      weekTag: 'Semana 5 · Cap. 14–15',
      title: 'Operaciones en aeropuertos y espacio aéreo',
      description: 'Aeropuertos controlados y no controlados, circuitos de tráfico, señalización, fraseología ATC, clases de espacio aéreo (A–G), cartas Sectional y NOTAM.',
    },
    {
      weekTag: 'Semana 6 · Cap. 12–13',
      title: 'Meteorología y servicios meteorológicos',
      description: 'Atmósfera, frentes, engelamiento, turbulencia, tormentas, lectura de METAR/TAF/PIREP, avisos AIRMET/SIGMET y decisiones Go/No-Go.',
    },
    {
      weekTag: 'Semana 7 · Cap. 2 y 17',
      title: 'Factores aeromédicos y toma de decisiones (ADM)',
      description: 'Aptitud previa al vuelo, certificados médicos, hipoxia, desorientación espacial, ilusiones de vuelo, evaluación de riesgos y gestión de recursos (SRM).',
    },
    {
      weekTag: 'Semana 8 · Cap. 16 y examen',
      title: 'Navegación VFR, emergencias y examen escrito',
      description: 'Navegación observada y a estima, planificación con E6B, plan de vuelo VFR, fallos de sistemas, prevención de IMC inadvertido y estrategia de examen.',
    },
  ],
  learnMoreNote:
    'El Pilot’s Handbook of Aeronautical Knowledge (FAA-H-8083-25C) es el libro de texto principal para el examen escrito FAA Private Pilot. El Airplane Flying Handbook (FAA-H-8083-3C) se consulta aparte como apoyo para maniobras en vuelo y procedimientos de emergencia.',
  audienceBadge: 'A QUIÉN VA DIRIGIDO',
  audienceTitle: 'Pensado para futuros pilotos y alumnos activos',
  audienceSubtitle: 'No necesitas horas de vuelo previas: solo compromiso para dominar los fundamentos.',
  audienceItems: [
    {
      title: 'Quienes planean obtener el certificado Private Pilot',
      description: 'Construye una base aeronáutica completa antes de invertir en horas de avión y comprende el proceso FAA desde el primer día.',
    },
    {
      title: 'Alumnos que inician o cursan entrenamiento de vuelo',
      description: 'Combina tus vuelos prácticos con clases semanales estructuradas para que cada briefing y maniobra cobre sentido inmediato.',
    },
    {
      title: 'Candidatos al examen escrito FAA Private Pilot',
      description: 'Recorre sistemáticamente los 17 capítulos del manual oficial, practica cartas y E6B y resuelve tus puntos débiles con el instructor.',
    },
    {
      title: 'Aficionados que desean profundizar su conocimiento',
      description: 'Refuerza tu dominio del espacio aéreo, meteorología, sistemas y toma de decisiones en un aula participativa.',
    },
  ],
  syllabusBadge: 'TEMARIO COMPLETO · GL1–GL16 · 17 CAPÍTULOS',
  syllabusTitle: 'Plan de estudios de 8 semanas (60 horas de clase)',
  syllabusSubtitle:
    'Basado directamente en los 17 capítulos del Pilot’s Handbook of Aeronautical Knowledge (FAA-H-8083-25C), las 14 CFR Parts 61 & 91 y el Private Pilot – Airplane ACS (FAA-S-ACS-6C). Dos clases estructuradas por semana.',
  syllabusAllFilter: 'Las 16 lecciones (60 h)',
  syllabusCategoryLabels: {
    regulations: 'Normativa y espacio aéreo',
    aerodynamics: 'Aerodinámica',
    systems: 'Sistemas e instrumentos',
    performance: 'Performance y W&B',
    operations: 'Aeropuertos y emergencias',
    weather: 'Meteorología',
    'human-factors': 'ADM y medicina',
    navigation: 'Navegación',
  },
  syllabusWeekPrefix: 'Semana',
  syllabusHoursUnit: 'h',
  syllabusTotalLabel: 'Total de horas de clase',
  syllabusTopicCol: 'Temas y alcance',
  syllabusRefsLabel: 'Ref. FAA',
  materialsBadge: 'MATERIALES DE ESTUDIO Y GUÍA DE MANUALES FAA',
  materialsTitle: 'Plan de lectura semanal y biblioteca FAA por habilitación',
  materialsSubtitle:
    'Tu plan de lectura sigue el temario de 8 semanas y cubre los 17 capítulos del manual oficial. Debajo, los manuales oficiales de la FAA están organizados por certificado y habilitación para que sepas qué libros corresponden a cada etapa.',
  materialsReadingLabel: 'Capítulos asignados y fuentes oficiales',
  materialsReferencesTitle: 'Manuales oficiales FAA por certificado y habilitación',
  materialsReferencesSubtitle:
    '¿Empiezas tu formación FAA? Concéntrate solo en la pestaña «Piloto Privado (PPL)». Los manuales de Instrumentos, Comercial e Instructor (CFI) se muestran aparte como hoja de ruta.',
  materialsTierLabels: {
    private: 'Piloto Privado (PPL)',
    instrument: 'Habilitación de Instrumentos (IFR)',
    commercial: 'Piloto Comercial (CPL)',
    cfi: 'Instructor de vuelo (CFI)',
  },
  materialsTierDescriptions: {
    private:
      'Libros obligatorios y complementarios para Private Pilot: FAA-H-8083-25C cubre todo el examen escrito, FAR/AIM y ACS definen reglas y estándares, y el Airplane Flying Handbook acompaña las maniobras en vuelo.',
    instrument:
      'Utilizados en nuestra escuela de tierra IFR (no requeridos para Private Pilot): centrados en el Instrument Flying Handbook (FAA-H-8083-15B) y el Instrument Procedures Handbook (FAA-H-8083-16B).',
    commercial:
      'Utilizados en nuestra escuela de tierra CPL (no requeridos para Private Pilot): centrados en el Commercial Pilot ACS (FAA-S-ACS-7B), reglas Part 119 y maniobras comerciales.',
    cfi:
      'No se requieren para PPL, IFR ni CPL. El Aviation Instructor’s Handbook y la circular AC 61-65 aplican únicamente a candidatos an instructor de vuelo (CFI).',
  },
  materialsRoleLabels: {
    primary: 'Manual / estándar principal',
    companion: 'Apoyo de vuelo práctico',
    reference: 'Referencia opcional',
  },
  materialsOpenManual: 'Abrir página oficial FAA',
  formatTitle: 'Modalidades de asistencia',
  formatItems: ['Clases en directo en línea', 'Aula presencial en Tel Aviv', 'Formato híbrido coordinado con el equipo'],
  checkoutBadge: 'INSCRIPCIÓN Y PAGO EN LÍNEA',
  checkoutTitle: 'Reserva tu plaza y paga la matrícula',
  checkoutSubtitle:
    'Introduce tus datos de alumno y acepta las condiciones del programa para pasar al pago seguro del curso completo Private Pilot Ground School (8 semanas, 60 horas).',
  tuitionLabel: 'Matrícula del curso completo (8 semanas)',
  tuitionDetail:
    'Importe total en séqueles israelíes con IVA incluido (60 horas de clase, GL1–GL16, capítulos 1–17 de FAA-H-8083-25C). Las fechas y la modalidad se confirman al inscribirte.',
  checkoutSubmit: 'Continuar al pago seguro',
  checkoutSubmitting: 'Abriendo pago…',
  checkoutRedirecting: 'Redirigiendo al pago seguro…',
  checkoutError: 'No se pudo abrir el pago ahora mismo. Revisa tus datos o usa el formulario de consulta inferior.',
  invalidPhoneError: 'Introduce un teléfono con prefijo de país, por ejemplo +972…',
  requestBadge: 'CONSULTA SOBRE LA PRÓXIMA CONVOCATORIA',
  requestTitle: '¿Tienes dudas antes de inscribirte?',
  requestDescription:
    'Consulta la fecha de inicio de la próxima convocatoria, el horario nocturno o qué vía (FAA o EASA) encaja mejor con tus objetivos. Tu mensaje llega directo al coordinador.',
  formName: 'Nombre completo',
  formEmail: 'Correo electrónico',
  formPhone: 'Teléfono / WhatsApp',
  formPathway: 'Vía de formación',
  formModality: 'Formato preferido',
  formFocus: 'Temas o preguntas',
  formFocusPlaceholder: 'Por ejemplo: próxima fecha de inicio, horario nocturno o elegir entre PPL, IFR y CPL…',
  formConsent: 'Acepto que SimDream utilice estos datos para responder a mi consulta sobre la escuela de tierra según la Política de privacidad.',
  formSubmit: 'Enviar consulta al coordinador',
  formSubmitting: 'Enviando…',
  formSuccessTitle: 'Consulta recibida',
  formSuccessDescription: 'Nuestro coordinador ha recibido tu consulta y te enviará las próximas fechas y horarios de clase.',
  formError: 'No pudimos enviar tu consulta. Revisa los campos e inténtalo de nuevo.',
  pathwayOptions: {
    faa: 'Escuela de tierra FAA (PPL / IFR / CPL)',
    easa: 'Preparación de conocimientos / oral EASA',
    exploring: 'Dudas / orientación de ruta',
  },
  modalityOptions: {
    online: 'En línea (en directo)',
    in_person: 'Presencial en Tel Aviv',
    hybrid: 'Híbrido',
  },
  disclosureTitle: 'Aviso importante del programa',
  disclosure:
    'La escuela de tierra es una formación educativa independiente y de preparación para exámenes de conocimiento. No es una escuela de vuelo aprobada por la FAA ni por EASA, no emite certificado de piloto, habilitación, crédito oficial ni resultado de examen, y no garantiza aprobar un examen externo. Las fechas definitivas se confirman con cada alumno inscrito.',
  advancedTracks: {
    ifr: {
      heroBadge: 'ESCUELA DE TIERRA FAA INSTRUMENT RATING · 6 SEMANAS · 50 HORAS DE CLASE',
      heroTitle: 'Escuela de tierra FAA Instrument Rating (IFR) y preparación para el examen',
      heroSubtitle:
        'Un curso en directo de 6 semanas (50 horas de clase, 12 lecciones) basado en los 11 capítulos del Instrument Flying Handbook (FAA-H-8083-15B), los 6 capítulos del Instrument Procedures Handbook (FAA-H-8083-16B), 14 CFR Part 91 IFR y el ACS.',
      heroSecondaryCta: 'Ver temario IFR (6 semanas)',
      durationValue: '6 semanas',
      hoursValue: '50 horas de clase · 12 lecciones',
      tuitionNote: 'Programa IFR completo de 6 semanas en ILS (IVA incluido)',
      learnBadge: 'HOJA DE RUTA IFR 6 SEMANAS · MANUALES OFICIALES FAA',
      learnTitle: 'Qué dominarás en la escuela de tierra IFR',
      learnSubtitle:
        'Cada semana avanza desde vuelo por instrumentos y normas IFR hasta cartas en ruta, patrones de espera, aproximaciones ILS/RNAV, engelamiento y fallo de comunicaciones.',
      learnPillars: [
        {
          weekTag: 'Semana 1 · Normas y factor humano',
          title: 'Normas IFR, vigencia y desorientación espacial',
          description: 'Requisitos 14 CFR 61.65, experiencia reciente y aviónica obligatoria IFR, ilusiones en IMC y gestión de riesgos monopiloto.',
        },
        {
          weekTag: 'Semana 2 · Instrumentos y escaneo',
          title: 'Instrumentos, Glass Cockpit y escaneo por actitud',
          description: 'Fallos pitot-estáticos y giro/AHRS, modos de reserva PFD, disciplina de escaneo y recuperación en panel parcial.',
        },
        {
          weekTag: 'Semana 3 · Navegación y salidas',
          title: 'Navegación IFR, autorizaciones y salidas (ODP/SID)',
          description: 'VOR, DME, ILS, RNAV/WAAS GPS, copia de autorizaciones IFR, gradientes de ascenso, salidas ODP y SID.',
        },
        {
          weekTag: 'Semana 4 · En ruta y esperas',
          title: 'Cartas en ruta, esperas y llegadas (STAR)',
          description: 'Aerovías de baja altitud, altitudes mínimas de seguridad, entradas a esperas (directa, paralela, gota), STAR y virajes de procedimiento.',
        },
        {
          weekTag: 'Semana 5 · Aproximaciones y clima',
          title: 'Aproximaciones por instrumentos y clima IFR',
          description: 'Briefing de cartas ILS y RNAV/VOR, mínimos 14 CFR 91.175, frustrada, engelamiento estructural y tormentas embebidas.',
        },
        {
          weekTag: 'Semana 6 · Planificación y emergencias',
          title: 'Planificación IFR, fallo radio y examen escrito',
          description: 'Regla 1-2-3 de alternativo, reservas legales de combustible (91.167), procedimientos de fallo de radio (14 CFR 91.185) y estrategia del examen IFR.',
        },
      ],
      learnMoreNote:
        'Basado en el Instrument Flying Handbook (FAA-H-8083-15B) y el Instrument Procedures Handbook (FAA-H-8083-16B), junto con el Instrument Rating – Airplane ACS (FAA-S-ACS-8C).',
      syllabusBadge: 'TEMARIO IFR COMPLETO · IR1–IR12 · 50 HORAS',
      syllabusTitle: 'Plan de estudios Instrument Rating de 6 semanas (50 horas)',
      syllabusSubtitle:
        '12 lecciones estructuradas (2 clases por semana) cubriendo todo FAA-H-8083-15B y FAA-H-8083-16B, cartas de aproximación y simulacros del examen FAA IFR.',
      syllabusAllFilter: 'Las 12 lecciones (50 h)',
      materialsSubtitle:
        'Tu plan de lectura IFR de 4 etapas corresponde directamente a las lecciones IR1–IR12 en FAA-H-8083-15B y 16B. Debajo encontrarás la biblioteca FAA por habilitación.',
      checkoutTitle: 'Reserva tu plaza IFR y paga la matrícula',
      checkoutSubtitle:
        'Introduce tus datos y acepta las condiciones del programa para pasar al pago seguro del curso completo FAA Instrument Rating (6 semanas, 50 horas).',
      tuitionLabel: 'Matrícula IFR completa (6 semanas)',
      tuitionDetail:
        'Importe total en séqueles israelíes con IVA incluido (50 horas de clase, IR1–IR12, cubriendo FAA-H-8083-15B y 16B). Las fechas y modalidad se confirman al inscribirte.',
    },
    cpl: {
      heroBadge: 'ESCUELA DE TIERRA FAA COMMERCIAL PILOT · 4 SEMANAS · 40 HORAS DE CLASE',
      heroTitle: 'Escuela de tierra FAA Commercial Pilot (CPL) y preparación para el examen',
      heroSubtitle:
        'Un curso en directo de 4 semanas (40 horas de clase, 8 lecciones) basado en el Commercial Pilot – Airplane ACS (FAA-S-ACS-7B), 14 CFR Parts 61, 91 y 119 / AC 120-12A, sistemas complejos y de alta altitud y maniobras comerciales.',
      heroSecondaryCta: 'Ver temario CPL (4 semanas)',
      durationValue: '4 semanas',
      hoursValue: '40 horas de clase · 8 lecciones',
      tuitionNote: 'Programa CPL completo de 4 semanas en ILS (IVA incluido)',
      learnBadge: 'HOJA DE RUTA CPL 4 SEMANAS · ACS-7B Y PART 119',
      learnTitle: 'Qué dominarás en la escuela de tierra CPL',
      learnSubtitle:
        'Pensado para pilotos privados que dan el salto al nivel comercial: límites legales, sistemas complejos y de alta altitud, maniobras comerciales y dominio del examen escrito.',
      learnPillars: [
        {
          weekTag: 'Semana 1 · Normas y sistemas complejos',
          title: 'Privilegios CPL, Part 119 y sistemas complejos',
          description: 'Transporte público vs privado (AC 120-12A), arrendamientos, hélice de paso variable, tren retráctil, turbocompresión y sistemas eléctricos avanzados.',
        },
        {
          weekTag: 'Semana 2 · Alta altitud y maniobras',
          title: 'Presurización, oxígeno y maniobras comerciales',
          description: 'Presurización de cabina, oxígeno 14 CFR 91.211, fisiología de alta altitud, diagramas de velocidad de maniobra, Chandelles, Lazy Eights y espirales pronunciadas.',
        },
        {
          weekTag: 'Semana 3 · Performance y clima en altura',
          title: 'Peso y balance avanzado, performance y clima en altura',
          description: 'Desplazamiento de carga, % MAC, combustible multietapa, alcance máximo, corrientes en chorro, turbulencia en aire claro y convección severa.',
        },
        {
          weekTag: 'Semana 4 · Navegación, emergencias y examen',
          title: 'Navegación comercial, emergencias y examen escrito',
          description: 'Altitud pivotal (Eights on Pylons), clase A/RVSM y equipo inoperativo (91.213), Power-Off 180°, reportes NTSB 830 y estrategia para el examen CPL.',
        },
      ],
      learnMoreNote:
        'Basado en el Commercial Pilot – Airplane ACS (FAA-S-ACS-7B), 14 CFR Part 119 / AC 120-12A, capítulos avanzados de FAA-H-8083-25C y maniobras comerciales del Airplane Flying Handbook.',
      syllabusBadge: 'TEMARIO CPL COMPLETO · CP1–CP8 · 40 HORAS',
      syllabusTitle: 'Plan de estudios Commercial Pilot de 4 semanas (40 horas)',
      syllabusSubtitle:
        '8 lecciones intensivas (2 clases por semana) cubriendo normativa comercial, sistemas complejos y de alta altitud, cálculos de precisión y estrategia del examen FAA Commercial Pilot.',
      syllabusAllFilter: 'Las 8 lecciones (40 h)',
      materialsSubtitle:
        'Tu plan de lectura CPL de 4 semanas sigue directamente las lecciones CP1–CP8 sobre ACS-7B, Part 119 y manuales oficiales FAA. Debajo la biblioteca FAA por habilitación.',
      checkoutTitle: 'Reserva tu plaza CPL y paga la matrícula',
      checkoutSubtitle:
        'Introduce tus datos y acepta las condiciones del programa para pasar al pago seguro del curso completo FAA Commercial Pilot (4 semanas, 40 horas).',
      tuitionLabel: 'Matrícula CPL completa (4 semanas)',
      tuitionDetail:
        'Importe total en séqueles israelíes con IVA incluido (40 horas de clase, CP1–CP8, Commercial ACS-7B y Part 119). Las fechas y modalidad se confirman al inscribirte.',
    },
  },
  oralPrep: GROUND_SCHOOL_ORAL_PREP_ES,
  instructorProfile: GROUND_SCHOOL_INSTRUCTOR_PROFILE_ES,
  additionalInstructors: GROUND_SCHOOL_ADDITIONAL_INSTRUCTORS_ES,
};
