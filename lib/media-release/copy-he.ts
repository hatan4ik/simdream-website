import { FACILITY_INFO } from '@/lib/config/facility-info';

export interface MediaReleaseClause {
  number: string;
  title: string;
  body: string;
  bullets?: readonly string[];
}

export interface MediaReleasePageCopy {
  badge: string;
  title: string;
  subtitle: string;
  companyLine: string;
  preamble: readonly string[];
  clauses: readonly MediaReleaseClause[];
  formHeading: string;
  dateLabel: string;
  firstNameLabel: string;
  lastNameLabel: string;
  idNumberLabel: string;
  idNumberPlaceholder: string;
  phoneLabel: string;
  emailLabel: string;
  signatureLabel: string;
  signatureDrawTab: string;
  signatureTypeTab: string;
  signatureClearBtn: string;
  signatureDrawHint: string;
  signatureTypePlaceholder: string;
  minorSectionTitle: string;
  minorToggleLabel: string;
  guardianIntro: string;
  guardianFullNameLabel: string;
  guardianIdLabel: string;
  guardianSignatureLabel: string;
  guardianDateLabel: string;
  confirmLabel: string;
  submitBtn: string;
  submittingBtn: string;
  errorRequiredSignature: string;
  errorGuardianRequired: string;
  errorConfirmRequired: string;
  errorSubmitFallback: string;
  successTitle: string;
  successBody: string;
  referenceLabel: string;
  signedAtLabel: string;
  printBtn: string;
  newFormBtn: string;
  rulesLinkLabel: string;
  withdrawalNote: string;
}

const EMAIL = FACILITY_INFO.contact.email;
const REG = FACILITY_INFO.companyRegistrationNumber;

