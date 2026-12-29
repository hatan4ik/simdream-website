import { FACILITY_INFO } from '@/lib/config/facility-info';
import type { LocalizedRecord } from '@/lib/i18n/translations';
import { PRO_COMPARISON_COPY, type ProComparisonCopy } from './pro-comparison-copy';

export interface ProCopy {
  heroBadge: string;
  heroTitle: string;
  heroSubtitle: string;
  heroCtaPrimary: string;
  heroCtaSecondary: string;
  trustFMC: string;
  trustMentors: string;
  trustIOS: string;
  trustZeroNoise: string;
  whyBadge: string;
  whyHeading: string;
  whySubtitle: string;
  whyCalloutTitle: string;
  whyCalloutDesc: string;
  whyPillars: Array<{
    title: string;
    desc: string;
  }>;
  bookDirectTitle: string;
  bookDirectSubtitle: string;
  /** Direct-booking labels take the registry price (AGENTS.md §8: never retype a price). */
  bookDirectCta: string;
  bookDirect60: string;
  bookDirect120: string;
  recreationalLink: string;
  perSession: string;
  iosReset: string;
  bookBtn: string;
  officialServicePage: string;
  recommendedBadge: string;
  interviewGuideBadge: string;
  interviewGuideTitle: string;
  interviewGuideDesc: string;
  sessionFlowLabel: string;
  interviewPackages: Array<{
    duration: string;
    title: string;
    slug: string;
    bestFor: string;
    flow: string;
  }>;
  interviewNote: string;
  techSpecsSummary: string;
  techSpecsVisualsTitle: string;
  techSpecsVisualsDesc: string;
  techSpecsControlsTitle: string;
  techSpecsControlsDesc: string;
  techSpecsLocationTitle: string;
  techSpecsLocationDesc: string;
  b2cBridgeBadge: string;
  b2cBridgeTitle: string;
  b2cBtn: string;
  b2bBtn: string;
  proTracksBadge: string;
  proTracksTitle: string;
  proTracksDesc: string;
  proTracksSessionsLabel: string;
  /** Optional Slavic paucal plural (2–4 sessions) so UI components carry zero hardcoded locale strings. */
  proTracksSessionsFewLabel?: string;
  proTracksStandardValueLabel: string;
  proTracksSavingsLabel: string;
  proTracksPerSessionLabel: string;
  proTracksFlexibility: string;
  proTracksCta: string;
  proTracksRedirecting: string;
  proTracksDispatch: string;
  proTracksDisclosure: string;
  comparison: ProComparisonCopy;
}

