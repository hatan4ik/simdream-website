import { LEGAL_PATHS } from '../anchors';
import {
  FREE_RESCHEDULE_NOTICE_HOURS,
  REFUND_MIN_BUSINESS_DAYS_BEFORE_SESSION,
  REFUND_WINDOW_DAYS,
  RESCHEDULE_FEE_ILS,
} from '../policy-constants';
import type { LegalBody } from '../types';

/**
 * Rules clauses 13 to 16 in Spanish. Clause 14 translates the owner's Hebrew photo and video
 * "consent, release and waiver of rights" form faithfully; clause 16 governs the SimDream Crew Club
 * loyalty and Wingman referral program. NEEDS LEGAL REVIEW: not checked by counsel.
 */
const RULES_EXTRA_ES: LegalBody = {
  sections: [
    {
      id: 'refunds',
      clauses: [
        {
          number: '13.1',
          text: 'El reembolso se solicita únicamente mediante el formulario de solicitud de reembolso en línea de este sitio.',
          action: { href: LEGAL_PATHS.refundForm, label: 'Abrir el formulario de solicitud de reembolso' },
          added: true,
        },
        {
          number: '13.2',
          text: `Los requisitos para el reembolso, la tarifa por cambio de fecha y los casos en que no se concede reembolso son los de las cláusulas 4.1 a 4.6, que esta cláusula no modifica. En particular: el reembolso total exige que no hayan pasado aún ${REFUND_WINDOW_DAYS} días desde la reserva y que la cancelación se haga al menos ${REFUND_MIN_BUSINESS_DAYS_BEFORE_SESSION} días hábiles antes de la sesión (cláusula 4.3); una solicitud de cambio de fecha recibida con menos de ${FREE_RESCHEDULE_NOTICE_HOURS} horas de antelación conlleva una tarifa de ${RESCHEDULE_FEE_ILS} NIS (cláusula 4.2); la cancelación el mismo día de la sesión o la no presentación no dan derecho a reembolso (cláusula 4.4); el reembolso de una suscripción no utilizada por completo se calcula conforme a la cláusula 4.6.`,
          added: true,
        },
        {
          number: '13.3',
          text: 'La decisión sobre la solicitud se toma a partir de los datos indicados en el formulario y conforme a las condiciones anteriores.',
          added: true,
        },
        {
          number: '13.4',
          text: 'Un reembolso aprobado se efectúa por el medio de pago utilizado para pagar la reserva.',
          added: true,
          needsLegalReview: true,
        },
      ],
    },
    {
      id: 'media-release',
      intro:
        'En esta cláusula, «la Empresa» es el Centro según la cláusula 1.1 y «la persona filmada» es quien aparece en las grabaciones. Considerando que la persona filmada ha participado o participará en una jornada de grabación y/o en una actividad en el centro de formación y experiencias de la Empresa (simulador de vuelo Boeing 737 MAX); y considerando que la Empresa desea utilizar el material grabado para sus fines comerciales y de marketing; la persona filmada declara y acepta lo siguiente:',
      clauses: [
        {
          number: '14.1',
          term: 'Cesión de derechos:',
          text: 'Por la presente concedo a la Empresa, incluidos sus representantes, directivos, empleados y cualquier persona que actúe en su nombre, una autorización plena e irrevocable, sin límite de tiempo ni de lugar, para utilizar las fotografías, imágenes fijas, material de vídeo y grabaciones de audio en los que aparezco, producidos con mi participación directa durante mi estancia en las instalaciones del Centro (los «Materiales»).',
        },
        {
          number: '14.2',
          term: 'Finalidades de uso:',
          text: 'Sé y acepto que la Empresa utilizará los Materiales, entre otros fines, para los siguientes:',
          items: [
            'Publicidad y promoción en los sitios web de la Empresa.',
            'Uso en publicaciones comerciales y publicitarias (incluidos anuncios y campañas patrocinadas).',
            'Publicación, promoción y difusión en redes sociales (incluidas Facebook, Instagram, TikTok y YouTube) y en cualquier otra plataforma digital o impresa.',
          ],
        },
        {
          number: '14.3',
          term: 'Propiedad intelectual y edición:',
          text: 'Confirmo que todos los derechos de autor y de propiedad intelectual sobre los Materiales, incluido el material en bruto y las versiones editadas, pertenecen de forma exclusiva y plena a la Empresa. La Empresa tiene derecho a editar, recortar, modificar, adaptar y combinar los Materiales con otros contenidos según su exclusivo criterio. Por la presente renuncio de antemano a cualquier «derecho moral» (Moral Right) relacionado con los Materiales y a cualquier reclamación sobre la forma en que se editen.',
        },
        {
          number: '14.4',
          term: 'Ausencia de reclamaciones y de contraprestación:',
          text: 'Sé que, salvo una contraprestación acordada expresamente y por escrito en un acuerdo aparte (si lo hubiera), no tendré derecho a ninguna remuneración económica, regalías ni compensación adicional por el uso de los Materiales. Por la presente renuncio de forma absoluta, definitiva e irrevocable a cualquier queja, exigencia o demanda contra la Empresa por el uso de los Materiales, incluidas, entre otras, las reclamaciones basadas en la ley israelí de protección de la privacidad (5741-1981) o en la ley israelí que prohíbe la difamación (5725-1965).',
        },
        {
          number: '14.5',
          term: 'Capacidad jurídica:',
          text: 'Declaro que soy mayor de 18 años y que tengo capacidad jurídica para aceptar lo anterior por mi libre voluntad. Si la persona filmada es menor de 18 años, se requiere el consentimiento de uno de sus padres o de su tutor legal.',
        },
        {
          number: '14.6',
          term: 'Autorización de madre, padre o tutor (solo para personas filmadas menores de 18 años):',
          text: 'Yo, madre, padre o tutor legal de una persona filmada menor de 18 años, he leído lo anterior, he comprendido su contenido y apruebo, en nombre del menor, su participación y todo lo establecido en esta cláusula.',
        },
        {
          number: '14.7',
          term: 'Derecho a oponerse a la grabación:',
          text: 'Esta cláusula no limita el derecho del cliente a pedir por escrito que no se le grabe, según lo previsto en la cláusula 6.4.',
          added: true,
          needsLegalReview: true,
        },
      ],
    },
    {
      id: 'consent',
      clauses: [
        {
          number: '15.1',
          text: 'Al pagar en el sitio, el cliente debe marcar dos consentimientos distintos: (a) la aceptación de las Normas, incluida la regla de que el reembolso se solicita mediante el formulario descrito en la cláusula 13, y de la Política de privacidad; (b) la autorización para grabar y utilizar los Materiales y la renuncia a reclamaciones previstas en la cláusula 14.',
          added: true,
        },
        {
          number: '15.2',
          text: 'Al marcar los consentimientos se guarda, junto con la reserva, un registro con: la versión de las Normas y de la Política de privacidad mostradas (la fecha de la versión figura en la parte superior de la página), la versión del texto de consentimiento, el momento en que se marcaron las casillas y los consentimientos otorgados.',
          added: true,
          needsLegalReview: true,
        },
        {
          number: '15.3',
          text: 'Quien realiza la reserva declara ser mayor de 18 años, según la cláusula 1.11. La madre, el padre o el tutor legal de un menor que participe en la actividad consiente lo dispuesto en la cláusula 14 en nombre del menor.',
          added: true,
          needsLegalReview: true,
        },
        {
          number: '15.4',
          text: 'Marcar la casilla al pagar equivale a aceptar la cláusula 14 y sustituye la firma de un formulario de consentimiento aparte.',
          added: true,
          needsLegalReview: true,
        },
      ],
    },
    {
      id: 'loyalty',
      clauses: [
        {
          number: '16.1',
          text: 'En SimDream Crew Club, 1 ₪ gastado = 1 Flight Point, acreditado tras completar vuelos individuales elegibles y paquetes Flight Tracks a precio completo (más bonos de actividad opcionales: +50 pts al registrarse, +50 pts por red social seguida hasta +150 pts y entre +150 y +600 pts anuales de cumpleaños según el rango). Los Flight Points no son dinero en efectivo, no son retirables y nunca caducan; solo las ventanas móviles de 24 meses de los rangos de tripulación (1,500 / 3,500 / 6,000 pts o vuelos/packs) y la bonificación de vigencia 2× de 90 días (solo vuelos individuales) utilizan ventanas temporales móviles.',
          action: { href: '/crew-club', label: 'Abrir SimDream Crew Club' },
          added: true,
        },
        {
          number: '16.2',
          text: 'Los pedidos de paquetes Flight Tracks a precio completo acumulan una tasa fija de 1 Flight Point por cada ₪1 pagado (1×, sin multiplicadores); los pedidos de paquetes con descuento o cupón acumulan 0 puntos. Conforme a la regla de no acumulación de descuentos de la cláusula 8.1, solo se aplica una oferta por reserva: los Flight Points no pueden acumularse ni canjearse junto con descuentos de cumpleaños (10 %/15 %), códigos promocionales (Wix Coupons), bonos, la oferta diurna de 45 minutos, compras de tarjetas regalo (Gift Cards) ni talleres corporativos.',
          added: true,
        },
        {
          number: '16.3',
          text: 'El descuento directo al pagar en vuelos individuales elegibles se aplica a razón de 10 pts = ₪1 en shéquels enteros (mínimo 250 pts = ₪25), con un tope del 30 % del subtotal del pedido en horario punta o del 50 % en horario valle (dom.–mar., 10:00–18:00), hasta un máximo de ₪300 (3,000 pts) por vuelo individual, o en ventajas de cabina (450 pts asiento observador extra, 900 pts ampliación +30m en horario valle, 1,100 pts módulo Cold & Dark o X-Wind/IFR en horario valle). Los puntos consolidados también pueden convertirse en cupones Wix Loyalty Coupons de un solo uso, transferibles, no acumulables y sin caducidad (máximo 1 por pedido): bonos de vuelo (600 pts → ₪50, 1,000 pts → ₪100, 1,400 pts → ₪150, 1,800 pts → ₪200 para vuelos de ₪450+) o bonos de recorrido Flight Track (1,500 pts → ₪200, 2,700 pts → ₪400, 4,200 pts → ₪650, 5,200 pts → ₪800 para packs de ₪2,500+), o convertirse en una tarjeta regalo para amigo de ₪200 solo para reservas (2,200 pts, límite 1 cada 30 días, sin caducidad).',
          added: true,
        },
        {
          number: '16.4',
          text: 'En el programa de referidos Wingman, un piloto estrictamente nuevo referido (verificado por correo electrónico, teléfono y cuenta) recibe un código promocional de ₪50 para su primer vuelo pagado de 60 minutos o más. 24 horas después de completarse ese vuelo sin cancelación ni reembolso, quien refirió recibe automáticamente una tarjeta regalo Wix Gift Card de ₪100 sin caducidad, hasta 10 referidos recompensados por año natural; las autorreferencias, cuentas duplicadas o abusos conllevan la revocación.',
          added: true,
        },
        {
          number: '16.5',
          text: 'Cancelar o reembolsar un vuelo o un recorrido Flight Track revierte los Flight Points pendientes o ganados de ese pedido y restituye los puntos canjeados. SimDream puede actualizar las reglas del programa de forma prospectiva mediante /rules#loyalty y /crew-club sin revocar los saldos ya consolidados.',
          added: true,
        },
      ],
    },
  ],
};

export default RULES_EXTRA_ES;
