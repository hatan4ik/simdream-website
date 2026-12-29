import { PAGE_FAQ_FACTS as F, type PageFaqsNamespaceCopy } from './types';

export const PAGE_FAQS_COPY_ES: PageFaqsNamespaceCopy = {
  experiences: {
    eyebrow: 'PREGUNTAS FRECUENTES',
    title: 'Antes de tu primer vuelo en el 737 MAX',
    subtitle: 'Respuestas claras sobre precios, reserva en el día, acompañantes, destinos y cómo llegar.',
    faqs: [
      {
        question: '¿Puede un principiante ser «piloto por un día» sin experiencia previa?',
        answer:
          `Sí. Todas las sesiones de experiencia están diseñadas para quienes vuelan por primera vez, sin ningún requisito aeronáutico. Te sientas en el asiento del comandante de nuestro simulador Boeing 737 MAX 1:1 con movimiento 3DoF junto a un piloto instructor con licencia que gestiona las listas y guía cada despegue y aterrizaje. El briefing está incluido.`,
      },
      {
        question: '¿Cuál es el paquete más económico y puedo reservar el mismo día?',
        answer:
          `La opción más accesible es el vuelo Descubrimiento de ${F.discovery30Min} min por ${F.discovery30Price}, seguido del Especial de día de ${F.promo45Min} min por ${F.promo45Price} (domingo–martes, 10:00–18:00). SimDream es un centro de simulación, no vende billetes de avión comerciales. Abrimos dom–jue ${F.sunThuRange}, vie ${F.fridayRange} y sáb ${F.saturdayRange}, con reserva online en el día.`,
      },
      {
        question: '¿Pueden entrar mi pareja, hijos o amigos conmigo en la cabina?',
        answer:
          `Sí. Pueden volar participantes desde ${F.minAge} años (${F.adultRange} años acompañados por un adulto de ${F.bookingAge} o más). Hasta ${F.maxGuests} acompañantes entran gratis en los asientos de observador (jumpseat) para mirar y fotografiar. En vuelos de ${F.ultimate90Min} min (${F.ultimate90Price}) y ${F.grand120Min} min (${F.grand120Price}) dos pilotos pueden turnarse.`,
      },
      {
        question: '¿A qué aeropuertos puedo volar sin salir de Tel Aviv?',
        answer:
          `Sin pasaporte ni controles aeroportuarios, eliges entre más de 24,000 aeropuertos reales y ${F.worldTrioCount} rutas temáticas en trío con destinos icónicos como Innsbruck, Kai Tak, St. Maarten, Nueva York, Tokio y Ben Gurion. Puedes ajustar el clima, el viento cruzado y la hora del día.`,
      },
      {
        question: '¿Dónde está SimDream en Tel Aviv y cómo se llega?',
        answer:
          `Estamos en ${F.streetEn}, barrio de Montefiore en el centro de Tel Aviv: a ${F.yehuditWalkMin} min a pie del tren ligero Yehudit (Línea Roja) y a ${F.hashalomWalkMin} min de la estación de tren HaShalom y Azrieli. Hay aparcamiento de pago y garajes cercanos. Llega ${F.arriveEarlyMin} min antes de tu turno.`,
      },
      {
        question: '¿Sirven los Vuelos de Experiencia para entrenar IFR o preparar entrevistas de aerolínea?',
        answer:
          `Los Vuelos de Experiencia son sesiones recreativas guiadas donde el instructor absorbe la carga de cabina para que disfrutes volando. Las cartas IFR publicadas, el vuelo Raw Data, los fallos en V1, los reinicios desde la estación IOS, el trabajo MCC y los instructores externos pertenecen a nuestras sesiones PRO (desde ${F.pro60Price}, o ${F.proTrackHourlyRate}/h en programas PRO).`,
      },
    ],
  },
  vouchers: {
    eyebrow: 'PREGUNTAS SOBRE REGALOS',
    title: 'Antes de regalar una sesión de vuelo',
    subtitle: 'Entrega instantánea por correo, validez legal, fechas flexibles y tipos de bono.',
    faqs: [
      {
        question: '¿Es un bono de Boeing 737 un buen regalo para hombre, pareja o familia?',
        answer:
          `Sí. Funciona igual de bien como regalo original para hombre, sorpresa de aniversario o cumpleaños para tu pareja, o plan familiar compartido desde ${F.minAge} años. Hasta ${F.maxGuests} acompañantes viajan gratis en cabina, y los vuelos de ${F.ultimate90Min} o ${F.grand120Min} min permiten alternar los mandos entre dos pilotos.`,
      },
      {
        question: '¿Puedo comprar un regalo de último minuto y recibirlo al instante?',
        answer:
          `Sí. Los certificados de vuelo digitales y tarjetas regalo llegan al correo en segundos, las 24 horas y sin esperar envíos físicos. También incluyen PDF listo para imprimir y un control para ocultar el precio, de modo que quien lo recibe solo ve la experiencia de vuelo.`,
      },
      {
        question: '¿Qué diferencia hay entre el certificado de vuelo y la tarjeta regalo digital?',
        answer:
          `El certificado de vuelo congela el precio de una sesión concreta (de ${F.discovery30Price} a ${F.grand120Price}) y es válido al menos ${F.voucherYears} años. La tarjeta regalo digital carga un saldo flexible en séqueles (de ${F.giftCardMin} a ${F.giftCardMax}) utilizable en cualquier paquete, mejora o sesión PRO, válida al menos ${F.giftCardYears} años.`,
      },
      {
        question: '¿Hay que elegir la fecha ahora y puede el destinatario elegir sus aeropuertos?',
        answer:
          `No hace falta elegir fecha al comprar. El destinatario reserva online cualquier horario disponible hasta con un año de antelación (dom–jue ${F.sunThuRange}, vie ${F.fridayRange}, sáb ${F.saturdayRange}). Antes de despegar elige aeropuertos, meteorología y hora del día junto al comandante, sin necesitar experiencia previa.`,
      },
    ],
  },
  fearOfFlying: {
    eyebrow: 'PREGUNTAS MIEDO A VOLAR',
    title: 'Respuestas serenas y honestas antes de entrar',
    subtitle: 'Cómo ayuda la cabina, coaching frente a apoyo CBT, ritmo progresivo y acompañantes.',
    faqs: [
      {
        question: '¿Cómo ayuda una sesión en el Boeing 737 MAX con el miedo a volar?',
        answer:
          `En una sesión privada de ${F.fofMin} min (${F.fofPrice}), un piloto instructor con licencia explica con calma cada aviso sonoro, ruido de flaps, ángulo de despegue y turbulencia dentro de una cabina real 1:1. Ver de cerca los sistemas redundantes y el radar meteorológico sustituye el temor por hechos aeronáuticos verificables.`,
      },
      {
        question: '¿Es coaching aeronáutico o atención clínica, y puede asistir un terapeuta CBT?',
        answer:
          `La sesión solo con comandante (${F.fofPrice}) es coaching aeronáutico y exposición gradual en simulador, no un tratamiento médico. Para apoyo clínico puedes añadir nuestro terapeuta CBT titulado opcional (suplemento ${F.cbtAddonPrice}) o traer al tuyo en un jumpseat gratuito según el Reglamento del centro (capítulo 9). No se promete cura garantizada.`,
      },
      {
        question: '¿Me obligarán a volar entre tormentas o turbulencias?',
        answer:
          `Nunca. La sesión sigue una escalera gradual de cinco niveles que empieza en el Nivel 0 con la plataforma 3DoF completamente inmóvil. Nada cambia sin tu permiso expreso. Puedes decir «Pausa» o «Movimiento OFF» en cualquier segundo; las nubes o turbulencia suave del Nivel 3 son opcionales.`,
      },
      {
        question: '¿Puede acompañarme mi pareja o un familiar dentro de la cabina?',
        answer:
          `Sí. Hasta ${F.maxGuests} acompañantes de confianza — pareja, amigo, familiar o tu propio especialista CBT — pueden sentarse en los asientos de observador dentro de la cabina sin coste adicional. Contar con un rostro cercano suele facilitar la calma antes de escuchar los motores o iniciar el rodaje.`,
      },
    ],
  },
  groundSchool: {
    eyebrow: 'PREGUNTAS ESCUELA EN TIERRA',
    title: 'Programas FAA Ground School y requisitos',
    subtitle: 'Precios claros, formatos presencial y online, ventajas de estudiar en Israel y aviso legal.',
    faqs: [
      {
        question: '¿Qué cursos de FAA Ground School ofrecen y cuánto cuestan?',
        answer:
          `Impartimos tres programas de preparación para exámenes FAA: Piloto Privado PPL (${F.gsPplWeeks} semanas, ${F.gsPplHours} h, ${F.gsPplLessons} clases, ${F.gsPplPrice}), Habilitación Instrumental IFR (${F.gsIfrWeeks} semanas, ${F.gsIfrHours} h, ${F.gsIfrLessons} clases, ${F.gsIfrPrice}) y Piloto Comercial CPL (${F.gsCplWeeks} semanas, ${F.gsCplHours} h, ${F.gsCplLessons} clases, ${F.gsCplPrice}). IVA incluido.`,
      },
      {
        question: '¿Puedo asistir online, en Tel Aviv o híbrido sin horas de vuelo previas?',
        answer:
          `Sí, puedes asistir presencialmente en ${F.streetEn} en Tel Aviv, en directo online o en modalidad híbrida. No se exigen horas de vuelo previas para comenzar PPL. Las clases trabajan cartas aeronáuticas, cálculos E6B, meteorología y briefings guiados por ${F.gsInstructorName} (${F.gsInstructorCredentials}).`,
      },
      {
        question: '¿Por qué cursar la teoría FAA en Israel en lugar de viajar al extranjero?',
        answer:
          `Estudiar el aula en el extranjero consume presupuesto en billetes, hoteles y esperas antes de volar una sola hora. Con 20 años de docencia, enseñamos manuales oficiales FAA, inglés aeronáutico técnico y refuerzo de puntos débiles desde casa para reservar tu viaje solo al vuelo real.`,
      },
      {
        question: '¿Este curso emite una licencia FAA o sustituye a una escuela aprobada?',
        answer:
          `No. SimDream Ground School ofrece formación educativa independiente de preparación para exámenes escritos y orales. No es una escuela aprobada por FAA o EASA, no expide licencias, habilitaciones ni créditos oficiales de formación y no garantiza aprobar evaluaciones externas.`,
      },
      {
        question: '¿Ofrecen preparación individual para el examen oral FAA Private Pilot?',
        answer:
          `Sí. Nuestro paquete individual 1 a 1 de ${F.gsPplOralHours} horas (${F.gsPplOralSessions} sesiones de ${F.gsPplOralSessionHours} horas, en línea o en Tel Aviv) cuesta ${F.gsPplOralPrice} (${F.gsPplOralHourlyRate}/hora, IVA incluido) según la norma oficial ${F.gsPplOralAcsCode} con ${F.gsInstructorName} (${F.gsInstructorCredentials}). Abarca normativa, aeronavegabilidad, meteorología, navegación, sistemas del avión y un simulacro oral completo. El examen práctico oficial lo realiza exclusivamente un examinador designado independiente de la FAA (DPE).`,
      },
    ],
  },
  pro: {
    eyebrow: 'PREGUNTAS ENTRENAMIENTO PRO',
    title: 'Preparación de aerolíneas y trabajo MCC',
    subtitle: 'Pruebas simuladas, duraciones y bonos, aviso sobre horas oficiales y cabinas duales.',
    faqs: [
      {
        question: '¿Para qué pruebas de aerolínea puedo prepararme en SimDream?',
        answer:
          `Las sesiones PRO replican los perfiles de evaluación en Boeing 737 MAX de El Al, Arkia, Israir, Wizz Air, Ryanair y aerolíneas europeas. Practicas vuelo manual Raw Data (Flight Director apagado), virajes escarpados, fallo de motor en V1, ILS monomotor, frustrada, listas QRH y gestión CRM.`,
      },
      {
        question: '¿Qué duración PRO o programa de varias sesiones debo elegir?',
        answer:
          `Elige ${F.pro60Min} PRO (${F.pro60Price}) para pulir Raw Data o ILS, ${F.pro90Min} PRO (${F.pro90Price}) para un ensayo completo de evaluación, o ${F.pro120Min} PRO (${F.pro120Price}) para dos perfiles seguidos. Programas: ${F.proTrack3x90Sessions} × ${F.proTrack3x90Min} min (${F.proTrack3x90Price}, ahorro del ${F.proTrack3x90SavePct}%) y ${F.proTrack5x60Sessions} × ${F.proTrack5x60Min} min (${F.proTrack5x60Price}, ahorro del ${F.proTrack5x60SavePct}%).`,
      },
      {
        question: '¿Cuentan las sesiones PRO como horas oficiales FAA, EASA o CAAI?',
        answer:
          `No. Son sesiones de perfeccionamiento y preparación de entrevistas dirigidas por pilotos instructores con licencia. SimDream no es un centro certificado FTD/FFS, por lo que no computan como crédito oficial FAA, EASA o CAAI, no renuevan licencias ni garantizan contratación en aerolíneas.`,
      },
      {
        question: '¿Pueden dos pilotos practicar cooperación multitripulación (MCC) juntos?',
        answer:
          `Sí. Dos pilotos pueden compartir la cabina y rotar funciones PF y PM con mandos dobles enlazados, palancas de gases motorizadas y congelaciones desde el puesto de instructor para el debriefing. También nuestro comandante puede actuar como PM mientras trabajas llamadas SOP y listas de comprobación.`,
      },
      {
        question: '¿Qué diferencia un Vuelo Regular de una sesión PRO — puedo entrenar IFR en un vuelo regular?',
        answer:
          `Ambos usan el mismo Boeing 737 MAX, pero la operación en cabina es distinta. Un vuelo regular (como 60 min por ${F.captain60Price}) es una experiencia guiada sin reinicios IOS, cartas IFR ni hoja de evaluación. En PRO (desde ${F.pro60Price}, o ${F.proTrackHourlyRate}/h en programas PRO) trabajas con un instructor sénior en rol PM y evaluador: Raw Data, fallos en V1, repeticiones rápidas de aproximación y opción MCC o instructor externo.`,
      },
    ],
  },
  workshops: {
    eyebrow: 'PREGUNTAS TALLERES CRM',
    title: 'Planifica tu taller ejecutivo en cabina',
    subtitle: 'Dinámica del equipo, formatos y precios, idiomas y accesibilidad en Tel Aviv.',
    faqs: [
      {
        question: '¿Qué sucede en un taller corporativo de liderazgo CRM en el 737?',
        answer:
          `Pilotos instructores con licencia trasladan el Crew Resource Management (CRM) y la gestión TEM a dinámicas de equipo de alta presión. Los participantes realizan briefings, rotan ante desvíos meteorológicos o fallos de sistemas, reducen barreras jerárquicas y cierran con un debriefing práctico aplicable a su organización.`,
      },
      {
        question: '¿Cuántos participantes asisten y cuáles son los formatos de precio?',
        answer:
          `Ofrecemos dos formatos: media jornada de ${F.workshopHalfHours} horas hasta ${F.workshopHalfGuests} participantes por ${F.workshopHalfPrice} (sin IVA), y jornada ejecutiva completa de ${F.workshopFullHours} horas hasta ${F.workshopFullGuests} participantes por ${F.workshopFullPrice} (sin IVA, presupuesto a medida). Las empresas más grandes pueden organizar tandas consecutivas.`,
      },
      {
        question: '¿Hace falta saber de aviación y en qué idiomas se imparten?',
        answer:
          `No se necesita ningún conocimiento aeronáutico. Las dinámicas se centran en comunicación clara, reparto de roles, priorización y seguridad psicológica en vez de memorizar botones. Se facilitan con fluidez en hebreo o inglés, con materiales bilingües bajo petición para equipos internacionales que visitan Tel Aviv.`,
      },
      {
        question: '¿Dónde se realiza el taller y es cómodo el transporte y aparcamiento?',
        answer:
          `Los talleres se celebran en ${F.streetEn}, en el distrito de negocios de Montefiore en el centro de Tel Aviv: a ${F.yehuditWalkMin} min a pie del tren ligero Yehudit (Línea Roja) y a ${F.hashalomWalkMin} min de HaShalom y Azrieli. Hay aparcamiento regulado y garajes privados en las calles cercanas.`,
      },
    ],
  },
};