export const PRO_COPY: LocalizedRecord<ProCopy> = {
  en: {
    heroBadge: 'PROFESSIONAL TRAINING • AIRLINE ASSESSMENT SCREENING',
    heroTitle: 'Airline Simulator Assessment & Pilot Screening Prep',
    heroSubtitle:
      'Tailored for licensed pilots (PPL / CPL / ATPL), cadets, and airline applicants preparing for simulator screening evaluations (El Al, Arkia, Israir, Ryanair, Wizz Air & international carriers). Personalized visual and instrument flight training in a 1:1 scale Boeing 737 MAX flight deck.',
    heroCtaPrimary: 'Book Airline Assessment Prep (90 PRO)',
    heroCtaSecondary: 'Why Pilots Need Prep ↓',
    trustFMC: '1:1 Scale Boeing 737 MAX Cockpit',
    trustMentors: 'Licensed Pilot Instructor Mentors',
    trustIOS: 'Instant IOS Approach Resets',
    trustZeroNoise: 'Dedicated Noise-Free Sessions',
    whyBadge: 'CRITICAL SCREENING PREPARATION',
    whyHeading: 'Why Commercial Pilots Need Simulator Assessment Preparation',
    whySubtitle:
      'Airline simulator assessments are demanding elimination evaluations. An unsuccessful screening can delay your next opportunity by months. Here is why structured prep in our 1:1 Boeing 737 MAX flight deck gives you the decisive edge:',
    whyCalloutTitle: 'High-Stakes Assessment Reality',
    whyCalloutDesc:
      'Airline simulator examiners look past logbook totals — they evaluate how you hand-fly a swept-wing jet, manage workload, and hold SOP tolerances under assessment pressure. Pre-assessment rehearsal turns unfamiliarity into disciplined scan and muscle memory.',
    whyPillars: [
      {
        title: 'Raw Data Manual Flight Mastery (FD OFF, A/T OFF)',
        desc: 'Assessment examiners evaluate how you hand-fly without automation. Master Boeing 737 pitch & thrust tables, 45° steep turns, and raw-data ILS tracking within strict airline tolerances.',
      },
      {
        title: 'V1 Cut Engine Failure & QRH Discipline',
        desc: 'Engine failure at V1 decision speed requires immediate directional control, precise rudder trim, single-engine go-around capability, and structured Quick Reference Handbook (QRH) checklist discipline under pressure.',
      },
      {
        title: 'Precision & Non-Precision Instrument IFR',
        desc: 'Full FMS/CDU initialization, SID/STAR departures, published holding entries, LOC/DME and RNAV/RNP-AR approaches in low visibility and gusty crosswinds.',
      },
      {
        title: 'Licensed Pilot Instructor Mentorship & PM Coordination',
        desc: 'Train 1-on-1 with licensed pilot instructors who know current airline assessment profiles. Your instructor can act as Pilot Monitoring (PM) or step aside for your crew partner or personal instructor to rehearse your carrier’s exact MCC profile.',
      },
    ],
    bookDirectTitle: 'Ready to Secure Your Airline Assessment Session?',
    bookDirectSubtitle:
      'Choose your preparation duration below to enter the streamlined 2-step airline booking flow with zero add-on distractions.',
    bookDirectCta: 'Book Recommended 90-Minute Rehearsal ({price})',
    bookDirect60: '60m Focus · {price}',
    bookDirect120: '120m Extended · {price}',
    recreationalLink: 'Looking for Recreational & Gift Flight Packages? View Standard Packages →',
    perSession: '/ session',
    iosReset: 'Instant IOS Approach Resets',
    bookBtn: 'Book {title} ({price})',
    officialServicePage: 'View Service Page on simdream.co.il',
    recommendedBadge: 'RECOMMENDED FOR AIRLINE SCREENINGS',
    interviewGuideBadge: 'ATP / ATPL INTERVIEW PREPARATION',
    interviewGuideTitle: 'Practice for the simulator interview — not just cockpit time',
    interviewGuideDesc:
      'These PRO packages are built for ATP / ATPL candidates, cadets, and commercial pilots who want to practice the core skills evaluated in airline simulator assessments: manual flying, instrument procedures, non-normal situations, SOP discipline, and crew coordination. Choose the session length that matches the depth of practice you need.',
    sessionFlowLabel: 'Session flow: ',
    interviewPackages: [
      {
        duration: '60 minutes',
        title: 'Airline Interview Prep 60 PRO',
        slug: 'airline-prep-60-pro',
        bestFor:
          'Targeting one or two priorities before an interview or simulator assessment (Raw data, steep turns, specific profile).',
        flow: 'Short brief → focused raw-data or instrument profile → debrief with next steps.',
      },
      {
        duration: '90 minutes',
        title: 'Airline Interview Prep 90 PRO',
        slug: 'airline-prep-90-pro',
        bestFor:
          'Candidates who want a balanced, end-to-end rehearsal before their evaluation (Recommended standard for airline screenings).',
        flow: 'FMS setup → departure and raw data → engine or approach scenario → structured debrief.',
      },
      {
        duration: '120 minutes',
        title: 'Airline Interview Prep 120 PRO',
        slug: 'airline-assessment-prep',
        bestFor:
          'Deep preparation, PF/PM crew practice, full emergency scenarios, and time to repeat improvement areas.',
        flow: 'Multiple practice profiles → two-pilot workflow → repeat key exercises → detailed debrief.',
      },
    ],
    interviewNote:
      'Practical simulator coaching on our non-certified 3DoF Boeing 737 MAX at 36 Gershon Shatz St, Tel Aviv (session duration includes pre-flight briefing and debrief). Your SimDream captain can serve as Pilot Monitoring (PM) or step aside for your crew partner or personal instructor. SimDream is independent and not affiliated with or endorsed by any named airline. Sessions do not grant logged flight hours, a license, a type rating, or an airline-employment guarantee.',
    techSpecsSummary:
      'About SimDream & Boeing 737 MAX Simulator Technical Specifications (Click to Expand)',
    techSpecsVisualsTitle: 'Visual & Cockpit Shell',
    techSpecsVisualsDesc:
      '1:1 scale enclosed Boeing 737 MAX flight deck mounted on a 3DoF motion platform, with dynamic day/dusk/night conditions and authentic spatial sounds.',
    techSpecsControlsTitle: 'Flight Controls & Avionics',
    techSpecsControlsDesc:
      'Dual mechanically linked control columns, linked rudder pedals, motorized throttle quadrant (autothrottle), dual Sismo CDUs (FMC), and CPflight MCP.',
    techSpecsLocationTitle: 'Location & Scheduling',
    techSpecsLocationDesc: `Located at ${FACILITY_INFO.address.streetEn} (near Yehudit Light Rail & HaShalom Train Station). Direct contact: ${FACILITY_INFO.contact.phoneDisplay}.`,
    b2cBridgeBadge: 'LOOKING FOR EXPERIENCES OR B2B WORKSHOPS?',
    b2cBridgeTitle: 'Discover Recreational Flight Packages or Book Corporate CRM Workshops',
    b2cBtn: 'Flight Experiences & Gifts',
    b2bBtn: 'Corporate CRM Workshops',
    proTracksBadge: 'MULTI-SESSION AIRLINE INTERVIEW PREP',
    proTracksTitle: 'Multi-Session Prep Tracks Before Assessment Day',
    proTracksDesc:
      'One assessment rehearsal shows you where you stand. Three or five PRO sessions, paid once and booked when it suits you, let a licensed pilot instructor fix the weak points before the examiner finds them. The same noise-free PRO sessions, at a lower price per session.',
    proTracksSessionsLabel: 'PRO sessions',
    proTracksStandardValueLabel: '60 PRO base-rate value',
    proTracksSavingsLabel: 'you save',
    proTracksPerSessionLabel: 'per session',
    proTracksFlexibility: 'one payment · book each session whenever it suits you · no add-ons',
    proTracksCta: 'Start this PRO track',
    proTracksRedirecting: 'Redirecting to payment...',
    proTracksDispatch: 'Questions? Contact our team',
    proTracksDisclosure:
      'PRO track coaching is practical simulator preparation on a non-certified 3DoF device. It does not grant logged flight hours, a license, a type rating, assessment credit, or an airline-employment guarantee.',
    comparison: PRO_COMPARISON_COPY.en,
  },
  he: {
    heroBadge: 'הדרכה מקצועית לטייסים • הכנה למבדקי חברות תעופה (60 / 90 / 120 דקות)',
    heroTitle: 'הדרכה מקצועית לטייסים והכנה למבדקי סימולטור בחברות תעופה',
    heroSubtitle:
      'מיועד לטייסים בעלי רישיון (PPL / CPL / ATPL), בוגרי קורסי טיס ומועמדים למיוני קבלה בחברות תעופה (אל על, ישראייר, ארקיע, Ryanair, Wizz Air וחברות אירופאיות). אימונים מותאמים אישית בטיסה חזותית וטיסת מכשירים בתא טייס בואינג 737 MAX בקנה מידה 1:1 ברחוב גרשון שץ 36 תל אביב.',
    heroCtaPrimary: 'הזמנת אימון מבדק (90 PRO)',
    heroCtaSecondary: 'למה צריך הכנה למבדק? ↓',
    trustFMC: 'תא טייס בואינג 737 MAX בקנה מידה 1:1',
    trustMentors: 'טייסים ומדריכי טיסה בעלי רישיון כמדריכים',
    trustIOS: 'איפוס גישות מיידי בעמדת מדריך (IOS)',
    trustZeroNoise: 'סשן הדרכה ייעודי וממוקד ללא הסחות דעת',
    whyBadge: 'חשיבות ההכנה למבדק',
    whyHeading: 'למה טייסים מסחריים וקדטים חייבים הכנה מקצועית לסימולטור?',
    whySubtitle:
      'מבדקי סימולטור בחברות תעופה הם שלב סינון קריטי. כישלון במבדק עלול לעכב את האפשרות להיבחן שוב בחודשים ארוכים. אימון ממוקד בסימולטור הבואינג 737 MAX מסייע להגיע מוכנים, חדים ומדויקים ליום המבדק:',
    whyCalloutTitle: 'המציאות של מבדקי סימולטור',
    whyCalloutDesc:
      'בוחני חברות התעופה לא בודקים כמה שעות צברתם בסך הכל — הם בודקים כיצד אתם מתפעלים מטוס סילון כבד תחת עומס קיצוני ביום המבחן. אימון מקדים הופך לחץ לזיכרון שריר מדויק.',
    whyPillars: [
      {
        title: 'הטסת Raw Data ידנית מלאה (ללא Flight Director וללא מצערת אוטומטית)',
        desc: 'הבוחנים בחברות התעופה בודקים הטסה ידנית של מטוס סילון כבד ללא אוטומציה. תרגול מדויק של טבלאות Pitch & Thrust לבואינג 737, פניות 45° חדות, ושמירת נתיב ILS לפי סטיות מותרות של חברות התעופה.',
      },
      {
        title: 'תקלת מנוע ב-V1 (V1 Cut) ונהלי חירום QRH',
        desc: 'אובדן מנוע במהירות ההחלטה V1 דורש תגובה מיידית לשמירת ציר, קיזוז הגה כיוון מדויק, הליכה סביב במנוע בודד ותפעול נהלי חירום וספרי בד״ח (QRH) תחת עומס גבוה.',
      },
      {
        title: 'שליטה בגישות מכשירים מתקדמות (ILS, LOC/DME, RNP)',
        desc: 'הזנת FMS מלאה, תהליכי יציאה והצטרפות (SID/STAR), מעגלי המתנה (Holdings) והנמכות בראות מוגבלת ורוחות צד חזקות.',
      },
      {
        title: 'הדרכה עם טייס ומדריך מנוסה ותיאום צוות (MCC)',
        desc: 'אימון אחד-על-אחד עם טייס ומדריך מנוסה שמתפקד כטייס מנטר (PM) או פינוי המושב הימני לשותף צוות מטעמכם לתרגול פרופיל המיון המדויק של החברה.',
      },
    ],
    bookDirectTitle: 'מוכנים לשריין מועד לאימון הכנה למבדק?',
    bookDirectSubtitle:
      'בחרו את משך האימון הרצוי למעבר ישיר למערכת ההזמנות המקצועית והשקטה ללא הסחות דעת.',
    bookDirectCta: 'הזמנת אימון מבדק מומלץ (90 דק׳ — {price})',
    bookDirect60: 'מיקוד 60 דק׳ · {price}',
    bookDirect120: 'אימון מקיף 120 דק׳ · {price}',
    recreationalLink: 'מחפשים חבילות חוויה או מתנה לקהל הרחב? לחצו כאן ←',
    perSession: '/ סשן מקצועי',
    iosReset: 'עמדת IOS לאיפוס גישות מיידי',
    bookBtn: 'הזמנת {title} ({price})',
    officialServicePage: 'דף השירות הרשמי ב-simdream.co.il',
    recommendedBadge: 'המסלול המומלץ למיוני חברות תעופה',
    interviewGuideBadge: 'הכנה לראיון ולמבדק סימולטור',
    interviewGuideTitle: 'מתאמנים למבדק סימולטור — לא רק מזמינים זמן בתא הטייס',
    interviewGuideDesc:
      'חבילות ה-PRO בנויות עבור מועמדי ATP / ATPL, קדטים וטייסים מסחריים שרוצים לתרגל את המשימות שמופיעות בדרך כלל במיוני חברות תעופה: הטסה ידנית, ניווט מכשירים, ניהול תקלות, SOP ועבודת צוות. בחרו את משך הסשן לפי עומק התרגול הדרוש לכם.',
    sessionFlowLabel: 'מבנה הסשן: ',
    interviewPackages: [
      {
        duration: '60 דקות',
        title: 'הכנה למיוני חברות תעופה 60 PRO',
        slug: 'airline-prep-60-pro',
        bestFor:
          'למיקוד בנושא או שניים לפני ראיון או מבדק סימולטור (Raw Data, פניות חדות, גישה ספציפית).',
        flow: 'תדריך קצר ← Raw Data / גישת מכשירים ממוקדת ← דיבריף עם נקודות עבודה.',
      },
      {
        duration: '90 דקות',
        title: 'הכנה למיוני חברות תעופה 90 PRO',
        slug: 'airline-prep-90-pro',
        bestFor:
          'למועמדים שרוצים חזרה מלאה ומאוזנת לפני מבדק (הסטנדרט המומלץ ביותר למיונים).',
        flow: 'הגדרת FMS ← יציאה ו-Raw Data ← תרחיש מנוע / גישה ← דיבריף מובנה.',
      },
      {
        duration: '120 דקות',
        title: 'הכנה למיוני חברות תעופה 120 PRO',
        slug: 'airline-assessment-prep',
        bestFor:
          'לתרגול מעמיק, עבודה בצוות PF/PM, חזרה על תקלות וזמן לעיבוד נקודות לשיפור.',
        flow: 'כמה פרופילי תרגול ← תפעול שני טייסים ← חזרה על תרגילים ← דיבריף מפורט.',
      },
    ],
    interviewNote:
      'ההכנה היא אימון מעשי בסימולטור לא מוסמך (3DoF) ברחוב גרשון שץ 36 תל אביב (משך הסשן כולל תדריך מקדים ותחקיר), עם אפשרות לצוות שני או מדריך אישי. SimDream פועל באופן עצמאי ואינו קשור לחברות התעופה המוזכרות או מאושר מטעמן. האימון אינו מקנה שעות טיסה רשמיות, רישיון, הגדר סוג או הבטחת קבלה לחברת תעופה.',
    techSpecsSummary:
      'אודות מרכז הסימולטור ומפרט טכני של תא הטייס בואינג 737 MAX (לחצו לצפייה)',
    techSpecsVisualsTitle: 'תצוגה פנורמית ומבנה',
    techSpecsVisualsDesc:
      'תא טייס סגור בקנה מידה 1:1 של בואינג 737 MAX על פלטפורמת תנועה 3DoF, עם תנאי יום/לילה דינמיים ומערכת שמע היקפית מתקדמת.',
    techSpecsControlsTitle: 'הגאים, מצערות ואוויוניקה',
    techSpecsControlsDesc:
      'שני הגאים מקושרים מכנית, דוושות כיוון מקושרות, מצערות ממונעות אוטומטית (Motorized Autothrottle), מחשב FMS/CDU כפול ופאנל טייס אוטומטי MCP.',
    techSpecsLocationTitle: 'מיקום ותיאום הגעה',
    techSpecsLocationDesc: `מרכז SimDream ממוקם ברחוב ${FACILITY_INFO.address.streetHe} (סמוך לתחנת הרכבת הקלה יהודית ותחנת רכבת השלום). טלפון לתיאום: ${FACILITY_INFO.contact.phoneDisplay}.`,
    b2cBridgeBadge: 'מחפשים חבילות טיסה חווייתיות או סדנאות לחברות?',
    b2cBridgeTitle: 'גלו את חבילות הטיסה לקהל הרחב או הזמינו סדנת CRM לצוותי הנהלה',
    b2cBtn: 'חבילות טיסה ומתנה',
    b2bBtn: 'סדנאות CRM לחברות',
    proTracksBadge: 'הכנה למיוני חברות תעופה · מסלולי PRO',
    proTracksTitle: 'מתאמנים יותר מפעם אחת לפני המבדק האמיתי',
    proTracksDesc:
      'אימון מבדק אחד מראה לכם איפה אתם עומדים. שלושה או חמישה אימוני PRO, בתשלום אחד ובתיאום כשמתאים לכם, נותנים לטייס ומדריך מנוסה לתקן את נקודות התורפה לפני שהבוחן מוצא אותן. אותם אימוני PRO נקיים מרעש, במחיר נמוך יותר לאימון.',
    proTracksSessionsLabel: 'אימוני PRO',
    proTracksStandardValueLabel: 'שווי לפי תעריף בסיס 60 PRO',
    proTracksSavingsLabel: 'אתם חוסכים',
    proTracksPerSessionLabel: 'לאימון',
    proTracksFlexibility: 'תשלום אחד · מתאמים כל אימון כשמתאים לכם · ללא תוספות',
    proTracksCta: 'להתחיל מסלול PRO זה',
    proTracksRedirecting: 'מעביר לתשלום...',
    proTracksDispatch: 'שאלות? פנו למבצעים',
    proTracksDisclosure:
      'אימוני מסלולי PRO הם הכנה מעשית בסימולטור לא מוסמך (3DoF). הם אינם מקנים שעות טיסה רשמיות, רישיון, הגדר סוג, זיכוי למבדק או הבטחת העסקה בחברת תעופה.',
    comparison: PRO_COMPARISON_COPY.he,
  },
  ru: {
    heroBadge: 'ПРОФЕССИОНАЛЬНАЯ ПОДГОТОВКА • ОТБОР В АВИАКОМПАНИИ (60 / 90 / 120 МИН)',
    heroTitle: 'Подготовка пилотов к тренажёрному отбору в авиакомпании',
    heroSubtitle:
      'Для лицензированных пилотов (PPL / CPL / ATPL), выпускников лётных школ и кандидатов на отбор в авиакомпании (El Al, Arkia, Israir, Wizz Air, Ryanair и международные перевозчики). Индивидуальные тренировки по ПВП и ППП (VFR / IFR) в полноразмерной кабине Boeing 737 MAX (1:1) в Тель-Авиве.',
    heroCtaPrimary: 'Записаться на тренировку 90 PRO',
    heroCtaSecondary: 'Зачем готовиться заранее ↓',
    trustFMC: 'Кабина Boeing 737 MAX масштаба 1:1',
    trustMentors: 'Лицензированные пилоты-инструкторы',
    trustIOS: 'Мгновенный перезапуск захода с пульта инструктора (IOS)',
    trustZeroNoise: 'Чистый рабочий формат — без лишних опций',
    whyBadge: 'ЗАЧЕМ НУЖНА ПОДГОТОВКА',
    whyHeading: 'Зачем коммерческому пилоту предварительная тренировка на тренажёре',
    whySubtitle:
      'Тренажёрная проверка — один из самых серьёзных фильтров при приёме в авиакомпанию. Неудачная попытка может надолго отложить повторное приглашение на отбор. Целенаправленная тренировка в кабине Boeing 737 MAX снимает фактор новизны и даёт весомое преимущество:',
    whyCalloutTitle: 'Как на самом деле проходит отбор',
    whyCalloutDesc:
      'Экзаменатор смотрит не на цифры в лётной книжке, а на то, как вы держите тяжёлый реактивный лайнер руками, распределяете внимание и соблюдаете SOP под давлением. Предварительная практика в кабине убирает суету — остаются точный расчёт и выверенный навык.',
    whyPillars: [
      {
        title: 'Ручное пилотирование по приборам (Raw Data: FD OFF, A/T OFF)',
        desc: 'На проверке оценивают умение вести реактивный лайнер Boeing 737 MAX руками без директоров и автомата тяги. Отрабатываем таблицы тангажа и тяги (Pitch & Thrust) Boeing 737, глубокие виражи с креном 45° и выдерживание ILS в строгих допусках авиакомпании.',
      },
      {
        title: 'Отказ двигателя на V1 (V1 Cut) и работа по QRH',
        desc: 'Отказ двигателя на скорости принятия решения V1 требует мгновенного парирования разворота педалями, точного триммирования, ухода на второй круг на одном двигателе и спокойной, последовательной работы по QRH при высокой нагрузке.',
      },
      {
        title: 'Точные и неточные приборные заходы (ILS, LOC/DME, RNAV/RNP)',
        desc: 'Полная подготовка FMS/CDU, схемы выхода и прибытия SID/STAR, входы в зоны ожидания и заходы при низкой видимости и порывистом боковом ветре.',
      },
      {
        title: 'Лицензированный пилот-инструктор в правом кресле и взаимодействие в экипаже (MCC)',
        desc: 'Занятие ведёт лицензированный пилот-инструктор, знающий актуальные профили отборов. Он может работать с вами в роли Pilot Monitoring (PM) — либо уступить правое кресло вашему напарнику или личному инструктору для отработки профиля нужной авиакомпании.',
      },
    ],
    bookDirectTitle: 'Готовы назначить тренировку PRO?',
    bookDirectSubtitle:
      'Выберите длительность сессии — вы сразу перейдёте к короткой двухшаговой записи без посторонних опций.',
    bookDirectCta: 'Выбрать оптимальный формат 90 PRO ({price})',
    bookDirect60: '60 мин · точечная отработка · {price}',
    bookDirect120: '120 мин · углублённый разбор · {price}',
    recreationalLink: 'Ищете ознакомительный или подарочный полёт? Все программы →',
    perSession: '/ сессия',
    iosReset: 'Мгновенный перезапуск захода с пульта IOS',
    bookBtn: 'Забронировать {title} ({price})',
    officialServicePage: 'Страница услуги на сайте simdream.co.il',
    recommendedBadge: 'ОПТИМАЛЬНЫЙ ФОРМАТ ДЛЯ ОТБОРА',
    interviewGuideBadge: 'ПОДГОТОВКА К ОТБОРУ ATP / ATPL',
    interviewGuideTitle: 'Отработка реального отбора, а не просто время в кабине',
    interviewGuideDesc:
      'Сессии PRO рассчитаны на кандидатов ATP / ATPL, выпускников лётных училищ и коммерческих пилотов. Вы отрабатываете ровно то, что проверяют на отборе: ручное пилотирование без директоров (Raw Data), приборные процедуры, отказы, дисциплину SOP и работу в экипаже. Выберите длительность под ваши задачи.',
    sessionFlowLabel: 'Ход занятия: ',
    interviewPackages: [
      {
        duration: '60 минут',
        title: 'Подготовка к отбору 60 PRO',
        slug: 'airline-prep-60-pro',
        bestFor:
          'Точечная отработка одного-двух элементов перед отбором: Raw Data, глубокие виражи или конкретный заход.',
        flow: 'Короткий брифинг → профиль Raw Data или приборный заход → разбор ошибок и план доработки.',
      },
      {
        duration: '90 минут',
        title: 'Подготовка к отбору 90 PRO',
        slug: 'airline-prep-90-pro',
        bestFor:
          'Полноценная репетиция контрольного полёта от начала до конца — рекомендуемый формат перед отбором.',
        flow: 'Подготовка FMS → взлёт и Raw Data → отказ двигателя или сложный заход → подробный разбор.',
      },
      {
        duration: '120 минут',
        title: 'Подготовка к отбору 120 PRO',
        slug: 'airline-assessment-prep',
        bestFor:
          'Глубокая подготовка: работа в паре PF/PM, полные аварийные сценарии и время на повтор сложных элементов.',
        flow: 'Несколько профилей → взаимодействие двух пилотов → повтор ключевых упражнений → детальный разбор.',
      },
    ],
    interviewNote:
      'Практическая подготовка на несертифицированном тренажёре Boeing 737 MAX (3DoF) в Тель-Авиве (ул. Гершона Шаца, 36; длительность сессии включает брифинг и разбор). Инструктор SimDream работает с вами как Pilot Monitoring (PM) или уступает правое кресло вашему напарнику либо личному инструктору. SimDream — независимый центр, не аффилированный ни с одной из упомянутых авиакомпаний. Занятия не засчитываются в официальный налёт и не дают свидетельства пилота, допуска к типу ВС (Type Rating) или гарантии приёма в авиакомпанию.',
    techSpecsSummary:
      'О центре SimDream и характеристики тренажёра Boeing 737 MAX (развернуть)',
    techSpecsVisualsTitle: 'Визуальная система и кабина',
    techSpecsVisualsDesc:
      'Закрытая кабина Boeing 737 MAX в масштабе 1:1 на подвижной платформе 3DoF, динамическое освещение (день, сумерки, ночь) и объёмная акустика кабины.',
    techSpecsControlsTitle: 'Органы управления и авионика',
    techSpecsControlsDesc:
      'Сдвоенные механически связанные штурвальные колонки и педали, моторизованный блок РУД с автоматом тяги, два пульта Sismo CDU (FMC) и панель автопилота CPflight MCP.',
    techSpecsLocationTitle: 'Адрес и бронирование',
    techSpecsLocationDesc: `Тель-Авив, ул. Гершона Шаца, 36 — рядом со станцией трамвая «Йегудит» и ж/д станцией «Ха-Шалом». Только по предварительной записи. Телефон: ${FACILITY_INFO.contact.phoneDisplay}.`,
    b2cBridgeBadge: 'ИЩЕТЕ ПОДАРОЧНЫЙ ПОЛЁТ ИЛИ КОРПОРАТИВНЫЙ ТРЕНИНГ?',
    b2cBridgeTitle: 'Любительские программы полётов и корпоративные тренинги CRM',
    b2cBtn: 'Ознакомительные и подарочные полёты',
    b2bBtn: 'Корпоративные тренинги CRM',
    proTracksBadge: 'СЕРИИ ЗАНЯТИЙ · ПОДГОТОВКА К ОТБОРУ PRO',
    proTracksTitle: 'Серия тренировок перед днём отбора',
    proTracksDesc:
      'Одна тренировка показывает, где вы находитесь сейчас. Три или пять сессий PRO — с разовой оплатой и свободным выбором дат — позволяют вместе с лицензированным пилотом-инструктором закрыть слабые места до того, как их заметит экзаменатор. Тот же рабочий формат без отвлечений, но дешевле за каждую сессию.',
    proTracksSessionsLabel: 'сессий PRO',
    proTracksSessionsFewLabel: 'сессии PRO',
    proTracksStandardValueLabel: 'по базовой ставке 60 PRO',
    proTracksSavingsLabel: 'ваша экономия',
    proTracksPerSessionLabel: 'сессия',
    proTracksFlexibility: 'одна оплата · свободный выбор дат · ничего лишнего',
    proTracksCta: 'Выбрать эту серию PRO',
    proTracksRedirecting: 'Переход к оплате...',
    proTracksDispatch: 'Есть вопросы? Свяжитесь с нами',
    proTracksDisclosure:
      'Серии PRO — практическая подготовка на несертифицированном тренажёре (3DoF). Занятия не засчитываются в официальный налёт и не дают свидетельства пилота, допуска к типу ВС (Type Rating), зачёта на отборе или гарантии трудоустройства в авиакомпании.',
    comparison: PRO_COMPARISON_COPY.ru,
  },
  fr: {
    heroBadge: 'FORMATION PROFESSIONNELLE • PRÉPARATION AUX SÉLECTIONS (60 / 90 / 120 MIN)',
    heroTitle: 'Entraînement Professionnel — Préparation aux Sélections et Évaluations',
    heroSubtitle:
      'Conçu pour les pilotes brevetés (PPL / CPL / ATPL), cadets et candidats préparant les sélections en compagnie aérienne (El Al, Arkia, Israir, Wizz Air, Ryanair et transporteurs internationaux). Entraînement personnalisé VFR et IFR dans un cockpit Boeing 737 MAX à l’échelle 1:1 à Tel Aviv.',
    heroCtaPrimary: 'Réserver la préparation aux sélections (90 PRO)',
    heroCtaSecondary: 'Pourquoi une préparation est indispensable ↓',
    trustFMC: 'Cockpit Boeing 737 MAX échelle 1:1',
    trustMentors: 'Pilotes instructeurs brevetés',
    trustIOS: 'Repositionnements instantanés via console IOS',
    trustZeroNoise: 'Créneaux dédiés 100% professionnels',
    whyBadge: 'ENJEUX DES SÉLECTIONS EN COMPAGNIE',
    whyHeading: 'Pourquoi les pilotes professionnels ont besoin d’une préparation sur simulateur',
    whySubtitle:
      'L’évaluation en simulateur lors des sélections en compagnie aérienne est éliminatoire et sans compromis. Un échec entraîne généralement un gel des candidatures de 6 à 12 mois. Une préparation ciblée dans notre cockpit Boeing 737 MAX vous offre l’avantage décisif pour réussir dès la première tentative :',
    whyCalloutTitle: 'La réalité des évaluations en simulateur',
    whyCalloutDesc:
      'Les examinateurs n’évaluent pas le volume total de votre carnet de vol — ils jugent votre capacité à piloter manuellement un jet lourd sous forte charge de travail. L’entraînement préalable transforme le stress en réflexes automatiques.',
    whyPillars: [
      {
        title: 'Maîtrise du vol manuel en Raw Data (sans directeur de vol ni automanette)',
        desc: 'Les examinateurs évaluent votre pilotage manuel d’un avion de ligne de 70 tonnes sans automatismes. Maîtrisez les assiettes et poussées Boeing 737, les virages à 45° et le suivi ILS manuel selon les tolérances strictes des compagnies.',
      },
      {
        title: 'Panne moteur à V1 (V1 Cut) et gestion du QRH',
        desc: 'La panne moteur à la vitesse de décision exige un contrôle directionnel immédiat, une compensation précise au palonnier, une remise de gaz monomoteur et l’exécution rigoureuse des listes QRH sous stress.',
      },
      {
        title: 'Procédures aux instruments de précision et classiques (ILS, LOC, RNP)',
        desc: 'Initialisation complète du FMS/CDU, départs SID/STAR, hippodromes d’attente et approches par fort vent de travers et faible visibilité.',
      },
      {
        title: 'Coaching par des pilotes brevetés et coordination en équipage (MCC)',
        desc: 'Entraînement individuel avec un pilote breveté expérimenté agissant comme Pilot Monitoring (PM), ou venez avec votre binôme pour répéter le profil exact de votre compagnie cible.',
      },
    ],
    bookDirectTitle: 'Prêt à réserver votre créneau de préparation ?',
    bookDirectSubtitle:
      'Sélectionnez la durée de votre session pour accéder directement au parcours de réservation professionnel sans options superflues.',
    bookDirectCta: 'Réserver la répétition recommandée (90 min — {price})',
    bookDirect60: 'Session ciblée 60 min · {price}',
    bookDirect120: 'Session complète 120 min · {price}',
    recreationalLink: 'Vous cherchez des vols découverte ou cadeaux ? Formules grand public →',
    perSession: '/ session',
    iosReset: 'Repositionnements instantanés via console instructeur IOS',
    bookBtn: 'Réserver {title} ({price})',
    officialServicePage: 'Voir la page officielle sur simdream.co.il',
    recommendedBadge: 'STANDARD RECOMMANDÉ POUR LES SÉLECTIONS',
    interviewGuideBadge: 'PRÉPARATION AUX ENTRETIENS ET SÉLECTIONS ATP / ATPL',
    interviewGuideTitle: 'Entraînez-vous pour les sélections — pas seulement du temps de vol',
    interviewGuideDesc:
      'Ces packs PRO sont conçus pour les candidats ATP / ATPL, cadets et pilotes professionnels préparant les sélections : pilotage manuel brut, procédures aux instruments, pannes, respect des SOP et coordination équipage. Choisissez la durée adaptée à vos objectifs.',
    sessionFlowLabel: 'Déroulement de la session : ',
    interviewPackages: [
      {
        duration: '60 minutes',
        title: 'Airline Interview Prep 60 PRO',
        slug: 'airline-prep-60-pro',
        bestFor:
          'Ciblage d’une ou deux priorités avant un entretien ou une évaluation sur simulateur (Raw data, virages serrés, approche spécifique).',
        flow: 'Briefing court → profil Raw Data ou instruments ciblé → débriefing structuré.',
      },
      {
        duration: '90 minutes',
        title: 'Airline Interview Prep 90 PRO',
        slug: 'airline-prep-90-pro',
        bestFor:
          'Répétition complète et équilibrée d’une évaluation en compagnie aérienne (Standard recommandé pour les sélections).',
        flow: 'Initialisation FMS → départ et Raw Data → panne moteur / approche → débriefing complet.',
      },
      {
        duration: '120 minutes',
        title: 'Airline Interview Prep 120 PRO',
        slug: 'airline-assessment-prep',
        bestFor:
          'Préparation approfondie, coordination PF/PM, gestion des pannes et répétition des exercices clés.',
        flow: 'Profils multiples → travail en équipage deux pilotes → répétition des points clés → débriefing détaillé.',
      },
    ],
    interviewNote:
      'Coaching pratique adapté à vos objectifs sur simulateur Boeing 737 MAX au 36 rue Gershon Shatz, Tel Aviv, avec flexibilité instructeur / PM.',
    techSpecsSummary:
      'À propos de SimDream et spécifications techniques du simulateur Boeing 737 MAX (cliquer pour ouvrir)',
    techSpecsVisualsTitle: 'Système visuel et structure cockpit',
    techSpecsVisualsDesc:
      'Cockpit fermé échelle 1:1 de Boeing 737 MAX monté sur une plateforme de mouvement 3DoF, avec conditions dynamiques jour/nuit et acoustique spatiale immersive.',
    techSpecsControlsTitle: 'Commandes de vol et avionique',
    techSpecsControlsDesc:
      'Colonnes de commandes couplées mécaniquement, palonniers couplés, manette des gaz motorisée, double FMC/CDU Sismo et panneau MCP CPflight.',
    techSpecsLocationTitle: 'Emplacement et réservation',
    techSpecsLocationDesc: `Situé au ${FACILITY_INFO.address.streetEn} (proche tramway Yehudit et gare HaShalom). Contact direct : ${FACILITY_INFO.contact.phoneDisplay}.`,
    b2cBridgeBadge: 'VOUS CHERCHEZ DES VOLS DÉCOUVERTE OU DES WORKSHOPS B2B ?',
    b2cBridgeTitle: 'Découvrez les packs de vol pour tous ou réservez un atelier CRM pour votre équipe',
    b2cBtn: 'Expériences de vol (B2C)',
    b2bBtn: 'Workshops CRM Entreprise (B2B)',
    proTracksBadge: 'PRÉPARATION SÉLECTION · PARCOURS PRO',
    proTracksTitle: 'Répétez plus d’une fois avant la vraie évaluation',
    proTracksDesc:
      'Une répétition d’évaluation vous montre où vous en êtes. Trois ou cinq séances PRO, réglées en une fois et réservées quand cela vous convient, laissent un commandant de compagnie en activité corriger les points faibles avant que l’examinateur ne les trouve. Les mêmes séances PRO sans distraction, à un prix inférieur par séance.',
    proTracksSessionsLabel: 'séances PRO',
    proTracksStandardValueLabel: 'valeur des séances à l’unité',
    proTracksSavingsLabel: 'vous économisez',
    proTracksPerSessionLabel: 'par séance',
    proTracksFlexibility: 'un seul paiement · chaque séance quand cela vous convient · sans options',
    proTracksCta: 'Commencer ce parcours PRO',
    proTracksRedirecting: 'Redirection vers le paiement...',
    proTracksDispatch: 'Une question ? Consulter le Dispatch',
    proTracksDisclosure:
      'Les parcours PRO sont une préparation pratique sur simulateur. Ils ne délivrent ni heures de vol officielles, ni licence, ni qualification de type, ni crédit de sélection.',
    comparison: PRO_COMPARISON_COPY.fr,
  },
  ar: {
    heroBadge: 'تدريب احترافي للطيارين • التحضير لاختبارات شركات الطيران (60 / 90 / 120 دقيقة)',
    heroTitle: 'تدريب احترافي للطيارين والتحضير لاختبارات المحاكاة في شركات الطيران',
    heroSubtitle:
      'مخصص للطيارين المرخصين (PPL / CPL / ATPL)، والخريجين الجدد، والطيارين المتقدمين لاختبارات التقييم في شركات الطيران (إل عال، أركيا، يسرائير، ويز إير، رايان إير وشركات الطيران الدولية). تدريب فردي مكثف على الطيران البصري والآلي في قمرة بوينغ 737 ماكس بمقياس 1:1 في تل أبيب.',
    heroCtaPrimary: 'حجز تدريب التقييم (90 PRO)',
    heroCtaSecondary: 'لماذا يحتاج الطيارون إلى التحضير؟ ↓',
    trustFMC: 'قمرة بوينغ 737 ماكس بمقياس 1:1',
    trustMentors: 'مدربون من طيارين مرخصين الخطوط الجوية',
    trustIOS: 'إعادة ضبط فورية لمسارات الاقتراب عبر محطة IOS',
    trustZeroNoise: 'جلسات تدريب احترافية بدون مشتتات',
    whyBadge: 'أهمية التحضير لاختبارات المحاكاة',
    whyHeading: 'لماذا يحتاج الطيارون التجاريون والمتدربون إلى تحضير مسبق في جهاز المحاكاة؟',
    whySubtitle:
      'تعد اختبارات فحص المحاكاة في شركات الطيران مرحلة تصفية حاسمة لا مجال فيها للخطأ. وغالباً ما يؤدي الإخفاق في الفحص إلى تجميد تقديم الطلبات لمدة تتراوح بين 6 إلى 12 شهراً. التدريب المنهجي في قمرة بوينغ 737 ماكس يمنحكم الميزة الحاسمة للنجاح من المحاولة الأولى:',
    whyCalloutTitle: 'واقع اختبارات الفحص في شركات الطيران',
    whyCalloutDesc:
      'لا ينظر فاحصو شركات الطيران إلى مجمل ساعات الطيران المسجلة لديك فحسب — بل يختبرون قدرتك الدقيقة على قيادة طائرة ركاب نفاثة ضخمة تحت وطأة الضغط العالي. التدريب المسبق يحول التوتر إلى ذاكرة عضلية وثقة مطلقة.',
    whyPillars: [
      {
        title: 'إتقان الطيران اليدوي بدون أجهزة توجيه (FD OFF, A/T OFF)',
        desc: 'يقيم الفاحصون قدرتك على قيادة طائرة ركاب نفاثة تزن 70 طناً يدوياً بدون طيار آلي أو موجهات. أتقن جداول زوايا الميل والدفع لطائرات بوينغ 737، والالتفاف بزاوية 45 درجة، وتتبع مسار ILS وفق معايير الشركات الدقيقة.',
      },
      {
        title: 'عطل المحرك عند سرعة القرار V1 وإجراءات QRH',
        desc: 'فقدان المحرك عند سرعة V1 يتطلب استجابة فورية لحفظ اتجاه المدرج، واستخدام دقيق لموازن التوجيه، وإجراء الذهاب حولاً بمحرك واحد، وتطبيق قوائم فحص QRH المنظمة تحت الضغط.',
      },
      {
        title: 'إتقان اقترابات الطيران الآلي الدقيقة وغير الدقيقة',
        desc: 'برمجة كاملة لـ FMS/CDU، مسارات SID/STAR، مناطق الانتظار، واقترابات ILS وRNAV/RNP في ظروف الرؤية المحدودة والرياح الجانبية.',
      },
      {
        title: 'إرشاد من طيارين مرخصين وتنسيق الطاقم (MCC)',
        desc: 'تدريب فردي مباشر مع كابتن طيران تجاري متمرس يعمل كطيار مراقب (PM)، أو التدرب مع شريكك في الطيران لتكرار ملف الاختبار الدقيق للشركة المستهدفة.',
      },
    ],
    bookDirectTitle: 'هل أنت مستعد لتأكيد موعد تدريب التقييم؟',
    bookDirectSubtitle:
      'اختر مدة الجلسة المطلوبة للانتقال المباشر إلى نظام الحجز الاحترافي دون أي خيارات غير ضرورية.',
    bookDirectCta: 'حجز جلسة التقييم الموصى بها (90 دقيقة — {price})',
    bookDirect60: 'جلسة مركزة 60 دقيقة · {price}',
    bookDirect120: 'جلسة شاملة 120 دقيقة · {price}',
    recreationalLink: 'هل تبحث عن باقات الطيران الترفيهية أو الهدايا؟ شاهد الباقات العامة ←',
    perSession: '/ جلسة',
    iosReset: 'إعادة ضبط فورية لمسارات الاقتراب عبر محطة المدرب IOS',
    bookBtn: 'حجز {title} ({price})',
    officialServicePage: 'عرض صفحة الخدمة على موقع simdream.co.il',
    recommendedBadge: 'الخيار الموصى به لاختبارات شركات الطيران',
    interviewGuideBadge: 'التحضير لمقابلات واختبارات المحاكاة ATP / ATPL',
    interviewGuideTitle: 'تدرب على اختبار المحاكاة الفعلي — وليس مجرد قضاء وقت في القمرة',
    interviewGuideDesc:
      'صُممت باقات PRO لمرشحي رخص ATP / ATPL والطيارين المتدربين والمهنيين الراغبين في ممارسة المهام المطلوبة في اختبارات شركات الطيران: الطيران اليدوي بدون مساعدات آلية، إجراءات الأجهزة، حالات الطوارئ، معايير SOP، والتنسيق بين أفراد الطاقم.',
    sessionFlowLabel: 'تسلسل الجلسة: ',
    interviewPackages: [
      {
        duration: '60 دقيقة',
        title: 'Airline Interview Prep 60 PRO',
        slug: 'airline-prep-60-pro',
        bestFor:
          'للتركيز على موضوع أو موضوعين محددين قبل مقابلة التقييم (Raw Data، الالتفاف الحاد، اقتراب محدد).',
        flow: 'موجز قصير → تدريب مركز على Raw Data أو الأجهزة → تحليل الأداء ونقاط التطوير.',
      },
      {
        duration: '90 دقيقة',
        title: 'Airline Interview Prep 90 PRO',
        slug: 'airline-prep-90-pro',
        bestFor:
          'محاكاة شاملة ومتوازنة لاختبار التقييم الكامل قبل موعد الفحص (المعيار الموصى به).',
        flow: 'برمجة FMS → الإقلاع والطيران اليدوي → سيناريو عطل محرك / اقتراب → تقييم منهجي.',
      },
      {
        duration: '120 دقيقة',
        title: 'Airline Interview Prep 120 PRO',
        slug: 'airline-assessment-prep',
        bestFor:
          'تدريب معمق، وممارسة العمل الثنائي PF/PM، وإعادة تكرار حالات الطوارئ والنقاط الحرجة.',
        flow: 'عدة مسارات تدريبية → توزيع المهام كطاقم طيارين → تكرار التمارين → تقرير تفصيلي.',
      },
    ],
    interviewNote:
      'تدريب عملي مخصص وموجه لأهدافك على جهاز محاكاة بوينغ 737 ماكس في شارع غيرشون شاتس 36، تل أبيب، مع مرونة المدرب أو شريك الطيران.',
    techSpecsSummary:
      'حول مركز سيم دريم والمواصفات الفنية لقمرة بوينغ 737 ماكس (انقر للتوسيع)',
    techSpecsVisualsTitle: 'نظام العرض البانورامي وهيكل القمرة',
    techSpecsVisualsDesc:
      'قمرة قيادة مغلقة بمقياس 1:1 لطائرة بوينغ 737 ماكس مثبتة على منصة حركة 3DoF، مع ظروف إضاءة ديناميكية وتأثيرات صوتية واقعية.',
    techSpecsControlsTitle: 'أدوات التحكم وإلكترونيات الطيران',
    techSpecsControlsDesc:
      'مقاود تحكم مزدوجة ومقترنة ميكانيكياً، دواسات توجيه مقترنة، أذرع دفع آلية، جهازا FMS/CDU ولوحة الطيار الآلي MCP.',
    techSpecsLocationTitle: 'الموقع والتنسيق',
    techSpecsLocationDesc: `يقع مركز SimDream في شارع ${FACILITY_INFO.address.streetEn} (بالقرب من محطة القطار الخفيف يهوديت ومحطة قطار ههشالوم). هاتف: ${FACILITY_INFO.contact.phoneDisplay}.`,
    b2cBridgeBadge: 'هل تبحث عن رحلات تجريبية أو ورش عمل للشركات؟',
    b2cBridgeTitle: 'اكتشف باقات الطيران العامة أو احجز ورشة عمل CRM لفرق القيادة',
    b2cBtn: 'تجارب الطيران والهدايا (B2C)',
    b2bBtn: 'ورش عمل CRM للشركات (B2B)',
    proTracksBadge: 'الإعداد لمقابلات شركات الطيران · مسارات PRO',
    proTracksTitle: 'تدرّبوا أكثر من مرة قبل التقييم الحقيقي',
    proTracksDesc:
      'تجربة تقييم واحدة تُظهر لكم أين تقفون. ثلاث أو خمس جلسات PRO، بدفعة واحدة وبحجز في الوقت الذي يناسبكم، تتيح لكابتن عامل في شركة طيران إصلاح نقاط الضعف قبل أن يجدها الممتحن. جلسات PRO نفسها دون تشويش، وبسعر أقل للجلسة.',
    proTracksSessionsLabel: 'جلسات PRO',
    proTracksStandardValueLabel: 'قيمة الجلسات الفردية',
    proTracksSavingsLabel: 'توفرون',
    proTracksPerSessionLabel: 'للجلسة',
    proTracksFlexibility: 'دفعة واحدة · كل جلسة في الوقت الذي يناسبكم · بدون إضافات',
    proTracksCta: 'ابدؤوا مسار PRO هذا',
    proTracksRedirecting: 'جارٍ التحويل للدفع...',
    proTracksDispatch: 'أسئلة؟ تواصلوا مع العمليات',
    proTracksDisclosure:
      'مسارات PRO هي إعداد عملي على جهاز المحاكاة. لا تمنح ساعات طيران مسجلة أو رخصة أو تأهيلاً على طراز أو رصيداً لاختبار.',
    comparison: PRO_COMPARISON_COPY.ar,
  },
  es: {
    heroBadge: 'ENTRENAMIENTO PROFESIONAL • EVALUACIONES DE AEROLÍNEAS',
    heroTitle: 'Entrenamiento Profesional — Preparación para Evaluaciones y Pruebas de Simulador de Aerolíneas',
    heroSubtitle:
      'Diseñado para pilotos comerciales con licencia (PPL / CPL / ATPL), cadetes y aspirantes a aerolíneas que preparan evaluaciones de simulador (El Al, Arkia, Israir, Ryanair, Wizz Air y compañías internacionales). Entrenamiento visual e instrumental personalizado en una cabina Boeing 737 MAX a escala 1:1.',
    heroCtaPrimary: 'Reservar Preparación de Evaluación (90 PRO)',
    heroCtaSecondary: '¿Por qué los pilotos necesitan preparación? ↓',
    trustFMC: 'Cabina Boeing 737 MAX a escala 1:1',
    trustMentors: 'Pilotos instructores con licencia como instructores',
    trustIOS: 'Reinicios instantáneos de aproximación en IOS',
    trustZeroNoise: 'Sesiones dedicadas sin distracciones',
    whyBadge: 'PREPARACIÓN CRÍTICA DE SELECCIÓN',
    whyHeading: 'Por qué los pilotos comerciales necesitan preparación para pruebas de simulador',
    whySubtitle:
      'Las pruebas en simulador de las aerolíneas son evaluaciones eliminatorias sin margen de error. Un solo fallo suele implicar un bloqueo de 6 a 12 meses antes de volver a presentarse. Así es como una preparación estructurada en nuestra cabina Boeing 737 MAX a escala 1:1 te da la ventaja decisiva:',
    whyCalloutTitle: 'La realidad de una prueba de selección',
    whyCalloutDesc:
      'Los examinadores de aerolíneas no evalúan cuántas horas acumulas en el libro de vuelo: evalúan cómo manejas 70 toneladas de reactor de ala en flecha bajo alta presión desde el primer minuto. La práctica previa convierte la tensión en memoria muscular automatizada.',
    whyPillars: [
      {
        title: 'Dominio del vuelo manual en Raw Data (FD OFF, A/T OFF)',
        desc: 'Los examinadores evalúan tu vuelo manual sin automatización. Domina las tablas de actitud y empuje del Boeing 737, virajes escarpados de 45° y seguimiento ILS en raw data dentro de tolerancias estrictas de aerolínea.',
      },
      {
        title: 'Fallo de motor en V1 (V1 Cut) y disciplina de QRH',
        desc: 'Un fallo de motor a velocidad de decisión V1 exige control direccional inmediato, compensación precisa de timón, motor y al aire con un solo motor y ejecución ordenada del Quick Reference Handbook (QRH) bajo presión.',
      },
      {
        title: 'Procedimientos instrumentales IFR de precisión y no precisión',
        desc: 'Inicialización completa del FMS/CDU, salidas SID y llegadas STAR, entradas en esperas publicadas, aproximaciones LOC/DME y RNAV/RNP-AR con baja visibilidad y viento cruzado racheado.',
      },
      {
        title: 'Mentoría con pilotos instructores con licencia y coordinación PM',
        desc: 'Entrena 1 a 1 con pilotos comerciales en activo que conocen los perfiles reales de selección. Tu instructor puede actuar como Pilot Monitoring (PM) o ceder el asiento derecho a tu compañero de tripulación para ensayar el perfil MCC exacto de la aerolínea.',
      },
    ],
    bookDirectTitle: '¿Listo para asegurar tu sesión de preparación para evaluación?',
    bookDirectSubtitle:
      'Elige abajo la duración de tu preparación para acceder al flujo ágil de reserva en 2 pasos, sin extras innecesarios.',
    bookDirectCta: 'Reservar Ensayo Recomendado de 90 Minutos ({price})',
    bookDirect60: '60 min Enfoque · {price}',
    bookDirect120: '120 min Extendido · {price}',
    recreationalLink: '¿Buscas vuelos recreativos o bonos regalo? Ver paquetes estándar →',
    perSession: '/ sesión',
    iosReset: 'Reinicios instantáneos en IOS',
    bookBtn: 'Reservar {title} ({price})',
    officialServicePage: 'Ver página del servicio en simdream.co.il',
    recommendedBadge: 'RECOMENDADO PARA EVALUACIONES DE AEROLÍNEAS',
    interviewGuideBadge: 'PREPARACIÓN DE ENTREVISTA ATP / ATPL',
    interviewGuideTitle: 'Entrena para la entrevista en simulador, no solo horas de cabina',
    interviewGuideDesc:
      'Estos paquetes PRO están pensados para candidatos ATP / ATPL, cadetes y pilotos comerciales que quieren practicar las competencias habituales en entrevistas de simulador: vuelo manual, procedimientos instrumentales, situaciones anormales, disciplina SOP y coordinación de tripulación. Elige la duración acorde a la profundidad que necesitas.',
    sessionFlowLabel: 'Estructura de la sesión: ',
    interviewPackages: [
      {
        duration: '60 minutos',
        title: 'Airline Interview Prep 60 PRO',
        slug: 'airline-prep-60-pro',
        bestFor:
          'Enfocarse en una o dos prioridades antes de una entrevista o prueba de simulador (raw data, virajes escarpados, perfil concreto).',
        flow: 'Briefing breve → perfil focalizado en raw data o instrumental → debriefing con pasos siguientes.',
      },
      {
        duration: '90 minutos',
        title: 'Airline Interview Prep 90 PRO',
        slug: 'airline-prep-90-pro',
        bestFor:
          'Candidatos que buscan un ensayo equilibrado de principio a fin antes de la evaluación (estándar recomendado para pruebas de aerolínea).',
        flow: 'Configuración de FMS → salida y raw data → escenario de fallo de motor o aproximación → debriefing estructurado.',
      },
      {
        duration: '120 minutos',
        title: 'Airline Interview Prep 120 PRO',
        slug: 'airline-assessment-prep',
        bestFor:
          'Preparación profunda, práctica PF/PM en tripulación, escenarios completos de emergencia y tiempo para repetir áreas de mejora.',
        flow: 'Varios perfiles de práctica → flujo de dos pilotos → repetición de ejercicios clave → debriefing detallado.',
      },
    ],
    interviewNote:
      'La preparación es un entrenamiento práctico adaptado a tus objetivos en el simulador Boeing 737 MAX en Gershon Shatz 36, Tel Aviv, con flexibilidad de instructor o PM.',
    techSpecsSummary:
      'Acerca de SimDream y especificaciones técnicas del simulador Boeing 737 MAX (Haz clic para desplegar)',
    techSpecsVisualsTitle: 'Sistema visual y estructura de cabina',
    techSpecsVisualsDesc:
      'Cabina cerrada de Boeing 737 MAX a escala 1:1 montada sobre una plataforma de movimiento 3DoF, con condiciones dinámicas de día, atardecer y noche y sonido espacial auténtico.',
    techSpecsControlsTitle: 'Mandos de vuelo y aviónica',
    techSpecsControlsDesc:
      'Dobles columnas de control enlazadas mecánicamente, pedales de timón sincronizados, cuadrante de gases motorizado, dobles FMS/CDU Sismo y panel MCP CPflight.',
    techSpecsLocationTitle: 'Ubicación y programación',
    techSpecsLocationDesc: `Ubicado en ${FACILITY_INFO.address.streetEn} (cerca del tren ligero Yehudit y la estación de tren HaShalom). Contacto directo: ${FACILITY_INFO.contact.phoneDisplay}.`,
    b2cBridgeBadge: '¿BUSCAS EXPERIENCIAS O TALLERES CORPORATIVOS?',
    b2cBridgeTitle: 'Descubre nuestros vuelos recreativos o reserva talleres corporativos de CRM',
    b2cBtn: 'Experiencias de Vuelo (B2C)',
    b2bBtn: 'Talleres Corporativos CRM (B2B)',
    proTracksBadge: 'PREPARACIÓN MULTISESIÓN PARA ENTREVISTAS DE AEROLÍNEA',
    proTracksTitle: 'Ensaya más de una vez antes de la evaluación real',
    proTracksDesc:
      'Un solo ensayo te muestra en qué punto estás. Tres o cinco sesiones PRO, pagadas una sola vez y reservadas cuando te convenga, permiten que un piloto instructor con licencia corrija los puntos débiles antes de que los detecte el examinador. Las mismas sesiones PRO sin distracciones, a menor precio por sesión.',
    proTracksSessionsLabel: 'sesiones PRO',
    proTracksStandardValueLabel: 'valor en sesiones sueltas',
    proTracksSavingsLabel: 'ahorras',
    proTracksPerSessionLabel: 'por sesión',
    proTracksFlexibility: 'pago único · reserva cada sesión cuando te convenga · sin extras',
    proTracksCta: 'Empezar este programa PRO',
    proTracksRedirecting: 'Redirigiendo al pago...',
    proTracksDispatch: '¿Tienes preguntas? Consulta con Despacho',
    proTracksDisclosure:
      'El entrenamiento de los programas PRO es preparación práctica en simulador. No otorga horas de vuelo registrables, licencia, habilitación de tipo ni crédito de evaluación.',
    comparison: PRO_COMPARISON_COPY.es,
  },
  de: {
    heroBadge: 'PROFI-TRAINING • AIRLINE-ASSESSMENT-VORBEREITUNG',
    heroTitle: 'Profi-Training — Airline-Assessment & Piloten-Screening-Vorbereitung',
    heroSubtitle:
      'Maßgeschneidert für lizenzierte Piloten (PPL / CPL / ATPL), Kadetten und Airline-Bewerber zur Vorbereitung auf Simulator-Screenings (El Al, Arkia, Israir, Ryanair, Wizz Air & internationale Airlines). Individuelles Sicht- und Instrumententraining im 1:1-Boeing-737-MAX-Flugdeck.',
    heroCtaPrimary: 'Airline-Assessment-Vorbereitung buchen (90 PRO)',
    heroCtaSecondary: 'Warum Piloten Vorbereitung brauchen ↓',
    trustFMC: '1:1 Boeing 737 MAX Cockpit',
    trustMentors: 'Lizenzierte Piloten als Mentoren',
    trustIOS: 'Sofortige IOS-Anflug-Resets',
    trustZeroNoise: 'Ablenkungsfreie Profi-Sessions',
    whyBadge: 'ENTSCHEIDENDE SCREENING-VORBEREITUNG',
    whyHeading: 'Warum Berufspiloten eine gezielte Simulator-Assessment-Vorbereitung brauchen',
    whySubtitle:
      'Airline-Simulator-Checkrides sind Auswahlprüfungen ohne Fehlertoleranz. Ein nicht bestandenes Screening führt oft zu einer 6- bis 12-monatigen Sperrfrist. Darum verschafft Ihnen strukturiertes Training in unserem 1:1-Boeing-737-MAX-Flugdeck den entscheidenden Vorsprung:',
    whyCalloutTitle: 'Die Realität des Assessment-Checkrides',
    whyCalloutDesc:
      'Airline-Prüfer bewerten nicht Ihre gesamte Flugbuch-Stundenzahl – sie prüfen, wie Sie ein 70-Tonnen-Jetflugzeug am Prüfungstag unter hohem Druck beherrschen. Vorheriges Cockpit-Training verwandelt Nervosität in automatisierte Abläufe.',
    whyPillars: [
      {
        title: 'Manuelles Raw-Data-Fliegen (FD OFF, A/T OFF)',
        desc: 'Prüfer testen das manuelle Fliegen ohne Automatik. Beherrschen Sie Boeing-737-Pitch-&-Power-Tabellen, 45°-Steilkurven und Raw-Data-ILS-Tracking innerhalb enger Airline-Toleranzen.',
      },
      {
        title: 'Triebwerksausfall bei V1 (V1 Cut) & QRH-Disziplin',
        desc: 'Ein Triebwerksausfall bei Entscheidungsgeschwindigkeit V1 erfordert sofortige Richtungskontrolle, präzise Seitenrudertrimmung, einmotoriges Durchstarten und strukturierte QRH-Checklistenarbeit unter Zeitdruck.',
      },
      {
        title: 'Präzisions- & Nicht-Präzisions-Instrumentenanflüge (IFR)',
        desc: 'Vollständige FMS/CDU-Initialisierung, SID/STAR-Abflüge, Holding-Verfahren sowie LOC/DME- und RNAV/RNP-AR-Anflüge bei geringer Sicht und böigem Seitenwind.',
      },
      {
        title: 'Coaching mit aktivem lizenzierter Pilot & PM-Koordination',
        desc: 'Trainieren Sie 1-zu-1 mit lizenzierten Piloten, die aktuelle Airline-Assessment-Profile kennen. Ihr Instruktor agiert als Pilot Monitoring (PM) oder macht den Platz für Ihren Crew-Partner frei.',
      },
    ],
    bookDirectTitle: 'Bereit, Ihren Airline-Assessment-Termin zu sichern?',
    bookDirectSubtitle:
      'Wählen Sie unten Ihre Trainingsdauer für den schlanken 2-Schritte-Profi-Buchungsflow ohne ablenkende Extras.',
    bookDirectCta: 'Empfohlenen 90-Minuten-Checkride buchen ({price})',
    bookDirect60: '60 Min. Fokus · {price}',
    bookDirect120: '120 Min. Intensiv · {price}',
    recreationalLink: 'Suchen Sie Erlebnisflüge oder Geschenkgutscheine? Zu den Standardpaketen →',
    perSession: '/ Session',
    iosReset: 'Sofortige IOS-Anflug-Resets',
    bookBtn: '{title} buchen ({price})',
    officialServicePage: 'Service-Seite auf simdream.co.il ansehen',
    recommendedBadge: 'EMPFOHLEN FÜR AIRLINE-SCREENINGS',
    interviewGuideBadge: 'ATP / ATPL INTERVIEW-VORBEREITUNG',
    interviewGuideTitle: 'Trainieren Sie gezielt für das Simulator-Interview – nicht nur Cockpit-Zeit',
    interviewGuideDesc:
      'Diese PRO-Pakete sind für ATP-/ATPL-Kandidaten, Kadetten und Berufspiloten konzipiert, die typische Screening-Aufgaben trainieren möchten: manuelles Fliegen, Instrumentenverfahren, Notfälle, SOP-Disziplin und Crew-Koordination.',
    sessionFlowLabel: 'Ablauf der Session: ',
    interviewPackages: [
      {
        duration: '60 Minuten',
        title: 'Airline Interview Prep 60 PRO',
        slug: 'airline-prep-60-pro',
        bestFor:
          'Gezieltes Training für ein bis zwei Schwerpunkte vor dem Screening (Raw Data, Steilkurven, spezieller Anflug).',
        flow: 'Kurzes Briefing → fokussiertes Raw-Data- oder IFR-Profil → Debriefing mit nächsten Schritten.',
      },
      {
        duration: '90 Minuten',
        title: 'Airline Interview Prep 90 PRO',
        slug: 'airline-prep-90-pro',
        bestFor:
          'Kandidaten, die eine ausgewogene Generalprobe von Anfang bis Ende vor der Prüfung wünschen (Standardempfehlung).',
        flow: 'FMS-Setup → Abflug & Raw Data → Triebwerks- oder Anflugszenario → strukturiertes Debriefing.',
      },
      {
        duration: '120 Minuten',
        title: 'Airline Interview Prep 120 PRO',
        slug: 'airline-assessment-prep',
        bestFor:
          'Intensive Vorbereitung, PF/PM-Crew-Training, vollständige Notfallszenarien und Zeit zur Wiederholung von Schwachpunkten.',
        flow: 'Mehrere Übungsprofile → Zwei-Piloten-Ablauf → Wiederholung zentraler Manöver → detailliertes Debriefing.',
      },
    ],
    interviewNote:
      'Die Vorbereitung ist praxisnahes Coaching auf unserem Boeing 737 MAX Simulator in der Gershon Shatz 36 in Tel Aviv mit flexibler Instruktor-/PM-Unterstützung.',
    techSpecsSummary:
      'Über SimDream & technische Spezifikationen des Boeing 737 MAX Simulators (zum Aufklappen klicken)',
    techSpecsVisualsTitle: 'Sichtsystem & Cockpit-Struktur',
    techSpecsVisualsDesc:
      'Geschlossenes Boeing 737 MAX Flugdeck im Maßstab 1:1 auf einer 3DoF-Bewegungsplattform, mit dynamischen Tag-/Dämmerungs-/Nachtbedingungen und authentischem Raumklang.',
    techSpecsControlsTitle: 'Steuerung & Avionik',
    techSpecsControlsDesc:
      'Mechanisch gekoppelte Steuersäulen, gekoppelte Seitenruderpedale, motorisierter Schubhebelquadrant, duale Sismo-FMS/CDUs und CPflight MCP.',
    techSpecsLocationTitle: 'Standort & Terminplanung',
    techSpecsLocationDesc: `Standort: ${FACILITY_INFO.address.streetEn} (nahe Stadtbahn Yehudit & Bahnhof HaShalom). Direktkontakt: ${FACILITY_INFO.contact.phoneDisplay}.`,
    b2cBridgeBadge: 'ERLEBNISFLÜGE ODER BUSINESS-WORKSHOPS GESUCHT?',
    b2cBridgeTitle: 'Entdecken Sie Freizeit-Flugpakete oder Business-CRM-Workshops',
    b2cBtn: 'Flugerlebnisse (B2C)',
    b2bBtn: 'Business-CRM-Workshops (B2B)',
    proTracksBadge: 'MEHRSTUFIGE AIRLINE-INTERVIEW-VORBEREITUNG',
    proTracksTitle: 'Mehr als einmal proben, bevor das echte Assessment zählt',
    proTracksDesc:
      'Eine Generalprobe zeigt, wo Sie stehen. Mit drei oder fünf PRO-Sessions – einmal bezahlt und flexibel gebucht – behebt ein lizenzierter Pilot Schwachstellen, bevor der Prüfer sie sieht. Dieselben ruhigen PRO-Sessions zu einem günstigeren Preis pro Session.',
    proTracksSessionsLabel: 'PRO-Sessions',
    proTracksStandardValueLabel: 'Einzelbuchungswert',
    proTracksSavingsLabel: 'Sie sparen',
    proTracksPerSessionLabel: 'pro Session',
    proTracksFlexibility: 'Einmalzahlung · jede Session flexibel buchen · keine Extras',
    proTracksCta: 'Dieses PRO-Programm starten',
    proTracksRedirecting: 'Weiterleitung zur Zahlung...',
    proTracksDispatch: 'Fragen? Disposition kontaktieren',
    proTracksDisclosure:
      'PRO-Programme sind praxisnahe Simulatorvorbereitung. Sie verleihen keine anrechenbaren Flugstunden, keine Lizenz, kein Type Rating und keine Prüfungsanerkennung.',
    comparison: PRO_COMPARISON_COPY.de,
  },
};
