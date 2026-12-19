import { FACILITY_INFO } from '@/lib/config/facility-info';
import type { Language } from '@/lib/i18n/languages';

export const ACCESSIBILITY_STATEMENT_VERSION = '2026-12-19';

interface AccessibilitySection {
  id: string;
  number: string;
  title: string;
  items: readonly string[];
}

interface AccessibilityCopy {
  badge: string;
  title: string;
  legalLine: string;
  address: string;
  versionLabel: string;
  intro: string;
  sections: readonly AccessibilitySection[];
  contactQuestion: string;
  rulesLinkLabel: string;
}

const REG = FACILITY_INFO.companyRegistrationNumber;
const PHONE = FACILITY_INFO.contact.phoneDisplay;
const EMAIL = FACILITY_INFO.contact.email;
const STREET_EN = FACILITY_INFO.address.streetEn;
const STREET_HE = FACILITY_INFO.address.streetHe;
const HOURS = `${FACILITY_INFO.hours.daily.open}–${FACILITY_INFO.hours.daily.close}`;

export const ACCESSIBILITY_FOOTER_LABEL: Record<Language, string> = {
  he: 'הצהרת נגישות',
  en: 'Accessibility Statement',
  ru: 'Заявление о доступности',
  fr: 'Déclaration d’accessibilité',
  ar: 'بيان إمكانية الوصول',
  es: 'Declaración de accesibilidad',
  de: 'Barrierefreiheitserklärung',
};

