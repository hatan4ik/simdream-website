import type { SupportedLanguage } from '@/lib/i18n/languages';

export interface ContactCopy {
  minAgeLabel: string;
  minAgeValue: string;
  minAgeNote: string;
  reservationPolicyLabel: string;
  reservationPolicyValue: string;
  lateArrivalNote: string;
  bookOnlineLink: string;
  cockpitJumpseatsLabel: string;
  cockpitJumpseatsValue: string;
  openNow: string;
  closedNow: string;
  dailyHoursLabel: string;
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
  unitKm: string;
  unitMin: string;
  unitMinFew?: string;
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
    minAgeNote: 'Ages 10–15 accompanied by an adult · 18+ to book online',
    reservationPolicyLabel: 'RESERVATION POLICY',
    reservationPolicyValue: 'Advance Booking Required (Arrive 5 min prior)',
    lateArrivalNote: 'Arriving >10 min late may shorten flight time',
    bookOnlineLink: 'Book a flight →',
    cockpitJumpseatsLabel: 'COCKPIT JUMPSEATS',
    cockpitJumpseatsValue: 'Up to 2 Free Observer Guests',
    openNow: 'OPEN BY APPOINTMENT',
    closedNow: 'CLOSED',
    dailyHoursLabel: 'Sun – Sat:',
    sunThu: 'Sun – Thu:',
    friday: 'Friday:',
    saturday: 'Saturday:',
    calcTitle: 'Interactive Arrival & Directions Planner',
    calcSubtitle:
      'Choose a nearby Tel Aviv hub or enter your starting address for transit, driving, and walking directions to 36 Gershon Shatz St, Tel Aviv:',
    choosePreset: 'Choose a starting point or enter your address:',
    customSrOnly: 'Custom starting address',
    customPlaceholder: 'Or type your street or city for Google Maps directions…',
    modes: {
      transit: 'Train / Light Rail',
      driving: 'Driving & Parking',
      walking: 'Walking',
    },
    destinationLabel: 'Destination:',
    launchMaps: 'Open Directions in Google Maps',
    unitKm: 'km',
    unitMin: 'min',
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
    minAgeValue: 'גיל 10 ומעלה',
    minAgeNote: 'גילאי 10–15 בליווי מבוגר · הזמנה אונליין מגיל 18+',
    reservationPolicyLabel: 'תיאום והגעה',
    reservationPolicyValue: 'נדרשת הזמנה מראש (הגעה 5 דק׳ לפני)',
    lateArrivalNote: 'איחור של מעל 10 דקות עלול לקצר את זמן הטיסה',
    bookOnlineLink: 'להזמנת טיסה ←',
    cockpitJumpseatsLabel: 'מלווים בתא הטייס',
    cockpitJumpseatsValue: 'עד 2 אורחים בתא הטייס ללא עלות',
    openNow: 'פתוח בתיאום מראש',
    closedNow: 'סגור כעת',
    dailyHoursLabel: 'א׳ – ש׳ (כל יום):',
    sunThu: 'ראשון – חמישי:',
    friday: 'יום שישי:',
    saturday: 'שבת:',
    calcTitle: 'תכנון מסלול הגעה למרכז',
    calcSubtitle:
      'בחרו נקודת מוצא קרובה בתל אביב או הקלידו כתובת לקבלת מסלול ברכבת, ברכב או ברגל אל רחוב גרשון ש"ץ 36:',
    choosePreset: 'בחרו נקודת מוצא או הקלידו כתובת:',
    customSrOnly: 'כתובת מוצא מותאמת אישית',
    customPlaceholder: 'או הקלידו רחוב או עיר למסלול ב-Google Maps…',
    modes: {
      transit: 'רכבת / רכבת קלה',
      driving: 'רכב וחניה',
      walking: 'הליכה רגלית',
    },
    destinationLabel: 'יעד:',
    launchMaps: 'פתיחת מסלול ב-Google Maps',
    unitKm: 'ק״מ',
    unitMin: 'דק׳',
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
    minAgeNote: '10–15 лет в сопровождении взрослого · онлайн-бронь с 18 лет',
    reservationPolicyLabel: 'ЗАПИСЬ И ПРИБЫТИЕ',
    reservationPolicyValue: 'По предварительной записи · приходите за 5 минут до начала',
    lateArrivalNote: 'Опоздание свыше 10 минут может сократить время сеанса',
    bookOnlineLink: 'Забронировать полёт →',
    cockpitJumpseatsLabel: 'ГОСТИ В КАБИНЕ',
    cockpitJumpseatsValue: 'До 2 гостей в кабине бесплатно',
    openNow: 'ОТКРЫТО ПО ЗАПИСИ',
    closedNow: 'ЗАКРЫТО',
    dailyHoursLabel: 'Ежедневно (Вс – Сб):',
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
    destinationLabel: 'Пункт назначения:',
    launchMaps: 'Открыть маршрут в Google Maps',
    unitKm: 'км',
    unitMin: 'мин',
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
    minAgeValue: 'Dès 10 ans',
    minAgeNote: '10–15 ans accompagnés d’un adulte · réservation en ligne dès 18 ans',
    reservationPolicyLabel: 'POLITIQUE DE RÉSERVATION',
    reservationPolicyValue: 'Réservation préalable requise (arriver 5 min avant)',
    lateArrivalNote: 'Un retard de plus de 10 min peut réduire la durée du vol',
    bookOnlineLink: 'Réserver un vol →',
    cockpitJumpseatsLabel: 'OBSERVATEURS EN CABINE',
    cockpitJumpseatsValue: 'Jusqu’à 2 invités observateurs offerts',
    openNow: 'OUVERT SUR RÉSERVATION',
    closedNow: 'FERMÉ',
    dailyHoursLabel: 'Dim – Sam :',
    sunThu: 'Dim – Jeu :',
    friday: 'Vendredi :',
    saturday: 'Samedi :',
    calcTitle: 'Planifier votre itinéraire',
    calcSubtitle:
      'Sélectionnez un point de départ proche à Tel-Aviv ou saisissez votre adresse pour vous rendre au 36 rue Gershon Shatz :',
    choosePreset: 'Choisissez un point de départ ou saisissez une adresse :',
    customSrOnly: 'Adresse de départ personnalisée',
    customPlaceholder: 'Ou saisissez une rue ou une ville pour Google Maps…',
    modes: {
      transit: 'Train / Tramway',
      driving: 'Voiture et stationnement',
      walking: 'À pied',
    },
    destinationLabel: 'Destination :',
    launchMaps: 'Ouvrir l’itinéraire dans Google Maps',
    unitKm: 'km',
    unitMin: 'min',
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
    minAgeNote: 'الأعمار 10–15 برفقة بالغ · الحجز الإلكتروني لمن هم 18+',
    reservationPolicyLabel: 'سياسة الحجز والوصول',
    reservationPolicyValue: 'الحجز المسبق مطلوب (الوصول قبل 5 دقائق)',
    lateArrivalNote: 'التأخر لأكثر من 10 دقائق قد يقلّص مدة الرحلة',
    bookOnlineLink: 'احجز رحلة ←',
    cockpitJumpseatsLabel: 'مقاعد المرافقين في القمرة',
    cockpitJumpseatsValue: 'حتى ضيفين مرافقين في القمرة مجاناً',
    openNow: 'مفتوح بالحجز المسبق',
    closedNow: 'مغلق الآن',
    dailyHoursLabel: 'الأحد – السبت (يومياً):',
    sunThu: 'الأحد – الخميس:',
    friday: 'الجمعة:',
    saturday: 'السبت:',
    calcTitle: 'تخطيط مسار الوصول إلى المركز',
    calcSubtitle:
      'اختر نقطة انطلاق قريبة في تل أبيب أو أدخل عنوانك للحصول على مسار القطار أو السيارة أو المشي إلى شارع غيرشون شاتس 36:',
    choosePreset: 'اختر نقطة انطلاق أو أدخل عنوانك:',
    customSrOnly: 'عنوان انطلاق مخصص',
    customPlaceholder: 'أو اكتب الشارع أو المدينة لفتح المسار في خرائط Google…',
    modes: {
      transit: 'قطار / قطار خفيف',
      driving: 'بالسيارة والمواقف',
      walking: 'سيراً على الأقدام',
    },
    destinationLabel: 'الوجهة:',
    launchMaps: 'فتح المسار في خرائط Google',
    unitKm: 'كم',
    unitMin: 'دقيقة',
    unitMinFew: 'دقائق',
    shabbatTransitNote:
      'ملاحظة: من مساء الجمعة حتى مساء السبت لا تعمل قطارات إسرائيل ولا القطار الخفيف (الخط الأحمر) — في هذه الساعات يُفضّل الوصول بالسيارة أو بسيارة أجرة.',
    accessibilityTitle: 'إمكانية الوصول والدخول إلى القمرة',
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
    minAgeNote: '10–15 años con un adulto · reserva online a partir de 18 años',
    reservationPolicyLabel: 'POLÍTICA DE RESERVAS',
    reservationPolicyValue: 'Es necesario reservar con antelación (llega 5 min antes)',
    lateArrivalNote: 'Llegar más de 10 min tarde puede acortar el tiempo de vuelo',
    bookOnlineLink: 'Reservar un vuelo →',
    cockpitJumpseatsLabel: 'ASIENTOS DE OBSERVACIÓN',
    cockpitJumpseatsValue: 'Hasta 2 invitados observadores gratis',
    openNow: 'ABIERTO CON RESERVA',
    closedNow: 'CERRADO',
    dailyHoursLabel: 'Dom – Sáb:',
    sunThu: 'Dom – Jue:',
    friday: 'Viernes:',
    saturday: 'Sábado:',
    calcTitle: 'Planificador de llegada y rutas',
    calcSubtitle:
      'Elige un punto cercano en Tel Aviv o introduce tu dirección para ver cómo llegar en tren, coche o a pie a Gershon Shatz 36:',
    choosePreset: 'Elige un punto de partida o introduce tu dirección:',
    customSrOnly: 'Dirección de salida personalizada',
    customPlaceholder: 'O escribe tu calle o ciudad para Google Maps…',
    modes: { transit: 'Tren / tren ligero', driving: 'Coche y aparcamiento', walking: 'A pie' },
    destinationLabel: 'Destino:',
    launchMaps: 'Abrir ruta en Google Maps',
    unitKm: 'km',
    unitMin: 'min',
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
    minAgeNote: '10–15 Jahre in Begleitung Erwachsener · Online-Buchung ab 18 Jahren',
    reservationPolicyLabel: 'BUCHUNGSRICHTLINIE',
    reservationPolicyValue: 'Vorherige Buchung erforderlich (5 Min. vorher erscheinen)',
    lateArrivalNote: 'Bei mehr als 10 Min. Verspätung kann sich die Flugzeit verkürzen',
    bookOnlineLink: 'Flug buchen →',
    cockpitJumpseatsLabel: 'COCKPIT-JUMPSEATS',
    cockpitJumpseatsValue: 'Bis zu 2 begleitende Gäste kostenlos',
    openNow: 'GEÖFFNET (MIT BUCHUNG)',
    closedNow: 'GESCHLOSSEN',
    dailyHoursLabel: 'So – Sa (täglich):',
    sunThu: 'So – Do:',
    friday: 'Freitag:',
    saturday: 'Samstag:',
    calcTitle: 'Anfahrts- und Routenplaner',
    calcSubtitle:
      'Wählen Sie einen Startpunkt in Tel Aviv oder geben Sie Ihre Adresse für Bahn, Auto oder Fußweg zur Gershon Shatz 36 ein:',
    choosePreset: 'Startpunkt wählen oder Adresse eingeben:',
    customSrOnly: 'Eigene Abfahrtsadresse',
    customPlaceholder: 'Oder Straße bzw. Stadt für Google Maps eingeben…',
    modes: { transit: 'Bahn / Stadtbahn', driving: 'Auto & Parken', walking: 'Zu Fuß' },
    destinationLabel: 'Ziel:',
    launchMaps: 'Route in Google Maps öffnen',
    unitKm: 'km',
    unitMin: 'Min.',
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
