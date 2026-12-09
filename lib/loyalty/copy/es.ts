import type { CrewClubCopy } from './types';

export const CREW_CLUB_COPY_ES: CrewClubCopy = {
  heroEyebrow: 'Sim Dream Tel Aviv • Fidelidad y recomendados',
  heroTitle: 'SimDream Crew Club',
  heroLead:
    'Flight Points claros y generosos para pilotos habituales del Boeing 737 MAX: gana 1 Flight Point por cada ₪1 gastado en vuelos individuales y recorridos a tarifa completa — más bonos de registro, redes y cumpleaños — y tus puntos nunca caducan.',
  neverExpireBadge: 'Tus Flight Points nunca caducan',
  neverExpireNote:
    'Sin pérdidas por inactividad ni fechas límite para los Flight Points ganados, bonos de vuelo o recorrido convertidos, tarjetas regalo para amigos o tarjetas Wingman por recomendación.',
  bookCta: 'Reservar un vuelo',
  dashboardCta: 'Abrir Flight Deck',
  jumpEarn: 'Cómo sumar',
  jumpRanks: 'Rangos de tripulación',
  jumpRedeem: 'Cómo canjear',
  jumpWingman: 'Programa Wingman',
  jumpFaq: 'Preguntas frecuentes',

  earnEyebrow: 'Cálculo transparente',
  earnTitle: '1 ₪ gastado = 1 Flight Point',
  earnLead:
    'Vuela en cualquier sesión individual elegible a precio completo — experiencias, miedo a volar o PRO — o inscríbete en un recorrido a tarifa completa para sumar 1 Flight Point por cada ₪1 pagado (los recorridos suman 1× fijo; pedidos con descuento o cupón suman 0 pts). Arranca tu saldo con +50 pts al registrarte, +50 pts por seguirnos en Instagram, Facebook y TikTok (+150 pts en total) y entre +150 y +600 pts de bono de cumpleaños según tu rango.',
  earnEquationLabel: 'Flight Points (1 ₪ gastado = 1 pt)',
  earnBaseColumnLabel: 'Base 1×',
  earnCurrencyColumnLabel: 'Bono 90 días (2×)',
  earnExamples: [
    { durationLabel: '30m (₪450)', creditsLabel: '450 pts', currencyCreditsLabel: '900 pts', packageHint: 'Discovery 30m (₪450)' },
    { durationLabel: '60m (₪690)', creditsLabel: '690 pts', currencyCreditsLabel: '1,380 pts', packageHint: 'Mando de Comandante / PRO (950 pts) / Vuelo Tranquilo' },
    { durationLabel: '90m (₪850)', creditsLabel: '850 pts', currencyCreditsLabel: '1,700 pts', packageHint: 'Aviador Definitivo 90m / PRO 90m (1,285 pts)' },
    { durationLabel: 'Recorridos', creditsLabel: '2,750–5,950 pts', currencyCreditsLabel: 'Fijo 1×', packageHint: 'Pack 5×60 ₪2,750 → 2,750 pts · Pack 10×90 ₪5,950 → 5,950 pts' },
  ],
  currencyBonusTitle: 'Acelerador de vigencia de 90 días — 2× Flight Points',
  currencyBonusBadge: 'Hasta 2× Flight Points',
  currencyBonusBody:
    'Completa tu siguiente vuelo individual elegible a tarifa completa dentro de los 90 días posteriores a tu vuelo anterior completado para ganar 2× Flight Points. Sustituye al multiplicador de rango (tope estricto de 2×, sin acumulación; los recorridos a precio completo acumulan a tasa fija 1×).',

  ranksEyebrow: 'Ventana móvil de 24 meses',
  ranksTitle: 'Cuatro rangos de tripulación para pilotos reales',
  ranksLead:
    'Tu nivel se evalúa en una ventana móvil de 24 meses con umbrales equivalentes a tu gasto para que nunca pierdas tu rango al cerrar el año. Tanto los vuelos individuales a precio completo como los recorridos prepagados cuentan para el rango.',
  ranksMultiplierLabel: 'Multiplicador estándar',
  ranksQualificationLabel: 'Calificación (24 meses)',
  ranks: [
    {
      id: 'cadet',
      name: 'Cadete (Cadet)',
      qualification: 'Alta gratuita (0–1 vuelo)',
      multiplierNote: '1.0× estándar (1 ₪ = 1 pt)',
      perks: [
        'Ventajas de bienvenida: +50 pts al registrarte, hasta +150 pts por redes sociales y 1 asiento de observador (jumpseat) extra gratis (valor ₪90) en tu primer vuelo pagado de ₪690+',
        '+150 pts de bono anual de cumpleaños y saldo de Flight Points sin caducidad en tu Flight Deck',
      ],
    },
    {
      id: 'first_officer',
      name: 'Primer Oficial (First Officer)',
      qualification: '2 vuelos o ₪1,500 (1,500 pts)',
      multiplierNote: '1.25× estándar (2× en 90 días)',
      perks: [
        '1 asiento de observador (jumpseat) extra gratis en cada vuelo + resumen digital del libro de vuelo',
        '+250 pts de bono anual de cumpleaños',
      ],
    },
    {
      id: 'captain',
      name: 'Comandante (Captain)',
      qualification: '4 vuelos, ₪3,500 (3,500 pts) o cualquier recorrido de 5 vuelos',
      multiplierNote: '1.5× estándar (2× en 90 días)',
      perks: [
        'Todas las ventajas de Primer Oficial + 1 crédito anual de mejora en horario valle (60m→90m, dom.–mar. 10:00–18:00)',
        'Solicitud prioritaria de comandante instructor + +400 pts de bono anual de cumpleaños',
      ],
    },
    {
      id: 'fleet_captain',
      name: 'Comandante de Flota (Fleet Captain)',
      qualification: '7 vuelos, ₪6,000 (6,000 pts) o cualquier recorrido de 10 vuelos',
      multiplierNote: '1.5× estándar (2× en 90 días)',
      perks: [
        'Todas las ventajas de Comandante + 2 créditos anuales de mejora en horario valle (60m→90m, dom.–mar. 10:00–18:00)',
        'Acceso anticipado de 48h a los horarios punta de viernes/sábado + +600 pts de bono anual de cumpleaños',
      ],
    },
  ],

  redeemEyebrow: 'Tres formas claras de canjear',
  redeemTitle: 'Usa tus Flight Points a tu manera',
  redeemLead:
    'Canjea directamente en /book (10 pts = ₪1), obtén hasta +45% de valor extra en bonos de recorrido, envía a un amigo una tarjeta regalo de ₪200 o desbloquea ventajas exclusivas de cabina.',
  redeemPaths: [
    {
      id: 'checkout_offset',
      title: 'Descuento en 1 clic en /book (10 pts = ₪1)',
      badge: '10 pts = ₪1 • Hasta 30% punta / 50% valle (máx. ₪300)',
      summary:
        'Aplica tus Flight Points al pagar a razón de 10 pts = ₪1 (mínimo 250 pts = ₪25), hasta el 30% en punta o el 50% en horario valle, con un tope de ₪300 (3,000 pts) máx. por vuelo individual. El límite se aplica al pedido, nunca a tu saldo restante.',
      highlights: [
        'Hasta el 30% del subtotal de tu vuelo en cualquier horario, tope de ₪300 (3,000 pts) por vuelo individual',
        'Hasta el 50% en horario valle (dom.–mar. 10:00–18:00), tope de ₪300 (3,000 pts) por vuelo individual',
        'Canje mínimo de 250 pts (₪25) en tramos de 10 pts en vuelos individuales elegibles a precio completo',
      ],
    },
    {
      id: 'shareable_voucher',
      title: 'Bonos escalonados de vuelo y pack + tarjeta amigo',
      badge: 'Hasta +45% de valor extra en recorridos',
      summary:
        'Convierte Flight Points consolidados en tu Flight Deck en cupones Sim Dream de un solo uso, transferibles, no acumulables y sin caducidad — o emite una tarjeta regalo oficial para un amigo de ₪200 (solo reservas, 1 cada 30 días).',
      highlights: [
        'Bonos de vuelo (vuelos desde ₪450): 600 pts → ₪50 · 1,000 pts → ₪100 · 1,800 pts → ₪200 (máx. 1/pedido)',
        'Bonos de recorrido (packs desde ₪2,500, hasta +45% de valor extra): 1,500 pts → ₪200 · 2,700 pts → ₪400 · 5,200 pts → ₪800',
        'Tarjeta regalo para amigo: 2,200 pts → tarjeta oficial Sim Dream de ₪200 solo para reservas (1 cada 30 días, sin caducidad)',
      ],
    },
    {
      id: 'offpeak_upgrades',
      title: 'Ventajas de cabina y mejoras en horario valle',
      badge: 'Hasta +127% de valor por punto',
      summary:
        'Obtén el máximo rendimiento de cada punto canjeándolo por un asiento de observador extra en cualquier horario recreativo o mejoras diurnas de domingo a martes entre 10:00–18:00.',
      highlights: [
        'Asiento de observador (jumpseat) extra por 450 pts (valor ₪90 — cualquier horario recreativo)',
        'Ampliación +30m en horario valle (60m→90m) por 900 pts (valor ₪160 · dom.–mar. 10:00–18:00)',
        'Módulo de arranque Cold & Dark o X-Wind/IFR por 1,100 pts (valor ₪200–₪250 · dom.–mar. 10:00–18:00)',
      ],
    },
  ],
  upgradesTableTitle: 'Tabla de canje de ventajas de cabina',
  upgradesColReward: 'Mejora de cabina',
  upgradesColCredits: 'Flight Points',
  upgradesColValue: 'Valor habitual',
  upgradesColWindow: 'Franja elegible',
  upgrades: [
    { id: 'extra_jumpseat', title: 'Asiento de observador (jumpseat) extra (450 pts)', valueLabel: '₪90', windowLabel: 'Cualquier horario recreativo' },
    { id: 'offpeak_plus_30m', title: 'Ampliación +30m horario valle (60m→90m · 900 pts)', valueLabel: '₪160', windowLabel: 'Dom.–mar. 10:00–18:00' },
    { id: 'offpeak_module', title: 'Módulo arranque Cold & Dark o X-Wind/IFR (1,100 pts)', valueLabel: '₪200–₪250', windowLabel: 'Dom.–mar. 10:00–18:00' },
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
  welcomePerkTitle: '+50 puntos de bienvenida y asiento observador gratis (valor ₪90)',
  welcomePerkBody:
    'Crea una cuenta verificada en el Flight Deck para recibir +50 Flight Points al instante (más hasta +150 pts por seguir nuestras redes) e invita gratis a un acompañante adicional en cabina en tu primer vuelo pagado de ₪690 o más.',

  finePrintTitle: 'Una oferta por reserva y condiciones clave',
  finePrintItems: [
    'Una oferta por reserva (sin descuentos dobles): canje de Flight Points, bonos de vuelo (₪50/₪100/₪200) o de recorrido (₪200/₪400/₪800, máx. 1 por pedido), código Wingman de ₪50, oferta de cumpleaños (10%/15%), vuelo diurno de 45m y recorridos de vuelo no se acumulan en un mismo pedido.',
    'Los vuelos individuales elegibles y recorridos a precio completo suman 1 Flight Point por cada ₪1 pagado (recorridos a tasa fija 1×; vuelos individuales hasta 1.5× según rango o 2× en 90 días) y cuentan para el rango de 24 meses. Cualquier pedido con descuento, código promocional, bono, canje de puntos, vuelo diurno de 45m, compra de tarjeta regalo o taller corporativo genera 0 nuevos puntos.',
    'Los Flight Points, bonos de vuelo y recorrido convertidos, tarjeta regalo para amigo de ₪200 (2,200 pts, solo reservas, máx. 1 cada 30 días) y tarjetas regalo Wingman nunca caducan. El canje directo (10 pts = ₪1) tiene un tope de ₪300 (3,000 pts) por vuelo individual; los Flight Points no son canjeables por efectivo.',
    'La tarjeta regalo Wingman de ₪100 se emite estrictamente 24h después de finalizar el primer vuelo pagado de 60m+ del amigo sin cancelación ni reembolso (máximo 10 por año natural).',
    'Sim Dream podrá actualizar las condiciones con aviso previo en las Condiciones generales. El texto vinculante completo figura en la cláusula 16 (/rules#loyalty).',
  ],
  finePrintRulesLink: 'Leer las condiciones completas del Crew Club',
  finePrintOffersLink: 'Comparar todas las ofertas vigentes',

  faqEyebrow: 'Dudas sobre el Crew Club',
  faqTitle: 'Preguntas frecuentes',
  faqLead: 'Respuestas directas sobre cómo sumar, canjear, subir de rango e invitar amigos.',
  faqs: [
    {
      question: '¿Caducan alguna vez los Flight Points de SimDream?',
      answer:
        'No. Los Flight Points acumulados, bonos de vuelo y recorrido convertidos, tarjetas regalo para amigos y tarjetas regalo del programa Wingman nunca caducan. Solo el rango de tripulación (ventana móvil de 24 meses) y el bono 2× (90 días) usan ventanas de actividad.',
    },
    {
      question: '¿Cómo sumo Flight Points en vuelos, recorridos y bonos?',
      answer:
        'Cada ₪1 gastado en vuelos individuales elegibles y recorridos a tarifa completa suma 1 Flight Point: 30m (₪450) → 450 pts, 60m (₪690) → 690 pts, 90m (₪850) → 850 pts, pack 5×60 (₪2,750) → 2,750 pts y pack 10×90 (₪5,950) → 5,950 pts (hasta 1.5× según rango o 2× en 90 días en vuelos individuales; 1× fijo en recorridos). Además sumas +50 pts al registrarte, +50 pts × 3 por seguir nuestras redes y de +150 a +600 pts por cumpleaños según tu rango. Los pedidos con descuento o cupón suman 0 pts.',
    },
    {
      question: '¿Puedo combinar Flight Points con el descuento de cumpleaños o un código promocional?',
      answer:
        'No. Sim Dream aplica una sola oferta por reserva: el canje directo (10 pts = ₪1, mín. 250 pts = ₪25) tiene un tope del 30% en punta o 50% en horario valle hasta ₪300 (3,000 pts) máx. por vuelo, y no se acumula con el descuento de cumpleaños, códigos promocionales, bonos ni el vuelo diurno de 45m. Los pedidos con descuento generan 0 nuevos puntos.',
    },
    {
      question: '¿Cómo funcionan los bonos escalonados y la tarjeta regalo para amigos?',
      answer:
        'En tu Flight Deck puedes convertir puntos consolidados en cupones Sim Dream de un solo uso, no acumulables y sin caducidad (máx. 1/pedido): bonos de vuelo (600 pts → ₪50, 1,000 pts → ₪100, 1,800 pts → ₪200 desde ₪450) o bonos de recorrido con gran ventaja (1,500 pts → ₪200, 2,700 pts → ₪400, 5,200 pts → ₪800 desde ₪2,500 — hasta +45% más valor por punto). También puedes convertir 2,200 pts en una tarjeta regalo oficial de ₪200 para un amigo (solo reservas, 1 cada 30 días).',
    },
    {
      question: '¿Cuándo recibo mi tarjeta regalo Wingman de ₪100?',
      answer:
        'Tu enlace personal se desbloquea tras tu primer vuelo pagado y completado. Cuando un amigo estrictamente nuevo reserva y completa su primer vuelo pagado de 60m+ con tu código de ₪50, tu tarjeta regalo de ₪100 llega por correo 24h después del vuelo (hasta 10 por año).',
    },
  ],

  ctaTitle: '¿Listo para empezar a sumar Flight Points?',
  ctaBody: 'Reserva tu próxima sesión en el Boeing 737 MAX o accede a tu Flight Deck.',
  ctaPrimary: 'Reservar un vuelo',
  ctaSecondary: 'Abrir Flight Deck',
};
