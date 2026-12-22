import { EXPERIENCES_COPY_HE } from '@/lib/data/experience-routes-he';
import type { WorldRoute } from '@/lib/data/experience-routes';

/** Wave 3 (Spaceports, Forbidden Outposts & ETOPS Lifelines): KTTS/KEDW/KBFI, ZKPY/FHSH/SCIP, PMDY/PWAK/TXKF. */
export const WAVE3_ROUTES_SPACE_ETOPS: WorldRoute[] = [
  {
    id: 'route-spaceports-test-pilots',
    minimumSessionMinutes: 90,
    region: 'americas',
    difficulty: 3,
    icon: 'Zap',
    airports: [
      { icao: 'KTTS', iata: 'TTS' },
      { icao: 'KEDW', iata: 'EDW' },
      { icao: 'KBFI', iata: 'BFI' },
    ],
    copy: {
      en: {
        title: 'Spaceports & Test-Pilot Legends',
        tagline: 'NASA’s Shuttle runway, Chuck Yeager’s Mojave dry lakebed, and the Seattle field where every Boeing 737 earns its wings.',
        pilotNote:
          'Every pilot secretly wants to line up on the 300-foot-wide concrete slab at Kennedy Space Center with the rocket launch pads off the wingtip — then fly a 737 across the Mojave desert into Edwards AFB before bringing the jet home to Boeing Field in Seattle. Wide test runways, zero terminal clutter, pure aerospace history.',
        airports: [
          { name: 'NASA Shuttle Landing Facility, Florida', sight: '15,000 × 300 ft Runway 15/33 beside the Vehicle Assembly Building and LC-39 rocket launch pads' },
          { name: 'Edwards Air Force Base, California', sight: 'Rogers Dry Lakebed, the desert compass rose, and the 15,024-ft test runway of 54 Shuttle landings' },
          { name: 'Boeing Field, Seattle', sight: 'Home of Boeing 737 flight-test and delivery checks beneath downtown Seattle and Mount Rainier' },
        ],
        bestFor: ['Space & aerospace fans', 'Boeing 737 enthusiasts', 'Bucket-list flight-test dreamers'],
      },
      he: EXPERIENCES_COPY_HE.routes['route-spaceports-test-pilots'],
      ru: {
        title: 'Космодромы и полосы лётчиков-испытателей',
        tagline: 'Полоса шаттлов NASA, высохшее озеро Мохаве и сиэтлский аэродром, где каждый Boeing 737 получает крылья.',
        pilotNote:
          'Каждый пилот втайне мечтает зайти на бетонную полосу шириной 90 метров Космического центра Кеннеди рядом со стартовыми столами ракет, перелететь пустыню Мохаве на базу Эдвардс и вернуть лайнер домой на Boeing Field в Сиэтле. Гигантские испытательные полосы и чистая история авиакосмической эпохи.',
        airports: [
          { name: 'Полоса шаттлов NASA, Флорида', sight: 'Гигантская полоса 15/33 длиной 4572 м рядом со зданием сборки ракет и стартовыми комплексами LC-39' },
          { name: 'Авиабаза Эдвардс, Калифорния', sight: 'Высохшее озеро Роджерс, роза ветров в пустыне и 4579-метровая испытательная полоса 54 посадок шаттлов' },
          { name: 'Boeing Field, Сиэтл', sight: 'Лётно-испытательная база Boeing 737 у центра Сиэтла на фоне заснеженного вулкана Рейнир' },
        ],
        bestFor: ['Ценители космоса и авиации', 'Поклонники Boeing 737', 'Мечта о лётных испытаниях'],
      },
      fr: {
        title: 'Spatioports et pistes d’essais en vol',
        tagline: 'La piste de la navette NASA, le lac salé d’Edwards et le terrain de Seattle où chaque Boeing 737 prend son envol.',
        pilotNote:
          'Tout pilote rêve en secret de s’aligner sur la dalle de 91 m de large du Centre spatial Kennedy devant les pas de tir de fusées, avant de traverser le désert de Mojave vers Edwards AFB puis de ramener le jet à Boeing Field, Seattle. Zéro bruit de terminal, pure histoire aérospatiale.',
        airports: [
          { name: 'Piste de la navette NASA, Floride', sight: 'Piste 15/33 de 4 572 × 91 m bordée par le bâtiment d’assemblage VAB et les pas de tir LC-39' },
          { name: 'Edwards Air Force Base, Californie', sight: 'Lac asséché de Rogers, rose des vents géante et piste d’essai de 4 579 m aux 54 retours de navette' },
          { name: 'Boeing Field, Seattle', sight: 'Fief des essais en vol du Boeing 737 au pied du centre-ville de Seattle et du mont Rainier' },
        ],
        bestFor: ['Passionnés d’espace et d’aérospatiale', 'Fans de Boeing 737', 'Amateurs d’essais en vol'],
      },
      ar: {
        title: 'موانئ الفضاء ومدارج طياري التجارب',
        tagline: 'مدرج مكوك ناسا، بحيرة صحراء موهافي الجافة، ومطار سياتل حيث تنطلق كل طائرة بوينغ 737.',
        pilotNote:
          'يحلم كل طيار سراً بالاصطفاف على المدرج الخرساني العريض في مركز كينيدي للفضاء بجانب منصات إطلاق الصواريخ، ثم عبور صحراء موهافي إلى قاعدة إدواردز الجوية قبل العودة بالطائرة إلى مطار بوينغ في سياتل. مدارج اختبارات هائلة وتاريخ فضائي وجوي خالص.',
        airports: [
          { name: 'مدرج مكوك ناسا، فلوريدا', sight: 'المدرج 15/33 بطول 4,572 وعرض 91 متراً بجوار مبنى تجميع الصواريخ ومنصات الإطلاق LC-39' },
          { name: 'قاعدة إدواردز الجوية، كاليفورنيا', sight: 'بحيرة روجرز الجافة وبوصلة الصحراء العملاقة ومدرج التجارب الذي شهد 54 هبوطاً لمكوك الفضاء' },
          { name: 'مطار بوينغ فيلد، سياتل', sight: 'موطن اختبارات وتسليم طائرات بوينغ 737 أسفل أفق سياتل وجبل رينييه المغطى بالثلج' },
        ],
        bestFor: ['عشاق الفضاء والطيران', 'محبو بوينغ 737', 'حلم طياري التجارب'],
      },
      es: {
        title: 'Puertos Espaciales y Pistas de Pilotos de Pruebas',
        tagline: 'La pista del transbordador de la NASA, el lago seco de Edwards y el campo donde nace cada Boeing 737.',
        pilotNote:
          'Todo piloto sueña en secreto con alinearse sobre los 91 metros de ancho del Centro Espacial Kennedy junto a las plataformas de cohetes, cruzar el desierto de Mojave hasta Edwards AFB y llevar el avión a casa en Boeing Field, Seattle. Pistas colosales y pura historia aeroespacial.',
        airports: [
          { name: 'Pista del Transbordador NASA, Florida', sight: 'Pista 15/33 de 4.572 × 91 m junto al edificio VAB y las plataformas de lanzamiento LC-39' },
          { name: 'Base Aérea Edwards, California', sight: 'Lago seco Rogers, la rosa de los vientos en el desierto y la pista de 54 aterrizajes de transbordador' },
          { name: 'Boeing Field, Seattle', sight: 'Base de pruebas y entregas del Boeing 737 junto al centro de Seattle y el monte Rainier' },
        ],
        bestFor: ['Fans del espacio y aeroespacial', 'Entusiastas del Boeing 737', 'Soñadores de vuelos de prueba'],
      },
      de: {
        title: 'Weltraumbahnhöfe & Testpiloten-Legenden',
        tagline: 'Die NASA-Shuttle-Piste, Chuck Yeagers Mojave-Salzsee und das Werkfeld, auf dem jede Boeing 737 ihre Flügel bekommt.',
        pilotNote:
          'Jeder Pilot träumt heimlich davon, auf der 91 Meter breiten Betonpiste am Kennedy Space Center neben den Raketenrampen aufzusetzen, danach über die Mojave-Wüste nach Edwards AFB zu fliegen und die 737 heim zum Boeing Field in Seattle zu bringen. Riesige Testbahnen, pure Luft- und Raumfahrtgeschichte.',
        airports: [
          { name: 'NASA Shuttle Landing Facility, Florida', sight: '4.572 × 91 m lange Piste 15/33 neben der Raketenhalle VAB und den Startrampen LC-39' },
          { name: 'Edwards Air Force Base, Kalifornien', sight: 'Rogers Dry Lakebed, riesige Wüsten-Kompassrose und 4.579 m Testpiste von 54 Shuttle-Landungen' },
          { name: 'Boeing Field, Seattle', sight: 'Heimat der Boeing-737-Test- und Auslieferungsflüge vor der Skyline Seattles und Mount Rainier' },
        ],
        bestFor: ['Raumfahrt- & Technikfans', 'Boeing-737-Liebhaber', 'Testflug-Begeisterte'],
      },
    },
  },
  {
    id: 'route-forbidden-edge-runways',
    minimumSessionMinutes: 90,
    region: 'extreme',
    difficulty: 4,
    icon: 'Compass',
    airports: [
      { icao: 'ZKPY', iata: 'FNJ' },
      { icao: 'FHSH', iata: 'HLE' },
      { icao: 'SCIP', iata: 'IPC' },
    ],
    copy: {
      en: {
        title: 'Forbidden Skies & Edge-of-the-Map Runways',
        tagline: 'One of the most closed airspaces on Earth, a South Atlantic cliff-top windshear cauldron, and the planet’s most isolated jet strip.',
        pilotNote:
          'This is the pure “only in our flight deck” trio. Move from the eerie radio hush of Pyongyang’s closed airspace to St. Helena’s 1,017-foot sea-cliff rotor turbulence — famously flight-tested by a 737-800 — then finish in the middle of the South Pacific on Easter Island, further from an alternate runway than anywhere else on Earth.',
        airports: [
          { name: 'Pyongyang Sunan, North Korea', sight: 'Rarely seen closed airspace descending through the stark Taedong Valley onto twin long runways' },
          { name: 'St. Helena Island, South Atlantic', sight: 'Runway 20 perched 1,017 ft atop a sheer mid-Atlantic sea cliff famous for fierce leeward windshear' },
          { name: 'Easter Island Mataveri, Chile', sight: 'Earth’s most remote commercial jet strip (2,600+ km from any alternate), past Moai craters — once a Shuttle abort site' },
        ],
        bestFor: ['Curiosity-driven flyers', 'Windshear & cliff challenges', 'Only-in-a-sim destinations'],
      },
      he: EXPERIENCES_COPY_HE.routes['route-forbidden-edge-runways'],
      ru: {
        title: 'Запретное небо и полосы на краю карты',
        tagline: 'Одно из самых закрытых воздушных пространств мира, обрыв Святой Елены и самый удалённый аэродром Земли.',
        pilotNote:
          'Настоящий маршрут «Три аэропорта» формата «только в нашем симуляторе». От звенящей тишины радиоэфира в закрытом небе Пхеньяна — к роторной турбулентности на утёсе острова Святой Елены высотой 310 м, испытанном Boeing 737-800, а в финале — остров Пасхи в центре Тихого океана, дальше от запасных аэродромов, чем где-либо на планете.',
        airports: [
          { name: 'Пхеньян Сунан, КНДР', sight: 'Одно из самых закрытых небес мира: снижение в долину Тэдонган на редчайшую полосу' },
          { name: 'Остров Святой Елены, Южная Атлантика', sight: 'Полоса 20 на 310-метровом океанском утёсе, знаменитая жестоким сдвигом ветра и роторами' },
          { name: 'Остров Пасхи Матавери, Чили', sight: 'Самый изолированный реактивный аэропорт Земли (2600+ км до запасного) у кратеров моаи' },
        ],
        bestFor: ['Любознательные путешественники', 'Сдвиг ветра и утёсы', 'Маршруты только для симулятора'],
      },
      fr: {
        title: 'Ciels interdits et pistes du bout du monde',
        tagline: 'Un des espaces aériens les plus fermés, la falaise ventée de Sainte-Hélène et la piste la plus isolée sur Terre.',
        pilotNote:
          'Le trio « uniquement dans notre cockpit » par excellence. Passez du silence radio saisissant de Pyongyang aux turbulences de falaise de Sainte-Hélène à 310 m au-dessus de l’Atlantique Sud — testées en 737-800 — avant de conclure sur l’île de Pâques, plus loin de tout dégagement que partout ailleurs sur la planète.',
        airports: [
          { name: 'Pyongyang Sunan, Corée du Nord', sight: 'Espace aérien ultra-fermé au-dessus de la vallée du Taedong vers une piste rarement survolée' },
          { name: 'Île de Sainte-Hélène, Atlantique Sud', sight: 'Piste 20 perchée à 310 m sur une falaise océanique célèbre pour ses cisaillements de vent' },
          { name: 'Île de Pâques Mataveri, Chili', sight: 'Aéroport jet le plus isolé au monde (+2 600 km de tout dégagement), ancienne piste de secours de la navette' },
        ],
        bestFor: ['Esprits curieux', 'Défis de cisaillement de vent', 'Destinations impossibles en vrai'],
      },
      ar: {
        title: 'أجواء محظورة ومدارج على حافة الخريطة',
        tagline: 'أحد أكثر الأجواء انغلاقاً على الأرض، جرف سانت هيلينا العاصف، وأبعد مدرج نفاث معزول على الكوكب.',
        pilotNote:
          'هذه هي ثلاثية «فقط في قمرة المحاكاة». ننتقل من صمت اللاسلكي المدهش في أجواء بيونغ يانغ المغلقة إلى مطبات جرف سانت هيلينا البحري على ارتفاع 1,017 قدماً — الذي اختبرته بوينغ 737-800 — ثم نختتم في جزيرة القيامة بقلب المحيط الهادئ، أبعد عن أي مطار بديل من أي مكان آخر على الأرض.',
        airports: [
          { name: 'بيونغ يانغ سونان، كوريا الشمالية', sight: 'أجواء مغلقة نادرة وهبوط هادئ عبر وادي تايدونغ نحو مدرج لا يراه إلا قلة من الطيارين' },
          { name: 'جزيرة سانت هيلينا، جنوب الأطلسي', sight: 'المدرج 20 فوق جرف بحري شاهق بارتفاع 1,017 قدماً يشتهر بقصّ الرياح الشديد' },
          { name: 'جزيرة القيامة ماتافيري، تشيلي', sight: 'أكثر مطار نفاث تجاري عزلةً في العالم (أكثر من 2,600 كم عن أقرب بديل) بجوار فوهات مواي' },
        ],
        bestFor: ['محبو الاستكشاف والغرابة', 'تحديات قصّ الرياح والجروف', 'وجهات حصرية للمحاكي'],
      },
      es: {
        title: 'Cielos Prohibidos y Pistas al Borde del Mapa',
        tagline: 'Uno de los espacios aéreos más cerrados del mundo, el acantilado ventoso de Santa Elena y la pista más aislada del planeta.',
        pilotNote:
          'El trío más puro de «solo en nuestra cabina». Pasa del silencio radial de Pyongyang a las rachas de acantilado de Santa Elena a 310 metros sobre el Atlántico Sur — probadas en un 737-800 — y termina en la Isla de Pascua, más lejos de cualquier aeropuerto alternativo que en ningún otro punto de la Tierra.',
        airports: [
          { name: 'Pionyang Sunan, Corea del Norte', sight: 'Uno de los cielos más cerrados del planeta descendiendo por el valle del Taedong' },
          { name: 'Isla Santa Elena, Atlántico Sur', sight: 'Pista 20 sobre un acantilado de 310 m célebre por su intensa cizalladura de sotavento' },
          { name: 'Isla de Pascua Mataveri, Chile', sight: 'El aeropuerto comercial más aislado del mundo (+2.600 km sin alternativa), antigua pista de aborto de la NASA' },
        ],
        bestFor: ['Mentes curiosas', 'Retos de cizalladura', 'Destinos exclusivos de simulador'],
      },
      de: {
        title: 'Verbotener Himmel & Pisten am Rand der Karte',
        tagline: 'Einer der verschlossensten Lufträume der Erde, die Klippe von St. Helena und der abgelegenste Jet-Flughafen der Welt.',
        pilotNote:
          'Das ultimative „Nur in unserem Cockpit“-Trio: Von der gespenstischen Funkstille über Pjöngjang zu den berüchtigten Klippen-Scherwinden von St. Helena in 310 m Höhe über dem Südatlantik – erprobt von einer 737-800 – und weiter bis zur Osterinsel, weiter weg von jedem Ausweichplatz als irgendwo sonst auf der Welt.',
        airports: [
          { name: 'Pjöngjang Sunan, Nordkorea', sight: 'Extrem verschlossener Luftraum im Sinkflug durch das Taedong-Tal auf eine selten gesehene Piste' },
          { name: 'St. Helena, Südatlantik', sight: 'Piste 20 auf einer 310 m hohen Meeresklippe, berüchtigt für kräftige Lee-Scherwinde' },
          { name: 'Osterinsel Mataveri, Chile', sight: 'Abgelegenster Verkehrsflughafen der Erde (2.600+ km ohne Ausweichplatz), einst NASA-Notlandebahn' },
        ],
        bestFor: ['Neugierige Entdecker', 'Scherwind- & Klippen-Fans', 'Exklusive Simulator-Ziele'],
      },
    },
  },
  {
    id: 'route-etops-ocean-lifelines',
    minimumSessionMinutes: 90,
    region: 'asia_pacific',
    difficulty: 4,
    icon: 'Globe',
    airports: [
      { icao: 'PMDY', iata: 'MDY' },
      { icao: 'PWAK', iata: 'AWK' },
      { icao: 'TXKF', iata: 'BDA' },
    ],
    copy: {
      en: {
        title: 'Mid-Ocean ETOPS Lifelines',
        tagline: 'Three tiny coral rings and ocean outposts that twin-engine airline crews pray they never have to divert to.',
        pilotNote:
          'Every transoceanic twin-jet dispatch release lists remote coral atolls like Midway and Wake as ETOPS lifeboats in case an engine or system fails mid-Pacific. Lining up on a narrow ribbon of white sand surrounded by a thousand miles of deep blue ocean is an airmanship moment no mainland runway can copy.',
        airports: [
          { name: 'Midway Atoll, Central Pacific', sight: '7,900-ft WWII coral strip and real FAA-certified North Pacific ETOPS emergency alternate' },
          { name: 'Wake Island, Western Pacific', sight: '9,850-ft runway ringed 360° by Pacific surf and turquoise lagoon thousands of miles from land' },
          { name: 'Bermuda L.F. Wade, North Atlantic', sight: 'Coral reefs and Atlantic squalls in the Bermuda Triangle where real 737s guard every drop of fuel' },
        ],
        bestFor: ['Oceanic & ETOPS fans', 'Island-runway lovers', 'Fuel & crosswind airmanship'],
      },
      he: EXPERIENCES_COPY_HE.routes['route-etops-ocean-lifelines'],
      ru: {
        title: 'Океанские спасательные круги ETOPS',
        tagline: 'Три крошечных коралловых атолла и островных полосы посреди океана, куда экипажи надеются не садиться по тревоге.',
        pilotNote:
          'В каждом трансокеанском полётном плане двухдвигательных лайнеров удалённые атоллы Мидуэй и Уэйк значатся как запасные ETOPS на случай отказа над Тихим океаном. Заходить на тонкую полоску белого песка среди тысяч миль открытой воды — ощущение, которое не повторит ни один материковый аэропорт.',
        airports: [
          { name: 'Атолл Мидуэй, Тихий океан', sight: 'Коралловая полоса 2408 м и настоящий сертифицированный запасной ETOPS в центре океана' },
          { name: 'Остров Уэйк, Тихий океан', sight: 'Полоса 3002 м в окружении океанского прибоя и бирюзовой лагуны вдали от материков' },
          { name: 'Бермуды, Северная Атлантика', sight: 'Коралловые рифы и шквалы Бермудского треугольника, где на Boeing 737 на счету каждый килограмм топлива' },
        ],
        bestFor: ['Ценители океанских перелётов ETOPS', 'Любители островных полос', 'Расчёт топлива и боковой ветер'],
      },
      fr: {
        title: 'Bouées océaniques ETOPS',
        tagline: 'Trois minuscules atolls et avant-postes océaniques où les équipages biréacteurs espèrent ne jamais dérouter.',
        pilotNote:
          'Tout dossier de vol transocéanique en biréacteur inscrit les atolls de Midway et Wake comme terrains de dégagement ETOPS au milieu du Pacifique. S’aligner sur un ruban de sable blanc entouré de mille nautiques d’océan profond procure une sensation qu’aucun aéroport continental n’égale.',
        airports: [
          { name: 'Atoll de Midway, Pacifique central', sight: 'Piste corallienne de 2 408 m et véritable terrain de dégagement ETOPS certifié en plein Pacifique' },
          { name: 'Île de Wake, Pacifique Ouest', sight: 'Piste de 3 002 m cernée à 360° par la houle du Pacifique et un lagon turquoise' },
          { name: 'Bermudes L.F. Wade, Atlantique Nord', sight: 'Récifs et grains atlantiques au cœur du triangle des Bermudes où les 737 surveillent leurs réserves' },
        ],
        bestFor: ['Passionnés d’ETOPS océanique', 'Amateurs d’atolls et d’îles', 'Gestion carburant et vent traversier'],
      },
      ar: {
        title: 'أطواق النجاة المحيطية ETOPS',
        tagline: 'ثلاث جزر مرجانية صغيرة ومحطات محيطية يأمل طيارو الطائرات ثنائية المحرك ألا يضطروا للتحويل إليها.',
        pilotNote:
          'تُدرج كل خطة رحلة عبر المحيط الهادئ جزر ميدواي وويك المرجانية كمطارات طوارئ ETOPS في حال تعطل محرك وسط المحيط. الاصطفاف نحو شريط ضيق من الرمال البيضاء تحيط به آلاف الأميال من المحيط العميق يمنح شعوراً لا يشبه أي مطار قاري.',
        airports: [
          { name: 'جزيرة ميدواي المرجانية، المحيط الهادئ', sight: 'مدرج مرجاني بطول 2,408 أمتار ومطار بديل معتمد لطوارئ ETOPS في قلب المحيط الهادئ' },
          { name: 'جزيرة ويك، غرب المحيط الهادئ', sight: 'مدرج بطول 3,002 متر محاط بالكامل بأمواج المحيط الهادئ وبحيرة فيروزية بعيداً عن اليابسة' },
          { name: 'برمودا، شمال الأطلسي', sight: 'شعاب مرجانية وعواصف أطلسية في قلب مثلث برمودا حيث تحسب أطقم 737 كل قطرة وقود' },
        ],
        bestFor: ['عشاق الطيران المحيطي ETOPS', 'محبو مدارج الجزر', 'مهارات الرياح وإدارة الوقود'],
      },
      es: {
        title: 'Salvavidas Oceánicos ETOPS',
        tagline: 'Tres diminutos atolones y puestos oceánicos a los que las tripulaciones bimotor rezan por no tener que desviar.',
        pilotNote:
          'Cada plan de vuelo transoceánico bimotor incluye atolones remotos como Midway y Wake como alternativos ETOPS por si falla un motor en mitad del Pacífico. Alinearse sobre una cinta de arena blanca rodeada de mil millas de océano es una sensación que ninguna pista continental puede imitar.',
        airports: [
          { name: 'Atolón de Midway, Pacífico Central', sight: 'Pista coralina de 2.408 m y auténtico aeropuerto alternativo ETOPS certificado en el Pacífico Norte' },
          { name: 'Isla Wake, Pacífico Occidental', sight: 'Pista de 3.002 m rodeada 360° por el oleaje del Pacífico y una laguna turquesa' },
          { name: 'Bermudas L.F. Wade, Atlántico Norte', sight: 'Arrecifes y chubascos en el triángulo de las Bermudas donde los 737 cuidan cada kilo de combustible' },
        ],
        bestFor: ['Fans del vuelo oceánico ETOPS', 'Amantes de pistas en islas', 'Gestión de combustible y viento'],
      },
      de: {
        title: 'Ozean-Rettungsinseln & ETOPS-Ausweichplätze',
        tagline: 'Drei winzige Korallenatolle und Ozean-Außenposten, die Zweistrahler-Crews im Notfall retten.',
        pilotNote:
          'Jeder Transpazifik-Flugplan zweistrahliger Jets führt winzige Korallenatolle wie Midway und Wake als ETOPS-Notlandeplätze auf. Auf einem schmalen Band aus weißem Sand mitten in tausend Meilen tiefblauem Ozean aufzusetzen, ist ein Gefühl, das kein Festlandflughafen nachahmen kann.',
        airports: [
          { name: 'Midway-Atoll, Zentralpazifik', sight: '2.408 m lange Korallenpiste und offizieller ETOPS-Notlandeplatz mitten im Nordpazifik' },
          { name: 'Wake Island, Westpazifik', sight: '3.002 m lange Bahn, rundum von Pazifikbrandung und türkiser Lagune umgeben' },
          { name: 'Bermuda L.F. Wade, Nordatlantik', sight: 'Korallenriffe und Atlantikböen im Bermudadreieck, wo 737-Crews jeden Liter Treibstoff im Blick behalten' },
        ],
        bestFor: ['Ozeanflug- & ETOPS-Fans', 'Inselpisten-Liebhaber', 'Treibstoff- & Seitenwind-Taktik'],
      },
    },
  },
];
