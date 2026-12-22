import type { SupportedLanguage } from '@/lib/i18n/languages';

export interface ContactCopy {
  minAgeLabel: string;
  minAgeValue: string;
  reservationPolicyLabel: string;
  reservationPolicyValue: string;
  cockpitJumpseatsLabel: string;
  cockpitJumpseatsValue: string;
  openNow: string;
  closedNow: string;
  sunThu: string;
  friday: string;
  saturday: string;
  calcTitle: string;
  calcSubtitle: string;
  choosePreset: string;
  customSrOnly: string;
  customPlaceholder: string;
  modes: {
    transit: string;
    driving: string;
    walking: string;
  };
  destinationLabel: string;
  launchMaps: string;
  shabbatTransitNote: string;
  accessibilityTitle: string;
  accessibilityDesc: string;
  accessibilityLink: string;
  subjectAerophobia: string;
  aerophobiaByotPrefill: string;
  aerophobiaTrackPrefill: string;
}

export const CONTACT_COPY: Record<SupportedLanguage, ContactCopy> = {
  en: {
    minAgeLabel: 'MINIMUM PILOT AGE',
    minAgeValue: 'Ages 10+',
    reservationPolicyLabel: 'RESERVATION POLICY',
    reservationPolicyValue: 'Advance Booking Required (Arrive 5 min prior)',
    cockpitJumpseatsLabel: 'COCKPIT JUMPSEATS',
    cockpitJumpseatsValue: 'Up to 2 Free Observer Guests',
    openNow: 'OPEN BY APPOINTMENT',
    closedNow: 'CLOSED',
    sunThu: 'Sun – Thu:',
    friday: 'Friday:',
    saturday: 'Saturday:',
    calcTitle: 'Interactive Arrival & Directions Planner',
    calcSubtitle:
      'Choose a nearby Tel Aviv hub or enter your starting address for transit, driving, and walking directions to 36 Gershon Shatz St, Tel Aviv:',
    choosePreset: 'Choose a Starting Point or Enter Your Address:',
    customSrOnly: 'Custom starting address',
    customPlaceholder: 'Or type your street or city for Google Maps directions…',
    modes: {
      transit: 'Train / Light Rail',
      driving: 'Driving & Parking',
      walking: 'Walking',
    },
    destinationLabel: 'DESTINATION:',
    launchMaps: 'Open Directions in Google Maps ↗',
    shabbatTransitNote:
      'Note: From Friday evening until Saturday evening (Shabbat), Israel Railways trains and the Red Line light rail do not operate — arriving by car or taxi is most convenient during these hours.',
    accessibilityTitle: 'Accessibility & Arrival',
    accessibilityDesc:
      'The building has elevator access to the center floor. Boarding the 1:1 Boeing 737 MAX on its elevated 3DoF motion platform involves a short step-up — contact us ahead of time so our team can assist with arrival arrangements.',
    accessibilityLink: 'Read full Accessibility Statement →',
    subjectAerophobia: 'Aerophobia & CBT Consultation',
    aerophobiaByotPrefill:
      'Hello, I would like to coordinate a Fear of Flying session and bring my own CBT therapist (free jumpseat).',
    aerophobiaTrackPrefill:
      'Hello, I would like to inquire about the 3-session progressive Fear of Flying exposure track.',
  },
  he: {
    minAgeLabel: 'גיל מינימלי להטסה',
    minAgeValue: 'גיל 10+ ומעלה',
    reservationPolicyLabel: 'תיאום והגעה',
    reservationPolicyValue: 'נדרשת הזמנה מראש (הגעה 5 דק׳ לפני)',
    cockpitJumpseatsLabel: 'מלווים בתא הטייס',
    cockpitJumpseatsValue: 'עד 2 אורחים נוספים בתא הטייס',
    openNow: 'פתוח כעת',
    closedNow: 'סגור כעת',
    sunThu: 'ראשון – חמישי:',
    friday: 'יום שישי:',
    saturday: 'שבת:',
    calcTitle: 'מחשבון מסלול הגעה דינמי (Google Maps)',
    calcSubtitle:
      'בחרו נקודת מוצא או הקלידו כתובת לחישוב מסלול הגעה דינמי אל רחוב גרשון ש"ץ 36, תל אביב:',
    choosePreset: '1. בחרו נקודת מוצא מהירה או הקלידו כתובת:',
    customSrOnly: 'כתובת מוצא מותאמת אישית',
    customPlaceholder: 'או הקלידו עיר / כתובת מוצא לחישוב מסלול ב-Google Maps...',
    modes: {
      transit: 'רכבת / רכבת קלה',
      driving: 'רכב וחניה',
      walking: 'הליכה רגלית',
    },
    destinationLabel: 'יעד:',
    launchMaps: 'פתח מסלול ניווט חי ב-Google Maps ↗',
    shabbatTransitNote:
      'שימו לב: מערב שישי ועד מוצאי שבת רכבת ישראל והרכבת הקלה (הקו האדום) אינן פועלות — בשעות אלו נוח יותר להגיע ברכב או במונית.',
    accessibilityTitle: 'נגישות והגעה למרכז',
    accessibilityDesc:
      'בבניין יש מעלית לקומת המרכז. העלייה לקוקפיט הבואינג 737 MAX על גבי פלטפורמת התנועה (3DoF) כרוכה במדרגה מוגבהת — צרו עמנו קשר מראש כדי שנוכל לסייע בתיאום ההגעה.',
    accessibilityLink: 'להצהרת הנגישות המלאה ←',
    subjectAerophobia: 'חרדת טיסה וליווי CBT',
    aerophobiaByotPrefill:
      'שלום, אשמח לתאם מפגש להתמודדות עם חרדת טיסה ולהגיע עם מטפל/ת CBT מטעמי (מושב מלווה ללא עלות).',
    aerophobiaTrackPrefill:
      'שלום, אשמח לקבל פרטים ותיאום למסלול ההדרגתי בן 3 מפגשים להתמודדות עם חרדת טיסה.',
  },
  ru: {
    minAgeLabel: 'МИНИМАЛЬНЫЙ ВОЗРАСТ',
    minAgeValue: 'От 10 лет',
    reservationPolicyLabel: 'ЗАПИСЬ И ПРИБЫТИЕ',
    reservationPolicyValue: 'По предварительной записи · приходите за 5 минут до начала',
    cockpitJumpseatsLabel: 'ГОСТИ В КАБИНЕ',
    cockpitJumpseatsValue: 'До 2 гостей в кабине бесплатно',
    openNow: 'ОТКРЫТО ПО ЗАПИСИ',
    closedNow: 'ЗАКРЫТО',
    sunThu: 'Вс – Чт:',
    friday: 'Пятница:',
    saturday: 'Суббота:',
    calcTitle: 'Проложить маршрут до центра',
    calcSubtitle:
      'Выберите ближайший ориентир в Тель-Авиве или введите свой адрес — мы построим маршрут до ул. Гершона Шаца, 36:',
    choosePreset: 'Откуда вы едете? Выберите ориентир или введите адрес:',
    customSrOnly: 'Свой адрес отправления',
    customPlaceholder: 'Или введите улицу и город для маршрута в Google Maps…',
    modes: {
      transit: 'Поезд и трамвай',
      driving: 'Автомобиль и парковка',
      walking: 'Пешком',
    },
    destinationLabel: 'ПУНКТ НАЗНАЧЕНИЯ:',
    launchMaps: 'Открыть маршрут в Google Maps ↗',
    shabbatTransitNote:
      'Обратите внимание: с вечера пятницы до исхода субботы поезда Israel Railways и трамвай Красной линии не ходят — в эти часы удобнее добраться на автомобиле или такси.',
    accessibilityTitle: 'Доступность и вход в кабину',
    accessibilityDesc:
      'В здании есть лифт до этажа центра. Посадка в полноразмерную кабину Boeing 737 MAX на приподнятой подвижной платформе 3DoF требует небольшого шага вверх — свяжитесь с нами заранее, чтобы команда помогла организовать удобное прибытие.',
    accessibilityLink: 'Открыть заявление о доступности →',
    subjectAerophobia: 'Аэрофобия и опция КПТ',
    aerophobiaByotPrefill:
      'Здравствуйте! Хочу согласовать встречу по работе с аэрофобией и прийти со своим специалистом по КПТ (бесплатное кресло наблюдателя).',
    aerophobiaTrackPrefill:
      'Здравствуйте! Хочу уточнить расписание и условия программы из 3 последовательных встреч по работе с аэрофобией.',
  },
  fr: {
    minAgeLabel: 'ÂGE MINIMUM DU PILOTE',
    minAgeValue: 'Dès 10 ans et plus',
    reservationPolicyLabel: 'POLITIQUE DE RÉSERVATION',
    reservationPolicyValue: 'Réservation préalable requise (arriver 5 min avant)',
    cockpitJumpseatsLabel: 'OBSERVATEURS EN CABINE',
    cockpitJumpseatsValue: 'Jusqu’à 2 invités observateurs inclus',
    openNow: 'OUVERT',
    closedNow: 'FERMÉ',
    sunThu: 'Dim – Jeu :',
    friday: 'Vendredi :',
    saturday: 'Samedi :',
    calcTitle: 'Calculateur dynamique d’itinéraire Google Maps',
    calcSubtitle:
      'Sélectionnez votre point de départ ou saisissez une adresse pour vous rendre au 36 rue Gershon Shatz, Tel-Aviv :',
    choosePreset: '1. Choisissez un point de départ ou saisissez une adresse :',
    customSrOnly: 'Adresse de départ personnalisée',
    customPlaceholder: 'Ou saisissez une rue / ville pour le calcul Google Maps...',
    modes: {
      transit: 'Train / Tramway',
      driving: 'Voiture et stationnement',
      walking: 'À pied',
    },
    destinationLabel: 'DESTINATION :',
    launchMaps: 'Lancer l’itinéraire dans Google Maps ↗',
    shabbatTransitNote:
      'Remarque : du vendredi soir au samedi soir (Chabbat), les trains Israel Railways et le tramway Ligne Rouge ne circulent pas — privilégiez la voiture ou le taxi durant ces horaires.',
    accessibilityTitle: 'Accessibilité et arrivée',
    accessibilityDesc:
      'L’immeuble dispose d’un ascenseur jusqu’à l’étage du centre. L’accès au cockpit Boeing 737 MAX monté sur sa plateforme 3DoF surélevée comporte une marche — contactez-nous à l’avance afin que notre équipe facilite votre arrivée.',
    accessibilityLink: 'Consulter la déclaration d’accessibilité →',
    subjectAerophobia: 'Peur de l’avion et option TCC',
    aerophobiaByotPrefill:
      'Bonjour, je souhaite organiser une séance peur de l’avion en venant avec mon propre thérapeute TCC (siège observateur offert).',
    aerophobiaTrackPrefill:
      'Bonjour, je souhaite me renseigner sur le parcours progressif de 3 séances pour surmonter la peur de l’avion.',
  },
  ar: {
    minAgeLabel: 'الحد الأدنى لعمر الطيار',
    minAgeValue: 'من عمر 10 سنوات فما فوق',
    reservationPolicyLabel: 'سياسة الحجز',
    reservationPolicyValue: 'الحجز المسبق مطلوب (الوصول قبل 5 دقائق)',
    cockpitJumpseatsLabel: 'مقاعد المرافقين في قمرة القيادة',
    cockpitJumpseatsValue: 'ما يصل إلى ضيفين مرافقين في قمرة القيادة',
    openNow: 'مفتوح الآن',
    closedNow: 'مغلق الآن',
    sunThu: 'الأحد – الخميس:',
    friday: 'الجمعة:',
    saturday: 'السبت:',
    calcTitle: 'حاسبة مسار الوصول المباشرة (Google Maps)',
    calcSubtitle:
      'اختر نقطة انطلاق أو أدخل عنواناً لحساب مسار الوصول إلى شارع غيرشون شاتس 36، تل أبيب:',
    choosePreset: '1. اختر نقطة انطلاق سريعة أو أدخل عنواناً:',
    customSrOnly: 'عنوان انطلاق مخصص',
    customPlaceholder: 'أو اكتب شارع / مدينة الانطلاق لحساب المسار عبر خرائط Google...',
    modes: {
      transit: 'قطار / قطار خفيف',
      driving: 'بالسيارة والمواقف',
      walking: 'سيراً على الأقدام',
    },
    destinationLabel: 'الوجهة:',
    launchMaps: 'فتح مسار التنقل المباشر في خرائط Google ↗',
    shabbatTransitNote:
      'ملاحظة: من مساء الجمعة حتى مساء السبت لا تعمل قطارات إسرائيل ولا القطار الخفيف (الخط الأحمر) — في هذه الساعات يُفضّل الوصول بالسيارة أو بسيارة أجرة.',
    accessibilityTitle: 'إمكانية الوصول والوصول إلى القمرة',
    accessibilityDesc:
      'يتوفر مصعد في المبنى حتى طابق المركز. يتطلب الدخول إلى قمرة Boeing 737 MAX المثبتة على منصة الحركة المرتفعة (3DoF) صعود درجة قصيرة — تواصلوا معنا مسبقاً ليساعدكم فريقنا في تنسيق الوصول.',
    accessibilityLink: 'قراءة بيان إمكانية الوصول الكامل ←',
    subjectAerophobia: 'رهاب الطيران وخيار العلاج السلوكي المعرفي (CBT)',
    aerophobiaByotPrefill:
      'مرحباً، أرغب في تنسيق جلسة للتغلب على رهاب الطيران والحضور مع أخصائي العلاج السلوكي المعرفي الخاص بي (مقعد مرافق مجاني).',
    aerophobiaTrackPrefill:
      'مرحباً، أرغب في الاستفسار عن مسار التعرض التدريجي المكوّن من 3 جلسات للتغلب على رهاب الطيران.',
  },
  es: {
    minAgeLabel: 'EDAD MÍNIMA DEL PILOTO',
    minAgeValue: 'A partir de 10 años',
    reservationPolicyLabel: 'POLÍTICA DE RESERVAS',
    reservationPolicyValue: 'Es necesario reservar con antelación (llega 5 min antes)',
    cockpitJumpseatsLabel: 'ASIENTOS DE OBSERVACIÓN',
    cockpitJumpseatsValue: 'Hasta 2 invitados observadores',
    openNow: 'ABIERTO AHORA',
    closedNow: 'CERRADO',
    sunThu: 'Dom – Jue:',
    friday: 'Viernes:',
    saturday: 'Sábado:',
    calcTitle: 'Calculadora de llegada con Google Maps',
    calcSubtitle: 'Elige tu punto de partida o introduce una dirección para calcular la llegada a Gershon Shatz 36, Tel Aviv:',
    choosePreset: '1. Elige un punto de partida o introduce una dirección:',
    customSrOnly: 'Dirección de salida personalizada',
    customPlaceholder: 'O escribe una ciudad o calle para abrir la ruta en Google Maps…',
    modes: { transit: 'Tren / tren ligero', driving: 'Coche y aparcamiento', walking: 'A pie' },
    destinationLabel: 'DESTINO:',
    launchMaps: 'Abrir navegación en Google Maps ↗',
    shabbatTransitNote:
      'Nota: desde la tarde del viernes hasta el anochecer del sábado (Shabat), los trenes de Israel Railways y el tren ligero Línea Roja no circulan — en ese horario conviene llegar en coche o taxi.',
    accessibilityTitle: 'Accesibilidad y llegada',
    accessibilityDesc:
      'El edificio dispone de ascensor hasta la planta del centro. El acceso a la cabina Boeing 737 MAX sobre su plataforma elevada 3DoF incluye un pequeño escalón — contáctanos con antelación para que nuestro equipo te ayude a coordinar la llegada.',
    accessibilityLink: 'Leer la declaración de accesibilidad completa →',
    subjectAerophobia: 'Aerofobia y opción TCC',
    aerophobiaByotPrefill:
      'Hola, me gustaría coordinar una sesión de miedo a volar y acudir con mi propio terapeuta TCC (asiento de observador gratuito).',
    aerophobiaTrackPrefill:
      'Hola, me gustaría consultar por el programa progresivo de 3 sesiones para superar el miedo a volar.',
  },
  de: {
    minAgeLabel: 'MINDESTALTER DES PILOTEN',
    minAgeValue: 'Ab 10 Jahren',
    reservationPolicyLabel: 'BUCHUNGSRICHTLINIE',
    reservationPolicyValue: 'Vorherige Buchung erforderlich (5 Min. vorher erscheinen)',
    cockpitJumpseatsLabel: 'COCKPIT-JUMPSEATS',
    cockpitJumpseatsValue: 'Bis zu 2 begleitende Gäste',
    openNow: 'JETZT GEÖFFNET',
    closedNow: 'GESCHLOSSEN',
    sunThu: 'So – Do:',
    friday: 'Freitag:',
    saturday: 'Samstag:',
    calcTitle: 'Anfahrtsrechner mit Google Maps',
    calcSubtitle: 'Wählen Sie Ihren Startpunkt oder geben Sie eine Adresse für die Route zur Gershon Shatz 36, Tel Aviv ein:',
    choosePreset: '1. Startpunkt wählen oder Adresse eingeben:',
    customSrOnly: 'Eigene Abfahrtsadresse',
    customPlaceholder: 'Oder Stadt bzw. Straße für Google Maps eingeben…',
    modes: { transit: 'Bahn / Stadtbahn', driving: 'Auto & Parken', walking: 'Zu Fuß' },
    destinationLabel: 'ZIEL:',
    launchMaps: 'Live-Navigation in Google Maps öffnen ↗',
    shabbatTransitNote:
      'Hinweis: Von Freitagabend bis Samstagabend (Schabbat) fahren weder die Züge der Israel Railways noch die Stadtbahn Rote Linie — in dieser Zeit empfiehlt sich die Anreise per Auto oder Taxi.',
    accessibilityTitle: 'Barrierefreiheit & Ankunft',
    accessibilityDesc:
      'Das Gebäude verfügt über einen Aufzug bis zur Etage des Zentrums. Der Einstieg in das 1:1 Boeing 737 MAX Cockpit auf der erhöhten 3DoF-Bewegungsplattform erfordert eine kleine Stufe — kontaktieren Sie uns vorab, damit unser Team Ihre Ankunft optimal vorbereitet.',
    accessibilityLink: 'Vollständige Erklärung zur Barrierefreiheit lesen →',
    subjectAerophobia: 'Flugangst & KVT-Option',
    aerophobiaByotPrefill:
      'Hallo, ich möchte eine Flugangst-Sitzung vereinbaren und meinen eigenen KVT-Therapeuten mitbringen (kostenloser Beobachterplatz).',
    aerophobiaTrackPrefill:
      'Hallo, ich möchte mich nach dem 3-teiligen schrittweisen Flugangst-Programm erkundigen.',
  },
};