export const ACCESSIBILITY_COPY: Record<Language, AccessibilityCopy> = {
  he: {
    badge: 'נגישות האתר והמרכז · תקן ת״י 5568 / WCAG 2.1 AA',
    title: 'הצהרת נגישות',
    legalLine: `${FACILITY_INFO.legalNameHe} · ח.פ. ${REG}`,
    address: `${STREET_HE}, תל אביב-יפו ${FACILITY_INFO.address.postalCode} (שכונת מונטיפיורי)`,
    versionLabel: 'עדכון אחרון',
    intro:
      'סימדרים בע״מ פועלת בהתאם לחוק שוויון זכויות לאנשים עם מוגבלות, תשנ״ח–1998, ולתקנות הנגישות לשירות ולאינטרנט, כדי לאפשר חוויית גלישה וביקור נגישה, מכבדת ושוויונית.',
    sections: [
      {
        id: 'digital',
        number: '1',
        title: 'נגישות דיגיטלית באתר (WCAG 2.1 AA / ת״י 5568)',
        items: [
          'האתר נבנה עם מבנה סמנטי תקני, כותרות מדורגות, אזורי ניווט (landmarks) ותוויות ARIA לקוראי מסך.',
          'תמיכה מלאה בניווט מקלדת (Tab / Shift+Tab / Enter / Escape), סימון פוקוס ברור וקישור דילוג לתוכן המרכזי.',
          'ניגודיות צבעים ברמת WCAG 2.1 AA בכל ערכות התצוגה (SimDream Day, Cockpit Night ו-Clean Studio) ותמיכה בהעדפת הפחתת תנועה (prefers-reduced-motion).',
          'תמיכה בכיווניות RTL/LTR ב-7 שפות ובידוד נתונים טכניים ומחירים (Bidi) לקריאה מדויקת.',
        ],
      },
      {
        id: 'venue',
        number: '2',
        title: 'נגישות פיזית במרכז הסימולטור (תל אביב)',
        items: [
          `כתובת המרכז: ${STREET_HE}, תל אביב-יפו (כ-4 דקות הליכה מתחנת הרכבת הקלה ״יהודית״ וכ-9 דקות מתחנת רכבת ״השלום״; חניונים מוסדרים בקרבת הבניין).`,
          'כניסה למבנה ומעלית לקומת המרכז, וכן גישה לאזור הקבלה והתדריך לפני הטיסה.',
          'סימולטור הבואינג 737 MAX מותקן על במת תנועה 3DoF מוגבהת ובעל מבנה קוקפיט 1:1. ניתן לתאם מראש סיוע אישי של הקברניט בכניסה לקוקפיט, וכן לבחור טיסה רגועה או השהיית תנועת הבמה לפי הצורך.',
          'התאמת ההשתתפות נקבעת לפי שיקולי בטיחות ענייניים ומידתיים בלבד, בהתאם לפרק 19 בתקנון המרכז.',
        ],
      },
      {
        id: 'coordinator',
        number: '3',
        title: 'רכז נגישות, פניות ותיאום התאמות',
        items: [
          `לכל בקשה להתאמת נגישות לפני הביקור, שאלה או דיווח על תקלת נגישות באתר, ניתן לפנות אלינו ישירות בטלפון ${PHONE}, ב-WhatsApp או בדוא״ל ${EMAIL}.`,
          `שעות הפעילות והמענה: ימים א׳–ש׳, ${HOURS} (בתיאום מראש).`,
          'אנו בוחנים כל פנייה בהקדם ופועלים למתן מענה ותיקון מהיר ככל האפשר.',
        ],
      },
    ],
    contactQuestion: 'זקוקים להתאמת נגישות או נתקלתם בקושי באתר?',
    rulesLinkLabel: 'פרק 19 בתקנון המרכז',
  },
  en: {
    badge: 'Website & Venue Accessibility · IS 5568 / WCAG 2.1 AA',
    title: 'Accessibility Statement',
    legalLine: `${FACILITY_INFO.legalNameEn} · Reg. No. ${REG}`,
    address: `${STREET_EN}, Tel Aviv-Yafo ${FACILITY_INFO.address.postalCode} (Montefiore)`,
    versionLabel: 'Last updated',
    intro:
      'Sim Dream LTD operates in accordance with Israel’s Equal Rights for Persons with Disabilities Law, 5758–1998, and applicable service and web accessibility regulations to provide an inclusive, respectful booking and simulator experience.',
    sections: [
      {
        id: 'digital',
        number: '1',
        title: 'Digital Accessibility (WCAG 2.1 AA / IS 5568)',
        items: [
          'Semantic HTML landmarks, structured headings, descriptive form labels, and ARIA attributes for screen-reader compatibility.',
          'Full keyboard navigation (Tab / Shift+Tab / Enter / Escape), visible focus indicators, and a skip-to-content link.',
          'WCAG 2.1 AA color contrast verified across SimDream Day, Cockpit Night, and Clean Studio themes, plus prefers-reduced-motion support.',
          'Proper RTL/LTR directionality across all 7 languages with bidirectional isolation for prices, schedules, and aviation telemetry.',
        ],
      },
      {
        id: 'venue',
        number: '2',
        title: 'Physical Venue & Cockpit Access (Tel Aviv)',
        items: [
          `Location: ${STREET_EN}, Tel Aviv-Yafo (~4 min walk from Yehudit Light Rail station and ~9 min from HaShalom Train Station; public parking lots nearby).`,
          'Building entrance and elevator access to the center floor, reception lounge, and pre-flight briefing area.',
          'The 1:1 Boeing 737 MAX cockpit sits on an elevated 3DoF motion platform. Please contact us before your visit to coordinate captain assistance entering the seat or to fly with gentle/paused motion settings.',
          'Participation suitability is assessed strictly on relevant, proportionate safety grounds in accordance with Chapter 19 of our Facility Rules.',
        ],
      },
      {
        id: 'coordinator',
        number: '3',
        title: 'Accessibility Coordinator & Enquiries',
        items: [
          `For pre-visit accessibility accommodations or to report any digital accessibility issue, contact us by phone at ${PHONE}, via WhatsApp, or by email at ${EMAIL}.`,
          `Operating hours: Sun–Sat ${HOURS} (pre-booking required).`,
          'Every accessibility enquiry is prioritized and addressed promptly.',
        ],
      },
    ],
    contactQuestion: 'Need an accessibility accommodation or spotted an issue?',
    rulesLinkLabel: 'Read Facility Rules Ch. 19',
  },
  ru: {
    badge: 'Доступность сайта и центра · IS 5568 / WCAG 2.1 AA',
    title: 'Заявление о доступности',
    legalLine: `${FACILITY_INFO.legalNameEn} · Рег. № ${REG}`,
    address: `${STREET_EN}, Тель-Авив-Яффо ${FACILITY_INFO.address.postalCode} (район Монтефиори)`,
    versionLabel: 'Последнее обновление',
    intro:
      'Sim Dream LTD действует в соответствии с Законом Израиля о равных правах людей с ограниченными возможностями (5758–1998) и стандартами веб-доступности, обеспечивая удобное бронирование и посещение центра.',
    sections: [
      {
        id: 'digital',
        number: '1',
        title: 'Цифровая доступность сайта (WCAG 2.1 AA / IS 5568)',
        items: [
          'Семантическая разметка, логическая иерархия заголовков, подписи форм и ARIA-атрибуты для программ чтения с экрана.',
          'Полная навигация с клавиатуры (Tab / Shift+Tab / Enter / Escape), заметный индикатор фокуса и ссылка перехода к основному контенту.',
          'Контрастность уровня WCAG 2.1 AA во всех темах оформления (SimDream Day, Cockpit Night и Clean Studio) и поддержка prefers-reduced-motion.',
          'Корректная поддержка RTL/LTR на всех 7 языках с изоляцией цен, времени и авиационных кодов.',
        ],
      },
      {
        id: 'venue',
        number: '2',
        title: 'Физическая доступность центра в Тель-Авиве',
        items: [
          `Адрес: ${STREET_EN}, Тель-Авив-Яффо (~4 минуты пешком от станции лёгкого метро «Йехудит» и ~9 минут от станции «Ха-Шалом»; рядом городские парковки).`,
          'Вход в здание, лифт на этаж центра, доступ в зону ожидания и предполетного брифинга.',
          'Кабина Boeing 737 MAX 1:1 установлена на приподнятой 3DoF-платформе. Сообщите нам заранее, если нужна помощь капитана при посадке или плавный/отключённый режим движения.',
          'Допуск к участию определяется исключительно обоснованными и соразмерными требованиями безопасности согласно главе 19 Правил центра.',
        ],
      },
      {
        id: 'coordinator',
        number: '3',
        title: 'Координатор доступности и контакты',
        items: [
          `По вопросам адаптации визита или замечаниям о доступности сайта свяжитесь с нами по телефону ${PHONE}, в WhatsApp или по почте ${EMAIL}.`,
          `Часы работы: Вс–Сб ${HOURS} (по предварительной записи).`,
          'Мы оперативно рассматриваем каждое обращение и устраняем выявленные барьеры.',
        ],
      },
    ],
    contactQuestion: 'Нужны специальные условия посещения или есть вопрос по доступности?',
    rulesLinkLabel: 'Глава 19 Правил центра',
  },
  fr: {
    badge: 'Accessibilité web et du site · IS 5568 / WCAG 2.1 AA',
    title: 'Déclaration d’accessibilité',
    legalLine: `${FACILITY_INFO.legalNameEn} · N° d’enregistrement ${REG}`,
    address: `${STREET_EN}, Tel-Aviv-Jaffa ${FACILITY_INFO.address.postalCode} (Montefiore)`,
    versionLabel: 'Dernière mise à jour',
    intro:
      'Sim Dream LTD agit conformément à la loi israélienne sur l’égalité des droits des personnes handicapées (5758–1998) et aux normes d’accessibilité numérique afin d’offrir une expérience inclusive et respectueuse.',
    sections: [
      {
        id: 'digital',
        number: '1',
        title: 'Accessibilité numérique (WCAG 2.1 AA / IS 5568)',
        items: [
          'Structure HTML sémantique, hiérarchie de titres cohérente, libellés explicites et attributs ARIA compatibles avec les lecteurs d’écran.',
          'Navigation complète au clavier (Tab / Shift+Tab / Enter / Escape), indicateurs de focus visibles et lien d’accès direct au contenu.',
          'Contraste conforme WCAG 2.1 AA sur les thèmes SimDream Day, Cockpit Night et Clean Studio, avec respect de prefers-reduced-motion.',
          'Gestion RTL/LTR rigoureuse dans les 7 langues et isolation bidirectionnelle des tarifs, horaires et données aéronautiques.',
        ],
      },
      {
        id: 'venue',
        number: '2',
        title: 'Accès physique au centre et au cockpit (Tel-Aviv)',
        items: [
          `Adresse : ${STREET_EN}, Tel-Aviv-Jaffa (~4 min à pied de la station de tramway Yehudit, ~9 min de la gare HaShalom ; parkings publics à proximité).`,
          'Accès au bâtiment avec ascenseur jusqu’à l’étage du centre, espace d’accueil et salle de briefing.',
          'Le cockpit Boeing 737 MAX 1:1 repose sur une plateforme mobile 3DoF surélevée. Contactez-nous avant votre venue pour organiser l’aide du commandant ou un vol avec mouvement réduit ou en pause.',
          'L’aptitude à participer repose uniquement sur des critères de sécurité proportionnés, conformément au chapitre 19 du règlement.',
        ],
      },
      {
        id: 'coordinator',
        number: '3',
        title: 'Référent accessibilité et demandes',
        items: [
          `Pour préparer un aménagement avant votre séance ou signaler un problème d’accessibilité, appelez le ${PHONE}, écrivez sur WhatsApp ou envoyez un e-mail à ${EMAIL}.`,
          `Horaires : dim.–sam. ${HOURS} (sur réservation).`,
          'Chaque demande est traitée en priorité dans les meilleurs délais.',
        ],
      },
    ],
    contactQuestion: 'Besoin d’un aménagement ou d’assistance pour l’accessibilité ?',
    rulesLinkLabel: 'Chapitre 19 du règlement',
  },
  ar: {
    badge: 'إمكانية الوصول للموقع والمركز · IS 5568 / WCAG 2.1 AA',
    title: 'بيان إمكانية الوصول',
    legalLine: `${FACILITY_INFO.legalNameEn} · رقم التسجيل ${REG}`,
    address: `${STREET_EN}، تل أبيب-يافا ${FACILITY_INFO.address.postalCode} (مونتيفيوري)`,
    versionLabel: 'آخر تحديث',
    intro:
      'تعمل Sim Dream LTD وفقاً لقانون المساواة في الحقوق للأشخاص ذوي الإعاقة (5758–1998) ولوائح إمكانية الوصول الرقمية والخدمية، لتوفير تجربة حجز وزيارة ميسّرة ومحترمة للجميع.',
    sections: [
      {
        id: 'digital',
        number: '1',
        title: 'إمكانية الوصول الرقمية (WCAG 2.1 AA / IS 5568)',
        items: [
          'بنية HTML دلالية، تدرج عناوين واضح، تسميات نماذج دقيقة وخصائص ARIA متوافقة مع قارئات الشاشة.',
          'دعم كامل للتنقل عبر لوحة المفاتيح (Tab / Shift+Tab / Enter / Escape) مع مؤشرات تركيز واضحة ورابط تخطي إلى المحتوى الرئيسي.',
          'تباين ألوان معتمد بمستوى WCAG 2.1 AA في جميع أنماط العرض (SimDream Day وCockpit Night وClean Studio) مع احترام تفضيل تقليل الحركة.',
          'دعم دقيق لاتجاه النص RTL/LTR بـ 7 لغات مع عزل الأسعار والمواعيد والبيانات الفنية.',
        ],
      },
      {
        id: 'venue',
        number: '2',
        title: 'الوصول الفعلي للمركز وقمرة القيادة (تل أبيب)',
        items: [
          `العنوان: ${STREET_EN}، تل أبيب-يافا (~4 دقائق سيراً من محطة القطار الخفيف «يهوديت» و~9 دقائق من محطة «هاشالوم»؛ مواقف سيارات عامة قريبة).`,
          'مدخل المبنى ومصعد إلى طابق المركز، مع وصول مريح لمنطقة الاستقبال والإحاطة قبل الرحلة.',
          'تقع قمرة Boeing 737 MAX بمقياس 1:1 على منصة حركة 3DoF مرتفعة. يُرجى التواصل معنا مسبقاً لتنسيق مساعدة القبطان عند الدخول أو اختيار تشغيل الحركة بهدوء أو إيقافها مؤقتاً.',
          'تُحدد ملاءمة المشاركة وفق اعتبارات السلامة الموضوعية والمتناسبة فقط، طبقاً للفصل 19 من شروط المركز.',
        ],
      },
      {
        id: 'coordinator',
        number: '3',
        title: 'منسّق إمكانية الوصول والتواصل',
        items: [
          `لطلب أي ترتيبات وصول قبل الزيارة أو للإبلاغ عن مشكلة في إمكانية الوصول بالموقع، تواصل معنا عبر الهاتف ${PHONE} أو WhatsApp أو البريد الإلكتروني ${EMAIL}.`,
          `ساعات العمل: الأحد–السبت ${HOURS} (بحجز مسبق).`,
          'نتعامل مع جميع طلبات إمكانية الوصول بأولوية وسرعة.',
        ],
      },
    ],
    contactQuestion: 'هل تحتاج إلى ترتيبات وصول خاصة أو واجهت صعوبة في الموقع؟',
    rulesLinkLabel: 'الفصل 19 من شروط المركز',
  },
  es: {
    badge: 'Accesibilidad web y del centro · IS 5568 / WCAG 2.1 AA',
    title: 'Declaración de accesibilidad',
    legalLine: `${FACILITY_INFO.legalNameEn} · Reg. N.º ${REG}`,
    address: `${STREET_EN}, Tel Aviv-Yafo ${FACILITY_INFO.address.postalCode} (Montefiore)`,
    versionLabel: 'Última actualización',
    intro:
      'Sim Dream LTD actúa conforme a la Ley de Igualdad de Derechos para Personas con Discapacidad de Israel (5758–1998) y la normativa de accesibilidad vigente para ofrecer una reserva y visita inclusivas.',
    sections: [
      {
        id: 'digital',
        number: '1',
        title: 'Accesibilidad digital (WCAG 2.1 AA / IS 5568)',
        items: [
          'Estructura HTML semántica, encabezados jerárquicos, etiquetas descriptivas y atributos ARIA compatibles con lectores de pantalla.',
          'Navegación completa por teclado (Tab / Shift+Tab / Enter / Escape), indicadores de foco visibles y enlace para saltar al contenido.',
          'Contraste verificado WCAG 2.1 AA en los temas SimDream Day, Cockpit Night y Clean Studio, y soporte para prefers-reduced-motion.',
          'Dirección RTL/LTR correcta en los 7 idiomas con aislamiento bidireccional para precios, horarios y telemetría.',
        ],
      },
      {
        id: 'venue',
        number: '2',
        title: 'Acceso físico al centro y a la cabina (Tel Aviv)',
        items: [
          `Dirección: ${STREET_EN}, Tel Aviv-Yafo (~4 min a pie del tren ligero Yehudit y ~9 min de la estación HaShalom; aparcamientos públicos cercanos).`,
          'Entrada al edificio con ascensor hasta la planta del centro, zona de recepción y sala de briefing.',
          'La cabina Boeing 737 MAX 1:1 está montada sobre una plataforma móvil 3DoF elevada. Avísanos antes de tu visita para coordinar ayuda del capitán al subir o volar con movimiento suave o pausado.',
          'La idoneidad para participar se evalúa únicamente por criterios proporcionales de seguridad, conforme al Capítulo 19 de las Normas del Centro.',
        ],
      },
      {
        id: 'coordinator',
        number: '3',
        title: 'Coordinación de accesibilidad y contacto',
        items: [
          `Para solicitar ajustes previos a tu visita o informar una incidencia de accesibilidad web, contáctanos por teléfono al ${PHONE}, por WhatsApp o por correo a ${EMAIL}.`,
          `Horario: dom.–sáb. ${HOURS} (con reserva previa).`,
          'Revisamos cada consulta de accesibilidad con prioridad.',
        ],
      },
    ],
    contactQuestion: '¿Necesitas un ajuste de accesibilidad o detectaste un problema?',
    rulesLinkLabel: 'Capítulo 19 de las Normas',
  },
  de: {
    badge: 'Website- & Standort-Barrierefreiheit · IS 5568 / WCAG 2.1 AA',
    title: 'Barrierefreiheitserklärung',
    legalLine: `${FACILITY_INFO.legalNameEn} · Reg.-Nr. ${REG}`,
    address: `${STREET_EN}, Tel Aviv-Jaffa ${FACILITY_INFO.address.postalCode} (Montefiore)`,
    versionLabel: 'Zuletzt aktualisiert',
    intro:
      'Sim Dream LTD handelt gemäß dem israelischen Gesetz über die Gleichberechtigung von Menschen mit Behinderungen (5758–1998) und den geltenden Barrierefreiheitsvorschriften für ein zugängliches Buchungs- und Besuchserlebnis.',
    sections: [
      {
        id: 'digital',
        number: '1',
        title: 'Digitale Barrierefreiheit (WCAG 2.1 AA / IS 5568)',
        items: [
          'Semantische HTML-Landmarks, klare Überschriftenstruktur, eindeutige Formularbeschriftungen und ARIA-Attribute für Screenreader.',
          'Vollständige Tastaturnavigation (Tab / Shift+Tab / Enter / Escape), sichtbare Fokusrahmen und ein Link zum Hauptinhalt.',
          'Geprüfter WCAG 2.1 AA Farbkontrast in allen Designs (SimDream Day, Cockpit Night und Clean Studio) sowie Unterstützung für prefers-reduced-motion.',
          'Korrekte RTL/LTR-Ausrichtung in allen 7 Sprachen mit Bidi-Isolierung für Preise, Zeiten und Flugdaten.',
        ],
      },
      {
        id: 'venue',
        number: '2',
        title: 'Physischer Zugang zum Zentrum & Cockpit (Tel Aviv)',
        items: [
          `Adresse: ${STREET_EN}, Tel Aviv-Jaffa (~4 Min. zu Fuß zur Stadtbahn Yehudit, ~9 Min. zum Bahnhof HaShalom; öffentliche Parkplätze in der Nähe).`,
          'Gebäudezugang mit Aufzug zur Etage des Zentrums sowie Zugang zu Empfang und Briefing-Bereich.',
          'Das 1:1 Boeing 737 MAX Cockpit steht auf einer erhöhten 3DoF-Bewegungsplattform. Bitte kontaktieren Sie uns vorab, um Unterstützung beim Einstieg oder sanfte/pausierte Bewegungseinstellungen zu vereinbaren.',
          'Die Teilnahmefähigkeit richtet sich ausschließlich nach sachlichen, verhältnismäßigen Sicherheitskriterien gemäß Kapitel 19 der Zentrumsregeln.',
        ],
      },
      {
        id: 'coordinator',
        number: '3',
        title: 'Ansprechpartner für Barrierefreiheit',
        items: [
          `Für individuelle Anpassungen vor Ihrem Besuch oder Rückmeldungen zur Barrierefreiheit erreichen Sie uns telefonisch unter ${PHONE}, per WhatsApp oder per E-Mail an ${EMAIL}.`,
          `Öffnungszeiten: So–Sa ${HOURS} (mit vorheriger Buchung).`,
          'Wir bearbeiten jede Anfrage zur Barrierefreiheit zeitnah und vorrangig.',
        ],
      },
    ],
    contactQuestion: 'Benötigen Sie eine Barrierefreiheits-Anpassung oder haben Sie Feedback?',
    rulesLinkLabel: 'Kapitel 19 der Zentrumsregeln',
  },
};
