import type { BlogCategory } from '@/lib/data/blog-categories';
import type { SupportedLanguage } from '@/lib/i18n/translations';
import {
  buildServiceHubLinks,
  type BlogArticleNamespaceCopy,
  type BlogCardUiCopy,
  type BlogIndexUiCopy,
  type BlogServiceHubKey,
} from './blog-cta-he';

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
    serviceHubTitle: 'להמשך בסימדרים תל אביב',
  },
  en: {
    tocTitle: 'In This Article',
    quickAnswerBadge: "Captain's Quick Answer",
    faqTitle: 'Frequently Asked Questions',
    serviceHubTitle: 'Explore SimDream Tel Aviv',
  },
  ru: {
    tocTitle: 'Содержание статьи',
    quickAnswerBadge: 'Краткий ответ капитана',
    faqTitle: 'Частые вопросы',
    serviceHubTitle: 'Программы SimDream в Тель-Авиве',
  },
  fr: {
    tocTitle: 'Sommaire de l’article',
    quickAnswerBadge: 'Réponse rapide du commandant',
    faqTitle: 'Questions fréquentes',
    serviceHubTitle: 'Découvrir SimDream Tel-Aviv',
  },
  es: {
    tocTitle: 'Contenido del artículo',
    quickAnswerBadge: 'Respuesta rápida del comandante',
    faqTitle: 'Preguntas frecuentes',
    serviceHubTitle: 'Explora SimDream Tel Aviv',
  },
  ar: {
    tocTitle: 'محتويات المقال',
    quickAnswerBadge: 'إجابة سريعة من القبطان',
    faqTitle: 'الأسئلة الشائعة',
    serviceHubTitle: 'استكشف SimDream تل أبيب',
  },
  de: {
    tocTitle: 'Inhaltsverzeichnis',
    quickAnswerBadge: 'Kurze Antwort vom Kapitän',
    faqTitle: 'Häufige Fragen',
    serviceHubTitle: 'SimDream Tel Aviv entdecken',
  },
};

