import { formatWholeIls } from '@/lib/utils';
import { GROUND_SCHOOL_INSTRUCTOR, GROUND_SCHOOL_ORAL_PREP } from '../../constants';
import type { GroundSchoolOralPrepCopy } from '../types';

const { acsCode, sessionCount, hoursPerSession, totalHours, hourlyRateIls, tuitionIls } = GROUND_SCHOOL_ORAL_PREP;
const hourlyRate = formatWholeIls(hourlyRateIls);
const tuition = formatWholeIls(tuitionIls);

export const GROUND_SCHOOL_ORAL_PREP_AR: GroundSchoolOralPrepCopy = {
  badge: `تدريب فردي للاختبار الشفوي 1-على-1 · ${acsCode}`,
  title: 'التحضير للاختبار الشفوي لرخصة الطيار الخاص FAA (فردي 1-على-1)',
  subtitle: `تدريب فردي مكثف لمدة ${totalHours} ساعات مبني مباشرة على معايير اعتماد الطيار الخاص الرسمية من FAA (${acsCode}). تدرّب على أسئلة السيناريوهات الواقعية من إسرائيل قبل السفر إلى الولايات المتحدة للاختبار العملي.`,
  priceCardLabel: 'باقة التحضير الشفوي الفردية المتكاملة (1-على-1)',
  hourlyRateNote: `${hourlyRate} للساعة · باقة كاملة لمدة ${totalHours} ساعات (شامل الضريبة)`,
  sessionsMeta: `إجمالي ${totalHours} ساعات · ${sessionCount} جلسات فردية × ${hoursPerSession} س`,
  deliveryMeta: 'بث مباشر عبر الإنترنت أو حضورياً في SimDream تل أبيب',
  primaryCta: 'التسجيل والدفع عبر الإنترنت',
  inquiryCta: 'استفسر عن التحضير الشفوي',
  sessionsTitle: `خطة الجلسات الـ ${sessionCount} وفق معايير الاعتماد (${acsCode})`,
  sessions: [
    {
      sessionTag: `الجلسة 1 · ${hoursPerSession} س`,
      title: 'تجهيز ما قبل الرحلة واللوائح وصلاحية الطائرة وملف الاختبار',
      description:
        'مراجعة مؤهلات الطيار (14 CFR Part 61)، وصلاحية الطيران والشهادة الطبية، ووثائق الطائرة الإلزامية (قاعدة ARROW)، والفحوصات الدورية، وتوجيهات صلاحية الطيران (AD)، ومسار قرار المعدات غير الصالحة (14 CFR 91.213) مع تنظيم وفهرسة ملف الاختبار.',
    },
    {
      sessionTag: `الجلسة 2 · ${hoursPerSession} س`,
      title: 'الطقس والمجال الجوي والملاحة وأنظمة الطائرة',
      description:
        'تقديم إحاطات حية لتقارير METAR وTAF وخرائط التوقعات، ومراجعة قواعد VFR/SVFR والمجالات ذات الاستخدام الخاص على خريطة Sectional، والدفاع عن خطة الرحلة والوزن والاتزان وجداول الأداء وسيناريوهات الطوارئ من دليل تشغيل الطائرة (POH).',
    },
    {
      sessionTag: `الجلسة 3 · ${hoursPerSession} س`,
      title: 'اختبار شفوي تجريبي كامل ومراجعة مكتوبة لنقاط الضعف',
      description: `محاكاة واقعية لمدة ${hoursPerSession} س بأسلوب ممتحن طيران معتمد من FAA (DPE) وفق نطاق Area I في معايير الاعتماد (${acsCode}) وأسئلة السيناريوهات المتتابعة، تنتهي بتقرير مكتوب للفجوات وخطة مراجعة مركزة قبل يوم الاختبار.`,
    },
  ],
  whyUsTitle: 'لماذا تستعد لاختبار FAA الشفوي معنا',
  benefits: [
    {
      title: 'أسئلة سيناريوهات واقعية بأسلوب الممتحن بدلاً من الحفظ الآلي',
      description:
        'يقيّم ممتحن الطيران المعتمد من FAA (DPE) حسن التقدير وإدارة المخاطر والإجابة عن سؤال «لماذا؟»، وليس تسميع التعريفات. تدربك كل جلسة على تبرير قراراتك بثبات في مواقف طيران واقعية.',
    },
    {
      title: `20 عاماً من التدريب المعتمد من FAA (${GROUND_SCHOOL_INSTRUCTOR.credentials})`,
      description: `عمل فردي مباشر 1-على-1 مع ${GROUND_SCHOOL_INSTRUCTOR.name} (${GROUND_SCHOOL_INSTRUCTOR.credentials})، مخصص بالكامل لدليل تشغيل طائرتك التدريبية (POH)، ومسار رحلتك المخطط، وفجواتك المعرفية الخاصة.`,
    },
    {
      title: 'طلاقة في الإنجليزية التخصصية للطيران قبل السفر إلى الولايات المتحدة',
      description:
        'تدرّب من إسرائيل على شرح اللوائح ونشرات الطقس وحدود المجال الجوي وأنظمة الطائرة بمصطلحات FAA الدقيقة حتى لا يبطئك الحاجز اللغوي أمام طاولة الاختبار.',
    },
    {
      title: 'احمِ ميزانية اختبارك العملي في الخارج',
      description:
        'دخول الاختبار الشفوي دون استعداد كافٍ قد يكلّف $700–$1,200 رسوم إعادة اختبار لدى ممتحن الطيران المعتمد (DPE)، إضافة إلى ليالي فندق وتعديل تذاكر واستئجار طائرة في الولايات المتحدة. التحضير المتقن مسبقاً يحمي وقتك وميزانيتك.',
    },
    {
      title: 'تقرير مكتوب وعملي لمعالجة نقاط الضعف',
      description: `تنهي الجلسة ${sessionCount} بتقرير مكتوب واضح مرتبط ببنود معيار الاعتماد الرسمي (${acsCode})، يوضح المجالات التي تتقنها والنقاط المحددة التي تحتاج إلى مراجعة قبل صباح الاختبار.`,
    },
  ],
  checkoutOptionLabel: `التحضير الشفوي (${totalHours} س)`,
  checkoutTitle: 'احجز التحضير للاختبار الشفوي وادفع عبر الإنترنت',
  checkoutSubtitle: `أدخل بياناتك ووافق على سياسات البرنامج للانتقال إلى الدفع الآمن لباقة التحضير الفردية للاختبار الشفوي لرخصة الطيار الخاص FAA (${totalHours} ساعات، ${sessionCount} × ${hoursPerSession} س).`,
  tuitionLabel: `باقة التحضير الشفوي المتكاملة (${totalHours} ساعات)`,
  tuitionDetail: `إجمالي سعر الباقة ${tuition} بالشيكل الإسرائيلي شامل الضريبة (${totalHours} ساعات · ${sessionCount} جلسات فردية × ${hoursPerSession} س بسعر ${hourlyRate} للساعة وفق معيار ${acsCode}). تُحدد مواعيد الجلسات الفردية مباشرة مع المدرب بعد التسجيل.`,
  disclosureNote:
    'تقدم SimDream تدريباً فردياً مستقلاً وتقييماً تجريبياً للاختبار الشفوي بإشراف مدرب طيران معتمد. الاختبار العملي الرسمي لـ FAA والقرار النهائي بالنتيجة هما من اختصاص ممتحن طيران مستقل معتمد من FAA (DPE) وحده.',
};
