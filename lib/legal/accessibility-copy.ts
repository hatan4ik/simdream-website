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
      'Sim Dream LTD operates in accordance with Israel’s Equal Rights for Persons with Disabilities Law, 5758–1998, and the Service Accessibility Adjustments Regulations, 5773–2013 (Regulation 35 and Israeli Standard IS 5568 / WCAG 2.1 AA), to provide an inclusive, respectful booking and simulator experience.',
    sections: [
      {
        id: 'digital',
        number: '1',
        title: 'Digital Accessibility (IS 5568 / WCAG 2.1 AA)',
        items: [
          'Semantic HTML landmarks, structured headings, descriptive form labels, and ARIA attributes for screen-reader compatibility.',
          'Full keyboard navigation (Tab / Shift+Tab / Enter / Escape), visible focus indicators, and a skip-to-content link.',
          'WCAG 2.1 AA color contrast verified across Clean Studio, SimDream Day, and Cockpit Night themes, 200% browser zoom and responsive reflow support, prefers-reduced-motion handling, and pause controls on motion and video.',
          'Proper RTL/LTR directionality across all 7 languages with bidirectional isolation for prices, schedules, and telemetry; tested on modern browsers (Chrome, Safari, Firefox, Edge) and automated WCAG audits.',
        ],
      },
      {
        id: 'venue',
        number: '2',
        title: 'Physical Venue Accessibility Arrangements (Tel Aviv)',
        items: [
          `Location & transit: ${STREET_EN}, Tel Aviv-Yafo (~4 min walk from Yehudit Light Rail station and ~9 min from HaShalom Train Station).`,
          'Parking: No dedicated on-site disabled parking is operated by the center; municipal blue-and-white street parking and nearby paid public parking lots serve the area.',
          'Entrance & elevator: Building entrance and elevator access lead to the center floor, reception lounge, and pre-flight briefing area.',
          'Restrooms: Please note that no dedicated accessible restroom is currently available on site; contact us in advance so we can help you plan your visit comfortably.',
          'Cockpit & sensory accommodations: The 1:1 Boeing 737 MAX cockpit sits on an elevated 3DoF motion platform. Contact us before your visit for personal instructor assistance entering the seat, gentle or paused motion settings, or written / WhatsApp / SMS communication and briefings for deaf or hard-of-hearing guests.',
          'Service animals: Certified service animals are welcome in the reception and briefing area; advance coordination ensures safe placement during active simulator motion. Participation suitability follows proportionate safety criteria only (Facility Rules Ch. 19).',
        ],
      },
      {
        id: 'limitations',
        number: '3',
        title: 'Known Limitations, Third-Party Components & Accessible Alternatives',
        items: [
          'External hosted payment checkout pages and the embedded Google Maps frame on our Contact page are operated by third-party providers; while we work with standards-compliant services, full control over third-party interfaces is limited.',
          'Printable or downloadable items (gift vouchers, boarding passes, receipts, and study reading lists) are provided in accessible plain-text or email formats upon request at no extra charge.',
          `Free assisted service alternative: Anyone who encounters a digital barrier on the site or at checkout may complete a booking, gift purchase, change, or cancellation directly with our team by phone (${PHONE}), WhatsApp, or email (${EMAIL}).`,
        ],
      },
      {
        id: 'coordinator',
        number: '4',
        title: 'Accessibility Contact & Accommodations',
        items: [
          'Accessibility contact person: Pilot John (boutique center operating with an instructor-per-shift team under 25 employees).',
          `Direct contact channels: Phone ${PHONE}, WhatsApp / SMS, and email ${EMAIL}.`,
          `Operating hours: Sun–Thu ${SUN_THU} · Fri ${FRI} · Sat ${SAT} (advance booking required).`,
          'Every accessibility inquiry, accommodation request, or issue report is prioritized, with an initial response within 3 business days and prompt remediation.',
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
      'Компания Sim Dream LTD работает в соответствии с Законом Израиля о равных правах людей с ограниченными возможностями (5758–1998) и Регламентом доступности услуг 5773–2013 (Правило 35 и израильский стандарт IS 5568 / WCAG 2.1 AA).',
    sections: [
      {
        id: 'digital',
        number: '1',
        title: 'Цифровая доступность (IS 5568 / WCAG 2.1 AA)',
        items: [
          'Семантическая HTML-разметка, чёткая иерархия заголовков, понятные подписи к полям форм и ARIA-атрибуты для программ чтения с экрана.',
          'Полное управление с клавиатуры (Tab / Shift+Tab / Enter / Escape), чёткий фокус активного элемента и ссылка быстрого перехода к основному содержанию.',
          'Контрастность по стандарту WCAG 2.1 AA во всех темах оформления (Clean Studio, SimDream Day и Cockpit Night), масштабирование до 200%, поддержка prefers-reduced-motion и кнопки паузы для видео.',
          'Корректное направление текста (RTL и LTR) на всех 7 языках с аккуратной изоляцией цен и расписания; проверено в современных браузерах (Chrome, Safari, Firefox, Edge) и автоматических проверках WCAG.',
        ],
      },
      {
        id: 'venue',
        number: '2',
        title: 'Физическая доступность центра (Тель-Авив)',
        items: [
          'Адрес и дорога: ул. Гершона Шаца, 36, Тель-Авив-Яффо (~4 минуты пешком от трамвая «Йегудит» и ~9 минут от ж/д станции «Ха-Шалом»).',
          'Парковка: собственной выделенной парковки для людей с инвалидностью у центра нет; рядом доступны муниципальная уличная парковка и ближайшие платные автостоянки.',
          'Вход и лифт: вход в здание и лифт на этаж центра ведут в зону приёма и предполётного брифинга.',
          'Туалетная комната: обращаем внимание, что специально оборудованного туалета для маломобильных гостей в помещении сейчас нет; свяжитесь с нами заранее для удобного планирования визита.',
          'Кабина и сенсорные условия: кабина Boeing 737 MAX (1:1) расположена на приподнятой платформе 3DoF. По предварительному запросу доступны помощь инструктора при посадке, мягкий или отключённый режим движения, а также письменное общение и брифинг через WhatsApp, SMS или email для слабослышащих гостей.',
          'Животные-поводыри: сертифицированные собаки-поводыри допускаются в зону приёма и брифинга; на время активного движения тренажёра порядок размещения согласуется заранее. Допуск оценивается только по объективным критериям безопасности (глава 19 Правил).',
        ],
      },
      {
        id: 'limitations',
        number: '3',
        title: 'Известные ограничения, сторонние сервисы и альтернативы',
        items: [
          'Внешние платёжные страницы и встроенная карта Google Maps на странице контактов управляются сторонними поставщиками; несмотря на выбор совместимых решений, полный контроль над внешними интерфейсами ограничен.',
          'Печатные и загружаемые материалы (сертификаты, посадочные талоны, квитанции, списки чтения) предоставляются по запросу в доступном текстовом формате по email бесплатно.',
          `Бесплатная помощь с оформлением: при любых затруднениях на сайте или при оплате вы можете оформить бронь, сертификат, перенос или отмену напрямую с нашей командой по телефону ${PHONE}, в WhatsApp или по почте ${EMAIL}.`,
        ],
      },
      {
        id: 'coordinator',
        number: '4',
        title: 'Ответственный по вопросам доступности',
        items: [
          'Контактное лицо по вопросам доступности: пилот Джон (бутик-центр с небольшой командой — инструктор на смене, менее 25 сотрудников).',
          `Прямые каналы связи: телефон ${PHONE}, WhatsApp / SMS и электронная почта ${EMAIL}.`,
          `Часы работы: вс–чт ${SUN_THU} · пт ${FRI} · сб ${SAT} (по предварительной записи).`,
          'Все обращения и замечания по доступности рассматриваются в приоритетном порядке: первичный ответ в течение 3 рабочих дней и оперативное устранение выявленных недочётов.',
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
      'Sim Dream LTD agit conformément à la loi israélienne sur l’égalité des droits des personnes handicapées (5758–1998) et au règlement d’accessibilité des services 5773–2013 (règle 35 et norme IS 5568 / WCAG 2.1 AA).',
    sections: [
      {
        id: 'digital',
        number: '1',
        title: 'Accessibilité numérique (IS 5568 / WCAG 2.1 AA)',
        items: [
          'Structure HTML sémantique, hiérarchie de titres cohérente, libellés explicites et attributs ARIA compatibles avec les lecteurs d’écran.',
          'Navigation complète au clavier (Tab / Shift+Tab / Enter / Escape), indicateurs de focus visibles et lien d’accès direct au contenu.',
          'Contraste conforme WCAG 2.1 AA sur Clean Studio, SimDream Day et Cockpit Night, zoom navigateur jusqu’à 200 %, respect de prefers-reduced-motion et commandes de pause vidéo.',
          'Gestion RTL/LTR rigoureuse dans les 7 langues avec isolation bidirectionnelle des tarifs et horaires ; vérifié sur Chrome, Safari, Firefox et Edge.',
        ],
      },
      {
        id: 'venue',
        number: '2',
        title: 'Accessibilité physique du centre (Tel-Aviv)',
        items: [
          `Adresse et accès : ${STREET_EN}, Tel-Aviv-Jaffa (~4 min à pied du tramway Yehudit, ~9 min de la gare HaShalom).`,
          'Stationnement : le centre ne dispose pas de place PMR privée dédiée ; un stationnement public sur voirie et des parkings payants se trouvent à proximité.',
          'Entrée et ascenseur : accès au bâtiment avec ascenseur jusqu’à l’étage du centre, espace d’accueil et salle de briefing.',
          'Sanitaires : veuillez noter qu’aucun sanitaire adapté PMR n’est actuellement disponible sur place ; n’hésitez pas à nous contacter à l’avance pour préparer votre visite.',
          'Cockpit et aménagements sensoriels : le cockpit Boeing 737 MAX 1:1 repose sur une plateforme 3DoF surélevée. Sur demande préalable, nous assurons l’aide du pilote instructeur à l’installation, un mouvement doux ou en pause, ainsi que des échanges et briefings écrits via WhatsApp, SMS ou e-mail.',
          'Animaux d’assistance : les chiens guides et animaux d’assistance certifiés sont les bienvenus à l’accueil et au briefing, avec organisation sécurisée durant le mouvement du simulateur (chapitre 19 du règlement).',
        ],
      },
      {
        id: 'limitations',
        number: '3',
        title: 'Limites connues, services tiers et alternatives accessibles',
        items: [
          'Les pages de paiement hébergées externes et la carte Google Maps intégrée relèvent de prestataires tiers sur lesquels notre contrôle technique direct demeure limité.',
          'Les documents imprimables ou téléchargeables (bons cadeaux, cartes d’embarquement, reçus, supports d’étude) sont fournis gratuitement en format texte accessible par e-mail sur demande.',
          `Assistance humaine gratuite : en cas de difficulté sur le site ou au paiement, notre équipe finalise votre réservation, achat ou annulation par téléphone (${PHONE}), WhatsApp ou e-mail (${EMAIL}).`,
        ],
      },
      {
        id: 'coordinator',
        number: '4',
        title: 'Contact accessibilité et aménagements',
        items: [
          'Personne référente accessibilité : Pilote John (centre boutique fonctionnant avec un instructeur par créneau, moins de 25 employés).',
          `Coordonnées directes : téléphone ${PHONE}, WhatsApp / SMS et e-mail ${EMAIL}.`,
          `Horaires : dim.–jeu. ${SUN_THU} · ven. ${FRI} · sam. ${SAT} (sur réservation).`,
          'Chaque demande ou signalement est traité en priorité avec une réponse initiale sous 3 jours ouvrés et une correction rapide si nécessaire.',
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
      'تعمل Sim Dream LTD وفقاً لقانون المساواة في الحقوق للأشخاص ذوي الإعاقة (5758–1998) ولوائح إمكانية الوصول للخدمات 5773–2013 (اللائحة 35 والمعيار الإسرائيلي IS 5568 / WCAG 2.1 AA).',
    sections: [
      {
        id: 'digital',
        number: '1',
        title: 'إمكانية الوصول الرقمية (IS 5568 / WCAG 2.1 AA)',
        items: [
          'بنية HTML دلالية، تدرج عناوين واضح، تسميات نماذج دقيقة وخصائص ARIA متوافقة مع قارئات الشاشة.',
          'دعم كامل للتنقل عبر لوحة المفاتيح (Tab / Shift+Tab / Enter / Escape) مع مؤشرات تركيز واضحة ورابط تخطي إلى المحتوى الرئيسي.',
          'تباين ألوان معتمد بمستوى WCAG 2.1 AA في جميع أنماط العرض (Clean Studio وSimDream Day وCockpit Night)، وتكبير المتصفح حتى 200%، ودعم تقليل الحركة وأزرار إيقاف الفيديو.',
          'دعم دقيق لاتجاه النص RTL/LTR بـ 7 لغات مع عزل الأسعار والمواعيد؛ تم التحقق على المتصفحات الحديثة (Chrome وSafari وFirefox وEdge).',
        ],
      },
      {
        id: 'venue',
        number: '2',
        title: 'ترتيبات الوصول الفعلي في المركز (تل أبيب)',
        items: [
          `العنوان والمواصلات: ${STREET_EN}، تل أبيب-يافا (~4 دقائق سيراً من محطة القطار الخفيف «يهوديت» و~9 دقائق من محطة «هاشالوم»).`,
          'مواقف السيارات: لا تتوفر مواقف مخصصة لذوي الإعاقة تابعة للمركز؛ تتوفر مواقف شوارع عامة ومواقف مدفوعة قريبة في المنطقة.',
          'المدخل والمصعد: مدخل المبنى والمصعد يصلان إلى طابق المركز ومنطقة الاستقبال والإحاطة قبل الرحلة.',
          'دورات المياه: يُرجى الملاحظة أنه لا تتوفر حالياً دورة مياه مخصصة لذوي الإعاقة داخل الموقع؛ يسعدنا التنسيق معكم مسبقاً لتخطيط زيارتكم براحة.',
          'القمرة والتسهيلات الحسية: تقع قمرة Boeing 737 MAX بمقياس 1:1 على منصة حركة 3DoF مرتفعة. بالتنسيق المسبق تتوفر مساعدة الطيار المدرب عند الدخول، وتشغيل الحركة بهدوء أو إيقافها مؤقتاً، والتواصل والإحاطة المكتوبة عبر WhatsApp أو SMS أو البريد الإلكتروني لضعاف السمع.',
          'حيوانات الخدمة: نرحب بكلاب الإرشاد وحيوانات الخدمة المعتمدة في منطقة الاستقبال والإحاطة مع تنسيق آمن أثناء حركة المحاكي، وتُقيَّم الملاءمة وفق اعتبارات السلامة فقط (الفصل 19 من الشروط).',
        ],
      },
      {
        id: 'limitations',
        number: '3',
        title: 'القيود المعروفة ومكونات الطرف الثالث والبدائل الميسّرة',
        items: [
          'تُدار صفحات الدفع الخارجية وخريطة Google Maps المدمجة بواسطة مزودين خارجيين، ولذلك فإن تحكمنا المباشر الكامل في واجهات الطرف الثالث محدود.',
          'تتوفر المستندات القابلة للطباعة أو التنزيل (قسائم الهدايا وبطاقات الصعود والإيصالات ومواد القراءة) بصيغة نصية ميسّرة عبر البريد الإلكتروني مجاناً عند الطلب.',
          `بديل خدمة بشري مجاني: يمكن لأي شخص يواجه صعوبة في الموقع أو الدفع إتمام الحجز أو شراء القسيمة أو التعديل أو الإلغاء مباشرة عبر الهاتف ${PHONE} أو WhatsApp أو البريد الإلكتروني ${EMAIL}.`,
        ],
      },
      {
        id: 'coordinator',
        number: '4',
        title: 'جهة الاتصال لإمكانية الوصول والتنسيق',
        items: [
          'مسؤول التواصل لطلبات إمكانية الوصول: الطيار جون (مركز متخصص يعمل بفريق صغير من مدرب واحد لكل وردية، أقل من 25 موظفاً).',
          `قنوات التواصل المباشرة: الهاتف ${PHONE} وWhatsApp / SMS والبريد الإلكتروني ${EMAIL}.`,
          `ساعات العمل: الأحد–الخميس ${SUN_THU} · الجمعة ${FRI} · السبت ${SAT} (بحجز مسبق).`,
          'تُعالج جميع طلبات وبلاغات إمكانية الوصول بأولوية قصوى مع رد أولي خلال 3 أيام عمل ومعالجة سريعة لأي خلل.',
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
      'Sim Dream LTD actúa conforme a la Ley de Igualdad de Derechos para Personas con Discapacidad de Israel (5758–1998) y el Reglamento de Accesibilidad de Servicios 5773–2013 (Regulación 35 y norma IS 5568 / WCAG 2.1 AA).',
    sections: [
      {
        id: 'digital',
        number: '1',
        title: 'Accesibilidad digital (IS 5568 / WCAG 2.1 AA)',
        items: [
          'Estructura HTML semántica, encabezados jerárquicos, etiquetas descriptivas y atributos ARIA compatibles con lectores de pantalla.',
          'Navegación completa por teclado (Tab / Shift+Tab / Enter / Escape), indicadores de foco visibles y enlace para saltar al contenido.',
          'Contraste verificado WCAG 2.1 AA en Clean Studio, SimDream Day y Cockpit Night, zoom de navegador al 200%, soporte de prefers-reduced-motion y controles de pausa en vídeo.',
          'Dirección RTL/LTR correcta en los 7 idiomas con aislamiento bidireccional; verificado en navegadores actuales (Chrome, Safari, Firefox, Edge) y auditorías WCAG.',
        ],
      },
      {
        id: 'venue',
        number: '2',
        title: 'Accesibilidad física del centro (Tel Aviv)',
        items: [
          `Ubicación y transporte: ${STREET_EN}, Tel Aviv-Yafo (~4 min a pie del tren ligero Yehudit y ~9 min de la estación HaShalom).`,
          'Aparcamiento: el centro no dispone de plaza reservada privada para personas con discapacidad; en las inmediaciones hay aparcamiento público en la calle y garajes de pago.',
          'Entrada y ascensor: acceso al edificio con ascensor hasta la planta del centro, zona de recepción y sala de briefing.',
          'Aseos: ten en cuenta que actualmente no existe un aseo adaptado en las instalaciones; contáctanos con antelación para planificar tu visita con comodidad.',
          'Cabina y ajustes sensoriales: la cabina Boeing 737 MAX 1:1 está montada sobre una plataforma 3DoF elevada. Con aviso previo ofrecemos ayuda personal del piloto instructor al subir, movimiento suave o en pausa y comunicación o briefings escritos por WhatsApp, SMS o correo electrónico.',
          'Animales de servicio: los perros guía y animales de asistencia certificados son bienvenidos en recepción y briefing, con coordinación segura durante el movimiento del simulador (Capítulo 19 de las Normas).',
        ],
      },
      {
        id: 'limitations',
        number: '3',
        title: 'Limitaciones conocidas, servicios de terceros y alternativas',
        items: [
          'Las páginas externas de pago y el mapa incrustado de Google Maps pertenecen a proveedores externos, por lo que nuestro control directo sobre sus interfaces es limitado.',
          'Los documentos imprimibles o descargables (certificados regalo, tarjetas de embarque, recibos y guías de estudio) se entregan sin coste en texto accesible por correo si lo solicitas.',
          `Alternativa gratuita con asistencia personal: si encuentras cualquier barrera en la web o en el pago, puedes reservar, comprar un bono, cambiar o cancelar directamente por teléfono (${PHONE}), WhatsApp o correo (${EMAIL}).`,
        ],
      },
      {
        id: 'coordinator',
        number: '4',
        title: 'Contacto de accesibilidad y ajustes',
        items: [
          'Persona de contacto para accesibilidad: Piloto John (centro boutique con un equipo reducido de un instructor por turno, menos de 25 empleados).',
          `Canales directos: teléfono ${PHONE}, WhatsApp / SMS y correo ${EMAIL}.`,
          `Horario: dom.–jue. ${SUN_THU} · vie. ${FRI} · sáb. ${SAT} (con reserva previa).`,
          'Cada solicitud o aviso de accesibilidad se atiende con prioridad, con respuesta inicial en un plazo de 3 días laborables y corrección ágil.',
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
      'Sim Dream LTD handelt gemäß dem israelischen Gesetz über die Gleichberechtigung von Menschen mit Behinderungen (5758–1998) sowie der Dienstleistungs-Barrierefreiheitsverordnung 5773–2013 (Vorschrift 35 und israelische Norm IS 5568 / WCAG 2.1 AA).',
    sections: [
      {
        id: 'digital',
        number: '1',
        title: 'Digitale Barrierefreiheit (IS 5568 / WCAG 2.1 AA)',
        items: [
          'Semantische HTML-Landmarks, klare Überschriftenstruktur, eindeutige Formularbeschriftungen und ARIA-Attribute für Screenreader.',
          'Vollständige Tastaturnavigation (Tab / Shift+Tab / Enter / Escape), sichtbare Fokusrahmen und ein Link zum Hauptinhalt.',
          'Geprüfter WCAG 2.1 AA Farbkontrast in Clean Studio, SimDream Day und Cockpit Night, 200 % Browser-Zoom, Unterstützung für prefers-reduced-motion sowie Pause-Schaltflächen bei Videos.',
          'Korrekte RTL/LTR-Ausrichtung in allen 7 Sprachen mit Bidi-Isolierung; geprüft in aktuellen Browsern (Chrome, Safari, Firefox, Edge) und automatisierten WCAG-Tests.',
        ],
      },
      {
        id: 'venue',
        number: '2',
        title: 'Physische Zugänglichkeit am Standort (Tel Aviv)',
        items: [
          `Adresse & Anfahrt: ${STREET_EN}, Tel Aviv-Jaffa (~4 Min. zu Fuß zur Stadtbahn Yehudit, ~9 Min. zum Bahnhof HaShalom).`,
          'Parken: Das Zentrum verfügt über keinen eigenen Behindertenparkplatz; im Umfeld stehen öffentliche Straßenparkplätze sowie gebührenpflichtige Parkhäuser zur Verfügung.',
          'Eingang & Aufzug: Gebäudezugang mit Aufzug zur Etage des Zentrums sowie Zugang zu Empfang und Briefing-Bereich.',
          'Sanitäranlagen: Bitte beachten Sie, dass vor Ort derzeit kein barrierefreies WC vorhanden ist; kontaktieren Sie uns gern vorab zur Planung Ihres Besuchs.',
          'Cockpit & sensorische Anpassungen: Das 1:1 Boeing 737 MAX Cockpit steht auf einer erhöhten 3DoF-Plattform. Nach vorheriger Absprache bieten wir Einstiegshilfe durch unseren Piloten-Instruktor, sanfte oder pausierte Bewegung sowie schriftliche Briefings über WhatsApp, SMS oder E-Mail.',
          'Assistenztiere: Zertifizierte Assistenz- und Blindenführhunde sind im Empfangs- und Briefing-Bereich willkommen; für den sicheren Ablauf bei aktiver Plattformbewegung stimmen wir uns vorab ab (Kapitel 19 der Zentrumsregeln).',
        ],
      },
      {
        id: 'limitations',
        number: '3',
        title: 'Bekannte Einschränkungen, Drittanbieter & Alternativen',
        items: [
          'Externe Zahlungsseiten sowie die eingebettete Google-Maps-Karte werden von Drittanbietern betrieben; unser direkter Einfluss auf externe Oberflächen ist begrenzt.',
          'Druckbare oder herunterladbare Unterlagen (Gutscheine, Bordkarten, Belege, Lernlisten) stellen wir auf Wunsch kostenlos als barrierefreien Text per E-Mail bereit.',
          `Kostenlose persönliche Alternative: Bei jeder Hürde auf der Website oder beim Bezahlen unterstützen wir Buchung, Gutscheinkauf, Umbuchung oder Stornierung direkt per Telefon (${PHONE}), WhatsApp oder E-Mail (${EMAIL}).`,
        ],
      },
      {
        id: 'coordinator',
        number: '4',
        title: 'Ansprechpartner für Barrierefreiheit',
        items: [
          'Ansprechpartner für Barrierefreiheit: Pilot John (Boutique-Zentrum mit kleinem Team von einem Instruktor pro Schicht, unter 25 Mitarbeitende).',
          `Direkter Kontakt: Telefon ${PHONE}, WhatsApp / SMS und E-Mail ${EMAIL}.`,
          `Öffnungszeiten: So–Do ${SUN_THU} · Fr ${FRI} · Sa ${SAT} (mit vorheriger Buchung).`,
          'Jede Anfrage oder Meldung zur Barrierefreiheit wird vorrangig bearbeitet — mit einer ersten Rückmeldung innerhalb von 3 Werktagen und zügiger Behebung.',
        ],
      },
    ],
    contactQuestion: 'Benötigen Sie eine Barrierefreiheits-Anpassung oder haben Sie Feedback?',
    rulesLinkLabel: 'Kapitel 19 der Zentrumsregeln',
  },
};
