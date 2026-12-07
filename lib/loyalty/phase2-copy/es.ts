import type { CrewClubPhase2Copy } from './types';

export const CREW_CLUB_PHASE2_COPY_ES: CrewClubPhase2Copy = {
  perks: {
    sectionTitle: 'Ventajas activas de tu rango',
    welcomeJumpseat: 'Bienvenida: 1 asiento observador extra gratis (primer vuelo desde ₪690)',
    ongoingJumpseat: '1 asiento observador extra gratis en cada vuelo',
    annualUpgrades: '+{count} mejora anual en horario valle (60m→90m)',
    priorityAccess: 'Acceso anticipado de 48h a horarios de viernes y sábado',
  },
  referralDashboard: {
    title: 'Recomendación Wingman',
    subtitle: 'Regala ₪50 a un nuevo piloto en su primer vuelo de 60m+ y gana una tarjeta regalo de ₪100.',
    lockedNotice:
      'Completa tu primer vuelo pagado para desbloquear tu enlace personal de invitación Wingman.',
    linkLabel: 'Tu enlace personal de invitación Wingman',
    copyLinkCta: 'Copiar enlace',
    copiedLabel: 'Copiado',
    annualCapLabel: 'Recompensas este año: {used} / {cap}',
    pendingLabel: '{count} recomendación(es) pendiente(s) · ₪{amount} al completar el vuelo',
    friendGetsLabel: 'Tu amigo recibe (código para vuelo 60m+)',
    youGetLabel: 'Tú recibes (tarjeta regalo 24h tras el vuelo)',
  },
  referralClaim: {
    badge: 'Invitación Wingman',
    title: 'Consigue tu código de ₪50 para el primer vuelo',
    subtitle:
      '¿Te invitó un piloto de Sim Dream? Introduce tus datos para generar un código de un solo uso de ₪50 en tu primer vuelo pagado de 60m+.',
    emailLabel: 'Tu correo electrónico',
    phoneLabel: 'Tu teléfono móvil',
    submitCta: 'Obtener mi código ₪50',
    submittingLabel: 'Generando código…',
    successTitle: 'Tu código Wingman de ₪50 está listo',
    successHint:
      'Aplícalo al pagar cualquier vuelo elegible de 60m+. Una oferta por reserva.',
    copyCodeLabel: 'Copiar código',
    copiedLabel: 'Copiado',
    bookNowCta: 'Reservar tu vuelo',
    errorSelfOrExisting:
      'Esta invitación es solo para clientes estrictamente nuevos de Sim Dream (se excluyen autorreferencias y clientes existentes).',
    errorInvalid: 'Introduce un correo y teléfono válidos desde un enlace activo.',
    errorUnavailable:
      'La emisión de códigos Wingman no está disponible temporalmente. Inténtalo más tarde.',
  },
  bookingUpgrades: {
    sectionTitle: 'O canjea por una mejora de cabina en horario valle',
    cashModeLabel: 'Descuento 1:1 en Flight Credits',
    extraJumpseatLabel: 'Asiento observador extra (₪60 → ₪90)',
    plus30mLabel: 'Ampliación +30m horario valle (₪110 → ₪160 · dom.–mar. 10:00–18:00)',
    moduleLabel: 'Módulo Cold & Dark / X-Wind/IFR (₪140 → ₪200 · dom.–mar. 10:00–18:00)',
    offPeakOnlyHint:
      'Elige un horario dom.–mar. 10:00–18:00 para desbloquear la ampliación +30m y los módulos de cabina.',
  },
  ledger: {
    title: 'Actividad reciente de Flight Credits',
    empty: 'Aún no hay movimientos de Flight Credits — los vuelos elegibles completados aparecerán aquí.',
    typeEarn: 'Ganados',
    typeRedeem: 'Canjeados',
    typeAdjust: 'Ajuste',
  },
};
