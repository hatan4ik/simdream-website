import type { WorldRoute } from '@/lib/data/experience-routes';

/** Chief Pilot's Logbook expansion (West & Historic): LLET/EDDI/LGAT, LICR/LIRN/LICC, SAWH/SCCI/SAZS, EINN/LPLA/CYQX. */
export const EXPANSION_ROUTES_WEST: WorldRoute[] = [
  {
    id: 'route-lost-runways',
    addonId: 'addon-lost-runways',
    region: 'extreme',
    difficulty: 4,
    icon: 'Compass',
    airports: [
      { icao: 'LLET', iata: 'ETH' },
      { icao: 'EDDI', iata: 'THF' },
      { icao: 'LGAT', iata: 'ATH' },
    ],
    copy: {
      en: {
        title: 'Runways Lost to Time',
        tagline: 'Three legendary city-centre runways erased from the charts — only the simulator turns back the clock.',
        pilotNote:
          'No airliner will ever touch down on these three runways again. Every Israeli remembers rolling to a stop in Old Eilat fifty metres from the hotels, and Tempelhof kept an entire city alive with an aircraft landing every ninety seconds. In the flight deck, history is still open for traffic.',
        airports: [
          { name: 'Eilat Old City (1949–2019)', sight: 'Down the Arava valley between the Edom mountains and resort rooftops onto a 1,900-metre downtown strip' },
          { name: 'Berlin Tempelhof (1923–2008)', sight: 'Heart of the 1948 Berlin Airlift: skimming Neukölln apartment roofs straight toward the curved limestone terminal' },
          { name: 'Athens Ellinikon (1938–2001)', sight: 'Sixty years of Greek aviation along the Saronic Gulf coast, banking past Glyfada onto Runway 33R' },
        ],
        bestFor: ['Aviation history buffs', 'Israeli nostalgia', 'Bucket-list gifts'],
      },
      he: {
        title: 'מסלולים שנעלמו מהמפה',
        tagline: 'שלושה מסלולים אגדיים בלב ערים שנסגרו לתמיד — רק בקוקפיט אפשר להחזיר את הזמן לאחור.',
        pilotNote:
          'שום מטוס נוסעים לא ינחת עוד על שלושת המסלולים האלה. כל ישראלי זוכר את הבלימה באילת הישנה חמישים מטר מהמלונות, ובטמפלהוף נחת מטוס כל תשעים שניות כדי להציל עיר שלמה במצור. בתא הטייס ההיסטוריה עדיין פתוחה לנחיתה.',
        airports: [
          { name: 'אילת הישן (1949–2019)', sight: 'ירידה בערבה בין הרי אדום לגגות המלונות אל מסלול עירוני באורך 1,900 מטר' },
          { name: 'ברלין טמפלהוף (1923–2008)', sight: 'לב הרכבת האווירית של 1948: גלישה מעל גגות נויקלן ישירות אל הטרמינל הקשתי' },
          { name: 'אתונה אליניקון (1938–2001)', sight: 'שישים שנות תעופה יוונית לאורך המפרץ הסרוני, פנייה מעל גליפדה אל מסלול 33R' },
        ],
        bestFor: ['חובבי היסטוריית תעופה', 'נוסטלגיה ישראלית', 'מתנות חלום'],
      },
      ru: {
        title: 'Полосы, ушедшие в историю',
        tagline: 'Три легендарные городские полосы, стёртые с современных карт — вернуть время может только симулятор.',
        pilotNote:
          'Ни один авиалайнер больше не коснётся этих трёх полос. Каждый израильтянин помнит торможение в старом Эйлате в пятидесяти метрах от отелей, а Темпельхоф спас целый город, принимая самолёты каждые девяносто секунд. В кабине история всё ещё открыта для посадки.',
        airports: [
          { name: 'Старый Эйлат (1949–2019)', sight: 'Снижение по долине Арава между горами Эдом и крышами отелей на городскую полосу длиной 1900 метров' },
          { name: 'Берлин Темпельхоф (1923–2008)', sight: 'Сердце Берлинского воздушного моста 1948 года: проход над крышами Нойкёльна к дугообразному терминалу' },
          { name: 'Афины Эллиникон (1938–2001)', sight: 'Шестьдесят лет греческой авиации вдоль Саронического залива и заход мимо Глифады на полосу 33R' },
        ],
        bestFor: ['Любители истории авиации', 'Ностальгия по старому Эйлату', 'Подарок мечты'],
      },
      fr: {
        title: 'Les pistes disparues des cartes',
        tagline: 'Trois pistes mythiques en plein centre-ville fermées à jamais : seul le simulateur remonte le temps.',
        pilotNote:
          'Aucun avion de ligne ne se posera plus sur ces trois pistes. En Israël, tout le monde se souvient du freinage à l’ancien aéroport d’Eilat à cinquante mètres des hôtels, et Tempelhof a nourri toute une ville avec un avion toutes les quatre-vingt-dix secondes. Dans le cockpit, l’histoire reste ouverte au trafic.',
        airports: [
          { name: 'Ancien Eilat (1949–2019)', sight: 'Descente par la vallée de l’Arava entre les monts d’Édom et les toits des hôtels sur une piste urbaine de 1 900 m' },
          { name: 'Berlin Tempelhof (1923–2008)', sight: 'Cœur du pont aérien de 1948 : survol rasant des immeubles de Neukölln face au terminal courbe en pierre' },
          { name: 'Athènes Ellinikon (1938–2001)', sight: 'Soixante ans d’aviation grecque le long du golfe Saronique, virage devant Glyfada vers la piste 33R' },
        ],
        bestFor: ['Passionnés d’histoire aéronautique', 'Nostalgie d’Eilat', 'Cadeaux mémorables'],
      },
      ar: {
        title: 'مدارج طواها الزمن',
        tagline: 'ثلاثة مدارج أسطورية في قلب المدن أُغلقت إلى الأبد — وحدها قمرة المحاكاة تعيد عقارب الساعة.',
        pilotNote:
          'لن تهبط أي طائرة ركاب على هذه المدارج الثلاثة مجدداً. يتذكر الجميع التوقف في مطار إيلات القديم على بعد 50 متراً من الفنادق، فيما أبقى مطار تيمبلهوف مدينة كاملة على قيد الحياة بهبوط طائرة كل 90 ثانية. داخل القمرة، لا يزال التاريخ مفتوحاً للهبوط.',
        airports: [
          { name: 'إيلات القديم (1949–2019)', sight: 'هبوط عبر وادي عربة بين جبال أدوم وأسطح الفنادق نحو مدرج وسط المدينة بطول 1,900 متر' },
          { name: 'برلين تيمبلهوف (1923–2008)', sight: 'قلب الجسر الجوي لبرلين عام 1948: تحليق فوق أسطح نويكولن مباشرة نحو المبنى الحجري المقوّس' },
          { name: 'أثينا إلينيكون (1938–2001)', sight: 'ستون عاماً من الطيران اليوناني على ساحل الخليج الساروني مع انعطاف فوق غليفادا نحو المدرج 33R' },
        ],
        bestFor: ['عشاق تاريخ الطيران', 'الحنين لمطار إيلات القديم', 'هدايا الأحلام'],
      },
      es: {
        title: 'Pistas Perdidas en el Tiempo',
        tagline: 'Tres pistas legendarias en pleno centro urbano borradas de las cartas: solo el simulador vuelve atrás.',
        pilotNote:
          'Ningún avión comercial volverá a tocar estas tres pistas. En Israel todos recuerdan frenar en el antiguo Eilat a cincuenta metros de los hoteles, y Tempelhof sostuvo a toda una ciudad con un aterrizaje cada noventa segundos. En cabina, la historia sigue abierta al tráfico.',
        airports: [
          { name: 'Antiguo Eilat (1949–2019)', sight: 'Descenso por el valle de Aravá entre los montes de Edom y los hoteles hacia una pista urbana de 1.900 metros' },
          { name: 'Berlín Tempelhof (1923–2008)', sight: 'Corazón del puente aéreo de 1948: rozando los tejados de Neukölln rumbo a la terminal semicircular' },
          { name: 'Atenas Ellinikon (1938–2001)', sight: 'Sesenta años de aviación griega junto al golfo Sarónico, virando frente a Glyfada hacia la pista 33R' },
        ],
        bestFor: ['Amantes de la historia aérea', 'Nostalgia israelí', 'Regalos de colección'],
      },
      de: {
        title: 'Vergessene Pisten der Geschichte',
        tagline: 'Drei legendäre Innenstadt-Pisten, die von den Karten verschwanden – nur der Simulator dreht die Zeit zurück.',
        pilotNote:
          'Kein Linienflugzeug wird diese drei Pisten je wieder berühren. In Israel erinnert sich jeder an das Abbremsen im alten Eilat fünfzig Meter neben den Hotels, und Tempelhof versorgte während der Luftbrücke im 90-Sekunden-Takt eine ganze Stadt. Im Cockpit bleibt Geschichte geöffnet.',
        airports: [
          { name: 'Eilat Altstadt (1949–2019)', sight: 'Durch das Arava-Tal zwischen Edom-Bergen und Hoteldächern auf die 1.900 Meter lange Stadtpiste' },
          { name: 'Berlin Tempelhof (1923–2008)', sight: 'Herz der Berliner Luftbrücke 1948: tief über Neuköllner Dächer direkt auf das geschwungene Terminal zu' },
          { name: 'Athen Ellinikon (1938–2001)', sight: 'Sechzig Jahre griechische Luftfahrt am Saronischen Golf, Kurve vorbei an Glyfada auf Piste 33R' },
        ],
        bestFor: ['Luftfahrt-Historiker', 'Israel-Nostalgie', 'Besondere Geschenke'],
      },
    },
  },
  {
    id: 'route-italian-volcanoes',
    addonId: 'addon-italian-volcanoes',
    region: 'europe',
    difficulty: 4,
    icon: 'Compass',
    airports: [
      { icao: 'LICR', iata: 'REG' },
      { icao: 'LIRN', iata: 'NAP' },
      { icao: 'LICC', iata: 'CTA' },
    ],
    copy: {
      en: {
        title: 'Italian Volcanoes & Strait of Messina',
        tagline: 'Active volcanoes off the wing and Europe’s toughest captain-only visual turn.',
        pilotNote:
          'Reggio Calabria Runway 33 requires a dedicated captain qualification in real life: you are curving around a hillside over the Strait of Messina until the very last moment. Pair it with Vesuvius and Etna, and you get the most dramatic hour of airline flying in Southern Europe.',
        airports: [
          { name: 'Reggio Calabria', sight: 'Low banked visual weave around the Calabrian hills over the Strait of Messina onto Runway 33' },
          { name: 'Naples Capodichino', sight: 'Across the Bay of Naples past Capri with Mount Vesuvius towering beside the city skyline' },
          { name: 'Catania Fontanarossa', sight: 'Coastal arrival along Sicily’s Ionian shore with snow-and-smoke-capped Mount Etna filling the windshield' },
        ],
        bestFor: ['Italy lovers', 'Visual-flying fans', 'Experienced sim pilots'],
      },
      he: {
        title: 'הרי הגעש של איטליה ומצר מסינה',
        tagline: 'הרי געש פעילים מחוץ לכנף והפנייה הוויזואלית הקשוחה ביותר באירופה.',
        pilotNote:
          'מסלול 33 ברג׳ו קלבריה דורש הסמכת קברניט מיוחדת במציאות: מתמרנים סביב הגבעות מעל מצר מסינה ומתיישרים רק שניות לפני הנגיעה. צרפו לזה את הווזוב ואת אטנה, ותקבלו את שעת הטיסה הדרמטית ביותר בדרום אירופה.',
        airports: [
          { name: 'רג׳ו קלבריה', sight: 'פנייה ויזואלית נמוכה וחדה סביב גבעות קלבריה מעל מצר מסינה אל מסלול 33' },
          { name: 'נאפולי קפודיקינו', sight: 'גישה מעל מפרץ נאפולי ואי קאפרי כשהר וזוב מתנשא מעל העיר' },
          { name: 'קטניה פונטנרוסה', sight: 'גישה חופית לאורך החוף היוני של סיציליה כשפסגת אטנה המעשנת ממלאת את השמשה' },
        ],
        bestFor: ['חובבי איטליה', 'חובבי טיסה ויזואלית', 'טייסי סימולטור מנוסים'],
      },
      ru: {
        title: 'Вулканы Италии и Мессинский пролив',
        tagline: 'Действующие вулканы у крыла и самый сложный визуальный разворот в Европе.',
        pilotNote:
          'Полоса 33 в Реджо-ди-Калабрии в реальности требует отдельного допуска командира: вы огибаете холмы над Мессинским проливом и выравниваете самолёт за секунды до касания. Добавьте Везувий и Этну — и получите самый драматичный час полёта в Южной Европе.',
        airports: [
          { name: 'Реджо-ди-Калабрия', sight: 'Низкий визуальный разворот вокруг калабрийских холмов над Мессинским проливом на полосу 33' },
          { name: 'Неаполь Каподикино', sight: 'Заход через Неаполитанский залив мимо Капри, с Везувием над городским горизонтом' },
          { name: 'Катания Фонтанаросса', sight: 'Прибрежный заход вдоль Ионического берега Сицилии с дымящейся Этной в лобовом стекле' },
        ],
        bestFor: ['Любители Италии', 'Поклонники визуальных полётов', 'Опытные сим-пилоты'],
      },
      fr: {
        title: 'Volcans d’Italie et détroit de Messine',
        tagline: 'Volcans actifs sous l’aile et le virage à vue le plus exigeant d’Europe.',
        pilotNote:
          'La piste 33 de Reggio de Calabre exige une qualification spécifique de commandant : on contourne la colline au-dessus du détroit de Messine avant de s’aligner au tout dernier moment. Ajoutez le Vésuve et l’Etna, et vous obtenez l’heure de vol la plus intense d’Europe du Sud.',
        airports: [
          { name: 'Reggio de Calabre', sight: 'Virage à vue rasant autour des collines de Calabre au-dessus du détroit de Messine vers la piste 33' },
          { name: 'Naples Capodichino', sight: 'Traversée de la baie de Naples devant Capri, avec le Vésuve dressé derrière la ville' },
          { name: 'Catane Fontanarossa', sight: 'Arrivée côtière sur la rive ionienne de la Sicile, l’Etna enneigé et fumant plein pare-brise' },
        ],
        bestFor: ['Amoureux de l’Italie', 'Fans de vol à vue', 'Pilotes sim expérimentés'],
      },
      ar: {
        title: 'براكين إيطاليا ومضيق ميسينا',
        tagline: 'براكين نشطة بجوار الجناح وأصعب انعطاف بصري للقباطنة في أوروبا.',
        pilotNote:
          'يتطلب المدرج 33 في ريجيو كالابريا تأهيلاً خاصاً للقبطان في الواقع: تنحني حول التلال فوق مضيق ميسينا وتعتدل قبل الملامسة بثوانٍ. أضف إلى ذلك فيزوف وإتنا، لتحصل على أكثر ساعات الطيران إثارة في جنوب أوروبا.',
        airports: [
          { name: 'ريجيو كالابريا', sight: 'انعطاف بصري منخفض حول تلال كالابريا فوق مضيق ميسينا نحو المدرج 33' },
          { name: 'نابولي كابوديكينو', sight: 'عبور خليج نابولي بمحاذاة كابري وجبل فيزوف يرتفع خلف أفق المدينة' },
          { name: 'كاتانيا فونتانا روسا', sight: 'مقاربة ساحلية على الشاطئ الأيوني لصقلية وبركان إتنا المدخّن يملأ الزجاج الأمامي' },
        ],
        bestFor: ['عشاق إيطاليا', 'محبو الطيران البصري', 'طيارو المحاكاة المتمرسون'],
      },
      es: {
        title: 'Volcanes de Italia y Estrecho de Mesina',
        tagline: 'Volcanes activos junto al ala y el viraje visual más exigente de Europa.',
        pilotNote:
          'La pista 33 de Regio de Calabria exige una habilitación especial de comandante en la vida real: rodeas la colina sobre el estrecho de Mesina y nivelas alas segundos antes del toque. Súmale el Vesubio y el Etna y tendrás la hora de vuelo más intensa del sur de Europa.',
        airports: [
          { name: 'Regio de Calabria', sight: 'Viraje visual ceñido junto a las colinas calabresas sobre el estrecho de Mesina hacia la pista 33' },
          { name: 'Nápoles Capodichino', sight: 'Cruce sobre la bahía de Nápoles junto a Capri con el Vesubio alzándose tras la ciudad' },
          { name: 'Catania Fontanarossa', sight: 'Llegada costera por la ribera jónica de Sicilia con el Etna humeante llenando el parabrisas' },
        ],
        bestFor: ['Amantes de Italia', 'Aficionados al vuelo visual', 'Pilotos de simulador avanzados'],
      },
      de: {
        title: 'Italiens Vulkane & Straße von Messina',
        tagline: 'Aktive Vulkane neben der Tragfläche und Europas anspruchsvollste Sichtkurve.',
        pilotNote:
          'Die Piste 33 in Reggio Calabria verlangt im echten Linienbetrieb eine eigene Kapitänsberechtigung: Man kurvt dicht an den Hügeln über der Straße von Messina entlang und dreht erst kurz vor dem Aufsetzen gerade. Mit Vesuv und Ätna ergibt das die dramatischste Flugstunde Südeuropas.',
        airports: [
          { name: 'Reggio Calabria', sight: 'Tiefer, steiler Sichtflugbogen um die kalabrischen Hügel über der Straße von Messina auf Piste 33' },
          { name: 'Neapel Capodichino', sight: 'Über den Golf von Neapel vorbei an Capri mit dem Vesuv direkt über der Stadt' },
          { name: 'Catania Fontanarossa', sight: 'Küstenanflug entlang Siziliens Ionischer Küste mit dem rauchenden Ätna in der Frontscheibe' },
        ],
        bestFor: ['Italien-Fans', 'Sichtflug-Begeisterte', 'Erfahrene Sim-Piloten'],
      },
    },
  },
  {
    id: 'route-patagonia-end',
    addonId: 'addon-patagonia-end',
    region: 'americas',
    difficulty: 4,
    icon: 'Compass',
    airports: [
      { icao: 'SAWH', iata: 'USH' },
      { icao: 'SCCI', iata: 'PUQ' },
      { icao: 'SAZS', iata: 'BRC' },
    ],
    copy: {
      en: {
        title: 'End of the Earth: Patagonia',
        tagline: 'The southern twin to Svalbard — Andean glaciers, Beagle Channel water and the Roaring Forties.',
        pilotNote:
          'If Svalbard is the top of the 737’s map, Ushuaia is the bottom. The runway sits on a narrow peninsula in the Beagle Channel, and the wind tumbling off the Andes keeps your hands busy all the way to the flare. Pure southern-hemisphere airmanship.',
        airports: [
          { name: 'Ushuaia Malvinas Argentinas', sight: 'The southernmost Boeing 737 airport on Earth at 54° South, where Martial Range glaciers drop to the threshold' },
          { name: 'Punta Arenas', sight: 'Wind-scoured Patagonian steppe on the Strait of Magellan where 40-knot crosswinds are routine' },
          { name: 'San Carlos de Bariloche', sight: 'Descent over Lake Nahuel Huapi with snow-dusted Andean ridges and mountain-wave turbulence on final' },
        ],
        bestFor: ['South America travellers', 'Crosswind challenge', 'Nature photographers'],
      },
      he: {
        title: 'סוף העולם: פטגוניה וארץ האש',
        tagline: 'התאום הדרומי של סוולבארד — קרחוני האנדים, תעלת ביגל ורוחות הצד העזות של הדרום.',
        pilotNote:
          'אם סוולבארד הוא הקצה הצפוני של מפת ה-737, אושואיה היא הקצה הדרומי. המסלול יושב על חצי אי צר בתעלת ביגל, והרוח שגולשת מהאנדים מעסיקה את הידיים והרגליים עד הנגיעה. מיומנות טיסה אמיתית של חצי הכדור הדרומי.',
        airports: [
          { name: 'אושואיה', sight: 'שדה ה-737 הדרומי בעולם בקו רוחב 54° דרום, כשקרחוני הרי מרטיאל יורדים עד סף המסלול' },
          { name: 'פונטה ארנס', sight: 'ערבות פטגוניה על מצר מגלן, שבהן רוחות צד של 40 קשר הן עניין שבשגרה' },
          { name: 'סן קרלוס דה ברילוצ׳ה', sight: 'ירידה מעל אגם נאוול וואפי עם פסגות האנדים וגלי רוח הרריים בפיינל' },
        ],
        bestFor: ['מטיילי דרום אמריקה', 'אתגר רוחות צד', 'צלמי טבע'],
      },
      ru: {
        title: 'Край света: Патагония и Огненная Земля',
        tagline: 'Южный двойник Шпицбергена — ледники Анд, пролив Бигл и ревущие сороковые.',
        pilotNote:
          'Если Шпицберген — северный предел карты 737, то Ушуая — южный. Полоса лежит на узком полуострове в проливе Бигл, а ветер, срывающийся с Анд, не даёт расслабиться до самого выравнивания. Настоящая школа пилотирования южного полушария.',
        airports: [
          { name: 'Ушуая', sight: 'Самый южный аэропорт для Boeing 737 на 54° ю. ш., где ледники хребта Мартиаль спускаются к торцу полосы' },
          { name: 'Пунта-Аренас', sight: 'Продуваемая степь Патагонии у Магелланова пролива, где боковой ветер 40 узлов — обычное дело' },
          { name: 'Сан-Карлос-де-Барилоче', sight: 'Снижение над озером Науэль-Уапи среди заснеженных Анд с горной болтанкой на прямой' },
        ],
        bestFor: ['Путешественники по Южной Америке', 'Практика бокового ветра', 'Фотографы природы'],
      },
      fr: {
        title: 'Bout du monde : Patagonie et Terre de Feu',
        tagline: 'Le jumeau austral du Svalbard : glaciers des Andes, canal de Beagle et quarantièmes rugissants.',
        pilotNote:
          'Si le Svalbard marque le nord de la carte du 737, Ushuaïa en est l’extrême sud. La piste s’avance sur une presqu’île du canal de Beagle, et le vent qui dévale les Andes occupe les mains jusqu’à l’arrondi. Du pur pilotage de l’hémisphère sud.',
        airports: [
          { name: 'Ushuaïa', sight: 'L’aéroport de Boeing 737 le plus austral au monde par 54° sud, les glaciers de la chaîne Martial face au seuil' },
          { name: 'Punta Arenas', sight: 'Steppe patagonienne balayée par les vents sur le détroit de Magellan, où 40 nœuds de travers sont courants' },
          { name: 'San Carlos de Bariloche', sight: 'Descente au-dessus du lac Nahuel Huapi entre sommets enneigés et turbulences d’onde en finale' },
        ],
        bestFor: ['Voyageurs en Amérique du Sud', 'Défi vent de travers', 'Amoureux de grands espaces'],
      },
      ar: {
        title: 'نهاية الأرض: باتاغونيا وأرض النار',
        tagline: 'التوأم الجنوبي لسفالبارد — أنهار الأنديز الجليدية وقناة بيغل ورياح الجنوب العاتية.',
        pilotNote:
          'إذا كانت سفالبارد قمة خريطة بوينغ 737، فإن أوشوايا هي قاعها. يمتد المدرج فوق شبه جزيرة ضيقة في قناة بيغل، وتبقيك الرياح الهابطة من جبال الأنديز متيقظاً حتى لحظة التهدئة قبل الملامسة. مهارة طيران خالصة في نصف الكرة الجنوبي.',
        airports: [
          { name: 'أوشوايا', sight: 'أقصى مطار لبوينغ 737 جنوباً على الأرض عند خط عرض 54° جنوباً بين الأنهار الجليدية وقناة بيغل' },
          { name: 'بونتا أريناس', sight: 'سهوب باتاغونيا على مضيق ماجلان حيث الرياح الجانبية بسرعة 40 عقدة أمر يومي' },
          { name: 'سان كارلوس دي باريلوتشي', sight: 'هبوط فوق بحيرة ناهويل هوابي بين قمم الأنديز المغطاة بالثلوج وموجات الرياح الجبلية' },
        ],
        bestFor: ['عشاق أمريكا الجنوبية', 'تحدي الرياح الجانبية', 'محبو الطبيعة'],
      },
      es: {
        title: 'El Fin del Mundo: Patagonia y Tierra del Fuego',
        tagline: 'El gemelo austral de Svalbard: glaciares andinos, canal Beagle y los cuarenta rugientes.',
        pilotNote:
          'Si Svalbard marca el límite norte del mapa del 737, Ushuaia marca el sur. La pista se apoya en una estrecha península del canal Beagle y el viento que cae de los Andes te mantiene activo hasta la recogida final. Puro pilotaje del hemisferio sur.',
        airports: [
          { name: 'Ushuaia Malvinas Argentinas', sight: 'El aeropuerto de Boeing 737 más austral del planeta a 54° sur, con los glaciares Martial sobre la cabecera' },
          { name: 'Punta Arenas', sight: 'Estepa patagónica junto al estrecho de Magallanes donde 40 nudos de viento cruzado son rutina' },
          { name: 'San Carlos de Bariloche', sight: 'Descenso sobre el lago Nahuel Huapi entre cumbres andinas y turbulencia de onda de montaña en final' },
        ],
        bestFor: ['Viajeros por Sudamérica', 'Desafío de viento cruzado', 'Amantes de la naturaleza'],
      },
      de: {
        title: 'Am Ende der Welt: Patagonien',
        tagline: 'Das südliche Gegenstück zu Spitzbergen – Andengletscher, Beagle-Kanal und die Roaring Forties.',
        pilotNote:
          'Wenn Spitzbergen das nördliche Ende der 737-Karte ist, liegt Ushuaia am südlichen. Die Piste ruht auf einer schmalen Halbinsel im Beagle-Kanal, und Fallwinde von den Anden halten Ihre Hände bis zum Abfangen auf Trab. Fliegerei pur auf der Südhalbkugel.',
        airports: [
          { name: 'Ushuaia', sight: 'Der südlichste Boeing-737-Flughafen der Welt auf 54° Süd, wo Gletscher direkt hinter der Schwelle abfallen' },
          { name: 'Punta Arenas', sight: 'Windgepeitschte patagonische Steppe an der Magellanstraße, wo 40 Knoten Seitenwind Alltag sind' },
          { name: 'San Carlos de Bariloche', sight: 'Sinkflug über den Lago Nahuel Huapi mit verschneiten Andengipfeln und Leewellen im Endanflug' },
        ],
        bestFor: ['Südamerika-Fans', 'Seitenwind-Training', 'Naturfotografen'],
      },
    },
  },
  {
    id: 'route-atlantic-stepping-stones',
    addonId: 'addon-atlantic-stepping-stones',
    region: 'europe',
    difficulty: 3,
    icon: 'Globe',
    airports: [
      { icao: 'EINN', iata: 'SNN' },
      { icao: 'LPLA', iata: 'TER' },
      { icao: 'CYQX', iata: 'YQX' },
    ],
    copy: {
      en: {
        title: 'The Atlantic Stepping Stones',
        tagline: 'The three ocean runways that made transatlantic air travel possible.',
        pilotNote:
          'Before modern jet engines could cross the ocean non-stop, every crew lived by these three runways. You feel the salt air on final into Lajes and the sheer scale of the North Atlantic at Gander. It is a flight through the golden age of long-range aviation.',
        airports: [
          { name: 'Shannon, Ireland', sight: 'Europe’s historic gateway to the Atlantic, where early crews refuelled and Irish coffee was invented for storm-bound passengers' },
          { name: 'Lajes, Azores', sight: 'A mid-Atlantic volcanic ridge rising from the sea, still the classic ETOPS sanctuary when trouble strikes halfway across' },
          { name: 'Gander, Newfoundland', sight: 'Once the Crossroads of the World for every ocean crossing, and the town that welcomed 38 diverted airliners in 2001' },
        ],
        bestFor: ['Aviation history fans', 'Long-haul dreamers', 'Weather-flying fans'],
      },
      he: {
        title: 'אבני הדרך של האטלנטי',
        tagline: 'שלושת המסלולים האוקייניים שאפשרו את תחילת הטיסות הטרנס-אטלנטיות.',
        pilotNote:
          'לפני שמנועי הסילון המודרניים ידעו לחצות את האוקיינוס בלי עצירה, כל צוות חי על שלושת המסלולים האלה. מרגישים את רסס האוקיינוס בפיינל בלאז׳ש ואת הגודל של צפון האטלנטי בגאנדר. טיסה דרך תור הזהב של התעופה הארוכה.',
        airports: [
          { name: 'שאנון, אירלנד', sight: 'השער האירופי ההיסטורי לאטלנטי, שם תדלקו הצוותים הראשונים והומצא הקפה האירי לנוסעים שנתקעו בסערה' },
          { name: 'לאז׳ש, האיים האזוריים', sight: 'רכס געשי בלב האוקיינוס שעדיין משמש שדה חלופה קלאסי ב-ETOPS כשצריך לנחות באמצע הדרך' },
          { name: 'גאנדר, ניופאונדלנד', sight: 'פעם ״צומת הדרכים של העולם״ לכל חצייה אוקיינית, והעיירה שאירחה 38 מטוסי נוסעים ב-2001' },
        ],
        bestFor: ['חובבי היסטוריית תעופה', 'חולמי טיסות ארוכות', 'חובבי מזג אוויר'],
      },
      ru: {
        title: 'Опорные точки Атлантики',
        tagline: 'Три океанские полосы, с которых начинались трансатлантические перелёты.',
        pilotNote:
          'До того как современные двигатели научились перелетать океан без посадки, каждый экипаж жил по этим трём аэродромам. Солёный ветер на прямой в Лажеше и масштаб Северной Атлантики в Гандере переносят в золотой век дальней авиации.',
        airports: [
          { name: 'Шеннон, Ирландия', sight: 'Исторические ворота Европы в Атлантику, где заправлялись первые рейсы и придумали айриш-кофе для пассажиров' },
          { name: 'Лажеш, Азорские острова', sight: 'Вулканический гребень посреди океана — классический запасной ETOPS на полпути между континентами' },
          { name: 'Гандер, Ньюфаундленд', sight: 'Бывший «перекрёсток мира» для всех океанских рейсов и город, принявший 38 лайнеров в 2001 году' },
        ],
        bestFor: ['Любители истории авиации', 'Мечтатели о дальних рейсах', 'Любители сложной погоды'],
      },
      fr: {
        title: 'Les escales mythiques de l’Atlantique',
        tagline: 'Les trois pistes océaniques qui ont rendu possible la traversée de l’Atlantique.',
        pilotNote:
          'Avant que les réacteurs modernes ne franchissent l’océan sans escale, chaque équipage vivait au rythme de ces trois terrains. L’air salin en finale à Lajes et l’immensité de l’Atlantique Nord à Gander vous plongent dans l’âge d’or du long-courrier.',
        airports: [
          { name: 'Shannon, Irlande', sight: 'Porte historique de l’Europe vers l’Atlantique, où l’on refaisait le plein et où l’Irish coffee fut inventé' },
          { name: 'Lajes, Açores', sight: 'Crête volcanique au milieu de l’océan, toujours le dégagement ETOPS classique en cas d’imprévu à mi-chemin' },
          { name: 'Gander, Terre-Neuve', sight: 'Ancien « carrefour du monde » des vols transatlantiques, qui a accueilli 38 avions de ligne déroutés en 2001' },
        ],
        bestFor: ['Passionnés d’histoire', 'Rêveurs de long-courrier', 'Amateurs de météo'],
      },
      ar: {
        title: 'محطات عبور الأطلسي التاريخية',
        tagline: 'المدارج المحيطية الثلاثة التي جعلت عبور الأطلسي جواً ممكناً.',
        pilotNote:
          'قبل أن تتمكن المحركات الحديثة من عبور المحيط دون توقف، اعتمد كل طاقم على هذه المدارج الثلاثة. ستشعر بنسيم الملح في المقاربة النهائية إلى لاجيش وباتساع شمال الأطلسي في غاندر. رحلة في العصر الذهبي للطيران بعيد المدى.',
        airports: [
          { name: 'شانون، أيرلندا', sight: 'بوابة أوروبا التاريخية إلى الأطلسي، حيث كانت الطائرات تتزود بالوقود واخترعت القهوة الأيرلندية للمسافرين' },
          { name: 'لاجيش، جزر الأزور', sight: 'حافة بركانية وسط المحيط لا تزال الملاذ الكلاسيكي لطائرات ETOPS عند الطوارئ في منتصف العبور' },
          { name: 'غاندر، نيوفاوندلاند', sight: 'مفترق طرق العالم سابقاً لعبور المحيط، والبلدة التي استضافت 38 طائرة محوّلة عام 2001' },
        ],
        bestFor: ['عشاق تاريخ الطيران', 'محبو الرحلات الطويلة', 'عشاق الطيران في الطقس المتقلب'],
      },
      es: {
        title: 'Las Escalas Históricas del Atlántico',
        tagline: 'Las tres pistas oceánicas que hicieron posible cruzar el Atlántico en avión.',
        pilotNote:
          'Antes de que los motores modernos cruzaran el océano sin escalas, toda tripulación dependía de estas tres pistas. El aire salino en final hacia Lajes y la inmensidad del Atlántico Norte en Gander te llevan directo a la edad de oro del largo alcance.',
        airports: [
          { name: 'Shannon, Irlanda', sight: 'Puerta histórica de Europa al Atlántico, donde repostaban los primeros vuelos y nació el café irlandés' },
          { name: 'Lajes, Azores', sight: 'Cresta volcánica en medio del océano que sigue siendo el refugio clásico ETOPS a mitad de travesía' },
          { name: 'Gander, Terranova', sight: 'Antiguo «cruce de caminos del mundo» oceánico y el pueblo que acogió a 38 aviones desviados en 2001' },
        ],
        bestFor: ['Aficionados a la historia aérea', 'Soñadores del largo radio', 'Amantes de la meteorología'],
      },
      de: {
        title: 'Die Atlantik-Sprungbretter',
        tagline: 'Die drei Ozean-Pisten, die den Transatlantikflug überhaupt erst möglich machten.',
        pilotNote:
          'Bevor moderne Triebwerke den Ozean nonstop überquerten, lebte jede Besatzung von diesen drei Flugplätzen. Die salzige Atlantikluft im Endanflug auf Lajes und die Weite des Nordatlantiks in Gander lassen die goldene Ära der Langstrecke wieder aufleben.',
        airports: [
          { name: 'Shannon, Irland', sight: 'Europas historisches Tor zum Atlantik, wo frühe Crews nachtankten und der Irish Coffee erfunden wurde' },
          { name: 'Lajes, Azoren', sight: 'Ein vulkanischer Inselrücken mitten im Ozean – bis heute der klassische ETOPS-Ausweichplatz auf halber Strecke' },
          { name: 'Gander, Neufundland', sight: 'Einst „Kreuzung der Welt“ für jeden Ozeanflug und der Ort, der 2001 insgesamt 38 umgeleitete Airliner aufnahm' },
        ],
        bestFor: ['Luftfahrt-Historiker', 'Langstrecken-Fans', 'Wetterflug-Liebhaber'],
      },
    },
  },
];
