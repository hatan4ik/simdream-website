import type { LocalizedRecord, SupportedLanguage } from '@/lib/i18n/languages';

export interface CrewClubPromoCopy {
  badge: string;
  title: string;
  body: string;
  cta: string;
}

/**
 * Compact 7-language promotional copy for Home (`HomeCrewClubStrip`) and `/offers`
 * (`OffersCrewClubBanner`). Kept lean so neither page loads the full `/crew-club` copy bundle.
 */
export const CREW_CLUB_PROMO_COPY: LocalizedRecord<CrewClubPromoCopy> = {
  en: {
    badge: 'SimDream Crew Club',
    title: 'Every flight minute earns ₪1 in Flight Credits — and they never expire',
    body: 'Fly again within 90 days for 2× credits, climb four Crew Ranks for jumpseat perks and off-peak upgrades, or invite a friend to earn a ₪100 Gift Card.',
    cta: 'Explore Crew Club',
  },
  he: {
    badge: 'מועדון הצוות • SimDream Crew Club',
    title: 'כל דקת טיסה צוברת ₪1 בנקודות טיסה — ללא תאריך תפוגה',
    body: 'טסים שוב בתוך 90 יום ומקבלים צבירה כפולה (2×), מתקדמים בין ארבע דרגות צוות עם מושב משקיף חינם ושדרוגי שעות יום, או מזמינים חבר ומקבלים כרטיס מתנה ב-₪100.',
    cta: 'למועדון הצוות',
  },
  ru: {
    badge: 'Клуб пилотов • SimDream Crew Club',
    title: 'Каждая минута полёта приносит ₪1 в Flight Credits — и баллы не сгорают',
    body: 'Возвращайтесь в кабину в течение 90 дней за 2× начислением, повышайте ранг для бесплатного места наблюдателя и апгрейдов в дневные часы или приглашайте друга за подарочную карту на ₪100.',
    cta: 'Узнать о Клубе пилотов',
  },
  fr: {
    badge: 'SimDream Crew Club',
    title: 'Chaque minute de vol rapporte ₪1 en Flight Credits — sans jamais expirer',
    body: 'Volez à nouveau sous 90 jours pour doubler vos crédits (2×), progressez sur quatre rangs d’équipage avec siège observateur offert et surclassements hors pointe, ou parrainez un ami pour une carte cadeau de ₪100.',
    cta: 'Découvrir le Crew Club',
  },
  ar: {
    badge: 'نادي الطاقم • SimDream Crew Club',
    title: 'كل دقيقة طيران تمنحك ₪1 من رصيد الطيران — من دون انتهاء صلاحية',
    body: 'عُد للطيران خلال 90 يوماً لتحصل على رصيد مضاعف (2×)، وتقدّم عبر أربع رتب طاقم لمزايا مقعد المراقب وترقيات ساعات النهار، أو ادعُ صديقاً لتحصل على بطاقة هدية بقيمة ₪100.',
    cta: 'استكشف نادي الطاقم',
  },
  es: {
    badge: 'SimDream Crew Club',
    title: 'Cada minuto de vuelo suma ₪1 en Flight Credits — y nunca caducan',
    body: 'Vuelve a volar en 90 días para ganar el doble (2×), asciende por cuatro rangos de tripulación con asiento de observador y mejoras en horario valle, o invita a un amigo y recibe una tarjeta regalo de ₪100.',
    cta: 'Explorar Crew Club',
  },
  de: {
    badge: 'SimDream Crew Club',
    title: 'Jede Flugminute bringt ₪1 in Flight Credits — dauerhaft ohne Verfall',
    body: 'Fliegen Sie innerhalb von 90 Tagen erneut für 2× Credits, steigen Sie in vier Crew-Rängen für Jumpseat-Vorteile und Off-Peak-Upgrades auf oder werben Sie Freunde für eine ₪100 Geschenkkarte.',
    cta: 'Zum Crew Club',
  },
};

export function getCrewClubPromoCopy(language: SupportedLanguage): CrewClubPromoCopy {
  return CREW_CLUB_PROMO_COPY[language] || CREW_CLUB_PROMO_COPY.en;
}
