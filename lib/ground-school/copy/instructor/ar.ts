import { GROUND_SCHOOL_INSTRUCTOR, GROUND_SCHOOL_INSTRUCTOR_OLEG } from '../../constants';
import type {
  GroundSchoolAdditionalInstructorCopy,
  GroundSchoolInstructorProfileCopy,
} from '../types';

const PASS_RATE = `${GROUND_SCHOOL_INSTRUCTOR.firstTimePassRatePercent}%`;

export const GROUND_SCHOOL_INSTRUCTOR_PROFILE_AR: GroundSchoolInstructorProfileCopy = {
  photoAlt: `${GROUND_SCHOOL_INSTRUCTOR.name} (${GROUND_SCHOOL_INSTRUCTOR.credentials})، المدرب الرئيسي للدراسة الأرضية FAA، أمام طائرة تدريب ذات محركين على ساحة المطار`,
  highlights: [
    { value: PASS_RATE, label: 'نسبة النجاح في الاختبار العملي من المحاولة الأولى' },
    { value: 'Hawker 800XPi', label: 'أهلية طراز HS-125 · ضابط أول إسعاف جوي Part 135' },
    { value: 'Part 141 & 61', label: 'Aviator College و-Royal Flight Academy في فلوريدا' },
    { value: 'BSc · MBA', label: 'جامعة تل أبيب · التخنيون · NASA Langley' },
  ],
  bioParagraphs: [
    `يجمع ${GROUND_SCHOOL_INSTRUCTOR.name} بين تدريب الطيران والطيران الاحترافي من جهة، والهندسة والقيادة التنفيذية من جهة أخرى. يحمل رخصة طيار تجاري من FAA مع أهلية الطيران الآلي (Instrument) وشهادات التدريب CFI وCFII وMEI، بالإضافة إلى أهلية طراز (Type Rating) على طائرة HS-125.`,
    `بدأ مسيرته التدريبية في Aviator College of Aeronautical Science & Technology (مدرسة طيران وفق Part 141 في فورت بيرس بولاية فلوريدا)، حيث درّس مساقات الدراسة الأرضية الجامعية في الطيران التجاري، والطيران الآلي (Instrument Airplane)، والأرصاد الجوية للطيران، وأساسيات التدريس (Fundamentals of Instruction)، وبرامج CFI/CFII. كما عمل مدرب طيران في Royal Flight Academy (مدرسة Part 61 في فيرو بيتش)، وأعدّ وأوصى بعشرات الطلاب لاختبارات الطيران العملية (Checkrides) بنسبة نجاح بلغت ${PASS_RATE} من المحاولة الأولى.`,
    'خارج قاعة الدراسة، عمل إيدان ضابطاً أول على طائرة رجال الأعمال Hawker 800XPi في عمليات الإخلاء الطبي الجوي (Medevac) وفق Part 135، حيث يشكّل الالتزام بإجراءات التشغيل القياسية (SOP) وإدارة موارد الطاقم (CRM) واتخاذ القرار السليم تحت ضغط الوقت أساس كل رحلة. وينقل هذه الخبرة التشغيلية مباشرة إلى الدراسة الأرضية لربط النظرية بقرارات قمرة القيادة الواقعية.',
    'يحمل إيدان درجة البكالوريوس (BSc) في الهندسة الميكانيكية من جامعة تل أبيب وماجستير إدارة الأعمال (MBA) في إدارة التكنولوجيا من التخنيون. وخلال دراسته عمل في مختبر الديناميكا الهوائية بالجامعة وشارك في برنامج الباحثين الشباب في مركز أبحاث NASA Langley. كما أمضى عقدين في قيادة الشركات التقنية: رئيساً تنفيذياً لشركة ناشئة في الأجهزة الطبية، ومؤسساً مشاركاً لشركة Surgiteca، ومديراً عاماً لشركة HiTech Strategies، ورئيساً لمكتب الاستشارات Eisenberg Ventures، ويشغل حالياً منصب مدير التسويق الرئيسي في شركة Gadfin Ltd. المتخصصة في تكنولوجيا الطيران وتطوير الطائرات المسيرة الثقيلة من نوع eVTOL.',
  ],
};

export const GROUND_SCHOOL_ADDITIONAL_INSTRUCTORS_AR: GroundSchoolAdditionalInstructorCopy[] = [
  {
    id: GROUND_SCHOOL_INSTRUCTOR_OLEG.id,
    badge: 'مدرب FAA Gold Seal',
    role: 'مدرب طيران FAA Gold Seal · كبير مدربي طيران سابق · ATP',
    photoAlt: `${GROUND_SCHOOL_INSTRUCTOR_OLEG.name} (${GROUND_SCHOOL_INSTRUCTOR_OLEG.credentials})، مدرب أول للدراسة الأرضية FAA، داخل قمرة القيادة بسماعة الطيران وزي القبطان`,
    highlights: [
      { value: `${GROUND_SCHOOL_INSTRUCTOR_OLEG.yearsExperience}+ سنوات`, label: 'خبرة في التدريب الجوي والأرضي' },
      { value: `${GROUND_SCHOOL_INSTRUCTOR_OLEG.studentsEndorsedMin}+ اختبار`, label: 'PPL · IR · CPL · CFI · CFII · ME · MEI · ATP' },
      { value: 'Gold Seal · ATP', label: 'FAA CFI / CFII / MEI · أهلية طراز نفاث' },
      { value: 'Chief CFI · MBA', label: 'كبير مدربي طيران سابق · MBA في التسويق' },
    ],
    bioParagraphs: [
      `بخبرة تتجاوز ${GROUND_SCHOOL_INSTRUCTOR_OLEG.yearsExperience} سنوات في تدريب الطيران، يحمل ${GROUND_SCHOOL_INSTRUCTOR_OLEG.name} شهادة مدرب طيران معتمد FAA Gold Seal بتصنيفات (CFI وCFII وMEI)، ورخصة طيار نقل جوي (ATP)، بالإضافة إلى أهلية طراز (Type Rating) على الطائرات النفاثة.`,
      `خلال مسيرته المهنية أعدّ بنجاح أكثر من ${GROUND_SCHOOL_INSTRUCTOR_OLEG.studentsEndorsedMin} طالباً للاختبارات العملية لدى FAA عبر مختلف مستويات التأهيل، بما في ذلك الطيار الخاص (Private Pilot)، والطيران الآلي (Instrument Rating)، والطيار التجاري (Commercial Pilot)، وCFI وCFII، ومتعدد المحركات (Multi-Engine)، وMEI، وATP. وتشمل خبرته العمل ككبير مدربي طيران (Chief Flight Instructor) وتنفيذ عمليات طيران على الطائرات المكبسية والنفاثة على حد سواء.`,
      'يتخصص أوليغ في مساعدة الطيارين الطموحين على بناء أساس متين في علوم الطيران، والاستعداد لاختبارات المعرفة التحريرية والشفوية لدى FAA، والتقدم بثقة نحو أهدافهم المهنية في مجال الطيران. كما يحمل درجة الماجستير في إدارة الأعمال (MBA) في التسويق.',
    ],
  },
];
