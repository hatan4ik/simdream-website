import { SEO_REGISTRY_FACTS as F, type LocaleSeoDictionary } from './types';

const COMMON_AR_KEYWORDS = [
  'Sim Dream',
  'سيم دريم إسرائيل',
  'محاكي طيران Boeing 737 MAX تل أبيب',
  'محاكي طيران إسرائيل',
  'Gershon Shatz 36 تل أبيب',
];

export const SEO_COPY_AR: LocaleSeoDictionary = {
  home: {
    title: 'Sim Dream إسرائيل | محاكي طيران Boeing 737 MAX في تل أبيب',
    description:
      `تولَّ زمام السماء في محاكي طيران Boeing 737 MAX بمقياس 1:1 على منصة حركة 3DoF في ${F.streetEn}، تل أبيب. إرشاد فردي مع قبطان طيران نشط، دون خبرة سابقة ومع حتى ${F.maxGuests} ضيوف مجاناً في القمرة.`,
    keywords: [
      ...COMMON_AR_KEYWORDS,
      'تجربة طيران في تل أبيب',
      'بطاقة هدية محاكي طيران',
      'هدية محاكي طيران تل أبيب',
      'قمرة قيادة Boeing 737 تل أبيب',
    ],
  },
  book: {
    title: 'احجز جلسة محاكي طيران Boeing 737 MAX عبر الإنترنت | Sim Dream تل أبيب',
    description:
      `حجز فوري عبر الإنترنت في Sim Dream تل أبيب (${F.streetEn}). اختر رحلة ${F.discovery30Min} أو ${F.promo45Min} أو ${F.captain60Min} أو ${F.ultimate90Min} أو ${F.grand120Min} دقيقة وأضف مطارات عالمية مع تأكيد فوري.`,
    keywords: [
      ...COMMON_AR_KEYWORDS,
      'حجز محاكي طيران تل أبيب',
      'أسعار محاكي الطيران إسرائيل',
    ],
  },
  experiences: {
    title: 'باقات محاكي الطيران والوجهات العالمية والأسعار | Sim Dream تل أبيب',
    description:
      `قارن باقات Boeing 737 MAX في تل أبيب: استكشاف ${F.discovery30Min} د (${F.discovery30Price})، رحلة نهارية ${F.promo45Min} د (${F.promo45Price})، قيادة القبطان ${F.captain60Min} د (${F.captain60Price})، تحدي ${F.ultimate90Min} د (${F.ultimate90Price}) ورحلة ${F.grand120Min} د (${F.grand120Price}).`,
    keywords: [
      ...COMMON_AR_KEYWORDS,
      'باقات محاكي طيران تل أبيب',
      'أسعار رحلات المحاكي',
    ],
  },
  subscriptions: {
    title: 'مسارات الطيران على Boeing 737 MAX (5 و10 جلسات) | Sim Dream تل أبيب',
    description:
      'طوّر ثقتك ومهاراتك في قمرة القيادة عبر 5 أو 10 جلسات مع قبطان طيران نشط في تل أبيب. دفعة واحدة، جدولة وفق وتيرتك وتوفير 20–30% مقارنة بالرحلات الفردية.',
    keywords: [
      ...COMMON_AR_KEYWORDS,
      'اشتراكات محاكي الطيران تل أبيب',
      'مسار تدريب Boeing 737',
    ],
  },
  offers: {
    title: 'العروض والمزايا | خصم عيد الميلاد والرحلة النهارية وبطاقات الهدايا | Sim Dream',
    description:
      `عروض Sim Dream تل أبيب بوضوح: خصم حتى ${F.birthdayMaxPercent}% في شهر عيد ميلادك، رحلة نهارية ${F.promo45Min} دقيقة بسعر ${F.promo45Price}، توفير مسارات الطيران وشهادات وبطاقات الهدايا الرقمية.`,
    keywords: [
      ...COMMON_AR_KEYWORDS,
      'خصم عيد الميلاد محاكي طيران',
      'عروض Sim Dream تل أبيب',
    ],
  },
  crewClub: {
    title: 'نادي الطاقم SimDream Crew Club | نقاط الطيران والرتب والإحالة | تل أبيب',
    description:
      'انضم إلى نادي الطاقم في Sim Dream تل أبيب: اكسب نقاط طيران بلا انتهاء صلاحية (كل ₪1 = نقطة طيران، واستبدال 10 نقاط = ₪1 أو قسائم رحلات ومسارات)، ارتقِ عبر 4 رتب طاقم مع مضاعف 2× خلال 90 يوماً، وشارك برنامج الإحالة (كود خصم ₪50 لصديقك وبطاقة هدية ₪100 لك).',
    keywords: [
      ...COMMON_AR_KEYWORDS,
      'SimDream Crew Club',
      'برنامج الولاء محاكي الطيران تل أبيب',
      'برنامج إحالة الأصدقاء Sim Dream',
    ],
  },
  blog: {
    title: 'يومية قمرة القيادة | أدلة Boeing 737 والطيران | Sim Dream إسرائيل',
    description:
      'مقالات وأدلة من قباطنة طيران نشطين: التحضير لاختبارات شركات الطيران، الهبوط مع الرياح الجانبية، أنظمة Boeing 737 MAX، تجاوز الخوف من الطيران وأفكار الهدايا.',
    keywords: [
      ...COMMON_AR_KEYWORDS,
      'مدونة طيران إسرائيل',
      'التحضير لمقابلة طيار',
    ],
  },
  about: {
    title: 'عن Sim Dream وكيف تسير رحلتك في Boeing 737 MAX | تل أبيب',
    description:
      `تعرّف على تجربة محاكي Boeing 737 MAX بمقياس 1:1 في ${F.streetEn}، تل أبيب: لقاء مع القبطان المدرب، اختيار من بين أكثر من 24,000 مطار عالمي، واصطحاب حتى ${F.maxGuests} ضيوف مجاناً.`,
    keywords: [
      ...COMMON_AR_KEYWORDS,
      'عن مركز Sim Dream تل أبيب',
      'كيف يعمل محاكي الطيران',
    ],
  },
  pro: {
    title: 'تدريب الطيارين المحترفين PRO والتحضير للمقابلات | Sim Dream تل أبيب',
    description:
      `تحضير مركز في قمرة Boeing 737 MAX 1:1 في ${F.streetEn}، تل أبيب. جلسات 60 و90 و120 PRO مع قباطنة نشطين لتدريب Raw Data وV1 Cut وILS وإجراءات QRH.`,
    keywords: [
      ...COMMON_AR_KEYWORDS,
      'تدريب طيارين PRO تل أبيب',
      'اختبار محاكي شركات الطيران',
    ],
  },
  groundSchool: {
    title: 'المدرسة الأرضية FAA — مسارات PPL وIFR وCPL | SimDream تل أبيب',
    description:
      'برامج المدرسة الأرضية FAA في تل أبيب أو أونلاين أو مدمجة: طيار خاص PPL (8 أسابيع · 60 ساعة)، أهلية الطيران الآلي IFR (6 أسابيع · 50 ساعة)، وطيار تجاري CPL (4 أسابيع · 40 ساعة) مع المنهج الكامل والتسجيل عبر الإنترنت.',
    keywords: [
      ...COMMON_AR_KEYWORDS,
      'المدرسة الأرضية FAA إسرائيل',
      'تحضير اختبارات FAA PPL IFR CPL',
    ],
  },
  fearOfFlying: {
    title: 'جلسة التغلب على الخوف من الطيران مع قبطان | Sim Dream تل أبيب',
    description:
      `جلسة هادئة وخاصة لمدة ${F.fofMin} دقيقة (${F.fofPrice}) داخل قمرة Boeing 737 MAX 1:1 في تل أبيب. افهم كل صوت ومطب هوائي بالوتيرة التي تناسبك. إرشاد طيران شخصي وليس إجراءً طبياً.`,
    keywords: [
      ...COMMON_AR_KEYWORDS,
      'الخوف من الطيران تل أبيب',
      'تجاوز رهاب الطيران محاكي',
    ],
  },
  workshops: {
    title: 'ورش عمل CRM للشركات والقيادة التنفيذية | Sim Dream تل أبيب',
    description:
      'ورش بناء فرق وإدارة موارد الطاقم (CRM) للمديرين والفرق داخل قمرة Boeing 737 MAX 1:1 في تل أبيب: التواصل تحت الضغط، اتخاذ القرار والقيادة الجماعية.',
    keywords: [
      ...COMMON_AR_KEYWORDS,
      'ورش عمل للشركات تل أبيب',
      'ورشة CRM للقيادة إسرائيل',
    ],
  },
  vouchers: {
    title: 'هدايا الطيران وبطاقات الهدايا الرقمية لمحاكي Boeing 737 MAX | Sim Dream',
    description:
      `أهدِ رحلة في محاكي Boeing 737 MAX في تل أبيب: شهادات هدايا للرحلات (${F.discovery30Price}–${F.grand120Price}، صالحة سنتين) أو بطاقات هدايا رقمية مرنة (${F.giftCardMin}–${F.giftCardMax}، صالحة 5 سنوات) تصل فوراً بالبريد الإلكتروني. المستلم يختار الموعد.`,
    keywords: [
      ...COMMON_AR_KEYWORDS,
      'شهادة هدية محاكي طيران تل أبيب',
      'بطاقة هدية تجربة طيران',
      'هدايا طيران تل أبيب',
    ],
  },
  contact: {
    title: 'الموقع، المواقف وساعات العمل — Gershon Shatz 36 | Sim Dream تل أبيب',
    description:
      `زُر Sim Dream في ${F.streetEn}، تل أبيب (4 دقائق سيراً من محطة يهوديت للقطار الخفيف و9 دقائق من قطار هشالوم). الساعات: الأحد–السبت ${F.hoursRange}، هاتف ${F.phoneDisplay}، ${F.email}.`,
    keywords: [
      ...COMMON_AR_KEYWORDS,
      'عنوان Sim Dream تل أبيب',
      'مواقف Gershon Shatz 36',
      F.phoneDisplay,
    ],
  },
  rules: {
    title: 'أنظمة المركز والشروط والأحكام | Sim Dream LTD',
    description:
      `الشروط الرسمية لشركة ${F.legalNameEn} (رقم التسجيل ${F.regNumber}) في ${F.streetEn}، تل أبيب: الحجز من عمر ${F.bookingAge}+، الطيار من ${F.minAge}+ (${F.adultRange} برفقة بالغ)، الوصول قبل ${F.arriveEarlyMin} دقائق، وتغيير الموعد مجاناً قبل ${F.freeRescheduleHours} ساعة.`,
    keywords: [
      ...COMMON_AR_KEYWORDS,
      'شروط وأحكام Sim Dream',
      'سياسة الإلغاء محاكي الطيران',
    ],
  },
  privacy: {
    title: 'سياسة الخصوصية وملفات تعريف الارتباط | Sim Dream LTD',
    description:
      `سياسة الخصوصية لشركة ${F.legalNameEn} (رقم التسجيل ${F.regNumber}): حماية بيانات الحجز، أمان الدفع، تفضيلات ملفات الارتباط وحقوق الخصوصية وفق القانون الإسرائيلي.`,
    keywords: [
      ...COMMON_AR_KEYWORDS,
      'سياسة الخصوصية Sim Dream',
    ],
  },
};
