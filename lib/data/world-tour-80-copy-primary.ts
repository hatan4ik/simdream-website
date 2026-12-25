import type { WorldTour80NamespaceCopy } from './world-tour-80-meta';

export const WORLD_TOUR_80_COPY_PRIMARY: Readonly<Record<'he' | 'en' | 'ru', WorldTour80NamespaceCopy>> = {
  en: {
    badge: 'CHIEF PILOT FLAGSHIP EXPEDITION',
    title: 'Around the World in 80 Days — Boeing 737 MAX 8',
    subtitle:
      'Ten real-range Boeing 737 MAX 8 legs flying eastbound across the globe. Choose Phileas Fogg’s classic Northern Hemisphere loop or our Southern Hemisphere odyssey across Africa, Oceania and South America.',
    telemetryAircraft: '737 MAX 8 · 3,550 NM Range',
    telemetryLegs: '10 Legs · Eastbound',
    telemetryDateLine: '180° Date Line · +1 Day',
    legPrefix: 'Leg',
    nmUnit: 'NM',
    totalLabel: 'Total Loop',
    tags: {
      'date-line': '180° Date Line',
      'etops-180': 'ETOPS-180',
      'short-field': 'SFP 1,323 m',
      'rnp-ar': 'RNP-AR Valley',
      cat3: 'CAT III Autoland',
      classic: 'Signature Leg',
    },
    hemispheres: {
      northern: {
        tabLabel: 'Northern Hemisphere · Jules Verne Classic',
        subtitle:
          'Follow Phileas Fogg eastbound from London Heathrow back to London Heathrow — every leg inside a real 737 MAX 8 fuel envelope.',
        legs: [
          { routeName: 'London → Cairo', brief: 'Depart Heathrow eastbound across Europe and the Mediterranean toward the Nile Delta and Giza.' },
          { routeName: 'Cairo → Mumbai', brief: 'Red Sea and Arabian Sea cruise into monsoon coastal clouds and busy Mumbai vectors.' },
          { routeName: 'Mumbai → Kolkata', brief: 'Subcontinental crossing across central India into humid Hooghly River low visibility.' },
          { routeName: 'Kolkata → Hong Kong Kai Tak', brief: 'Southeast Asia leg finishing with the legendary IGS 13 Checkerboard 47-degree right turn.' },
          { routeName: 'Hong Kong → Tokyo Haneda', brief: 'East China Sea climb to a crisp Tokyo Bay twilight arrival past Mount Fuji.' },
          { routeName: 'Tokyo → Honolulu', brief: 'Peak ETOPS-180 Pacific leg with Midway alternate — cross the 180° Date Line eastbound and gain a full day.' },
          { routeName: 'Honolulu → San Francisco', brief: 'Golden Gate bridge flyby and closely spaced parallel coastal approaches into SFO.' },
          { routeName: 'San Francisco → New York JFK', brief: 'Coast-to-coast jet stream cruise across the Rockies into the iconic Parkway Visual 13L.' },
          { routeName: 'New York → Cork, Ireland', brief: 'Eastbound North Atlantic ETOPS-180 crossing riding winter tailwinds into the Emerald Isle.' },
          { routeName: 'Cork → London Heathrow', brief: 'Short victory dash into London fog — close the 360-degree wager with a precision CAT III autoland.' },
        ],
      },
      southern: {
        tabLabel: 'Southern Hemisphere · Africa & South America',
        subtitle:
          'Circle the Southern Hemisphere eastbound across Africa, the Roaring Forties, New Zealand, the South Pacific, Patagonia, Rio and St. Helena.',
        homeBaseNote:
          'Israeli home-base option: start or finish your Southern Hemisphere logbook with a Tel Aviv (LLBG) → Nairobi (HKJK) prologue leg.',
        legs: [
          { routeName: 'Cape Town → Kilimanjaro', brief: 'Climb past Table Mountain over Victoria Falls into the snow-capped 19,341-ft flank of Mount Kilimanjaro.' },
          { routeName: 'Kilimanjaro → Mauritius', brief: 'Track east past Zanzibar and Madagascar onto a coral-reef approach in steady trade winds.' },
          { routeName: 'Mauritius → Perth', brief: 'Our flagship Southern Indian Ocean ETOPS-180 crossing riding Roaring Forties tailwinds.' },
          { routeName: 'Perth → Queenstown', brief: 'Cross the Australian Outback and Tasman Sea, then thread New Zealand’s glacial valley on an RNP-AR curved approach.' },
          { routeName: 'Queenstown → Tahiti', brief: 'Cross the 180° International Date Line eastbound into French Polynesia and bank an extra calendar day.' },
          { routeName: 'Tahiti → Easter Island', brief: 'Point-of-no-return ocean briefing into Mataveri — the single loneliest commercial runway on Earth.' },
          { routeName: 'Easter Island → Ushuaia', brief: 'South America landfall at 54°50′S along the icy Beagle Channel with Patagonian katabatic crosswinds.' },
          { routeName: 'Ushuaia → Rio de Janeiro', brief: 'Fly north to Santos Dumont’s 1,323 m bayfront runway right beside Sugarloaf Mountain and Christ the Redeemer.' },
          { routeName: 'Rio de Janeiro → St. Helena', brief: 'Heavy Galeão departure across the South Atlantic to a 1,000-ft volcanic cliff famous for rotor windshear.' },
          { routeName: 'St. Helena → Cape Town', brief: 'Golden-hour homecoming past Robben Island and Table Mountain to seal the Southern Hemisphere loop.' },
        ],
      },
    },
    packagesTitle: 'Three Ways to Fly the 80-Day World Tour',
    packagesSubtitle:
      'Pick a dedicated 10-leg World Tour track, compress the highlights into a 120-minute single session, or fly the exact same 10-leg sequence inside any existing Flight Track.',
    dedicated60Badge: 'Dedicated 10-Leg Tour · 1 Leg / Visit',
    dedicated90Badge: 'Flagship 10-Leg Tour · 1–2 Pilots',
    dedicated90CoPilotNote: 'Share the Captain’s seat between 2 pilots — ₪2,975 each for 15 hours of cockpit time.',
    express120Badge: 'Single-Session Express · 120 min',
    express120Title: '80 Days Express · Grand Odyssey (120m)',
    express120Desc:
      'Short on visits? Fly 4–5 signature legs of either hemisphere back-to-back in one 2-hour cockpit session with instant repositioning between continents.',
    express120Cta: 'Book 120m Express',
    startTourCta: 'Start World Tour',
    existingTrackTitle: 'Already flying a 5- or 10-session Flight Track?',
    existingTrackDesc:
      'You can fly either 10-leg hemisphere at zero extra fee on your existing 10×60 or 10×90 track (1 leg per visit) — or fly 2 compressed legs per visit on our 5×60 and 5×90 tracks.',
    fundraisingBadge: 'FLIGHT FOR A CAUSE · CHARITY RELAY',
    fundraisingTitle: 'Turn the 80-Day Route Into a Fundraising Campaign',
    fundraisingSubtitle:
      'Nonprofits, corporate teams and community leaders can use our 10-leg global route to rally donors, sponsor legs and stream live cockpit challenges.',
    fundraisingFormats: [
      {
        title: '10-Leg Charity Relay',
        tag: 'Corporate & Community Sponsors',
        description:
          'Each company or donor sponsors one of the 10 world legs, flies their leg (or gifts it), and appears on the live route progress board.',
      },
      {
        title: 'Live-Streamed Sim Marathon',
        tag: '24h / 48h Interactive Broadcast',
        description:
          'Captains and guest flyers complete all 10 legs live while viewers donate to trigger real-time weather, crosswind or night-storm challenges.',
      },
      {
        title: 'Gift-a-Leg Impact Flights',
        tag: 'Veterans & Youth (10+)',
        description:
          'Donors fund Captain-for-a-Day legs for wounded veterans, bereaved families or young aviators aged 10+ with two free family jumpseats.',
      },
    ],
    fundraisingComplianceNote:
      'For tax-deductible receipts in Israel, campaigns partner directly with a registered Section 46 nonprofit (Amuta) so donor payments go straight to the charity. Simulator flights are educational experiences, not logged hours or clinical therapy.',
    fundraisingCta: 'Plan a Charity Flight Campaign',
    fundraisingContactPrefill:
      'Hi SimDream Dispatch, we would like to plan a charity fundraising campaign using the Around the World in 80 Days route (10-Leg Relay / Live Marathon / Gift-a-Leg). Please share the sponsor sheet and available dates.',
  },
  he: {
    badge: 'מסע הדגל של הטייס הראשי',
    title: 'מסביב לעולם ב-80 יום — Boeing 737 MAX 8',
    subtitle:
      'עשרה מקטעי טיסה בטווח אמיתי של Boeing 737 MAX 8 מזרחה סביב כדור הארץ. בחרו את המסלול הצפוני הקלאסי של פיליאס פוג או את ההקפה הדרומית דרך אפריקה, אוקיאניה ודרום אמריקה.',
    telemetryAircraft: '737 MAX 8 · טווח 3,550 NM',
    telemetryLegs: '10 מקטעים · מזרחה',
    telemetryDateLine: 'קו התאריך 180° · +1 יום',
    legPrefix: 'מקטע',
    nmUnit: 'NM',
    totalLabel: 'סה״כ הקפה',
    tags: {
      'date-line': 'קו התאריך 180°',
      'etops-180': 'ETOPS-180',
      'short-field': 'SFP 1,323 מ׳',
      'rnp-ar': 'גישת עמק RNP-AR',
      cat3: 'CAT III אוטולנד',
      classic: 'מקטע דגל',
    },
    hemispheres: {
      northern: {
        tabLabel: 'חצי הכדור הצפוני · קלאסיקת ז׳ול ורן',
        subtitle:
          'בעקבות פיליאס פוג מזרחה מלונדון הית׳רו ובחזרה להית׳רו — כל מקטע בתוך מעטפת הדלק האמיתית של 737 MAX 8.',
        legs: [
          { routeName: 'לונדון ← קהיר', brief: 'המראה מהית׳רו מזרחה מעל אירופה והים התיכון אל דלתת הנילוס וגישה מול הפירמידות.' },
          { routeName: 'קהיר ← מומבאי', brief: 'שיוט מעל הים האדום והים הערבי אל עננות מונסון ווקטורים צפופים במומבאי.' },
          { routeName: 'מומבאי ← קולקטה', brief: 'חציית תת-היבשת ההודית אל ראות נמוכה ולחות כבדה לאורך נהר ההוגלי.' },
          { routeName: 'קולקטה ← הונג קונג קאי טאק', brief: 'סיום בגישת ה-IGS 13 האגדית עם פניית ה-47 מעלות מול לוח השחמט.' },
          { routeName: 'הונג קונג ← טוקיו האנדה', brief: 'שיוט מעל ים סין המזרחי לגישת דמדומים במפרץ טוקיו לצד הר פוג׳י.' },
          { routeName: 'טוקיו ← הונולולו', brief: 'מקטע ETOPS-180 ארוך עם שדה חלופי מידוויי — חוצים את קו התאריך ב-180° מזרחה ומרוויחים יום שלם.' },
          { routeName: 'הונולולו ← סן פרנסיסקו', brief: 'חליפה מעל גשר שער הזהב וגישה מקבילה צמודה למסלולי המפרץ.' },
          { routeName: 'סן פרנסיסקו ← ניו יורק JFK', brief: 'חציית יבשת בזרם הסילון מעל הרי הרוקי אל גישת ה-Parkway Visual למסלול 13L.' },
          { routeName: 'ניו יורק ← קורק, אירלנד', brief: 'חצייה טרנס-אטלנטית מזרחה ב-ETOPS-180 עם רוחות גב חורפיות לאירלנד.' },
          { routeName: 'קורק ← לונדון הית׳רו', brief: 'מקטע הניצחון לתוך הערפל הלונדוני — סגירת ההימור בנחיתת CAT III מדויקת.' },
        ],
      },
      southern: {
        tabLabel: 'חצי הכדור הדרומי · אפריקה ודרום אמריקה',
        subtitle:
          'הקפה מזרחית של חצי הכדור הדרומי דרך אפריקה, האוקיינוס ההודי, ניו זילנד, איי הפסיפיק, פטגוניה, ריו וסנט הלנה.',
        homeBaseNote:
          'אופציית בסיס ישראלי: ניתן לפתוח או לסיים את יומן ההקפה הדרומית במקטע פתיחה מנתב״ג (LLBG) ← ניירובי (HKJK).',
        legs: [
          { routeName: 'קייפטאון ← קילימנג׳רו', brief: 'טיפוס ליד הר השולחן מעל מפלי ויקטוריה אל מורדות הר קילימנג׳רו המושלג בגובה 19,341 רגל.' },
          { routeName: 'קילימנג׳רו ← מאוריציוס', brief: 'נתיב מזרחה מעל זנזיבר ומדגסקר אל גישה מעל שוניות אלמוגים ברוחות סחר.' },
          { routeName: 'מאוריציוס ← פרת׳', brief: 'מקטע הדגל ב-ETOPS-180 מעל האוקיינוס ההודי הדרומי על גבי רוחות הסילון הדרומיות.' },
          { routeName: 'פרת׳ ← קווינסטאון', brief: 'חציית אוסטרליה וים טסמן אל גישת RNP-AR מעוקלת בתוך עמק האלפים הדרומיים.' },
          { routeName: 'קווינסטאון ← טהיטי', brief: 'חציית קו התאריך ב-180° מזרחה לפולינזיה הצרפתית ורווח של יממה בשעון המסע.' },
          { routeName: 'טהיטי ← אי הפסחא', brief: 'תדריך נקודת אל-חזור אל מסלול מאטאברי — שדה התעופה המסחרי המבודד בעולם.' },
          { routeName: 'אי הפסחא ← אושואיה', brief: 'כניסה לדרום אמריקה בקו רוחב 54°50′S לאורך תעלת ביגל ברוחות קטבטיות עזות.' },
          { routeName: 'אושואיה ← ריו דה ז׳ניירו', brief: 'גישה למסלול הקצר של סנטוס דומונט (1,323 מ׳) צמוד להר הסוכר ולפסל ישו הגואל.' },
          { routeName: 'ריו דה ז׳ניירו ← סנט הלנה', brief: 'המראה כבדה מגאליאו חוצת אטלנטי אל צוק געשי בגובה 1,000 רגל וגזירת רוח מפורסמת.' },
          { routeName: 'סנט הלנה ← קייפטאון', brief: 'טיסת סיום בשעת הזהב ליד רובן איילנד והר השולחן לסגירת מעגל 360° בדרום.' },
        ],
      },
    },
    packagesTitle: 'שלוש דרכים לטוס את מסביב לעולם ב-80 יום',
    packagesSubtitle:
      'בחרו מסלול ייעודי בן 10 מקטעים, חוו את רגעי השיא במפגש אקספרס אחד של 120 דקות, או שלבו את המסלול בתוך מסלולי הטיסה הקיימים.',
    dedicated60Badge: 'מסלול ייעודי ל-10 מקטעים · מקטע למפגש',
    dedicated90Badge: 'מסלול הדגל ל-10 מקטעים · 1–2 טייסים',
    dedicated90CoPilotNote: 'ניתן לחלוק את מושב הקברניט בין 2 טייסים — ₪2,975 לאדם עבור 15 שעות בתא הטייס.',
    express120Badge: 'אקספרס במפגש אחד · 120 דקות',
    express120Title: 'אקספרס 80 יום · האודיסאה הגדולה (120 דק׳)',
    express120Desc:
      'רוצים טעימה מרוכזת? טוסו 4–5 מקטעי שיא משני חצאי הכדור ברצף במפגש אחד בן שעתיים עם העברה מיידית בין יבשות.',
    express120Cta: 'להזמנת אקספרס 120 דק׳',
    startTourCta: 'להתחלת המסע העולמי',
    existingTrackTitle: 'כבר טסים במסלול של 5 או 10 טיסות?',
    existingTrackDesc:
      'ניתן לטוס כל אחת מההקפות ללא עלות נוספת במסגרת מסלולי 10×60 ו-10×90 הקיימים (מקטע אחד בכל מפגש), או 2 מקטעים מקוצרים בכל מפגש במסלולי 5×60 ו-5×90.',
    fundraisingBadge: 'טסים למען מטרה · מרוץ שליחים להתרמה',
    fundraisingTitle: 'הפכו את מסלול 80 הימים לקמפיין גיוס תרומות',
    fundraisingSubtitle:
      'עמותות, חברות וקהילות יכולות להשתמש ב-10 מקטעי ההקפה לגיוס תורמים, חסויות למקטעים ושידורים חיים מהקוקפיט.',
    fundraisingFormats: [
      {
        title: 'מרוץ שליחים בן 10 מקטעים',
        tag: 'חסויות עסקיות וקהילתיות',
        description:
          'כל חברה או תורם מאמצים מקטע אחד מתוך 10, טסים בו (או מעניקים אותו במתנה) ומופיעים על לוח ההתקדמות העולמי.',
      },
      {
        title: 'מרתון סימולטור בשידור חי',
        tag: 'שידור אינטראקטיבי ל-24 / 48 שעות',
        description:
          'קברניטים ואורחים טסים את כל 10 המקטעים ברצף בשידור חי, בעוד הצופים תורמים להפעלת אתגרי מזג אוויר ורוח צד בזמן אמת.',
      },
      {
        title: 'הענקת מקטע לקהילה',
        tag: 'לוחמים, פצועים ונוער מגיל 10+',
        description:
          'תורמים מממנים מקטע קברניט ליום עבור פצועי צה״ל, משפחות שכולות או בני נוער מגיל 10+ בליווי שני אורחים חינם בקוקפיט.',
      },
    ],
    fundraisingComplianceNote:
      'לקבלות מוכרות למס בישראל, הקמפיינים מתבצעים בשיתוף ישיר עם עמותה רשומה בעלת אישור סעיף 46 כך שהתרומות מועברות ישירות לעמותה. טיסות הסימולטור הן חוויה לימודית בלבד ואינן שעות טיסה או טיפול רפואי.',
    fundraisingCta: 'לתכנון קמפיין טיסת התרמה',
    fundraisingContactPrefill:
      'שלום למבצעי SimDream, נשמח לתכנן קמפיין גיוס תרומות סביב מסלול מסביב לעולם ב-80 יום (מרוץ 10 מקטעים / מרתון חי / הענקת מקטע). נשמח לקבל את ערכת החסויות והתאריכים הפנויים.',
  },
  ru: {
    badge: 'ФЛАГМАНСКАЯ ЭКСПЕДИЦИЯ ШЕФ-ПИЛОТА',
    title: 'Вокруг света за 80 дней — Boeing 737 MAX 8',
    subtitle:
      'Десять реальных по дальности этапов Boeing 737 MAX 8 на восток вокруг земного шара. Выберите классический Северный маршрут Жюля Верна или Южную кругосветку через Африку, Океанию и Южную Америку.',
    telemetryAircraft: '737 MAX 8 · Дальность 3,550 NM',
    telemetryLegs: '10 этапов · На восток',
    telemetryDateLine: 'Линия дат 180° · +1 день',
    legPrefix: 'Этап',
    nmUnit: 'NM',
    totalLabel: 'Весь маршрут',
    tags: {
      'date-line': 'Линия дат 180°',
      'etops-180': 'ETOPS-180',
      'short-field': 'SFP 1,323 м',
      'rnp-ar': 'Ущелье RNP-AR',
      cat3: 'CAT III Автоленд',
      classic: 'Знаковый этап',
    },
    hemispheres: {
      northern: {
        tabLabel: 'Северное полушарие · Классика Жюля Верна',
        subtitle:
          'Маршрут Филеаса Фогга на восток из Хитроу обратно в Хитроу — каждое плечо укладывается в реальную дальность 737 MAX 8.',
        legs: [
          { routeName: 'Лондон → Каир', brief: 'Вылет из Хитроу на восток через Европу и Средиземноморье к дельте Нила и пирамидам.' },
          { routeName: 'Каир → Мумбаи', brief: 'Красное и Аравийское моря, муссонная облачность и плотное векторение в Мумбаи.' },
          { routeName: 'Мумбаи → Калькутта', brief: 'Перелёт через всю Индию к влажной дымке и низкой видимости над рекой Хугли.' },
          { routeName: 'Калькутта → Гонконг Кай-Так', brief: 'Легендарный заход IGS 13 с правым разворотом на 47 градусов над «шахматной доской».' },
          { routeName: 'Гонконг → Токио Ханеда', brief: 'Восточно-Китайское море и вечерний заход над Токийским заливом на фоне горы Фудзи.' },
          { routeName: 'Токио → Гонолулу', brief: 'Океанский этап ETOPS-180 с запасным Мидуэем: пересекаем 180° на восток и выигрываем сутки.' },
          { routeName: 'Гонолулу → Сан-Франциско', brief: 'Пролёт у моста Золотые Ворота и парные заходы вдоль залива в аэропорт SFO.' },
          { routeName: 'Сан-Франциско → Нью-Йорк JFK', brief: 'Трансконтинентальный перелёт над Скалистыми горами к знаменитому визуальному заходу 13L.' },
          { routeName: 'Нью-Йорк → Корк, Ирландия', brief: 'Восточный перелёт через Северную Атлантику ETOPS-180 с попутным струйным течением.' },
          { routeName: 'Корк → Лондон Хитроу', brief: 'Финальный рывок в лондонский туман — закрываем пари точной автоматической посадкой CAT III.' },
        ],
      },
      southern: {
        tabLabel: 'Южное полушарие · Африка и Южная Америка',
        subtitle:
          'Восточная кругосветка по Южному полушарию: Африка, «ревущие сороковые», Новая Зеландия, Тихий океан, Патагония, Рио и о. Святой Елены.',
        homeBaseNote:
          'Опция для экипажей из Израиля: начните или завершите южный журнал этапом из Тель-Авива (LLBG) → Найроби (HKJK).',
        legs: [
          { routeName: 'Кейптаун → Килиманджаро', brief: 'Набор у Столовой горы, водопад Виктория по курсу и снижение вдоль снежной вершины Килиманджаро (19,341 фут).' },
          { routeName: 'Килиманджаро → Маврикий', brief: 'Курс на восток мимо Занзибара и Мадагаскара к посадке над коралловыми рифами в пассате.' },
          { routeName: 'Маврикий → Перт', brief: 'Флагманский океанский этап ETOPS-180 через Индийский океан на попутных ветрах сороковых широт.' },
          { routeName: 'Перт → Квинстаун', brief: 'Австралийский аутбэк, Тасманово море и изогнутый заход RNP-AR в ледниковой долине Южных Альп.' },
          { routeName: 'Квинстаун → Таити', brief: 'Пересекаем линию перемены дат на восток во Французской Полинезии и получаем лишние сутки.' },
          { routeName: 'Таити → Остров Пасхи', brief: 'Расчёт точки невозврата до Матавери — самой изолированной коммерческой полосы на Земле.' },
          { routeName: 'Остров Пасхи → Ушуая', brief: 'Выход на Южную Америку на 54°50′ ю.ш. вдоль пролива Бигл при порывистом ветре Патагонии.' },
          { routeName: 'Ушуая → Рио-де-Жанейро', brief: 'Короткая полоса Сантос-Дюмон (1,323 м) прямо у Сахарной головы и статуи Христа-Искупителя.' },
          { routeName: 'Рио-де-Жанейро → Св. Елена', brief: 'Тяжёлый взлёт из Галеана через Южную Атлантику к вулканическому утёсу с мощным сдвигом ветра.' },
          { routeName: 'Св. Елена → Кейптаун', brief: 'Возвращение на закате мимо острова Роббен и Столовой горы — круг Южного полушария замкнут.' },
        ],
      },
    },
    packagesTitle: 'Три формата пройти «Вокруг света за 80 дней»',
    packagesSubtitle:
      'Оформите выделенный кругосветный тур на 10 этапов, соберите главные посадки в одном двухчасовом вылете или летите тот же маршрут по действующему абонементу.',
    dedicated60Badge: 'Выделенный тур · 1 этап за визит',
    dedicated90Badge: 'Флагманский тур · 1–2 пилота',
    dedicated90CoPilotNote: 'Делите кресло КВС на двоих — по ₪2,975 с каждого за 15 часов в кабине.',
    express120Badge: 'Экспресс за 1 визит · 120 мин',
    express120Title: 'Экспресс 80 дней · Большая Одиссея (120 мин)',
    express120Desc:
      'Мало времени? Выполните 4–5 знаковых этапов любого полушария подряд за одну двухчасовую сессию с мгновенным переносом между континентами.',
    express120Cta: 'Забронировать Экспресс 120 мин',
    startTourCta: 'Начать кругосветку',
    existingTrackTitle: 'Уже летаете по абонементу на 5 или 10 полётов?',
    existingTrackDesc:
      'Любое полушарие доступно без доплат в рамках абонементов 10×60 и 10×90 (1 этап за визит) или по 2 сжатых этапа за визит на абонементах 5×60 и 5×90.',
    fundraisingBadge: 'ПОЛЁТ РАДИ ДОБРОГО ДЕЛА · БЛАГОТВОРИТЕЛЬНАЯ ЭСТАФЕТА',
    fundraisingTitle: 'Превратите маршрут «80 дней» в благотворительный сбор',
    fundraisingSubtitle:
      'Фонды, компании и сообщества могут использовать 10 этапов кругосветки для спонсорской эстафеты и прямых эфиров из кабины.',
    fundraisingFormats: [
      {
        title: 'Эстафета из 10 этапов',
        tag: 'Корпоративные и частные спонсоры',
        description:
          'Каждая компания или донор спонсирует один из 10 этапов, выполняет полёт (или дарит его) и попадает на карту прогресса.',
      },
      {
        title: 'Онлайн-марафон в прямом эфире',
        tag: 'Трансляция 24 / 48 часов',
        description:
          'Командиры и гости проходят все 10 этапов подряд в эфире, а зрители донатами задают сложную погоду и боковой ветер.',
      },
      {
        title: 'Подари этап герою или ребёнку',
        tag: 'Ветераны и молодёжь от 10+',
        description:
          'Доноры оплачивают этапы для раненых бойцов, семей и юных авиаторов от 10 лет с двумя бесплатными местами для близких.',
      },
    ],
    fundraisingComplianceNote:
      'Для налоговых квитанций в Израиле кампании проводятся напрямую с зарегистрированной НКО (амутой со ст. 46), чтобы пожертвования поступали прямо в фонд. Полёты на тренажёре носят учебно-ознакомительный характер.',
    fundraisingCta: 'Организовать благотворительный перелёт',
    fundraisingContactPrefill:
      'Здравствуйте! Хотим обсудить благотворительную кампанию по маршруту «Вокруг света за 80 дней» (эстафета 10 этапов / онлайн-марафон / подарочные этапы). Пришлите, пожалуйста, спонсорский бриф и свободные даты.',
  },
};
