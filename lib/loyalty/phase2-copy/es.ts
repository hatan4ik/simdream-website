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
    nameLabel: 'Tu nombre (opcional)',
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
    errorSelfReferral:
      'No puedes canjear tu propia invitación Wingman. Comparte este enlace con un amigo que aún no haya volado en Sim Dream.',
    errorExistingCustomer:
      'Este correo o teléfono ya figura en un vuelo anterior de Sim Dream. La invitación Wingman es exclusiva para nuevos pilotos.',
    errorAnnualCap:
      'Este enlace de invitación Wingman alcanzó su límite anual de recompensas. Puedes reservar tu vuelo directamente en Sim Dream.',
    errorSelfOrExisting:
      'Esta invitación es solo para clientes estrictamente nuevos de Sim Dream (se excluyen autorreferencias y clientes existentes).',
    errorInvalid: 'Introduce un correo y teléfono válidos desde un enlace activo.',
    errorUnavailable:
      'La emisión de códigos Wingman no está disponible temporalmente. Inténtalo más tarde.',
  },
  bookingUpgrades: {
    sectionTitle: 'O canjea por una ventaja de cabina',
    cashModeLabel: 'Descuento con Flight Points (10 pts = ₪1)',
    extraJumpseatLabel: 'Asiento observador extra (450 pts → ₪90)',
    plus30mLabel: 'Ampliación +30m horario valle (900 pts → ₪160 · dom.–mar. 10:00–18:00)',
    moduleLabel: 'Módulo Cold & Dark / X-Wind/IFR (1,100 pts → ₪200–₪250 · dom.–mar. 10:00–18:00)',
    offPeakOnlyHint:
      'Elige un horario dom.–mar. 10:00–18:00 para desbloquear la ampliación +30m y los módulos de cabina.',
  },
  ledger: {
    title: 'Actividad reciente de Flight Points',
    empty: 'Aún no hay movimientos de Flight Points — los vuelos completados y bonos aparecerán aquí.',
    typeEarn: 'Ganados',
    typeRedeem: 'Canjeados',
    typeAdjust: 'Ajuste',
  },
};
