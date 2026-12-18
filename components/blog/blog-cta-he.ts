import type { BlogCtaTarget } from '@/lib/data/blog-categories';
import type { LocalizedBlogCtaText } from './blog-cta-copy';

export interface BlogCtaNamespaceCopy {
  whatsappLabel: string;
  targets: Record<BlogCtaTarget, LocalizedBlogCtaText>;
}

/** Hebrew-only inline default for blog CTAs (non-Hebrew locales load from `/data/i18n/ns/blog-cta/<lang>.json`). */
export const BLOG_CTA_NAMESPACE_COPY_HE: BlogCtaNamespaceCopy = {
  whatsappLabel: 'לייעוץ ישיר ב-WhatsApp',
  targets: {
    pro: {
      badge: 'הכשרת טייסים מקצועית',
      title: 'מתכוננים לראיון בחברת תעופה? התאמנו ב-Boeing 737 אמיתי',
      description: 'הדרכה 1 על 1 עם קברניטי חברות תעופה פעילים, תרגול תקלות מנוע V1, גישות מורכבות ו-Raw Data Flying בסימולטור מסחרי מדויק.',
      buttonLabel: 'צפו במסלולי ההכנה PRO',
    },
    experiences: {
      badge: 'אתגרי טיסה בינלאומיים',
      title: 'רוצים לחוות נחיתה בקאי טאק, אינסברוק או פארו?',
      description: 'קחו פיקוד על 70 טון של מטוסי בואינג 737 בלמעלה מ-24,000 שדות תעופה בעולם עם מזג אוויר חי או קיצוני, בליווי קברניט אישי.',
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
      description: 'קורס ייחודי 1-על-1 בתא הטייס יחד עם קברניט מנוסה: הבנת כל רעש, תנודה ומערכת בטיחות במטוס עד לפירוק החשש.',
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
      description: 'חוויית טיסה סוחפת ומלאה של 60 דקות עם קברניט צמוד. אפס ניסיון קודם נדרש – רק תשוקה להמריא.',
      buttonLabel: 'הזמנת טיסה ביומן',
    },
  },
};