export const MEDIA_RELEASE_COPY_HE: MediaReleasePageCopy = {
  badge: 'SimDream Israel · טופס שחרור ומדיה',
  title: 'כתב הסכמה, שחרור מאחריות וויתור על זכויות',
  subtitle: 'טופס הסכמה נפרד וולונטרי לשימוש בתצלומים, בסרטונים ובהקלטות קול מהפעילות במרכז (בהתאם לפרק 15, סעיף 15.9 בתקנון).',
  companyLine: `לכבוד: Simulation Systems (Israel) Sim Dream LTD, ח.פ. ${REG} (להלן: "החברה")`,
  preamble: [
    'הואיל והמצולם/ת השתתף/ה או עתיד/ה להשתתף ביום צילומים ו/או בפעילות במרכז ההדרכה והחוויה של החברה (סימולטור טיסה Boeing 737 MAX, להלן: "המרכז");',
    'והואיל והחברה מעוניינת לעשות שימוש בחומרים המצולמים למטרותיה העסקיות והשיווקיות;',
    'לפיכך, מצהיר/ה ומסכים/ה המצולם/ת כדלקמן:',
  ],
  clauses: [
    {
      number: '1',
      title: 'הענקת זכויות',
      body: 'אני מעניק/ה בזאת לחברה, לרבות נציגיה, מנהליה, עובדיה וכל מי מטעמה, רשות מלאה, בלתי חוזרת, ללא הגבלת זמן או מקום, להשתמש בצילומים, בתמונות סטילס, בחומרי וידאו ובהקלטות קול שבהם אני מופיע/ה, אשר הופקו בהשתתפותי הישירה במהלך שהותי בשטח המרכז (להלן: "התוצרים").',
    },
    {
      number: '2',
      title: 'מטרות השימוש',
      body: 'ידוע לי ואני מסכים/ה כי התוצרים ישמשו את החברה, בין היתר, למטרות הבאות:',
      bullets: [
        'פרסום ושיווק באתרי האינטרנט של החברה.',
        'שימוש בפרסומים מסחריים ופרסומיים (לרבות מודעות וקמפיינים ממומנים).',
        'פרסום, קידום ושיתוף ברשתות החברתיות (לרבות Facebook, Instagram, TikTok, YouTube) ובכל פלטפורמה דיגיטלית או מודפסת אחרת.',
      ],
    },
    {
      number: '3',
      title: 'קניין רוחני ועריכה',
      body: 'אני מאשר/ת כי כל זכויות היוצרים והקניין הרוחני בתוצרים, לרבות חומרי הגלם והתוצרים הערוכים, שייכות באופן בלעדי ומלא לחברה. לחברה הזכות לערוך, לחתוך, לשנות, לעבד ולשלב את התוצרים עם חומרים אחרים לפי שיקול דעתה הבלעדי. אני מוותר/ת בזאת מראש על כל "זכות מוסרית" (Moral Right) בקשר לתוצרים ועל כל טענה בדבר אופן העריכה.',
    },
    {
      number: '4',
      title: 'היעדר תביעות ותמורה',
      body: 'ידוע לי כי למעט תמורה שעליה סוכם במפורש ובכתב בהסכם נפרד (ככל שסוכם), לא אהיה זכאי/ת לכל תמורה כספית, תמלוגים או פיצוי נוסף בגין השימוש בתוצרים. אני מוותר/ת בזאת ויתור מוחלט, סופי ובלתי חוזר על כל טענה, דרישה או תביעה כנגד החברה בגין השימוש בתוצרים, לרבות אך לא רק, טענות מכוח חוק הגנת הפרטיות, התשמ״א-1981, או חוק איסור לשון הרע, התשכ״ה-1965, בכפוף לדין.',
    },
    {
      number: '5',
      title: 'כשירות משפטית',
      body: 'אני מצהיר/ה כי אני מעל גיל 18 וכשיר/ה משפטית לחתום על מסמך זה מרצוני החופשי. אם המצולם/ת מתחת לגיל 18, נדרשת חתימת הורה/אפוטרופוס חוקי מטה.',
    },
  ],
  formHeading: 'פרטי המצולם/ת וחתימה',
  dateLabel: 'תאריך החתימה',
  firstNameLabel: 'שם פרטי',
  lastNameLabel: 'שם משפחה',
  idNumberLabel: 'מספר ת.ז. / דרכון',
  idNumberPlaceholder: 'לדוגמה: 012345678',
  phoneLabel: 'טלפון נייד',
  emailLabel: 'דוא״ל',
  signatureLabel: 'חתימת המצולם/ת',
  signatureDrawTab: 'שרטוט',
  signatureTypeTab: 'הקלדה',
  signatureClearBtn: 'ניקוי חתימה',
  signatureDrawHint: 'חתמו באצבע או בעכבר בתוך המסגרת הלבנה',
  signatureTypePlaceholder: 'הקלידו את שמכם המלא כחתימה',
  minorSectionTitle: 'אישור הורה / אפוטרופוס (למצולמים מתחת לגיל 18 בלבד)',
  minorToggleLabel: 'המצולם/ת מתחת לגיל 18 — נדרשת חתימת הורה או אפוטרופוס חוקי',
  guardianIntro: 'אני הח״מ, ההורה או האפוטרופוס החוקי של המצולם/ת, קראתי את האמור לעיל, הבנתי את תוכנו, ואני מאשר/ת את השתתפותו/ה ואת כל האמור בכתב הסכמה זה בשמו/ה.',
  guardianFullNameLabel: 'שם מלא של ההורה / האפוטרופוס',
  guardianIdLabel: 'ת.ז. של ההורה / האפוטרופוס',
  guardianSignatureLabel: 'חתימת ההורה / האפוטרופוס',
  guardianDateLabel: 'תאריך אישור הורה / אפוטרופוס',
  confirmLabel: 'קראתי את כתב ההסכמה, השחרור מאחריות והוויתור על זכויות במלואו ואני חותם/ת עליו מרצוני החופשי.',
  submitBtn: 'שליחת כתב ההסכמה החתום',
  submittingBtn: 'שולח ושומר אישור חתום...',
  errorRequiredSignature: 'נא להוסיף חתימה (בשרטוט או בהקלדה) לפני השליחה.',
  errorGuardianRequired: 'למצולם/ת מתחת לגיל 18 יש למלא שם, ת.ז., תאריך וחתימת הורה/אפוטרופוס.',
  errorConfirmRequired: 'יש לסמן את אישור הקריאה וההסכמה לפני השליחה.',
  errorSubmitFallback: 'לא ניתן היה לשמור את הטופס כרגע. נא לנסות שוב או לפנות לצוות המרכז.',
  successTitle: 'כתב ההסכמה החתום נשמר בהצלחה',
  successBody: 'עותק חתום עם חותמת זמן נשלח לארכיון SimDream ואישור נשלח לכתובת הדוא״ל שהוזנה.',
  referenceLabel: 'מספר אסמכתא',
  signedAtLabel: 'מועד החתימה',
  printBtn: 'הדפסה / שמירה כ-PDF',
  newFormBtn: 'מילוי טופס למצולם נוסף',
  rulesLinkLabel: 'לקריאת פרק 15 המלא בתקנון',
  withdrawalNote: `הסכמה זו היא ולונטרית ואינה תנאי לקבלת שירות (סעיף 15.6). לבקשת ביטול שימוש עתידי לפי סעיף 15.7 ניתן לפנות אל ${EMAIL}.`,
};
