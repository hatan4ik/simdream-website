import { EXPERIENCES_COPY_HE } from '@/lib/data/experience-routes-he';
import type { WorldRoute } from '@/lib/data/experience-routes';

/** Wave 2 (Night Skylines, US Tight Urban Strips, Literature & Cinema): WSSS/OTHH/ZSSS, KSAN/KMDW/KMIA, LFBO/EGPH/GMMN, LIPZ/LRCL/LTFM. */
export const WAVE2_ROUTES_SKYLINES_STORIES: WorldRoute[] = [
  {
    id: 'route-midnight-skylines',
    minimumSessionMinutes: 90,
    region: 'asia_pacific',
    difficulty: 3,
    icon: 'Globe',
    airports: [
      { icao: 'WSSS', iata: 'SIN' },
      { icao: 'OTHH', iata: 'DOH' },
      { icao: 'ZSSS', iata: 'SHA' },
    ],
    copy: {
      en: {
        title: 'Midnight Skylines & Neon Runways — Volume II',
        tagline: 'A floating city of ships, glowing desert glass towers, and an ultra-close urban neon corridor.',
        pilotNote:
          'Since Las Vegas, Tokyo Haneda, and London City already hold our first Night Neon slot, here is Volume II — the three most hypnotic night approaches left on the planet. Descending into Singapore over a thousand anchored cargo ships looks like landing on a sea of stars; Doha’s black-water Gulf arrival tests night depth perception; and Shanghai Hongqiao puts Lujiazui’s megatowers right in your peripheral vision.',
        airports: [
          { name: 'Singapore Changi, Singapore', sight: 'Marina Bay Sands lit off the left wing over a thousand glowing anchored ships in the Strait' },
          { name: 'Doha Hamad, Qatar', sight: 'Night approach across the dark Persian Gulf mirror toward West Bay’s glowing glass towers' },
          { name: 'Shanghai Hongqiao, China', sight: 'Razor-close downtown night descent past the neon skyline of Lujiazui onto twin parallels' },
        ],
        bestFor: ['Night-flight lovers', 'Urban skyline fans', 'Glass-cockpit visuals'],
      },
      he: EXPERIENCES_COPY_HE.routes['route-midnight-skylines'],
      ru: {
        title: 'Полуночные мегаполисы и неоновые полосы — Часть II',
        tagline: 'Плавающий город кораблей, светящиеся башни пустыни и ночной коридор среди небоскрёбов.',
        pilotNote:
          'Лас-Вегас, Токио Ханэда и Лондон-Сити уже в нашей первой ночной программе — а вот вторая часть с тремя самыми гипнотическими ночными заходами мира. Снижение в Сингапур над тысячей освещённых судов похоже на посадку на море звёзд; чёрная вода залива в Дохе проверяет ночное восприятие глубины; а Шанхай Хунцяо ставит башни Луцзяцзуй прямо у иллюминатора.',
        airports: [
          { name: 'Сингапур Чанги, Сингапур', sight: 'Сияющий Marina Bay Sands слева и сотни освещённых судов на рейде Сингапурского пролива' },
          { name: 'Доха Хамад, Катар', sight: 'Ночной заход над тёмным зеркалом Персидского залива к стеклянным башням Вест-Бэй' },
          { name: 'Шанхай Хунцяо, Китай', sight: 'Близкий городской ночной заход мимо неоновых небоскрёбов Луцзяцзуй на параллельные полосы' },
        ],
        bestFor: ['Любители ночных полётов', 'Ценители городских панорам', 'Эффектная ночная кабина'],
      },
      fr: {
        title: 'Skylines de minuit et pistes néon — Volume II',
        tagline: 'Mer de navires illuminés, tours de verre du désert et couloir urbain nocturne au ras des tours.',
        pilotNote:
          'Las Vegas, Tokyo Haneda et London City occupent déjà notre premier volet nocturne : voici le Volume II, les trois approches de nuit les plus hypnotiques au monde. Descendre sur Singapour au-dessus d’un millier de cargos éclairés ressemble à une mer d’étoiles ; l’eau noire du Golfe à Doha met votre perception de profondeur à l’épreuve ; et Shanghai Hongqiao place les gratte-ciel de Lujiazui à portée de regard.',
        airports: [
          { name: 'Singapour Changi, Singapour', sight: 'Marina Bay Sands illuminé à gauche au-dessus d’un millier de navires au mouillage dans le détroit' },
          { name: 'Doha Hamad, Qatar', sight: 'Approche de nuit sur le miroir sombre du golfe Persique face aux tours de verre de West Bay' },
          { name: 'Shanghai Hongqiao, Chine', sight: 'Descente urbaine nocturne très proche des gratte-ciel néon de Lujiazui vers deux pistes parallèles' },
        ],
        bestFor: ['Amoureux du vol de nuit', 'Fans de skylines urbaines', 'Ambiance cockpit nocturne'],
      },
      ar: {
        title: 'أفق منتصف الليل ومدارج النيون — الجزء الثاني',
        tagline: 'مدينة عائمة من السفن المضيئة، أبراج زجاجية صحراوية، وممر حضري متوهج ليلاً.',
        pilotNote:
          'بما أن لاس فيغاس وطوكيو هانيدا ولندن سيتي موجودة في مجموعتنا الليلية الأولى، إليكم الجزء الثاني بأكثر ثلاث مقاربات ليلية سحراً في العالم. الهبوط في سنغافورة فوق ألف سفينة مضيئة يبدو كالهبوط على بحر من النجوم؛ ومياه الخليج الداكنة في الدوحة تختبر تقدير العمق الليلي؛ بينما تضع شنغهاي هونغكياو ناطحات سحاب لوجيازوي بجانب النافذة مباشرة.',
        airports: [
          { name: 'سنغافورة شانغي، سنغافورة', sight: 'إطلالة مارينا باي ساندز المضيء يساراً فوق مئات السفن الراسية كبحر من الأضواء' },
          { name: 'الدوحة حمد، قطر', sight: 'مقاربة ليلية فوق مرآة الخليج العربي الداكنة نحو أبراج الخليج الغربي الزجاجية' },
          { name: 'شنغهاي هونغكياو، الصين', sight: 'هبوط ليلي حضري قريب بمحاذاة أفق نيون لوجيازوي نحو المدارج المتوازية' },
        ],
        bestFor: ['عشاق الطيران الليلي', 'محبو أفق المدن الحديثة', 'مشهد قمرة زجاجية ليلاً'],
      },
      es: {
        title: 'Horizontes de Medianoche y Pistas de Neón — Vol. II',
        tagline: 'Una ciudad flotante de barcos, torres de cristal en el desierto y un corredor urbano nocturno.',
        pilotNote:
          'Con Las Vegas, Tokio Haneda y London City ya en nuestro primer trío nocturno, aquí llega el Volumen II con las tres aproximaciones nocturnas más hipnóticas del planeta. Bajar hacia Singapur sobre mil barcos iluminados parece aterrizar en un mar de estrellas; las aguas oscuras del Golfo en Doha ponen a prueba la percepción de profundidad; y Shanghái Hongqiao sitúa las torres de Lujiazui justo junto a tu ventanilla.',
        airports: [
          { name: 'Singapur Changi, Singapur', sight: 'Marina Bay Sands iluminado a la izquierda sobre cientos de barcos fondeados en el estrecho' },
          { name: 'Doha Hamad, Catar', sight: 'Aproximación nocturna sobre el oscuro golfo Pérsico frente a las torres de cristal de West Bay' },
          { name: 'Shanghái Hongqiao, China', sight: 'Descenso urbano nocturno rozando el perfil de neón de Lujiazui hacia pistas paralelas' },
        ],
        bestFor: ['Amantes del vuelo nocturno', 'Fans de skylines', 'Cabina de cristal de noche'],
      },
      de: {
        title: 'Mitternachts-Skylines & Neon-Pisten — Teil II',
        tagline: 'Ein Lichtermeer aus Schiffen, Wüstentürme aus Glas und ein urbaner Nachtkorridor.',
        pilotNote:
          'Da Las Vegas, Tokio Haneda und London City bereits in unserem ersten Nacht-Trio stehen, folgt hier Teil II mit drei der faszinierendsten Nachtanflüge der Welt. Der Sinkflug nach Singapur über tausend beleuchtete Frachter wirkt wie ein Sternenmeer; Dohas dunkles Golfwasser prüft die Tiefenwahrnehmung; und Shanghai Hongqiao rückt die Megatürme von Lujiazui direkt ins Blickfeld.',
        airports: [
          { name: 'Singapur Changi, Singapur', sight: 'Beleuchtetes Marina Bay Sands links über tausend vor Anker liegenden Schiffen in der Straße' },
          { name: 'Doha Hamad, Katar', sight: 'Nachtanflug über den dunklen Persischen Golf auf die leuchtenden Glastürme von West Bay zu' },
          { name: 'Shanghai Hongqiao, China', sight: 'Stadtnaher Nachtanflug vorbei an der Neon-Skyline von Lujiazui auf parallele Pisten' },
        ],
        bestFor: ['Nachtflug-Begeisterte', 'Skyline-Liebhaber', 'Glascockpit bei Nacht'],
      },
    },
  },
  {
    id: 'route-us-tight-strips',
    minimumSessionMinutes: 90,
    region: 'americas',
    difficulty: 4,
    icon: 'Compass',
    airports: [
      { icao: 'KSAN', iata: 'SAN' },
      { icao: 'KMDW', iata: 'MDW' },
      { icao: 'KMIA', iata: 'MIA' },
    ],
    copy: {
      en: {
        title: 'American Downtown Skylines & Tight Urban Strips',
        tagline: 'Parking-garage roofs in San Diego, Chicago Midway’s brick-house box, and Miami’s electric bay.',
        pilotNote:
          'Ask any veteran U.S. 737 captain which domestic approaches wake you up faster than espresso. San Diego Runway 27 drops you down a steeper 3.5-degree glidepath right over a downtown parking garage beside Top Gun’s North Island carrier docks — with real TOPGN and COMIX STAR charts overhead. Chicago Midway is a classic 1,988-meter short-field box, before Miami closes out over South Beach and Brickell’s neon canyon.',
        airports: [
          { name: 'San Diego, California', sight: 'Steep 3.5° Runway 27 glidepath over Balboa Park and the Laurel Street garage beside Top Gun bay' },
          { name: 'Chicago Midway, Illinois', sight: 'Iconic 1,988 m 737 strip boxed inside one square mile of brick houses beside Chicago’s skyline' },
          { name: 'Miami, Florida', sight: 'Crossing Biscayne Bay, South Beach, and Brickell’s glass towers amid glowing dusk storms' },
        ],
        bestFor: ['Short-field precision fans', 'U.S. airline enthusiasts', 'Firm-touchdown airmanship'],
      },
      he: EXPERIENCES_COPY_HE.routes['route-us-tight-strips'],
      ru: {
        title: 'Тесные городские полосы и небоскрёбы США',
        tagline: 'Крыша парковки в Сан-Диего, квартал Чикаго Мидуэй и неоновый залив Майами.',
        pilotNote:
          'Спросите любого опытного командира 737 в США, какие заходы бодрят лучше эспрессо. Полоса 27 в Сан-Диего ведёт по крутой глиссаде 3,5° прямо над крышей парковки рядом с базой авианосцев из «Топ Гана» — с реальными схемами TOPGN и COMIX. Чикаго Мидуэй — культовая короткая полоса 1988 м в квадрате жилых домов, а Майами завершает маршрут над Саут-Бич и башнями Брикелла.',
        airports: [
          { name: 'Сан-Диего, Калифорния', sight: 'Крутая глиссада 3,5° на полосу 27 над парком Бальбоа и крышей парковки у бухты «Топ Гана»' },
          { name: 'Чикаго Мидуэй, Иллинойс', sight: 'Короткая полоса 1988 м для 737, зажатая в квадратной миле жилых кварталов у центра Чикаго' },
          { name: 'Майами, Флорида', sight: 'Проход над заливом Бискейн, Саут-Бич и неоновыми небоскрёбами Брикелла на закате' },
        ],
        bestFor: ['Любители точных посадок', 'Фанаты американской авиации', 'Торможение на короткой полосе'],
      },
      fr: {
        title: 'Skylines américaines et pistes urbaines serrées',
        tagline: 'Toits de parking à San Diego, carré urbain de Chicago Midway et baie électrique de Miami.',
        pilotNote:
          'Demandez à tout commandant de 737 américain quelles approches réveillent plus vite qu’un expresso. La piste 27 de San Diego impose une pente de 3,5° au ras d’un parking devant la base aéronavale de Top Gun — avec les vraies arrivées TOPGN et COMIX. Chicago Midway enferme 1 988 m de piste au milieu des maisons, avant de clore sur la baie de Miami et les tours de Brickell.',
        airports: [
          { name: 'San Diego, Californie', sight: 'Pente forte de 3,5° vers la piste 27 au-dessus du parc Balboa et du parking face à la baie Top Gun' },
          { name: 'Chicago Midway, Illinois', sight: 'Piste courte mythique de 1 988 m enclavée dans un carré de quartiers résidentiels près du centre' },
          { name: 'Miami, Floride', sight: 'Traversée de Biscayne Bay, South Beach et des tours de verre de Brickell au crépuscule' },
        ],
        bestFor: ['Adeptes de la précision courte piste', 'Fans d’aviation américaine', 'Freinage maîtrisé'],
      },
      ar: {
        title: 'أفق المدن الأمريكية والمدارج الحضرية الضيقة',
        tagline: 'أسطح المباني في سان دييغو، مربع شيكاغو ميدواي، وخليج ميامي المتلألئ.',
        pilotNote:
          'اسأل أي قبطان بوينغ 737 مخضرم في أمريكا عن المقاربات التي توقظك أسرع من القهوة. المدرج 27 في سان دييغو ينزل بك بزاوية حادة 3.5 درجة فوق مرآب وسط المدينة بجانب ميناء حاملات الطائرات في فيلم Top Gun، ومع مسارات TOPGN وCOMIX الحقيقية. شيكاغو ميدواي مدرج قصير بطول 1,988 متراً وسط المنازل، وتختتم ميامي فوق ساوث بيتش وأبراج بريكل.',
        airports: [
          { name: 'سان دييغو، كاليفورنيا', sight: 'مسار هبوط حاد بزاوية 3.5° نحو المدرج 27 فوق منتزه بالبوا ومباني وسط المدينة وخليج Top Gun' },
          { name: 'شيكاغو ميدواي، إلينوي', sight: 'مدرج 737 القصير الشهير بطول 1,988 متراً محصوراً داخل مربع سكني بجانب أفق شيكاغو' },
          { name: 'ميامي، فلوريدا', sight: 'عبور خليج بيسكاين وساوث بيتش وأبراج بريكل الزجاجية وسط أضواء المساء' },
        ],
        bestFor: ['عشاق الدقة في المدارج القصيرة', 'معجبو الطيران الأمريكي', 'مهارة الكبح والهبوط المتقن'],
      },
      es: {
        title: 'Skylines de EE. UU. y Pistas Urbanas Ajustadas',
        tagline: 'Azoteas en San Diego, la caja urbana de Chicago Midway y la bahía iluminada de Miami.',
        pilotNote:
          'Pregunta a cualquier comandante veterano de 737 en EE. UU. qué aproximaciones despiertan más rápido que un café. La pista 27 de San Diego te baja por una senda de 3,5° sobre un aparcamiento junto a los muelles de Top Gun — con las llegadas reales TOPGN y COMIX. Chicago Midway es un clásico de 1.988 m rodeado de casas, antes de cerrar sobre South Beach y los rascacielos de Brickell en Miami.',
        airports: [
          { name: 'San Diego, California', sight: 'Senda pronunciada de 3,5° a la pista 27 sobre Balboa Park y el aparcamiento junto a la bahía Top Gun' },
          { name: 'Chicago Midway, Illinois', sight: 'Mítica pista de 1.988 m para 737 encajonada en una milla cuadrada de casas junto al skyline' },
          { name: 'Miami, Florida', sight: 'Cruce sobre Biscayne Bay, South Beach y las torres de cristal de Brickell al anochecer' },
        ],
        bestFor: ['Amantes de pistas cortas', 'Fans de la aviación estadounidense', 'Precisión de toma y frenado'],
      },
      de: {
        title: 'US-Innenstadt-Skylines & Enge Stadtpisten',
        tagline: 'Parkhausdächer in San Diego, Chicago Midways Häuserblock und Miamis beleuchtete Bucht.',
        pilotNote:
          'Fragen Sie jeden erfahrenen US-737-Kapitän, welche Anflüge schneller wach machen als Espresso. Piste 27 in San Diego führt auf steilen 3,5° dicht über ein Parkhaus neben den Flugzeugträger-Docks von Top Gun – samt echter TOPGN- und COMIX-Anflugrouten. Chicago Midway zwängt 1.988 m Bahn mitten in Wohnhäuser, bevor Miami über South Beach und Brickells Glastürme abschließt.',
        airports: [
          { name: 'San Diego, Kalifornien', sight: 'Steiler 3,5°-Gleitpfad auf Piste 27 über Balboa Park und Parkhaus neben der Top-Gun-Bucht' },
          { name: 'Chicago Midway, Illinois', sight: 'Legendäre 1.988 m kurze 737-Piste mitten in einem Wohnviertel neben Chicagos Skyline' },
          { name: 'Miami, Florida', sight: 'Anflug über Biscayne Bay, South Beach und die Glastürme von Brickell im Abendleuchten' },
        ],
        bestFor: ['Kurzbahnen-Spezialisten', 'US-Airlines-Fans', 'Präzise Bremsmanöver'],
      },
    },
  },
  {
    id: 'route-books-flight-deck',
    minimumSessionMinutes: 90,
    region: 'europe',
    difficulty: 3,
    icon: 'BookOpen',
    airports: [
      { icao: 'LFBO', iata: 'TLS' },
      { icao: 'EGPH', iata: 'EDI' },
      { icao: 'GMMN', iata: 'CMN' },
    ],
    copy: {
      en: {
        title: 'Books From the Flight Deck — The Little Prince, Harry Potter & Casablanca',
        tagline: 'Three real airline approaches woven directly into the world’s most beloved stories.',
        pilotNote:
          'Literature and aviation grew up together on these exact tracks. Antoine de Saint-Exupéry launched the real Aéropostale night-mail runs from Toulouse down the Atlantic coast to Casablanca — the skies that gave us Night Flight and The Little Prince, years before Humphrey Bogart made Casablanca’s foggy runway cinema’s most famous farewell. In between, sweep over Scotland’s rust-red Forth Rail Bridge into Edinburgh, birthplace of Harry Potter.',
        airports: [
          { name: 'Toulouse-Blagnac, France', sight: 'Birthplace of Saint-Exupéry’s Aéropostale night-mail flights and The Little Prince over the Garonne' },
          { name: 'Edinburgh, Scotland', sight: 'Runway 24 approach across the rust-red Forth Rail Bridge beneath Harry Potter’s castle skyline' },
          { name: 'Casablanca Mohammed V, Morocco', sight: 'Classic Atlantic coastal mist on Casablanca’s farewell runway and historic Aéropostale stop' },
        ],
        bestFor: ['Book & cinema lovers', 'Romantic & thoughtful gifts', 'Families with teens'],
      },
      he: EXPERIENCES_COPY_HE.routes['route-books-flight-deck'],
      ru: {
        title: 'Книги из кабины — Маленький принц, Гарри Поттер и Касабланка',
        tagline: 'Три настоящих авиационных захода, вплетённых в самые любимые истории мира.',
        pilotNote:
          'Литература и авиация выросли вместе именно на этих трассах. Антуан де Сент-Экзюпери летал на ночных почтовых рейсах «Аэропостали» из Тулузы вдоль Атлантики в Касабланку — так родились «Ночной полёт» и «Маленький принц» задолго до знаменитого тумана «Касабланки». А между ними вы пройдёте над красным мостом Ферт-оф-Форт в Эдинбург, где родился Гарри Поттер.',
        airports: [
          { name: 'Тулуза-Бланьяк, Франция', sight: 'Аэродром вылета Сент-Экзюпери и почтовых рейсов «Маленького принца» над Гаронной' },
          { name: 'Эдинбург, Шотландия', sight: 'Заход на полосу 24 прямо над красным мостом Ферт-оф-Форт к замку и родине Гарри Поттера' },
          { name: 'Касабланка Мохаммед V, Марокко', sight: 'Атлантический туман на легендарной полосе прощания «Касабланки» и базе «Аэропостали»' },
        ],
        bestFor: ['Любители книг и кино', 'Романтический подарок', 'Семьи с подростками'],
      },
      fr: {
        title: 'Livres vus du cockpit — Le Petit Prince, Harry Potter & Casablanca',
        tagline: 'Trois vraies approches de ligne tissées au cœur des plus belles histoires.',
        pilotNote:
          'Littérature et aviation ont grandi ensemble sur ces lignes exactes. Antoine de Saint-Exupéry s’élançait de Toulouse sur les vols postaux nocturnes de l’Aéropostale vers Casablanca — donnant naissance à Vol de Nuit et au Petit Prince bien avant le brouillard mythique de Casablanca au cinéma. Entre les deux, survolez le pont rouge du Forth vers Édimbourg, berceau d’Harry Potter.',
        airports: [
          { name: 'Toulouse-Blagnac, France', sight: 'Départ des courriers nocturnes de Saint-Exupéry et de l’Aéropostale au-dessus de la Garonne' },
          { name: 'Édimbourg, Écosse', sight: 'Approche piste 24 sur le pont rouge du Forth face au château où naquit Harry Potter' },
          { name: 'Casablanca Mohammed V, Maroc', sight: 'Brume côtière atlantique sur la piste légendaire de Casablanca et escale de l’Aéropostale' },
        ],
        bestFor: ['Amoureux de livres et cinéma', 'Cadeau romantique', 'Familles et adolescents'],
      },
      ar: {
        title: 'كتب من قمرة القيادة — الأمير الصغير وهاري بوتر وكازابلانكا',
        tagline: 'ثلاث مقاربات طيران حقيقية ارتبطت بأجمل القصص والروايات العالمية.',
        pilotNote:
          'نشأ الأدب والطيران معاً على هذه المسارات تحديداً. انطلق أنطوان دو سانت إكزوبيري برحلات البريد الليلي من تولوز على الساحل الأطلسي إلى الدار البيضاء، ومن تلك السماء وُلدت رواية الأمير الصغير قبل سنوات من مشهد الوداع الشهير في فيلم كازابلانكا. وبينهما نحلّق فوق جسر فورث الأحمر الشهير نحو إدنبرة حيث كُتبت سلسلة هاري بوتر.',
        airports: [
          { name: 'تولوز بلانياك، فرنسا', sight: 'مطار انطلاق رحلات سانت إكزوبيري البريدية الليلية ومصدر إلهام الأمير الصغير فوق نهر غارون' },
          { name: 'إدنبرة، إسكتلندا', sight: 'مقاربة المدرج 24 فوق جسر فورث الحديدي الأحمر بمحاذاة القلعة وموطن هاري بوتر' },
          { name: 'الدار البيضاء محمد الخامس، المغرب', sight: 'ضباب الساحل الأطلسي الكلاسيكي على مدرج فيلم كازابلانكا ومحطة البريد الجوي التاريخية' },
        ],
        bestFor: ['محبو الأدب والسينما', 'هدية رومانسية مبتكرة', 'العائلات واليافعون'],
      },
      es: {
        title: 'Libros Desde la Cabina — El Principito, Harry Potter y Casablanca',
        tagline: 'Tres aproximaciones reales tejidas en las historias más queridas del mundo.',
        pilotNote:
          'Literatura y aviación crecieron juntas sobre estas mismas rutas. Antoine de Saint-Exupéry despegaba desde Toulouse en los vuelos nocturnos de correo de Aéropostale rumbo a Casablanca — el cielo del que nacieron Vuelo Nocturno y El Principito, años antes de la famosa despedida en la niebla de Casablanca. Entre ambas, cruza el puente rojo de Forth hacia Edimburgo, cuna de Harry Potter.',
        airports: [
          { name: 'Toulouse-Blagnac, Francia', sight: 'Base de los vuelos nocturnos de Saint-Exupéry y El Principito sobre el río Garona' },
          { name: 'Edimburgo, Escocia', sight: 'Aproximación a la pista 24 sobre el puente rojo de Forth junto al castillo de Harry Potter' },
          { name: 'Casablanca Mohammed V, Marruecos', sight: 'Niebla atlántica clásica en la mítica pista de despedida de Casablanca y escala de Aéropostale' },
        ],
        bestFor: ['Amantes de libros y cine', 'Regalos románticos originales', 'Familias con adolescentes'],
      },
      de: {
        title: 'Bücher aus dem Cockpit — Der Kleine Prinz, Harry Potter & Casablanca',
        tagline: 'Drei echte Linienanflüge, verwoben mit den beliebtesten Geschichten der Welt.',
        pilotNote:
          'Literatur und Luftfahrt wuchsen genau auf diesen Strecken zusammen. Antoine de Saint-Exupéry startete die Nachtpostflüge der Aéropostale in Toulouse entlang der Atlantikküste nach Casablanca – der Himmel, aus dem Nachtflug und Der Kleine Prinz entstanden, Jahre vor Bogarts Abschied im Nebel von Casablanca. Dazwischen geht es über die rote Forth Bridge nach Edinburgh, der Geburtsstadt von Harry Potter.',
        airports: [
          { name: 'Toulouse-Blagnac, Frankreich', sight: 'Startplatz von Saint-Exupérys Nachtpostflügen und dem Kleinen Prinzen über der Garonne' },
          { name: 'Edinburgh, Schottland', sight: 'Anflug auf Piste 24 über die rote Forth-Eisenbahnbrücke vor Harry Potters Schlosskulisse' },
          { name: 'Casablanca Mohammed V, Marokko', sight: 'Klassischer Atlantiknebel auf der berühmten Abschiedspiste von Casablanca und Aéropostale-Station' },
        ],
        bestFor: ['Buch- & Filmfans', 'Romantische Geschenkideen', 'Familien mit Jugendlichen'],
      },
    },
  },
  {
    id: 'route-cinema-spies',
    minimumSessionMinutes: 90,
    region: 'europe',
    difficulty: 3,
    icon: 'Compass',
    airports: [
      { icao: 'LIPZ', iata: 'VCE' },
      { icao: 'LRCL', iata: 'CLJ' },
      { icao: 'LTFM', iata: 'IST' },
    ],
    copy: {
      en: {
        title: 'Silver-Screen & Spy Runways — 007, Dracula & The Orient Express',
        tagline: 'Venetian canals, Transylvanian Carpathian mist, and the strait where two continents collide.',
        pilotNote:
          'Pure espionage cinema from the captain’s seat. Skim low across the Venetian Lagoon past St. Mark’s Campanile — backdrop from Casino Royale to Moonraker — then drop into the misty Carpathian hills of Cluj-Napoca in the heart of Bram Stoker’s Transylvania. Finish crossing the Bosphorus Strait into Istanbul, terminus of Agatha Christie’s Orient Express, where Black Sea crosswinds keep your feet working right to the centerline.',
        airports: [
          { name: 'Venice Marco Polo, Italy', sight: 'Low approach across the Venetian Lagoon past St. Mark’s Bell Tower from classic James Bond films' },
          { name: 'Cluj-Napoca, Romania', sight: 'Misty Carpathian valley ridges in the heart of Bram Stoker’s Transylvania' },
          { name: 'Istanbul, Turkey', sight: 'Crossing the Bosphorus Strait to the Orient Express terminus in brisk Black Sea crosswinds' },
        ],
        bestFor: ['Cinema & mystery fans', 'Moody European weather', 'Coastal & valley approaches'],
      },
      he: EXPERIENCES_COPY_HE.routes['route-cinema-spies'],
      ru: {
        title: 'Кино и шпионские полосы — 007, Дракула и Восточный экспресс',
        tagline: 'Венецианская лагуна, карпатские туманы Трансильвании и пролив между двумя континентами.',
        pilotNote:
          'Чистое шпионское кино из кресла командира. Пройдите низко над Венецианской лагуной мимо колокольни Сан-Марко из фильмов о Джеймсе Бонде, затем снизьтесь среди туманных карпатских холмов Клуж-Напоки в самом сердце Трансильвании Брэма Стокера и завершите над Босфором в Стамбуле — конечной станции «Восточного экспресса» под порывами с Чёрного моря.',
        airports: [
          { name: 'Венеция Марко Поло, Италия', sight: 'Низкий заход над Венецианской лагуной мимо площади Сан-Марко из фильмов об агенте 007' },
          { name: 'Клуж-Напока, Румыния', sight: 'Туманные долины Карпат в самом сердце Трансильвании из «Дракулы» Брэма Стокера' },
          { name: 'Стамбул, Турция', sight: 'Проход над Босфором к конечной точке «Восточного экспресса» при свежем ветре с Чёрного моря' },
        ],
        bestFor: ['Киноманы и любители детективов', 'Атмосферная европейская погода', 'Береговые и долинные заходы'],
      },
      fr: {
        title: 'Pistes de cinéma et d’espionnage — 007, Dracula & L’Orient-Express',
        tagline: 'Lagune de Venise, brumes de Transylvanie et détroit où deux continents se rencontrent.',
        pilotNote:
          'Pur cinéma d’espionnage depuis le siège gauche. Rasez la lagune de Venise devant le campanile Saint-Marc — décor de Casino Royale à Moonraker — puis descendez dans les collines brumeuses des Carpates à Cluj-Napoca, au cœur de la Transylvanie de Bram Stoker. Terminez au-dessus du Bosphore vers Istanbul, terminus de l’Orient-Express, sous les vents traversiers de la mer Noire.',
        airports: [
          { name: 'Venise Marco Polo, Italie', sight: 'Approche rase sur la lagune de Venise devant le campanile Saint-Marc des films James Bond' },
          { name: 'Cluj-Napoca, Roumanie', sight: 'Vallée brumeuse des Carpates au cœur de la Transylvanie de Bram Stoker' },
          { name: 'Istanbul, Turquie', sight: 'Traversée du Bosphore vers le terminus de l’Orient-Express par vents de travers de la mer Noire' },
        ],
        bestFor: ['Cinéphiles et fans de mystère', 'Météo européenne dramatique', 'Approches côtières et vallées'],
      },
      ar: {
        title: 'مدارج السينما والجاسوسية — 007 ودراكولا وقطار الشرق السريع',
        tagline: 'بحيرة البندقية، ضباب ترانسيلفانيا الكارباتي، والمضيق الذي يلتقي فيه قارتان.',
        pilotNote:
          'سينما جاسوسية خالصة من مقعد القبطان. حلّق منخفضاً فوق بحيرة البندقية بمحاذاة برج سان ماركو من أفلام جيمس بوند، ثم اهبط بين تلال الكاربات الضبابية في كلوج نابوكا بقلب ترانسيلفانيا برام ستوكر. واختتم بعبور مضيق البوسفور نحو إسطنبول، المحطة الأخيرة لقطار الشرق السريع، وسط رياح البحر الأسود الجانبية.',
        airports: [
          { name: 'البندقية ماركو بولو، إيطاليا', sight: 'مقاربة منخفضة فوق بحيرة البندقية وبرج جرس سان ماركو من أفلام جيمس بوند' },
          { name: 'كلوج نابوكا، رومانيا', sight: 'وديان الكاربات الضبابية في قلب ترانسيلفانيا وموطن أسطورة دراكولا' },
          { name: 'إسطنبول، تركيا', sight: 'عبور مضيق البوسفور نحو محطة قطار الشرق السريع وسط رياح البحر الأسود الجانبية' },
        ],
        bestFor: ['عشاق السينما والغموض', 'طقس أوروبي درامي', 'مقاربات السواحل والوديان'],
      },
      es: {
        title: 'Pistas de Cine y Espías — 007, Drácula y El Orient Express',
        tagline: 'Canales de Venecia, niebla de Transilvania y el estrecho donde se unen dos continentes.',
        pilotNote:
          'Puro cine de espionaje desde el asiento del comandante. Roza la laguna de Venecia frente al campanario de San Marcos — escenario de Casino Royale y Moonraker — y desciende entre las colinas brumosas de los Cárpatos en Cluj-Napoca, corazón de la Transilvania de Bram Stoker. Remata cruzando el Bósforo hacia Estambul, destino final del Orient Express, con viento cruzado del mar Negro.',
        airports: [
          { name: 'Venecia Marco Polo, Italia', sight: 'Aproximación baja sobre la laguna veneciana frente al campanario de San Marcos de James Bond' },
          { name: 'Cluj-Napoca, Rumanía', sight: 'Valles brumosos de los Cárpatos en el corazón de la Transilvania de Drácula' },
          { name: 'Estambul, Turquía', sight: 'Cruce del estrecho del Bósforo hacia la meta del Orient Express con viento del mar Negro' },
        ],
        bestFor: ['Cinéfilos y fans del misterio', 'Clima europeo envolvente', 'Aproximaciones costeras y de valle'],
      },
      de: {
        title: 'Kino- & Spionage-Pisten — 007, Dracula & Orient-Express',
        tagline: 'Lagune von Venedig, Karpatennebel in Siebenbürgen und die Meerenge zwischen zwei Kontinenten.',
        pilotNote:
          'Reines Agentenkino vom Kapitänssitz. Gleiten Sie flach über die Lagune von Venedig am Markusturm vorbei – Kulisse von Casino Royale bis Moonraker – und sinken Sie in die nebligen Karpatenhügel von Cluj-Napoca mitten in Bram Stokers Transsilvanien. Den Abschluss bildet der Bosporus nach Istanbul, Endstation des Orient-Express, mit kräftigem Seitenwind vom Schwarzen Meer.',
        airports: [
          { name: 'Venedig Marco Polo, Italien', sight: 'Tiefer Anflug über die Lagune am Markusturm vorbei – bekannt aus den James-Bond-Filmen' },
          { name: 'Cluj-Napoca, Rumänien', sight: 'Neblige Karpatentäler im Herzen von Bram Stokers Transsilvanien' },
          { name: 'Istanbul, Türkei', sight: 'Über den Bosporus zur Endstation des Orient-Express bei lebhaftem Schwarzmeer-Seitenwind' },
        ],
        bestFor: ['Film- & Krimi-Fans', 'Stimmungsvolles Europa-Wetter', 'Küsten- & Talanflüge'],
      },
    },
  },
];
