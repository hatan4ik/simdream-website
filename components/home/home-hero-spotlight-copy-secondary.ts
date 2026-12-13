import type {
  HeroSpotlightSlideId,
  HeroSpotlightSlideTemplate,
} from './home-hero-spotlight-specs';

export const HERO_SPOTLIGHT_SECONDARY_TEMPLATES: Readonly<
  Record<'fr' | 'ar' | 'es' | 'de', Record<HeroSpotlightSlideId, HeroSpotlightSlideTemplate>>
> = {
  fr: {
    'offers-birthday-salute': {
      tag: 'Jusqu’à {birthdayMax}% de remise',
      headline: 'Mois d’anniversaire ou en uniforme ? Prenez le siège du commandant à prix réduit',
      subline:
        '{birthdayMin}%–{birthdayMax}% pendant votre mois d’anniversaire ({captainMinutes}–{grandMinutes} min), ou {salutePercent}% avec {saluteCode} sur le Défi des Commandants {ultimateMinutes} min.',
      cta: 'Profiter de l’offre',
    },
    'google-reviews': {
      tag: 'Noté {rating} ★ sur Google',
      headline: 'Des milliers de vols à Tel-Aviv — noté {rating} ★ sur {reviewCount} avis Google',
      subline: 'Premiers vols, familles et pilotes de ligne actifs — des séances cinq étoiles au cockpit SimDream.',
      cta: 'Lire les avis Google',
    },
    'world-trios': {
      tag: 'World Trios · {worldTrioCount} itinéraires',
      headline: 'Atterrissez à Saint-Martin, Innsbruck et Kai Tak — en un seul vol',
      subline:
        'Choisissez parmi {worldTrioCount} itinéraires World Trio et 24,000+ aéroports dans le monde. Un Trio est inclus dès {captainMinutes} min.',
      cta: 'Explorer les World Trios',
    },
    'daytime-special-45': {
      tag: 'Offre en journée · Dim–Mar',
      headline: 'Une pause en semaine aux commandes du 737 MAX — {daytimeMinutes} min pour {daytimePrice}',
      subline:
        'Dim–Mar, 10:00–18:00 · Briefing, deux atterrissages, commandant actif et jusqu’à {guestSeats} sièges observateurs offerts.',
      cta: 'Choisir un créneau',
    },
    'crew-club-loyalty': {
      tag: 'SimDream Crew Club',
      headline: 'Chaque vol prépare le suivant — des Flight Points qui n’expirent jamais',
      subline:
        '₪1 = {pointsPerIls} point, points doublés ({currencyMultiplier}×) sous {currencyDays} jours et parrainage Wingman : {wingmanFriend} pour un proche, carte {wingmanReferrer} pour vous.',
      cta: 'Découvrir le Crew Club',
    },
    'pro-airline-screening': {
      tag: 'PRO · Prépa sélection compagnies',
      headline: 'Volez le profil d’évaluation avant de faire face à l’examinateur',
      subline:
        'Raw Data, panne moteur à V1 et approches ILS 1-à-1 avec des commandants actifs · EL AL · Arkia · Ryanair.',
      cta: 'Découvrir le programme PRO',
    },
    'cockpit-blog-story': {
      tag: 'Journal du cockpit · Blog SimDream',
      headline: 'Le pilote automatique atterrit-il vraiment seul ? La réponse du cockpit',
      subline:
        'Les commandants SimDream expliquent quand l’automatisation tient l’axe — et quand le pilote reprend les commandes.',
      cta: 'Lire l’article',
    },
    'gifts-vouchers': {
      tag: 'Vol cadeau · Sans expiration',
      headline: 'Offrez le siège du commandant d’un vrai Boeing 737 MAX',
      subline:
        'Certificats cadeaux de vol ou cartes cadeaux digitales ({giftMin}–{giftMax}) livrés à l’instant, jusqu’à {guestSeats} invités offerts.',
      cta: 'Offrir un vol',
    },
  },
  ar: {
    'offers-birthday-salute': {
      tag: 'خصم حتى {birthdayMax}%',
      headline: 'شهر ميلادك أو الخدمة في قوات الأمن؟ اجلس في مقعد القبطان بسعر مميز',
      subline:
        'خصم {birthdayMin}%–{birthdayMax}% في شهر ميلادك ({captainMinutes}–{grandMinutes} دقيقة)، أو {salutePercent}% بكود {saluteCode} على تحدي القباطنة {ultimateMinutes} دقيقة.',
      cta: 'استفد من العرض',
    },
    'google-reviews': {
      tag: 'تقييم {rating} ★ على Google',
      headline: 'آلاف الرحلات في تل أبيب — تقييم {rating} ★ من {reviewCount} مراجعة موثقة على Google',
      subline: 'من الإقلاع الأول في حياتك وحتى طياري الخطوط الجوية — جلسات قمرة بخمس نجوم في SimDream.',
      cta: 'قراءة مراجعات Google',
    },
    'world-trios': {
      tag: 'World Trios · {worldTrioCount} مساراً عالمياً',
      headline: 'اهبط في سانت مارتن وإنسبروك وكاي تاك — في رحلة واحدة',
      subline:
        'اختر من {worldTrioCount} مسار World Trio عبر 24,000+ مطار حول العالم. مسار Trio أول مشمول في كل رحلة {captainMinutes} دقيقة.',
      cta: 'استكشف مسارات World Trio',
    },
    'daytime-special-45': {
      tag: 'عرض الظهيرة · الأحد–الثلاثاء',
      headline: 'انطلق في وسط الأسبوع داخل قمرة 737 MAX — {daytimeMinutes} دقيقة بسعر {daytimePrice}',
      subline:
        'الأحد–الثلاثاء، 10:00–18:00 · إحاطة قبل الإقلاع، هبوطان كاملان، قبطان نشط وحتى {guestSeats} مقاعد مراقب مجانية.',
      cta: 'احجز موعداً نهارياً',
    },
    'crew-club-loyalty': {
      tag: 'SimDream Crew Club',
      headline: 'كل رحلة تبني رحلتك التالية — نقاط طيران لا تنتهي صلاحيتها أبداً',
      subline:
        '₪1 = {pointsPerIls} نقطة طيران، ضعف النقاط ({currencyMultiplier}×) عند العودة خلال {currencyDays} يوماً، ومكافأة Wingman: {wingmanFriend} لصديقك وبطاقة {wingmanReferrer} لك.',
      cta: 'مزايا Crew Club',
    },
    'pro-airline-screening': {
      tag: 'PRO · تحضير اختبارات الطيران',
      headline: 'تدرّب على مسار الاختبار قبل أن تجلس أمام المُمتحِن',
      subline: 'Raw Data، عطل محرك عند V1 ومقاربات ILS فردياً مع قباطنة نشطين · EL AL · Arkia · Ryanair.',
      cta: 'مسارات تدريب PRO',
    },
    'cockpit-blog-story': {
      tag: 'من قمرة القيادة · مدونة SimDream',
      headline: 'هل يهبط الطيار الآلي وحده فعلاً؟ إجابة من داخل القمرة',
      subline: 'قباطنة SimDream يشرحون متى توجّه الأتمتة المسار — ومتى تحسم يدا الطيار الهبوط.',
      cta: 'قراءة المقال',
    },
    'gifts-vouchers': {
      tag: 'هدية طيران · بلا انتهاء صلاحية',
      headline: 'أهدِ مقعد القبطان في قمرة Boeing 737 MAX حقيقية',
      subline:
        'شهادة طيران شخصية أو بطاقة هدية رقمية ({giftMin}–{giftMax}) بتسليم فوري، ومع حتى {guestSeats} مرافقين في القمرة مجاناً.',
      cta: 'أهدِ رحلة طيران',
    },
  },
  es: {
    'offers-birthday-salute': {
      tag: 'Hasta {birthdayMax}% dto.',
      headline: '¿Mes de cumpleaños o servicio en uniforme? Toma el asiento del comandante por menos',
      subline:
        '{birthdayMin}%–{birthdayMax}% de descuento en tu mes de cumpleaños ({captainMinutes}–{grandMinutes} min), o {salutePercent}% con {saluteCode} en el Desafío de Comandantes de {ultimateMinutes} min.',
      cta: 'Ver tu oferta',
    },
    'google-reviews': {
      tag: '{rating} ★ en Google',
      headline: 'Miles de vuelos en Tel Aviv — {rating} ★ en {reviewCount} reseñas de Google',
      subline: 'Primeros vuelos, familias y pilotos de aerolínea en activo — sesiones cinco estrellas en SimDream.',
      cta: 'Leer reseñas en Google',
    },
    'world-trios': {
      tag: 'World Trios · {worldTrioCount} rutas',
      headline: 'Aterriza en San Martín, Innsbruck y Kai Tak — en un solo vuelo',
      subline:
        'Elige entre {worldTrioCount} rutas World Trio y 24,000+ aeropuertos en todo el mundo. Un Trio incluido en cada vuelo de {captainMinutes} min.',
      cta: 'Explorar World Trios',
    },
    'daytime-special-45': {
      tag: 'Especial diurno · Dom–Mar',
      headline: 'Escápate entre semana a la cabina del 737 MAX — {daytimeMinutes} min por {daytimePrice}',
      subline:
        'Dom–Mar, 10:00–18:00 · Briefing, dos aterrizajes, comandante en activo y hasta {guestSeats} asientos de observador gratis.',
      cta: 'Reservar turno diurno',
    },
    'crew-club-loyalty': {
      tag: 'SimDream Crew Club',
      headline: 'Cada vuelo te acerca al siguiente — Flight Points que nunca caducan',
      subline:
        '₪1 = {pointsPerIls} punto, el doble ({currencyMultiplier}×) si vuelves en {currencyDays} días y Wingman: {wingmanFriend} para un amigo y tarjeta de {wingmanReferrer} para ti.',
      cta: 'Explorar Crew Club',
    },
    'pro-airline-screening': {
      tag: 'PRO · Preparación de selección',
      headline: 'Vuela el perfil de evaluación antes de sentarte frente al examinador',
      subline: 'Raw Data, fallo de motor en V1 e ILS 1 a 1 con comandantes en activo · EL AL · Arkia · Ryanair.',
      cta: 'Ver formación PRO',
    },
    'cockpit-blog-story': {
      tag: 'Desde la cabina · Blog SimDream',
      headline: '¿Aterriza solo el piloto automático? Respuesta desde la cabina',
      subline:
        'Los comandantes de SimDream explican cuándo guía la automatización — y cuándo deciden las manos del piloto.',
      cta: 'Leer el artículo',
    },
    'gifts-vouchers': {
      tag: 'Regala un vuelo · Sin caducidad',
      headline: 'Regala el asiento del comandante en un Boeing 737 MAX real',
      subline:
        'Certificados regalo de vuelo o tarjetas regalo digitales ({giftMin}–{giftMax}) con entrega inmediata y hasta {guestSeats} acompañantes gratis.',
      cta: 'Regalar un vuelo',
    },
  },
  de: {
    'offers-birthday-salute': {
      tag: 'Bis zu {birthdayMax}% Rabatt',
      headline: 'Geburtstagsmonat oder im Sicherheitsdienst? Nehmen Sie günstiger im Kapitänssitz Platz',
      subline:
        '{birthdayMin}%–{birthdayMax}% im Geburtstagsmonat ({captainMinutes}–{grandMinutes} Min.) oder {salutePercent}% mit {saluteCode} auf die {ultimateMinutes}-Min. Captains’ Challenge.',
      cta: 'Angebot sichern',
    },
    'google-reviews': {
      tag: '{rating} ★ auf Google',
      headline: 'Tausende Flüge in Tel Aviv — {rating} ★ aus {reviewCount} Google-Bewertungen',
      subline: 'Vom ersten Start bis zum aktiven Linienpiloten — Fünf-Sterne-Sessions im Cockpit von SimDream.',
      cta: 'Google-Bewertungen lesen',
    },
    'world-trios': {
      tag: 'World Trios · {worldTrioCount} Routen',
      headline: 'Landen Sie in St. Maarten, Innsbruck und Kai Tak — in einem Flug',
      subline:
        'Wählen Sie aus {worldTrioCount} World Trio Routen und 24,000+ Flughäfen weltweit. Ein Trio ist in jedem {captainMinutes}-Min.-Flug enthalten.',
      cta: 'World Trios entdecken',
    },
    'daytime-special-45': {
      tag: 'Mittagsspecial · So–Di',
      headline: 'Mitten in der Woche ins 737 MAX Cockpit — {daytimeMinutes} Min. für {daytimePrice}',
      subline:
        'So–Di, 10:00–18:00 · Briefing, zwei Landungen, aktiver Kapitän und bis zu {guestSeats} kostenlose Jumpseats.',
      cta: 'Tagestermin wählen',
    },
    'crew-club-loyalty': {
      tag: 'SimDream Crew Club',
      headline: 'Jeder Flug baut den nächsten auf — Flight Points ohne Verfall',
      subline:
        '₪1 = {pointsPerIls} Punkt, doppelte Punkte ({currencyMultiplier}×) binnen {currencyDays} Tagen und Wingman: {wingmanFriend} für Freunde, {wingmanReferrer} Geschenkkarte für Sie.',
      cta: 'Crew Club entdecken',
    },
    'pro-airline-screening': {
      tag: 'PRO · Airline-Screening-Prep',
      headline: 'Fliegen Sie das Prüfprofil, bevor Sie dem Assessor gegenübersitzen',
      subline: 'Raw Data, V1-Triebwerksausfall und ILS im 1:1 mit aktiven Kapitänen · EL AL · Arkia · Ryanair.',
      cta: 'PRO-Training entdecken',
    },
    'cockpit-blog-story': {
      tag: 'Aus dem Cockpit · SimDream Blog',
      headline: 'Landet der Autopilot wirklich allein? Antwort aus der 737 MAX',
      subline: 'SimDream Kapitäne erklären, wann die Automatik führt — und wann die Hände des Piloten übernehmen.',
      cta: 'Artikel lesen',
    },
    'gifts-vouchers': {
      tag: 'Fluggeschenk · Ohne Verfall',
      headline: 'Verschenken Sie den Kapitänssitz in einer echten Boeing 737 MAX',
      subline:
        'Flug-Geschenkzertifikate oder digitale Geschenkkarten ({giftMin}–{giftMax}) mit Sofortversand und bis zu {guestSeats} Gratis-Gästen.',
      cta: 'Flug verschenken',
    },
  },
};
