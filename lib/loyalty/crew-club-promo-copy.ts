import type { LocalizedRecord } from '@/lib/i18n/languages';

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
      'Every ₪1 flown earns 1 Flight Point — and returning within 90 days doubles your earn (2×). Start with up to 200 bonus points (50 on free sign-up + 50 per social channel), redeem right at checkout (10 pts = ₪1), or stretch points up to ₪800 off Flight Tracks and a ₪100 Wingman Gift Card when a friend flies.',
    offersHighlights: [
      'Up to 200 bonus pts on signup & socials',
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
      'כל ₪1 בטיסה צובר נקודת טיסה אחת, וחזרה תוך 90 יום מכפילה את הצבירה (2×). מתחילים עם עד 200 נקודות בונוס (50 בהרשמה חינם ועוד 50 לכל ערוץ ברשתות), מממשים בקליק בהזמנה (10 נק׳ = ₪1), חוסכים עד ₪800 על מסלולי טיסה, ומקבלים כרטיס מתנה ב-₪100 על כל חבר שטס בהזמנתכם.',
    offersHighlights: [
      'עד 200 נק׳ בונוס בהרשמה ומעקב ברשתות',
      'צבירה כפולה (2×) בחזרה תוך 90 יום',
      'עד ₪800 למסלולי טיסה · כרטיס מתנה ב-₪100 לחבר',
    ],
    offersCta: 'לכל ההטבות במועדון הצוות',
  },
  ru: {
    badge: 'Клуб пилотов SimDream',
    title: 'За каждый ₪1 полёта — 1 полётный балл, и они не сгорают',
    body: 'Возвращение за штурвал в течение 90\u00a0дней удваивает начисление (2×). Добавьте бонусы за регистрацию, соцсети и день рождения, выгоду до ₪800 на абонементы и подарочную карту на ₪100 за каждого приглашённого друга.',
    cta: 'О Клубе пилотов',
    offersTitle: 'Один полёт открывает привилегии, которые не сгорают',
    offersBody:
      'Каждый ₪1 за полёт приносит 1\u00a0полётный балл, а возвращение в течение 90\u00a0дней удваивает начисление (2×). Начните с бонуса до 200\u00a0баллов (50\u00a0за бесплатную регистрацию и по 50\u00a0за подписку в соцсетях), списывайте баллы прямо при записи (10\u00a0б. = ₪1), экономьте до ₪800 на абонементах и получайте подарочную карту на ₪100 за каждого друга.',
    offersHighlights: [
      'До 200\u00a0бонусных баллов за регистрацию и соцсети',
      'Двойные баллы (2×) при возвращении за 90\u00a0дней',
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
      'Chaque ₪1 dépensé en vol rapporte 1 Flight Point, et un nouveau vol sous 90 jours double vos gains (2×). Démarrez avec jusqu’à 200 points bonus (50 à l’inscription gratuite et 50 par réseau suivi), utilisez vos points dès la réservation (10 pts = ₪1), économisez jusqu’à ₪800 sur les parcours de vol ou recevez une carte cadeau Wingman de ₪100 pour chaque proche parrainé.',
    offersHighlights: [
      'Jusqu’à 200 pts bonus (inscription et réseaux)',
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
      'كل ₪1 في رحلتك يمنحك نقطة طيران واحدة، والعودة خلال 90 يوماً تضاعف رصيدك (2×). ابدأ بما يصل إلى 200 نقطة مكافأة (50 عند التسجيل المجاني و50 لكل قناة رسمية)، واستبدل نقاطك مباشرة عند الحجز (10 نقاط = ₪1)، أو وفّر حتى ₪800 على مسارات الطيران واحصل على بطاقة هدية بقيمة ₪100 عند دعوة صديق.',
    offersHighlights: [
      'حتى 200 نقطة مكافأة للتسجيل والمتابعة',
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
      'Cada ₪1 en vuelo suma 1 Flight Point y volver en 90 días duplica tus puntos (2×). Empieza con hasta 200 puntos extra (50 al registrarte gratis y 50 por cada red seguida), canjea directo en la reserva (10 pts = ₪1), ahorra hasta ₪800 en recorridos de vuelo y gana una tarjeta regalo Wingman de ₪100 por cada amigo que vuele.',
    offersHighlights: [
      'Hasta 200 pts extra por registro y redes',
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
      'Jeder geflogene ₪1 bringt 1 Flight Point — und ein Rückflug innerhalb von 90 Tagen verdoppelt Ihre Punkte (2×). Starten Sie kostenlos mit bis zu 200 Bonuspunkten (50 bei Anmeldung und je 50 pro Social-Kanal), lösen Sie direkt bei der Buchung ein (10 Pkt. = ₪1), sparen Sie bis zu ₪800 auf Flugpakete oder erhalten Sie eine ₪100 Wingman-Geschenkkarte für geworbene Freunde.',
    offersHighlights: [
      'Bis zu 200 Bonuspunkte für Anmeldung & Socials',
      '2× Punkte bei Rückkehr innerhalb von 90 Tagen',
      'Bis zu ₪800 auf Flugpakete · ₪100 Freunde-Karte',
    ],
    offersCta: 'Alle Crew-Club-Vorteile entdecken',
  },
};
