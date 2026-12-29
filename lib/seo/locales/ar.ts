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
    title: 'طيار ليوم واحد — محاكي Boeing 737 MAX تل أبيب | SimDream',
    description:
      `طيار ليوم واحد في محاكي Boeing 737 MAX (3DoF) في ${F.streetEn}، تل أبيب. قبطان طيران 1-على-1، حتى ${F.maxGuests} ضيوف مجاناً، الأحد–الخميس ${F.sunThuRange}.`,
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
    title: 'احجز جلسة محاكي Boeing 737 MAX أونلاين | SimDream',
    description:
      `حجز فوري في SimDream تل أبيب (${F.streetEn}): اختر ${F.discovery30Min} أو ${F.promo45Min} أو ${F.captain60Min} أو ${F.ultimate90Min} أو ${F.grand120Min} دقيقة مع مطارات عالمية وتأكيد فوري.`,
    keywords: [
      ...COMMON_AR_KEYWORDS,
      'حجز محاكي طيران تل أبيب',
      'أسعار محاكي الطيران إسرائيل',
    ],
  },
  experiences: {
    title: 'طيار ليوم واحد — باقات المحاكي والأسعار | SimDream',
    description:
      `باقات محاكي 737 MAX (24,000+ مطار): ${F.discovery30Min} د (${F.discovery30Price})، ${F.promo45Min} د (${F.promo45Price})، ${F.captain60Min} د (${F.captain60Price})، ${F.ultimate90Min} د (${F.ultimate90Price})، ${F.grand120Min} د (${F.grand120Price}).`,
    keywords: [
      ...COMMON_AR_KEYWORDS,
      'طيار ليوم واحد إسرائيل',
      'باقات محاكي طيران تل أبيب',
      'أسعار رحلات المحاكي',
    ],
  },
  subscriptions: {
    title: 'مسارات Boeing 737 MAX (5 و10 جلسات) | SimDream',
    description:
      'طوّر مهاراتك عبر 5 أو 10 جلسات مع قبطان طيران نشط في تل أبيب. دفعة واحدة، جدولة مرنة وتوفير 20–30% مقارنة بالرحلات الفردية.',
    keywords: [
      ...COMMON_AR_KEYWORDS,
      'اشتراكات محاكي الطيران تل أبيب',
      'مسار تدريب Boeing 737',
    ],
  },
  offers: {
    title: 'عروض محاكي الطيران والحجز اليوم | SimDream تل أبيب',
    description:
      `عروض محاكي SimDream تل أبيب: رحلة نهارية ${F.promo45Min} د بسعر ${F.promo45Price}، خصم حتى ${F.birthdayMaxPercent}% لعيد الميلاد (${F.birthday60Percent}% على 60 د)، توفير 20–30% وبطاقات هدايا.`,
    keywords: [
      ...COMMON_AR_KEYWORDS,
      'خصم عيد الميلاد محاكي طيران',
      'عروض SimDream تل أبيب',
    ],
  },
  crewClub: {
    title: 'نادي الطاقم SimDream Crew Club | نقاط وإحالة',
    description:
      'انضم إلى SimDream Crew Club بتل أبيب: نقاط بلا انتهاء (₪1 = نقطة، 10 = ₪1)، 4 رتب بمضاعف 2× (90 يوماً)، كود ₪50 لصديقك وبطاقة ₪100 لك.',
    keywords: [
      ...COMMON_AR_KEYWORDS,
      'SimDream Crew Club',
      'برنامج الولاء محاكي الطيران تل أبيب',
      'برنامج إحالة الأصدقاء Sim Dream',
    ],
  },
  blog: {
    title: 'يومية القمرة | أدلة Boeing 737 والطيران | SimDream',
    description:
      'أدلة من قباطنة طيران نشطين: اختبارات شركات الطيران، الهبوط مع الرياح الجانبية، أنظمة Boeing 737 MAX، تجاوز الخوف من الطيران والهدايا.',
    keywords: [
      ...COMMON_AR_KEYWORDS,
      'مدونة طيران إسرائيل',
      'التحضير لمقابلة طيار',
    ],
  },
  about: {
    title: 'عن SimDream — كيف تسير رحلتك في 737 MAX | تل أبيب',
    description:
      `محاكي Boeing 737 MAX 1:1 في ${F.streetEn}، تل أبيب: لقاء مع القبطان المدرب، اختيار من 24,000+ مطار عالمي وحتى ${F.maxGuests} ضيوف مجاناً.`,
    keywords: [
      ...COMMON_AR_KEYWORDS,
      'عن مركز Sim Dream تل أبيب',
      'كيف يعمل محاكي الطيران',
    ],
  },
  pro: {
    title: 'التحضير لاختبارات El Al وWizz Air | SimDream PRO',
    description:
      `تحضير في قمرة Boeing 737 MAX بتل أبيب لاختبارات El Al وArkia وIsrair وWizz Air. جلسات 60 و90 و120 PRO: Raw Data وV1 Cut وILS وQRH.`,
    keywords: [
      ...COMMON_AR_KEYWORDS,
      'تحضير اختبارات El Al Arkia Israir Wizz Air',
      'تدريب طيارين PRO تل أبيب',
      'اختبار محاكي شركات الطيران',
    ],
  },
  groundSchool: {
    title: 'المدرسة الأرضية FAA — PPL وIFR وCPL | SimDream',
    description:
      `برامج FAA في تل أبيب أو أونلاين: PPL (${F.gsPplWeeks} أسابيع، ${F.gsPplHours} س، ${F.gsPplPrice})، IFR (${F.gsIfrWeeks} أسابيع، ${F.gsIfrHours} س، ${F.gsIfrPrice})، CPL (${F.gsCplWeeks} أسابيع، ${F.gsCplHours} س، ${F.gsCplPrice}).`,
    keywords: [
      ...COMMON_AR_KEYWORDS,
      'المدرسة الأرضية FAA إسرائيل',
      'تحضير اختبارات FAA PPL IFR CPL',
      'تحضير الاختبار الشفوي FAA طيار خاص',
      'اختبار شفوي تجريبي FAA PPL إسرائيل',
    ],
  },
  fearOfFlying: {
    title: 'التغلب على الخوف من الطيران | قبطان | SimDream',
    description:
      `جلسة هادئة لمدة ${F.fofMin} د (${F.fofPrice}) في قمرة 737 MAX بتل أبيب مع قبطان نشط. إرشاد طيران (ليس علاجاً طبياً)؛ خيار معالج CBT مرخّص (+${F.cbtAddonPrice}).`,
    keywords: [
      ...COMMON_AR_KEYWORDS,
      'الخوف من الطيران تل أبيب',
      'تجاوز رهاب الطيران محاكي',
      'التغلب على الخوف من الطيران CBT',
    ],
  },
  workshops: {
    title: 'ورش عمل CRM للشركات والقيادة | SimDream تل أبيب',
    description:
      'ورش بناء فرق وإدارة موارد الطاقم (CRM) للمديرين والفرق داخل قمرة Boeing 737 MAX 1:1 في تل أبيب: التواصل تحت الضغط واتخاذ القرار.',
    keywords: [
      ...COMMON_AR_KEYWORDS,
      'ورش عمل للشركات تل أبيب',
      'ورشة CRM للقيادة إسرائيل',
    ],
  },
  vouchers: {
    title: 'هدية للرجال والشريك والعائلة — محاكي | SimDream',
    description:
      `تسليم فوري بالبريد الإلكتروني: شهادات هدايا محاكي Boeing 737 MAX (${F.discovery30Price}–${F.grand120Price}، سنتان) أو بطاقات رقمية (${F.giftCardMin}–${F.giftCardMax}، 5 سنوات).`,
    keywords: [
      ...COMMON_AR_KEYWORDS,
      'هدية للرجال تل أبيب',
      'هدية اللحظة الأخيرة بالبريد الإلكتروني',
      'شهادة هدية محاكي طيران تل أبيب',
      'بطاقة هدية تجربة طيران',
    ],
  },
  contact: {
    title: 'الموقع والساعات والمواقف — غيرشون شاتس 36 | SimDream',
    description:
      `مونتيفيوري، تل أبيب (${F.streetEn}): 4 د من يهوديت، 9 د من هشالوم. الأحد–الخميس ${F.sunThuRange}، الجمعة ${F.fridayRange}، السبت ${F.saturdayRange}. ${F.phoneDisplay}.`,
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
      `شروط ${F.legalNameEn} (${F.regNumber}): الحجز ${F.bookingAge}+، الطيار ${F.minAge}+ (${F.adultRange} مع بالغ)، الوصول قبل ${F.arriveEarlyMin} د، تغيير مجاني قبل ${F.freeRescheduleHours} س.`,
    keywords: [
      ...COMMON_AR_KEYWORDS,
      'شروط وأحكام Sim Dream',
      'سياسة الإلغاء محاكي الطيران',
    ],
  },
  privacy: {
    title: 'سياسة الخصوصية وملفات الارتباط | SimDream',
    description:
      `سياسة الخصوصية لـ ${F.legalNameEn} (${F.regNumber}): حماية بيانات الحجز، أمان الدفع، ملفات الارتباط والحقوق وفق القانون الإسرائيلي.`,
    keywords: [
      ...COMMON_AR_KEYWORDS,
      'سياسة الخصوصية Sim Dream',
    ],
  },
  accessibility: {
    title: 'بيان إمكانية الوصول | SimDream',
    description:
      `إمكانية الوصول ${F.legalNameEn} (${F.regNumber}): WCAG 2.1 AA / IS 5568 والوصول الفعلي في ${F.streetEn}، تل أبيب. ${F.phoneDisplay}.`,
    keywords: [
      ...COMMON_AR_KEYWORDS,
      'إمكانية الوصول SimDream',
    ],
  },
};
