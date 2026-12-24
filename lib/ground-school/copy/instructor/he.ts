import { GROUND_SCHOOL_INSTRUCTOR } from '../../constants';
import type { GroundSchoolInstructorProfileCopy } from '../types';

const PASS_RATE = `${GROUND_SCHOOL_INSTRUCTOR.firstTimePassRatePercent}%`;

export const GROUND_SCHOOL_INSTRUCTOR_PROFILE_HE: GroundSchoolInstructorProfileCopy = {
  photoAlt: `עידן אייזנברג (${GROUND_SCHOOL_INSTRUCTOR.credentials}), מדריך הטיסה הראשי ללימודי קרקע, בחזית מטוס אימון דו-מנועי על הרחבה`,
  highlights: [
    { value: PASS_RATE, label: 'שיעור מעבר מבחן מעשי בניסיון ראשון' },
    { value: 'Hawker 800XPi', label: 'הגדר סוג HS-125 · קצין ראשון בפינוי רפואי Part 135' },
    { value: 'Part 141 & 61', label: 'מרצה ב-Aviator College ומדריך ב-Royal Flight Academy' },
    { value: 'BSc · MBA', label: 'אוניברסיטת תל אביב · הטכניון · NASA Langley' },
  ],
  bioParagraphs: [
    'עידן אייזנברג משלב הדרכת טיסה וטיסה מקצועית עם הנדסה ומנהיגות עסקית. הוא טייס מסחרי מוסמך מטעם ה-FAA עם הגדר מכשירים (Instrument), הסמכות הדרכה מלאות (CFI, CFII ו-MEI) והגדר סוג (Type Rating) על מטוס הסילון HS-125.',
    `את דרכו בהדרכה החל ב-Aviator College of Aeronautical Science & Technology, מכללת טיסה במסלול Part 141 בפורט פירס, פלורידה, שם לימד קורסי קרקע אקדמיים במסחרי (Commercial), טיסת מכשירים (Instrument Airplane), מטאורולוגיה תעופתית, יסודות ההדרכה (Fundamentals of Instruction) וקורסי CFI/CFII. במקביל הדריך טיסה ב-Royal Flight Academy (מסלול Part 61 בורו ביץ׳), והכין והמליץ על עשרות חניכים למבחנים מעשיים (Checkrides) בשיעור מעבר של ${PASS_RATE} בניסיון הראשון.`,
    'מעבר לכיתת הלימוד, עידן טס כקצין ראשון על מטוס המנהלים Hawker 800XPi במשימות פינוי רפואי (Medevac) תחת תקנות Part 135 — פעילות שבה משמעת נהלים (SOP), עבודת צוות בתא הטייס (CRM) ושיקול דעת תחת לחץ זמן הם חלק מכל משימה. את נקודת המבט המבצעית הזו הוא מביא לכיתת הקרקע, ומחבר כל פרק תאורטי להחלטות האמיתיות בקוקפיט.',
    'לעידן תואר ראשון (BSc) בהנדסה מכנית מאוניברסיטת תל אביב ותואר שני (MBA) בניהול טכנולוגיה מהטכניון. במהלך לימודיו עבד במעבדה האווירודינמית באוניברסיטה והשתתף בתוכנית החוקרים הצעירים במרכז המחקר NASA Langley. לאורך שני עשורים הוביל מיזמי טכנולוגיה: כיהן כמנכ״ל סטארט-אפ בתחום המכשור הרפואי, היה שותף מייסד ב-Surgiteca, ניהל את HiTech Strategies ועומד בראש חברת הייעוץ Eisenberg Ventures. כיום הוא משמש כמנהל השיווק הראשי ב-Gadfin Ltd., חברת טכנולוגיה תעופתית המפתחת כטב״מים כבדים מסוג eVTOL.',
  ],
};
