import type { LocalizedRecord } from '@/lib/i18n/languages';
import {
  SUBSCRIPTION_THANK_YOU_COPY_HE,
  type SubscriptionThankYouCopy,
} from './subscription-thank-you-he';

/**
 * 7-locale build-time source for `/subscriptions/thank-you` emitted into the `subscriptions`
 * namespace JSON (`public/data/i18n/ns/subscriptions/<lang>.json`).
 * Client components must NEVER import this module directly.
 */
export const SUBSCRIPTION_THANK_YOU_COPY: LocalizedRecord<SubscriptionThankYouCopy> = {
  he: SUBSCRIPTION_THANK_YOU_COPY_HE,
  en: {
    badge: 'PURCHASE CONFIRMED',
    title: 'Welcome to the SimDream Crew Club!',
    subtitle:
      'Your Boeing 737 flight track is confirmed. Your included flights are active now, and you book each one whenever it suits you.',
    orderRefLabel: 'Order Reference',
    nextStepsTitle: 'Next Steps to Take Command',
    step1: 'Your confirmation and receipt have been sent to your email address.',
    step2: 'Schedule your first flight session directly via the calendar or with our team.',
    step3: 'Every session includes 1-on-1 coaching with an active commercial airline captain.',
    dashboardButton: 'Go to Flight Deck',
    calendarButton: 'Open Flight Calendar',
    dispatchNotice: 'Need custom scheduling or assistance? Our team is always here to help.',
  },
  ru: {
    badge: 'ПОКУПКА ПОДТВЕРЖДЕНА',
    title: 'Добро пожаловать в Клуб пилотов SimDream!',
    subtitle:
      'Ваш лётный абонемент на Boeing 737 оформлен. После подтверждения оплаты все включённые полёты станут активны, и вы сможете бронировать каждый из них, когда вам удобно. Официальное подтверждение оплаты и зачисление абонемента придут на email и появятся в личном кабинете. Сама по себе эта страница подтверждением оплаты не служит.',
    orderRefLabel: 'Номер заказа',
    nextStepsTitle: 'Следующие шаги для полётов',
    step1: 'Подтверждение и чек отправлены на вашу электронную почту.',
    step2: 'Вы можете забронировать первую сессию через онлайн-календарь или с нашей командой.',
    step3: 'Каждое занятие проходит один на один с действующим командиром авиалайнера.',
    dashboardButton: 'В личный кабинет',
    calendarButton: 'Открыть расписание',
    dispatchNotice: 'Нужна помощь с расписанием? Мы всегда на связи.',
  },
  fr: {
    badge: 'ACHAT CONFIRMÉ',
    title: 'Bienvenue au Club des Commandants SimDream !',
    subtitle:
      'Votre parcours de vol Boeing 737 est confirmé. Vos vols inclus sont actifs dès maintenant et vous réservez chacun d’eux quand cela vous convient.',
    orderRefLabel: 'Référence de commande',
    nextStepsTitle: 'Prochaines étapes pour planifier vos vols',
    step1: 'Votre confirmation et votre reçu ont été envoyés par e-mail.',
    step2: 'Planifiez votre première séance directement sur le calendrier ou avec le Dispatch.',
    step3: 'Chaque séance comprend un coaching 1-sur-1 avec un commandant de ligne actif.',
    dashboardButton: 'Accéder à mon espace',
    calendarButton: 'Consulter le calendrier',
    dispatchNotice: 'Besoin d’aide ou d’un créneau sur mesure ? Le Dispatch est à votre écoute.',
  },
  ar: {
    badge: 'تم تأكيد الشراء',
    title: 'أهلاً بكم في نادي طيران SimDream!',
    subtitle:
      'تم تأكيد مسار طيرانكم على بوينغ 737. رحلاتكم المشمولة مفعلة الآن، وتحجزون كل واحدة منها في الوقت الذي يناسبكم.',
    orderRefLabel: 'رقم مرجع الطلب',
    nextStepsTitle: 'الخطوات التالية لخوض التجربة',
    step1: 'أُرسلت تفاصيل الطلب والإيصال إلى بريدكم الإلكتروني.',
    step2: 'يمكنكم حجز الجلسة الأولى عبر التقويم مباشرة أو بالتنسيق مع قسم العمليات.',
    step3: 'تتضمن كل جلسة تدريباً فردياً 1-على-1 مع كابتن خطوط جوية نشط.',
    dashboardButton: 'لوحة التحكم',
    calendarButton: 'فتح تقويم الطيران',
    dispatchNotice: 'هل تحتاجون لمساعدة في الجدولة؟ قسم العمليات في خدمتكم دائماً.',
  },
  es: {
    badge: 'COMPRA CONFIRMADA',
    title: '¡Bienvenido al Club de Vuelo de SimDream!',
    subtitle:
      'Tu programa de vuelos en Boeing 737 está confirmado. Tus sesiones incluidas ya están activas y puedes reservar cada una cuando mejor te convenga.',
    orderRefLabel: 'Referencia del pedido',
    nextStepsTitle: 'Próximos pasos para tomar los mandos',
    step1: 'Tu confirmación y tu recibo se han enviado a tu correo electrónico.',
    step2: 'Programa tu primera sesión de vuelo directamente en el calendario o con Despacho.',
    step3: 'Cada sesión incluye acompañamiento individual 1 a 1 con un comandante de aerolínea en activo.',
    dashboardButton: 'Ir a mi Panel de Vuelo',
    calendarButton: 'Abrir calendario de vuelos',
    dispatchNotice: '¿Necesitas ayuda o una programación a medida? Despacho está a tu disposición.',
  },
  de: {
    badge: 'KAUF BESTÄTIGT',
    title: 'Willkommen im SimDream Flight Club!',
    subtitle:
      'Ihr Boeing 737 Flugprogramm ist bestätigt. Ihre enthaltenen Flüge sind ab sofort aktiv und Sie buchen jeden Flug flexibel nach Ihrem Zeitplan.',
    orderRefLabel: 'Bestellnummer',
    nextStepsTitle: 'Nächste Schritte ins Cockpit',
    step1: 'Ihre Bestätigung und der Zahlungsbeleg wurden an Ihre E-Mail-Adresse gesendet.',
    step2: 'Vereinbaren Sie Ihre erste Flugsession direkt über den Kalender oder über unsere Disposition.',
    step3: 'Jede Session beinhaltet ein 1-zu-1-Coaching mit einem aktiven Verkehrspiloten.',
    dashboardButton: 'Zum Flight Deck',
    calendarButton: 'Flugkalender öffnen',
    dispatchNotice: 'Benötigen Sie individuelle Terminhilfe? Unser Dispatch ist für Sie da.',
  },
};
