import type { BlogCategory, BlogCtaTarget } from '@/lib/data/blog-categories';
import type { LocalizedBlogCtaText } from './blog-cta-copy';

export type BlogServiceHubKey =
  | 'book'
  | 'experiences'
  | 'gifts'
  | 'pro'
  | 'groundSchool'
  | 'fearOfFlying'
  | 'subscriptions'
  | 'workshops'
  | 'crewClub';

export interface BlogIndexUiCopy {
  heroBadge: string;
  heroTitle: string;
  heroSubtitle: string;
  featuredBadge: string;
  allArticles: string;
  searchPlaceholder: string;
  noResultsTitle: string;
  noResultsText: string;
  resetSearch: string;
  filterControlsLabel: string;
  articlesGridLabel: string;
}

export interface BlogCardUiCopy {
  readTimeLabel: string;
  readMoreShort: string;
  readMoreFull: string;
}

export interface BlogArticleNamespaceCopy {
  tocTitle: string;
  quickAnswerBadge: string;
  faqTitle: string;
  serviceHubTitle: string;
  readTimeLabel: string;
  backToBlogLabel: string;
  relatedPostsTitle: string;
  breadcrumbNavLabel: string;
  serviceHubLabels: Record<BlogServiceHubKey, string>;
}

export interface BlogCtaNamespaceCopy {
  whatsappLabel: string;
  targets: Record<BlogCtaTarget, LocalizedBlogCtaText>;
  index: BlogIndexUiCopy;
  card: BlogCardUiCopy;
  article: BlogArticleNamespaceCopy;
}

const SERVICE_HUB_PATHS: Record<BlogServiceHubKey, string> = {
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

const HUB_KEYS_BY_CATEGORY: Record<BlogCategory, readonly [BlogServiceHubKey, BlogServiceHubKey, BlogServiceHubKey]> = {
  airline_prep: ['pro', 'groundSchool', 'crewClub'],
  cockpit_skills: ['experiences', 'book', 'subscriptions'],
  gifts_and_events: ['gifts', 'workshops', 'experiences'],
  fear_of_flying: ['fearOfFlying', 'book', 'crewClub'],
  aviation_knowledge: ['experiences', 'groundSchool', 'book'],
};

export function buildServiceHubLinks(
  category: BlogCategory,
  labels: Record<BlogServiceHubKey, string>
): Array<{ href: string; label: string }> {
  const keys = HUB_KEYS_BY_CATEGORY[category] ?? HUB_KEYS_BY_CATEGORY.aviation_knowledge;
  return keys.map((key) => ({ href: SERVICE_HUB_PATHS[key], label: labels[key] }));
}

/** Hebrew-only inline default for blog UI & CTAs (non-Hebrew locales load from `/data/i18n/ns/blog-cta/<lang>.json`). */
export const BLOG_CTA_NAMESPACE_COPY_HE: BlogCtaNamespaceCopy = {
  whatsappLabel: 'לייעוץ ישיר ב-WhatsApp',
  targets: {
    pro: {
      badge: 'הכשרת טייסים מקצועית',
      title: 'מתכוננים לראיון בחברת תעופה? התאמנו ב-Boeing 737 אמיתי',
      description: 'הדרכה 1 על 1 עם טייסים ומדריכי טיסה בעלי רישיון, תרגול תקלות מנוע V1, גישות מורכבות ו-Raw Data Flying בסימולטור מסחרי מדויק.',
      buttonLabel: 'צפו במסלולי ההכנה PRO',
    },
    experiences: {
      badge: 'אתגרי טיסה בינלאומיים',
      title: 'רוצים לחוות נחיתה בקאי טאק, אינסברוק או פארו?',
      description: 'קחו פיקוד על 70 טון של מטוסי בואינג 737 בלמעלה מ-24,000 שדות תעופה בעולם עם מזג אוויר חי או קיצוני, בליווי טייס בעל רישיון אישי.',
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
  index: {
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
  card: {
    readTimeLabel: 'דק׳ קריאה',
    readMoreShort: 'קראו עוד',
    readMoreFull: 'לקריאת המאמר המלא',
  },
  article: {
    tocTitle: 'תוכן עניינים',
    quickAnswerBadge: 'תשובה קצרה מהקוקפיט',
    faqTitle: 'שאלות נפוצות',
    serviceHubTitle: 'להמשך בסימדרים תל אביב',
    readTimeLabel: 'דקות קריאה',
    backToBlogLabel: 'חזרה לכל המאמרים ביומן הטיסה',
    relatedPostsTitle: 'מאמרים נוספים שיעניינו אותך',
    breadcrumbNavLabel: 'נתיב ניווט',
    serviceHubLabels: {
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
  },
};
