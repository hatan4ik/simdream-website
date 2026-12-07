import type { CrewClubCopy } from './types';

export const CREW_CLUB_COPY_ES: CrewClubCopy = {
  heroEyebrow: 'Sim Dream Tel Aviv • Fidelidad y recomendados',
  heroTitle: 'SimDream Crew Club',
  heroLead:
    'Recompensas claras y transparentes para pilotos habituales del Boeing 737 MAX: cada minuto de vuelo a tarifa completa suma ₪1 en Flight Credits y tu saldo nunca caduca.',
  neverExpireBadge: 'Tus Flight Credits nunca caducan',
  neverExpireNote:
    'Sin pérdidas por inactividad ni fechas límite para los Flight Credits ganados, los bonos convertidos o las tarjetas regalo por recomendación.',
  bookCta: 'Reservar un vuelo',
  dashboardCta: 'Abrir Flight Deck',
  jumpEarn: 'Cómo sumar',
  jumpRanks: 'Rangos de tripulación',
  jumpRedeem: 'Cómo canjear',
  jumpWingman: 'Programa Wingman',
  jumpFaq: 'Preguntas frecuentes',

  earnEyebrow: 'Cálculo transparente',
  earnTitle: '1 minuto de vuelo = ₪1 en Flight Credits',
  earnLead:
    'Vuela en cualquier sesión individual elegible a precio completo — experiencias, miedo a volar o PRO — y acumula Flight Credits 1:1 por cada minuto pagado.',
  earnEquationLabel: 'Flight Credits (1 min volado = ₪1)',
  earnBaseColumnLabel: 'Base 1×',
  earnCurrencyColumnLabel: 'Bono 90 días (2×)',
  earnExamples: [
    { durationLabel: '30m', creditsLabel: '₪30', currencyCreditsLabel: '₪60', packageHint: 'Discovery 30m (₪450)' },
    { durationLabel: '60m', creditsLabel: '₪60', currencyCreditsLabel: '₪120', packageHint: 'Mando de Comandante / PRO / Vuelo Tranquilo' },
    { durationLabel: '90m', creditsLabel: '₪90', currencyCreditsLabel: '₪180', packageHint: 'Aviador Definitivo 90m / PRO 90m' },
    { durationLabel: '120m', creditsLabel: '₪120', currencyCreditsLabel: '₪240', packageHint: 'Gran Odisea 120m / PRO 120m' },
  ],
  currencyBonusTitle: 'Acelerador de vigencia de 90 días — 2× Flight Credits',
  currencyBonusBadge: 'Hasta 2× Flight Credits',
  currencyBonusBody:
    'Completa tu siguiente vuelo elegible a tarifa completa dentro de los 90 días posteriores a tu vuelo anterior completado para ganar 2× Flight Credits. Sustituye al multiplicador de rango (tope estricto de 2×, sin acumulación).',

  ranksEyebrow: 'Ventana móvil de 24 meses',
  ranksTitle: 'Cuatro rangos de tripulación para pilotos reales',
  ranksLead:
    'Tu nivel se evalúa en una ventana móvil de 24 meses para que nunca pierdas tu rango al cerrar el año. Tanto los vuelos individuales a precio completo como los recorridos prepagados cuentan para el rango.',
  ranksMultiplierLabel: 'Multiplicador estándar',
  ranksQualificationLabel: 'Calificación (24 meses)',
  ranks: [
    {
      id: 'cadet',
      name: 'Cadete (Cadet)',
      qualification: 'Alta gratuita (0–1 vuelo)',
      multiplierNote: '1.0× estándar (1m = ₪1)',
      perks: [
        'Ventaja de bienvenida: 1 asiento de observador (jumpseat) extra gratis (valor ₪90) en tu primer vuelo pagado de ₪690 o más',
        'Saldo de Flight Credits sin caducidad en tu Flight Deck personal',
      ],
    },
    {
      id: 'first_officer',
      name: 'Primer Oficial (First Officer)',
      qualification: '2 vuelos o ₪1,500',
      multiplierNote: '1.25× estándar (2× en 90 días)',
      perks: [
        '1 asiento de observador (jumpseat) extra gratis en cada vuelo',
        'Resumen digital del libro de vuelo con tus misiones completadas',
      ],
    },
    {
      id: 'captain',
      name: 'Comandante (Captain)',
      qualification: '4 vuelos, ₪3,500 o cualquier recorrido de 5 vuelos',
      multiplierNote: '1.5× estándar (2× en 90 días)',
      perks: [
        'Todas las ventajas de Primer Oficial incluidas',
        '1 crédito anual de mejora en horario valle (60m→90m, dom.–mar. 10:00–18:00)',
        'Solicitud prioritaria de comandante instructor al reservar',
      ],
    },
    {
      id: 'fleet_captain',
      name: 'Comandante de Flota (Fleet Captain)',
      qualification: '7 vuelos, ₪6,000 o cualquier recorrido de 10 vuelos',
      multiplierNote: '1.5× estándar (2× en 90 días)',
      perks: [
        'Todas las ventajas de Comandante incluidas',
        '2 créditos anuales de mejora en horario valle (60m→90m, dom.–mar. 10:00–18:00)',
        'Acceso anticipado de 48h a los horarios punta de viernes y sábado',
      ],
    },
  ],

  redeemEyebrow: 'Tres formas claras de canjear',
  redeemTitle: 'Usa tus Flight Credits a tu manera',
  redeemLead:
    'Cada Flight Credit vale ₪1 real: descuento en un clic al pagar, bono compartible para otra persona o mejoras de cabina en horario valle.',
  redeemPaths: [
    {
      id: 'checkout_offset',
      title: 'Descuento en 1 clic en tu vuelo',
      badge: 'Hasta 30% punta • 50% horario valle',
      summary:
        'Aplica Flight Credits en shéquels enteros al finalizar la reserva (mínimo ₪25). El tope se aplica al subtotal del pedido — nunca a tu saldo restante — para gastar cada shéquel.',
      highlights: [
        'Hasta el 30% del subtotal de tu vuelo en cualquier horario',
        'Hasta el 50% del subtotal en horario valle (dom.–mar. 10:00–18:00)',
        'Canje mínimo de ₪25 en vuelos individuales elegibles a precio completo',
      ],
    },
    {
      id: 'shareable_voucher',
      title: 'Bono de vuelo compartible 1:1',
      badge: '₪100 • ₪200 • ₪300',
      summary:
        'Convierte Flight Credits consolidados de vuelos completados en un código promocional transferible de un solo uso para regalar a un amigo o familiar.',
      highlights: [
        'Importes fijos 1:1: ₪100, ₪200 o ₪300',
        'Válido en vuelos elegibles de ₪450 o más, sin caducidad',
        'Código promocional de un solo uso bajo la regla de una oferta por reserva',
      ],
    },
    {
      id: 'offpeak_upgrades',
      title: 'Mejoras de cabina en horario valle',
      badge: 'Hasta +79% de valor',
      summary:
        'Saca más partido a tus créditos cambiándolos por un asiento de observador extra o mejoras diurnas de domingo a martes entre 10:00–18:00.',
      highlights: [
        'Asiento de observador (jumpseat) extra por ₪60 en créditos (valor ₪90)',
        'Ampliación +30m en horario valle (60m→90m) por ₪110 en créditos (valor ₪160)',
        'Módulo de arranque Cold & Dark o X-Wind/IFR por ₪140 en créditos (valor ₪200–₪250)',
      ],
    },
  ],
  upgradesTableTitle: 'Tabla de canje de mejoras',
  upgradesColReward: 'Mejora de cabina',
  upgradesColCredits: 'Flight Credits',
  upgradesColValue: 'Valor habitual',
  upgradesColWindow: 'Franja elegible',
  upgrades: [
    { id: 'extra_jumpseat', title: 'Asiento de observador (jumpseat) extra', valueLabel: '₪90', windowLabel: 'Cualquier horario recreativo' },
    { id: 'offpeak_plus_30m', title: 'Ampliación +30m horario valle (60m→90m)', valueLabel: '₪160', windowLabel: 'Dom.–mar. 10:00–18:00' },
    { id: 'offpeak_module', title: 'Módulo arranque Cold & Dark o X-Wind/IFR', valueLabel: '₪200–₪250', windowLabel: 'Dom.–mar. 10:00–18:00' },
  ],

  wingmanEyebrow: 'Recomendación Wingman y ventaja de bienvenida',
  wingmanTitle: 'Regala ₪50 y gana una tarjeta regalo real de ₪100',
  wingmanLead:
    'Tras completar tu primer vuelo pagado, desbloquea tu enlace personal Wingman en el Flight Deck. Tus amigos se registran por iniciativa propia — sin spam.',
  wingmanFriendTitle: 'Tu amigo recibe',
  wingmanFriendAmount: 'Código ₪50',
  wingmanFriendBody:
    'Válido para un cliente estrictamente nuevo de Sim Dream en su primer vuelo pagado de 60m o más. No acumulable con cumpleaños ni otros descuentos.',
  wingmanReferrerTitle: 'Recibes automáticamente',
  wingmanReferrerAmount: 'Tarjeta regalo ₪100',
  wingmanReferrerBody:
    'Se emite y envía automáticamente por correo 24h después de completarse el vuelo pagado (60m+) de tu amigo sin cancelación ni reembolso — saldo real en shéquels sin caducidad.',
  wingmanCapNote: 'Hasta 10 recomendaciones recompensadas por año natural (hasta ₪1,000/año). Se excluyen autorreferencias y cuentas duplicadas.',
  welcomePerkEyebrow: 'Ventaja de registro verificado',
  welcomePerkTitle: 'Asiento de observador extra gratis (valor ₪90) en tu primer vuelo',
  welcomePerkBody:
    'Crea una cuenta verificada en el Flight Deck e invita gratis a un acompañante adicional en cabina en tu primer vuelo pagado de ₪690 o más.',

  finePrintTitle: 'Una oferta por reserva y condiciones clave',
  finePrintItems: [
    'Una oferta por reserva (sin descuentos dobles): Flight Credits, bonos convertidos, código Wingman de ₪50, oferta de cumpleaños (10%/15%), vuelo diurno de 45m y recorridos de vuelo no se acumulan en un mismo pedido.',
    'Los pedidos con descuento, código promocional, canje de créditos, vuelo diurno de 45m, recorrido de vuelo, compra de tarjeta regalo o taller corporativo generan ₪0 nuevos Flight Credits (los recorridos sí suman para el rango de 24 meses).',
    'Los Flight Credits, bonos convertidos y tarjetas regalo por recomendación nunca caducan. Los Flight Credits no son canjeables por dinero en efectivo.',
    'La tarjeta regalo Wingman de ₪100 se emite estrictamente 24h después de finalizar el primer vuelo pagado de 60m+ del amigo sin cancelación ni reembolso (máximo 10 por año natural).',
    'Sim Dream podrá actualizar las condiciones con aviso previo en las Condiciones generales. El texto vinculante completo se encuentra en la sección Crew Club de las normas.',
  ],
  finePrintRulesLink: 'Leer las condiciones completas del Crew Club',
  finePrintOffersLink: 'Comparar todas las ofertas vigentes',

  faqEyebrow: 'Dudas sobre el Crew Club',
  faqTitle: 'Preguntas frecuentes',
  faqLead: 'Respuestas directas sobre cómo sumar, canjear, subir de rango e invitar amigos.',
  faqs: [
    {
      question: '¿Caducan alguna vez los Flight Credits de SimDream?',
      answer:
        'No. Los Flight Credits acumulados, los bonos compartibles convertidos y las tarjetas regalo del programa Wingman nunca caducan. Solo el rango de tripulación (ventana móvil de 24 meses) y el bono 2× (90 días) usan ventanas de actividad.',
    },
    {
      question: '¿Cómo funciona la regla de 1 minuto de vuelo = ₪1?',
      answer:
        'Cada vuelo individual elegible a precio completo suma ₪1 en Flight Credits por minuto pagado: 30m suman ₪30, 60m suman ₪60, 90m suman ₪90 y 120m suman ₪120. Volar de nuevo en 90 días duplica la tasa a 2× (tope estricto 2×).',
    },
    {
      question: '¿Puedo combinar Flight Credits con el descuento de cumpleaños o un código promocional?',
      answer:
        'No. Sim Dream aplica una sola oferta por reserva: eliges entre Flight Credits, descuento de cumpleaños, código promocional, vuelo diurno de 45m o un recorrido de vuelo. Los pedidos con descuento no generan nuevos Flight Credits.',
    },
    {
      question: '¿Puedo compartir mis Flight Credits con un amigo o familiar?',
      answer:
        'Sí. Cuando tus créditos se consolidan tras completar un vuelo, puedes convertirlos 1:1 en tu Flight Deck en un bono transferible de un solo uso de ₪100, ₪200 o ₪300, válido en vuelos elegibles desde ₪450 y sin caducidad.',
    },
    {
      question: '¿Cuándo recibo mi tarjeta regalo Wingman de ₪100?',
      answer:
        'Tu enlace personal se desbloquea tras tu primer vuelo pagado y completado. Cuando un amigo estrictamente nuevo reserva y completa su primer vuelo pagado de 60m+ con tu código de ₪50, tu tarjeta regalo de ₪100 llega por correo 24h después del vuelo (hasta 10 por año).',
    },
  ],

  ctaTitle: '¿Listo para empezar a sumar Flight Credits?',
  ctaBody: 'Reserva tu próxima sesión en el Boeing 737 MAX o accede a tu Flight Deck.',
  ctaPrimary: 'Reservar un vuelo',
  ctaSecondary: 'Abrir Flight Deck',
};
