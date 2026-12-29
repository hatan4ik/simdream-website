import type { LocalizedRecord } from '@/lib/i18n/translations';

export interface BookingBlueprintCopy {
  whatIncludedBtn: string;
  badge: string;
  missionArch: string;
  duration: (minutes: number) => string;
  handsOnPic: string;
  handsOnDesc: (minutes: number) => string;
  takeoffTitle: string;
  takeoffDesc: string;
  worldTitle: string;
  world45: string;
  world60: string;
  world90: string;
  world120: string;
  worldPro: string;
  worldFearOfFlying: string;
  worldBasic: string;
  observersTitle: string;
  observersDesc: (maxGuests: number) => string;
  guidanceTitle: string;
  guidanceDesc: string;
  highlightsTitle: string;
  closeBtn: string;
  closeDialogLabel: string;
  selectBtn: (price: string) => string;
}

/** Shared, localized package-inclusions copy for both booking experiences. */
export const BOOKING_BLUEPRINT_COPY: LocalizedRecord<BookingBlueprintCopy> = {
  en: {
    whatIncludedBtn: 'See what’s included',
    badge: 'FLIGHT PLAN • WHAT’S INCLUDED',
    missionArch: 'Your flight, step by step',
    duration: (minutes) => `${minutes}-minute flight`,
    handsOnPic: 'In the Captain’s seat:',
    handsOnDesc: (minutes) =>
      `${minutes}-minute session in our 1:1 Boeing 737 MAX Captain’s seat (pre-flight briefing included), with authentic cockpit controls and flight instruments.`,
    takeoffTitle: 'Takeoff and landing:',
    takeoffDesc: 'Guided takeoff roll, climb-out, visual circuit, and manual landing.',
    worldTitle: 'Airports and flight scenarios:',
    world45: 'Sun–Tue daytime special (10:00–18:00): two takeoffs and landings at airports of your choice, with custom weather.',
    world60:
      'Takeoff & Landing plus one of 8 curated 60-minute World Trio routes included at ₪0 extra. Upgrade to 90m / ₪890 for all 39 routes incl. St. Maarten, Kai Tak, and Innsbruck.',
    world90:
      'Takeoff & Landing, up to two World Trio routes (4–6 international landings), plus Cold & Dark startup or guided storm and crosswind landing challenges. Two pilots can take turns.',
    world120:
      'Full 2-hour cockpit session: Takeoff & Landing with up to two World Trio routes, or Cold & Dark startup and guided live-weather storm approaches. Ideal for one pilot or two sharing the Captain’s seat.',
    worldPro:
      'Raw Data manual flight (FD OFF), 45° steep turns, V1 Cut engine failure, single-engine ILS, and QRH checklist drills.',
    worldFearOfFlying:
      'Calm, unhurried 60-minute cockpit familiarization at your own pace: understanding aircraft sounds, turbulence, and redundant systems with a licensed pilot instructor (non-clinical coaching).',
    worldBasic: 'Focused takeoff, circuit, and landing at one international airport, such as Ben Gurion (LLBG).',
    observersTitle: 'Cockpit guests:',
    observersDesc: (maxGuests) =>
      maxGuests <= 1
        ? '1 guest may join you in the cockpit jumpseat at no extra charge. You are welcome to take your own photos and video.'
        : `Up to ${maxGuests} guests may join you in the cockpit jumpseats at no extra charge. You are welcome to take your own photos and video.`,
    guidanceTitle: 'Licensed pilot instructor:',
    guidanceDesc: '1-on-1 pre-flight briefing and cockpit coaching beside a licensed pilot instructor.',
    highlightsTitle: 'Package highlights',
    closeBtn: 'Close',
    closeDialogLabel: 'Close package inclusions',
    selectBtn: (price) => `Choose this package (${price})`,
  },
  he: {
    whatIncludedBtn: 'מה כלול בחבילה',
    badge: 'תוכנית הטיסה • מה כלול בחבילה',
    missionArch: 'מהלך הטיסה שלכם, שלב אחר שלב',
    duration: (minutes) => `טיסה של ${minutes} דקות`,
    handsOnPic: 'במושב הקברניט:',
    handsOnDesc: (minutes) =>
      `${minutes} דקות במושב הקברניט של ה-Boeing 737 MAX בקנה מידה 1:1 (כולל תדריך מקדים ותחקיר), עם הגאי טיסה ומכשור תא טייס אותנטיים.`,
    takeoffTitle: 'המראה ונחיתה:',
    takeoffDesc: 'ריצת המראה מודרכת, טיפוס, הקפה חזותית ונחיתה ידנית.',
    worldTitle: 'שדות תעופה ותרחישי טיסה:',
    world45: 'מבצע צהריים בימים א׳–ג׳ (10:00–18:00): שתי המראות ונחיתות בשדות תעופה לבחירתכם עם מזג אוויר מותאם.',
    world60:
      'תרגול המראה ונחיתה ועוד מסלול World Trio אחד מתוך 8 המסלולים הכלולים ל-60 דק׳ (₪0 תוספת). שדרוג ל-90 דק׳ פותח את כל 39 המסלולים, כולל סנט מארטן, קאי טאק ואינסברוק.',
    world90:
      'המראה ונחיתה, עד שני מסלולי World Trio (4–6 נחיתות בינלאומיות) והתנעה קרה (Cold & Dark) או אתגרי מזג אוויר סוער ורוחות צד מודרכים. שני מטיסים יכולים להתחלף במושב הקברניט.',
    world120:
      'שעתיים בתא הטייס (כולל תדריך ותחקיר): המראה ונחיתה עם עד שני מסלולי World Trio, או התנעה קרה (Cold & Dark) וגישות נחיתה מודרכות במזג אוויר סוער. מתאים למטיס אחד או לשניים מתחלפים.',
    worldPro:
      'טיסה ידנית ללא Flight Director (Raw Data), פניות 45°, כשל מנוע ב-V1 Cut, גישת ILS במנוע בודד ונוהלי QRH.',
    worldFearOfFlying:
      'היכרות רגועה של 60 דקות בקצב שלכם: הסבר ברור על צלילי המטוס, כיסי אוויר ומערכות הגיבוי לצד טייס ומדריך מנוסה (ליווי אישי, אינו טיפול רפואי).',
    worldBasic: 'טיסה ממוקדת של המראה, הקפה ונחיתה בשדה תעופה בינלאומי אחד, כמו נתב״ג (LLBG).',
    observersTitle: 'אורחים בתא הטייס:',
    observersDesc: (maxGuests) =>
      maxGuests <= 1
        ? 'אורח אחד יכול להצטרף במושב המשקיף בתא הטייס ללא עלות נוספת. ניתן לצלם תמונות ווידאו בחופשיות.'
        : `עד ${maxGuests} אורחים יכולים להצטרף במושבי המשקיפים בתא הטייס ללא עלות נוספת. ניתן לצלם תמונות ווידאו בחופשיות.`,
    guidanceTitle: 'טייס ומדריך מנוסה:',
    guidanceDesc: 'תדריך אישי לפני הטיסה והדרכה 1-על-1 בתא הטייס לצד טייס ומדריך מנוסה.',
    highlightsTitle: 'עיקרי החבילה',
    closeBtn: 'סגירה',
    closeDialogLabel: 'סגירת פירוט החבילה',
    selectBtn: (price) => `לבחירת החבילה (${price})`,
  },
  ru: {
    whatIncludedBtn: 'Что входит в программу',
    badge: 'ПЛАН ПОЛЁТА • ЧТО ВХОДИТ В ПРОГРАММУ',
    missionArch: 'Ваш полёт шаг за шагом',
    duration: (minutes) => `Полёт ${minutes} минут`,
    handsOnPic: 'В кресле командира (КВС):',
    handsOnDesc: (minutes) =>
      `${minutes} минут в кресле командира (КВС) Boeing 737 MAX масштаба 1:1 (включая предполётный брифинг) — с подлинными органами управления и приборами кабины.`,
    takeoffTitle: 'Взлёт, полёт и посадка:',
    takeoffDesc: 'Разбег и взлёт с инструктором, набор высоты, полёт по кругу и ручная посадка.',
    worldTitle: 'Аэропорты и сценарии полёта:',
    world45:
      'Дневное предложение (Вс–Вт, 10:00–18:00): два взлёта и две посадки в выбранных аэропортах с любой погодой.',
    world60:
      'Взлёт и посадка плюс один из 8 маршрутов «Три аэропорта» на 60 мин без доплаты (₪0). Переход на 90 мин / ₪890 открывает все 39 маршрутов, включая Сен-Мартен, Кай-Так и Инсбрук.',
    world90:
      'Взлёт и посадка, до двух маршрутов «Три аэропорта» (4–6 международных посадок), запуск из Cold & Dark или штормовые посадки с боковым ветром под руководством инструктора. Два гостя могут меняться за штурвалом.',
    world120:
      'Полные 2 часа в кабине: взлёт и посадка с двумя маршрутами «Три аэропорта» — либо запуск из Cold & Dark и заходы в штормовую погоду под руководством инструктора. Удобно для одного гостя или двоих по очереди.',
    worldPro:
      'Ручное пилотирование без директоров (Raw Data, FD OFF), глубокие виражи с креном 45°, отказ двигателя на V1 (V1 Cut), заход по ILS на одном двигателе и работа по QRH.',
    worldFearOfFlying:
      'Размеренное 60-минутное занятие при аэрофобии в вашем ритме (15 мин беседы и 45 мин постепенной экспозиции в кабине): разбор звуков самолёта, турбулентности и систем резервирования с лицензированным пилотом-инструктором (не медицинская услуга; по выбору — со специалистом по КПТ).',
    worldBasic: 'Взлёт, полёт по кругу и посадка в одном международном аэропорту — например, Бен-Гурион (LLBG).',
    observersTitle: 'Гости в кабине:',
    observersDesc: (maxGuests) =>
      maxGuests <= 1
        ? 'В кабину можно пригласить 1 гостя на кресло наблюдателя без доплаты. Личная фото- и видеосъёмка разрешены.'
        : `В кабину можно пригласить до ${maxGuests} гостей на кресла наблюдателей без доплаты. Личная фото- и видеосъёмка разрешены.`,
    guidanceTitle: 'Лицензированный пилот-инструктор:',
    guidanceDesc: 'Предполётный брифинг и индивидуальное наставничество в кабине с лицензированным пилотом-инструктором авиалайнера.',
    highlightsTitle: 'Что включено в программу',
    closeBtn: 'Закрыть',
    closeDialogLabel: 'Закрыть состав программы',
    selectBtn: (price) => `Выбрать программу (${price})`,
  },
  fr: {
    whatIncludedBtn: 'Voir ce qui est inclus',
    badge: 'PLAN DE VOL • CONTENU DE LA SÉANCE',
    missionArch: 'Votre vol, étape par étape',
    duration: (minutes) => `Vol de ${minutes} minutes`,
    handsOnPic: 'Au siège du commandant :',
    handsOnDesc: (minutes) =>
      `${minutes} minutes aux commandes de notre Boeing 737 MAX 1:1 depuis le siège du commandant, avec commandes de vol et instruments de cockpit authentiques.`,
    takeoffTitle: 'Décollage et atterrissage :',
    takeoffDesc: 'Décollage guidé, montée, tour de piste visuel et atterrissage manuel.',
    worldTitle: 'Aéroports et scénarios :',
    world45:
      'Vol spécial de journée (dim.–mar., 10:00–18:00) : deux décollages et atterrissages sur les aéroports de votre choix, météo personnalisable.',
    world60:
      'Décollage et atterrissage plus un parcours World Trio au choix : trois aéroports emblématiques, îles méditerranéennes ou Alpes d’Innsbruck.',
    world90:
      'Décollage et atterrissage, jusqu’à deux parcours World Trio (4 à 6 atterrissages internationaux) et démarrage Cold & Dark ou défis guidés par vent de travers et tempête. Deux participants peuvent alterner.',
    world120:
      'Deux heures complètes dans le cockpit : décollage et atterrissage avec jusqu’à deux parcours World Trio, ou démarrage Cold & Dark et approches guidées en météo orageuse. Idéal pour un ou deux participants.',
    worldPro:
      'Vol manuel Raw Data (FD OFF), virages à 45°, panne moteur V1 Cut, ILS monomoteur et procédures checklist QRH.',
    worldFearOfFlying:
      'Découverte calme de 60 minutes à votre rythme : comprendre les bruits de l’avion, les turbulences et les systèmes redondants avec un pilote instructeur (hors cadre médical).',
    worldBasic: 'Séance dédiée au décollage, tour de piste et atterrissage sur un aéroport international comme Ben Gourion (LLBG).',
    observersTitle: 'Invités dans le cockpit :',
    observersDesc: (maxGuests) =>
      maxGuests <= 1
        ? '1 invité peut prendre place sur le siège observateur (jumpseat) sans supplément. Photos et vidéos personnelles bienvenues.'
        : `Jusqu’à ${maxGuests} invités peuvent prendre place sur les sièges observateurs (jumpseats) sans supplément. Photos et vidéos personnelles bienvenues.`,
    guidanceTitle: 'Pilote instructeur breveté :',
    guidanceDesc: 'Briefing pré-vol individuel et accompagnement 1-à-1 aux côtés d’un pilote instructeur.',
    highlightsTitle: 'Ce qui est inclus dans la formule',
    closeBtn: 'Fermer',
    closeDialogLabel: 'Fermer le détail de la formule',
    selectBtn: (price) => `Choisir cette formule (${price})`,
  },
  ar: {
    whatIncludedBtn: 'عرض ما تتضمنه الجلسة',
    badge: 'خطة الرحلة • ما تتضمنه الجلسة',
    missionArch: 'مراحل الرحلة في القمرة، خطوة بخطوة',
    duration: (minutes) => `رحلة لمدة ${minutes} دقيقة`,
    handsOnPic: 'في مقعد القبطان:',
    handsOnDesc: (minutes) =>
      `${minutes} دقيقة من القيادة الفعلية في مقعد القبطان داخل قمرة Boeing 737 MAX بمقياس 1:1 مع أدوات تحكم وأجهزة طيران أصلية.`,
    takeoffTitle: 'الإقلاع والهبوط:',
    takeoffDesc: 'إقلاع موجه، صعود، دورة بصرية حول المطار، وهبوط يدوي.',
    worldTitle: 'المطارات وسيناريوهات الطيران:',
    world45:
      'عرض نهاري (الأحد–الثلاثاء، 10:00–18:00): إقلاعان وهبوطان في مطارات من اختياركم مع طقس مخصص.',
    world60:
      'تمرين الإقلاع والهبوط إضافة إلى مسار World Trio واحد من اختياركم: ثلاثة مطارات شهيرة أو جزر المتوسط أو جبال الألب في إنسبروك.',
    world90:
      'الإقلاع والهبوط مع ما يصل إلى مسارين من World Trio (4–6 هبوطات دولية) وتشغيل Cold & Dark أو تحديات هبوط موجهة في العواصف والرياح الجانبية. يمكن لمشاركين تبادل مقعد القبطان.',
    world120:
      'ساعتان كاملتان في القمرة: الإقلاع والهبوط مع ما يصل إلى مسارين من World Trio، أو تشغيل Cold & Dark ومقاربات هبوط موجهة في الطقس العاصف. مناسبة لمشارك واحد أو لمشاركين بالتناوب.',
    worldPro:
      'طيران يدوي Raw Data (FD OFF)، انعطافات 45°، عطل محرك V1 Cut، اقتراب ILS بمحرك واحد، وتدريبات قائمة QRH.',
    worldFearOfFlying:
      'تعرف هادئ لمدة 60 دقيقة بالوتيرة التي تناسبكم: شرح واضح لأصوات الطائرة والمطبات الهوائية وأنظمة الأمان الاحتياطية مع طيار مرخص (إرشاد غير طبي).',
    worldBasic: 'جلسة مركزة للإقلاع والدورة والهبوط في مطار دولي واحد مثل بن غوريون (LLBG).',
    observersTitle: 'الضيوف في قمرة القيادة:',
    observersDesc: (maxGuests) =>
      maxGuests <= 1
        ? 'يمكن لمرافق واحد الانضمام في مقعد المراقب في القمرة (Jumpseat) مجاناً. يمكنكم التقاط الصور ومقاطع الفيديو بحرية.'
        : `يمكن لما يصل إلى ${maxGuests} مرافقين الانضمام في مقاعد المراقب في القمرة (Jumpseats) مجاناً. يمكنكم التقاط الصور ومقاطع الفيديو بحرية.`,
    guidanceTitle: 'طيار مرخص:',
    guidanceDesc: 'توجيه فردي قبل الرحلة ومرافقة شخصية 1-على-1 في قمرة القيادة مع طيار مدرب مرخص.',
    highlightsTitle: 'أبرز ما تشمله الباقة',
    closeBtn: 'إغلاق',
    closeDialogLabel: 'إغلاق تفاصيل الباقة',
    selectBtn: (price) => `اختيار هذه الباقة (${price})`,
  },
  de: {
    whatIncludedBtn: 'Leistungsumfang ansehen',
    badge: 'FLUGPLAN • LEISTUNGSUMFANG',
    missionArch: 'Ihr Flug, Schritt für Schritt',
    duration: (minutes) => `${minutes}-Minuten-Flug`,
    handsOnPic: 'Selbst am Steuer im Kapitänssitz:',
    handsOnDesc: (minutes) =>
      `${minutes} Minuten im Kapitänssitz unserer 1:1 Boeing 737 MAX mit authentischen Cockpit-Steuerorganen und Fluginstrumenten.`,
    takeoffTitle: 'Start und Landung:',
    takeoffDesc: 'Geführter Start, Steigflug, Platzrunde und manuelle Landung.',
    worldTitle: 'Flughäfen und Flugszenarien:',
    world45:
      'Tagesangebot (So–Di, 10:00–18:00): zwei Starts und Landungen an Flughäfen Ihrer Wahl mit individuellem Wetter.',
    world60:
      'Start & Landung plus eine World-Trio-Route Ihrer Wahl: drei bekannte Flughäfen, Mittelmeerinseln oder die Alpen in Innsbruck.',
    world90:
      'Start & Landung, bis zu zwei World-Trio-Routen (4–6 internationale Landungen) plus Cold & Dark-Start oder begleitete Sturm- und Seitenwind-Landungen. Zwei Teilnehmer können sich am Steuer abwechseln.',
    world120:
      'Volle 2 Stunden im Cockpit: Start & Landung mit bis zu zwei World-Trio-Routen oder Cold & Dark-Start und begleiteten Sturmanflügen bei Live-Wetter. Ideal für einen oder zwei Teilnehmer im Wechsel.',
    worldPro:
      'Manueller Flug nach Raw Data (FD OFF), 45°-Steilkurven, V1-Cut-Triebwerksausfall, Einmotoren-ILS und QRH-Checklistenarbeit.',
    worldFearOfFlying:
      'Ruhige 60-minütige Cockpit-Einführung in Ihrem Tempo: Fluggeräusche, Turbulenzen und Sicherheitssysteme sachlich erklärt von einem lizenzierten Piloten (keine medizinische Behandlung).',
    worldBasic: 'Fokussiertes Start-, Platzrunden- und Landetraining an einem internationalen Flughafen wie Ben Gurion (LLBG).',
    observersTitle: 'Gäste im Cockpit:',
    observersDesc: (maxGuests) =>
      maxGuests <= 1
        ? '1 Gast kann kostenlos auf dem Cockpit-Jumpseat mitfliegen. Eigene Fotos und Videos sind willkommen.'
        : `Bis zu ${maxGuests} Gäste können kostenlos auf den Cockpit-Jumpseats mitfliegen. Eigene Fotos und Videos sind willkommen.`,
    guidanceTitle: 'Lizenzierter Pilot:',
    guidanceDesc: 'Persönliches Briefing vor dem Flug und 1-zu-1-Begleitung im Cockpit durch einen lizenzierten Piloten.',
    highlightsTitle: 'Das ist im Paket enthalten',
    closeBtn: 'Schließen',
    closeDialogLabel: 'Paketdetails schließen',
    selectBtn: (price) => `Dieses Paket wählen (${price})`,
  },
  es: {
    whatIncludedBtn: 'Ver qué incluye',
    badge: 'PLAN DE VUELO • QUÉ INCLUYE',
    missionArch: 'Tu vuelo, paso a paso',
    duration: (minutes) => `Vuelo de ${minutes} minutos`,
    handsOnPic: 'En el asiento del comandante:',
    handsOnDesc: (minutes) =>
      `${minutes} minutos pilotando nuestro Boeing 737 MAX 1:1 desde el asiento del comandante con mandos e instrumentos de cabina auténticos.`,
    takeoffTitle: 'Despegue y aterrizaje:',
    takeoffDesc: 'Despegue guiado, ascenso, circuito visual y aterrizaje manual.',
    worldTitle: 'Aeropuertos y escenarios:',
    world45:
      'Especial de día (dom.–mar., 10:00–18:00): dos despegues y aterrizajes en los aeropuertos que elijas con clima personalizado.',
    world60:
      'Despegue y aterrizaje más una ruta World Trio a elegir: tres aeropuertos emblemáticos, islas del Mediterráneo o los Alpes de Innsbruck.',
    world90:
      'Despegue y aterrizaje, hasta dos rutas World Trio (4–6 aterrizajes internacionales) y arranque Cold & Dark o retos guiados de tormenta y viento cruzado. Dos participantes pueden turnarse al mando.',
    world120:
      '2 horas completas en cabina: despegue y aterrizaje con hasta dos rutas World Trio, o arranque Cold & Dark y aproximaciones guiadas en clima tormentoso. Ideal para uno o dos participantes turnándose.',
    worldPro:
      'Vuelo manual Raw Data (FD OFF), virajes de 45°, fallo de motor V1 Cut, ILS monomotor y listas de comprobación QRH.',
    worldFearOfFlying:
      'Sesión tranquila de 60 minutos a tu ritmo: explicación clara de los sonidos del avión, la turbulencia y los sistemas redundantes junto a un piloto instructor con licencia (sin carácter médico).',
    worldBasic: 'Sesión enfocada en despegue, circuito y aterrizaje en un aeropuerto internacional como Ben Gurión (LLBG).',
    observersTitle: 'Acompañantes en cabina:',
    observersDesc: (maxGuests) =>
      maxGuests <= 1
        ? '1 acompañante puede sentarse en el asiento de observador (jumpseat) sin coste adicional. Puedes hacer fotos y vídeo.'
        : `Hasta ${maxGuests} acompañantes pueden sentarse en los asientos de observador (jumpseats) sin coste adicional. Puedes hacer fotos y vídeo.`,
    guidanceTitle: 'Piloto instructor con licencia:',
    guidanceDesc: 'Briefing individual previo al vuelo y acompañamiento 1-a-1 en cabina junto a un piloto instructor en activo.',
    highlightsTitle: 'Lo que incluye el paquete',
    closeBtn: 'Cerrar',
    closeDialogLabel: 'Cerrar detalles del paquete',
    selectBtn: (price) => `Elegir este paquete (${price})`,
  },
};
