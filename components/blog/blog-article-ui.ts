import type { BlogCategory } from '@/lib/data/blog-categories';
import type { SupportedLanguage } from '@/lib/i18n/translations';

interface BlogArticleUiLabels {
  tocTitle: string;
  quickAnswerBadge: string;
  faqTitle: string;
  serviceHubTitle: string;
}

export const BLOG_ARTICLE_UI_LABELS: Record<SupportedLanguage, BlogArticleUiLabels> = {
  he: {
    tocTitle: 'תוכן עניינים',
    quickAnswerBadge: 'תשובה קצרה מהקוקפיט',
    faqTitle: 'שאלות נפוצות',
    serviceHubTitle: 'להמשך ב-Sim Dream תל אביב',
  },
  en: {
    tocTitle: 'In This Article',
    quickAnswerBadge: "Captain's Quick Answer",
    faqTitle: 'Frequently Asked Questions',
    serviceHubTitle: 'Explore Sim Dream Tel Aviv',
  },
  ru: {
    tocTitle: 'Содержание статьи',
    quickAnswerBadge: 'Краткий ответ капитана',
    faqTitle: 'Частые вопросы',
    serviceHubTitle: 'Программы Sim Dream в Тель-Авиве',
  },
  fr: {
    tocTitle: 'Sommaire de l’article',
    quickAnswerBadge: 'Réponse rapide du commandant',
    faqTitle: 'Questions fréquentes',
    serviceHubTitle: 'Découvrir Sim Dream Tel-Aviv',
  },
  es: {
    tocTitle: 'Contenido del artículo',
    quickAnswerBadge: 'Respuesta rápida del comandante',
    faqTitle: 'Preguntas frecuentes',
    serviceHubTitle: 'Explora Sim Dream Tel Aviv',
  },
  ar: {
    tocTitle: 'محتويات المقال',
    quickAnswerBadge: 'إجابة سريعة من القبطان',
    faqTitle: 'الأسئلة الشائعة',
    serviceHubTitle: 'استكشف Sim Dream تل أبيب',
  },
  de: {
    tocTitle: 'Inhaltsverzeichnis',
    quickAnswerBadge: 'Kurze Antwort vom Kapitän',
    faqTitle: 'Häufige Fragen',
    serviceHubTitle: 'Sim Dream Tel Aviv entdecken',
  },
};

type ServiceHubKey =
  | 'book'
  | 'experiences'
  | 'gifts'
  | 'pro'
  | 'groundSchool'
  | 'fearOfFlying'
  | 'subscriptions'
  | 'workshops'
  | 'crewClub';

const SERVICE_HUB_PATHS: Record<ServiceHubKey, string> = {
  book: '/book',
  experiences: '/experiences',
  gifts: '/gifts',
  pro: '/pro',
  groundSchool: '/ground-school',
  fearOfFlying: '/fear-of-flying',
  subscriptions: '/subscriptions',
  workshops: '/workshops',
  crewClub: '/crew-club',
};

