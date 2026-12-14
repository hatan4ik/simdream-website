import type { LocalizedRecord, SupportedLanguage } from '@/lib/i18n/languages';

export interface CrewClubPromoCopy {
  badge: string;
  /** Compact headline for Home (`HomeHero` above-the-fold callout). */
  title: string;
  body: string;
  cta: string;
  /** Benefit-led headline, pitch, 3 scannable chips & CTA for `/offers` (`CrewClubBanner`). */
  offersTitle: string;
  offersBody: string;
  offersHighlights: readonly [string, string, string];
  offersCta: string;
}

/**
 * Compact 7-language promotional copy for Home (`HomeHero` Crew Club callout) and `/offers`
 * (`CrewClubBanner`). Kept lean so neither page loads the full `/crew-club` copy bundle.
 */
export const CREW_CLUB_PROMO_COPY: LocalizedRecord<CrewClubPromoCopy> = {
  en: {
    badge: 'SimDream Crew Club',
    title: 'Every ₪1 flown earns 1 Flight Point — and points never expire',
    body: 'Earn 2× points when you return within 90 days, claim signup, social & birthday bonuses, save up to ₪800 on Flight Tracks, or invite a friend for a ₪100 Wingman Gift Card.',
    cta: 'Explore Crew Club',
    offersTitle: 'Fly once, unlock rewards that never expire',
    offersBody:
      'Every ₪1 flown earns 1 Flight Point — and returning within 90 days doubles your earn (2×). Join free for 50 welcome points and a complimentary Extra Jumpseat (₪90 value), redeem right at checkout (10 pts = ₪1), or stretch points up to ₪800 off Flight Tracks and a ₪100 Wingman Gift Card when a friend flies.',
    offersHighlights: [
      '50 pts + Free Extra Jumpseat on signup',
      '2× points when you fly again within 90 days',
      'Up to ₪800 off Flight Tracks · ₪100 Wingman card',
    ],
    offersCta: 'Explore Crew Club benefits',
  },
  he: {
    badge: 'מועדון הצוות • SimDream Crew Club',
    title: 'כל ₪1 בטיסה צובר נקודת טיסה אחת — והנקודות לא פגות לעולם',
    body: 'צבירה כפולה (2×) בחזרה תוך 90 יום, בונוסי הצטרפות, מעקב ברשתות ויום הולדת, עד ₪800 הנחה על מסלולי טיסה, וכרטיס מתנה ב-₪100 כשחבר טס בהזמנתכם.',
    cta: 'למועדון הצוות',
    offersTitle: 'טסים היום, מרוויחים כבר בטיסה הבאה — ללא תאריך תפוגה',
    offersBody:
      'כל ₪1 בטיסה צובר נקודת טיסה אחת, וחזרה תוך 90 יום מכפילה את הצבירה (2×). בהצטרפות חינם מקבלים 50 נקודות טיסה ומושב משקיף נוסף חינם (שווי ₪90), מממשים בקליק בהזמנה (10 נק׳ = ₪1), חוסכים עד ₪800 על מסלולי טיסה, ומקבלים כרטיס מתנה ב-₪100 על כל חבר שטס בהזמנתכם.',
    offersHighlights: [
      '50 נק׳ ומושב משקיף נוסף חינם בהצטרפות',
      'צבירה כפולה (2×) בחזרה תוך 90 יום',
      'עד ₪800 למסלולי טיסה · כרטיס מתנה ב-₪100 לחבר',
    ],
    offersCta: 'לכל ההטבות במועדון הצוות',
  },
  ru: {
    badge: 'Клуб пилотов • SimDream Crew Club',
    title: 'Каждый ₪1 за полёт приносит 1 балл полёта — и баллы никогда не сгорают',
    body: 'Возвращайтесь в течение 90 дней за двойным начислением (2×), получайте бонусы за регистрацию, соцсети и день рождения, экономьте до ₪800 на абонементах или пригласите друга за подарочную карту на ₪100.',
    cta: 'Узнать о Клубе пилотов',
    offersTitle: 'Летайте сейчас — копите бессрочные баллы на следующие полёты',
    offersBody:
      'Каждый ₪1 приносит 1 балл полёта, а повторный полёт в течение 90 дней удваивает начисление (2×). При бесплатной регистрации вы получаете 50 приветственных баллов и бесплатное доп. кресло в кабине (₪90), можете оплачивать бронирование баллами (10 б. = ₪1), экономить до ₪800 на абонементах и получать подарочную карту на ₪100 за каждого приглашённого друга.',
    offersHighlights: [
      '50 б. и доп. кресло в кабине (₪90) при регистрации',
      'Двойные баллы (2×) при возврате за 90 дней',
      'До ₪800 на абонементы · карта на ₪100 за друга',
    ],
    offersCta: 'Все привилегии Клуба пилотов',
  },
  fr: {
    badge: 'SimDream Crew Club',
    title: 'Chaque ₪1 dépensé en vol rapporte 1 Flight Point — sans jamais expirer',
    body: 'Doublez vos points (2×) en réservant un nouveau vol sous 90 jours, cumulez les bonus d’inscription, réseaux sociaux et anniversaire, économisez jusqu’à ₪800 sur les parcours de vol ou parrainez un proche pour une carte cadeau Wingman de ₪100.',
    cta: 'Découvrir le Crew Club',
    offersTitle: 'Volez aujourd’hui, cumulez des récompenses qui n’expirent jamais',
    offersBody:
      'Chaque ₪1 dépensé en vol rapporte 1 Flight Point, et un nouveau vol sous 90 jours double vos gains (2×). L’inscription gratuite inclut 50 points de bienvenue et un siège observateur offert (valeur ₪90) : utilisez vos points dès la réservation (10 pts = ₪1), économisez jusqu’à ₪800 sur les parcours de vol ou recevez une carte cadeau Wingman de ₪100 pour chaque proche parrainé.',
    offersHighlights: [
      '50 pts et siège observateur offert à l’inscription',
      'Points doublés (2×) si vous revolez sous 90 jours',
      'Jusqu’à ₪800 sur les parcours · carte ₪100 parrainage',
    ],
    offersCta: 'Découvrir tous les avantages',
  },
  ar: {
    badge: 'نادي الطاقم • SimDream Crew Club',
    title: 'كل ₪1 في رحلتك يمنحك نقطة طيران واحدة — والنقاط لا تنتهي صلاحيتها أبداً',
    body: 'اكسب ضعف النقاط (2×) عند العودة خلال 90 يوماً، واحصل على مكافآت التسجيل والمتابعة وعيد الميلاد، ووفّر حتى ₪800 على مسارات الطيران، أو ادعُ صديقاً لبطاقة هدية Wingman بقيمة ₪100.',
    cta: 'استكشف نادي الطاقم',
    offersTitle: 'حلّق اليوم واجمع مكافآت لا تنتهي صلاحيتها أبداً',
    offersBody:
      'كل ₪1 في رحلتك يمنحك نقطة طيران واحدة، والعودة خلال 90 يوماً تضاعف رصيدك (2×). سجّل مجاناً لتحصل على 50 نقطة ترحيبية ومقعد مراقب إضافي مجاني (بقيمة ₪90)، واستبدل نقاطك مباشرة عند الحجز (10 نقاط = ₪1)، أو وفّر حتى ₪800 على مسارات الطيران واحصل على بطاقة هدية بقيمة ₪100 عند دعوة صديق.',
    offersHighlights: [
      '50 نقطة ومقعد مراقب مجاني عند التسجيل',
      'ضعف النقاط (2×) عند العودة خلال 90 يوماً',
      'وفر حتى ₪800 على المسارات · بطاقة ₪100 لدعوة صديق',
    ],
    offersCta: 'استكشف جميع مزايا نادي الطاقم',
  },
  es: {
    badge: 'SimDream Crew Club',
    title: 'Cada ₪1 en vuelo suma 1 Flight Point — y tus puntos nunca caducan',
    body: 'Suma el doble (2×) al volver en 90 días, desbloquea bonos de registro, redes y cumpleaños, ahorra hasta ₪800 en recorridos de vuelo o invita a un amigo por una tarjeta regalo Wingman de ₪100.',
    cta: 'Explorar Crew Club',
    offersTitle: 'Vuela hoy y acumula recompensas que nunca caducan',
    offersBody:
      'Cada ₪1 en vuelo suma 1 Flight Point y volver en 90 días duplica tus puntos (2×). Al registrarte gratis recibes 50 puntos de bienvenida y un asiento observador adicional sin coste (valor ₪90), canjeas directo en la reserva (10 pts = ₪1), ahorras hasta ₪800 en recorridos de vuelo y ganas una tarjeta regalo Wingman de ₪100 por cada amigo que vuele.',
    offersHighlights: [
      '50 pts y asiento observador gratis al registrarte',
      '2× puntos al volver a volar en 90 días',
      'Hasta ₪800 en recorridos · tarjeta de ₪100 por amigo',
    ],
    offersCta: 'Ver todas las ventajas del Crew Club',
  },
  de: {
    badge: 'SimDream Crew Club',
    title: 'Jeder geflogene ₪1 bringt 1 Flight Point — dauerhaft ohne Verfall',
    body: 'Sammeln Sie 2× Punkte bei Rückkehr innerhalb von 90 Tagen, sichern Sie sich Anmelde-, Social- und Geburtstagsboni, sparen Sie bis zu ₪800 auf Flugpakete oder werben Sie Freunde für eine ₪100 Wingman-Geschenkkarte.',
    cta: 'Zum Crew Club',
    offersTitle: 'Einmal fliegen, dauerhaft Prämien ohne Verfall sichern',
    offersBody:
      'Jeder geflogene ₪1 bringt 1 Flight Point — und ein Rückflug innerhalb von 90 Tagen verdoppelt Ihre Punkte (2×). Starten Sie kostenlos mit 50 Willkommenspunkten und einem kostenlosen zusätzlichen Jumpseat (₪90 Wert), lösen Sie direkt bei der Buchung ein (10 Pkt. = ₪1), sparen Sie bis zu ₪800 auf Flugpakete oder erhalten Sie eine ₪100 Wingman-Geschenkkarte für geworbene Freunde.',
    offersHighlights: [
      '50 Pkt. und Gratis-Jumpseat bei Anmeldung',
      '2× Punkte bei Rückkehr innerhalb von 90 Tagen',
      'Bis zu ₪800 auf Flugpakete · ₪100 Freunde-Karte',
    ],
    offersCta: 'Alle Crew-Club-Vorteile entdecken',
  },
};

export function getCrewClubPromoCopy(language: SupportedLanguage): CrewClubPromoCopy {
  return CREW_CLUB_PROMO_COPY[language] || CREW_CLUB_PROMO_COPY.en;
}
