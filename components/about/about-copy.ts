import { FACILITY_INFO } from '@/lib/config/facility-info';
import type { LocalizedRecord } from '@/lib/i18n/translations';

export interface AboutCopy {
  heroBadge: string;
  heroTitle: string;
  heroSubtitle: string;
  ratingLabel: string;
  minAgePillar: string;
  locationPillar: string;
  stepsBadge: string;
  stepsTitle: string;
  stepsSubtitle: string;
  missionSteps: Array<{
    step: string;
    title: string;
    desc: string;
    badge: string;
  }>;
  audienceBadge: string;
  audienceTitle: string;
  audienceProfiles: Array<{
    title: string;
    desc: string;
  }>;
  hoursTitle: string;
  hoursVal: string;
  hoursDesc: string;
  ageTitle: string;
  ageVal: string;
  ageDesc: string;
  locTitle: string;
  locVal: string;
  locDesc: string;
  socialTitle: string;
  socialSubtitle: string;
  specsSummary: string;
  specsVisualsTitle: string;
  specsVisualsDesc: string;
  specsControlsTitle: string;
  specsControlsDesc: string;
  specsNoticeTitle: string;
  specsNoticeDesc: string;
}

export const ABOUT_COPY: LocalizedRecord<AboutCopy> = {
  en: {
    heroBadge: 'ABOUT SIMDREAM ISRAEL • TEL AVIV 1:1 FLIGHT SIMULATOR CENTER',
    heroTitle: 'Step Into a 1:1 Boeing 737 MAX Cockpit in the Heart of Tel Aviv',
    heroSubtitle:
      'Founded in central Tel Aviv (36 Gershon Shatz St), SimDream Israel opens the cockpit door of a full-scale 1:1 Boeing 737 MAX flight simulator to first-time flyers, families, aviation lovers, and corporate teams under 1-on-1 commercial pilot guidance.',
    ratingLabel: '1:1 Boeing 737 MAX Flight Simulator Session',
    minAgePillar: 'Minimum Age: 10+ (Zero Experience Needed)',
    locationPillar: '36 Gershon Shatz St, Tel Aviv (4-min walk from Yehudit Light Rail)',
    stepsBadge: 'HOW YOUR SESSION WORKS',
    stepsTitle: 'From Pre-Flight Briefing to Touchdown',
    stepsSubtitle:
      'Every simulator session is a personalized, hands-on mission where you fly our 1:1 Boeing 737 MAX flight deck from the Captain’s seat.',
    missionSteps: [
      {
        step: '01',
        title: 'Personal Captain’s Briefing (Pre-Flight)',
        desc: 'Take the Left Seat (Captain’s position) alongside your personal commercial pilot instructor. Together you select your departure and arrival airports, time of day, weather conditions, and flight plan tailored to your goals.',
        badge: '1-on-1 Pilot Guidance',
      },
      {
        step: '02',
        title: 'Thrust Set & Takeoff Roll',
        desc: 'Advance both thrust levers, track the runway centerline through the forward flight-deck view, rotate smoothly at Vr, and climb out under manual control.',
        badge: 'Hands-On Flight Control',
      },
      {
        step: '03',
        title: 'Iconic World Approaches & Weather Challenges',
        desc: 'Fly thrilling approaches into Ben Gurion (TLV), St. Maarten Maho Beach, Innsbruck Alps, Madeira, JFK, or Hong Kong Kai Tak — in clear skies, golden sunset, or dramatic crosswinds.',
        badge: '24,000+ Global Airports',
      },
      {
        step: '04',
        title: 'Cockpit Jumpseat Guests & Post-Flight Debrief',
        desc: 'Bring up to 2 family members or friends inside the cockpit observer seats free of charge to share the excitement, take photos & videos, and celebrate your landing.',
        badge: 'Up to 2 Guests Free',
      },
    ],
    audienceBadge: 'DESIGNED FOR EVERY FLYER',
    audienceTitle: 'Tailored to Your Experience Level & Goals',
    audienceProfiles: [
      {
        title: 'First-Time Flyers, Families & Youth (Age 10+)',
        desc: 'Zero prior flying experience needed. Your instructor adapts every moment to your pace. Ideal for ages 10+ (ages 10–15 accompanied by an adult), birthdays, Bar/Bat Mitzvahs, and milestone gifts.',
      },
      {
        title: 'Aviation Enthusiasts & Student Pilots',
        desc: 'Practice real airline flows, ILS & RNAV instrument approaches, challenging crosswind landings, and airline simulator assessment preparation in an authentic 1:1 flight deck.',
      },
      {
        title: 'Fear of Flying Coaching & Graduated Exposure',
        desc: 'Understand turbulence, aircraft sounds, and redundant safety systems in a calm, consent-led session with a licensed pilot instructor — with optional Licensed CBT Therapist co-lead.',
      },
      {
        title: 'Executive Leadership & Corporate CRM Teams',
        desc: 'High-stakes Crew Resource Management (CRM) workshops translating airline cockpit communication, workload delegation, and crisis decision-making to business leadership.',
      },
    ],
    hoursTitle: 'Operating Hours & Arrival',
    hoursVal: 'Sun–Thu 10:00–22:00 · Fri 09:00–17:00 · Sat 19:00–23:00',
    hoursDesc:
      'Advance booking required. Please arrive 5 minutes before your scheduled session; session duration includes your cockpit briefing.',
    ageTitle: 'Age Policy & Companions',
    ageVal: 'Fly from Age 10+ • Up to 2 Free Cockpit Guests',
    ageDesc:
      'Pilots aged 10–15 require an accompanying adult (18+). Online booking requires age 18+.',
    locTitle: 'Central Tel Aviv Location',
    locVal: '36 Gershon Shatz St, Tel Aviv-Yafo',
    locDesc:
      '4-minute walk from Yehudit Light Rail Station (Red Line) & 9-minute walk from HaShalom Train Station.',
    socialTitle: 'Follow the Next Flight',
    socialSubtitle:
      'See cockpit moments, customer landings, behind-the-scenes updates, and new flight missions on our official channels.',
    specsSummary:
      'Fine-Print Simulator Specifications & Environment Summary (Optional Technical Note)',
    specsVisualsTitle: 'Visual & Cabin Environment',
    specsVisualsDesc:
      '1:1 scale enclosed Boeing 737 MAX flight deck shell mounted on a 3DoF motion platform, with dynamic day/dusk/night conditions and spatial cockpit audio.',
    specsControlsTitle: 'Flight Controls & Avionics',
    specsControlsDesc:
      'Dual mechanically linked control columns and rudder pedals, motorized throttle quadrant (autothrottle), Mode Control Panel (MCP), dual Flight Management Computers (FMC/CDU), and digital flight displays.',
    specsNoticeTitle: 'Global Scenery & Facility Notice',
    specsNoticeDesc: `Over 24,000 global airports with real-time weather synthesis. Operated by ${FACILITY_INFO.legalNameEn} (Reg. No. ${FACILITY_INFO.companyRegistrationNumber}) as a non-certified flight simulation and experiential training facility (no official flight hours or licensing credit).`,
  },
  he: {
    heroBadge: 'אודות סימדרים ישראל • מרכז סימולטור טיסה 1:1 בתל אביב',
    heroTitle: 'תופסים את ההגאים של בואינג 737 MAX בלב תל אביב',
    heroSubtitle:
      'מרכז SimDream (גרשון ש״ץ 36, תל אביב) הוקם כדי לפתוח את דלת סימולטור הטיסה 1:1 של מטוס הנוסעים הפופולרי בעולם – בואינג 737 MAX – לקהל הרחב, למשפחות, לחובבי תעופה ולצוותי הנהלה, בליווי אישי של טייסים ומדריכים מנוסים.',
    ratingLabel: 'חוויית סימולטור טיסה בואינג 737 MAX בקנה מידה 1:1',
    minAgePillar: 'גיל מינימלי: 10+ (ללא צורך בניסיון קודם)',
    locationPillar: 'גרשון ש"ץ 36, תל אביב (4 דק׳ מהרכבת הקלה יהודית)',
    stepsBadge: 'מהלך הטיסה שלכם',
    stepsTitle: 'מה קורה מרגע הכניסה לתא הטייס?',
    stepsSubtitle:
      'כל טיסה בסימולטור מתוכננת כמשימה אישית וסוחפת שבה אתם מטיסים את הבואינג 737 MAX בעצמכם בליווי צמוד של מדריך.',
    missionSteps: [
      {
        step: '01',
        title: 'תדריך קברניט אישי (Pre-Flight Briefing)',
        desc: 'מתיישבים במושב הקברניט (מושב שמאל) לצד טייס ומדריך מנוסה. בוחרים יחד את שדות התעופה בעולם, תנאי מזג האוויר ופרופיל המשימה המותאם אישית.',
        badge: 'מותאם אישית 1-על-1',
      },
      {
        step: '02',
        title: 'דחף מנועים והמראה (Takeoff & Climb)',
        desc: 'מקבלים אישור המראה ממגדל הפיקוח, דוחפים את מצערות המנועים קדימה, חשים את האצת המטוס וממריאים לשחקים.',
        badge: 'שליטה מלאה בידיים שלכם',
      },
      {
        step: '03',
        title: 'נחיתות אייקוניות ברחבי העולם (World Approaches)',
        desc: 'מטיסים את הבואינג 737 אל נחיתות מרהיבות בנתב״ג, סנט מארטן מעל החוף, אינסברוק בין הרי האלפים, ניו יורק JFK או דובאי.',
        badge: '24,000+ שדות תעופה',
      },
      {
        step: '04',
        title: 'אורחים בתא הטייס ותחקיר סיום (Jumpseat & Debrief)',
        desc: 'עד 2 מלווים (משפחה או חברים) יושבים איתכם בתוך הקוקפיט ללא תוספת תשלום, מצלמים תמונות וסרטונים מהנחיתה ומסיימים עם תחקיר מקצועי.',
        badge: 'עד 2 מלווים חינם',
      },
    ],
    audienceBadge: 'למי מתאימה החוויה?',
    audienceTitle: 'מותאם אישית לכל גיל, מטרה ורמת ניסיון',
    audienceProfiles: [
      {
        title: 'חוויה ראשונה, משפחות ונוער (מגיל 10+)',
        desc: 'אין צורך בשום ניסיון קודם. המדריך מלווה אתכם צעד אחר צעד. מתאים לילדים ובני נוער מגיל 10 ומעלה (גילאי 10–15 בליווי מבוגר), ימי הולדת ומתנות.',
      },
      {
        title: 'חובבי תעופה וטייסים מתלמדים',
        desc: 'תרגול נהלי תא טייס, גישות מכשירים (ILS / RNAV), התמודדות עם מזג אוויר קיצוני והכנה למבדקי מיון לחברות תעופה.',
      },
      {
        title: 'התגברות על חרדת טיסה (Fearless Flying)',
        desc: 'מפגש רגוע ומעצים בגובה העיניים שבו מבינים כיצד מטוס נוסעים מתמודד עם כיסי אוויר, מה משמעות הקולות וכיצד מערכות הגיבוי שומרות על בטיחות.',
      },
      {
        title: 'סדנאות מנהלים וגיבוש צוותים (Corporate CRM)',
        desc: 'סדנאות מנהיגות וקבלת החלטות תחת לחץ המבוססות על מתודולוגיית ניהול משאבי צוות (CRM) מעולם התעופה המסחרית.',
      },
    ],
    hoursTitle: 'שעות פעילות והגעה',
    hoursVal: 'א׳–ה׳ 10:00–22:00 · שישי 09:00–17:00 · שבת 19:00–23:00',
    hoursDesc: 'יש להגיע 5 דקות לפני מועד הטיסה שהוזמן. הזמן כולל תדריך קברניט בתא הטייס.',
    ageTitle: 'גילאים ומלווים',
    ageVal: 'הטסה מגיל 10+ • עד 2 מלווים חינם בתא הטייס',
    ageDesc: 'משתתפים בגילאי 10–15 בליווי מבוגר (18+). הזמנה באתר מגיל 18 ומעלה.',
    locTitle: 'מיקום ונגישות תחבורתית',
    locVal: 'גרשון ש"ץ 36, תל אביב-יפו',
    locDesc: '4 דקות הליכה מתחנת הרכבת הקלה יהודית (הקו האדום) ו-9 דקות מתחנת רכבת השלום.',
    socialTitle: 'הטיסה הבאה מתחילה כאן',
    socialSubtitle: 'עקבו אחרי רגעים מהקוקפיט, נחיתות של אורחים, עדכונים מאחורי הקלעים ומשימות טיסה חדשות בערוצים הרשמיים שלנו.',
    specsSummary: 'מפרט טכני כללי של תא הטייס (באותיות קטנות לחובבי תעופה)',
    specsVisualsTitle: 'תצוגה פנורמית ומבנה',
    specsVisualsDesc:
      'תא טייס סגור בקנה מידה 1:1 של בואינג 737 על פלטפורמת תנועה 3DoF, עם תנאי יום/לילה דינמיים ומערכת שמע היקפית.',
    specsControlsTitle: 'הגאים, מצערות ומכשור',
    specsControlsDesc:
      'הגאים ודוושות כיוון מקושרים מכנית, מצערות ממונעות אוטומטית, פאנל טייס אוטומטי, מחשב ניווט וצגי טיסה דיגיטליים.',
    specsNoticeTitle: 'מאגר שדות תעופה והבהרה רגולטורית',
    specsNoticeDesc: `מעל 24,000 שדות תעופה בעולם וסימולציית מזג אוויר בזמן אמת. מופעל על ידי ${FACILITY_INFO.legalNameHe} (ח.פ. ${FACILITY_INFO.companyRegistrationNumber}) כמתקן חוויה ובידור.`,
  },
  ru: {
    heroBadge: 'О SIMDREAM · КАБИНА BOEING 737 MAX 1:1 В ТЕЛЬ-АВИВЕ',
    heroTitle: 'За штурвалом Boeing 737 MAX в самом центре Тель-Авива',
    heroSubtitle:
      'В центре Тель-Авива, на ул. Гершона Шаца, 36, SimDream открывает дверь в полноразмерную кабину Boeing 737 MAX (1:1). Сюда приходят новички и семьи, увлечённые авиацией и управленческие команды — и каждый полёт проходит плечом к плечу с лицензированным пилотом-инструктором воздушного судна.',
    ratingLabel: 'Полёт в полноразмерной кабине Boeing 737 MAX (1:1)',
    minAgePillar: 'От 10 лет · опыт полётов не нужен',
    locationPillar: 'ул. Гершона Шаца, 36, Тель-Авив · 4 мин от станции трамвая «Йегудит»',
    stepsBadge: 'ЭТАПЫ ПОЛЁТА',
    stepsTitle: 'От брифинга в кабине до касания полосы',
    stepsSubtitle:
      'Каждая встреча в кабине выстроена как полноценный рейс: вы сами поднимаете в воздух и сажаете Boeing 737 MAX из левого кресла командира.',
    missionSteps: [
      {
        step: '01',
        title: 'Брифинг в кабине с пилотом-инструктором',
        desc: 'Вы занимаете левое кресло — место командира. Рядом лицензированный пилот-инструктор: вместе вы намечаете маршрут, выбираете аэропорты, время суток, погоду и характер полёта.',
        badge: 'Один на один с пилотом',
      },
      {
        step: '02',
        title: 'Взлётный режим и отрыв',
        desc: 'РУДы вперёд — двигатели выходят на взлётный режим. Вы удерживаете лайнер строго по осевой, а на скорости Vr плавно берёте штурвал на себя и уходите в набор высоты.',
        badge: 'Управление в ваших руках',
      },
      {
        step: '03',
        title: 'Знаменитые аэропорты и капризы погоды',
        desc: 'Вы заходите на посадку в Бен-Гурионе, над пляжем Сен-Мартена, в горной чаше Инсбрука, в Нью-Йорке или Дубае — на золотом закате, в чистом небе или в порывистый боковой ветер.',
        badge: '24 000+ аэропортов мира',
      },
      {
        step: '04',
        title: 'Гости в кабине и послеполётный разбор',
        desc: 'До двух близких или друзей бесплатно летят с вами на креслах наблюдателей в кабине: они снимают взлёт и посадку, делят с вами напряжение глиссады и участвуют в послеполётном разборе.',
        badge: 'До 2 гостей бесплатно',
      },
    ],
    audienceBadge: 'ДЛЯ КОГО ЭТОТ ПОЛЁТ',
    audienceTitle: 'Своя программа — от первого взлёта до отбора в авиакомпанию',
    audienceProfiles: [
      {
        title: 'Первое знакомство, семьи и подростки (от 10 лет)',
        desc: 'Никакой подготовки не требуется — командир спокойно подсказывает каждый шаг. Прекрасный выбор для ребят от 10 лет (в 10–15 лет — со взрослым), дней рождения и памятных подарков.',
      },
      {
        title: 'Увлечённые авиацией и курсанты лётных школ',
        desc: 'Отработка стандартных процедур экипажа (SOP), приборных заходов ILS и RNAV, посадок при сильном боковом ветре и подготовка к тренажёрным отборам авиакомпаний.',
      },
      {
        title: 'Преодоление аэрофобии с пилотом-инструктором',
        desc: 'Спокойная, бережная встреча в кабине с лицензированным пилотом-инструктором, без спешки и давления: вы разберёте природу турбулентности, каждый звук самолёта и многократное резервирование систем безопасности. По желанию к занятию присоединяется лицензированный специалист по когнитивно-поведенческой терапии (КПТ).',
      },
      {
        title: 'Руководители и управленческие команды (CRM)',
        desc: 'Практические тренинги по методике Crew Resource Management (CRM) из гражданской авиации: чёткая коммуникация, распределение нагрузки и выверенные решения при дефиците времени.',
      },
    ],
    hoursTitle: 'Часы работы и прибытие',
    hoursVal: 'Вс–Чт 10:00–22:00 · Пт 09:00–17:00 · Сб 19:00–23:00',
    hoursDesc: 'Работаем по предварительной записи. Приходите за 5 минут до начала — брифинг в кабине уже входит в длительность сеанса.',
    ageTitle: 'Возраст и гости в кабине',
    ageVal: 'Пилотирование от 10 лет · до 2 гостей бесплатно',
    ageDesc: 'Участники 10–15 лет летают в сопровождении взрослого (18+). Онлайн-бронирование и оплата — с 18 лет.',
    locTitle: 'В центре Тель-Авива',
    locVal: 'ул. Гершона Шаца, 36, Тель-Авив-Яффо (район Монтефиоре)',
    locDesc: '4 минуты пешком от станции трамвая «Йегудит» (Красная линия) и 9 минут от ж/д станции «Ха-Шалом».',
    socialTitle: 'Хроника наших полётов',
    socialSubtitle: 'Кадры из кабины, посадки наших гостей, новые маршруты и живые будни тренажёра — на официальных страницах SimDream.',
    specsSummary: 'Техническое устройство кабины (для знатоков авиации)',
    specsVisualsTitle: 'Кабина и визуальная система',
    specsVisualsDesc:
      'Закрытая кабина Boeing 737 MAX в натуральную величину (1:1) на платформе подвижности 3DoF, с динамической сменой дня, сумерек и ночи и объёмным звуком.',
    specsControlsTitle: 'Штурвалы, РУДы и авионика',
    specsControlsDesc:
      'Механически связанные штурвальные колонки и педали, моторизованный блок РУД с автоматом тяги, панель режимов полёта MCP, два бортовых компьютера FMC/CDU и современные цифровые дисплеи.',
    specsNoticeTitle: 'База аэропортов и статус центра',
    specsNoticeDesc: `Более 24 000 аэропортов мира и моделирование погоды в реальном времени. Центр управляется компанией ${FACILITY_INFO.legalNameEn} (рег. № ${FACILITY_INFO.companyRegistrationNumber}) как несертифицированный авиатренажёрный и учебно-ознакомительный комплекс: сеансы не идут в зачёт официального налёта и не дают авиационных лицензий.`,
  },
  fr: {
    heroBadge: 'À PROPOS DE SIMDREAM ISRAËL • CENTRE DE SIMULATEUR DE VOL 1:1 TEL AVIV',
    heroTitle: 'Prenez les commandes d’un Boeing 737 MAX au cœur de Tel-Aviv',
    heroSubtitle:
      'Installé au cœur de Tel Aviv (36 rue Gershon Shatz), SimDream Israël ouvre les portes de son simulateur de vol à l’échelle 1:1 du plus célèbre avion de ligne au monde — le Boeing 737 MAX — au grand public, aux familles, aux passionnés et aux entreprises, accompagné par des pilotes professionnels.',
    ratingLabel: 'Session en simulateur de vol Boeing 737 MAX à l’échelle 1:1',
    minAgePillar: 'Âge minimum : 10 ans (aucune expérience requise)',
    locationPillar: '36 rue Gershon Shatz, Tel Aviv (à 4 min du tramway Yehudit)',
    stepsBadge: 'DÉROULEMENT DU VOL',
    stepsTitle: 'Du briefing initial jusqu’au poser des roues',
    stepsSubtitle:
      'Chaque session en simulateur est une mission sur mesure où vous pilotez le Boeing 737 MAX depuis le siège gauche du pilote breveté.',
    missionSteps: [
      {
        step: '01',
        title: 'Briefing Pilote instructeur breveté (Pré-vol)',
        desc: 'Prenez place dans le siège de gauche aux côtés de votre instructeur. Ensemble, choisissez vos aéroports, la météo et le profil de vol adapté.',
        badge: 'Accompagnement 1-sur-1',
      },
      {
        step: '02',
        title: 'Mise en poussée et décollage',
        desc: 'Poussez les manettes de gaz, maintenez l’axe de piste à travers la vue avant du cockpit et effectuez la rotation à la vitesse Vr.',
        badge: 'Contrôle direct en mains',
      },
      {
        step: '03',
        title: 'Approches spectaculaires dans le monde',
        desc: 'Atterrissez à Ben Gourion, Saint-Martin au ras de la plage, Innsbruck dans les Alpes ou New York — par grand soleil ou vent de travers.',
        badge: 'Plus de 24 000 aéroports',
      },
      {
        step: '04',
        title: 'Invités dans le cockpit et débriefing',
        desc: 'Jusqu’à 2 proches vous accompagnent gratuitement sur les sièges observateurs (jumpseats) du cockpit pour filmer et célébrer vos atterrissages.',
        badge: 'Jusqu’à 2 invités gratuits',
      },
    ],
    audienceBadge: 'POUR TOUS LES PUBLICS',
    audienceTitle: 'Adapté à tous les âges, objectifs et niveaux d’expérience',
    audienceProfiles: [
      {
        title: 'Découverte, familles et jeunes (dès 10 ans)',
        desc: 'Aucune expérience requise. L’instructeur adapte chaque étape. Idéal pour les 10 ans et plus (10-15 ans accompagnés d’un adulte) et anniversaires.',
      },
      {
        title: 'Passionnés d’aviation et élèves-pilotes',
        desc: 'Pratique des procédures SOP, approches ILS/RNAV, vent de travers et entraînement aux sélections en compagnie aérienne.',
      },
      {
        title: 'Apprivoiser la peur de l’avion (Fearless Flying)',
        desc: 'Séance bienveillante pour comprendre la météo, la mécanique du vol, les bruits de bord et les redondances de sécurité absolues.',
      },
      {
        title: 'Dirigeants et équipes (CRM Entreprise)',
        desc: 'Ateliers de leadership et décision sous stress inspirés du Crew Resource Management de l’aviation commerciale.',
      },
    ],
    hoursTitle: 'Horaires d’ouverture & Arrivée',
    hoursVal: 'Dim–Jeu 10:00–22:00 · Ven 09:00–17:00 · Sam 19:00–23:00',
    hoursDesc:
      'Merci d’arriver 5 minutes avant l’heure de votre vol. Le temps inclut le briefing en cockpit.',
    ageTitle: 'Âge & Accompagnateurs',
    ageVal: 'Accessible dès 10 ans • 2 observateurs gratuits',
    ageDesc:
      'Les jeunes de 10 à 15 ans doivent être accompagnés d’un adulte (18+). Réservation en ligne dès 18 ans.',
    locTitle: 'Emplacement Central Tel Aviv',
    locVal: '36 rue Gershon Shatz, Tel Aviv-Yafo',
    locDesc:
      'À 4 minutes à pied du tramway Yehudit (ligne rouge) et 9 minutes de la gare HaShalom.',
    socialTitle: 'Suivez le prochain vol',
    socialSubtitle:
      'Découvrez des moments dans le cockpit, les atterrissages de nos clients, les coulisses et les nouvelles missions sur nos canaux officiels.',
    specsSummary: 'Spécifications techniques du simulateur (note informative)',
    specsVisualsTitle: 'Système visuel & Cabine',
    specsVisualsDesc:
      'Cabine fermée échelle 1:1 de Boeing 737 montée sur une plateforme de mouvement 3DoF, avec conditions jour/nuit dynamiques et environnement sonore réaliste.',
    specsControlsTitle: 'Commandes de vol & Avionique',
    specsControlsDesc:
      'Colonnes de commandes et palonniers couplés mécaniquement, manettes motorisées, MCP, deux ordinateurs de vol FMS et instruments digitaux.',
    specsNoticeTitle: 'Base mondiale & Mention légale',
    specsNoticeDesc: `Plus de 24 000 aéroports avec météo temps réel. Exploité par ${FACILITY_INFO.legalNameEn} (N° d’enregistrement ${FACILITY_INFO.companyRegistrationNumber}) à titre de loisir et d’entraînement.`,
  },
  ar: {
    heroBadge: 'عن مركز سيم دريم إسرائيل • مركز محاكي الطيران 1:1 في تل أبيب',
    heroTitle: 'تولَّ قيادة قمرة Boeing 737 MAX في قلب تل أبيب',
    heroSubtitle:
      'تأسس مركز SimDream في شارع غيرشون شاتس 36 بتل أبيب ليفتح أبواب محاكي الطيران بمقياس 1:1 لأشهر طائرة ركاب في العالم — بوينغ 737 MAX — أمام الجميع: العائلات، والشباب، وعشاق الطيران وفرق الشركات برفقة طيارين ومدربين محترفين.',
    ratingLabel: 'جلسة في محاكي طيران بوينغ 737 MAX بمقياس 1:1',
    minAgePillar: 'الحد الأدنى للعمر: 10+ (لا تشترط أي خبرة مسبقة)',
    locationPillar: 'غيرشون شاتس 36، تل أبيب (4 دقائق من القطار الخفيف يهوديت)',
    stepsBadge: 'مراحل رحلتك في القمرة',
    stepsTitle: 'من الموجز الإرشادي وحتى لمس عجلات الطائرة للمدرج',
    stepsSubtitle:
      'كل جلسة في المحاكي مصممة كمهمة عملية شخصية حيث تقود بوينغ 737 MAX بنفسك من مقعد القبطان.',
    missionSteps: [
      {
        step: '01',
        title: 'موجز إرشادي شخصي من القبطان (Pre-Flight)',
        desc: 'اجلس في مقعد القبطان (المقعد الأيسر) إلى جانب مدرب الطيران. حددا معاً مطارات الإقلاع والوصول وأحوال الطقس بما يناسب رغبتك.',
        badge: 'تدريب فردي 1-على-1',
      },
      {
        step: '02',
        title: 'تطبيق قوة الدفع والإقلاع',
        desc: 'ادفع أذرع الدفع للأمام، وحافظ على مسار منتصف المدرج من خلال الرؤية الأمامية للقمرة، واسحب المقود للإقلاع.',
        badge: 'تحكم كامل بين يديك',
      },
      {
        step: '03',
        title: 'الهبوط في أشهر مطارات العالم وتحديات الطقس',
        desc: 'اهبط في مطار بن غوريون، أو سانت مارتن فوق الشاطئ، أو إنسبروك بين جبال الألب، أو نيويورك — في أجواء مشمسة أو رياح عاصفة.',
        badge: 'أكثر من 24,000 مطار',
      },
      {
        step: '04',
        title: 'ضيوف في مقاعد المراقب وتحليل ختامي للرحلة',
        desc: 'اصطحب ما يصل إلى مرافقين اثنين داخل القمرة مجاناً لمشاركتك المتعة والتقاط الصور والفيديوهات، مع تقييم نهائي لأدائك.',
        badge: 'حتى مرافقين اثنين مجاناً',
      },
    ],
    audienceBadge: 'لمن تناسب هذه التجربة؟',
    audienceTitle: 'مصممة خصيصاً لكل فئة عمرية وهدف ومستوى خبرة',
    audienceProfiles: [
      {
        title: 'المبتدئون والعائلات واليافعون (من عمر 10+)',
        desc: 'لا تشترط أي خبرة سابقة. يرافقك المدرب خطوة بخطوة. مناسبة للأطفال من عمر 10 سنوات فما فوق والمناسبات والهدايا الخاصة.',
      },
      {
        title: 'هواة الطيران وطلاب الطيران المتدربون',
        desc: 'ممارسة إجراءات شركات الطيران SOP، اقترابات ILS وRNAV، الهبوط في الرياح الجانبية والتحضير لمقابلات التقييم في الشركات.',
      },
      {
        title: 'التغلب على الخوف من الطيران (Fearless Flying)',
        desc: 'جلسة هادئة ومطمئنة لفهم المطبات الجوية وفيزياء الطيران وأصوات الطائرة وأنظمة الأمان والنسخ الاحتياطية المتعددة.',
      },
      {
        title: 'فرق الإدارة والشركات (ورش عمل CRM)',
        desc: 'ورش عمل عملية لتطوير القيادة واتخاذ القرارات تحت الضغط مستوحاة من منهجية إدارة موارد الطاقم (CRM) في الطيران المدني.',
      },
    ],
    hoursTitle: 'أوقات العمل والوصول',
    hoursVal: 'الأحد–الخميس 10:00–22:00 · الجمعة 09:00–17:00 · السبت 19:00–23:00',
    hoursDesc: 'يرجى الوصول قبل 5 دقائق من الموعد المحدد. تشمل مدة الجلسة الموجز الإرشادي في القمرة.',
    ageTitle: 'سياسة العمر والمرافقين',
    ageVal: 'الطيران من عمر 10+ • حتى مرافقين اثنين مجاناً',
    ageDesc: 'المشاركون بين 10 و15 عاماً برفقة شخص بالغ (18+). الحجز عبر الموقع من عمر 18 وما فوق.',
    locTitle: 'موقع استراتيجي في تل أبيب',
    locVal: 'شارع غيرشون شاتس 36، تل أبيب-يافا',
    locDesc: '4 دقائق سيراً على الأقدام من محطة القطار الخفيف يهوديت و9 دقائق من محطة قطار هشالوم.',
    socialTitle: 'تابعوا الرحلة القادمة',
    socialSubtitle: 'شاهدوا لحظات من قمرة القيادة وهبوط الضيوف والتحديثات من وراء الكواليس ومهام الطيران الجديدة عبر قنواتنا الرسمية.',
    specsSummary: 'المواصفات الفنية لجهاز المحاكاة (ملاحظة فنية)',
    specsVisualsTitle: 'نظام العرض البانورامي والقمرة',
    specsVisualsDesc:
      'قمرة قيادة بوينغ 737 مغلقة بمقياس 1:1 مثبتة على منصة حركة 3DoF، مع ظروف إضاءة ديناميكية وتأثيرات صوتية واقعية.',
    specsControlsTitle: 'أدوات التحكم وإلكترونيات الطيران',
    specsControlsDesc:
      'مقاود تحكم ودواسات توجيه مقترنة ميكانيكياً، أذرع دفع آلية، لوحة تحكم بالطيار الآلي MCP، جهازا FMS/CDU، وشاشات عرض رقمية.',
    specsNoticeTitle: 'قاعدة المطارات والإشعار التنظيمي',
    specsNoticeDesc: `أكثر من 24,000 مطار حول العالم مع محاكاة الطقس الحية. يُدار بواسطة ${FACILITY_INFO.legalNameEn} (رقم التسجيل ${FACILITY_INFO.companyRegistrationNumber}) كمنشأة ترفيهية وتدريبية متطورة.`,
  },
  es: {
    heroBadge: 'SOBRE SIMDREAM ISRAEL • CENTRO DE SIMULADOR DE VUELO 1:1 EN TEL AVIV',
    heroTitle: 'Al mando de un Boeing 737 MAX en el corazón de Tel Aviv',
    heroSubtitle:
      'Fundado en el centro de Tel Aviv (Gershon Shatz 36), SimDream Israel abre las puertas del simulador de vuelo a escala 1:1 del avión comercial más emblemático del mundo —el Boeing 737 MAX— a principiantes, familias, apasionados de la aviación y equipos directivos con acompañamiento individual 1 a 1 de pilotos comerciales.',
    ratingLabel: 'Sesión en simulador de vuelo Boeing 737 MAX a escala 1:1',
    minAgePillar: 'Edad mínima: 10+ (Sin experiencia previa)',
    locationPillar: 'Gershon Shatz 36, Tel Aviv (a 4 min del tren ligero Yehudit)',
    stepsBadge: 'CÓMO FUNCIONA TU SESIÓN',
    stepsTitle: 'Del briefing previo al vuelo hasta la toma en pista',
    stepsSubtitle:
      'Cada sesión en el simulador es una misión práctica y personalizada en la que pilotas el Boeing 737 MAX desde el asiento del comandante.',
    missionSteps: [
      {
        step: '01',
        title: 'Briefing personal de comandante (Pre-Flight)',
        desc: 'Toma asiento a la izquierda (puesto del comandante) junto a tu instructor, piloto comercial. Juntos elegís los aeropuertos de salida y llegada, la hora del día, la meteorología y el plan de vuelo adaptado a tus objetivos.',
        badge: 'Guía 1 a 1 con piloto',
      },
      {
        step: '02',
        title: 'Potencia de despegue y carrera en pista',
        desc: 'Avanza las dobles palancas de empuje, mantén el eje de pista a través de la vista panorámica frontal, rota a la velocidad V y asciende bajo control manual completo.',
        badge: 'Control real de vuelo',
      },
      {
        step: '03',
        title: 'Aproximaciones míticas y retos meteorológicos',
        desc: 'Vuela aproximaciones icónicas a Ben Gurión (TLV), Maho Beach en San Martín, los Alpes en Innsbruck, Madeira, JFK o Hong Kong Kai Tak, con cielo despejado, atardecer o vientos cruzados exigentes.',
        badge: 'Más de 24.000 aeropuertos',
      },
      {
        step: '04',
        title: 'Invitados en cabina y debriefing posterior',
        desc: 'Trae gratis hasta 2 familiares o amigos en los asientos de observador de la cabina para compartir la emoción, hacer fotos y vídeos y celebrar tu aterrizaje.',
        badge: 'Hasta 2 invitados gratis',
      },
    ],
    audienceBadge: 'DISEÑADO PARA CADA PILOTO',
    audienceTitle: 'Adaptado a tu nivel de experiencia y tus metas',
    audienceProfiles: [
      {
        title: 'Principiantes, familias y jóvenes (10+ años)',
        desc: 'No hace falta ninguna experiencia previa. Tu instructor adapta cada fase a tu ritmo. Ideal desde los 10 años (de 10 a 15 años acompañados por un adulto), cumpleaños, Bar/Bat Mitzvá y regalos memorables.',
      },
      {
        title: 'Entusiastas de la aviación y alumnos piloto',
        desc: 'Practica procedimientos reales de aerolínea, aproximaciones instrumentales ILS y RNAV, aterrizajes con viento cruzado y preparación para evaluaciones de simulador en una auténtica cabina 1:1.',
      },
      {
        title: 'Superación del miedo a volar (Vuelo sin miedo)',
        desc: 'Desmitifica las turbulencias, los sonidos del avión y los sistemas redundantes de seguridad en una sesión serena y cercana guiada por un piloto experimentado que te cede los mandos.',
      },
      {
        title: 'Dirección ejecutiva y equipos corporativos CRM',
        desc: 'Talleres dinámicos de Crew Resource Management (CRM) que trasladan la comunicación en cabina, la delegación de cargas de trabajo y la toma de decisiones en crisis al liderazgo empresarial.',
      },
    ],
    hoursTitle: 'Horario y llegada',
    hoursVal: 'Dom–Jue 10:00–22:00 · Vie 09:00–17:00 · Sáb 19:00–23:00',
    hoursDesc:
      'Por favor, llega 5 minutos antes de tu horario reservado. La duración de la sesión incluye el briefing en cabina.',
    ageTitle: 'Política de edad y acompañantes',
    ageVal: 'Vuela desde los 10 años • Hasta 2 invitados gratis en cabina',
    ageDesc:
      'Los pilotos de 10 a 15 años deben acudir acompañados por un adulto (18+). La reserva en línea requiere ser mayor de 18 años.',
    locTitle: 'Ubicación céntrica en Tel Aviv',
    locVal: 'Gershon Shatz St 36, Tel Aviv-Yafo',
    locDesc:
      'A 4 minutos a pie de la estación Yehudit del tren ligero (Línea Roja) y a 9 minutos a pie de la estación de tren HaShalom.',
    socialTitle: 'Sigue el próximo vuelo',
    socialSubtitle:
      'Descubre momentos en cabina, aterrizajes de clientes, novedades entre bastidores y nuevas misiones en nuestros canales oficiales.',
    specsSummary:
      'Especificaciones técnicas y entorno del simulador (Nota técnica opcional)',
    specsVisualsTitle: 'Entorno visual y de cabina',
    specsVisualsDesc:
      'Estructura cerrada de cabina Boeing 737 a escala 1:1 montada sobre una plataforma de movimiento 3DoF, con condiciones dinámicas de día, atardecer y noche y audio espacial de cabina.',
    specsControlsTitle: 'Mandos de vuelo y aviónica',
    specsControlsDesc:
      'Dobles columnas de control y pedales de timón enlazados mecánicamente, palancas de empuje motorizadas, panel de control de modo (MCP), dobles computadoras de gestión de vuelo y pantallas digitales.',
    specsNoticeTitle: 'Escenarios globales y aviso del centro',
    specsNoticeDesc: `Más de 24.000 aeropuertos mundiales con síntesis meteorológica en tiempo real. Operado por ${FACILITY_INFO.legalNameEn} (Reg. N.º ${FACILITY_INFO.companyRegistrationNumber}) estrictamente como centro experiencial y de entretenimiento.`,
  },
  de: {
    heroBadge: 'ÜBER SIMDREAM ISRAEL • 1:1-FLUGSIMULATOR-ZENTRUM TEL AVIV',
    heroTitle: 'Am Steuer einer 1:1 Boeing 737 MAX im Herzen von Tel Aviv',
    heroSubtitle:
      'Gegründet im Zentrum von Tel Aviv (Gershon Shatz 36), öffnet SimDream Israel die Cockpittür seines 1:1-Flugsimulators des weltweit bekanntesten Verkehrsflugzeugs – der Boeing 737 MAX – für Erstflieger, Familien, Luftfahrtfans und Führungsteams unter persönlicher 1-zu-1-Begleitung durch lizenzierten Piloten.',
    ratingLabel: '1:1-Flugsimulator-Session in der Boeing 737 MAX',
    minAgePillar: 'Mindestalter: 10+ (Keine Vorkenntnisse nötig)',
    locationPillar: 'Gershon Shatz 36, Tel Aviv (4 Min. von der Stadtbahn Yehudit)',
    stepsBadge: 'SO LÄUFT IHRE SESSION AB',
    stepsTitle: 'Vom Pre-Flight-Briefing bis zum Touchdown',
    stepsSubtitle:
      'Jede Flugsimulator-Session ist eine persönliche, aktive Mission, bei der Sie die Boeing 737 MAX selbst vom Kapitänssitz aus steuern.',
    missionSteps: [
      {
        step: '01',
        title: 'Persönliches Kapitäns-Briefing (Pre-Flight)',
        desc: 'Nehmen Sie auf dem linken Sitz (Kapitänsplatz) neben Ihrem persönlichen lizenzierten Piloten Platz. Gemeinsam wählen Sie Start- und Zielflughafen, Tageszeit, Wetterbedingungen und Ihren individuellen Flugplan.',
        badge: '1-zu-1-Pilotenbegleitung',
      },
      {
        step: '02',
        title: 'Schub setzen & Startlauf',
        desc: 'Schieben Sie beide Schubhebel nach vorn, halten Sie die Pistenmittellinie im Blickfeld, rotieren Sie bei V-Speed und steigen Sie unter voller manueller Kontrolle.',
        badge: 'Aktives Steuern von Hand',
      },
      {
        step: '03',
        title: 'Legendäre Anflüge & Wetter-Herausforderungen',
        desc: 'Fliegen Sie packende Anflüge auf Ben Gurion (TLV), St. Maarten Maho Beach, die Alpen in Innsbruck, Madeira, JFK oder Hongkong Kai Tak – bei klarem Himmel, Sonnenuntergang oder starkem Seitenwind.',
        badge: '24.000+ Flughäfen weltweit',
      },
      {
        step: '04',
        title: 'Cockpit-Jumpseat-Gäste & Debriefing',
        desc: 'Bringen Sie bis zu 2 Familienmitglieder oder Freunde kostenlos auf die Cockpit-Beobachtersitze mit, um die Begeisterung zu teilen, Fotos und Videos aufzunehmen und Ihre Landung zu feiern.',
        badge: 'Bis zu 2 Gäste kostenlos',
      },
    ],
    audienceBadge: 'FÜR JEDEN FLIEGER KONZIPIERT',
    audienceTitle: 'Abgestimmt auf Ihre Erfahrung und Ihre Ziele',
    audienceProfiles: [
      {
        title: 'Erstflieger, Familien & Jugendliche (ab 10 Jahren)',
        desc: 'Keine Vorkenntnisse nötig. Ihr Instruktor passt jeden Moment an Ihr Tempo an. Ideal ab 10 Jahren (10–15 Jahre in Begleitung eines Erwachsenen), für Geburtstage, Bar/Bat Mizwa und besondere Geschenke.',
      },
      {
        title: 'Luftfahrtfans & Flugschüler',
        desc: 'Trainieren Sie echte Airline-Flows, ILS- & RNAV-Instrumentenanflüge, anspruchsvolle Seitenwindlandungen und Airline-Simulator-Assessments in einem authentischen 1:1-Flugdeck.',
      },
      {
        title: 'Hilfe bei Flugangst (Entspannt fliegen)',
        desc: 'Entzaubern Sie Turbulenzen, Flugzeuggeräusche und redundante Sicherheitssysteme in einer ruhigen, unterstützenden Session mit einem erfahrenen Piloten, der Ihnen die Kontrolle gibt.',
      },
      {
        title: 'Führungskräfte & Business-CRM-Teams',
        desc: 'Praxisnahe Crew-Resource-Management-(CRM)-Workshops, die Cockpit-Kommunikation, Aufgabenverteilung und Krisenentscheidungen auf Unternehmensführung übertragen.',
      },
    ],
    hoursTitle: 'Öffnungszeiten & Ankunft',
    hoursVal: 'So–Do 10:00–22:00 · Fr 09:00–17:00 · Sa 19:00–23:00',
    hoursDesc:
      'Bitte erscheinen Sie 5 Minuten vor Ihrem gebuchten Termin. Die Sessiondauer umfasst Ihr Cockpit-Briefing.',
    ageTitle: 'Altersregelung & Begleitung',
    ageVal: 'Fliegen ab 10 Jahren • Bis zu 2 kostenlose Cockpit-Gäste',
    ageDesc:
      'Piloten von 10–15 Jahren benötigen eine erwachsene Begleitperson (18+). Online-Buchung ab 18 Jahren.',
    locTitle: 'Zentrale Lage in Tel Aviv',
    locVal: 'Gershon Shatz St 36, Tel Aviv-Yafo',
    locDesc:
      '4 Gehminuten von der Stadtbahn-Station Yehudit (Rote Linie) & 9 Gehminuten vom Bahnhof HaShalom.',
    socialTitle: 'Begleiten Sie den nächsten Flug',
    socialSubtitle:
      'Entdecken Sie Cockpit-Momente, Kundenlandungen, Blicke hinter die Kulissen und neue Flugmissionen auf unseren offiziellen Kanälen.',
    specsSummary:
      'Detaillierte Simulator-Spezifikationen & Umgebungsübersicht (Optionaler technischer Hinweis)',
    specsVisualsTitle: 'Sichtsystem & Kabinenumgebung',
    specsVisualsDesc:
      'Geschlossenes Boeing 737 Flugdeck im Maßstab 1:1 auf einer 3DoF-Bewegungsplattform, mit dynamischen Tag-, Dämmerungs- und Nachtbedingungen sowie räumlichem Cockpit-Audio.',
    specsControlsTitle: 'Steuerung & Avionik',
    specsControlsDesc:
      'Mechanisch gekoppelte Steuersäulen und Seitenruderpedale, motorisierte Schubhebel, Mode Control Panel, duale Flight Management Computer und digitale Flugdisplays.',
    specsNoticeTitle: 'Weltweite Szenerie & Betriebshinweis',
    specsNoticeDesc: `Über 24.000 Flughäfen weltweit mit Echtzeit-Wettersynthese. Betrieben von ${FACILITY_INFO.legalNameEn} (Reg.-Nr. ${FACILITY_INFO.companyRegistrationNumber}) ausschließlich als Erlebnis- und Trainingsanlage.`,
  },
};
