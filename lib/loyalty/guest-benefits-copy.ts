import type { LocalizedRecord, SupportedLanguage } from '@/lib/i18n/languages';

export type GuestLoyaltyBenefitKind = 'points' | 'vouchers' | 'rank_perks';

export interface GuestBenefitsCopy {
  badge: string;
  title: string;
  /** Must include `{kinds}` placeholder for the detected benefit kinds list. */
  body: string;
  kinds: Record<GuestLoyaltyBenefitKind, string>;
  listSeparator: string;
  listLastSeparator: string;
  signInCta: string;
  signingInLabel: string;
  existingCustomerSignInCta: string;
}

const BENEFIT_KIND_ORDER: readonly GuestLoyaltyBenefitKind[] = ['points', 'vouchers', 'rank_perks'];

export const GUEST_BENEFITS_COPY: LocalizedRecord<GuestBenefitsCopy> = {
  en: {
    badge: 'SimDream Crew Club',
    title: 'You already have Crew Club benefits waiting',
    body: 'We found {kinds} linked to your contact details. Sign in to view your balance and apply them to this booking.',
    kinds: {
      points: 'Flight Points',
      vouchers: 'Flight Vouchers',
      rank_perks: 'Crew Rank perks',
    },
    listSeparator: ', ',
    listLastSeparator: ' and ',
    signInCta: 'Sign in to use benefits',
    signingInLabel: 'Redirecting to sign in…',
    existingCustomerSignInCta: 'Sign in to your Crew Club account',
  },
  he: {
    badge: 'מועדון הצוות — SimDream Crew Club',
    title: 'ממתינות לכם הטבות במועדון הצוות',
    body: 'זיהינו {kinds} המשויכים לפרטים שהזנתם. התחברו לחשבון כדי לצפות ביתרה ולהחיל אותם על ההזמנה.',
    kinds: {
      points: 'נקודות טיסה',
      vouchers: 'שוברי טיסה',
      rank_perks: 'הטבות דרגת צוות',
    },
    listSeparator: ', ',
    listLastSeparator: ' ו',
    signInCta: 'התחברות למימוש הטבות',
    signingInLabel: 'מעביר להתחברות…',
    existingCustomerSignInCta: 'התחברות לחשבון מועדון הצוות שלי',
  },
  ru: {
    badge: 'SimDream Crew Club',
    title: 'В вашем личном кабинете Клуба пилотов уже есть бонусы',
    body: 'По указанным контактам найдены {kinds}. Войдите в личный кабинет, чтобы увидеть баланс и применить их к этому бронированию.',
    kinds: {
      points: 'баллы полёта',
      vouchers: 'ваучеры на полёты',
      rank_perks: 'привилегии ранга экипажа',
    },
    listSeparator: ', ',
    listLastSeparator: ' и ',
    signInCta: 'Войти и применить бонусы',
    signingInLabel: 'Переход ко входу…',
    existingCustomerSignInCta: 'Войти в личный кабинет Клуба пилотов',
  },
  fr: {
    badge: 'SimDream Crew Club',
    title: 'Vous avez déjà des avantages Crew Club disponibles',
    body: 'Nous avons trouvé {kinds} associés à vos coordonnées. Connectez-vous pour consulter votre solde et les appliquer à cette réservation.',
    kinds: {
      points: 'des Flight Points',
      vouchers: 'des bons de vol',
      rank_perks: 'des avantages de rang d’équipage',
    },
    listSeparator: ', ',
    listLastSeparator: ' et ',
    signInCta: 'Se connecter pour utiliser mes avantages',
    signingInLabel: 'Redirection vers la connexion…',
    existingCustomerSignInCta: 'Se connecter à mon compte Crew Club',
  },
  ar: {
    badge: 'نادي الطاقم — SimDream Crew Club',
    title: 'لديك مزايا Crew Club جاهزة في حسابك',
    body: 'وجدنا {kinds} مرتبطة ببيانات الاتصال التي أدخلتها. سجّل الدخول لعرض رصيدك وتطبيقها على هذا الحجز.',
    kinds: {
      points: 'نقاط طيران',
      vouchers: 'قسائم رحلات',
      rank_perks: 'مزايا رتبة الطاقم',
    },
    listSeparator: '، ',
    listLastSeparator: ' و',
    signInCta: 'تسجيل الدخول لاستخدام المزايا',
    signingInLabel: 'جارٍ التحويل لتسجيل الدخول…',
    existingCustomerSignInCta: 'تسجيل الدخول إلى حساب نادي الطاقم',
  },
  es: {
    badge: 'SimDream Crew Club',
    title: 'Ya tienes ventajas de Crew Club disponibles',
    body: 'Hemos encontrado {kinds} vinculados a tus datos de contacto. Inicia sesión para ver tu saldo y aplicarlos a esta reserva.',
    kinds: {
      points: 'Flight Points',
      vouchers: 'bonos de vuelo',
      rank_perks: 'ventajas de rango de tripulación',
    },
    listSeparator: ', ',
    listLastSeparator: ' y ',
    signInCta: 'Iniciar sesión para usar ventajas',
    signingInLabel: 'Redirigiendo al inicio de sesión…',
    existingCustomerSignInCta: 'Iniciar sesión en tu cuenta Crew Club',
  },
  de: {
    badge: 'SimDream Crew Club',
    title: 'In Ihrem Crew-Club-Konto warten bereits Vorteile',
    body: 'Wir haben {kinds} gefunden, die mit Ihren Kontaktdaten verknüpft sind. Melden Sie sich an, um Ihr Guthaben zu sehen und sie auf diese Buchung anzuwenden.',
    kinds: {
      points: 'Flight Points',
      vouchers: 'Flugvoucher',
      rank_perks: 'Crew-Rang-Vorteile',
    },
    listSeparator: ', ',
    listLastSeparator: ' und ',
    signInCta: 'Anmelden und Vorteile nutzen',
    signingInLabel: 'Weiterleitung zur Anmeldung…',
    existingCustomerSignInCta: 'Bei Ihrem Crew-Club-Konto anmelden',
  },
};

export function getGuestBenefitsCopy(language: SupportedLanguage): GuestBenefitsCopy {
  return GUEST_BENEFITS_COPY[language] ?? GUEST_BENEFITS_COPY.en;
}

export function formatGuestBenefitKinds(
  benefitKinds: readonly GuestLoyaltyBenefitKind[],
  copy: GuestBenefitsCopy
): string {
  const unique = BENEFIT_KIND_ORDER.filter((kind) => benefitKinds.includes(kind));
  const labels = unique.map((kind) => copy.kinds[kind]);
  if (labels.length === 0) return '';
  if (labels.length === 1) return labels[0];
  if (labels.length === 2) return `${labels[0]}${copy.listLastSeparator}${labels[1]}`;
  return `${labels.slice(0, -1).join(copy.listSeparator)}${copy.listLastSeparator}${labels[labels.length - 1]}`;
}
