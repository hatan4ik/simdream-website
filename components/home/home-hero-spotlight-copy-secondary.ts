import type {
  HeroSpotlightSlideId,
  HeroSpotlightSlideTemplate,
} from './home-hero-spotlight-specs';

export const HERO_SPOTLIGHT_SECONDARY_TEMPLATES: Readonly<
  Record<'fr' | 'ar' | 'es' | 'de', Record<HeroSpotlightSlideId, HeroSpotlightSlideTemplate>>
> = {
  fr: {
    'offers-birthday-salute': {
      tag: 'Statut siège gauche · Jusqu’à {birthdayMax}%',
      headline: 'Ne fêtez pas comme tout le monde — prenez les commandes d’un 737 MAX',
      subline:
        'Mois d’anniversaire ({birthdayMin}%–{birthdayMax}%, {captainMinutes}–{grandMinutes} min) ou en uniforme ({salutePercent}% avec {saluteCode} sur le défi {ultimateMinutes} min).',
      cta: 'Profiter de l’offre',
    },
    'google-reviews': {
      tag: 'Sans expérience requise · {rating} ★ Google',
      headline: 'Jamais touché un manche ? {rating} ★ sur {reviewCount} avis Google vérifiés',
      subline:
        'Un pilote breveté actif vous épaule du décollage au toucher des roues — chez SimDream, même un premier vol se pose en confiance.',
      cta: 'Lire les avis Google',
    },
    'world-trios': {
      tag: 'Maîtrise totale · {worldTrioCount} World Trios',
      headline: 'Votre piste, votre vent de travers, vos mains sur le manche',
      subline:
        'Pilotez {worldTrioCount} itinéraires World Trio parmi 24 000+ aéroports — posez-vous là où seuls quelques commandants sont qualifiés. Premier Trio inclus en {captainMinutes} min.',
      cta: 'Choisir votre itinéraire',
    },
    'world-tour-80': {
      tag: 'Expédition phare · 10 étapes Boeing 737 MAX 8',
      headline: 'Le Tour du monde en 80 jours — Nord ou Sud, gagnez un jour à la ligne de date',
      subline:
        'Bouclez le globe cap à l’est en 10 étapes réelles (Londres–Tokyo–JFK ou Le Cap–Tahiti–Rio) avec un pilote instructeur breveté — ou en Express {grandMinutes} min.',
      cta: 'Découvrir le Tour 80 jours',
    },
    'daytime-special-45': {
      tag: 'Plein gaz immédiat · Dim–Mar {daytimePrice}',
      headline: 'Pas de blabla — plein gaz en 737 MAX en quelques minutes ({daytimeMinutes} min)',
      subline:
        'Dim–Mar, 10:00–18:00 · Deux vrais atterrissages, cockpit mobile, pilote instructeur expérimenté et jusqu’à {guestSeats} proches invités sur les jumpseats.',
      cta: 'Réserver ce créneau',
    },
    'crew-club-loyalty': {
      tag: 'SimDream Crew Club · Cercle des habitués',
      headline: 'Volez comme un habitué, pas comme un touriste — des points qui n’expirent jamais',
      subline:
        '₪1 = {pointsPerIls} point, points doublés ({currencyMultiplier}×) sous {currencyDays} jours et Wingman : {wingmanFriend} pour un proche, carte {wingmanReferrer} pour vous.',
      cta: 'Rejoindre le Crew Club',
    },
    'pro-airline-screening': {
      tag: 'PRO · Zéro improvisation le jour J',
      headline: 'Ne laissez pas votre sim-check au hasard — volez-le avant l’examinateur',
      subline:
        'Travaillez les manœuvres décisives : Raw Data, panne moteur à V1 et ILS 1-à-1 avec des pilotes instructeurs expérimentés · EL AL · Arkia · Ryanair.',
      cta: 'Préparer la sélection PRO',
    },
    'cockpit-blog-story': {
      tag: 'Derrière la porte du cockpit · Blog SimDream',
      headline: 'Qui contrôle vraiment l’avion par mauvais temps ? La réponse des commandants',
      subline:
        'Les commandants SimDream démystifient le rôle réel de l’automatisation — et l’instant précis où le pilote reprend la main.',
      cta: 'Lire le récit',
    },
    'gifts-vouchers': {
      tag: 'Cadeau infaillible · Valable 2–5 ans',
      headline: 'Le cadeau impossible à rater — offrez les commandes d’un Boeing 737 MAX',
      subline:
        'Certificats de vol ({certMin}–{certMax}) ou cartes cadeaux digitales ({giftMin}–{giftMax}) livrés à l’instant, avec {guestSeats} sièges observateurs offerts pour les voir poser l’avion.',
      cta: 'Offrir un vol',
    },
  },
  ar: {
    'offers-birthday-salute': {
      tag: 'امتياز المقعد الأيسر · خصم حتى {birthdayMax}%',
      headline: 'لا تحتفل كالجميع — تولَّ قيادة قمرة 737 MAX بنفسك',
      subline:
        'في شهر ميلادك ({birthdayMin}%–{birthdayMax}% لـ {captainMinutes}–{grandMinutes} دقيقة) أو للخدمة في الزي الرسمي ({salutePercent}% بكود {saluteCode} لتحدي {ultimateMinutes} دقيقة).',
      cta: 'احصل على العرض',
    },
    'google-reviews': {
      tag: 'بلا خبرة مسبقة · {rating} ★ على Google',
      headline: 'لم تمسك مقود طائرة من قبل؟ {rating} ★ من {reviewCount} مراجعة موثقة على Google',
      subline:
        'طيار مدرب متمرس يرافقك من الإقلاع حتى ملامسة المدرج — في SimDream يهبط المبتدئون بثقة كاملة.',
      cta: 'قراءة مراجعات Google',
    },
    'world-trios': {
      tag: 'التحكم بيديك · World Trios · {worldTrioCount} مساراً',
      headline: 'مدرجك أنت، رياحك الجانبية، ويداك على المقود',
      subline:
        'قُد {worldTrioCount} مسار World Trio عبر 24,000+ مطار عالمي — اهبط حيث لا يؤهَّل إلا قلة من القباطنة. أول Trio مشمول في {captainMinutes} دقيقة.',
      cta: 'اختر مسارك الآن',
    },
    'world-tour-80': {
      tag: 'الرحلة الرائدة · 10 مراحل Boeing 737 MAX 8',
      headline: 'حول العالم في 80 يوماً — شمالاً أو جنوباً، اكسب يوماً عند خط التاريخ',
      subline:
        'حلّق شرقاً حول الكرة الأرضية في 10 مراحل حقيقية (لندن–طوكيو–نيويورك أو كيب تاون–تاهيتي–ريو) مع طيار مدرب مرخص — أو في إكسبريس {grandMinutes} دقيقة.',
      cta: 'استكشف رحلة 80 يوماً',
    },
    'daytime-special-45': {
      tag: 'إقلاع فوري · الأحد–الثلاثاء {daytimePrice}',
      headline: 'بلا مقدمات طويلة — دفع كامل في قمرة 737 MAX خلال دقائق ({daytimeMinutes} دقيقة)',
      subline:
        'الأحد–الثلاثاء، 10:00–18:00 · هبوطان حقيقيان، حركة قمرة حية، طيار مدرب مرخص وحتى {guestSeats} أصدقاء يراقبون مجاناً من مقاعد القمرة.',
      cta: 'احجز موعداً نهارياً',
    },
    'crew-club-loyalty': {
      tag: 'SimDream Crew Club · نادي الأعضاء',
      headline: 'حلّق كأحد أهل القمرة لا كسائح — نقاط طيران لا تنتهي صلاحيتها',
      subline:
        '₪1 = {pointsPerIls} نقطة، ضعف النقاط ({currencyMultiplier}×) عند العودة خلال {currencyDays} يوماً، و-Wingman: {wingmanFriend} لصديقك وبطاقة {wingmanReferrer} لك.',
      cta: 'انضم إلى Crew Club',
    },
    'pro-airline-screening': {
      tag: 'PRO · بلا مجال للمفاجآت',
      headline: 'لا تترك اختبار المحاكي للصدفة — تدرّب قبل الجلوس أمام المُمتحِن',
      subline:
        'أتقِن المناورات الحاسمة في الفحص: Raw Data وعطل المحرك عند V1 ومقاربات ILS فردياً مع طيارين مدربين مرخصين · EL AL · Arkia · Ryanair.',
      cta: 'التحضير لاختبارات PRO',
    },
    'cockpit-blog-story': {
      tag: 'خلف باب القمرة · مدونة SimDream',
      headline: 'من يتحكم فعلاً بالطائرة وسط العاصفة؟ إجابة مباشرة من القمرة',
      subline:
        'قباطنة SimDream يكشفون بوضوح متى تقود الأتمتة المسار — وفي أي لحظة تحسم يدا الطيار الهبوط.',
      cta: 'اقرأ القصة الكاملة',
    },
    'gifts-vouchers': {
      tag: 'هدية لا تُخطئ · صالحة 2–5 سنوات',
      headline: 'الهدية التي لا تخيّب — ضعهم في قيادة Boeing 737 MAX حقيقية',
      subline:
        'شهادات طيران ({certMin}–{certMax}) أو بطاقات هدايا رقمية ({giftMin}–{giftMax}) بتسليم فوري، ومع {guestSeats} مقاعد مراقب مجانية لتشاهدهم وهم يهبطون.',
      cta: 'أهدِ رحلة طيران',
    },
  },
  es: {
    'offers-birthday-salute': {
      tag: 'Asiento izquierdo · Hasta {birthdayMax}% dto.',
      headline: 'No lo celebres como todos — toma el mando de un 737 MAX',
      subline:
        'Mes de cumpleaños ({birthdayMin}%–{birthdayMax}% en {captainMinutes}–{grandMinutes} min) o servicio en uniforme ({salutePercent}% con {saluteCode} en el desafío de {ultimateMinutes} min).',
      cta: 'Activar tu oferta',
    },
    'google-reviews': {
      tag: 'Sin experiencia previa · {rating} ★ Google',
      headline: '¿Nunca has tocado unos mandos? {rating} ★ en {reviewCount} reseñas de Google',
      subline:
        'Un piloto instructor con licencia te respalda del despegue al toque — en SimDream aterrizan con seguridad incluso en su primer vuelo.',
      cta: 'Leer reseñas en Google',
    },
    'world-trios': {
      tag: 'Control total · {worldTrioCount} rutas World Trio',
      headline: 'Tu pista, tu viento cruzado y tus manos en los mandos',
      subline:
        'Vuela {worldTrioCount} rutas World Trio entre 24,000+ aeropuertos y aterriza donde solo unos pocos comandantes operan. Primer Trio incluido en {captainMinutes} min.',
      cta: 'Elegir tu ruta',
    },
    'world-tour-80': {
      tag: 'Expedición insignia · 10 etapas Boeing 737 MAX 8',
      headline: 'La Vuelta al Mundo en 80 Días — Norte o Sur, gana un día al cruzar 180°',
      subline:
        'Rodea el planeta rumbo al este en 10 etapas reales (Londres–Tokio–JFK o Ciudad del Cabo–Tahití–Río) con un piloto con licencia — o en Exprés {grandMinutes} min.',
      cta: 'Explorar la Vuelta 80 Días',
    },
    'daytime-special-45': {
      tag: 'Acción directa · Dom–Mar {daytimePrice}',
      headline: 'Sin rodeos — gases a fondo en un 737 MAX en minutos ({daytimeMinutes} min)',
      subline:
        'Dom–Mar, 10:00–18:00 · Dos aterrizajes reales, cabina con movimiento, piloto instructor con licencia y hasta {guestSeats} acompañantes gratis en cabina.',
      cta: 'Reservar turno diurno',
    },
    'crew-club-loyalty': {
      tag: 'SimDream Crew Club · Club de habituales',
      headline: 'Vuela como habitual de cabina, no como turista — puntos sin caducidad',
      subline:
        '₪1 = {pointsPerIls} punto, el doble ({currencyMultiplier}×) si vuelves en {currencyDays} días y Wingman: {wingmanFriend} para un amigo y tarjeta de {wingmanReferrer} para ti.',
      cta: 'Ver ventajas Crew Club',
    },
    'pro-airline-screening': {
      tag: 'PRO · Sin margen de error',
      headline: 'No dejes tu prueba de simulador al azar — vuélala antes del examinador',
      subline:
        'Entrena las maniobras decisivas del tribunal: Raw Data, fallo de motor en V1 e ILS 1 a 1 con pilotos instructores con licencia · EL AL · Arkia · Ryanair.',
      cta: 'Preparar prueba PRO',
    },
    'cockpit-blog-story': {
      tag: 'Tras la puerta de cabina · Blog SimDream',
      headline: '¿Quién manda de verdad en una aproximación con tormenta? Respuesta real',
      subline:
        'Los comandantes de SimDream explican sin mitos qué controla la automatización y el instante exacto en que toman las manos.',
      cta: 'Leer desde cabina',
    },
    'gifts-vouchers': {
      tag: 'Regalo infalible · Válido 2–5 años',
      headline: 'El regalo con el que no puedes fallar — ponlos al mando de un Boeing 737 MAX',
      subline:
        'Certificados de vuelo ({certMin}–{certMax}) o tarjetas digitales ({giftMin}–{giftMax}) al instante, con {guestSeats} asientos de observador gratis para verlos aterrizar.',
      cta: 'Regalar un vuelo',
    },
  },
  de: {
    'offers-birthday-salute': {
      tag: 'Linker Sitz · Bis zu {birthdayMax}% Rabatt',
      headline: 'Feiern Sie nicht wie alle anderen — übernehmen Sie das Kommando einer 737 MAX',
      subline:
        'Im Geburtstagsmonat ({birthdayMin}%–{birthdayMax}% für {captainMinutes}–{grandMinutes} Min.) oder im Dienst ({salutePercent}% mit {saluteCode} auf {ultimateMinutes} Min.).',
      cta: 'Angebot sichern',
    },
    'google-reviews': {
      tag: 'Keine Vorkenntnisse nötig · {rating} ★ Google',
      headline: 'Noch nie am Steuerhorn gesessen? {rating} ★ aus {reviewCount} Google-Bewertungen',
      subline:
        'Ein lizenzierter Pilot sitzt vom Start bis zum Aufsetzen direkt neben Ihnen — bei SimDream landen auch Einsteiger souverän.',
      cta: 'Google-Bewertungen lesen',
    },
    'world-trios': {
      tag: 'Volle Kontrolle · {worldTrioCount} World Trios',
      headline: 'Ihre Piste, Ihr Seitenwind, Ihre Hände am Steuerhorn',
      subline:
        'Fliegen Sie {worldTrioCount} World Trio Routen aus 24.000+ Flughäfen — landen Sie dort, wo nur wenige Kapitäne zugelassen sind. Erstes Trio ab {captainMinutes} Min. inklusive.',
      cta: 'Route wählen',
    },
    'world-tour-80': {
      tag: 'Flaggschiff-Expedition · 10 Boeing 737 MAX 8 Etappen',
      headline: 'In 80 Tagen um die Welt — Nord oder Süd, ein Tag Gewinn an der Datumsgrenze',
      subline:
        'Umrunden Sie den Globus ostwärts in 10 echten Etappen (London–Tokio–JFK oder Kapstadt–Tahiti–Rio) mit lizenziertem Piloten — oder als {grandMinutes}-Min.-Express.',
      cta: '80-Tage-Tour entdecken',
    },
    'daytime-special-45': {
      tag: 'Direkt auf die Bahn · So–Di {daytimePrice}',
      headline: 'Ohne lange Theorie — in wenigen Minuten Vollschub in der 737 MAX ({daytimeMinutes} Min.)',
      subline:
        'So–Di, 10:00–18:00 · Zwei echte Landungen, bewegtes Cockpit, lizenzierter Pilot und bis zu {guestSeats} Freunde kostenlos auf den Jumpseats.',
      cta: 'Tagestermin sichern',
    },
    'crew-club-loyalty': {
      tag: 'SimDream Crew Club · Stammcrew-Vorteile',
      headline: 'Fliegen Sie wie ein Stammgast, nicht wie ein Tourist — Punkte ohne Verfall',
      subline:
        '₪1 = {pointsPerIls} Punkt, doppelte Punkte ({currencyMultiplier}×) binnen {currencyDays} Tagen und Wingman: {wingmanFriend} für Freunde, {wingmanReferrer} Karte für Sie.',
      cta: 'Crew Club entdecken',
    },
    'pro-airline-screening': {
      tag: 'PRO · Nichts dem Zufall überlassen',
      headline: 'Überlassen Sie Ihren Airline-Sim-Check nicht dem Zufall — fliegen Sie ihn vorab',
      subline:
        'Trainieren Sie genau die Prüfmanöver, an denen Bewerber scheitern: Raw Data, V1-Ausfall und ILS 1:1 mit lizenzierten Piloten · EL AL · Arkia · Ryanair.',
      cta: 'PRO-Vorbereitung starten',
    },
    'cockpit-blog-story': {
      tag: 'Hinter der Cockpittür · SimDream Blog',
      headline: 'Wer hat beim Sturmanflug wirklich die Kontrolle? Echte Kapitäne antworten',
      subline:
        'SimDream Kapitäne erklären sachlich, was die Automatik übernimmt — und ab welcher Sekunde Pilotenhand entscheidet.',
      cta: 'Beitrag lesen',
    },
    'gifts-vouchers': {
      tag: 'Treffsicheres Geschenk · 2–5 Jahre gültig',
      headline: 'Das Geschenk, mit dem Sie nicht danebenliegen — am Steuer einer Boeing 737 MAX',
      subline:
        'Sofort gelieferte Flug-Geschenkzertifikate ({certMin}–{certMax}) oder digitale Geschenkkarten ({giftMin}–{giftMax}) — inklusive {guestSeats} Gratis-Jumpseats, um live zuzusehen.',
      cta: 'Flug verschenken',
    },
  },
};
