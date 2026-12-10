import type { OffersCopy } from './types';

export const OFFERS_COPY_ES: OffersCopy = {
  heroEyebrow: 'Sim Dream Tel Aviv • Ventajas de cabina',
  heroTitle: 'Ofertas y ventajas',
  heroLead: 'Todas las ventajas vigentes de Sim Dream, en palabras claras: cuánto ahorras, cuándo se aplica cada oferta y cómo funciona.',
  jumpBirthday: 'Oferta de cumpleaños',
  jumpMore: 'Más ofertas',
  jumpTerms: 'Condiciones',

  birthdayEyebrow: 'Oferta de cumpleaños',
  birthdayTitle: 'Vuela en el mes de tu cumpleaños y ahorra hasta un {percent}%',
  birthdayLead:
    'Celébralo desde el asiento del comandante. Los vuelos recreativos completos en el mes de tu cumpleaños —o en los {days} días posteriores— tienen hasta un {percent}% de descuento.',
  birthdayUnavailable: 'El descuento de cumpleaños aún no se aplica al pagar. Ya puedes comprobar abajo si cumples los requisitos.',
  stepsTitle: 'Cómo funciona',
  steps: [
    { title: 'Indica la fecha de nacimiento', body: 'En «Datos del piloto al mando», al pagar, introduce la fecha de nacimiento de la persona que volará.' },
    { title: 'Elige la fecha del vuelo', body: 'Reserva para cualquier fecha del mes de tu cumpleaños o dentro del margen de {days} días posteriores, sin importar cuándo hagas la reserva.' },
    { title: 'Verás el descuento antes de pagar', body: 'Hasta un {percent}% se descuenta del total del vuelo, extras incluidos, y aparece en una línea propia del resumen.' },
  ],
  exampleTitle: 'Un ejemplo',
  exampleBody: '{flight} cuesta {regular}. En el mes de tu cumpleaños pagas {total}: {saving} menos.',
  whenTitle: '¿Qué vuelos están incluidos?',
  whenBody:
    'Manda la fecha del vuelo, no el día de la reserva. Los vuelos recreativos completos disfrutan de hasta un {percent}% de descuento (quedan excluidos el vuelo de descubrimiento y el vuelo promocional diurno). Para cumpleaños a fin de mes, el margen se amplía {days} días en el mes siguiente.',

  calcTitle: 'Comprueba tu cumpleaños',
  calcIntro: 'Introduce una fecha de nacimiento y una fecha de vuelo para ver si la oferta se aplica y cuánto ahorrarías.',
  birthLabel: 'Fecha de nacimiento',
  flightLabel: 'Fecha del vuelo',
  calcPrivacy: 'Esta comprobación se hace en tu navegador. Nada de lo que introduces se guarda ni se envía.',
  calcPrompt: 'Introduce las dos fechas para ver el resultado.',
  resultSameMonth: 'Sí. Tu cumpleaños cae en el mes de este vuelo, así que se aplica hasta un {percent}%.',
  resultGraceBefore: 'Sí. Tu cumpleaños fue poco antes de este vuelo, dentro del margen de {lookback} días, así que se aplica hasta un {percent}%.',
  resultGraceAfter: 'Sí. Tu cumpleaños llega poco después de este vuelo, así que se aplica hasta un {percent}%.',
  resultNone: 'No en esta fecha. Para este cumpleaños son válidos los vuelos del {start} al {end}.',
  resultWindow: 'Fechas de vuelo válidas: del {start} al {end}.',
  tableCaption: 'Lo que pagarías con el descuento de cumpleaños',
  colRegular: 'Precio normal',
  colWithBirthday: 'Con descuento de cumpleaños',

  moreTitle: 'Más ofertas',
  moreLead: 'Cada oferta es independiente. No se combinan entre sí.',
  daytimeBody:
    'Un vuelo de {minutes} minutos a un precio especial de {price} en franjas diurnas de domingo a martes, con un comandante de aerolínea en activo a tu lado y hasta dos asientos de observador (jumpseat) gratuitos en cabina.',
  daytimeCta: 'Reservar este vuelo',
  tracksTitle: 'Planes de vuelos',
  tracksBody: 'Gana confianza real en cabina con una serie de vuelos guiados por un comandante y ahorra hasta un {percent}% frente a los vuelos sueltos.',
  tracksCta: 'Ver planes de vuelos',
  proTracksTitle: 'Planes profesionales',
  proTracksBody: 'Los planes de varias sesiones para preparar evaluaciones de aerolíneas permiten ahorrar del {min}% al {max}% frente a las sesiones sueltas.',
  proTracksCta: 'Ver planes profesionales',
  vouchersTitle: 'Regalos y tarjetas regalo',
  vouchersBody:
    'Envía un certificado de regalo de vuelo o una tarjeta regalo digital de {min} a {max} con entrega digital inmediata. Quien lo recibe elige su fecha y no necesita experiencia previa.',
  vouchersCta: 'Ver opciones de regalo',

  termsTitle: 'Condiciones',
  terms: [
    'Una oferta por reserva: las ofertas y códigos promocionales no son acumulables. El descuento de cumpleaños no puede combinarse con cupones de descuento ni aplica a vuelos de descubrimiento, al vuelo promocional diurno, a vuelos pagados con un plan de vuelos ni a la compra de un regalo.',
    'Los certificados de regalo de vuelo y tarjetas regalo son saldo prepagado: un medio de pago, no un descuento promocional. Primero se aplica el descuento de cumpleaños y tu saldo de regalo cubre la diferencia.',
    'La fecha de nacimiento es la del piloto al mando, la persona que volará. El acceso al simulador es a partir de {minAge} años, edad que el piloto debe tener en la fecha del vuelo.',
    'La oferta depende de la fecha del vuelo, no de la fecha de reserva. Solo aplican los vuelos dentro de tu ventana de cumpleaños, sea cual sea el momento en que reserves.',
    'El descuento se aplica al total de la reserva, vuelo y extras. Una oferta no reserva fecha: reserva con antelación para elegir tu horario.',
    'Sim Dream puede modificar o terminar una oferta a su criterio, según indican los términos. La calculadora de esta página funciona en tu navegador: nada de lo que introduces se guarda ni se envía.',
  ],
  termsLink: 'Leer los términos',
  ctaTitle: '¿Listo para sentarte en el asiento del comandante?',
  ctaBody: 'Elige tu vuelo y tu fecha en el calendario de reservas.',
  ctaButton: 'Reservar un vuelo',
};
