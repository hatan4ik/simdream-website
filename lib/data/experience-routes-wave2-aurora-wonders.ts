import { EXPERIENCES_COPY_HE } from '@/lib/data/experience-routes-he';
import type { WorldRoute } from '@/lib/data/experience-routes';

/** Wave 2 (Aurora, Seven Wonders & Glacier Fjords): BIIS/EFRO/PAFA, SPZO/LIRF/ZBAA, OJAI/VIAG/MMUN, PAJN/BGSF/ENBO. */
export const WAVE2_ROUTES_AURORA_WONDERS: WorldRoute[] = [
  {
    id: 'route-isafjordur-aurora',
    addonId: 'addon-isafjordur-aurora',
    region: 'extreme',
    difficulty: 5,
    icon: 'Compass',
    airports: [
      { icao: 'BIIS', iata: 'IFJ' },
      { icao: 'EFRO', iata: 'RVN' },
      { icao: 'PAFA', iata: 'FAI' },
    ],
    copy: {
      en: {
        title: 'Ísafjörður & The Deep Aurora Frontier',
        tagline: 'A sheer-walled Icelandic fjord dare, the Arctic Circle runway, and Alaska’s auroral oval.',
        pilotNote:
          'Let’s be candid up front: real airlines fly Dash-8 turboprops into Ísafjörður’s 1,400 m strip because a Boeing 737 has no business making a 180-degree visual hairpin between 700-meter basalt walls — which is exactly why line pilots sneak into the simulator to try it. From there we fly two genuine 737 winter classics: crossing the Arctic Circle in Rovaniemi, then dropping through -35°C inversions beneath Fairbanks’ green aurora curtains.',
        airports: [
          { name: 'Ísafjörður, Iceland', sight: 'The 180° visual hairpin turn inside sheer 700 m fjord basalt walls onto Runway 08' },
          { name: 'Rovaniemi, Finland', sight: 'Arctic Circle winter 737 hub framed by snow-banked runway lights and Lapland pine forests' },
          { name: 'Fairbanks, Alaska', sight: 'Directly beneath the auroral oval with -35°C ice-fog inversions over the frozen Tanana Valley' },
        ],
        bestFor: ['Hand-flying purists', 'Arctic winter ops fans', 'Bucket-list dares'],
      },
      he: EXPERIENCES_COPY_HE.routes['route-isafjordur-aurora'],
      ru: {
        title: 'Исафьордюр и полярное сияние',
        tagline: 'Отвесный исландский фьорд, полоса Полярного круга и аляскинский овал полярных сияний.',
        pilotNote:
          'Скажем честно: в реальности на 1400-метровую полосу Исафьордюра летают турбовинтовые Dash-8, потому что Boeing 737 не предназначен для визуального разворота на 180° между базальтовыми стенами высотой 700 метров — именно поэтому наши командиры и гости пробуют его в симуляторе. Далее две настоящие зимние классики 737: пересечение Полярного круга в Рованиеми и снижение при -35°C под зелёным сиянием Фэрбанкса.',
        airports: [
          { name: 'Исафьордюр, Исландия', sight: 'Визуальный разворот на 180° внутри узкого фьорда между 700-метровыми скалами на полосу 08' },
          { name: 'Рованиеми, Финляндия', sight: 'Зимний хаб 737 прямо на Полярном круге среди заснеженных лесов Лапландии' },
          { name: 'Фэрбанкс, Аляска', sight: 'Прямо под овалом северного сияния с морозными инверсиями -35°C над замёрзшей долиной Танана' },
        ],
        bestFor: ['Любители ручного пилотирования', 'Зимняя и полярная авиация', 'Экстремальный вызов'],
      },
      fr: {
        title: 'Ísafjörður et la frontière boréale',
        tagline: 'Un fjord islandais encaissé, la piste du cercle polaire et l’ovale auroral de l’Alaska.',
        pilotNote:
          'Soyons francs : en ligne, seuls des Dash-8 turbopropulsés desservent les 1 400 m d’Ísafjörður car un Boeing 737 n’a rien à faire dans une épingle à vue de 180° entre des parois de 700 m — c’est précisément pourquoi les pilotes viennent le tenter au simulateur. Ensuite, deux vrais classiques hivernaux du 737 : le cercle polaire à Rovaniemi puis les inversions à -35°C sous les aurores de Fairbanks.',
        airports: [
          { name: 'Ísafjörður, Islande', sight: 'Virage en épingle à vue de 180° dans le fjord entre parois basaltiques de 700 m vers la piste 08' },
          { name: 'Rovaniemi, Finlande', sight: 'Piste hivernale traversée par le cercle polaire au cœur des forêts enneigées de Laponie' },
          { name: 'Fairbanks, Alaska', sight: 'Sous l’ovale auroral avec brouillard givrant à -35°C au-dessus de la vallée gelée de la Tanana' },
        ],
        bestFor: ['Puristes du vol manuel', 'Amateurs d’opérations hivernales', 'Défis hors normes'],
      },
      ar: {
        title: 'إيسافيوردور وأعماق الشفق القطبي',
        tagline: 'مضيق آيسلندي شاهق الجدران، مدرج الدائرة القطبية، وتحت قوس الشفق في ألاسكا.',
        pilotNote:
          'لنكن صريحين منذ البداية: في الواقع تخدم طائرات Dash-8 التوربينية مدرج إيسافيوردور البالغ 1,400 متر لأن بوينغ 737 لا تنفذ التفافاً بصرياً بزاوية 180 درجة بين جدران بازلتية بارتفاع 700 متر — ولهذا تحديداً يتسلل الطيارون إلى المحاكي لتجربته. بعدها نحلّق في محطتين شتويتين حقيقيتين لبوينغ 737: عبور الدائرة القطبية في روفانييمي، والهبوط في فيربانكس وسط \u2066-35°C\u2069 تحت ستائر الشفق الأخضر.',
        airports: [
          { name: 'إيسافيوردور، آيسلندا', sight: 'التفاف بصري حاد بزاوية 180° داخل المضيق بين جدران بازلتية بارتفاع 700 متر نحو المدرج 08' },
          { name: 'روفانييمي، فنلندا', sight: 'مدرج الشتاء على الدائرة القطبية وسط غابات لابلاند المكسوة بالثلوج وأضواء المدرج' },
          { name: 'فيربانكس، ألاسكا', sight: 'مباشرة تحت قوس الشفق القطبي وسط ضباب جليدي بدرجة \u2066-35°C\u2069 فوق وادي تانانا المتجمد' },
        ],
        bestFor: ['عشاق القيادة اليدوية', 'عمليات الشتاء والقطب', 'تحديات جريئة'],
      },
      es: {
        title: 'Ísafjörður y la Frontera Auroral',
        tagline: 'Un fiordo islandés entre murallas, la pista del Círculo Polar y el óvalo auroral de Alaska.',
        pilotNote:
          'Seamos claros desde el principio: en la vida real operan turbohélices Dash-8 en los 1.400 m de Ísafjörður porque un Boeing 737 no hace un giro visual de 180° entre paredes de basalto de 700 m — y justo por eso los pilotos con licencia entran al simulador a intentarlo. Después volamos dos clásicos invernales reales del 737: cruzar el Círculo Polar en Rovaniemi y descender a -35°C bajo las auroras verdes de Fairbanks.',
        airports: [
          { name: 'Ísafjörður, Islandia', sight: 'Viraje visual en horquilla de 180° dentro del fiordo entre paredes de 700 m hacia la pista 08' },
          { name: 'Rovaniemi, Finlandia', sight: 'Base invernal de 737 sobre el Círculo Polar Ártico entre bosques nevados de Laponia' },
          { name: 'Fairbanks, Alaska', sight: 'Bajo el óvalo auroral con inversiones heladas de -35°C sobre el valle congelado del Tanana' },
        ],
        bestFor: ['Puristas del vuelo manual', 'Amantes de operaciones invernales', 'Retos inolvidables'],
      },
      de: {
        title: 'Ísafjörður & Tiefe Polarlicht-Grenze',
        tagline: 'Ein steiler isländischer Fjord, die Polarkreis-Piste und Alaskas Polarlicht-Oval.',
        pilotNote:
          'Ganz offen vorweg: Im echten Linienbetrieb fliegen Dash-8-Turboprops auf die 1.400 m von Ísafjörður, weil eine Boeing 737 keine 180°-Sichtkehre zwischen 700 m hohen Basaltwänden fliegt – genau deshalb wagen Linienpiloten sie im Simulator. Danach folgen zwei echte 737-Winterklassiker: über den Polarkreis in Rovaniemi und bei -35°C unter grünen Polarlichtern nach Fairbanks.',
        airports: [
          { name: 'Ísafjörður, Island', sight: 'Die 180°-Sichtkehre im engen Fjord zwischen 700 m hohen Basaltwänden auf Piste 08' },
          { name: 'Rovaniemi, Finnland', sight: 'Winter-737-Drehkreuz direkt am Polarkreis inmitten verschneiter Wälder Lapplands' },
          { name: 'Fairbanks, Alaska', sight: 'Direkt unter dem Polarlicht-Oval bei -35°C Eisnebel über dem gefrorenen Tanana-Tal' },
        ],
        bestFor: ['Handflug-Puristen', 'Winter- & Arktis-Fans', 'Außergewöhnliche Mutproben'],
      },
    },
  },
  {
    id: 'route-new-seven-wonders',
    minimumSessionMinutes: 90,
    region: 'extreme',
    difficulty: 4,
    icon: 'Globe',
    airports: [
      { icao: 'SPZO', iata: 'CUZ' },
      { icao: 'LIRF', iata: 'FCO' },
      { icao: 'ZBAA', iata: 'PEK' },
    ],
    copy: {
      en: {
        title: 'New Seven Wonders — Mountain, Wall & Eternal City',
        tagline: 'Andean high-altitude stone, Roman marble on the coast, and Great Wall mountain ridges.',
        pilotNote:
          'Every licensed pilot remembers their first landing in Cusco at 10,860 feet: the air is so thin your true airspeed on final feels like a fighter jet, and the valley allows landings only one way and takeoffs the opposite. After threading the Andes near Machu Picchu, sweep past Rome’s Colosseum coast and descend over the Yan Mountains where the Great Wall snakes along the ridges into Beijing.',
        airports: [
          { name: 'Cusco, Peru', sight: '10,860-ft Sacred Valley RNP approach — the high-altitude gateway to Machu Picchu' },
          { name: 'Rome Fiumicino, Italy', sight: 'Tyrrhenian coastal arrival over the Tiber delta with St. Peter’s dome and the Colosseum off the wing' },
          { name: 'Beijing Capital, China', sight: 'Northern descent over the jagged Great Wall ridges with metric RVSM altitudes onto triple parallels' },
        ],
        bestFor: ['World-wonder travelers', 'High-altitude performance fans', 'Bucket-list landmarks'],
      },
      he: EXPERIENCES_COPY_HE.routes['route-new-seven-wonders'],
      ru: {
        title: 'Семь чудес света — Горы, Стена и Вечный город',
        tagline: 'Высокогорные Анды у Мачу-Пикчу, побережье Рима и хребты Великой Китайской стены.',
        pilotNote:
          'Каждый пилот помнит первую посадку в Куско на высоте 10 860 футов: воздух настолько разрежён, что истинная скорость на прямой ощущается как на истребителе, а долина принимает посадки только с одной стороны. После Анд у Мачу-Пикчу вы зайдёте вдоль побережья Рима и Колизея, а затем снизитесь над хребтами Великой стены в Пекин.',
        airports: [
          { name: 'Куско, Перу', sight: 'Высокогорный заход RNP в долину на высоте 10 860 футов — воздушные ворота Мачу-Пикчу' },
          { name: 'Рим Фьюмичино, Италия', sight: 'Заход со стороны Тирренского моря и дельты Тибра с куполом Святого Петра и Колизеем у крыла' },
          { name: 'Пекин Столичный, Китай', sight: 'Снижение с севера над хребтами Великой стены с метрическим эшелонированием на три параллельные полосы' },
        ],
        bestFor: ['Охотники за чудесами света', 'Высокогорное пилотирование', 'Культовые ориентиры'],
      },
      fr: {
        title: 'Sept Merveilles — Montagne, Muraille et Ville éternelle',
        tagline: 'Sommets andins du Machu Picchu, littoral romain et crêtes de la Grande Muraille.',
        pilotNote:
          'Tout pilote se souvient de son premier atterrissage à Cusco à 10 860 pieds : l’air est si raréfié que la vitesse vraie en finale rappelle un avion de chasse, dans une vallée à sens unique. Après les Andes près du Machu Picchu, longez la côte romaine et le Colisée, puis descendez sur les crêtes de la Grande Muraille vers Pékin.',
        airports: [
          { name: 'Cusco, Pérou', sight: 'Approche RNP de vallée à 10 860 pieds — porte haute altitude du Machu Picchu' },
          { name: 'Rome Fiumicino, Italie', sight: 'Arrivée sur la mer Tyrrhénienne et le Tibre avec Saint-Pierre et le Colisée à l’horizon' },
          { name: 'Pékin Capitale, Chine', sight: 'Descente nord sur les crêtes de la Grande Muraille avec altitudes métriques vers trois pistes parallèles' },
        ],
        bestFor: ['Amoureux des merveilles', 'Vol haute altitude', 'Panoramas mythiques'],
      },
      ar: {
        title: 'عجائب الدنيا السبع — الجبل والسور والمدينة الخالدة',
        tagline: 'قمم الأنديز عند ماتشو بيتشو، ساحل روما، وتلال سور الصين العظيم.',
        pilotNote:
          'يتذكر كل طيار أول هبوط له في كوسكو على ارتفاع 10,860 قدماً: الهواء رقيق لدرجة أن السرعة الحقيقية في المقاربة النهائية تبدو كطائرة مقاتلة، والوادي يسمح بالهبوط من جهة واحدة فقط. بعد الأنديز قرب ماتشو بيتشو، نحلّق فوق ساحل روما والكولوسيوم، ثم نهبط فوق تلال سور الصين العظيم نحو بكين.',
        airports: [
          { name: 'كوسكو، بيرو', sight: 'مقاربة RNP على ارتفاع 10,860 قدماً في الوادي المقدس — بوابة ماتشو بيتشو' },
          { name: 'روما فيوميتشينو، إيطاليا', sight: 'وصول ساحلي فوق دلتا التيبر مع قبة القديس بطرس والكولوسيوم في الأفق' },
          { name: 'بكين العاصمة، الصين', sight: 'هبوط شمالي فوق تلال سور الصين العظيم مع ارتفاعات مترية نحو المدارج الثلاثة المتوازية' },
        ],
        bestFor: ['عشاق عجائب العالم', 'تحديات الارتفاع العالي', 'معالم تاريخية خالدة'],
      },
      es: {
        title: 'Siete Maravillas — Montaña, Muralla y Ciudad Eterna',
        tagline: 'Piedra andina en Machu Picchu, costa romana y crestas de la Gran Muralla.',
        pilotNote:
          'Todo piloto recuerda su primer aterrizaje en Cusco a 10.860 pies: el aire es tan fino que la velocidad verdadera en final se siente como un caza, y el valle solo permite aterrizar en un sentido. Tras cruzar los Andes junto a Machu Picchu, vira frente a la costa de Roma y el Coliseo y desciende sobre los montes de la Gran Muralla hacia Pekín.',
        airports: [
          { name: 'Cusco, Perú', sight: 'Aproximación RNP en el Valle Sagrado a 10.860 pies — puerta aérea a Machu Picchu' },
          { name: 'Roma Fiumicino, Italia', sight: 'Llegada sobre el mar Tirreno y el delta del Tíber con San Pedro y el Coliseo al costado' },
          { name: 'Pekín Capital, China', sight: 'Descenso norte sobre las crestas de la Gran Muralla con altitudes métricas hacia pistas paralelas' },
        ],
        bestFor: ['Viajeros de maravillas', 'Rendimiento en gran altitud', 'Monumentos icónicos'],
      },
      de: {
        title: 'Neue Sieben Weltwunder — Anden, Mauer & Ewige Stadt',
        tagline: 'Hochland-Anden bei Machu Picchu, Roms Küste und die Grate der Chinesischen Mauer.',
        pilotNote:
          'Jeder Linienpilot erinnert sich an die erste Landung in Cusco auf 10.860 Fuß: Die Luft ist so dünn, dass sich die wahre Geschwindigkeit im Endanflug wie ein Kampfjet anfühlt, und das Tal erlaubt nur eine Anflugrichtung. Nach den Anden bei Machu Picchu geht es an Roms Küste und dem Kolosseum vorbei und über die Berggrate der Chinesischen Mauer nach Peking.',
        airports: [
          { name: 'Cusco, Peru', sight: 'RNP-Talanflug auf 10.860 Fuß im Heiligen Tal – das Hochland-Tor zu Machu Picchu' },
          { name: 'Rom Fiumicino, Italien', sight: 'Anflug über das Tyrrhenische Meer mit Petersdom und Kolosseum am Horizont' },
          { name: 'Peking Capital, China', sight: 'Nordanflug über die Grate der Chinesischen Mauer mit metrischen Flughöhen auf drei Parallelpisten' },
        ],
        bestFor: ['Weltwunder-Entdecker', 'Hochland-Performance', 'Berühmte Wahrzeichen'],
      },
    },
  },
  {
    id: 'route-ancient-wonders',
    minimumSessionMinutes: 90,
    region: 'africa_middle_east',
    difficulty: 2,
    icon: 'Globe',
    airports: [
      { icao: 'OJAI', iata: 'AMM' },
      { icao: 'VIAG', iata: 'AGR' },
      { icao: 'MMUN', iata: 'CUN' },
    ],
    copy: {
      en: {
        title: 'Ancient & Modern Wonders — Petra, Taj Mahal & Chichén Itzá',
        tagline: 'Completing the Seven Wonders from Jordan’s desert plateau to Agra’s marble dome and Mayan jungle.',
        pilotNote:
          'Paired with Giza and Rio already in our logbook, this trio completes the Wonders of the World. Climb off Amman’s 2,400-foot desert plateau along the Rift corridor north of Petra, fly a genuine commercial jet approach into Agra — respecting the no-fly buffer over the Taj Mahal while its white marble gleams six kilometers off the wing — and finish over Cancún’s emerald jungle toward Chichén Itzá.',
        airports: [
          { name: 'Amman Queen Alia, Jordan', sight: 'High desert plateau corridor leading south toward Petra’s rose-red sandstone canyons' },
          { name: 'Agra, India', sight: 'Runway 23 approach over the Yamuna River bend with the white marble Taj Mahal gleaming off the wingtip' },
          { name: 'Cancún, Mexico', sight: 'Turquoise Caribbean reef meeting endless Yucatán jungle hiding the Mayan pyramids of Chichén Itzá' },
        ],
        bestFor: ['First-time captains', 'Couples & geography lovers', 'Scenic relaxed flying'],
      },
      he: EXPERIENCES_COPY_HE.routes['route-ancient-wonders'],
      ru: {
        title: 'Чудеса древности и современности — Петра, Тадж-Махал и Чичен-Ица',
        tagline: 'Завершаем карту чудес света от плато Иордании до мраморного купола Агры и джунглей майя.',
        pilotNote:
          'Вместе с пирамидами Гизы и Рио в нашей лётной книжке эта тройка собирает все чудеса света. Взлёт с пустынного плато Аммана к коридору Петры, настоящий реактивный заход в Агру с соблюдением бесполётной зоны над Тадж-Махалом, чей белый мрамор сияет в шести километрах от крыла, и финал над джунглями Юкатана в Канкуне.',
        airports: [
          { name: 'Амман Королева Алия, Иордания', sight: 'Высокое пустынное плато вдоль рифтового коридора на пути к розовым каньонам Петры' },
          { name: 'Агра, Индия', sight: 'Заход на полосу 23 над излучиной реки Ямуна с сияющим белым куполом Тадж-Махала у крыла' },
          { name: 'Канкун, Мексика', sight: 'Бирюзовый риф Карибского моря и бескрайние джунгли Юкатана на пути к Чичен-Ице' },
        ],
        bestFor: ['Первый полёт в кабине', 'Пары и ценители географии', 'Спокойные панорамные заходы'],
      },
      fr: {
        title: 'Merveilles anciennes et modernes — Pétra, Taj Mahal & Chichén Itzá',
        tagline: 'Complétez les Sept Merveilles du plateau jordanien au dôme d’Agra et à la jungle maya.',
        pilotNote:
          'Avec Gizeh et Rio déjà au carnet, ce trio complète les Merveilles du monde. Décollez du plateau d’Amman vers le couloir de Pétra, effectuez une vraie approche jet à Agra en respectant la zone interdite au-dessus du Taj Mahal qui brille à six kilomètres, puis terminez sur la jungle du Yucatán à Cancún vers Chichén Itzá.',
        airports: [
          { name: 'Amman Reine-Alia, Jordanie', sight: 'Haut plateau désertique le long du Rift menant vers les canyons roses de Pétra' },
          { name: 'Agra, Inde', sight: 'Approche piste 23 sur le méandre de la Yamuna avec le dôme blanc du Taj Mahal scintillant près de l’aile' },
          { name: 'Cancún, Mexique', sight: 'Récif turquoise des Caraïbes bordant la jungle du Yucatán vers les pyramides de Chichén Itzá' },
        ],
        bestFor: ['Baptêmes en cockpit', 'Couples et passionnés de géographie', 'Vol panoramique serein'],
      },
      ar: {
        title: 'عجائب قديمة وحديثة — البتراء وتاج محل وتشيتشن إيتزا',
        tagline: 'استكمال عجائب الدنيا السبع من هضبة الأردن إلى قبة أغرا الرخامية وأدغال المايا.',
        pilotNote:
          'إلى جانب أهرامات الجيزة وريو الموجودة في سجلنا، تُكمل هذه الثلاثية خريطة عجائب العالم. نُقلع من هضبة عمّان الصحراوية نحو ممر البتراء، وننفذ مقاربة نفاثة حقيقية إلى أغرا مع احترام منطقة حظر الطيران فوق تاج محل بينما تلمع قبته البيضاء على بُعد 6 كيلومترات، ونختتم فوق أدغال يوكاتان في كانكون نحو تشيتشن إيتزا.',
        airports: [
          { name: 'عمّان الملكة علياء، الأردن', sight: 'هضبة الصحراء المرتفعة على ممر الأخدود المتجه نحو أودية البتراء الوردية' },
          { name: 'أغرا، الهند', sight: 'مقاربة المدرج 23 فوق منعطف نهر يامونا مع لمعان قبة تاج محل الرخامية البيضاء بجوار الجناح' },
          { name: 'كانكون، المكسيك', sight: 'شعاب الكاريبي الفيروزية تلتقي بأدغال يوكاتان الممتدة نحو أهرامات تشيتشن إيتزا' },
        ],
        bestFor: ['الطيارون لأول مرة', 'الأزواج وعشاق الجغرافيا', 'طيران مريح ومبهر'],
      },
      es: {
        title: 'Maravillas Antiguas y Modernas — Petra, Taj Mahal y Chichén Itzá',
        tagline: 'Completa las Siete Maravillas desde la meseta jordana hasta Agra y la selva maya.',
        pilotNote:
          'Junto a Guiza y Río ya en nuestro libro de vuelo, este trío completa las Maravillas del Mundo. Despega desde la meseta de Amán rumbo al corredor de Petra, vuela una aproximación real en reactor a Agra — respetando la zona restringida sobre el Taj Mahal mientras su mármol brilla a seis kilómetros — y termina sobre la selva de Cancún hacia Chichén Itzá.',
        airports: [
          { name: 'Amán Reina Alia, Jordania', sight: 'Meseta desértica del Rift rumbo a los cañones rosados de Petra' },
          { name: 'Agra, India', sight: 'Aproximación a la pista 23 sobre la curva del río Yamuna con el Taj Mahal brillando junto al ala' },
          { name: 'Cancún, México', sight: 'Arrecife turquesa del Caribe junto a la selva de Yucatán camino de Chichén Itzá' },
        ],
        bestFor: ['Primerizos en cabina', 'Parejas y amantes de la geografía', 'Vuelo escénico relajado'],
      },
      de: {
        title: 'Weltwunder damals & heute — Petra, Taj Mahal & Chichén Itzá',
        tagline: 'Die Vollendung der Sieben Weltwunder vom jordanischen Plateau bis Agra und Yucatán.',
        pilotNote:
          'Zusammen mit Gizeh und Rio in unserem Logbuch schließt dieses Trio den Kreis der Weltwunder. Steigen Sie vom Hochplateau in Amman Richtung Petra, fliegen Sie einen echten Jet-Anflug auf Agra – unter Einhaltung der Flugverbotszone über dem Taj Mahal, dessen weißer Marmor sechs Kilometer neben der Tragfläche leuchtet – und landen Sie über dem Dschungel von Cancún Richtung Chichén Itzá.',
        airports: [
          { name: 'Amman Queen Alia, Jordanien', sight: 'Wüstenhochplateau entlang des Grabenbruchs auf dem Weg zu den Felsen von Petra' },
          { name: 'Agra, Indien', sight: 'Anflug auf Piste 23 über die Yamuna-Schleife mit der schimmernden Marmorkuppel des Taj Mahal' },
          { name: 'Cancún, Mexiko', sight: 'Türkises Karibikriff trifft auf den Dschungel Yucatáns Richtung Chichén Itzá' },
        ],
        bestFor: ['Erstflieger', 'Paare & Geografie-Fans', 'Entspannte Panoramaroute'],
      },
    },
  },
  {
    id: 'route-glacier-fjords',
    minimumSessionMinutes: 90,
    region: 'americas',
    difficulty: 5,
    icon: 'Compass',
    airports: [
      { icao: 'PAJN', iata: 'JNU' },
      { icao: 'BGSF', iata: 'SFJ' },
      { icao: 'ENBO', iata: 'BOO' },
    ],
    copy: {
      en: {
        title: 'Glacier Fjords & Real-World 737 Bush Classics',
        tagline: 'The three toughest high-latitude jet approaches where real Boeing 737s earn their keep.',
        pilotNote:
          'If Ísafjörður is the ultimate simulator dare, these three are the real-world airline proving grounds. Juneau’s curved RNP AR approach down the Gastineau Channel was literally pioneered on the Boeing 737 — weaving between 4,000-foot glacial walls until you roll wings-level seconds from touchdown. Pair that with Kangerlussuaq’s katabatic ice-cap winds in Greenland and Bodø’s squall-lashed runway facing Norway’s Lofoten wall.',
        airports: [
          { name: 'Juneau, Alaska', sight: 'Curved Gastineau Channel RNP AR weaving between 4,000-ft peaks past the Mendenhall Glacier' },
          { name: 'Kangerlussuaq, Greenland', sight: '170 km Arctic fjord carved beside the Greenland Ice Sheet with sharp katabatic winds' },
          { name: 'Bodø, Norway', sight: 'North of the Arctic Circle facing the jagged Lofoten granite wall in Norwegian Sea snow squalls' },
        ],
        bestFor: ['Returning captains', 'RNP & mountain flight fans', 'Authentic assessment challenge'],
      },
      he: EXPERIENCES_COPY_HE.routes['route-glacier-fjords'],
      ru: {
        title: 'Ледниковые фьорды — суровая классика 737',
        tagline: 'Три самых сложных высокоширотных захода, где настоящий Boeing 737 работает на пределе.',
        pilotNote:
          'Если Исафьордюр — вызов для симулятора, то эти три полосы — настоящие полигоны линейных авиакомпаний. Криволинейный заход RNP AR в Джуно по проливу Гастино разрабатывали именно для Boeing 737 между ледниковыми стенами высотой 4000 футов. Добавьте стоковые ветры ледового щита Гренландии в Кангерлуссуаке и снежные шквалы Будё у стены Лофотен.',
        airports: [
          { name: 'Джуно, Аляска', sight: 'Изогнутый заход RNP AR по каналу Гастино между вершинами 4000 футов мимо ледника Менденхолл' },
          { name: 'Кангерлуссуак, Гренландия', sight: 'Арктический фьорд длиной 170 км у края ледового щита с резкими катабатическими ветрами' },
          { name: 'Будё, Норвегия', sight: 'За Полярным кругом напротив гранитной стены Лофотенских островов в снежных шквалах' },
        ],
        bestFor: ['Повторные гости', 'Ценители RNP и горных заходов', 'Настоящая проверка мастерства'],
      },
      fr: {
        title: 'Fjords glaciaires et vrais classiques 737 du Grand Nord',
        tagline: 'Les trois approches de haute latitude où le Boeing 737 prouve sa valeur chaque jour.',
        pilotNote:
          'Si Ísafjörður est le défi ultime du simulateur, ces trois pistes sont les vrais terrains d’épreuve de ligne. L’approche courbe RNP AR de Juneau dans le chenal Gastineau a été pionnière sur Boeing 737, serpentant entre des parois glaciaires de 4 000 pieds jusqu’au toucher. Ajoutez les vents catabatiques de la calotte groenlandaise à Kangerlussuaq et les grains de neige face aux Lofoten à Bodø.',
        airports: [
          { name: 'Juneau, Alaska', sight: 'Approche courbe RNP AR dans le chenal Gastineau entre des sommets de 4 000 pieds et le glacier Mendenhall' },
          { name: 'Kangerlussuaq, Groenland', sight: 'Fjord arctique de 170 km au bord de l’inlandsis avec vents catabatiques soutenus' },
          { name: 'Bodø, Norvège', sight: 'Au nord du cercle polaire face au mur de granit des Lofoten sous les grains de la mer de Norvège' },
        ],
        bestFor: ['Pilotes habitués', 'Passionnés de RNP et de montagne', 'Contrôle de haut niveau'],
      },
      ar: {
        title: 'المضائق الجليدية وكلاسيكيات بوينغ 737 القطبية',
        tagline: 'أصعب ثلاث مقاربات نفاثة في العروض العليا حيث تثبت بوينغ 737 الحقيقية جدارتها.',
        pilotNote:
          'إذا كان إيسافيوردور تحدي المحاكي الأقصى، فهذه المطارات الثلاثة هي ميادين الاختبار الحقيقية لشركات الطيران. مقاربة RNP AR المنحنية في جونو عبر قناة غاستينو طُوّرت أصلاً لطائرة بوينغ 737 بين جدران جليدية بارتفاع 4,000 قدم. أضف إليها الرياح الهابطة من الغطاء الجليدي في غرينلاند وعواصف الثلج في بودو أمام جدار لوفوتن.',
        airports: [
          { name: 'جونو، ألاسكا', sight: 'مقاربة RNP AR منحنية داخل قناة غاستينو بين قمم 4,000 قدم وبمحاذاة نهر ميندنهول الجليدي' },
          { name: 'كانغيرلوسواك، غرينلاند', sight: 'مضيق قطبي بطول 170 كم بجوار الغطاء الجليدي مع رياح جبلية هابطة حادة' },
          { name: 'بودو، النرويج', sight: 'شمال الدائرة القطبية في مواجهة جدار جزر لوفوتن الغرانيتي وسط عواصف بحر النرويج' },
        ],
        bestFor: ['الطيّارون العائدون', 'عشاق ملاحة RNP والجبال', 'اختبار كفاءة حقيقي'],
      },
      es: {
        title: 'Fiordos Glaciares — Clásicos Reales del 737',
        tagline: 'Las tres aproximaciones reales de alta latitud donde el Boeing 737 demuestra su temple.',
        pilotNote:
          'Si Ísafjörður es el desafío definitivo del simulador, estos tres aeropuertos son los verdaderos campos de prueba de aerolínea. La aproximación curva RNP AR de Juneau por el canal Gastineau nació precisamente en el Boeing 737, serpenteando entre paredes glaciares de 4.000 pies. Súmale los vientos catabáticos del casquete glaciar de Groenlandia y las turbonadas frente a las islas Lofoten en Bodø.',
        airports: [
          { name: 'Juneau, Alaska', sight: 'Aproximación curva RNP AR por el canal Gastineau entre cumbres de 4.000 pies y el glaciar Mendenhall' },
          { name: 'Kangerlussuaq, Groenlandia', sight: 'Fiordo ártico de 170 km junto al casquete glaciar con intensos vientos catabáticos' },
          { name: 'Bodø, Noruega', sight: 'Al norte del Círculo Polar frente al muro de granito de las Lofoten entre chubascos de nieve' },
        ],
        bestFor: ['Pilotos que repiten', 'Fans de RNP y alta montaña', 'Auténtica prueba de comandante'],
      },
      de: {
        title: 'Gletscherfjorde & echte 737-Polarklassiker',
        tagline: 'Die drei härtesten realen Nord-Anflüge, auf denen die Boeing 737 täglich überzeugt.',
        pilotNote:
          'Wenn Ísafjörður die ultimative Simulator-Mutprobe ist, sind diese drei Plätze echte Linien-Prüfsteine. Der gekrümmte RNP-AR-Anflug in Juneau durch den Gastineau Channel wurde buchstäblich auf der Boeing 737 entwickelt – zwischen 4.000 Fuß hohen Gletscherwänden bis kurz vor dem Aufsetzen. Dazu katabatische Fallwinde am grönländischen Eisschild in Kangerlussuaq und Schneeböen vor den Lofoten in Bodø.',
        airports: [
          { name: 'Juneau, Alaska', sight: 'Gekrümmter RNP-AR-Anflug im Gastineau Channel zwischen 4.000-Fuß-Gipfeln und Mendenhall-Gletscher' },
          { name: 'Kangerlussuaq, Grönland', sight: '170 km langer Arktis-Fjord direkt am Inlandeis mit scharfen katabatischen Fallwinden' },
          { name: 'Bodø, Norwegen', sight: 'Nördlich des Polarkreises vor der gezackten Granitwand der Lofoten in arktischen Schneeschauern' },
        ],
        bestFor: ['Wiederkehrende Gäste', 'RNP- & Gebirgsflug-Fans', 'Echter Checkride-Anspruch'],
      },
    },
  },
];
