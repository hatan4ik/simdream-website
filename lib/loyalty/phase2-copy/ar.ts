import type { CrewClubPhase2Copy } from './types';

export const CREW_CLUB_PHASE2_COPY_AR: CrewClubPhase2Copy = {
  perks: {
    sectionTitle: 'مزايا رتبة الطاقم النشطة لديك',
    welcomeJumpseat: 'ميزة ترحيبية: مقعد مراقب إضافي مجاني (أول رحلة مدفوعة من ₪690)',
    ongoingJumpseat: 'مقعد مراقب إضافي مجاني في كل رحلة',
    annualUpgrades: '+{count} ترقية سنوية في ساعات النهار (60m→90m)',
    priorityAccess: 'وصول مبكر قبل 48h لمواعيد الجمعة والسبت',
  },
  referralDashboard: {
    title: 'برنامج إحالة Wingman',
    subtitle: 'امنح طياراً جديداً خصم ₪50 على أول رحلة 60m+ واحصل على بطاقة هدية بقيمة ₪100.',
    lockedNotice:
      'أتمم أول رحلة مدفوعة لك لفتح رابط الإحالة الشخصي الخاص بك في Wingman.',
    linkLabel: 'رابط دعوتك الشخصي في Wingman',
    copyLinkCta: 'نسخ رابط الدعوة',
    copiedLabel: 'تم النسخ',
    annualCapLabel: 'الإحالات المكافَأة هذا العام: {used} / {cap}',
    pendingLabel: '{count} إحالات قيد الانتظار · ₪{amount} بانتظار إتمام الرحلة',
    friendGetsLabel: 'يحصل صديقك على (رمز خصم لرحلة 60m+)',
    youGetLabel: 'تحصل أنت على (بطاقة هدية بعد 24 ساعة من الرحلة)',
  },
  referralClaim: {
    badge: 'دعوة Wingman',
    title: 'احصل على رمز خصم ₪50 لرحلتك الأولى',
    subtitle:
      'هل دعاك أحد طياري Sim Dream؟ أدخل بياناتك لإصدار رمز خصم لمرة واحدة بقيمة ₪50 على أول رحلة مدفوعة مدتها 60m+.',
    nameLabel: 'الاسم (اختياري)',
    emailLabel: 'البريد الإلكتروني',
    phoneLabel: 'رقم الهاتف المحمول',
    submitCta: 'احصل على رمز ₪50',
    submittingLabel: 'جارٍ إصدار الرمز…',
    successTitle: 'رمز Wingman بقيمة ₪50 جاهز للاستخدام',
    successHint:
      'طبّق هذا الرمز عند الدفع على أي رحلة مدفوعة مدتها 60m+. عرض واحد لكل حجز.',
    copyCodeLabel: 'نسخ الرمز',
    copiedLabel: 'تم النسخ',
    bookNowCta: 'احجز رحلتك الآن',
    errorSelfReferral:
      'لا يمكنك استخدام دعوة Wingman الخاصة بك. شارك هذا الرابط مع صديق لم يسبق له الطيران في Sim Dream.',
    errorExistingCustomer:
      'هذا البريد الإلكتروني أو رقم الهاتف مرتبط بالفعل برحلة سابقة في Sim Dream. دعوة Wingman مخصصة للطيارين الجدد في رحلتهم الأولى.',
    errorAnnualCap:
      'وصل رابط دعوة Wingman هذا إلى الحد السنوي للمكافآت. يمكنك حجز رحلتك مباشرة في Sim Dream.',
    errorSelfOrExisting:
      'هذه الدعوة مخصصة للعملاء الجدد تماماً في Sim Dream فقط (تُستثنى الإحالة الذاتية والعملاء الحاليون).',
    errorInvalid: 'يرجى إدخال بريد إلكتروني ورقم هاتف صحيحين عبر رابط دعوة نشط.',
    errorUnavailable:
      'إصدار رموز إحالة Wingman غير متاح مؤقتاً. يرجى المحاولة لاحقاً.',
  },
  bookingUpgrades: {
    sectionTitle: 'أو استبدل بميزة أو ترقية في القمرة',
    cashModeLabel: 'خصم نقاط الطيران (10 نقاط = ₪1)',
    extraJumpseatLabel: 'مقعد مراقب إضافي (450 نقطة → ₪90)',
    plus30mLabel: 'ترقية نهارية +30m (900 نقطة → ₪160 · الأحد–الثلاثاء 10:00–18:00)',
    moduleLabel: 'وحدة Cold & Dark أو X-Wind/IFR (1,100 نقطة → ₪200–₪250 · الأحد–الثلاثاء 10:00–18:00)',
    offPeakOnlyHint:
      'اختر موعداً من الأحد إلى الثلاثاء 10:00–18:00 لفتح ترقية +30m ووحدات القمرة.',
  },
  ledger: {
    title: 'النشاط الأخير لنقاط الطيران',
    empty: 'لا توجد معاملات لنقاط الطيران بعد — ستظهر هنا الرحلات المكتملة والمكافآت.',
    typeEarn: 'مكتسب',
    typeRedeem: 'مستخدم',
    typeAdjust: 'تعديل',
  },
};
