import { formatWholeIls } from '@/lib/utils';
import { GROUND_SCHOOL_INSTRUCTOR, GROUND_SCHOOL_ORAL_PREP } from '../../constants';
import type { GroundSchoolOralPrepCopy } from '../types';

const { acsCode, sessionCount, hoursPerSession, totalHours, hourlyRateIls, tuitionIls } = GROUND_SCHOOL_ORAL_PREP;
const hourlyRate = formatWholeIls(hourlyRateIls);
const tuition = formatWholeIls(tuitionIls);

export const GROUND_SCHOOL_ORAL_PREP_HE: GroundSchoolOralPrepCopy = {
  badge: `הכנה אישית 1 על 1 למבחן בעל-פה · ${acsCode}`,
  title: 'הכנה למבחן בעל-פה לרישיון טיס פרטי של ה-FAA (1 על 1)',
  subtitle: `חבילת הכנה אישית ממוקדת ל-${totalHours} שעות לפי תקני ההסמכה הרשמיים של ה-FAA לטיס פרטי (${acsCode}). תרגלו תשאול תרחישים מול בוחן כבר מישראל, לפני הנסיעה למבחן המעשי בארה״ב.`,
  priceCardLabel: 'חבילת הכנה מלאה למבחן בעל-פה (1 על 1)',
  hourlyRateNote: `${hourlyRate} לשעה · חבילה מלאה ל-${totalHours} שעות (כולל מע״מ)`,
  sessionsMeta: `${totalHours} שעות בסך הכול · ${sessionCount} מפגשים אישיים (${sessionCount} × ${hoursPerSession} שעות)`,
  deliveryMeta: 'שידור חי אונליין או פרונטלי ב-SimDream תל אביב',
  primaryCta: 'להרשמה ותשלום אונליין',
  inquiryCta: 'לשאלות על ההכנה בעל-פה',
  sessionsTitle: `תוכנית ${sessionCount} המפגשים לפי תקני ההסמכה (${acsCode})`,
  sessions: [
    {
      sessionTag: `מפגש 1 · ${hoursPerSession} שעות`,
      title: 'הכנות לפני טיסה, תקנות, כשירות אווירית וקלסר הבחינה',
      description:
        'עוברים על דרישות הכשירות של הטייס (14 CFR Part 61), שמירת עדכניות ותעודה רפואית, מסמכי החובה במטוס (כלל ARROW), ביקורות והוראות תחזוקה, ותרשים ההחלטות לציוד לא תקין (14 CFR 91.213) תוך סידור וסימון קלסר הבחינה.',
    },
    {
      sessionTag: `מפגש 2 · ${hoursPerSession} שעות`,
      title: 'מזג אוויר, מרחב אווירי, ניווט VFR ומערכות המטוס',
      description:
        'מנתחים דוחות מזג אוויר אמיתיים (METAR, TAF ומפות סינופטיות), סיווגי מרחב אווירי ואזורי טיסה מיוחדים על מפת Sectional, ומנמקים את תוכנית הטיסה, חישובי משקל ואיזון, טבלאות ביצועים ותרחישי חירום מתוך ספר המטוס (POH).',
    },
    {
      sessionTag: `מפגש 3 · ${hoursPerSession} שעות`,
      title: 'סימולציית מבחן בעל-פה מלאה ומשוב כתוב לפי תקני ההסמכה',
      description: `מבחן דמה מלא (${hoursPerSession} שעות) בפורמט של בוחן טיסה מוסמך של ה-FAA (DPE) לפי תקני ההסמכה (${acsCode}) ושאלות תרחיש עוקבות, המסתיים בדוח פערים כתוב ורשימת חיזוק ממוקדת לבוקר הבחינה.`,
    },
  ],
  whyUsTitle: 'למה להתכונן למבחן בעל-פה של ה-FAA אצלנו',
  benefits: [
    {
      title: 'תשאול תרחישים אמיתי בסגנון בוחן, לא שינון כרטיסיות',
      description:
        'בוחן טיסה מוסמך של ה-FAA (DPE) בודק שיקול דעת, ניהול סיכונים ותשובות לשאלת ״למה?״ ולא דקלום הגדרות. כל מפגש מאמן אתכם לנמק החלטות תחת תשאול מעשי.',
    },
    {
      title: `20 שנות הדרכת FAA עם מדריך בכיר (${GROUND_SCHOOL_INSTRUCTOR.credentials})`,
      description: `ליווי אישי 1 על 1 עם ${GROUND_SCHOOL_INSTRUCTOR.name} (${GROUND_SCHOOL_INSTRUCTOR.credentials}), המותאם ישירות לספר המטוס (POH) שבו תיבחנו, לנתיב הניווט שלכם ולנקודות התורפה האישיות שלכם.`,
    },
    {
      title: 'שליטה שוטפת באנגלית תעופתית לפני הטיסה לארה״ב',
      description:
        'מתרגלים הצגת תקנות, תדריכי מזג אוויר, מגבלות מרחב אווירי ומערכות מטוס באנגלית תעופתית מדויקת עוד מישראל, כדי ששפה לא תעכב אתכם מול שולחן הבחינה.',
    },
    {
      title: 'שומרים על תקציב המבחן המעשי בחו״ל',
      description:
        'הגעה לא מוכנה למבחן בעל-פה עלולה לגרור אגרת מבחן חוזר לבוחן ה-FAA בסך $700–$1,200, לצד לילות מלון נוספים, שינוי טיסות וימי השכרת מטוס בארה״ב. הכנה מסודרת מראש מצמצמת סיכון להוצאות מיותרות.',
    },
    {
      title: 'דוח פערים כתוב ותוכנית חיזוק ממוקדת',
      description: `בסיום מפגש ${sessionCount} תקבלו משוב כתוב לפי סעיפי תקן ההסמכה הרשמי (${acsCode}), המצביע במדויק על התחומים שבהם אתם שולטים ועל הנקודות לחיזוק לפני המבחן.`,
    },
  ],
  checkoutOptionLabel: `הכנה למבחן בעל-פה (${totalHours} ש׳)`,
  checkoutTitle: 'שריינו הכנה למבחן בעל-פה ושלמו אונליין',
  checkoutSubtitle: `מלאו את פרטי התלמיד ואשרו את תנאי התוכנית למעבר לתשלום מאובטח עבור חבילת ההכנה האישית למבחן בעל-פה לטיס פרטי (${totalHours} שעות, ${sessionCount} × ${hoursPerSession} שעות).`,
  tuitionLabel: `חבילת הכנה למבחן בעל-פה (${totalHours} שעות)`,
  tuitionDetail: `המחיר הכולל הוא ${tuition} בשקלים חדשים כולל מע״מ (${totalHours} שעות · ${sessionCount} × ${hoursPerSession} שעות אישיות בתעריף ${hourlyRate} לשעה, לפי תקן ${acsCode}). מועדי המפגשים האישיים נקבעים ישירות מול המדריך לאחר ההרשמה.`,
  disclosureNote:
    'SimDream מעניקה הכנה אישית והערכת דמה למבחן בעל-פה בהובלת מדריך טיסה מוסמך. המבחן המעשי הרשמי של ה-FAA וההחלטה הסופית על מעבר הבחינה נתונים אך ורק בידי בוחן טיסה עצמאי מוסמך של ה-FAA (DPE).',
};
