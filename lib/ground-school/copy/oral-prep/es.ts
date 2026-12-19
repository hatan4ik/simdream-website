import { formatWholeIls } from '@/lib/utils';
import { GROUND_SCHOOL_INSTRUCTOR, GROUND_SCHOOL_ORAL_PREP } from '../../constants';
import type { GroundSchoolOralPrepCopy } from '../types';

const { acsCode, sessionCount, hoursPerSession, totalHours, hourlyRateIls, tuitionIls } = GROUND_SCHOOL_ORAL_PREP;
const hourlyRate = formatWholeIls(hourlyRateIls);
const tuition = formatWholeIls(tuitionIls);

export const GROUND_SCHOOL_ORAL_PREP_ES: GroundSchoolOralPrepCopy = {
  badge: `PREPARACIÓN INDIVIDUAL 1 A 1 · ${acsCode}`,
  title: 'Preparación para el examen oral FAA Private Pilot (1 a 1)',
  subtitle: `Entrenamiento individual de ${totalHours} horas basado directamente en los estándares oficiales de certificación FAA para piloto privado (${acsCode}). Practica el interrogatorio por escenarios desde Israel antes de viajar a Estados Unidos para tu examen práctico.`,
  priceCardLabel: 'Paquete completo de preparación oral (1 a 1)',
  hourlyRateNote: `${hourlyRate}/hora · Paquete completo de ${totalHours} horas (IVA incluido)`,
  sessionsMeta: `${totalHours} horas en total · ${sessionCount} sesiones individuales de ${hoursPerSession} horas`,
  deliveryMeta: 'En directo en línea o presencial en SimDream Tel Aviv',
  primaryCta: 'Inscribirme y pagar',
  inquiryCta: 'Consultar preparación oral',
  sessionsTitle: `Plan de ${sessionCount} sesiones según la norma oficial (${acsCode})`,
  sessions: [
    {
      sessionTag: `Sesión 1 · ${hoursPerSession} horas`,
      title: 'Prevuelo, normativa, aeronavegabilidad y carpeta de examen',
      description:
        'Revisa requisitos de piloto (14 CFR Part 61), vigencia y certificado médico, documentos obligatorios a bordo (regla ARROW), inspecciones, directivas AD y el flujo de equipo inoperativo (14 CFR 91.213) mientras organizas y etiquetas tu carpeta de examen.',
    },
    {
      sessionTag: `Sesión 2 · ${hoursPerSession} horas`,
      title: 'Meteorología, espacio aéreo, navegación y sistemas del avión',
      description:
        'Interpreta METAR, TAF y cartas de pronóstico reales, trabaja reglas VFR/SVFR y espacios de uso especial en tu carta Sectional, y defiende tu plan de vuelo de travesía, peso y balance, tablas de performance y emergencias del manual de operación de tu avión (POH).',
    },
    {
      sessionTag: `Sesión 3 · ${hoursPerSession} horas`,
      title: 'Simulacro oral cronometrado y debriefing escrito',
      description: `Realiza un simulacro realista de ${hoursPerSession} horas al estilo de un examinador designado de la FAA (DPE) sobre el Área I de la norma oficial (${acsCode}) y sus escenarios derivados, cerrando con un informe escrito de brechas y una lista de repaso concreta.`,
    },
  ],
  whyUsTitle: 'Por qué preparar tu examen oral FAA con nosotros',
  benefits: [
    {
      title: 'Preguntas por escenarios reales, no tarjetas de memoria',
      description:
        'Un examinador designado de la FAA (DPE) evalúa criterio aplicado, gestión del riesgo y tu respuesta al «¿por qué?», no definiciones memorizadas. Cada sesión entrena cómo justificar decisiones bajo presión.',
    },
    {
      title: `20 años de instrucción FAA (${GROUND_SCHOOL_INSTRUCTOR.credentials})`,
      description: `Trabaja 1 a 1 con ${GROUND_SCHOOL_INSTRUCTOR.name} (${GROUND_SCHOOL_INSTRUCTOR.credentials}), enfocado exclusivamente en el manual de operación de tu avión (POH), tu ruta de travesía y tus lagunas concretas.`,
    },
    {
      title: 'Inglés aeronáutico fluido antes de volar a Estados Unidos',
      description:
        'Practica exponer normativa, reportes meteorológicos, mínimos de espacio aéreo y sistemas del avión con terminología exacta de la FAA desde Israel para que el idioma no te frene ante el examinador.',
    },
    {
      title: 'Cuida tu presupuesto de examen práctico en el extranjero',
      description:
        'Suspender la fase oral en Estados Unidos suele implicar entre $700 y $1,200 en tasas de repetición con un examinador designado de la FAA (DPE), además de noches extra de hotel, cambios de vuelo y alquiler de avión. Prepararte bien en casa protege tu presupuesto.',
    },
    {
      title: 'Informe escrito y accionable de puntos a reforzar',
      description: `Termina la sesión ${sessionCount} con un informe claro vinculado a los códigos del estándar de certificación (${acsCode}), distinguiendo lo que ya dominas de los puntos exactos que conviene afinar antes del examen.`,
    },
  ],
  checkoutOptionLabel: `Oral PPL (${totalHours} h)`,
  checkoutTitle: 'Reserva tu preparación oral PPL y paga en línea',
  checkoutSubtitle: `Introduce tus datos y acepta las condiciones del programa para pasar al pago seguro del paquete individual de preparación para el examen oral FAA Private Pilot (${totalHours} horas, ${sessionCount} × ${hoursPerSession} h).`,
  tuitionLabel: `Paquete de preparación oral (${totalHours} horas)`,
  tuitionDetail: `Importe total de ${tuition} en séqueles israelíes con IVA incluido (${totalHours} horas · ${sessionCount} sesiones individuales de ${hoursPerSession} horas a ${hourlyRate}/hora, alineadas con ${acsCode}). Los horarios se coordinan directamente con el instructor al inscribirte.`,
  disclosureNote:
    'SimDream ofrece preparación educativa independiente y simulacros de examen oral impartidos por un instructor certificado. El examen práctico oficial de la FAA y la decisión final corresponden exclusivamente a un examinador designado independiente de la FAA (DPE).',
};
