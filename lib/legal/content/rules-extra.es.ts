import type { LegalBody } from '../types';

/**
 * Rules Chapter 24 (SimDream Crew Club & Wingman Referrals) in Spanish.
 * Harmonized with the 2026.12 Terms (clauses 16.2, 16.9, 4.26 and 5.5).
 */
const RULES_EXTRA_ES: LegalBody = {
  sections: [
    {
      id: 'loyalty',
      clauses: [
        {
          number: '24.1',
          text: 'En SimDream Crew Club, 1 ₪ gastado = 1 Flight Point, acreditado tras completar vuelos individuales elegibles y paquetes Flight Tracks a precio completo (más bonos de actividad opcionales: +50 pts al registrarse, +50 pts por red social seguida hasta +150 pts y entre +150 y +600 pts anuales de cumpleaños según el rango). Los Flight Points no son dinero en efectivo, no son retirables y nunca caducan; solo las ventanas móviles de 24 meses de los rangos de tripulación (1,500 / 3,500 / 6,000 pts o vuelos/packs) y la bonificación de vigencia 2× de 90 días (solo vuelos individuales) utilizan ventanas temporales móviles.',
          action: { href: '/crew-club', label: 'Abrir SimDream Crew Club' },
          added: true,
        },
        {
          number: '24.2',
          text: 'Los pedidos de paquetes Flight Tracks a precio completo acumulan una tasa fija de 1 Flight Point por cada ₪1 pagado (1×, sin multiplicadores); los pedidos de paquetes con descuento o cupón acumulan 0 puntos. Conforme a la regla de no acumulación de descuentos de la cláusula 16.2 y con sujeción a las garantías legales de canje de bonos de la cláusula 16.9, solo se aplica una oferta por reserva: los Flight Points no pueden acumularse ni canjearse junto con descuentos de cumpleaños (10 %/15 %), códigos promocionales, bonos, la oferta diurna de 45 minutos, compras de tarjetas regalo (Gift Cards) ni talleres corporativos.',
          added: true,
        },
        {
          number: '24.3',
          text: 'El descuento directo al pagar en vuelos individuales elegibles se aplica a razón de 10 pts = ₪1 en shéquels enteros (mínimo 250 pts = ₪25), con un tope del 30 % del subtotal del pedido en horario punta o del 50 % en horario valle (dom.–mar., 10:00–18:00), hasta un máximo de ₪300 (3,000 pts) por vuelo individual, o en ventajas de cabina (450 pts asiento observador extra, 900 pts ampliación +30m en horario valle, 1,100 pts módulo Cold & Dark o X-Wind/IFR en horario valle). Los puntos consolidados también pueden convertirse en bonos de fidelidad Sim Dream Crew Club de un solo uso, transferibles, no acumulables y sin caducidad (máximo 1 por pedido): bonos de vuelo (600 pts → ₪50, 1,000 pts → ₪100, 1,400 pts → ₪150, 1,800 pts → ₪200 para vuelos de ₪450+) o bonos de recorrido Flight Track (1,500 pts → ₪200, 2,700 pts → ₪400, 4,200 pts → ₪650, 5,200 pts → ₪800 para packs de ₪2,500+), o convertirse en una tarjeta regalo para amigo de ₪200 solo para reservas (2,200 pts, sin límite de conversiones, sin caducidad).',
          added: true,
        },
        {
          number: '24.4',
          text: 'En el programa de referidos Wingman, un piloto estrictamente nuevo referido (verificado por correo electrónico, teléfono y cuenta) recibe un código promocional de ₪50 para su primer vuelo pagado de 60 minutos o más. 24 horas después de completarse ese vuelo sin cancelación ni reembolso, quien refirió recibe automáticamente una tarjeta regalo digital de ₪100 sin caducidad, hasta 1,000 referidos recompensados por año natural; las autorreferencias, cuentas duplicadas o abusos conllevan la revocación.',
          added: true,
        },
        {
          number: '24.5',
          text: 'Cancelar o reembolsar un vuelo o un recorrido Flight Track revierte los Flight Points pendientes o ganados de ese pedido y restituye los puntos canjeados. SimDream puede actualizar las reglas del programa de forma prospectiva mediante /rules#loyalty y /crew-club sin revocar los saldos ya consolidados. Nada en este capítulo 24 menoscaba los derechos legales irrenunciables del consumidor conforme a la ley aplicable.',
          added: true,
        },
      ],
    },
  ],
};

export default RULES_EXTRA_ES;
