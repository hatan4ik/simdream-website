import { FACILITY_INFO } from '@/lib/config/facility-info';
import type { Language } from '@/lib/i18n/languages';
import { ACCESSIBILITY_COPY_HE, type AccessibilityCopy } from './accessibility-copy-he';

const REG = FACILITY_INFO.companyRegistrationNumber;
const PHONE = FACILITY_INFO.contact.phoneDisplay;
const EMAIL = FACILITY_INFO.contact.email;
const STREET_EN = FACILITY_INFO.address.streetEn;
const fmtRange = (w: { readonly open: string; readonly close: string }) => `${w.open}–${w.close}`;
const SUN_THU = fmtRange(FACILITY_INFO.hours.sunThu);
const FRI = fmtRange(FACILITY_INFO.hours.friday);
const SAT = fmtRange(FACILITY_INFO.hours.saturday);

export const ACCESSIBILITY_COPY: Record<Language, AccessibilityCopy> = {
  he: ACCESSIBILITY_COPY_HE,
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
        title: 'Accessibility Coordinator & Inquiries',
        items: [
          `For pre-visit accessibility accommodations or to report any digital accessibility issue, contact us by phone at ${PHONE}, via WhatsApp, or by email at ${EMAIL}.`,
          `Operating hours: Sun–Thu ${SUN_THU} · Fri ${FRI} · Sat ${SAT} (pre-booking required).`,
          'Every accessibility inquiry is prioritized and addressed promptly.',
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
    address: `ул. Гершона Шаца, 36, Тель-Авив-Яффо, ${FACILITY_INFO.address.postalCode} (район Монтефиоре)`,
    versionLabel: 'Последнее обновление',
    intro:
      'Компания Sim Dream LTD работает в соответствии с Законом Израиля о равных правах людей с ограниченными возможностями (5758–1998) и действующими стандартами доступности услуг и сайтов, чтобы бронирование и визит в центр были комфортными и уважительными для каждого гостя.',
    sections: [
      {
        id: 'digital',
        number: '1',
        title: 'Цифровая доступность (WCAG 2.1 AA / IS 5568)',
        items: [
          'Семантическая HTML-разметка, чёткая иерархия заголовков, понятные подписи к полям форм и ARIA-атрибуты для программ чтения с экрана.',
          'Полное управление с клавиатуры (Tab / Shift+Tab / Enter / Escape), чёткий фокус активного элемента и ссылка быстрого перехода к основному содержанию.',
          'Контрастность по стандарту WCAG 2.1 AA во всех темах оформления («Дневной свет», «Ночная кабина» и «Чистая студия») и поддержка системной настройки уменьшения анимации (prefers-reduced-motion).',
          'Корректное направление текста (RTL и LTR) на всех 7 языках с аккуратным отображением цен, расписания и авиационных обозначений.',
        ],
      },
      {
        id: 'venue',
        number: '2',
        title: 'Физическая доступность центра и кабины (Тель-Авив)',
        items: [
          'Адрес: ул. Гершона Шаца, 36, Тель-Авив-Яффо (~4 минуты пешком от станции трамвая «Йегудит» Красной линии и ~9 минут от ж/д станции «Ха-Шалом»; рядом есть городские и частные парковки).',
          'Доступный вход в здание, лифт на этаж центра, свободный проход в зону ожидания и комнату предполётного брифинга.',
          'Полноразмерная кабина Boeing 737 MAX (1:1) установлена на приподнятой платформе подвижности 3DoF. Пожалуйста, предупредите нас заранее, если понадобится помощь командира при посадке в кресло либо плавный или отключённый режим движения.',
          'Возможность участия оценивается исключительно по объективным и соразмерным требованиям безопасности согласно главе 19 Правил центра.',
        ],
      },
      {
        id: 'coordinator',
        number: '3',
        title: 'Координатор по вопросам доступности',
        items: [
          `Чтобы заранее согласовать необходимые условия визита или сообщить о трудности на сайте, свяжитесь с нами по телефону ${PHONE}, в WhatsApp или по почте ${EMAIL}.`,
          `Часы работы: вс–чт ${SUN_THU} · пт ${FRI} · сб ${SAT} (по предварительной записи).`,
          'Каждое обращение по вопросам доступности рассматривается в приоритетном порядке.',
        ],
      },
    ],
    contactQuestion: 'Нужны особые условия визита или вы заметили проблему с доступностью?',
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
          `Horaires : dim.–jeu. ${SUN_THU} · ven. ${FRI} · sam. ${SAT} (sur réservation).`,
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
          `ساعات العمل: الأحد–الخميس ${SUN_THU} · الجمعة ${FRI} · السبت ${SAT} (بحجز مسبق).`,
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
          `Horario: dom.–jue. ${SUN_THU} · vie. ${FRI} · sáb. ${SAT} (con reserva previa).`,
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
          `Öffnungszeiten: So–Do ${SUN_THU} · Fr ${FRI} · Sa ${SAT} (mit vorheriger Buchung).`,
          'Wir bearbeiten jede Anfrage zur Barrierefreiheit zeitnah und vorrangig.',
        ],
      },
    ],
    contactQuestion: 'Benötigen Sie eine Barrierefreiheits-Anpassung oder haben Sie Feedback?',
    rulesLinkLabel: 'Kapitel 19 der Zentrumsregeln',
  },
};
