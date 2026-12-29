import type { BlogCtaTarget } from '@/lib/data/blog-categories';
import type { Language } from '@/lib/i18n/translations';

export interface LocalizedBlogCtaText {
  badge: string;
  title: string;
  description: string;
  buttonLabel: string;
}

export const BLOG_CTA_WHATSAPP_LABELS: Record<Language, string> = {
  he: 'לייעוץ ישיר ב-WhatsApp',
  en: 'Direct advice on WhatsApp',
  ru: 'Консультация в WhatsApp',
  fr: 'Conseil direct sur WhatsApp',
  es: 'Asesoría directa por WhatsApp',
  ar: 'استشارة مباشرة عبر WhatsApp',
  de: 'Direkte Beratung per WhatsApp',
};

export const BLOG_CTA_COPY: Record<Language, Record<BlogCtaTarget, LocalizedBlogCtaText>> = {
  he: {
    pro: {
      badge: 'הכשרת טייסים מקצועית',
      title: 'מתכוננים לראיון בחברת תעופה? התאמנו ב-Boeing 737 אמיתי',
      description: 'הדרכה 1 על 1 עם טייסים ומדריכי טיסה בעלי רישיון, תרגול תקלות מנוע V1, גישות מורכבות ו-Raw Data Flying בסימולטור מסחרי מדויק.',
      buttonLabel: 'צפו במסלולי ההכנה PRO',
    },
    experiences: {
      badge: 'אתגרי טיסה בינלאומיים',
      title: 'רוצים לחוות נחיתה בקאי טאק, אינסברוק או פארו?',
      description: 'קחו פיקוד על 70 טון של מטוסי בואינג 737 בלמעלה מ-24,000 שדות תעופה בעולם עם מזג אוויר חי או קיצוני, בליווי טייס ומדריך מנוסה.',
      buttonLabel: 'גלו את נתיבי העולם',
    },
    vouchers: {
      badge: 'מתנת טיסה ב-737 MAX',
      title: 'מחפשים מתנה מיוחדת ליום הולדת, דייט או יום נישואין?',
      description: 'העניקו שובר טיסה אישי (תוקף שנתיים) או גיפט קארד גמיש (תוקף 5 שנים) לתא הטייס של בואינג 737 MAX עם תיאום מועד גמיש.',
      buttonLabel: 'העניקו טיסה במתנה',
    },
    fear_of_flying: {
      badge: 'התמודדות עם חרדת טיסה',
      title: 'רוצים לעלות לטיסה הבאה שלכם ברוגע וביטחון מלא?',
      description: 'קורס ייחודי 1-על-1 בתא הטייס יחד עם טייס מדריך מנוסה: הבנת כל רעש, תנודה ומערכת בטיחות במטוס עד לפירוק החשש.',
      buttonLabel: 'למידע על סדנת פחד טיסה',
    },
    ground_school: {
      badge: 'לימודי קרקע FAA',
      title: 'מתחילים מסלול לרישיון טיס FAA בישראל? בנו בסיס תיאורטי מדויק',
      description: 'מסלולי PPL (60 שעות), IFR (50 שעות) ו-CPL (40 שעות) בתל אביב, אונליין או משולב עם מדריך טיסה מוסמך (CFI / CFII / MEI) וסילבוס מלא.',
      buttonLabel: 'לסילבוס ולמסלולי FAA',
    },
    workshops: {
      badge: 'סדנאות CRM לארגונים',
      title: 'מחפשים סדנת מנהלים וגיבוש צוות בתוך קוקפיט בואינג 737 MAX?',
      description: 'אימון ניהול משאבי צוות (CRM), קבלת החלטות בלחץ ותקשורת מדויקת להנהלות וצוותים בהובלת קברניטי תעופה פעילים בתל אביב.',
      buttonLabel: 'לפרטי סדנאות CRM',
    },
    general_booking: {
      badge: 'חוויית פיקוד מלאה',
      title: 'הגשימו חלום: הטיסו בואינג 737 אמיתי בלב תל אביב',
      description: 'חוויית טיסה סוחפת ומלאה של 60 דקות עם טייס מדריך צמוד. אפס ניסיון קודם נדרש – רק תשוקה להמריא.',
      buttonLabel: 'הזמנת טיסה ביומן',
    },
  },
  en: {
    pro: {
      badge: 'Commercial Pilot Assessment',
      title: 'Preparing for an airline assessment? Train in a 1:1 Boeing 737 MAX simulator',
      description: '1-on-1 coaching with licensed pilot instructors: V1 engine failures, raw-data hand flying, and single-engine ILS approaches.',
      buttonLabel: 'Explore PRO training',
    },
    experiences: {
      badge: 'Global Airport Challenges',
      title: 'Ready to land at Kai Tak, Innsbruck, or Paro?',
      description: 'Take command of a 70-ton Boeing 737 across 24,000+ real-world airports with live or custom extreme weather and personal captain coaching.',
      buttonLabel: 'Explore world routes',
    },
    vouchers: {
      badge: 'Boeing 737 MAX Gift',
      title: 'Looking for a standout birthday or anniversary gift?',
      description: 'Give a Boeing 737 MAX Flight Gift Certificate (valid 2 years) or Digital Gift Card (valid 5 years) with flexible scheduling in Tel Aviv.',
      buttonLabel: 'Gift a Flight',
    },
    fear_of_flying: {
      badge: 'Fear of Flying Coaching',
      title: 'Want to board your next flight calm and confident?',
      description: 'Calm 1-on-1 cockpit coaching and graduated exposure with a licensed pilot instructor: understand every sound, motion, and safety system at your own pace, with optional Licensed CBT Therapist co-lead.',
      buttonLabel: 'Learn about the program',
    },
    ground_school: {
      badge: 'FAA Ground School',
      title: 'Preparing for your FAA Private, Instrument, or Commercial Knowledge Test?',
      description: 'Live ground instruction in Tel Aviv, online, or hybrid: PPL (60 hrs), IFR (50 hrs), and CPL (40 hrs) led by an active FAA CFI / CFII / MEI.',
      buttonLabel: 'View FAA Ground School',
    },
    workshops: {
      badge: 'Corporate Aviation CRM',
      title: 'Looking for executive team training inside a Boeing 737 MAX cockpit?',
      description: 'Crew Resource Management (CRM) workshops led by licensed pilot instructors in Tel Aviv: decision-making under pressure and clear crew communication.',
      buttonLabel: 'Explore CRM Workshops',
    },
    general_booking: {
      badge: 'Captain’s Seat',
      title: 'Fly a full-scale Boeing 737 MAX simulator in Tel Aviv',
      description: 'A 60-minute hands-on session with a licensed pilot instructor beside you. Zero prior flight experience required.',
      buttonLabel: 'Book your flight',
    },
  },
  ru: {
    pro: {
      badge: 'Подготовка пилотов PRO',
      title: 'Готовитесь к отбору в авиакомпанию? Отработайте профиль на Boeing 737 MAX',
      description: 'Индивидуальные тренировки с лицензированными пилотами-инструкторами: отказ двигателя на V1, ручное пилотирование без командных стрелок (Raw Data) и заход ILS на одном двигателе.',
      buttonLabel: 'Программы PRO',
    },
    experiences: {
      badge: 'Знаменитые аэропорты мира',
      title: 'Хотите посадить Boeing 737 в Кай-Таке, Инсбруке или Паро?',
      description: 'Возьмите на себя 70-тонный лайнер в любом из 24 000+ аэропортов мира — при реальной погоде или в шторм, плечом к плечу с лицензированным пилотом-инструктором.',
      buttonLabel: 'Выбрать маршрут',
    },
    vouchers: {
      badge: 'Полёт в подарок',
      title: 'Ищете подарок, который запомнится надолго?',
      description: 'Подарите сертификат на полёт в кабине Boeing 737 MAX (действует 2 года) или цифровую карту с гибким номиналом (действует 5 лет) — дату получатель выберет сам.',
      buttonLabel: 'Подарить полёт',
    },
    fear_of_flying: {
      badge: 'Преодоление аэрофобии',
      title: 'Хотите подниматься на борт спокойнее и увереннее?',
      description: 'Спокойная встреча один на один в кабине с лицензированным пилотом-инструктором: вы разберёте каждый звук самолёта, природу турбулентности и запас прочности систем — в своём темпе, с возможностью пригласить лицензированного специалиста по когнитивно-поведенческой терапии (КПТ).',
      buttonLabel: 'Узнать о программе',
    },
    ground_school: {
      badge: 'Наземная подготовка FAA',
      title: 'Готовитесь к теоретическим экзаменам FAA в Израиле?',
      description: 'Живые занятия в Тель-Авиве, онлайн или в смешанном формате: PPL (60 ч), IFR (50 ч) и CPL (40 ч) с действующим инструктором FAA (CFI / CFII / MEI).',
      buttonLabel: 'Программы FAA',
    },
    workshops: {
      badge: 'Корпоративные тренинги CRM',
      title: 'Управленческий тренинг в настоящей кабине Boeing 737 MAX',
      description: 'Практические программы Crew Resource Management (CRM) в Тель-Авиве под руководством лицензированных пилотов-инструкторов: решения в условиях стресса, ясная коммуникация и слаженность экипажа.',
      buttonLabel: 'О тренингах CRM',
    },
    general_booking: {
      badge: 'В кресле командира',
      title: 'Сядьте за штурвал Boeing 737 MAX в центре Тель-Авива',
      description: '60 минут настоящего полёта рядом с лицензированным пилотом-инструктором. Никакого опыта не нужно.',
      buttonLabel: 'Забронировать полёт',
    },
  },
  fr: {
    pro: {
      badge: 'Préparation Pilotes PRO',
      title: 'Un entretien compagnie à préparer ? Entraînez-vous sur Boeing 737',
      description: 'Coaching individuel avec des pilotes instructeurs expérimentés : pannes moteur V1, pilotage raw data et approches ILS sur un moteur.',
      buttonLabel: 'Découvrir les parcours PRO',
    },
    experiences: {
      badge: 'Défis Aéroports du Monde',
      title: 'Prêt à atterrir à Kai Tak, Innsbruck ou Paro ?',
      description: 'Prenez les commandes d’un Boeing 737 parmi plus de 24 000 aéroports réels avec météo en direct ou extrême et un commandant dédié.',
      buttonLabel: 'Découvrir les routes',
    },
    vouchers: {
      badge: 'Cadeau Boeing 737 MAX',
      title: 'Un cadeau unique pour un anniversaire ou une occasion spéciale ?',
      description: 'Offrez un certificat cadeau de vol (valable 2 ans) ou une carte cadeau numérique Boeing 737 MAX (valable 5 ans) avec réservation flexible à Tel-Aviv.',
      buttonLabel: 'Offrir un vol',
    },
    fear_of_flying: {
      badge: 'Peur de l’avion',
      title: 'Envie d’embarquer sereinement lors de votre prochain vol ?',
      description: 'Accompagnement individuel en cockpit avec un pilote instructeur breveté : comprenez chaque bruit, mouvement et système de sécurité.',
      buttonLabel: 'Découvrir le programme',
    },
    ground_school: {
      badge: 'École au sol FAA',
      title: 'Préparez votre examen théorique FAA (PPL, IFR ou CPL) depuis Israël',
      description: 'Cours en direct à Tel-Aviv, en ligne ou hybrides : PPL (60 h), IFR (50 h) et CPL (40 h) encadrés par un instructeur certifié CFI / CFII / MEI.',
      buttonLabel: 'Voir l’école au sol FAA',
    },
    workshops: {
      badge: 'Ateliers CRM Entreprises',
      title: 'Formez vos équipes dirigeantes dans un cockpit Boeing 737 MAX',
      description: 'Ateliers Crew Resource Management (CRM) animés par des pilotes instructeurs brevetés à Tel-Aviv : prise de décision sous pression et communication d’équipage.',
      buttonLabel: 'Découvrir les ateliers CRM',
    },
    general_booking: {
      badge: 'Aux commandes',
      title: 'Pilotez un véritable cockpit de Boeing 737 à Tel-Aviv',
      description: 'Une session immersive de 60 minutes avec un pilote breveté à vos côtés. Aucune expérience préalable requise.',
      buttonLabel: 'Réserver votre vol',
    },
  },
  es: {
    pro: {
      badge: 'Entrenamiento Profesional PRO',
      title: '¿Preparas una selección de aerolínea? Entrena en Boeing 737',
      description: 'Sesiones 1 a 1 con pilotos instructores con licencia: fallos de motor en V1, vuelo raw data y aproximaciones ILS con un motor.',
      buttonLabel: 'Ver entrenamiento PRO',
    },
    experiences: {
      badge: 'Desafíos en Aeropuertos del Mundo',
      title: '¿Quieres aterrizar en Kai Tak, Innsbruck o Paro?',
      description: 'Toma el mando de un Boeing 737 en más de 24.000 aeropuertos reales con meteorología en vivo o extrema junto a un piloto con licencia.',
      buttonLabel: 'Explorar rutas del mundo',
    },
    vouchers: {
      badge: 'Regalo Boeing 737 MAX',
      title: '¿Buscas un regalo especial de cumpleaños o aniversario?',
      description: 'Regala un certificado de regalo de vuelo (válido 2 años) o una tarjeta regalo digital de Boeing 737 MAX (válida 5 años) con reserva flexible en Tel Aviv.',
      buttonLabel: 'Regalar un vuelo',
    },
    fear_of_flying: {
      badge: 'Miedo a Volar',
      title: '¿Quieres subir a tu próximo vuelo con calma y confianza?',
      description: 'Sesión individual en cabina con un piloto instructor experimentado: comprende cada sonido, vibración y sistema de seguridad.',
      buttonLabel: 'Ver el programa',
    },
    ground_school: {
      badge: 'Escuela de tierra FAA',
      title: '¿Preparas el examen teórico FAA (PPL, IFR o CPL) desde Israel?',
      description: 'Clases en directo en Tel Aviv, online o en formato híbrido: PPL (60 h), IFR (50 h) y CPL (40 h) con instructor certificado CFI / CFII / MEI.',
      buttonLabel: 'Ver programas FAA',
    },
    workshops: {
      badge: 'Talleres CRM Corporativos',
      title: '¿Buscas formación directiva dentro de una cabina Boeing 737 MAX?',
      description: 'Talleres de Crew Resource Management (CRM) dirigidos por pilotos instructores con licencia en Tel Aviv: toma de decisiones bajo presión y comunicación clara.',
      buttonLabel: 'Explorar talleres CRM',
    },
    general_booking: {
      badge: 'Mando Completo',
      title: 'Pilota una cabina real de Boeing 737 en Tel Aviv',
      description: '60 minutos de vuelo práctico acompañado por un piloto instructor con licencia. No se requiere experiencia previa.',
      buttonLabel: 'Reservar tu vuelo',
    },
  },
  ar: {
    pro: {
      badge: 'تدريب الطيارين المحترفين',
      title: 'تستعد لمقابلة شركة طيران؟ تدرّب في قمرة بوينغ 737',
      description: 'تدريب فردي مع قباطنة طيران فعليين: أعطال المحرك عند V1 والطيران اليدوي واقترابات ILS بمحرك واحد.',
      buttonLabel: 'استكشف مسارات PRO',
    },
    experiences: {
      badge: 'تحديات المطارات العالمية',
      title: 'هل تريد الهبوط في كاي تاك أو إنسبروك أو بارو؟',
      description: 'تولَّ قيادة طائرة بوينغ 737 عبر أكثر من 24,000 مطار عالمي بطقس حي أو قاسٍ وبمرافقة قبطان شخصي.',
      buttonLabel: 'اكتشف المسارات العالمية',
    },
    vouchers: {
      badge: 'هدية بوينغ 737 MAX',
      title: 'تبحث عن هدية مميزة لعيد ميلاد أو مناسبة خاصة؟',
      description: 'أهدِ شهادة هدية طيران (صالحة سنتين) أو بطاقة هدية رقمية لقمرة بوينغ 737 MAX (صالحة 5 سنوات) مع حجز مرن في تل أبيب.',
      buttonLabel: 'أهدِ تجربة طيران',
    },
    fear_of_flying: {
      badge: 'التغلب على رهبة الطيران',
      title: 'هل تريد الصعود إلى رحلتك القادمة بهدوء وثقة؟',
      description: 'جلسة فردية في قمرة القيادة مع طيار مرخص خبير لفهم كل صوت وحركة ونظام أمان في الطائرة حتى يزول القلق.',
      buttonLabel: 'تعرّف على البرنامج',
    },
    ground_school: {
      badge: 'المدرسة الأرضية FAA',
      title: 'هل تستعد لاختبار FAA النظري (PPL أو IFR أو CPL) من إسرائيل؟',
      description: 'دورات مباشرة في تل أبيب أو عبر الإنترنت أو بنظام هجين: PPL (60 ساعة) وIFR (50 ساعة) وCPL (40 ساعة) بإشراف مدرب معتمد CFI / CFII / MEI.',
      buttonLabel: 'استكشف برامج FAA',
    },
    workshops: {
      badge: 'ورش عمل CRM للشركات',
      title: 'هل تبحث عن تدريب قيادي لفريقك داخل قمرة بوينغ 737 MAX؟',
      description: 'ورش إدارة موارد الطاقم (CRM) بقيادة قباطنة طيران فعليين في تل أبيب لاتخاذ القرار تحت الضغط وتعزيز التواصل الجماعي.',
      buttonLabel: 'استكشف ورش CRM',
    },
    general_booking: {
      badge: 'قيادة كاملة',
      title: 'حقّق الحلم: قُد قمرة بوينغ 737 حقيقية في تل أبيب',
      description: 'تجربة طيران غامرة لمدة 60 دقيقة بجانب طيار مرخص محترف. لا حاجة لأي خبرة سابقة.',
      buttonLabel: 'احجز رحلتك الآن',
    },
  },
  de: {
    pro: {
      badge: 'PRO-Pilotentraining',
      title: 'Vorbereitung auf ein Airline-Assessment? Trainieren Sie in der Boeing 737',
      description: '1-zu-1-Coaching mit lizenzierten Piloten-Instruktoren: V1-Triebwerksausfälle, Raw-Data-Fliegen und Einmotoren-ILS-Anflüge.',
      buttonLabel: 'PRO-Training entdecken',
    },
    experiences: {
      badge: 'Weltweite Flughafen-Challenges',
      title: 'Bereit für eine Landung in Kai Tak, Innsbruck oder Paro?',
      description: 'Übernehmen Sie das Kommando einer Boeing 737 auf über 24.000 realen Flughäfen mit Live- oder Extremwetter und persönlichem Kapitän.',
      buttonLabel: 'Weltrouten entdecken',
    },
    vouchers: {
      badge: 'Boeing 737 MAX Geschenk',
      title: 'Suchen Sie ein besonderes Geburtstags- oder Jubiläumsgeschenk?',
      description: 'Verschenken Sie ein Boeing-737-MAX-Flug-Geschenkzertifikat (2 Jahre gültig) oder eine digitale Geschenkkarte (5 Jahre gültig) mit flexibler Terminwahl.',
      buttonLabel: 'Einen Flug verschenken',
    },
    fear_of_flying: {
      badge: 'Coaching gegen Flugangst',
      title: 'Möchten Sie Ihren nächsten Flug ruhig und sicher antreten?',
      description: 'Persönliches 1-zu-1-Cockpit-Coaching mit einem erfahrenen Kapitän: jedes Geräusch und jedes Sicherheitssystem verständlich erklärt.',
      buttonLabel: 'Mehr zum Programm',
    },
    ground_school: {
      badge: 'FAA-Bodenschule',
      title: 'Bereiten Sie sich auf den FAA Knowledge Test (PPL, IFR oder CPL) vor?',
      description: 'Live-Theorieunterricht in Tel Aviv, online oder hybrid: PPL (60 Std.), IFR (50 Std.) und CPL (40 Std.) mit zertifiziertem CFI / CFII / MEI.',
      buttonLabel: 'FAA-Kurse ansehen',
    },
    workshops: {
      badge: 'CRM-Workshops für Unternehmen',
      title: 'Suchen Sie Führungskräftetraining im Boeing-737-MAX-Cockpit?',
      description: 'Crew-Resource-Management-Workshops (CRM) mit lizenzierten Piloten-Instruktoren in Tel Aviv für klare Kommunikation und Entscheidungen unter Druck.',
      buttonLabel: 'CRM-Workshops entdecken',
    },
    general_booking: {
      badge: 'Volles Kommando',
      title: 'Steuern Sie ein echtes Boeing-737-Cockpit in Tel Aviv',
      description: '60 Minuten selbst am Steuerhorn an der Seite eines lizenzierten Piloten-Instruktors. Keine Vorkenntnisse erforderlich.',
      buttonLabel: 'Flug jetzt buchen',
    },
  },
};