const SERVICE_HUB_LABELS: Record<SupportedLanguage, Record<BlogServiceHubKey, string>> = {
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

export const BLOG_INDEX_UI_COPY: Record<SupportedLanguage, BlogIndexUiCopy> = {
  he: {
    heroBadge: 'יומן הטיסה של סימדרים · FLIGHT DECK JOURNAL',
    heroTitle: 'מאמרים, מדריכים ותובנות מתא הטייס',
    heroSubtitle:
      'ידע תעופתי אמיתי, הסברים על מערכות בואינג 737, מדריכי גישות ונחיתות מאתגרות בעולם, והכנה מעשית למיוני חברות תעופה – היישר מהקברניטים של סימדרים.',
    featuredBadge: 'מאמר מומלץ מהקוקפיט',
    allArticles: 'כל המאמרים',
    searchPlaceholder: 'חיפוש מאמרים ונושאים...',
    noResultsTitle: 'לא נמצאו מאמרים התואמים לחיפוש',
    noResultsText: 'נסו לבחור קטגוריה אחרת או לנקות את שורת החיפוש.',
    resetSearch: 'הצגת כל המאמרים',
    filterControlsLabel: 'סינון וחיפוש מאמרי הבלוג',
    articlesGridLabel: 'רשימת מאמרים',
  },
  en: {
    heroBadge: 'SimDream FLIGHT DECK JOURNAL',
    heroTitle: 'Articles, Guides & Cockpit Insights',
    heroSubtitle:
      'Authentic aviation knowledge, Boeing 737 systems briefings, challenging global approach and landing guides, and practical airline assessment prep — straight from the SimDream captains.',
    featuredBadge: 'Featured Cockpit Dispatch',
    allArticles: 'All Articles',
    searchPlaceholder: 'Search flight articles & briefings...',
    noResultsTitle: 'No articles match your search',
    noResultsText: 'Try choosing another category or clearing the search box.',
    resetSearch: 'Show all articles',
    filterControlsLabel: 'Filter and search blog articles',
    articlesGridLabel: 'Articles Grid',
  },
  ru: {
    heroBadge: 'БОРТОВОЙ ЖУРНАЛ SimDream · FLIGHT DECK JOURNAL',
    heroTitle: 'Статьи, руководства и заметки из кабины',
    heroSubtitle:
      'Подлинные авиационные знания, разбор систем Boeing 737, гиды по сложным заходам и посадкам в аэропортах мира и практическая подготовка к отборам в авиакомпании — напрямую от командиров SimDream.',
    featuredBadge: 'Рекомендуемая статья из кабины',
    allArticles: 'Все статьи',
    searchPlaceholder: 'Поиск статей и тем...',
    noResultsTitle: 'Статьи по запросу не найдены',
    noResultsText: 'Попробуйте выбрать другую категорию или очистить строку поиска.',
    resetSearch: 'Показать все статьи',
    filterControlsLabel: 'Фильтрация и поиск статей блога',
    articlesGridLabel: 'Сетка статей',
  },
  fr: {
    heroBadge: 'JOURNAL DE BORD SimDream · FLIGHT DECK JOURNAL',
    heroTitle: 'Articles, guides et retours du cockpit',
    heroSubtitle:
      'Connaissances aéronautiques authentiques, explications sur les systèmes du Boeing 737, guides d’approches et d’atterrissages exigeants dans le monde entier et préparation pratique aux sélections des compagnies — directement par les commandants de bord de SimDream.',
    featuredBadge: 'Article vedette du cockpit',
    allArticles: 'Tous les articles',
    searchPlaceholder: 'Rechercher des articles et sujets...',
    noResultsTitle: 'Aucun article ne correspond à votre recherche',
    noResultsText: 'Essayez de choisir une autre catégorie ou de réinitialiser la recherche.',
    resetSearch: 'Afficher tous les articles',
    filterControlsLabel: 'Filtrer et rechercher des articles du blog',
    articlesGridLabel: 'Grille des articles',
  },
  es: {
    heroBadge: 'DIARIO DE VUELO DE SimDream · FLIGHT DECK JOURNAL',
    heroTitle: 'Artículos, guías e ideas desde la cabina',
    heroSubtitle:
      'Conocimiento aeronáutico real, explicaciones sobre los sistemas del Boeing 737, guías de aproximaciones y aterrizajes desafiantes en todo el mundo y preparación práctica para selecciones de aerolíneas — directamente de los comandantes de SimDream.',
    featuredBadge: 'Artículo destacado de la cabina',
    allArticles: 'Todos los artículos',
    searchPlaceholder: 'Buscar artículos y temas...',
    noResultsTitle: 'No se encontraron artículos que coincidan con la búsqueda',
    noResultsText: 'Intente elegir otra categoría o borrar el cuadro de búsqueda.',
    resetSearch: 'Mostrar todos los artículos',
    filterControlsLabel: 'Filtrar y buscar artículos del blog',
    articlesGridLabel: 'Cuadrícula de artículos',
  },
  ar: {
    heroBadge: 'سجل رحلات سيم دريم · FLIGHT DECK JOURNAL',
    heroTitle: 'مقالات وأدلة ورؤى من قمرة القيادة',
    heroSubtitle:
      'معرفة طيران حقيقية، شروحات لأنظمة بوينغ 737، أدلة الاقتراب والهبوط في أصعب مطارات العالم، وإعداد عملي لمقابلات شركات الطيران — مباشرة من قباطنة SimDream.',
    featuredBadge: 'مقال مميز من قمرة القيادة',
    allArticles: 'جميع المقالات',
    searchPlaceholder: 'البحث في المقالات والمواضيع...',
    noResultsTitle: 'لم يتم العثور على مقالات مطابقة للبحث',
    noResultsText: 'جرب اختيار فئة أخرى أو مسح شريط البحث.',
    resetSearch: 'عرض جميع المقالات',
    filterControlsLabel: 'تصفية والبحث في مقالات المدونة',
    articlesGridLabel: 'شبكة المقالات',
  },
  de: {
    heroBadge: 'SimDream COCKPIT-JOURNAL · FLIGHT DECK JOURNAL',
    heroTitle: 'Artikel, Leitfäden & Einblicke aus dem Cockpit',
    heroSubtitle:
      'Fundiertes Luftfahrtwissen, Erklärungen zu Boeing 737 Systemen, Guides für anspruchsvolle Anflüge und Landungen weltweit sowie praxisnahe Vorbereitung auf Airline-Assessments – direkt von den SimDream Kapitänen.',
    featuredBadge: 'Empfohlener Cockpit-Beitrag',
    allArticles: 'Alle Artikel',
    searchPlaceholder: 'Artikel & Themen durchsuchen...',
    noResultsTitle: 'Keine Artikel zu Ihrer Suche gefunden',
    noResultsText: 'Wählen Sie eine andere Kategorie oder leeren Sie das Suchfeld.',
    resetSearch: 'Alle Artikel anzeigen',
    filterControlsLabel: 'Blog-Artikel filtern und durchsuchen',
    articlesGridLabel: 'Artikelübersicht',
  },
};

export const BLOG_CARD_UI_COPY: Record<SupportedLanguage, BlogCardUiCopy> = {
  he: { readTimeLabel: 'דק׳ קריאה', readMoreShort: 'קראו עוד', readMoreFull: 'לקריאת המאמר המלא' },
  en: { readTimeLabel: 'min read', readMoreShort: 'Read more', readMoreFull: 'Read full article' },
  ru: { readTimeLabel: 'мин чтения', readMoreShort: 'Подробнее', readMoreFull: 'Читать статью полностью' },
  fr: { readTimeLabel: 'min de lecture', readMoreShort: 'En savoir plus', readMoreFull: "Lire l'article complet" },
  es: { readTimeLabel: 'min de lectura', readMoreShort: 'Leer más', readMoreFull: 'Leer artículo completo' },
  ar: { readTimeLabel: 'دقائق قراءة', readMoreShort: 'اقرأ المزيد', readMoreFull: 'قراءة المقال بالكامل' },
  de: { readTimeLabel: 'Min. Lesezeit', readMoreShort: 'Mehr lesen', readMoreFull: 'Vollständigen Artikel lesen' },
};

const BLOG_POST_CHROME_COPY: Record<
  SupportedLanguage,
  Pick<BlogArticleNamespaceCopy, 'readTimeLabel' | 'backToBlogLabel' | 'relatedPostsTitle' | 'breadcrumbNavLabel'>
> = {
  he: {
    readTimeLabel: 'דקות קריאה',
    backToBlogLabel: 'חזרה לכל המאמרים ביומן הטיסה',
    relatedPostsTitle: 'מאמרים נוספים שיעניינו אותך',
    breadcrumbNavLabel: 'נתיב ניווט',
  },
  en: {
    readTimeLabel: 'min read',
    backToBlogLabel: 'Back to all articles in Flight Deck Journal',
    relatedPostsTitle: 'More articles you might like',
    breadcrumbNavLabel: 'Breadcrumb navigation',
  },
  ru: {
    readTimeLabel: 'мин чтения',
    backToBlogLabel: 'Назад ко всем статьям в Бортовом журнале',
    relatedPostsTitle: 'Другие статьи, которые могут вас заинтересовать',
    breadcrumbNavLabel: 'Навигационная цепочка',
  },
  fr: {
    readTimeLabel: 'min de lecture',
    backToBlogLabel: 'Retour à tous les articles du Journal de bord',
    relatedPostsTitle: 'Autres articles qui pourraient vous intéresser',
    breadcrumbNavLabel: "Fil d'Ariane",
  },
  es: {
    readTimeLabel: 'min de lectura',
    backToBlogLabel: 'Volver a todos los artículos del Diario de cabina',
    relatedPostsTitle: 'Otros artículos que podrían interesarte',
    breadcrumbNavLabel: 'Ruta de navegación',
  },
  ar: {
    readTimeLabel: 'دقائق قراءة',
    backToBlogLabel: 'العودة إلى جميع مقالات يومية قمرة القيادة',
    relatedPostsTitle: 'مقالات أخرى قد تهمك',
    breadcrumbNavLabel: 'مسار التنقل',
  },
  de: {
    readTimeLabel: 'Min. Lesezeit',
    backToBlogLabel: 'Zurück zu allen Artikeln im Cockpit-Journal',
    relatedPostsTitle: 'Weitere Artikel, die Sie interessieren könnten',
    breadcrumbNavLabel: 'Brotkrümelnavigation',
  },
};

export function buildBlogArticleNamespaceCopy(lang: SupportedLanguage): BlogArticleNamespaceCopy {
  return {
    ...BLOG_ARTICLE_UI_LABELS[lang],
    ...BLOG_POST_CHROME_COPY[lang],
    serviceHubLabels: SERVICE_HUB_LABELS[lang] ?? SERVICE_HUB_LABELS.en,
  };
}

export function getServiceHubLinksForCategory(
  category: BlogCategory,
  lang: SupportedLanguage
): Array<{ href: string; label: string }> {
  return buildServiceHubLinks(category, SERVICE_HUB_LABELS[lang] ?? SERVICE_HUB_LABELS.en);
}
