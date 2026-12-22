import type { Language } from '@/lib/i18n/languages';

type AddonCopyMap = Record<string, { name: string; description: string }>;

/**
 * 7-locale names and descriptions for the 10 Chief Pilot World Trio add-ons
 * shown in `/book` Step 3 ("Cockpit Upgrades & Route Add-Ons") and Express Shop.
 */
export const EXPANSION_ADDON_TRANSLATIONS: Record<Language, AddonCopyMap> = {
  en: {
    'addon-lost-runways': {
      name: 'Runways Lost to Time Trio — Old Eilat (LLET), Berlin Tempelhof (EDDI) & Athens Ellinikon (LGAT)',
      description:
        'Three vanished city-center runways (+40 min). Drop between the Edom mountains and resort rooftops into Old Eilat (LLET), skim Neukölln roofs into Berlin Tempelhof (EDDI), and bank along the Saronic coast onto Athens Ellinikon (LGAT).',
    },
    'addon-italian-volcanoes': {
      name: 'Italian Volcanoes Trio — Reggio Calabria (LICR), Naples (LIRN) & Catania Etna (LICC)',
      description:
        'Route & Sights (+40 min): Active volcanoes and Europe’s toughest captain-only visual turn. Weave around the Calabrian hills over the Strait of Messina into Reggio Calabria (LICR Rwy 33), pass Vesuvius into Naples (LIRN), and fly past smoking Etna into Catania (LICC).',
    },
    'addon-patagonia-end': {
      name: 'End of the Earth Patagonia Trio — Ushuaia (SAWH), Punta Arenas (SCCI) & Bariloche (SAZS)',
      description:
        'Route & Sights (+40 min): Southern-hemisphere airmanship in the Roaring Forties. Land at the world’s southernmost 737 airport in Ushuaia (SAWH), handle 40-knot crosswinds at Punta Arenas (SCCI), and descend over Lake Nahuel Huapi into Bariloche (SAZS).',
    },
    'addon-atlantic-stepping-stones': {
      name: 'Atlantic Stepping Stones Trio — Shannon (EINN), Lajes Azores (LPLA) & Gander (CYQX)',
      description:
        'Route & Sights (+40 min): The golden age of transatlantic flying. Approach Europe’s ocean gateway Shannon (EINN), land on the mid-Atlantic volcanic ridge of Lajes in the Azores (LPLA), and arrive at Newfoundland’s historic Gander (CYQX).',
    },
    'addon-ring-of-fire-sea': {
      name: 'Ring of Fire & Sea Runways Trio — Osaka Kansai (RJBB), Macau (VMMC) & Bali (WADD)',
      description:
        'Route & Sights (+40 min): Runways built out of the ocean. Land on Osaka Kansai’s man-made island in Osaka Bay (RJBB), touch down on Macau’s Pearl River Delta reclaimed strip (VMMC), and turn final over Indian Ocean surf into Bali (WADD).',
    },
    'addon-east-asia-insiders': {
      name: 'East Asia Insider Approaches Trio — Busan (RKPK), Taipei Songshan (RCSS) & Fukuoka (RJFF)',
      description:
        'Route & Sights (+40 min): Three approaches line crews brief carefully. Fly Busan Gimhae’s tight Circle-to-Land Runway 18R (RKPK), skim past Taipei 101 into downtown Songshan (RCSS), and descend over Hakata Bay straight into Fukuoka (RJFF).',
    },
    'addon-red-sea-rift': {
      name: 'Red Sea Rift & Spice Route Trio — Aqaba (OJAQ), Sharm el-Sheikh (HESH) & Muscat (OOMS)',
      description:
        'Route & Sights (+40 min): Follow the Great Rift Valley in crisp desert air. Drop down Wadi Araba into Aqaba (OJAQ), sweep over Sinai’s turquoise coral reefs into Sharm el-Sheikh (HESH), and thread between the Al Hajar mountains and Gulf of Oman into Muscat (OOMS).',
    },
    'addon-aegean-meltemi': {
      name: 'Aegean Meltemi Holiday Trio — Rhodes (LGRP), Santorini (LGSR) & Paphos Cyprus (LCPH)',
      description:
        'Route & Sights (+40 min): Tel Aviv’s classic summer 737 run. Sweep past medieval walls in Rhodes under Meltemi crosswinds (LGRP), bank past Santorini’s volcanic caldera onto a sloped island strip (LGSR), and fly low past Aphrodite’s Rock into Paphos (LCPH).',
    },
    'addon-isafjordur-aurora': {
      name: 'Ísafjörður & Deep Aurora Trio — Ísafjörður (BIIS), Rovaniemi (EFRO) & Fairbanks (PAFA)',
      description:
        'Route & Sights (+40 min): A sheer-walled Icelandic fjord dare and two real 737 aurora runways. Fly the 180° visual hairpin inside Ísafjörður fjord (BIIS), cross the Arctic Circle on Rovaniemi’s winter runway (EFRO), and drop beneath Alaska’s aurora oval into Fairbanks (PAFA).',
    },
    'addon-ifr-easter-eggs': {
      name: 'IFR Easter-Egg Charts Trio — Atlanta (KATL), Portsmouth (KPSM) & Kansas City (KMCI)',
      description:
        'Route & Sights (+40 min): Real FAA charts with legendary waypoint Easter eggs. Program Atlanta’s GNDLF/HOBTT/JJEDI STARs (KATL), fly Portsmouth’s ITAWT-ITAWA-PUDYE-TTATT-IDEED RNAV 16 plate (KPSM), and line up on Kansas City’s SPICY-BARBQ-RIBBS ILS 01R (KMCI).',
    },
  },
  he: {
    'addon-lost-runways': {
      name: 'שלישיית המסלולים שנעלמו מהמפה — אילת הישן (LLET), ברלין טמפלהוף (EDDI) ואתונה אליניקון (LGAT)',
      description:
        'מסלול ונופים (+40 דק׳): שלושה מסלולי עיר אגדיים שכבר נסגרו. גישה בין הרי אדום לגגות המלונות באילת הישנה (LLET), גלישה מעל גגות ברלין טמפלהוף (EDDI), ופנייה לאורך המפרץ הסרוני לאתונה אליניקון (LGAT).',
    },
    'addon-italian-volcanoes': {
      name: 'שלישיית הרי הגעש של איטליה — רג׳ו קלבריה (LICR), נאפולי (LIRN) וקטניה אטנה (LICC)',
      description:
        'מסלול ונופים (+40 דק׳): פנייה ויזואלית חדה מעל מצר מסינה למסלול 33 ברג׳ו קלבריה (LICR), חליפה מול הר הגעש וזוב לנאפולי (LIRN), וגישה חופית מול הר אטנה המעשן לקטניה שבסיציליה (LICC).',
    },
    'addon-patagonia-end': {
      name: 'שלישיית סוף העולם בפטגוניה — אושואיה (SAWH), פונטה ארנס (SCCI) וברילוצ׳ה (SAZS)',
      description:
        'מסלול ונופים (+40 דק׳): נחיתה בשדה ה-737 הדרומי בעולם בתעלת ביגל באושואיה (SAWH), התמודדות עם רוחות צד של 40 קשר בפונטה ארנס (SCCI), והנמכה בין פסגות האנדים מעל אגם נאוול וואפי לברילוצ׳ה (SAZS).',
    },
    'addon-atlantic-stepping-stones': {
      name: 'שלישיית אבני הדרך של האטלנטי — שאנון (EINN), לאז׳ש האזוריים (LPLA) וגאנדר (CYQX)',
      description:
        'מסלול ונופים (+40 דק׳): תור הזהב של הטיסות הטרנס-אטלנטיות. גישה לשער האוקיינוס בשאנון אירלנד (EINN), נחיתה על הרכס הגעשי של לאז׳ש באיים האזוריים (LPLA), והגעה לגאנדר ניופאונדלנד (CYQX).',
    },
    'addon-ring-of-fire-sea': {
      name: 'שלישיית טבעת האש ומסלולי הים — אוסקה קנסאי (RJBB), מקאו (VMMC) ובאלי (WADD)',
      description:
        'מסלול ונופים (+40 דק׳): מסלולים שנבנו מתוך הים. נחיתה על האי המלאכותי במפרץ אוסקה קנסאי (RJBB), מסלול מיובש בלב דלתת נהר הפנינה במקאו (VMMC), ופנייה לפיינל מעל גלי האוקיינוס לבאלי (WADD).',
    },
    'addon-east-asia-insiders': {
      name: 'שלישיית גישות המקצוענים במזרח אסיה — בוסאן (RKPK), טאיפיי סונגשאן (RCSS) ופוקואוקה (RJFF)',
      description:
        'מסלול ונופים (+40 דק׳): הקפת Circle-to-Land צפופה למסלול 18R בבוסאן (RKPK), גישה למרכז העיר ליד טאיפיי 101 בטאיפיי סונגשאן (RCSS), וירידה מעל מפרץ האקטה ישירות למרכז פוקואוקה (RJFF).',
    },
    'addon-red-sea-rift': {
      name: 'שלישיית השבר הסורי-אפריקאי והים האדום — עקבה (OJAQ), שארם א-שייח׳ (HESH) ומוסקט (OOMS)',
      description:
        'מסלול ונופים (+40 דק׳): ירידה בקניון הערבה לעקבה (OJAQ), גלישה מעל שוניות הטורקיז של סיני לשארם א-שייח׳ (HESH), ונתיב בין הרי אל-חג׳אר למפרץ עומאן אל מוסקט (OOMS).',
    },
    'addon-aegean-meltemi': {
      name: 'שלישיית רוחות המלטמי בים האגאי — רודוס (LGRP), סנטוריני (LGSR) ופאפוס קפריסין (LCPH)',
      description:
        'מסלול ונופים (+40 דק׳): קלאסיקת הקיץ מנתב״ג. פנייה מול חומות הנמל ברודוס ברוח צד (LGRP), הטיה מעל הקלדרה הגעשית בסנטוריני (LGSR), וגישה חופית נמוכה ליד סלע אפרודיטה לפאפוס (LCPH).',
    },
    'addon-isafjordur-aurora': {
      name: 'שלישיית איספיורדור והזוהר הצפוני — איספיורדור (BIIS), רובניימי (EFRO) ופיירבנקס (PAFA)',
      description:
        'מסלול ונופים (+40 דק׳): פניית פרסה ויזואלית של 180° בתוך קירות הפיורד של איספיורדור (BIIS), חציית החוג הארקטי במסלול החורף של רובניימי (EFRO), והנמכה מתחת לאובל הזוהר הצפוני לפיירבנקס אלסקה (PAFA).',
    },
    'addon-ifr-easter-eggs': {
      name: 'שלישיית מפות ה-IFR הסודיות — אטלנטה (KATL), פורטסמות׳ (KPSM) וקנזס סיטי (KMCI)',
      description:
        'מסלול ונופים (+40 דק׳): מפות מכשירים אמיתיות עם נקודות ציון מפורסמות. כניסות GNDLF/HOBTT ו-JJEDI באטלנטה (KATL), הגישה ההומוריסטית ITAWT-ITAWA-PUDYE-TTATT-IDEED בפורטסמות׳ (KPSM), ו-SPICY-BARBQ-RIBBS בקנזס סיטי (KMCI).',
    },
  },
  ru: {
    'addon-lost-runways': {
      name: 'Полосы, ушедшие в историю — Старый Эйлат (LLET), Берлин Темпельхоф (EDDI) и Афины Эллиникон (LGAT)',
      description:
        'Три легендарные закрытые городские полосы (+40 мин): снижение между Эдомскими горами и крышами отелей в Старый Эйлат (LLET), проход над кварталами Нойкёльна в берлинский Темпельхоф (EDDI) и вираж вдоль Саронического залива в Афины Эллиникон (LGAT).',
    },
    'addon-italian-volcanoes': {
      name: 'Вулканы Италии и Мессинский пролив — Реджо-ди-Калабрия (LICR), Неаполь (LIRN) и Катания Этна (LICC)',
      description:
        'Действующие вулканы и самый сложный визуальный разворот Европы (+40 мин): заход между калабрийскими холмами над Мессинским проливом на полосу 33 в Реджо-ди-Калабрии (LICR), пролёт мимо Везувия в Неаполь (LIRN) и дымящаяся Этна прямо по курсу в Катании (LICC).',
    },
    'addon-patagonia-end': {
      name: 'Край света: Патагония и Огненная Земля — Ушуая (SAWH), Пунта-Аренас (SCCI) и Барилоче (SAZS)',
      description:
        'Лётное мастерство в «ревущих сороковых» (+40 мин): самый южный в мире аэропорт для Boeing 737 в Ушуае (SAWH), боковой ветер до 40 узлов в Пунта-Аренасе (SCCI) и снижение среди вершин Анд над озером Науэль-Уапи в Барилоче (SAZS).',
    },
    'addon-atlantic-stepping-stones': {
      name: 'Опорные точки Атлантики — Шеннон (EINN), Лажеш, Азоры (LPLA) и Гандер (CYQX)',
      description:
        'Золотой век трансатлантических перелётов (+40 мин): океанские ворота Европы в ирландском Шенноне (EINN), вулканический запасной аэродром ETOPS в Лажеше на Азорах (LPLA) и легендарный Гандер на Ньюфаундленде (CYQX).',
    },
    'addon-ring-of-fire-sea': {
      name: 'Огненное кольцо и полосы в океане — Осака Кансай (RJBB), Макао (VMMC) и Бали (WADD)',
      description:
        'Аэродромы, отвоёванные у океана (+40 мин): искусственный остров в заливе Осака Кансай (RJBB), насыпная полоса в дельте Жемчужной реки в Макао (VMMC) и разворот на посадочный курс над волнами Индийского океана на Бали (WADD).',
    },
    'addon-east-asia-insiders': {
      name: 'Знаковые заходы Восточной Азии — Пусан (RKPK), Тайбэй Суншань (RCSS) и Фукуока (RJFF)',
      description:
        'Три захода, к которым экипажи готовятся особенно тщательно (+40 мин): тесный визуальный круг Circle-to-Land на полосу 18R в Пусане (RKPK), проход мимо небоскрёба Тайбэй 101 в городской Суншань (RCSS) и снижение над заливом Хаката прямо в Фукуоку (RJFF).',
    },
    'addon-red-sea-rift': {
      name: 'Рифт Красного моря и пути пряностей — Акаба (OJAQ), Шарм-эш-Шейх (HESH) и Маскат (OOMS)',
      description:
        'Вдоль Великой рифтовой долины в прозрачном пустынном воздухе (+40 мин): снижение по каньону Вади-Араба в Акабу (OJAQ), бирюзовые коралловые рифы Синая в Шарм-эш-Шейхе (HESH) и коридор между горами Аль-Хаджар и Оманским заливом в Маскат (OOMS).',
    },
    'addon-aegean-meltemi': {
      name: 'Эгейский мельтеми: летняя классика из Тель-Авива — Родос (LGRP), Санторини (LGSR) и Пафос, Кипр (LCPH)',
      description:
        'Летняя классика вылетов из Тель-Авива (+40 мин): заход вдоль средневековых стен Родоса при боковом ветре мельтеми (LGRP), вираж у вулканической кальдеры Санторини на наклонную островную полосу (LGSR) и низкий береговой заход у скалы Афродиты в Пафос (LCPH).',
    },
    'addon-isafjordur-aurora': {
      name: 'Исафьордюр и полярное сияние — Исафьордюр (BIIS), Рованиеми (EFRO) и Фэрбанкс (PAFA)',
      description:
        'Исландский фьорд с отвесными стенами и две северные полосы под сиянием (+40 мин): визуальный разворот на 180° внутри ущелья Исафьордюра (BIIS), зимняя полоса у Полярного круга в Рованиеми (EFRO) и снижение под овалом полярного сияния Аляски в Фэрбанкс (PAFA).',
    },
    'addon-ifr-easter-eggs': {
      name: 'Скрытые точки на картах IFR — Атланта (KATL), Портсмут (KPSM) и Канзас-Сити (KMCI)',
      description:
        'Настоящие приборные схемы FAA с легендарными названиями точек (+40 мин): схемы прибытия GNDLF/HOBTT/JJEDI в Атланте (KATL), знаменитый заход RNAV 16 ITAWT-ITAWA-PUDYE-TTATT-IDEED в Портсмуте (KPSM) и заход ILS 01R через SPICY-BARBQ-RIBBS в Канзас-Сити (KMCI).',
    },
  },
  fr: {
    'addon-lost-runways': {
      name: 'Trio Pistes disparues — Ancien Eilat (LLET), Berlin Tempelhof (EDDI) & Athènes Ellinikon (LGAT)',
      description:
        'Itinéraire (+40 min) : Trois pistes urbaines mythiques fermées à jamais. Descente entre montagnes et hôtels vers l’ancien Eilat (LLET), toits de Neukölln vers Berlin Tempelhof (EDDI) et côte saronique vers Ellinikon (LGAT).',
    },
    'addon-italian-volcanoes': {
      name: 'Trio Volcans d’Italie — Reggio de Calabre (LICR), Naples (LIRN) & Catane Etna (LICC)',
      description:
        'Itinéraire (+40 min) : Le virage à vue le plus exigeant d’Europe sur la piste 33 de Reggio de Calabre (LICR), le Vésuve à Naples (LIRN) et l’Etna fumant face au pare-brise à Catane (LICC).',
    },
    'addon-patagonia-end': {
      name: 'Trio Bout du monde Patagonie — Ushuaïa (SAWH), Punta Arenas (SCCI) & Bariloche (SAZS)',
      description:
        'Itinéraire (+40 min) : L’aéroport de 737 le plus austral du monde à Ushuaïa (SAWH), 40 nœuds de vent de travers à Punta Arenas (SCCI) et descente sur le lac Nahuel Huapi à Bariloche (SAZS).',
    },
    'addon-atlantic-stepping-stones': {
      name: 'Trio Escales de l’Atlantique — Shannon (EINN), Lajes Açores (LPLA) & Gander (CYQX)',
      description:
        'Itinéraire (+40 min) : L’âge d’or transatlantique. Shannon en Irlande (EINN), la crête volcanique ETOPS de Lajes aux Açores (LPLA) et le légendaire carrefour de Gander à Terre-Neuve (CYQX).',
    },
    'addon-ring-of-fire-sea': {
      name: 'Trio Pistes sur la mer — Osaka Kansai (RJBB), Macao (VMMC) & Bali (WADD)',
      description:
        'Itinéraire (+40 min) : Des pistes gagnées sur l’océan. L’île artificielle d’Osaka Kansai (RJBB), la piste sur la rivière des Perles à Macao (VMMC) et la finale sur l’océan Indien à Bali (WADD).',
    },
    'addon-east-asia-insiders': {
      name: 'Trio Approches secrètes d’Asie — Busan (RKPK), Taipei Songshan (RCSS) & Fukuoka (RJFF)',
      description:
        'Itinéraire (+40 min) : La célèbre manœuvre à vue Circle-to-Land 18R à Busan (RKPK), approche urbaine devant Taipei 101 à Songshan (RCSS) et descente sur la baie de Hakata à Fukuoka (RJFF).',
    },
    'addon-red-sea-rift': {
      name: 'Trio Rift de la mer Rouge — Aqaba (OJAQ), Charm el-Cheikh (HESH) & Mascate (OOMS)',
      description:
        'Itinéraire (+40 min) : Couloir du Wadi Araba vers Aqaba (OJAQ), récifs turquoise du Sinaï à Charm el-Cheikh (HESH) et chaîne d’Al Hajar face au golfe d’Oman à Mascate (OOMS).',
    },
    'addon-aegean-meltemi': {
      name: 'Trio Meltem égéen — Rhodes (LGRP), Santorin (LGSR) & Paphos Chypre (LCPH)',
      description:
        'Itinéraire (+40 min) : Les grands classiques d’été. Remparts de Rhodes par vent de travers (LGRP), caldeira volcanique de Santorin (LGSR) et côte d’Aphrodite vers Paphos à Chypre (LCPH).',
    },
    'addon-isafjordur-aurora': {
      name: 'Trio Ísafjörður & Aurore boréale — Ísafjörður (BIIS), Rovaniemi (EFRO) & Fairbanks (PAFA)',
      description:
        'Itinéraire (+40 min) : Épingle à vue de 180° dans le fjord d’Ísafjörður (BIIS), piste hivernale du cercle polaire à Rovaniemi (EFRO) et approche sous l’ovale auroral d’Alaska à Fairbanks (PAFA).',
    },
    'addon-ifr-easter-eggs': {
      name: 'Trio Cartes IFR insolites — Atlanta (KATL), Portsmouth (KPSM) & Kansas City (KMCI)',
      description:
        'Itinéraire (+40 min) : Vraies cartes FAA aux points cultes. Arrivées GNDLF/HOBTT/JJEDI à Atlanta (KATL), approche ITAWT-ITAWA-PUDYE-TTATT-IDEED à Portsmouth (KPSM) et séquence SPICY-BARBQ-RIBBS à Kansas City (KMCI).',
    },
  },
  ar: {
    'addon-lost-runways': {
      name: 'ثلاثية المدارج التي طواها الزمن — إيلات القديم (LLET) وبرلين تيمبلهوف (EDDI) وأثينا إلينيكون (LGAT)',
      description:
        'المسار والمشاهد (+40 دقيقة): ثلاثة مدارج حضرية تاريخية أُغلقت للأبد. هبوط بين الجبال والفنادق في إيلات القديم (LLET)، وفوق أسطح برلين إلى تيمبلهوف (EDDI)، وساحل الخليج الساروني إلى أثينا إلينيكون (LGAT).',
    },
    'addon-italian-volcanoes': {
      name: 'ثلاثية براكين إيطاليا — ريجيو كالابريا (LICR) ونابولي (LIRN) وكاتانيا إتنا (LICC)',
      description:
        'المسار والمشاهد (+40 دقيقة): أصعب انعطاف بصري في أوروبا نحو المدرج 33 في ريجيو كالابريا (LICR)، وجبل فيزوف في نابولي (LIRN)، وبركان إتنا المدخّن أمامك في كاتانيا (LICC).',
    },
    'addon-patagonia-end': {
      name: 'ثلاثية نهاية الأرض في باتاغونيا — أوشوايا (SAWH) وبونتا أريناس (SCCI) وباريلوتشي (SAZS)',
      description:
        'المسار والمشاهد (+40 دقيقة): أقصى مطار لبوينغ 737 جنوباً في أوشوايا (SAWH)، ورياح جانبية بسرعة 40 عقدة في بونتا أريناس (SCCI)، وهبوط فوق بحيرة الأنديز في باريلوتشي (SAZS).',
    },
    'addon-atlantic-stepping-stones': {
      name: 'ثلاثية محطات عبور الأطلسي — شانون (EINN) ولاجيش الأزور (LPLA) وغاندر (CYQX)',
      description:
        'المسار والمشاهد (+40 دقيقة): العصر الذهبي لعبور الأطلسي. بوابة المحيط في شانون بأيرلندا (EINN)، وحافة لاجيش البركانية في الأزور (LPLA)، وغاندر التاريخية في نيوفاوندلاند (CYQX).',
    },
    'addon-ring-of-fire-sea': {
      name: 'ثلاثية حزام النار ومدارج البحر — أوساكا كانساي (RJBB) وماكاو (VMMC) وبالي (WADD)',
      description:
        'المسار والمشاهد (+40 دقيقة): مدارج فوق الماء. الجزيرة الاصطناعية في أوساكا كانساي (RJBB)، والمدرج المستصلح في ماكاو (VMMC)، والمقاربة النهائية فوق أمواج المحيط الهندي في بالي (WADD).',
    },
    'addon-east-asia-insiders': {
      name: 'ثلاثية مقاربات الخبراء في شرق آسيا — بوسان (RKPK) وتايبيه سونغشان (RCSS) وفوكوكا (RJFF)',
      description:
        'المسار والمشاهد (+40 دقيقة): الدوران البصري الشهير Circle-to-Land للمدرج 18R في بوسان (RKPK)، وبمحاذاة برج تايبيه 101 إلى سونغشان (RCSS)، وهبوط فوق خليج هاكاتا إلى قلب فوكوكا (RJFF).',
    },
    'addon-red-sea-rift': {
      name: 'ثلاثية أخدود البحر الأحمر — العقبة (OJAQ) وشرم الشيخ (HESH) ومسقط (OOMS)',
      description:
        'المسار والمشاهد (+40 دقيقة): هبوط عبر وادي عربة إلى العقبة (OJAQ)، وفوق الشعاب الفيروزية لسيناء نحو شرم الشيخ (HESH)، وبين جبال الحجر وخليج عُمان إلى مسقط (OOMS).',
    },
    'addon-aegean-meltemi': {
      name: 'ثلاثية رياح بحر إيجة — رودس (LGRP) وسانتوريني (LGSR) وبافوس قبرص (LCPH)',
      description:
        'المسار والمشاهد (+40 دقيقة): مقاربات الصيف الكلاسيكية. أسوار ميناء رودس مع الرياح الجانبية (LGRP)، وفوهة سانتوريني البركانية (LGSR)، والوصول الساحلي المنخفض إلى بافوس في قبرص (LCPH).',
    },
    'addon-isafjordur-aurora': {
      name: 'ثلاثية إيسافيوردور والشفق القطبي — إيسافيوردور (BIIS) وروفانييمي (EFRO) وفيربانكس (PAFA)',
      description:
        'المسار والمشاهد (+40 دقيقة): التفاف بصري بزاوية 180° داخل جدران مضيق إيسافيوردور (BIIS)، ومدرج الدائرة القطبية الشتوي في روفانييمي (EFRO)، وهبوط تحت قوس الشفق القطبي في فيربانكس ألاسكا (PAFA).',
    },
    'addon-ifr-easter-eggs': {
      name: 'ثلاثية خرائط الطيران الآلي الطريفة — أتلانتا (KATL) وبورتسموث (KPSM) وكانساس سيتي (KMCI)',
      description:
        'المسار والمشاهد (+40 دقيقة): خرائط FAA حقيقية بنقاط ملاحة شهيرة. وصول GNDLF/HOBTT/JJEDI في أتلانتا (KATL)، ومقاربة ITAWT-ITAWA-PUDYE-TTATT-IDEED في بورتسموث (KPSM)، وتسلسل SPICY-BARBQ-RIBBS في كانساس سيتي (KMCI).',
    },
  },
  de: {
    'addon-lost-runways': {
      name: 'Trio Vergessene Pisten — Eilat Alt (LLET), Berlin Tempelhof (EDDI) & Athen Ellinikon (LGAT)',
      description:
        'Route & Highlights (+40 Min.): Drei legendäre geschlossene Stadtpisten. Zwischen Edom-Bergen und Hotels ins alte Eilat (LLET), über Neuköllner Dächer nach Berlin Tempelhof (EDDI) und an der Küste entlang nach Ellinikon (LGAT).',
    },
    'addon-italian-volcanoes': {
      name: 'Trio Italiens Vulkane — Reggio Calabria (LICR), Neapel (LIRN) & Catania Ätna (LICC)',
      description:
        'Route & Highlights (+40 Min.): Europas anspruchsvollste Sichtkurve auf Piste 33 in Reggio Calabria (LICR), vorbei am Vesuv nach Neapel (LIRN) und mit dem rauchenden Ätna voraus nach Catania (LICC).',
    },
    'addon-patagonia-end': {
      name: 'Trio Patagonien — Ushuaia (SAWH), Punta Arenas (SCCI) & Bariloche (SAZS)',
      description:
        'Route & Highlights (+40 Min.): Südlichster 737-Flughafen der Erde in Ushuaia (SAWH), 40 Knoten Seitenwind an der Magellanstraße in Punta Arenas (SCCI) und Anden-Sinkflug über den Lago Nahuel Huapi nach Bariloche (SAZS).',
    },
    'addon-atlantic-stepping-stones': {
      name: 'Trio Atlantik-Sprungbretter — Shannon (EINN), Lajes Azoren (LPLA) & Gander (CYQX)',
      description:
        'Route & Highlights (+40 Min.): Die goldene Ära des Transatlantikflugs. Shannon in Irland (EINN), der vulkanische ETOPS-Ausweichplatz Lajes auf den Azoren (LPLA) und das historische Gander in Neufundland (CYQX).',
    },
    'addon-ring-of-fire-sea': {
      name: 'Trio Feuerring & Pisten im Meer — Osaka Kansai (RJBB), Macau (VMMC) & Bali (WADD)',
      description:
        'Route & Highlights (+40 Min.): Landebahnen mitten im Meer. Künstliche Insel Osaka Kansai (RJBB), aufgeschüttete Piste im Perlflussdelta in Macau (VMMC) und Endanflug über die Brandung von Bali (WADD).',
    },
    'addon-east-asia-insiders': {
      name: 'Trio Ostasiens Insider-Anflüge — Busan (RKPK), Taipeh Songshan (RCSS) & Fukuoka (RJFF)',
      description:
        'Route & Highlights (+40 Min.): Das berühmte Circle-to-Land auf Piste 18R in Busan (RKPK), Innenstadt-Anflug vorbei an Taipei 101 nach Songshan (RCSS) und über die Hakata-Bucht direkt nach Fukuoka (RJFF).',
    },
    'addon-red-sea-rift': {
      name: 'Trio Rotes Meer & Gewürzroute — Akaba (OJAQ), Scharm el-Scheich (HESH) & Maskat (OOMS)',
      description:
        'Route & Highlights (+40 Min.): Durch das Wadi Araba nach Akaba (OJAQ), über türkisfarbene Sinai-Riffe nach Scharm el-Scheich (HESH) und zwischen Hadschar-Gebirge und Golf von Oman nach Maskat (OOMS).',
    },
    'addon-aegean-meltemi': {
      name: 'Trio Ägäis-Meltemi — Rhodos (LGRP), Santorini (LGSR) & Paphos Zypern (LCPH)',
      description:
        'Route & Highlights (+40 Min.): Die beliebten Sommerklassiker. Hafenmauern von Rhodos bei Meltemi-Seitenwind (LGRP), Vulkankaldera von Santorini (LGSR) und Küstenanflug vorbei am Aphrodite-Felsen nach Paphos (LCPH).',
    },
    'addon-isafjordur-aurora': {
      name: 'Trio Ísafjörður & Polarlicht — Ísafjörður (BIIS), Rovaniemi (EFRO) & Fairbanks (PAFA)',
      description:
        'Route & Highlights (+40 Min.): Die 180°-Sichtkehre im Fjord von Ísafjörður (BIIS), Winteranflug am Polarkreis in Rovaniemi (EFRO) und Sinkflug unter Alaskas Polarlicht-Oval nach Fairbanks (PAFA).',
    },
    'addon-ifr-easter-eggs': {
      name: 'Trio Kult-IFR-Karten — Atlanta (KATL), Portsmouth (KPSM) & Kansas City (KMCI)',
      description:
        'Route & Highlights (+40 Min.): Echte FAA-Karten mit legendären Wegpunkten. GNDLF/HOBTT/JJEDI-Anflüge in Atlanta (KATL), ITAWT-ITAWA-PUDYE-TTATT-IDEED in Portsmouth (KPSM) und SPICY-BARBQ-RIBBS in Kansas City (KMCI).',
    },
  },
  es: {
    'addon-lost-runways': {
      name: 'Trío Pistas Perdidas — Antiguo Eilat (LLET), Berlín Tempelhof (EDDI) y Atenas Ellinikon (LGAT)',
      description:
        'Ruta y vistas (+40 min): Tres pistas urbanas míticas ya desaparecidas. Desciende entre montañas y hoteles al antiguo Eilat (LLET), roza los tejados de Berlín hacia Tempelhof (EDDI) y vira sobre el golfo Sarónico en Ellinikon (LGAT).',
    },
    'addon-italian-volcanoes': {
      name: 'Trío Volcanes de Italia — Regio de Calabria (LICR), Nápoles (LIRN) y Catania Etna (LICC)',
      description:
        'Ruta y vistas (+40 min): El viraje visual más exigente de Europa a la pista 33 de Regio de Calabria (LICR), vistas del Vesubio en Nápoles (LIRN) y el Etna humeante frente al parabrisas en Catania (LICC).',
    },
    'addon-patagonia-end': {
      name: 'Trío Fin del Mundo Patagonia — Ushuaia (SAWH), Punta Arenas (SCCI) y Bariloche (SAZS)',
      description:
        'Ruta y vistas (+40 min): El aeropuerto de 737 más austral del mundo en Ushuaia (SAWH), 40 nudos de viento cruzado en Punta Arenas (SCCI) y descenso sobre el lago Nahuel Huapi en Bariloche (SAZS).',
    },
    'addon-atlantic-stepping-stones': {
      name: 'Trío Escalas del Atlántico — Shannon (EINN), Lajes Azores (LPLA) y Gander (CYQX)',
      description:
        'Ruta y vistas (+40 min): La edad de oro del vuelo transatlántico. Shannon en Irlanda (EINN), la cresta volcánica ETOPS de Lajes en las Azores (LPLA) y la histórica encrucijada de Gander en Terranova (CYQX).',
    },
    'addon-ring-of-fire-sea': {
      name: 'Trío Anillo de Fuego y Mar — Osaka Kansai (RJBB), Macao (VMMC) y Bali (WADD)',
      description:
        'Ruta y vistas (+40 min): Pistas ganadas al océano. La isla artificial de Osaka Kansai (RJBB), la pista ganada al delta en Macao (VMMC) y final sobre las olas del Índico en Bali (WADD).',
    },
    'addon-east-asia-insiders': {
      name: 'Trío Aproximaciones Secretas de Asia — Busán (RKPK), Taipéi Songshan (RCSS) y Fukuoka (RJFF)',
      description:
        'Ruta y vistas (+40 min): El célebre Circle-to-Land a la pista 18R de Busán (RKPK), llegada urbana rozando el Taipéi 101 en Songshan (RCSS) y descenso sobre la bahía de Hakata hacia Fukuoka (RJFF).',
    },
    'addon-red-sea-rift': {
      name: 'Trío Valle del Rift y Mar Rojo — Áqaba (OJAQ), Sharm el-Sheij (HESH) y Mascate (OOMS)',
      description:
        'Ruta y vistas (+40 min): Descenso por el cañón de Wadi Araba hacia Áqaba (OJAQ), arrecifes turquesa del Sinaí en Sharm el-Sheij (HESH) y paso entre la sierra de Al Hajar y el golfo de Omán hacia Mascate (OOMS).',
    },
    'addon-aegean-meltemi': {
      name: 'Trío Meltemi del Egeo — Rodas (LGRP), Santorini (LGSR) y Pafos Chipre (LCPH)',
      description:
        'Ruta y vistas (+40 min): Los clásicos de verano desde Tel Aviv. Murallas medievales de Rodas con viento cruzado (LGRP), caldera volcánica de Santorini (LGSR) y llegada costera junto a la Roca de Afrodita en Pafos (LCPH).',
    },
    'addon-isafjordur-aurora': {
      name: 'Trío Ísafjörður y Aurora Profunda — Ísafjörður (BIIS), Rovaniemi (EFRO) y Fairbanks (PAFA)',
      description:
        'Ruta y vistas (+40 min): Viraje visual de 180° entre las paredes del fiordo de Ísafjörður (BIIS), pista invernal del Círculo Polar en Rovaniemi (EFRO) y descenso bajo el óvalo auroral hacia Fairbanks, Alaska (PAFA).',
    },
    'addon-ifr-easter-eggs': {
      name: 'Trío Cartas IFR Curiosas — Atlanta (KATL), Portsmouth (KPSM) y Kansas City (KMCI)',
      description:
        'Ruta y vistas (+40 min): Cartas FAA reales con puntos legendarios. Llegadas GNDLF/HOBTT/JJEDI en Atlanta (KATL), aproximación ITAWT-ITAWA-PUDYE-TTATT-IDEED en Portsmouth (KPSM) y secuencia SPICY-BARBQ-RIBBS en Kansas City (KMCI).',
    },
  },
};
