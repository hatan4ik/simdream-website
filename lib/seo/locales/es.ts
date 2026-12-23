import { SEO_REGISTRY_FACTS as F, type LocaleSeoDictionary } from './types';

const COMMON_ES_KEYWORDS = [
  'SimDream',
  'Sim Dream',
  'Sim Dream Israel',
  'simulador de vuelo Boeing 737 MAX Tel Aviv',
  'simulador de vuelo Israel',
  'Gershon Shatz 36 Tel Aviv',
];

export const SEO_COPY_ES: LocaleSeoDictionary = {
  home: {
    title: 'SimDream Israel | Piloto por un día — Boeing 737 MAX en Tel Aviv',
    description:
      `Sé piloto por un día en nuestro simulador Boeing 737 MAX 1:1 con movimiento 3DoF en ${F.streetEn}, Tel Aviv. Guía 1 a 1 con capitán activo, dom–jue ${F.sunThuRange}, vie ${F.fridayRange}, sáb ${F.saturdayRange}, sin experiencia y hasta ${F.maxGuests} acompañantes gratis.`,
    keywords: [
      ...COMMON_ES_KEYWORDS,
      'piloto por un día Tel Aviv',
      'mejor atracción en Tel Aviv',
      'regalo simulador de vuelo Israel',
      'cabina Boeing 737 Tel Aviv',
    ],
  },
  book: {
    title: 'Reserva tu sesión en simulador Boeing 737 MAX | SimDream Tel Aviv',
    description:
      `Reserva online inmediata en SimDream Tel Aviv (${F.streetEn}). Elige vuelos de ${F.discovery30Min}, ${F.promo45Min}, ${F.captain60Min}, ${F.ultimate90Min} o ${F.grand120Min} minutos, añade aeropuertos icónicos y recibe confirmación al instante.`,
    keywords: [
      ...COMMON_ES_KEYWORDS,
      'reservar simulador de vuelo Tel Aviv',
      'precios simulador Boeing 737 Israel',
    ],
  },
  experiences: {
    title: 'Piloto por un día — Simulador de vuelo y precios | SimDream Tel Aviv',
    description:
      `Compara vuelos en simulador Boeing 737 MAX a más de 24,000 aeropuertos sin pasaporte: Descubrimiento ${F.discovery30Min} min (${F.discovery30Price}), Especial de día ${F.promo45Min} min (${F.promo45Price}), Mando ${F.captain60Min} min (${F.captain60Price}), Desafío ${F.ultimate90Min} min (${F.ultimate90Price}) y Gran Vuelo ${F.grand120Min} min (${F.grand120Price}).`,
    keywords: [
      ...COMMON_ES_KEYWORDS,
      'piloto por un día Israel',
      'paquetes simulador de vuelo Tel Aviv',
      'experiencia Boeing 737 precios',
    ],
  },
  subscriptions: {
    title: 'Programas de vuelo Boeing 737 MAX (5 y 10 sesiones) | SimDream Tel Aviv',
    description:
      'Desarrolla confianza y dominio de cabina en 5 o 10 sesiones con un comandante de aerolínea en Tel Aviv. Pago único, reserva a tu ritmo y ahorro del 20–30% frente a vuelos individuales.',
    keywords: [
      ...COMMON_ES_KEYWORDS,
      'bonos simulador de vuelo Tel Aviv',
      'cursos de vuelo Boeing 737',
    ],
  },
  offers: {
    title: 'Mejores ofertas y reserva el mismo día | SimDream Tel Aviv',
    description:
      `Ofertas claras en el simulador SimDream Tel Aviv: vuelo de día de ${F.promo45Min} min por ${F.promo45Price}, hasta ${F.birthdayMaxPercent}% de descuento de cumpleaños (${F.birthday60Percent}% en 60 min), 20–30% de ahorro en Programas y tarjetas regalo instantáneas.`,
    keywords: [
      ...COMMON_ES_KEYWORDS,
      'descuento cumpleaños simulador de vuelo',
      'ofertas SimDream Tel Aviv',
    ],
  },
  crewClub: {
    title: 'SimDream Crew Club | Flight Points, rangos y programa Wingman | Tel Aviv',
    description:
      'Únete al SimDream Crew Club en Tel Aviv: acumula Flight Points sin caducidad (₪1 gastado = 1 pt, canje 10 pts = ₪1 o bonos de vuelo y recorrido), avanza por 4 rangos de tripulación con bono 2× en 90 días y refiere amigos (código promocional de ₪50 para tu amigo y tarjeta regalo de ₪100 para ti).',
    keywords: [
      ...COMMON_ES_KEYWORDS,
      'SimDream Crew Club',
      'programa de fidelidad simulador de vuelo Tel Aviv',
      'referidos Wingman Sim Dream',
    ],
  },
  blog: {
    title: 'Diario de cabina | Guías de Boeing 737 y aviación | SimDream Israel',
    description:
      'Artículos y guías escritas por capitanes de aerolínea en activo: preparación para entrevistas de aerolíneas, aterrizajes con viento cruzado, sistemas Boeing 737 MAX y miedo a volar.',
    keywords: [
      ...COMMON_ES_KEYWORDS,
      'blog de aviación Israel',
      'preparación pruebas aerolínea',
    ],
  },
  about: {
    title: 'Sobre SimDream y cómo es tu vuelo en Boeing 737 MAX | Tel Aviv',
    description:
      `Descubre cómo funciona un vuelo en nuestro simulador Boeing 737 MAX 1:1 en ${F.streetEn}, Tel Aviv: briefing con capitán activo, más de 24,000 aeropuertos y hasta ${F.maxGuests} invitados gratis en cabina.`,
    keywords: [
      ...COMMON_ES_KEYWORDS,
      'sobre Sim Dream Tel Aviv',
      'cómo funciona simulador Boeing 737',
    ],
  },
  pro: {
    title: 'Preparación aerolíneas El Al, Arkia, Israir y Wizz Air | SimDream PRO',
    description:
      `Preparación en cabina Boeing 737 MAX 1:1 (${F.streetEn}, Tel Aviv) para pruebas de El Al, Arkia, Israir, Wizz Air y aerolíneas europeas. Sesiones 60, 90 y 120 PRO: Raw Data, corte en V1, ILS y QRH.`,
    keywords: [
      ...COMMON_ES_KEYWORDS,
      'preparación simulador El Al Arkia Israir Wizz Air',
      'sesiones PRO Boeing 737',
    ],
  },
  groundSchool: {
    title: 'Escuela en tierra FAA en Israel — PPL, IFR y CPL | SimDream Tel Aviv',
    description:
      `Programas FAA Ground School en Tel Aviv, online o híbrido: PPL (${F.gsPplWeeks} sem. · ${F.gsPplHours} h · ${F.gsPplPrice}), IFR (${F.gsIfrWeeks} sem. · ${F.gsIfrHours} h · ${F.gsIfrPrice}) y CPL (${F.gsCplWeeks} sem. · ${F.gsCplHours} h · ${F.gsCplPrice}) con temario completo e inscripción online.`,
    keywords: [
      ...COMMON_ES_KEYWORDS,
      'escuela en tierra FAA Israel',
      'examen FAA PPL IFR CPL Tel Aviv',
      'preparación examen oral FAA Private Pilot',
      'simulacro oral FAA PPL Israel',
    ],
  },
  fearOfFlying: {
    title: 'Superar el miedo a volar en Tel Aviv | SimDream con capitán',
    description:
      `Sesión privada y tranquila de ${F.fofMin} min (${F.fofPrice}) en nuestra cabina Boeing 737 MAX 1:1 en Tel Aviv. Comprende cada sonido y turbulencia a tu ritmo. Coaching aeronáutico, no médico; terapeuta CBT titulado opcional (suplemento ${F.cbtAddonPrice}).`,
    keywords: [
      ...COMMON_ES_KEYWORDS,
      'miedo a volar Tel Aviv',
      'superar aerofobia simulador Israel',
      'miedo a volar CBT Tel Aviv',
    ],
  },
  workshops: {
    title: 'Talleres corporativos CRM y liderazgo en cabina | SimDream Tel Aviv',
    description:
      'Talleres de team building y Crew Resource Management (CRM) para directivos y equipos en una cabina Boeing 737 MAX 1:1 en el centro de Tel Aviv: comunicación bajo presión y toma de decisiones.',
    keywords: [
      ...COMMON_ES_KEYWORDS,
      'talleres corporativos Tel Aviv',
      'taller CRM liderazgo Israel',
    ],
  },
  vouchers: {
    title: 'Regalo para hombre, pareja y familia — Simulador 737 MAX | SimDream',
    description:
      `Regalo original para hombres, pareja o familia — entrega inmediata por correo para compras de último minuto. Certificados regalo en simulador Boeing 737 MAX (${F.discovery30Price}–${F.grand120Price}, validez 2 años) o tarjetas regalo digitales (${F.giftCardMin}–${F.giftCardMax}, validez 5 años).`,
    keywords: [
      ...COMMON_ES_KEYWORDS,
      'regalo original para hombre Tel Aviv',
      'regalo último minuto correo Israel',
      'tarjeta regalo simulador de vuelo Israel',
      'certificado regalo vuelo Tel Aviv',
    ],
  },
  contact: {
    title: 'Ubicación, horario y aparcamiento en Tel Aviv — Gershon Shatz 36 | SimDream',
    description:
      `SimDream en Montefiore, centro de Tel Aviv (${F.streetEn}): 4 min a pie del tren ligero Yehudit y 9 min de HaShalom / Azrieli. Horario: dom–jue ${F.sunThuRange}, vie ${F.fridayRange}, sáb ${F.saturdayRange}. Tel. ${F.phoneDisplay}, ${F.email}.`,
    keywords: [
      ...COMMON_ES_KEYWORDS,
      'simulador de vuelo cerca de mí Tel Aviv',
      'barrio Montefiore Tel Aviv',
      'aparcamiento Gershon Shatz 36',
      'tren ligero Yehudit estación HaShalom',
      F.phoneDisplay,
    ],
  },
  rules: {
    title: 'Normas del centro y términos y condiciones | SimDream',
    description:
      `Términos oficiales de ${F.legalNameEn} (Reg. N.º ${F.regNumber}) en ${F.streetEn}, Tel Aviv: reserva desde ${F.bookingAge} años, piloto desde ${F.minAge} (${F.adultRange} con adulto), llegada ${F.arriveEarlyMin} min antes y cambio gratuito con ${F.freeRescheduleHours} h.`,
    keywords: [
      ...COMMON_ES_KEYWORDS,
      'normas Sim Dream',
      'política de cancelación simulador',
    ],
  },
  privacy: {
    title: 'Política de privacidad y cookies | SimDream',
    description:
      `Política de privacidad de ${F.legalNameEn} (Reg. N.º ${F.regNumber}): protección de datos de reserva, seguridad en pagos, preferencias de cookies y derechos según la legislación israelí.`,
    keywords: [
      ...COMMON_ES_KEYWORDS,
      'política de privacidad Sim Dream',
    ],
  },
  accessibility: {
    title: 'Declaración de accesibilidad | SimDream',
    description:
      `Declaración de accesibilidad de ${F.legalNameEn} (Reg. N.º ${F.regNumber}): cumplimiento web WCAG 2.1 AA / IS 5568, acceso físico al centro en ${F.streetEn}, Tel Aviv, teléfono ${F.phoneDisplay}.`,
    keywords: [
      ...COMMON_ES_KEYWORDS,
      'accesibilidad SimDream Tel Aviv',
    ],
  },
};