const SERVICE_HUB_LABELS: Record<SupportedLanguage, Record<ServiceHubKey, string>> = {
  he: {
    book: 'הזמנת טיסה אונליין',
    experiences: 'חבילות טיסה ויעדים בעולם',
    gifts: 'שוברי מתנה וגיפט קארד',
    pro: 'הדרכה מקצועית לטייסים PRO',
    groundSchool: 'לימודי קרקע FAA (PPL · IFR · CPL)',
    fearOfFlying: 'מפגש לשחרור מחרדת טיסה',
    subscriptions: 'מסלולי טיסה (5 ו-10 מפגשים)',
    workshops: 'סדנאות CRM לארגונים',
    crewClub: 'מועדון הצוות Crew Club',
  },
  en: {
    book: 'Book a Flight Online',
    experiences: 'Flight Packages & World Routes',
    gifts: 'Flight Gift Certificates & Cards',
    pro: 'PRO Pilot Assessment Prep',
    groundSchool: 'FAA Ground School (PPL · IFR · CPL)',
    fearOfFlying: 'Fear of Flying Session',
    subscriptions: 'Flight Tracks (5 & 10 Sessions)',
    workshops: 'Corporate Aviation CRM Workshops',
    crewClub: 'SimDream Crew Club',
  },
  ru: {
    book: 'Онлайн-бронирование полёта',
    experiences: 'Пакеты полётов и мировые маршруты',
    gifts: 'Подарочные сертификаты и карты',
    pro: 'Профессиональная подготовка PRO',
    groundSchool: 'Наземная школа FAA (PPL · IFR · CPL)',
    fearOfFlying: 'Занятие по страху полётов',
    subscriptions: 'Абонементы на полёты (5 и 10 сессий)',
    workshops: 'Корпоративные тренинги CRM',
    crewClub: 'Клуб SimDream Crew Club',
  },
  fr: {
    book: 'Réserver un vol en ligne',
    experiences: 'Forfaits de vol & routes mondiales',
    gifts: 'Certificats et cartes cadeaux',
    pro: 'Préparation pilotes PRO',
    groundSchool: 'École au sol FAA (PPL · IFR · CPL)',
    fearOfFlying: 'Séance peur de l’avion',
    subscriptions: 'Parcours de vol (5 & 10 séances)',
    workshops: 'Ateliers CRM pour entreprises',
    crewClub: 'SimDream Crew Club',
  },
  es: {
    book: 'Reservar un vuelo online',
    experiences: 'Paquetes de vuelo y rutas mundiales',
    gifts: 'Certificados y tarjetas de regalo',
    pro: 'Preparación profesional PRO',
    groundSchool: 'Escuela de tierra FAA (PPL · IFR · CPL)',
    fearOfFlying: 'Sesión para el miedo a volar',
    subscriptions: 'Programas de vuelo (5 y 10 sesiones)',
    workshops: 'Talleres CRM para empresas',
    crewClub: 'SimDream Crew Club',
  },
  ar: {
    book: 'احجز رحلة عبر الإنترنت',
    experiences: 'باقات الطيران والوجهات العالمية',
    gifts: 'شهادات وبطاقات هدايا الطيران',
    pro: 'التدريب الاحترافي للطيارين PRO',
    groundSchool: 'المدرسة الأرضية FAA (PPL · IFR · CPL)',
    fearOfFlying: 'جلسة التغلب على رهبة الطيران',
    subscriptions: 'مسارات الطيران (5 و10 جلسات)',
    workshops: 'ورش عمل CRM للشركات',
    crewClub: 'نادي SimDream Crew Club',
  },
  de: {
    book: 'Flug online buchen',
    experiences: 'Flugpakete & Weltrouten',
    gifts: 'Flug-Geschenkzertifikate & Karten',
    pro: 'PRO-Pilotentraining & Assessment',
    groundSchool: 'FAA-Bodenschule (PPL · IFR · CPL)',
    fearOfFlying: 'Flugangst-Coaching mit Kapitän',
    subscriptions: 'Flug-Tracks (5 & 10 Sessions)',
    workshops: 'CRM-Workshops für Unternehmen',
    crewClub: 'SimDream Crew Club',
  },
};

const HUB_KEYS_BY_CATEGORY: Record<BlogCategory, readonly [ServiceHubKey, ServiceHubKey, ServiceHubKey]> = {
  airline_prep: ['pro', 'groundSchool', 'subscriptions'],
  cockpit_skills: ['experiences', 'book', 'subscriptions'],
  gifts_and_events: ['gifts', 'workshops', 'experiences'],
  fear_of_flying: ['fearOfFlying', 'book', 'crewClub'],
  aviation_knowledge: ['experiences', 'groundSchool', 'book'],
};

export function getServiceHubLinksForCategory(
  category: BlogCategory,
  lang: SupportedLanguage
): Array<{ href: string; label: string }> {
  const keys = HUB_KEYS_BY_CATEGORY[category] ?? HUB_KEYS_BY_CATEGORY.aviation_knowledge;
  const labels = SERVICE_HUB_LABELS[lang] ?? SERVICE_HUB_LABELS.en;
  return keys.map((key) => ({ href: SERVICE_HUB_PATHS[key], label: labels[key] }));
}
