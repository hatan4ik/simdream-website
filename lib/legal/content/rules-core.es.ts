import { FACILITY_INFO } from '@/lib/config/facility-info';
import {
  REFUND_MIN_BUSINESS_DAYS_BEFORE_SESSION,
  REFUND_WINDOW_DAYS,
  RESCHEDULE_FEE_ILS,
  SUBSCRIPTION_REFUND_USED_SESSION_RATE_ILS as RATES,
} from '../policy-constants';
import type { LegalBody } from '../types';

const { requirements, contact, address } = FACILITY_INFO;

/**
 * Spanish translation of rules clauses 1 to 12 and the privacy appendix. The Hebrew original
 * (`rules-core.he.ts`) prevails; this is a faithful translation with identical numbering.
 * NEEDS LEGAL REVIEW: the translation has not been checked by counsel.
 */
const RULES_CORE_ES: LegalBody = {
  sections: [
    {
      id: 'definitions',
      clauses: [
        {
          number: '1.1',
          term: 'El Centro –',
          text: `${FACILITY_INFO.legalNameEn}, n.º de registro mercantil ${FACILITY_INFO.companyRegistrationNumber}, ${address.streetEn}, Tel Aviv-Yafo.`,
        },
        {
          number: '1.2',
          term: 'Simulador –',
          text: 'Una cabina simulada o coche de carreras (VR / pantalla panorámica) con software que simula sistemas reales. El simulador es una instalación de entretenimiento y no está destinado a formación profesional ni entrenamientos oficiales.',
        },
        {
          number: '1.3',
          term: 'Servicio / sesión –',
          text: 'Una actividad experiencial o formativa en el simulador, acompañada por un instructor.',
        },
        {
          number: '1.4',
          term: 'Duración del servicio –',
          text: 'El tiempo de uso del simulador, incluido el briefing preliminar.',
        },
        {
          number: '1.5',
          term: 'Bono regalo –',
          text: 'Una tarjeta o archivo PDF que incluye un número de identificación, fecha de caducidad, tipo de simulador y duración de la sesión.',
        },
        {
          number: '1.6',
          term: 'Bono externo –',
          text: 'Un bono emitido por un tercero; queda sujeto a las presentes normas.',
        },
        {
          number: '1.7',
          term: 'Tarifas –',
          text: 'Los precios publicados en el sitio web; el Centro podrá modificarlos en cualquier momento.',
        },
        {
          number: '1.8',
          term: 'Aceptación –',
          text: 'El pago o el canje de un bono constituye el consentimiento pleno a las presentes normas.',
        },
        {
          number: '1.9',
          term: 'Fuerza mayor –',
          text: 'Hechos ajenos al control de las partes (guerra, epidemia, desastre natural, huelga general y similares).',
        },
        { number: '1.10', term: 'El sitio web –', text: 'simdream.co.il y simdream.aero.' },
        {
          number: '1.11',
          term: 'Cliente / comprador –',
          text: 'Toda persona con capacidad legal (mayor de 18 años) que realiza una reserva, paga o canjea un bono para recibir los servicios del Centro y acepta con ello estas normas.',
        },
        {
          number: '1.12',
          term: 'Visitante –',
          text: 'Toda persona presente en las instalaciones del Centro, incluidos acompañantes, familiares o invitados que no operan el simulador pero permanecen en el recinto.',
        },
      ],
    },
    {
      id: 'principles',
      clauses: [
        {
          number: '2.1',
          text: 'Los servicios incluyen: (a) sesiones experienciales/formativas; (b) uso temporal de los espacios, equipos y sistemas del Centro; (c) otros servicios de valor añadido mediante acuerdo por escrito.',
        },
        {
          number: '2.2',
          text: 'El cliente está obligado a abonar las tarifas vigentes y a cumplir las disposiciones de estas normas.',
        },
        {
          number: '2.3',
          text: 'El Centro podrá posponer una actividad (por mantenimiento, avería técnica o fuerza mayor) y ofrecer una fecha alternativa.',
        },
      ],
    },
    {
      id: 'booking',
      clauses: [
        {
          number: '3.1',
          text: `La reserva se realiza en el sitio web; se requiere una edad mínima de ${requirements.minBookingCustomerAgeYears} años para efectuar un pedido con tarjeta de crédito.`,
        },
        {
          number: '3.2',
          text: 'Al reservar una sesión utilizando un bono regalo o un vale que da derecho al servicio, el cliente debe introducir en el campo habilitado el número completo y exacto del bono. La información introducida se verifica mediante un sistema automatizado; si el número del bono no se introdujo, contiene errores, no coincide con el servicio seleccionado o el bono ha caducado, la reserva se cancelará automáticamente y se notificará al cliente por correo electrónico.',
        },
        {
          number: '3.3',
          text: 'La confirmación del pedido se envía automáticamente por correo electrónico; el rechazo de la transacción por parte de la entidad de la tarjeta cancela la reserva de inmediato.',
        },
        {
          number: '3.4',
          term: 'Inicio del servicio:',
          text: 'Se contabiliza desde el momento en que el cliente se sienta en la cabina del simulador y el instructor inicia el briefing.',
        },
        {
          number: '3.5',
          term: 'Llegada y retraso:',
          text: `El cliente debe llegar al Centro ${requirements.arriveEarlyMinutes} minutos antes de la hora de inicio de la sesión. Un retraso superior a ${requirements.lateThresholdMinutes} minutos conllevará una reducción de la duración de la sesión (sin reembolso por el tiempo perdido) o el aplazamiento de la fecha sujeto al pago de una tarifa de cambio (véase cláusula 4).`,
        },
        {
          number: '3.6',
          term: 'Edades:',
          text: `El acceso al simulador está permitido a partir de los ${requirements.minimumAgeYears} años. Los menores de ${requirements.adultSupervisionAgeRange.replace('–', '-')} años deben ir acompañados por un adulto.`,
        },
        {
          number: '3.7',
          text: 'El mero hecho de realizar la reserva, pagar o canjear un bono constituye una declaración de que el cliente ha leído, comprendido y aceptado íntegramente estas normas.',
        },
      ],
    },
    {
      id: 'changes',
      clauses: [
        {
          number: '4.1',
          term: 'Cambio de fecha sin coste:',
          text: 'La fecha de la sesión puede cambiarse sin coste siempre que la solicitud se reciba al menos 24 horas antes del horario original.',
        },
        {
          number: '4.2',
          term: 'Cambio de fecha con menos de 24 horas:',
          text: `Toda solicitud de cambio de fecha recibida con menos de 24 horas de antelación conlleva una tarifa de modificación de ${RESCHEDULE_FEE_ILS} NIS, sujeta a disponibilidad de agenda.`,
        },
        {
          number: '4.3',
          term: 'Cancelación y reembolso íntegro:',
          text: `Un pedido puede cancelarse con reembolso íntegro (100%) siempre que no hayan transcurrido más de ${REFUND_WINDOW_DAYS} días desde la fecha del pedido y que la cancelación se realice al menos ${REFUND_MIN_BUSINESS_DAYS_BEFORE_SESSION} días laborables antes de la sesión reservada.`,
        },
        {
          number: '4.4',
          term: 'Cancelación tardía / incomparecencia:',
          text: 'En caso de cancelación el mismo día de la sesión o incomparecencia (No Show), no se efectuará ningún reembolso.',
        },
        {
          number: '4.5',
          term: 'Reducción de la sesión por iniciativa del cliente:',
          text: 'Si el cliente finaliza la sesión antes de tiempo, el reembolso (en su caso) se calculará proporcionalmente según el precio base del tiempo efectivamente prestado.',
        },
        {
          number: '4.6',
          text: 'El descuento otorgado al adquirir una suscripción solo es válido cuando se utilizan todas las sesiones incluidas en su totalidad. En caso de reembolso de una suscripción no utilizada íntegramente, el importe a devolver se calculará aplicando la tarifa íntegra de las sesiones ya consumidas, como sigue:',
          items: [`30 minutos – ${RATES[30]} NIS`, `60 minutos – ${RATES[60]} NIS`, `90 minutos – ${RATES[90]} NIS`],
        },
      ],
    },
    {
      id: 'liability',
      clauses: [
        {
          number: '5.1',
          text: 'En caso de retraso o cancelación atribuible al Centro (por ejemplo, una avería técnica), el cliente tiene derecho al reembolso íntegro o a concertar una fecha alternativa.',
        },
        {
          number: '5.2',
          text: 'La compensación por un retraso o cancelación imputable al Centro se determinará según la duración de la sesión y las circunstancias del caso.',
        },
        {
          number: '5.3',
          text: `Un retraso del cliente superior a ${requirements.lateThresholdMinutes} minutos dará lugar a una sesión más corta o a la posibilidad de aplazamiento previo pago de tarifa (según se indica en la cláusula 4).`,
        },
        {
          number: '5.4',
          text: 'El cliente y/o visitante asumirán plena responsabilidad económica por cualquier daño causado a los equipos del Centro por negligencia, uso no autorizado o incumplimiento de las instrucciones.',
        },
        {
          number: '5.5',
          text: 'El Centro dispone de seguro de responsabilidad civil frente a terceros, pero el cliente declara encontrarse médicamente apto para participar en la actividad.',
        },
      ],
    },
    {
      id: 'safety',
      clauses: [
        {
          number: '6.1',
          term: 'Prohibición absoluta:',
          text: 'Está prohibido acceder al simulador o al recinto bajo los efectos del alcohol, drogas o medicación sedante. El Centro podrá denegar el servicio en tales casos sin reembolso.',
        },
        {
          number: '6.2',
          term: 'Limitaciones médicas:',
          text: 'La actividad no se recomienda a mujeres en estado avanzado de embarazo ni a personas que padezcan hipertensión grave, cardiopatías o trastornos del equilibrio.',
        },
        {
          number: '6.3',
          term: 'Disciplina:',
          text: 'Las indicaciones del instructor deben seguirse en todo momento. Queda terminantemente prohibido el acceso de clientes a zonas técnicas y oficinas.',
        },
        {
          number: '6.4',
          term: 'Fotografía y vídeo:',
          text: 'El Centro podrá grabar la actividad con fines de control o marketing. El cliente que no lo desee puede solicitarlo por escrito (Opt-out).',
        },
      ],
    },
    {
      id: 'disclaimer',
      clauses: [
        {
          number: '7.1',
          text: 'El Centro no será responsable del agravamiento de una afección médica ni de lesiones corporales si el cliente no declaró previamente un problema médico.',
        },
        {
          number: '7.2',
          text: 'El Centro no es responsable de lesiones corporales, daños materiales o pérdidas económicas causadas por acción u omisión del cliente o de otro visitante.',
        },
        {
          number: '7.3',
          text: 'El centro Sim Dream Israel utiliza el correo electrónico para comunicarse e informar a sus clientes. El centro Sim Dream Israel no será responsable de ningún daño, inconveniente u otra consecuencia derivada de no leer a tiempo los mensajes enviados en nombre del Centro, ni de no recibirlos debido a filtros de spam, bloqueos de sistemas de seguridad corporativos, cortafuegos o cualquier otro fallo técnico ajeno al control del Centro.',
        },
        {
          number: '7.4',
          text: 'El Centro no es responsable de la pérdida o el robo de objetos personales.',
        },
        {
          number: '7.5',
          text: 'No existe responsabilidad por molestias derivadas de obras externas (municipales) o averías del edificio ajenas al control del Centro.',
        },
        {
          number: '7.6',
          text: 'En casos de fuerza mayor (véase cláusula 11), el Centro no será responsable de retrasos o cancelaciones.',
        },
        {
          number: '7.7',
          term: 'Límite de responsabilidad:',
          text: 'La responsabilidad del Centro se limita en todos los casos al importe abonado por el cliente por el servicio concreto.',
        },
        {
          number: '7.8',
          text: 'El centro Sim Dream Israel se reserva el derecho de realizar un uso comercial, publicitario y de promoción de imagen, incluidas sus publicaciones y sitios web, de fotografías y vídeos en los que aparezcan clientes del centro Sim Dream Israel, siempre que dichos materiales se hayan obtenido legalmente y con la aprobación de los clientes durante su visita. La mera existencia de tales materiales confirma el consentimiento verbal del cliente para la grabación.',
        },
      ],
    },
    {
      id: 'promotions',
      clauses: [
        {
          number: '8.1',
          text: 'El Centro podrá publicar promociones por tiempo limitado y cancelarlas a su discreción. Las promociones no son acumulables.',
        },
      ],
    },
    {
      id: 'website',
      clauses: [
        {
          number: '9.1',
          text: 'Todo el contenido del sitio web es propiedad exclusiva del Centro. Queda prohibida su copia, duplicación o uso comercial sin autorización.',
        },
        {
          number: '9.2',
          text: 'El sitio web se ofrece «tal cual» (As-Is). El Centro no garantiza una disponibilidad ininterrumpida y libre de fallos.',
        },
        {
          number: '9.3',
          term: 'Cookies:',
          text: 'El sitio web utiliza «Cookies» con fines operativos y estadísticos.',
        },
      ],
    },
    {
      id: 'accessibility',
      clauses: [
        {
          number: '10.1',
          text: `El Centro actúa conforme a la norma de accesibilidad 5568 (nivel AA). El sitio admite navegación por teclado, ajuste de contraste y otras ayudas. Para consultas de accesibilidad: ${contact.email}.`,
        },
      ],
    },
    {
      id: 'force-majeure',
      clauses: [
        {
          number: '11.1',
          text: 'Acontecimientos como guerra, epidemia, huelga nacional o desastre natural se considerarán fuerza mayor. El incumplimiento de una obligación debido a estas circunstancias no se considerará incumplimiento contractual.',
        },
      ],
    },
    {
      id: 'disputes',
      clauses: [
        {
          number: '12.1',
          text: 'Cualquier controversia se tramitará primero mediante escrito dirigido al Centro (con un plazo de respuesta de 14 días). A falta de acuerdo, la jurisdicción exclusiva corresponde a los tribunales del distrito de Tel Aviv-Yafo.',
        },
      ],
    },
    {
      id: 'privacy-appendix',
      clauses: [
        {
          term: 'Recopilación de información:',
          text: 'El Centro recopila datos personales (nombre, teléfono, correo electrónico) para una comunicación eficaz, la prestación del servicio y el envío de información comercial (sujeto a consentimiento).',
        },
        {
          term: 'Uso de la información:',
          text: 'La información se utiliza para mejorar el servicio y no se transfiere a terceros, salvo en los casos previstos por la ley.',
        },
        {
          term: 'Baja:',
          text: 'El cliente puede retirar en cualquier momento su consentimiento para recibir comunicaciones (Unsubscribe) mediante el enlace incluido en los mensajes o mediante solicitud por escrito.',
        },
      ],
    },
  ],
};

export default RULES_CORE_ES;
