import type { LocalizedRecord, SupportedLanguage } from '@/lib/i18n/languages';

export interface CrewClubPromoCopy {
  badge: string;
  title: string;
  body: string;
  cta: string;
}

/**
 * Compact 7-language promotional copy for Home (`HomeHero` Crew Club callout) and `/offers`
 * (`CrewClubBanner`). Kept lean so neither page loads the full `/crew-club` copy bundle.
 */
export const CREW_CLUB_PROMO_COPY: LocalizedRecord<CrewClubPromoCopy> = {
  en: {
    badge: 'SimDream Crew Club',
    title: 'Every ₪1 flown earns 1 Flight Point — and points never expire',
    body: 'Earn 2× points when you return within 90 days, unlock signup, social & birthday bonuses, save up to ₪800 on Flight Tracks, or invite a friend for a ₪100 Wingman Gift Card.',
    cta: 'Explore Crew Club',
  },
  he: {
    badge: 'מועדון הצוות • SimDream Crew Club',
    title: 'כל ₪1 בטיסה צובר נקודת טיסה אחת — והנקודות לא פגות לעולם',
    body: 'צבירה כפולה (2×) בחזרה בתוך 90 יום, בונוסי הצטרפות, רשתות ויום הולדת, עד ₪800 הנחה על מסלולי טיסה, או הזמנת חבר לכרטיס מתנה Wingman ב-₪100.',
    cta: 'למועדון הצוות',
  },
  ru: {
    badge: 'Клуб пилотов • SimDream Crew Club',
    title: 'Каждый ₪1 за полёт приносит 1 Flight Point — и баллы никогда не сгорают',
    body: 'Возвращайтесь в течение 90 дней за 2× начислением, получайте бонусы за регистрацию, соцсети и день рождения, экономьте до ₪800 на полётных треках или приглашайте друга за карту Wingman на ₪100.',
    cta: 'Узнать о Клубе пилотов',
  },
  fr: {
    badge: 'SimDream Crew Club',
    title: 'Chaque ₪1 volé rapporte 1 Flight Point — et vos points n’expirent jamais',
    body: 'Doublez vos points (2×) en revolant sous 90 jours, cumulez les bonus d’inscription, réseaux sociaux et anniversaire, économisez jusqu’à ₪800 sur les parcours de vol ou parrainez un ami pour une carte cadeau Wingman de ₪100.',
    cta: 'Découvrir le Crew Club',
  },
  ar: {
    badge: 'نادي الطاقم • SimDream Crew Club',
    title: 'كل ₪1 في رحلتك يمنحك نقطة طيران واحدة — والنقاط لا تنتهي صلاحيتها أبداً',
    body: 'اكسب 2× نقاط عند العودة خلال 90 يوماً، واحصل على مكافآت التسجيل والمتابعة وعيد الميلاد، ووفّر حتى ₪800 على مسارات الطيران، أو ادعُ صديقاً لبطاقة هدية Wingman بقيمة ₪100.',
    cta: 'استكشف نادي الطاقم',
  },
  es: {
    badge: 'SimDream Crew Club',
    title: 'Cada ₪1 volado suma 1 Flight Point — y tus puntos nunca caducan',
    body: 'Suma el doble (2×) al volver en 90 días, desbloquea bonos de registro, redes y cumpleaños, ahorra hasta ₪800 en recorridos de vuelo o invita a un amigo por una tarjeta regalo Wingman de ₪100.',
    cta: 'Explorar Crew Club',
  },
  de: {
    badge: 'SimDream Crew Club',
    title: 'Jeder geflogene ₪1 bringt 1 Flight Point — dauerhaft ohne Verfall',
    body: 'Sammeln Sie 2× Punkte bei Rückkehr innerhalb von 90 Tagen, sichern Sie sich Anmelde-, Social- & Geburtstagsboni, sparen Sie bis zu ₪800 auf Flugpakete oder werben Sie Freunde für eine ₪100 Wingman-Geschenkkarte.',
    cta: 'Zum Crew Club',
  },
};

export function getCrewClubPromoCopy(language: SupportedLanguage): CrewClubPromoCopy {
  return CREW_CLUB_PROMO_COPY[language] || CREW_CLUB_PROMO_COPY.en;
}
