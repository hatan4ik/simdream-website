import type { WorldRoute } from '@/lib/data/experience-routes';

/** Chief Pilot's Logbook expansion (Asia-Pacific, Middle East & Aegean): RJBB/VMMC/WADD, RKPK/RCSS/RJFF, OJAQ/HESH/OOMS, LGRP/LGSR/LCPH. */
export const EXPANSION_ROUTES_EAST: WorldRoute[] = [
  {
    id: 'route-ring-of-fire-sea',
    addonId: 'addon-ring-of-fire-sea',
    region: 'asia_pacific',
    difficulty: 3,
    icon: 'Globe',
    airports: [
      { icao: 'RJBB', iata: 'KIX' },
      { icao: 'VMMC', iata: 'MFM' },
      { icao: 'WADD', iata: 'DPS' },
    ],
    copy: {
      en: {
        title: 'Ring of Fire & Ocean-Built Runways',
        tagline: 'Runways engineered out of the sea and tropical volcanoes on short final.',
        pilotNote:
          'Landing on an island built specifically to hold your runway plays tricks on your depth perception: there is no ground texture until the numbers arrive, just open water. Kansai, Macau and Bali are three of the finest engineering and scenic approaches in Asia.',
        airports: [
          { name: 'Osaka Kansai', sight: 'An international airport built on a man-made island five kilometres out in Osaka Bay' },
          { name: 'Macau', sight: 'A runway reclaimed from the Pearl River Delta, linked to Taipa Island by two taxiway bridges' },
          { name: 'Bali Ngurah Rai', sight: 'Turning final over Indian Ocean surf breaks and Uluwatu cliffs with volcanic Mount Agung behind the bay' },
        ],
        bestFor: ['Far-East travellers', 'Engineering fans', 'Sunset flyers'],
      },
      he: {
        title: 'טבעת האש ומסלולים בלב הים',
        tagline: 'מסלולים שנבנו מתוך האוקיינוס והרי געש טרופיים בפיינל קצר.',
        pilotNote:
          'נחיתה על אי מלאכותי שנבנה במיוחד למסלול מתעתעת בתפיסת העומק: עד רגע הנגיעה אין קרקע מתחת לאף, רק מים פתוחים. קנסאי, מקאו ובאלי הם שלושה מסיפורי ההנדסה והנוף המרשימים באסיה.',
        airports: [
          { name: 'אוסקה קנסאי', sight: 'שדה בינלאומי שלם שנבנה על אי מלאכותי חמישה קילומטרים בתוך מפרץ אוסקה' },
          { name: 'מקאו', sight: 'מסלול שיובש מדלתת נהר הפנינה ומחובר לאי טאיפה באמצעות שני גשרי הסעה' },
          { name: 'באלי נגורה ראי', sight: 'פנייה לפיינל מעל גלי האוקיינוס ההודי וצוקי אולוואטו כשהר הגעש אגונג ברקע' },
        ],
        bestFor: ['מטיילי המזרח הרחוק', 'חובבי הנדסה ותעופה', 'טיסות שקיעה'],
      },
      ru: {
        title: 'Огненное кольцо и полосы в океане',
        tagline: 'Полосы, отвоёванные у моря, и тропические вулканы на прямой.',
        pilotNote:
          'Посадка на искусственный остров, созданный ради одной полосы, обманывает чувство высоты: до самых цифр под носом только открытая вода. Кансай, Макао и Бали — три выдающихся инженерных и пейзажных захода Азии.',
        airports: [
          { name: 'Осака Кансай', sight: 'Международный аэропорт на искусственном острове в пяти километрах от берега в заливе Осака' },
          { name: 'Макао', sight: 'Насыпная полоса в дельте Жемчужной реки, соединённая с островом Тайпа двумя рулёжными мостами' },
          { name: 'Бали Нгурах-Рай', sight: 'Разворот на прямую над прибоем Индийского океана и утёсами Улувату с вулканом Агунг на горизонте' },
        ],
        bestFor: ['Путешественники по Азии', 'Любители инженерии', 'Закатные полёты'],
      },
      fr: {
        title: 'Ceinture de feu et pistes sur la mer',
        tagline: 'Des pistes gagnées sur l’océan et des volcans tropicaux en courte finale.',
        pilotNote:
          'Se poser sur une île bâtie exprès pour porter la piste trompe la perception de hauteur : jusqu’au seuil, il n’y a que de l’eau libre. Kansai, Macao et Bali réunissent parmi les plus belles prouesses d’ingénierie et de paysage d’Asie.',
        airports: [
          { name: 'Osaka Kansai', sight: 'Un aéroport international entier construit sur une île artificielle à cinq kilomètres au large de la baie d’Osaka' },
          { name: 'Macao', sight: 'Une piste gagnée sur le delta de la rivière des Perles, reliée à l’île de Taipa par deux ponts de roulage' },
          { name: 'Bali Ngurah Rai', sight: 'Dernier virage au-dessus des rouleaux de l’océan Indien et d’Uluwatu, le volcan Agung au loin' },
        ],
        bestFor: ['Voyageurs en Asie', 'Passionnés d’ingénierie', 'Vols au couchant'],
      },
      ar: {
        title: 'حزام النار ومدارج وسط البحر',
        tagline: 'مدارج أُنشئت فوق مياه المحيط وبراكين استوائية في المقاربة الأخيرة.',
        pilotNote:
          'الهبوط على جزيرة صُنعت خصيصاً لتحمل المدرج يخدع إحساسك بالارتفاع: لا توجد معالم أرضية حتى تظهر أرقام المدرج، فقط مياه مفتوحة. كانساي وماكاو وبالي من أروع قصص الهندسة والمشاهد الجوية في آسيا.',
        airports: [
          { name: 'أوساكا كانساي', sight: 'مطار دولي كامل مبني على جزيرة اصطناعية على بُعد 5 كيلومترات داخل خليج أوساكا' },
          { name: 'ماكاو', sight: 'مدرج مستصلح من دلتا نهر اللؤلؤ يرتبط بجزيرة تايبا عبر جسرين للممرات الأرضية' },
          { name: 'بالي نغوراه راي', sight: 'انعطاف نهائي فوق أمواج المحيط الهندي ومنحدرات أولواتو وجبل أغونغ البركاني خلف الخليج' },
        ],
        bestFor: ['مسافرو الشرق الأقصى', 'عشاق الهندسة', 'رحلات الغروب'],
      },
      es: {
        title: 'Anillo de Fuego y Pistas en el Mar',
        tagline: 'Pistas ganadas al océano y volcanes tropicales en final corta.',
        pilotNote:
          'Aterrizar sobre una isla construida solo para sostener la pista engaña tu percepción de altura: no hay referencias de terreno hasta que aparecen los números, solo mar abierto. Kansai, Macao y Bali reúnen tres grandes obras de ingeniería y paisaje en Asia.',
        airports: [
          { name: 'Osaka Kansai', sight: 'Un aeropuerto internacional entero levantado sobre una isla artificial a cinco kilómetros en la bahía de Osaka' },
          { name: 'Macao', sight: 'Pista ganada al delta del río de las Perlas y unida a la isla de Taipa por dos puentes de rodaje' },
          { name: 'Bali Ngurah Rai', sight: 'Viraje a final sobre las olas del Índico y los acantilados de Uluwatu con el volcán Agung al fondo' },
        ],
        bestFor: ['Viajeros por Asia', 'Amantes de la ingeniería', 'Vuelos al atardecer'],
      },
      de: {
        title: 'Pazifischer Feuerring & Pisten im Meer',
        tagline: 'Dem Meer abgerungene Landebahnen und tropische Vulkane im kurzen Endanflug.',
        pilotNote:
          'Auf einer künstlichen Insel zu landen, die nur für die Piste aufgeschüttet wurde, täuscht das Höhengefühl: Bis zur Schwelle liegt nur offenes Wasser unter der Nase. Kansai, Macau und Bali gehören zu den faszinierendsten Ingenieursleistungen Asiens.',
        airports: [
          { name: 'Osaka Kansai', sight: 'Ein kompletter Großflughafen auf einer künstlichen Insel fünf Kilometer draußen in der Bucht von Osaka' },
          { name: 'Macau', sight: 'Eine im Perlflussdelta aufgeschüttete Piste, über zwei Rollbrücken mit der Insel Taipa verbunden' },
          { name: 'Bali Ngurah Rai', sight: 'Endanflug über die Brandung des Indischen Ozeans und die Klippen von Uluwatu mit dem Vulkan Agung im Hintergrund' },
        ],
        bestFor: ['Asien-Reisende', 'Technik-Begeisterte', 'Sonnenuntergangs-Flüge'],
      },
    },
  },
  {
    id: 'route-east-asia-insiders',
    addonId: 'addon-east-asia-insiders',
    region: 'asia_pacific',
    difficulty: 4,
    icon: 'Compass',
    airports: [
      { icao: 'RKPK', iata: 'PUS' },
      { icao: 'RCSS', iata: 'TSA' },
      { icao: 'RJFF', iata: 'FUK' },
    ],
    copy: {
      en: {
        title: 'East Asia’s Insider Approaches',
        tagline: 'Three approaches tourists never hear about — until they hear crews brief them.',
        pilotNote:
          'Everyone knows Kai Tak, but ask a 737 captain who flies East Asia what really sharpens your scan and they will name Busan’s 18R circling approach. You fly straight toward the ridge, break off visually, and roll out lined up over the city. Quietly one of the best hand-flying tests in the world.',
        airports: [
          { name: 'Busan Gimhae', sight: 'The famous Circle-to-Land Runway 18R: up a river valley toward a mountain wall, then a tight visual U-turn between hills and towers' },
          { name: 'Taipei Songshan', sight: 'Downtown Taipei arrival skimming past Taipei 101 and the Keelung River into a tight mountain-ringed basin' },
          { name: 'Fukuoka', sight: 'One of the busiest single-runway city airports on Earth, descending over Hakata Bay straight down downtown avenues' },
        ],
        bestFor: ['Experienced sim pilots', 'Kai Tak fans', 'Precision-flying lovers'],
      },
      he: {
        title: 'גישות המקצוענים של מזרח אסיה',
        tagline: 'שלוש גישות שתיירים לא מכירים — עד שהם שומעים את התדריך של הצוות.',
        pilotNote:
          'כולם מכירים את קאי טאק, אבל שאלו קברניט 737 שטס במזרח אסיה מה באמת מחדד את היד והוא יזכיר את ההקפה למסלול 18R בבוסאן. טסים ישירות אל רכס ההרים, שוברים ויזואלית ומתיישרים מעל העיר. בשקט, אחד ממבחני ההטסה הידנית הטובים בעולם.',
        airports: [
          { name: 'בוסאן גימהה', sight: 'הקפת Circle-to-Land מפורסמת למסלול 18R: מעלה עמק הנהר מול קיר הרים ופניית פרסה ויזואלית צפופה' },
          { name: 'טאיפיי סונגשאן', sight: 'גישה למרכז העיר ליד מגדל טאיפיי 101 ונהר קילונג אל אגן מוקף הרים' },
          { name: 'פוקואוקה', sight: 'אחד משדות המסלול היחיד העמוסים בעולם — ירידה מעל מפרץ האקטה ישר אל שדרות מרכז העיר' },
        ],
        bestFor: ['טייסי סימולטור מנוסים', 'חובבי קאי טאק', 'חובבי הטסה מדויקת'],
      },
      ru: {
        title: 'Секретные заходы Восточной Азии',
        tagline: 'Три захода, о которых туристы не знают — пока не услышат брифинг экипажа.',
        pilotNote:
          'Кайтак знают все, но спросите командира 737 в Восточной Азии, что по-настоящему оттачивает технику — он назовёт круг на полосу 18R в Пусане. Вы идёте прямо на горную стену, отворачиваете визуально и выходите на полосу над городом. Один из лучших тестов ручного пилотирования в мире.',
        airports: [
          { name: 'Пусан Кимхэ', sight: 'Знаменитый Circle-to-Land на полосу 18R: вдоль долины реки к горной стене и тесный визуальный разворот между холмами' },
          { name: 'Тайбэй Суншань', sight: 'Заход в центр города мимо небоскрёба Тайбэй 101 и реки Килунг в тесную горную котловину' },
          { name: 'Фукуока', sight: 'Один из самых загруженных однополосных городских аэропортов мира: снижение над заливом Хаката прямо вдоль проспектов' },
        ],
        bestFor: ['Опытные сим-пилоты', 'Поклонники Кайтака', 'Любители точного пилотирования'],
      },
      fr: {
        title: 'Les approches secrètes d’Asie de l’Est',
        tagline: 'Trois approches inconnues des touristes, mais redoutées au briefing des équipages.',
        pilotNote:
          'Tout le monde connaît Kai Tak, mais demandez à un commandant 737 en Asie de l’Est ce qui aiguise vraiment le pilotage : il citera la manœuvre à vue 18R de Busan. On fonce vers la crête, on décroche à vue et on s’aligne sur la ville. Un des meilleurs tests de vol manuel au monde.',
        airports: [
          { name: 'Busan Gimhae', sight: 'Le célèbre Circle-to-Land piste 18R : remontée de vallée face au relief puis demi-tour à vue serré entre collines et tours' },
          { name: 'Taipei Songshan', sight: 'Arrivée en centre-ville près de Taipei 101 et de la rivière Keelung dans une cuvette entourée de sommets' },
          { name: 'Fukuoka', sight: 'L’un des aéroports urbains à piste unique les plus denses au monde, descente par la baie de Hakata au-dessus des avenues' },
        ],
        bestFor: ['Pilotes sim expérimentés', 'Fans de Kai Tak', 'Amateurs de précision'],
      },
      ar: {
        title: 'مقاربات الخبراء في شرق آسيا',
        tagline: 'ثلاث مقاربات لا يسمع بها السياح — حتى يحضروا إحاطة الطاقم.',
        pilotNote:
          'الجميع يعرف كاي تاك، لكن اسأل أي قبطان 737 يطير في شرق آسيا عمّا يصقل مهارة اليد فعلاً وسيذكر لك الدوران البصري إلى المدرج 18R في بوسان. تتجه نحو الجدار الجبلي ثم تنعطف بصرياً لتصطف فوق المدينة. أحد أفضل اختبارات الطيران اليدوي في العالم.',
        airports: [
          { name: 'بوسان غيمهاي', sight: 'مقاربة Circle-to-Land الشهيرة للمدرج 18R: صعوداً في وادي النهر أمام الجبال ثم دوران بصري ضيق بين التلال والأبراج' },
          { name: 'تايبيه سونغشان', sight: 'وصول إلى قلب المدينة بمحاذاة برج تايبيه 101 ونهر كيلونغ داخل حوض تحيط به القمم' },
          { name: 'فوكوكا', sight: 'أحد أكثر المطارات الحضرية ذات المدرج الواحد ازدحاماً في العالم، هبوط فوق خليج هاكاتا مباشرة نحو شوارع المدينة' },
        ],
        bestFor: ['طيارو المحاكاة المتمرسون', 'عشاق كاي تاك', 'محبو الدقة في الطيران'],
      },
      es: {
        title: 'Aproximaciones Secretas de Asia Oriental',
        tagline: 'Tres aproximaciones que los turistas desconocen hasta escuchar el briefing de cabina.',
        pilotNote:
          'Todos conocen Kai Tak, pero pregunta a un comandante de 737 en Asia Oriental qué afila de verdad la mano y nombrará el circuito visual a la 18R de Busán. Vuelas directo hacia la sierra, rompes a vista y sales alineado sobre la ciudad. Una de las mejores pruebas de vuelo manual del mundo.',
        airports: [
          { name: 'Busán Gimhae', sight: 'El célebre Circle-to-Land a la pista 18R: remonta el valle hacia el muro montañoso y completa un giro visual ceñido entre colinas' },
          { name: 'Taipéi Songshan', sight: 'Llegada urbana rozando el rascacielos Taipéi 101 y el río Keelung hacia una cuenca rodeada de cumbres' },
          { name: 'Fukuoka', sight: 'Uno de los aeropuertos urbanos de pista única más concurridos del planeta, descendiendo por la bahía de Hakata sobre las avenidas' },
        ],
        bestFor: ['Pilotos de simulador avanzados', 'Fans de Kai Tak', 'Amantes de la precisión'],
      },
      de: {
        title: 'Ostasiens Insider-Anflüge',
        tagline: 'Drei Anflüge, von denen Urlauber nichts ahnen – bis sie das Crew-Briefing hören.',
        pilotNote:
          'Jeder kennt Kai Tak, aber fragen Sie einen 737-Kapitän in Ostasien, was wirklich präzises Handfliegen verlangt: Er nennt das Circle-to-Land auf Piste 18R in Busan. Man fliegt auf die Bergwand zu, dreht nach Sicht eng ab und richtet sich über der Stadt aus. Eine der besten Handflug-Prüfungen der Welt.',
        airports: [
          { name: 'Busan Gimhae', sight: 'Das berühmte Circle-to-Land auf Piste 18R: das Flusstal hinauf auf die Bergkette zu, dann eine enge Sichtkehre zwischen Hügeln' },
          { name: 'Taipeh Songshan', sight: 'Innenstadt-Anflug vorbei an Taipei 101 und dem Keelung-Fluss in einen von Bergen umschlossenen Kessel' },
          { name: 'Fukuoka', sight: 'Einer der verkehrsreichsten Einbahn-Stadtflughäfen der Erde – Sinkflug über die Hakata-Bucht direkt über den Boulevards' },
        ],
        bestFor: ['Erfahrene Sim-Piloten', 'Kai-Tak-Fans', 'Präzisions-Enthusiasten'],
      },
    },
  },
  {
    id: 'route-red-sea-rift',
    addonId: 'addon-red-sea-rift',
    region: 'africa_middle_east',
    difficulty: 2,
    icon: 'Globe',
    airports: [
      { icao: 'OJAQ', iata: 'AQJ' },
      { icao: 'HESH', iata: 'SSH' },
      { icao: 'OOMS', iata: 'MCT' },
    ],
    copy: {
      en: {
        title: 'Red Sea Rift & Spice Route Skies',
        tagline: 'Follow the Great Rift Valley from red desert canyons to coral reefs and the Gulf of Oman.',
        pilotNote:
          'You do not have to cross an ocean for extraordinary geography. In crisp desert air you can see sixty miles ahead: coral reefs glowing bright turquoise under the nose in Sinai, and Oman’s dark Al Hajar mountains dropping straight into the sea at Muscat.',
        airports: [
          { name: 'Aqaba King Hussein', sight: 'Descending down the Wadi Araba canyon between red granite walls with the Gulf of Aqaba opening ahead' },
          { name: 'Sharm el-Sheikh', sight: 'Sweeping over the turquoise coral walls of Ras Mohammed and Tiran Island with Sinai peaks behind the runway' },
          { name: 'Muscat International', sight: 'Threading between the bronze Al Hajar mountain ridge and the Gulf of Oman along ancient maritime trade lanes' },
        ],
        bestFor: ['First-time pilots', 'Families', 'Desert & sea scenery'],
      },
      he: {
        title: 'השבר הסורי-אפריקאי ושמי הים האדום',
        tagline: 'לאורך הבקע הגדול מקניוני המדבר האדומים אל שוניות האלמוגים ומפרץ עומאן.',
        pilotNote:
          'לא צריך לחצות אוקיינוס כדי לראות גאוגרפיה עוצמתית. באוויר המדברי הצלול רואים שישים מייל קדימה: שוניות אלמוגים בטורקיז בוהק מתחת לחרטום בסיני, והרי אל-חג׳אר של עומאן צונחים ישר אל הים במוסקט.',
        airports: [
          { name: 'עקבה המלך חוסיין', sight: 'ירידה בתוך קניון הערבה בין קירות גרניט אדומים כשמפרץ אילת נפתח ישר מול החרטום' },
          { name: 'שארם א-שייח׳', sight: 'גלישה מעל שוניות הטורקיז של ראס מוחמד ואי טיראן כשפסגות סיני מאחורי המסלול' },
          { name: 'מוסקט בינלאומי', sight: 'נתיב בין רכס אל-חג׳אר החום למפרץ עומאן לאורך נתיבי הסחר הימיים העתיקים' },
        ],
        bestFor: ['טייסים בפעם הראשונה', 'משפחות', 'נופי מדבר וים'],
      },
      ru: {
        title: 'Рифт Красного моря и пути пряностей',
        tagline: 'Вдоль Великой рифтовой долины от красных каньонов к коралловым рифам и Оманскому заливу.',
        pilotNote:
          'Не обязательно пересекать океан ради мощной географии. В чистом пустынном воздухе видно на шестьдесят миль вперёд: бирюзовые рифы Синая прямо под носом и тёмные горы Аль-Хаджар в Омане, обрывающиеся прямо в море у Маската.',
        airports: [
          { name: 'Акаба', sight: 'Снижение по каньону Вади-Араба между красными гранитными стенами к сверкающему заливу Акаба' },
          { name: 'Шарм-эш-Шейх', sight: 'Проход над бирюзовыми рифами Рас-Мохаммеда и острова Тиран на фоне вершин Синая' },
          { name: 'Маскат', sight: 'Заход между бронзовым хребтом Аль-Хаджар и Оманским заливом вдоль древних морских путей' },
        ],
        bestFor: ['Новички', 'Семьи', 'Пейзажи пустыни и моря'],
      },
      fr: {
        title: 'Rift de la mer Rouge et route des épices',
        tagline: 'Suivez la vallée du Rift, des canyons rouges aux récifs coralliens et au golfe d’Oman.',
        pilotNote:
          'Nul besoin de traverser un océan pour des reliefs spectaculaires. Dans l’air limpide du désert, la visibilité porte à soixante milles : les récifs turquoise du Sinaï sous le nez, puis la muraille sombre du Hajar plongeant dans la mer à Mascate.',
        airports: [
          { name: 'Aqaba Roi-Hussein', sight: 'Descente dans le couloir du Wadi Araba entre parois de granit rouge face au golfe d’Aqaba' },
          { name: 'Charm el-Cheikh', sight: 'Survol des récifs turquoise de Ras Mohammed et de l’île de Tiran avec les sommets du Sinaï en toile de fond' },
          { name: 'Mascate', sight: 'Approche entre la chaîne bronze d’Al Hajar et le golfe d’Oman le long des anciennes routes maritimes' },
        ],
        bestFor: ['Premiers vols', 'Familles', 'Paysages de désert et de mer'],
      },
      ar: {
        title: 'أخدود البحر الأحمر وطريق التوابل',
        tagline: 'اتبع الوادي المتصدع من أودية الصحراء الحمراء إلى الشعاب المرجانية وخليج عُمان.',
        pilotNote:
          'لا تحتاج إلى عبور محيط لتشاهد جغرافيا مذهلة. في هواء الصحراء الصافي تمتد الرؤية لـ 60 ميلاً أمامك: شعاب مرجانية فيروزية تتلألأ تحت مقدمة الطائرة في سيناء، وجبال الحجر الداكنة تنحدر مباشرة نحو البحر في مسقط.',
        airports: [
          { name: 'العقبة الملك حسين', sight: 'هبوط عبر وادي عربة بين جدران الغرانيت الحمراء بينما ينفتح خليج العقبة أمامك مباشرة' },
          { name: 'شرم الشيخ', sight: 'تحليق فوق الشعاب الفيروزية لرأس محمد وجزيرة تيران وقمم سيناء الشاهقة خلف المدرج' },
          { name: 'مسقط الدولي', sight: 'مسار بين سلسلة جبال الحجر البرونزية وخليج عُمان على امتداد طرق الملاحة القديمة' },
        ],
        bestFor: ['الطيارون لأول مرة', 'العائلات', 'مشاهد الصحراء والبحر'],
      },
      es: {
        title: 'Valle del Rift y Ruta del Mar Rojo',
        tagline: 'Sigue la gran falla desde cañones rojos hasta arrecifes de coral y el golfo de Omán.',
        pilotNote:
          'No hace falta cruzar un océano para disfrutar de una geografía imponente. En el aire limpio del desierto ves sesenta millas por delante: arrecifes turquesa bajo el morro en el Sinaí y las montañas de Al Hajar cayendo directas al mar en Mascate.',
        airports: [
          { name: 'Áqaba Rey Husein', sight: 'Descenso por el cañón de Wadi Araba entre paredes de granito rojo hacia el golfo de Áqaba' },
          { name: 'Sharm el-Sheij', sight: 'Sobre los arrecifes turquesa de Ras Mohammed y la isla de Tirán con las cumbres del Sinaí detrás' },
          { name: 'Mascate Internacional', sight: 'Paso entre la sierra bronce de Al Hajar y el golfo de Omán siguiendo las antiguas rutas marítimas' },
        ],
        bestFor: ['Pilotos por primera vez', 'Familias', 'Paisajes de desierto y mar'],
      },
      de: {
        title: 'Rotes Meer & Himmel der Gewürzroute',
        tagline: 'Entlang des Großen Grabenbruchs von roten Wüstenschluchten zu Korallenriffen und dem Golf von Oman.',
        pilotNote:
          'Für gewaltige Landschaft muss man keinen Ozean überqueren. In der klaren Wüstenluft sieht man sechzig Meilen weit: türkisfarbene Korallenriffe unter der Nase im Sinai und das dunkle Hadschar-Gebirge, das bei Maskat direkt ins Meer abfällt.',
        airports: [
          { name: 'Akaba King Hussein', sight: 'Sinkflug durch das Wadi Araba zwischen roten Granitwänden direkt auf den Golf von Akaba zu' },
          { name: 'Scharm el-Scheich', sight: 'Über die türkisfarbenen Riffe von Ras Mohammed und der Insel Tiran mit den Sinai-Gipfeln hinter der Piste' },
          { name: 'Maskat International', sight: 'Zwischen dem bronzefarbenen Hadschar-Gebirge und dem Golf von Oman entlang alter Seehandelswege' },
        ],
        bestFor: ['Erstflieger', 'Familien', 'Wüsten- und Meerpanorama'],
      },
    },
  },
  {
    id: 'route-aegean-meltemi',
    addonId: 'addon-aegean-meltemi',
    region: 'europe',
    difficulty: 3,
    icon: 'Globe',
    airports: [
      { icao: 'LGRP', iata: 'RHO' },
      { icao: 'LGSR', iata: 'JTR' },
      { icao: 'LCPH', iata: 'PFO' },
    ],
    copy: {
      en: {
        title: 'Aegean Meltemi: Tel Aviv’s Classic Holiday Run',
        tagline: 'The three sun-drenched approaches Israeli 737 crews fly every summer morning.',
        pilotNote:
          'Between May and October, half the fleet at Ben Gurion spends its mornings on these exact approaches. Santorini’s volcanic caldera off the left window and a lively Meltemi crosswind in Rhodes make for a joyful, sun-lit flight that feels instantly familiar.',
        airports: [
          { name: 'Rhodes Diagoras', sight: 'Sweeping past medieval harbour walls onto Runway 24 beside the Aegean surf in brisk summer crosswinds' },
          { name: 'Santorini Thira', sight: 'Banking past the sunken volcanic caldera and whitewashed cliff villages of Oia onto a short, sloped island strip' },
          { name: 'Paphos, Cyprus', sight: 'Low coastal arrival past Aphrodite’s Rock onto Cyprus’s westernmost runway, forty minutes from Ben Gurion' },
        ],
        bestFor: ['Couples', 'Greek-island lovers', 'First-time visual flyers'],
      },
      he: {
        title: 'רוחות המלטמי בים האגאי: קלאסיקת הקיץ מנתב״ג',
        tagline: 'שלוש הגישות שטופות השמש שצוותי ה-737 מישראל טסים בכל בוקר קיץ.',
        pilotNote:
          'בין מאי לאוקטובר חצי מהצי בנתב״ג מבלה את הבוקר בדיוק בגישות האלה. הקלדרה הגעשית של סנטוריני בחלון השמאלי ורוח צד ערה של מלטמי ברודוס יוצרות טיסה שטופת שמש שמרגישה מוכרת מהרגע הראשון.',
        airports: [
          { name: 'רודוס דיאגורס', sight: 'פנייה לאורך חומות הנמל העתיק אל מסלול 24 לצד גלי הים האגאי ברוחות צד קיציות' },
          { name: 'סנטוריני תירה', sight: 'הטיה מעל הקלדרה הגעשית והכפרים הלבנים של אויה אל מסלול אי קצר ומשופע' },
          { name: 'פאפוס, קפריסין', sight: 'גישה חופית נמוכה ליד סלע אפרודיטה אל המסלול המערבי של קפריסין, ארבעים דקות מנתב״ג' },
        ],
        bestFor: ['זוגות', 'אוהבי איי יוון', 'טייסים ויזואליים מתחילים'],
      },
      ru: {
        title: 'Эгейский мельтеми: летняя классика из Тель-Авива',
        tagline: 'Три солнечных захода, которые израильские экипажи 737 выполняют каждое летнее утро.',
        pilotNote:
          'С мая по октябрь половина флота из Бен-Гуриона проводит утро именно на этих заходах. Кальдера Санторини в левом окне и живой летний ветер мельтеми на Родосе дарят солнечный полёт, который сразу кажется родным.',
        airports: [
          { name: 'Родос Диагорас', sight: 'Заход мимо средневековых стен гавани на полосу 24 у самого прибоя при свежем боковом ветре' },
          { name: 'Санторини Тира', sight: 'Разворот мимо вулканической кальдеры и белых домиков Ии на короткую островную полосу с уклоном' },
          { name: 'Пафос, Кипр', sight: 'Низкий прибрежный заход мимо скалы Афродиты на западную полосу Кипра в сорока минутах от Бен-Гуриона' },
        ],
        bestFor: ['Пары', 'Любители греческих островов', 'Первый визуальный полёт'],
      },
      fr: {
        title: 'Meltem égéen : les classiques d’été depuis Tel-Aviv',
        tagline: 'Les trois approches ensoleillées que les équipages de 737 volent chaque matin d’été.',
        pilotNote:
          'De mai à octobre, la moitié de la flotte au départ de Ben Gourion passe ses matinées sur ces pistes. La caldeira de Santorin par le hublot gauche et un meltem soutenu de travers à Rhodes offrent un vol lumineux et familier dès la première minute.',
        airports: [
          { name: 'Rhodes Diagoras', sight: 'Passage devant les remparts médiévaux vers la piste 24 au bord des vagues, sous un vif vent de travers' },
          { name: 'Santorin Thira', sight: 'Virage devant la caldeira volcanique et les villages blancs d’Oia vers une piste insulaire courte et en pente' },
          { name: 'Paphos, Chypre', sight: 'Arrivée côtière basse devant le rocher d’Aphrodite, à quarante minutes de Ben Gourion' },
        ],
        bestFor: ['Couples', 'Amoureux des îles grecques', 'Premiers vols à vue'],
      },
      ar: {
        title: 'رياح بحر إيجة: رحلات الصيف الكلاسيكية',
        tagline: 'ثلاث مقاربات مشمسة تطير إليها أطقم بوينغ 737 كل صباح صيفي.',
        pilotNote:
          'بين مايو وأكتوبر يقضي نصف الأسطول صباحه في هذه المقاربات تحديداً. فوهة سانتوريني البركانية على النافذة اليسرى والرياح الجانبية النشطة في رودس تمنحك رحلة مشمسة ومفعمة بالحيوية تبدو مألوفة من اللحظة الأولى.',
        airports: [
          { name: 'رودس دياغوراس', sight: 'مقاربة بمحاذاة أسوار الميناء التاريخي نحو المدرج 24 بجانب أمواج بحر إيجة مع رياح جانبية صيفية' },
          { name: 'سانتوريني ثيرا', sight: 'انعطاف أمام الفوهة البركانية والقرى البيضاء في أويا نحو مدرج جزيري قصير ومنحدر' },
          { name: 'بافوس، قبرص', sight: 'وصول ساحلي منخفض بمحاذاة صخرة أفروديت إلى المدرج الغربي لقبرص على بعد 40 دقيقة من بن غوريون' },
        ],
        bestFor: ['الأزواج', 'عشاق الجزر اليونانية', 'المبتدئون في الطيران البصري'],
      },
      es: {
        title: 'Meltemi del Egeo: Los Clásicos de Verano desde Tel Aviv',
        tagline: 'Las tres aproximaciones soleadas que las tripulaciones de 737 vuelan cada mañana de verano.',
        pilotNote:
          'De mayo a octubre, media flota de Ben Gurión pasa las mañanas en estas mismas aproximaciones. La caldera volcánica de Santorini por la ventanilla izquierda y un meltemi cruzado en Rodas regalan un vuelo luminoso que resulta familiar al instante.',
        airports: [
          { name: 'Rodas Diágoras', sight: 'Pasada frente a las murallas medievales hacia la pista 24 junto al oleaje del Egeo con viento cruzado' },
          { name: 'Santorini Thira', sight: 'Viraje sobre la caldera volcánica y los pueblos blancos de Oia hacia una pista insular corta y con pendiente' },
          { name: 'Pafos, Chipre', sight: 'Llegada costera baja junto a la Roca de Afrodita hacia la pista occidental de Chipre, a cuarenta minutos de Ben Gurión' },
        ],
        bestFor: ['Parejas', 'Amantes de las islas griegas', 'Primer vuelo visual'],
      },
      de: {
        title: 'Ägäis-Meltemi: Sommerklassiker ab Tel Aviv',
        tagline: 'Die drei sonnenverwöhnten Anflüge, die 737-Crews jeden Sommermorgen fliegen.',
        pilotNote:
          'Zwischen Mai und Oktober verbringt die halbe Flotte ab Ben Gurion ihre Vormittage genau auf diesen Anflügen. Santorinis Vulkankrater am linken Seitenfenster und ein lebhafter Meltemi-Seitenwind auf Rhodos sorgen für einen sonnigen, sofort vertrauten Flug.',
        airports: [
          { name: 'Rhodos Diagoras', sight: 'Vorbei an mittelalterlichen Hafenmauern auf Piste 24 direkt an der Ägäis-Brandung bei frischem Seitenwind' },
          { name: 'Santorini Thira', sight: 'Kurve entlang der Vulkankaldera und der weißen Dörfer von Oia auf eine kurze, geneigte Inselpiste' },
          { name: 'Paphos, Zypern', sight: 'Tiefer Küstenanflug vorbei am Aphrodite-Felsen auf Zyperns westlichste Piste, vierzig Minuten von Ben Gurion' },
        ],
        bestFor: ['Paare', 'Griechenland-Fans', 'Sichtflug-Einsteiger'],
      },
    },
  },
];
