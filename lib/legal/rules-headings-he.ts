import type { RulesSectionId } from './anchors';

export type RulesHeadings = Record<RulesSectionId, string>;

/**
 * Hebrew-only inline default for the 24 rules chapter headings.
 * Non-Hebrew locales load on demand from `/data/i18n/ns/legal-pages/<lang>.json`.
 */
export const RULES_HEADINGS_HE: RulesHeadings = {
  definitions: 'מבוא, תחולה והגדרות',
  principles: 'תנאי ההתקשרות והסכמה לתקנון',
  booking: 'הזמנות, תשלומים ואספקת שירות',
  changes: 'ביטול עסקאות, שינוי מועדים והחזרים כספיים',
  refunds: 'באילו מקרים החברה תוכל לסרב להחזר כספי?',
  vouchers: 'שוברי מתנה, שוברי זיכוי, תוקף ומימוש',
  subscriptions: 'מנויים וחבילות מרובות מפגשים',
  'pro-services': 'שירותים מקצועיים והכנה למבדקים תעופתיים',
  'fear-of-flying': 'פעילות להתמודדות עם חרדת טיסה',
  corporate: 'לקוחות עסקיים, אירועים קבוצתיים והשכרת מתקנים',
  safety: 'בטיחות, משמעת ושמירה על רכוש החברה',
  medical: 'התאמה רפואית להשתתפות',
  liability: 'אחריות החברה, תקלות ופיצויים',
  'intellectual-property': 'קניין רוחני, זכויות יוצרים וסודות מסחריים',
  'media-release': 'צילום, תיעוד ושימוש בדמות המשתתפים',
  promotions: 'מבצעים, הנחות וקופונים',
  website: 'שימוש באתר, אבטחה ומניעת הונאות',
  'privacy-appendix': 'פרטיות, מידע אישי ודיוור',
  accessibility: 'נגישות ואיסור הפליה',
  'force-majeure': 'כוח עליון, מלחמה ומצבי חירום',
  consent: 'הודעות, תיעוד עסקאות ומניעת כפל תביעות כספיות',
  disputes: 'הדין החל ויישוב מחלוקות',
  amendments: 'עדכון התקנון ותוקף הוראותיו',
  loyalty: 'מועדון הצוות (SimDream Crew Club) והפניית חברים',
};
