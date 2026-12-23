import { SEO_REGISTRY_FACTS as F, type LocaleSeoDictionary } from './types';

const COMMON_AR_KEYWORDS = [
  'SimDream',
  'Sim Dream',
  'سيم دريم إسرائيل',
  'محاكي طيران Boeing 737 MAX تل أبيب',
  'محاكي طيران إسرائيل',
  'Gershon Shatz 36 تل أبيب',
];

export const SEO_COPY_AR: LocaleSeoDictionary = {
  home: {
    title: 'SimDream إسرائيل | طيار ليوم واحد — محاكي Boeing 737 MAX تل أبيب',
    description:
      `عش تجربة طيار ليوم واحد في محاكي Boeing 737 MAX بمقياس 1:1 على منصة حركة 3DoF في ${F.streetEn}، تل أبيب. إرشاد فردي مع قبطان طيران نشط، الأحد–الخميس ${F.sunThuRange}، الجمعة ${F.fridayRange}، السبت ${F.saturdayRange}، دون خبرة سابقة ومع حتى ${F.maxGuests} ضيوف مجاناً.`,
    keywords: [
      ...COMMON_AR_KEYWORDS,
      'طيار ليوم واحد تل أبيب',
      'أفضل معلم سياحي تل أبيب',
      'تجربة طيران في تل أبيب',
      'بطاقة هدية محاكي طيران',
      'قمرة قيادة Boeing 737 تل أبيب',
    ],
  },
  book: {
    title: 'احجز جلسة محاكي طيران Boeing 737 MAX عبر الإنترنت | SimDream تل أبيب',
    description:
      `حجز فوري عبر الإنترنت في SimDream تل أبيب (${F.streetEn}). اختر رحلة ${F.discovery30Min} أو ${F.promo45Min} أو ${F.captain60Min} أو ${F.ultimate90Min} أو ${F.grand120Min} دقيقة وأضف مطارات عالمية مع تأكيد فوري.`,
    keywords: [
      ...COMMON_AR_KEYWORDS,
      'حجز محاكي طيران تل أبيب',
      'أسعار محاكي الطيران إسرائيل',
    ],
  },
  experiences: {
    title: 'طيار ليوم واحد — باقات محاكي الطيران والأسعار | SimDream تل أبيب',
    description:
      `قارن باقات محاكي Boeing 737 MAX نحو أكثر من 24,000 مطار عالمي دون جواز سفر: استكشاف ${F.discovery30Min} د (${F.discovery30Price})، رحلة نهارية ${F.promo45Min} د (${F.promo45Price})، قيادة القبطان ${F.captain60Min} د (${F.captain60Price})، تحدي ${F.ultimate90Min} د (${F.ultimate90Price}) ورحلة ${F.grand120Min} د (${F.grand120Price}).`,
    keywords: [
      ...COMMON_AR_KEYWORDS,
      'طيار ليوم واحد إسرائيل',
      'باقات محاكي طيران تل أبيب',
      'أسعار رحلات المحاكي',
    ],
  },
  subscriptions: {
    title: 'مسارات الطيران على Boeing 737 MAX (5 و10 جلسات) | SimDream تل أبيب',
    description:
      'طوّر ثقتك ومهاراتك في قمرة القيادة عبر 5 أو 10 جلسات مع قبطان طيران نشط في تل أبيب. دفعة واحدة، جدولة وفق وتيرتك وتوفير 20–30% مقارنة بالرحلات الفردية.',
    keywords: [
      ...COMMON_AR_KEYWORDS,
      'اشتراكات محاكي الطيران تل أبيب',
      'مسار تدريب Boeing 737',
    ],
  },
  offers: {
    title: 'أفضل العروض والحجز في نفس اليوم | SimDream تل أبيب',
    description:
      `عروض محاكي SimDream تل أبيب بوضوح: رحلة نهارية ${F.promo45Min} دقيقة بسعر ${F.promo45Price}، خصم حتى ${F.birthdayMaxPercent}% في شهر عيد ميلادك (${F.birthday60Percent}% على 60 د)، توفير 20–30% في مسارات الطيران وبطاقات هدايا رقمية فورية.`,
    keywords: [
      ...COMMON_AR_KEYWORDS,
      'خصم عيد الميلاد محاكي طيران',
      'عروض SimDream تل أبيب',
    ],
  },
  crewClub: {
    title: 'نادي الطاقم SimDream Crew Club | نقاط الطيران والرتب والإحالة | تل أبيب',
    description:
      'انضم إلى نادي الطاقم في SimDream تل أبيب: اكسب نقاط طيران بلا انتهاء صلاحية (كل ₪1 = نقطة طيران، واستبدال 10 نقاط = ₪1 أو قسائم رحلات ومسارات)، ارتقِ عبر 4 رتب طاقم مع مضاعف 2× خلال 90 يوماً، وشارك برنامج الإحالة (كود خصم ₪50 لصديقك وبطاقة هدية ₪100 لك).',
    keywords: [
      ...COMMON_AR_KEYWORDS,
      'SimDream Crew Club',
      'برنامج الولاء محاكي الطيران تل أبيب',
      'برنامج إحالة الأصدقاء Sim Dream',
    ],
  },
  blog: {
    title: 'يومية قمرة القيادة | أدلة Boeing 737 والطيران | SimDream إسرائيل',
    description:
      'مقالات وأدلة من قباطنة طيران نشطين: التحضير لاختبارات شركات الطيران، الهبوط مع الرياح الجانبية، أنظمة Boeing 737 MAX، تجاوز الخوف من الطيران وأفكار الهدايا.',
    keywords: [
      ...COMMON_AR_KEYWORDS,
      'مدونة طيران إسرائيل',
      'التحضير لمقابلة طيار',
    ],
  },
  about: {
    title: 'عن SimDream وكيف تسير رحلتك في Boeing 737 MAX | تل أبيب',
    description:
      `تعرّف على تجربة محاكي Boeing 737 MAX بمقياس 1:1 في ${F.streetEn}، تل أبيب: لقاء مع القبطان المدرب، اختيار من بين أكثر من 24,000 مطار عالمي، واصطحاب حتى ${F.maxGuests} ضيوف مجاناً.`,
    keywords: [
      ...COMMON_AR_KEYWORDS,
      'عن مركز Sim Dream تل أبيب',
      'كيف يعمل محاكي الطيران',
    ],
  },
  pro: {
    title: 'التحضير لاختبارات El Al وArkia وIsrair وWizz Air | SimDream PRO',
    description:
      `تحضير مركز في قمرة Boeing 737 MAX 1:1 (${F.streetEn}، تل أبيب) لاختبارات El Al وArkia وIsrair وWizz Air وشركات الطيران الأوروبية. جلسات 60 و90 و120 PRO لتدريب Raw Data وV1 Cut وILS وQRH.`,
    keywords: [
      ...COMMON_AR_KEYWORDS,
      'تحضير اختبارات El Al Arkia Israir Wizz Air',
      'تدريب طيارين PRO تل أبيب',
      'اختبار محاكي شركات الطيران',
    ],
  },
  groundSchool: {
    title: 'المدرسة الأرضية FAA في إسرائيل — PPL وIFR وCPL | SimDream تل أبيب',
    description:
      `برامج المدرسة الأرضية FAA في تل أبيب أو أونلاين أو مدمجة: PPL (${F.gsPplWeeks} أسابيع · ${F.gsPplHours} ساعة · ${F.gsPplPrice})، IFR (${F.gsIfrWeeks} أسابيع · ${F.gsIfrHours} ساعة · ${F.gsIfrPrice})، وCPL (${F.gsCplWeeks} أسابيع · ${F.gsCplHours} ساعة · ${F.gsCplPrice}) مع المنهج الكامل والتسجيل عبر الإنترنت.`,
    keywords: [
      ...COMMON_AR_KEYWORDS,
      'المدرسة الأرضية FAA إسرائيل',
      'تحضير اختبارات FAA PPL IFR CPL',
      'تحضير الاختبار الشفوي FAA طيار خاص',
      'اختبار شفوي تجريبي FAA PPL إسرائيل',
    ],
  },
  fearOfFlying: {
    title: 'التغلب على الخوف من الطيران في تل أبيب | SimDream مع قبطان',
    description:
      `جلسة هادئة وخاصة لمدة ${F.fofMin} دقيقة (${F.fofPrice}) داخل قمرة Boeing 737 MAX 1:1 في تل أبيب. افهم كل صوت ومطب هوائي بالوتيرة التي تناسبك. إرشاد طيران شخصي وليس إجراءً طبياً، مع خيار معالج CBT مرخّص (إضافة اختيارية ${F.cbtAddonPrice}).`,
    keywords: [
      ...COMMON_AR_KEYWORDS,
      'الخوف من الطيران تل أبيب',
      'تجاوز رهاب الطيران محاكي',
      'التغلب على الخوف من الطيران CBT',
    ],
  },
  workshops: {
    title: 'ورش عمل CRM للشركات والقيادة التنفيذية | SimDream تل أبيب',
    description:
      'ورش بناء فرق وإدارة موارد الطاقم (CRM) للمديرين والفرق داخل قمرة Boeing 737 MAX 1:1 في وسط تل أبيب: التواصل تحت الضغط، اتخاذ القرار والقيادة الجماعية.',
    keywords: [
      ...COMMON_AR_KEYWORDS,
      'ورش عمل للشركات تل أبيب',
      'ورشة CRM للقيادة إسرائيل',
    ],
  },
  vouchers: {
    title: 'هدية للرجال والشريك والعائلة — محاكي طيران | SimDream',
    description:
      `هدية أصلية للرجال أو لشريك الحياة أو للعائلة — حتى في اللحظة الأخيرة مع تسليم فوري بالبريد الإلكتروني. شهادات هدايا لمحاكي Boeing 737 MAX (${F.discovery30Price}–${F.grand120Price}، صالحة سنتين) أو بطاقات هدايا رقمية (${F.giftCardMin}–${F.giftCardMax}، صالحة 5 سنوات).`,
    keywords: [
      ...COMMON_AR_KEYWORDS,
      'هدية للرجال تل أبيب',
      'هدية اللحظة الأخيرة بالبريد الإلكتروني',
      'شهادة هدية محاكي طيران تل أبيب',
      'بطاقة هدية تجربة طيران',
    ],
  },
  contact: {
    title: 'الموقع وساعات العمل والمواقف في تل أبيب — غيرشون شاتس 36 | SimDream',
    description:
      `زُر SimDream في حي مونتيفيوري وسط تل أبيب (${F.streetEn}): 4 دقائق سيراً من محطة يهوديت للقطار الخفيف و9 دقائق من قطار هشالوم / عزرائيلي. الأحد–الخميس ${F.sunThuRange}، الجمعة ${F.fridayRange}، السبت ${F.saturdayRange}. هاتف ${F.phoneDisplay}، ${F.email}.`,
    keywords: [
      ...COMMON_AR_KEYWORDS,
      'محاكي طيران قريب مني تل أبيب',
      'حي مونتيفيوري تل أبيب',
      'مواقف Gershon Shatz 36',
      'محطة يهوديت قطار هشالوم',
      F.phoneDisplay,
    ],
  },
  rules: {
    title: 'أنظمة المركز والشروط والأحكام | SimDream',
    description:
      `الشروط الرسمية لشركة ${F.legalNameEn} (رقم التسجيل ${F.regNumber}) في ${F.streetEn}، تل أبيب: الحجز من عمر ${F.bookingAge}+، الطيار من ${F.minAge}+ (${F.adultRange} برفقة بالغ)، الوصول قبل ${F.arriveEarlyMin} دقائق، وتغيير الموعد مجاناً قبل ${F.freeRescheduleHours} ساعة.`,
    keywords: [
      ...COMMON_AR_KEYWORDS,
      'شروط وأحكام Sim Dream',
      'سياسة الإلغاء محاكي الطيران',
    ],
  },
  privacy: {
    title: 'سياسة الخصوصية وملفات تعريف الارتباط | SimDream',
    description:
      `سياسة الخصوصية لشركة ${F.legalNameEn} (رقم التسجيل ${F.regNumber}): حماية بيانات الحجز، أمان الدفع، تفضيلات ملفات الارتباط وحقوق الخصوصية وفق القانون الإسرائيلي.`,
    keywords: [
      ...COMMON_AR_KEYWORDS,
      'سياسة الخصوصية Sim Dream',
    ],
  },
  accessibility: {
    title: 'بيان إمكانية الوصول | SimDream',
    description:
      `بيان إمكانية الوصول لشركة ${F.legalNameEn} (رقم التسجيل ${F.regNumber}): التوافق الرقمي WCAG 2.1 AA / IS 5568 والوصول الفعلي للمركز في ${F.streetEn}، تل أبيب، هاتف ${F.phoneDisplay}.`,
    keywords: [
      ...COMMON_AR_KEYWORDS,
      'إمكانية الوصول SimDream',
    ],
  },
};
