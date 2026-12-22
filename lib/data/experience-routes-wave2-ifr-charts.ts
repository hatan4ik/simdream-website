import { EXPERIENCES_COPY_HE } from '@/lib/data/experience-routes-he';
import type { WorldRoute } from '@/lib/data/experience-routes';

/** Wave 2 (Grand Prix & IFR Charts / Challenges): LIML/OBBI/KAUS, KATL/KPSM/KMCI, KMCO/KBNA/EIDW, KEGE/LFLB/KBUR. */
export const WAVE2_ROUTES_IFR_CHARTS: WorldRoute[] = [
  {
    id: 'route-grand-prix-skies',
    minimumSessionMinutes: 90,
    region: 'europe',
    difficulty: 3,
    icon: 'Zap',
    airports: [
      { icao: 'LIML', iata: 'LIN' },
      { icao: 'OBBI', iata: 'BAH' },
      { icao: 'KAUS', iata: 'AUS' },
    ],
    copy: {
      en: {
        title: 'Grand Prix Skies — Formula 1 Capitals From Above',
        tagline: 'Monza’s temple of speed, Bahrain’s floodlit desert circuit, and Austin’s Turn 1 on short final.',
        pilotNote:
          'On race weekends, these three fields handle half the motorsport world — and they fly just as fast as they sound. Milan Linate squeezes you onto a tight 2,442-meter city-edge strip minutes from Monza; Bahrain’s night arrival glows across the Gulf islands toward Sakhir’s floodlit tarmac; and on final into Austin, the red-and-white tower and Turn 1 crest of Circuit of the Americas sit right outside your side window.',
        airports: [
          { name: 'Milan Linate, Italy', sight: 'Tight 2,442 m city-edge runway minutes from Monza Park and the Duomo beneath the Alps' },
          { name: 'Bahrain International, Bahrain', sight: 'Night approach over glowing Gulf islands with Sakhir’s floodlit F1 circuit shining in the desert' },
          { name: 'Austin-Bergstrom, Texas', sight: 'Circuit of the Americas tower and sweeping Turn 1 crest right outside the cockpit on short final' },
        ],
        bestFor: ['Formula 1 & motorsport fans', 'Corporate & group flights', 'Birthday gifts'],
      },
      he: EXPERIENCES_COPY_HE.routes['route-grand-prix-skies'],
      ru: {
        title: 'Небо Гран-при — столицы Формулы-1 с высоты',
        tagline: 'Храм скорости в Монце, ночная трасса Бахрейна и первый поворот Остина прямо на прямой.',
        pilotNote:
          'В гоночные уик-энды эти три аэродрома принимают полмира автоспорта — и заходы здесь такие же стремительные. Милан Линате втискивает вас на городскую полосу 2442 м в нескольких минутах от Монцы; ночной Бахрейн сияет огнями автодрома Сахир в пустыне; а на прямой в Остине красно-белая башня и первый поворот трассы Circuit of the Americas видны прямо в боковом окне.',
        airports: [
          { name: 'Милан Линате, Италия', sight: 'Компактная городская полоса 2442 м в нескольких минутах от трассы Монца и Дуомо на фоне Альп' },
          { name: 'Бахрейн Международный, Бахрейн', sight: 'Ночной заход над островами залива с залитой прожекторами трассой Ф-1 в пустыне Сахир' },
          { name: 'Остин-Бергстром, Техас', sight: 'Башня Circuit of the Americas и подъём первого поворота прямо у крыла на конечной прямой' },
        ],
        bestFor: ['Поклонники Формулы-1 и автоспорта', 'Корпоративные группы', 'Подарок на день рождения'],
      },
      fr: {
        title: 'Ciels de Grand Prix — Capitales de Formule 1 vues du cockpit',
        tagline: 'Le temple de Monza, le circuit nocturne de Bahreïn et le virage 1 d’Austin en courte finale.',
        pilotNote:
          'Les week-ends de course, ces trois terrains accueillent la moitié du sport automobile — et leurs approches sont tout aussi nerveuses. Milan Linate vous pose sur une piste urbaine de 2 442 m à quelques minutes de Monza ; Bahreïn illumine le circuit de Sakhir dans le désert ; et en finale à Austin, la tour rouge et blanche du Circuit of the Americas défile sous votre vitre latérale.',
        airports: [
          { name: 'Milan Linate, Italie', sight: 'Piste urbaine serrée de 2 442 m à quelques minutes du parc de Monza et du Duomo face aux Alpes' },
          { name: 'Bahreïn International, Bahreïn', sight: 'Arrivée nocturne sur les îles du Golfe face au circuit F1 de Sakhir illuminé dans le désert' },
          { name: 'Austin-Bergstrom, Texas', sight: 'Tour du Circuit of the Americas et montée du virage 1 visibles juste hors de la fenêtre en finale' },
        ],
        bestFor: ['Fans de Formule 1', 'Groupes et entreprises', 'Cadeaux d’anniversaire'],
      },
      ar: {
        title: 'سماء الجائزة الكبرى — عواصم فورمولا 1 من القمرة',
        tagline: 'مونزا الإيطالية، حلبة البحرين الليلية المضاءة، والمنعطف الأول في أوستن على المقاربة النهائية.',
        pilotNote:
          'في عطلات السباقات تستقبل هذه المطارات الثلاثة نصف عالم رياضة المحركات، ومقارباتها سريعة ودقيقة بالقدر نفسه. ميلانو ليناتي يضعك على مدرج حضري ضيق بطول 2,442 متراً على بُعد دقائق من مونزا؛ والبحرين تضيء حلبة الصخير وسط الصحراء ليلاً؛ وفي المقاربة النهائية لأوستن يظهر برج حلبة الأمريكتين والمنعطف الأول خارج نافذتك مباشرة.',
        airports: [
          { name: 'ميلانو ليناتي، إيطاليا', sight: 'مدرج حضري ضيق بطول 2,442 متراً على بُعد دقائق من حلبة مونزا والكاتدرائية أمام جبال الألب' },
          { name: 'البحرين الدولي، البحرين', sight: 'مقاربة ليلية فوق جزر الخليج مع أضواء حلبة الصخير للفورمولا 1 المتوهجة في الصحراء' },
          { name: 'أوستن برغستروم، تكساس', sight: 'برج حلبة الأمريكتين والمنعطف الأول الصاعد مباشرة بجوار الجناح في المقاربة النهائية' },
        ],
        bestFor: ['عشاق فورمولا 1 والسباقات', 'مجموعات وشركات', 'هدايا أعياد الميلاد'],
      },
      es: {
        title: 'Cielos de Gran Premio — Capitales de Fórmula 1 Desde Arriba',
        tagline: 'Monza, el circuito nocturno de Baréin y la curva 1 de Austin en final corta.',
        pilotNote:
          'Los fines de semana de carrera, estos tres aeropuertos reciben a medio mundo del motor — y se vuelan con el mismo ritmo. Milán Linate te mete en una pista urbana de 2.442 m a minutos de Monza; Baréin brilla por la noche sobre el circuito iluminado de Sakhir en el desierto; y en final hacia Austin, la torre roja y blanca y la curva 1 del Circuit of the Americas aparecen junto a tu ventanilla.',
        airports: [
          { name: 'Milán Linate, Italia', sight: 'Pista urbana ajustada de 2.442 m a minutos de Monza y el Duomo frente a los Alpes' },
          { name: 'Baréin Internacional, Baréin', sight: 'Llegada nocturna sobre las islas del Golfo con el circuito F1 de Sakhir iluminado en el desierto' },
          { name: 'Austin-Bergstrom, Texas', sight: 'Torre del Circuit of the Americas y la subida de la curva 1 justo junto al ala en final corta' },
        ],
        bestFor: ['Fans de Fórmula 1 y motor', 'Grupos y empresas', 'Regalos de cumpleaños'],
      },
      de: {
        title: 'Grand-Prix-Himmel — Formel-1-Metropolen aus dem Cockpit',
        tagline: 'Monza, Bahrains Flutlichtkurs in der Wüste und Austins Kurve 1 im kurzen Endanflug.',
        pilotNote:
          'An Rennwochenenden wickeln diese drei Plätze die halbe Motorsportwelt ab – und sie fliegen sich genauso rasant. Mailand Linate setzt Sie auf 2.442 m Stadtpiste wenige Minuten von Monza; Bahrains Nachtanflug leuchtet über den Golfinseln hinüber zur Flutlichtstrecke von Sachir; und im Endanflug auf Austin ragen Turm und Kurve 1 des Circuit of the Americas direkt vor dem Seitenfenster auf.',
        airports: [
          { name: 'Mailand Linate, Italien', sight: 'Enge 2.442-m-Stadtpiste wenige Minuten von Monza und Dom vor der Alpenkulisse' },
          { name: 'Bahrain International, Bahrain', sight: 'Nachtanflug über die Golfinseln mit der hell erleuchteten F1-Strecke von Sachir in der Wüste' },
          { name: 'Austin-Bergstrom, Texas', sight: 'Turm und Steigung von Kurve 1 des Circuit of the Americas direkt neben der Tragfläche im Endanflug' },
        ],
        bestFor: ['Formel-1- & Motorsport-Fans', 'Firmen- & Gruppenflüge', 'Geburtstagsgeschenke'],
      },
    },
  },
  {
    id: 'route-ifr-easter-eggs',
    addonId: 'addon-ifr-easter-eggs',
    region: 'americas',
    difficulty: 3,
    icon: 'Compass',
    airports: [
      { icao: 'KATL', iata: 'ATL' },
      { icao: 'KPSM', iata: 'PSM' },
      { icao: 'KMCI', iata: 'MCI' },
    ],
    copy: {
      en: {
        title: 'IFR Easter-Egg Charts — Gandalf, Looney Tunes & Kansas City BBQ',
        tagline: 'Real published FAA instrument charts where your FMC reads like Tolkien, cartoons, and a smokehouse.',
        pilotNote:
          'Every single one of these waypoints sits in the real Boeing 737 navigation database. Watching a guest program MORDR then HOBTT or GNDLF then SMAWG into the real FMC for Atlanta — and then fly ITAWT, ITAWA, PUDYE, TTATT down to minimums in Portsmouth knowing IDEED waits on the missed approach — never stops getting laughs on the flight deck.',
        airports: [
          { name: 'Atlanta Hartsfield-Jackson, Georgia', sight: 'Real GNDLF & HOBTT STARs (MORDR, SHYRE, FRDDO, SMAWG) or Star Wars JJEDI arrival into five parallels' },
          { name: 'Portsmouth Pease, New Hampshire', sight: 'Famous RNAV (GPS) RWY 16 plate: ITAWT → ITAWA → PUDYE → TTATT with missed approach to IDEED' },
          { name: 'Kansas City, Missouri', sight: 'Official ILS RWY 01R barbecue fix sequence: SPICY → BARBQ → RIBBS straight onto the localizer' },
        ],
        bestFor: ['Aviation & IFR geeks', 'Fantasy & sci-fi fans', 'Real FMC programming with a grin'],
      },
      he: EXPERIENCES_COPY_HE.routes['route-ifr-easter-eggs'],
      ru: {
        title: 'Скрытые точки на картах IFR — Гэндальф, мультгерои и барбекю Канзас-Сити',
        tagline: 'Настоящие приборные схемы FAA, где бортовой компьютер FMC читается как Толкин, мультфильм и меню коптильни.',
        pilotNote:
          'Каждая из этих точек реально внесена в навигационную базу Boeing 737. Видеть, как гость вводит в настоящий FMC маршрут MORDR → HOBTT или GNDLF → SMAWG для Атланты, а затем выполняет схему ITAWT → ITAWA → PUDYE → TTATT до минимума в Портсмуте, зная, что на уходе на второй круг ждёт IDEED, неизменно вызывает улыбку в нашей кабине.',
        airports: [
          { name: 'Атланта Хартсфилд-Джексон, Джорджия', sight: 'Реальные схемы STAR GNDLF и HOBTT (MORDR, SHYRE, FRDDO, SMAWG) или JJEDI из «Звёздных войн»' },
          { name: 'Портсмут Пиз, Нью-Гэмпшир', sight: 'Легендарная схема RNAV RWY 16: ITAWT → ITAWA → PUDYE → TTATT и уход на второй круг на IDEED' },
          { name: 'Канзас-Сити, Миссури', sight: 'Официальный заход ILS RWY 01R через «барбекю»-точки SPICY → BARBQ → RIBBS прямо на курсовой маяк' },
        ],
        bestFor: ['Энтузиасты авиации и полётов IFR', 'Поклонники фэнтези и кино', 'Настоящее программирование FMC'],
      },
      fr: {
        title: 'Cartes IFR insolites — Gandalf, Looney Tunes & Barbecue',
        tagline: 'Vraies cartes FAA où votre FMC se lit comme Tolkien, un dessin animé et un menu barbecue.',
        pilotNote:
          'Chacun de ces points figure réellement dans la base de navigation du Boeing 737. Voir un invité programmer MORDR puis HOBTT ou GNDLF puis SMAWG dans le vrai FMC vers Atlanta, avant de suivre ITAWT → ITAWA → PUDYE → TTATT jusqu’aux minima à Portsmouth en sachant qu’IDEED attend en remise de gaz, déclenche toujours les sourires dans le cockpit.',
        airports: [
          { name: 'Atlanta Hartsfield-Jackson, Géorgie', sight: 'Vraies arrivées GNDLF et HOBTT (MORDR, SHYRE, FRDDO, SMAWG) ou JJEDI Star Wars vers cinq pistes' },
          { name: 'Portsmouth Pease, New Hampshire', sight: 'Célèbre carte RNAV RWY 16 : ITAWT → ITAWA → PUDYE → TTATT et remise de gaz vers IDEED' },
          { name: 'Kansas City, Missouri', sight: 'Séquence officielle ILS RWY 01R sur les points SPICY → BARBQ → RIBBS droit sur le localizer' },
        ],
        bestFor: ['Passionnés d’IFR et d’aéronautique', 'Fans de fantasy et sci-fi', 'Vrai FMC avec le sourire'],
      },
      ar: {
        title: 'خرائط الطيران الآلي الطريفة — غاندالف ولوني تونز وباربكيو كانساس',
        tagline: 'خرائط FAA رسمية يقرأ فيها حاسوب الرحلة FMC أسماء تولكين والرسوم المتحركة وقائمة الشواء.',
        pilotNote:
          'كل نقطة ملاحة من هذه النقاط موجودة فعلياً في قاعدة بيانات بوينغ 737 الحقيقية. مشاهدة ضيف يبرمج MORDR ثم HOBTT أو GNDLF ثم SMAWG داخل حاسوب FMC نحو أتلانتا، ثم يطير مسار ITAWT → ITAWA → PUDYE → TTATT حتى الحد الأدنى في بورتسموث مع انتظار IDEED عند الإلغاء، لا تتوقف أبداً عن رسم الابتسامة في القمرة.',
        airports: [
          { name: 'أتلانتا هارتسفيلد جاكسون، جورجيا', sight: 'مسارات STAR حقيقية GNDLF وHOBTT (MORDR, SHYRE, FRDDO, SMAWG) أو JJEDI من حرب النجوم' },
          { name: 'بورتسموث بيز، نيوهامبشير', sight: 'خريطة RNAV RWY 16 الشهيرة: ITAWT → ITAWA → PUDYE → TTATT ونقطة الإعادة IDEED' },
          { name: 'كانساس سيتي، ميزوري', sight: 'تسلسل ILS RWY 01R الرسمي عبر نقاط الشواء SPICY → BARBQ → RIBBS نحو محور المدرج' },
        ],
        bestFor: ['عشاق الطيران الآلي IFR', 'محبو الفانتازيا والخيال العلمي', 'برمجة FMC حقيقية بمتعة'],
      },
      es: {
        title: 'Cartas IFR Curiosas — Gandalf, Looney Tunes y Barbacoa',
        tagline: 'Cartas FAA reales donde el FMC parece una novela de Tolkien, dibujos animados y una parrilla.',
        pilotNote:
          'Cada uno de estos puntos existe de verdad en la base de navegación del Boeing 737. Ver a un invitado programar MORDR y HOBTT o GNDLF y SMAWG en el FMC real hacia Atlanta — y volar ITAWT → ITAWA → PUDYE → TTATT hasta mínimos en Portsmouth sabiendo que IDEED espera en frustrada — siempre arranca sonrisas en cabina.',
        airports: [
          { name: 'Atlanta Hartsfield-Jackson, Georgia', sight: 'Llegadas reales GNDLF y HOBTT (MORDR, SHYRE, FRDDO, SMAWG) o JJEDI de Star Wars a cinco pistas' },
          { name: 'Portsmouth Pease, Nuevo Hampshire', sight: 'Célebre carta RNAV RWY 16: ITAWT → ITAWA → PUDYE → TTATT con frustrada hacia IDEED' },
          { name: 'Kansas City, Misuri', sight: 'Secuencia oficial ILS RWY 01R por los puntos SPICY → BARBQ → RIBBS directo al localizador' },
        ],
        bestFor: ['Entusiastas del vuelo IFR', 'Fans de fantasía y ciencia ficción', 'FMC real con humor'],
      },
      de: {
        title: 'Kult-IFR-Karten — Gandalf, Looney Tunes & Kansas-City-BBQ',
        tagline: 'Echte FAA-Instrumentenkarten, auf denen Ihr FMC wie Tolkien, Cartoons und ein Grillmenü klingt.',
        pilotNote:
          'Jeder einzelne dieser Wegpunkte steckt tatsächlich in der echten Boeing-737-Navigationsdatenbank. Wenn ein Gast MORDR und HOBTT oder GNDLF und SMAWG für Atlanta ins echte FMC tippt – und anschließend ITAWT → ITAWA → PUDYE → TTATT bis zum Minimum in Portsmouth fliegt, während IDEED beim Durchstarten wartet – sorgt das im Cockpit immer für breites Grinsen.',
        airports: [
          { name: 'Atlanta Hartsfield-Jackson, Georgia', sight: 'Echte GNDLF- & HOBTT-STARs (MORDR, SHYRE, FRDDO, SMAWG) oder Star-Wars-Anflug JJEDI' },
          { name: 'Portsmouth Pease, New Hampshire', sight: 'Berühmte RNAV-RWY-16-Karte: ITAWT → ITAWA → PUDYE → TTATT mit Durchstartpunkt IDEED' },
          { name: 'Kansas City, Missouri', sight: 'Offizielle ILS-RWY-01R-Grillsequenz: SPICY → BARBQ → RIBBS direkt auf den Landekurssender' },
        ],
        bestFor: ['Luftfahrt- & IFR-Geeks', 'Fantasy- & Sci-Fi-Fans', 'Echtes FMC mit Augenzwinkern'],
      },
    },
  },
  {
    id: 'route-ifr-pop-culture',
    minimumSessionMinutes: 90,
    region: 'americas',
    difficulty: 2,
    icon: 'Globe',
    airports: [
      { icao: 'KMCO', iata: 'MCO' },
      { icao: 'KBNA', iata: 'BNA' },
      { icao: 'EIDW', iata: 'DUB' },
    ],
    copy: {
      en: {
        title: 'Pop-Culture IFR Charts — Disney Magic, Country Music & Irish Guinness',
        tagline: 'Real airline STARs packed with cartoon fixes, Nashville twang, and Europe’s cheekiest waypoint.',
        pilotNote:
          'The FAA lets local controllers have fun while European Eurocontrol keeps charts buttoned-up — which makes spotting GINIS off the Dublin coast all the sweeter. You’ll manage real RNAV crossing speeds past HKUNA and MTATA into Orlando, sequence through PICKN and GRNIN into Nashville, and work your rudder pedals past GINIS into Dublin.',
        airports: [
          { name: 'Orlando, Florida', sight: 'Real PIGLT STAR (HKUNA → MTATA → PIGLT → TTIGR) weaving past afternoon Florida thunderstorms' },
          { name: 'Nashville, Tennessee', sight: 'Music City’s HEHAW arrival (PICKN → GRNIN) and BRBON fixes with real crossing constraints' },
          { name: 'Dublin, Ireland', sight: 'Europe’s cheekiest published coastal fix — GINIS — followed by lively Atlantic crosswinds onto 28L' },
        ],
        bestFor: ['Families & avgeeks', 'IFR beginners', 'Fun real-world STAR flying'],
      },
      he: EXPERIENCES_COPY_HE.routes['route-ifr-pop-culture'],
      ru: {
        title: 'Поп-культура на картах IFR — Дисней, кантри и ирландский Гиннесс',
        tagline: 'Настоящие схемы STAR с точками Диснея, музыкой Нэшвилла и самой дерзкой точкой Европы.',
        pilotNote:
          'FAA позволяет диспетчерам шутить, а Евроконтроль строг — тем приятнее увидеть на карте Дублина точку GINIS прямо у берега. Вы выдержите реальные ограничения скорости через HKUNA и MTATA в Орландо, пройдёте PICKN и GRNIN в Нэшвилле и отработаете педалями на боковом ветре мимо GINIS в Дублине.',
        airports: [
          { name: 'Орландо, Флорида', sight: 'Реальная схема PIGLT STAR (HKUNA → MTATA → PIGLT → TTIGR) в обход флоридских гроз' },
          { name: 'Нэшвилл, Теннесси', sight: 'Музыкальная схема HEHAW (PICKN → GRNIN) и точка BRBON с реальными ограничениями по высоте' },
          { name: 'Дублин, Ирландия', sight: 'Самая известная шуточная точка Европы GINIS у берега и порывистый атлантический ветер на 28L' },
        ],
        bestFor: ['Семьи и любители авиации', 'Новички в полётах IFR', 'Настоящие схемы STAR без стресса'],
      },
      fr: {
        title: 'Cartes IFR pop-culture — Disney, Country & Guinness d’Irlande',
        tagline: 'De vraies STAR remplies de clins d’œil, de Nashville jusqu’au point le plus malicieux d’Europe.',
        pilotNote:
          'La FAA laisse ses contrôleurs s’amuser tandis qu’Eurocontrol reste très sage — ce qui rend le point GINIS au large de Dublin encore plus savoureux. Vous gérerez les vraies contraintes de vitesse par HKUNA et MTATA vers Orlando, enchaînerez PICKN et GRNIN vers Nashville, et travaillerez au palonnier après GINIS à Dublin.',
        airports: [
          { name: 'Orlando, Floride', sight: 'Vraie arrivée PIGLT STAR (HKUNA → MTATA → PIGLT → TTIGR) autour des orages de Floride' },
          { name: 'Nashville, Tennessee', sight: 'Arrivée musicale HEHAW (PICKN → GRNIN) et point BRBON avec contraintes réelles de descente' },
          { name: 'Dublin, Irlande', sight: 'Le point côtier le plus malicieux d’Europe — GINIS — suivi de vents traversiers sur la piste 28L' },
        ],
        bestFor: ['Familles et passionnés', 'Débutants en IFR', 'Vraies STAR ludiques'],
      },
      ar: {
        title: 'خرائط IFR من الثقافة الشعبية — ديزني والكانتري وغينيس الأيرلندية',
        tagline: 'مسارات STAR حقيقية بنقاط ديزني وإيقاع ناشفيل وأطرف نقطة ملاحة منشورة في أوروبا.',
        pilotNote:
          'تسمح هيئة الطيران الأمريكية للمراقبين بلمسة مرح بينما تلتزم أوروبا بالرسمية، مما يجعل رصد نقطة GINIS قبالة ساحل دبلن أكثر متعة. ستدير قيود السرعة والارتفاع الحقيقية عبر HKUNA وMTATA نحو أورلاندو، وتمر بنقاط PICKN وGRNIN في ناشفيل، ثم توازن الدفة وسط رياح الأطلسي بعد GINIS في دبلن.',
        airports: [
          { name: 'أورلاندو، فلوريدا', sight: 'مسار PIGLT STAR الحقيقي (HKUNA → MTATA → PIGLT → TTIGR) حول عواصف فلوريدا الصيفية' },
          { name: 'ناشفيل، تينيسي', sight: 'وصول HEHAW الموسيقي عبر PICKN وGRNIN مع نقطة BRBON وقيود عبور حقيقية' },
          { name: 'دبلن، أيرلندا', sight: 'أطرف نقطة ساحلية رسمية في أوروبا — GINIS — تليها رياح أطلسية جانبية نحو المدرج 28L' },
        ],
        bestFor: ['العائلات وعشاق الطيران', 'المبتدئون في الطيران الآلي', 'برمجة STAR ممتعة وسلسة'],
      },
      es: {
        title: 'Cartas IFR de Cultura Pop — Disney, Country y Guinness Irlandesa',
        tagline: 'Llegadas STAR reales llenas de guiños, ritmo de Nashville y el punto más pícaro de Europa.',
        pilotNote:
          'La FAA deja bromear a los controladores mientras Europa mantiene cartas serias — lo que hace aún más sabroso ver GINIS frente a la costa de Dublín. Controlarás restricciones reales de velocidad por HKUNA y MTATA en Orlando, enlazarás PICKN y GRNIN en Nashville y trabajarás los pedales tras pasar GINIS rumbo a Dublín.',
        airports: [
          { name: 'Orlando, Florida', sight: 'Llegada real PIGLT STAR (HKUNA → MTATA → PIGLT → TTIGR) sorteando tormentas de Florida' },
          { name: 'Nashville, Tennessee', sight: 'Llegada musical HEHAW (PICKN → GRNIN) y punto BRBON con restricciones reales de descenso' },
          { name: 'Dublín, Irlanda', sight: 'El punto costero más ingenioso de Europa — GINIS — seguido de viento cruzado atlántico a la 28L' },
        ],
        bestFor: ['Familias y avgeeks', 'Principiantes en IFR', 'Vuelo STAR real y entretenido'],
      },
      de: {
        title: 'Popkultur-IFR-Karten — Disney, Country & Irisches Guinness',
        tagline: 'Echte Airline-STARs voller Wortspiele von Orlando über Nashville bis zum frechsten Punkt Europas.',
        pilotNote:
          'Während die FAA ihren Lotsen Humor erlaubt, bleibt Eurocontrol streng – umso schöner ist der offizielle Küstenpunkt GINIS vor Dublin. Sie fliegen echte Geschwindigkeits- und Höhenbeschränkungen über HKUNA und MTATA nach Orlando, folgen PICKN und GRNIN nach Nashville und parieren hinter GINIS den Atlantik-Seitenwind in Dublin.',
        airports: [
          { name: 'Orlando, Florida', sight: 'Echte PIGLT-STAR (HKUNA → MTATA → PIGLT → TTIGR) vorbei an Floridas Nachmittagsgewittern' },
          { name: 'Nashville, Tennessee', sight: 'Country-Anflug HEHAW (PICKN → GRNIN) und Wegpunkt BRBON mit echten Sinkprofil-Vorgaben' },
          { name: 'Dublin, Irland', sight: 'Europas augenzwinkerndster Wegpunkt – GINIS – gefolgt von frischem Atlantik-Seitenwind auf 28L' },
        ],
        bestFor: ['Familien & Luftfahrtfans', 'IFR-Einsteiger', 'Unterhaltsame echte STARs'],
      },
    },
  },
  {
    id: 'route-ifr-torture-test',
    minimumSessionMinutes: 90,
    region: 'extreme',
    difficulty: 5,
    icon: 'Compass',
    airports: [
      { icao: 'KEGE', iata: 'EGE' },
      { icao: 'LFLB', iata: 'CMF' },
      { icao: 'KBUR', iata: 'BUR' },
    ],
    copy: {
      en: {
        title: 'Captain’s IFR Torture Test — Offset LDA, 4.46° Steep ILS & High-Gradient Missed',
        tagline: 'Three respected real-world Boeing 737 Jeppesen assessment plates where raw instrument discipline rules.',
        pilotNote:
          'No scenic detours here — just three of the most respected Boeing 737 instrument plates on Earth. Between Eagle’s 3-degree offset LDA and cold-temperature altitude corrections in the Rockies, Chambéry’s 4.46-degree dive at Flaps 40 requiring an early 40-to-50-foot flare, and Burbank’s short-runway energy discipline with a steep missed climb, you’ll know exactly what an airline simulator assessment feels like.',
        airports: [
          { name: 'Eagle County / Vail, Colorado', sight: 'LDA/DME RWY 25: 3° offset localizer, 3.80° slope at 6,547 ft MSL, and cold-temp corrections below -19°C' },
          { name: 'Chambéry-Savoie, France', sight: 'Special-qualification 4.46° steep ILS RWY 18 down a tight Alpine valley over Lac du Bourget' },
          { name: 'Hollywood Burbank, California', sight: 'ILS Z / LOC Z RWY 08 onto a short 1,768 m (5,802 ft) strip beneath the Verdugo Hills with steep missed climb' },
        ],
        bestFor: ['Instrument-rated pilots', 'Flight-sim veterans', 'Authentic airline assessment'],
      },
      he: EXPERIENCES_COPY_HE.routes['route-ifr-torture-test'],
      ru: {
        title: 'Экзамен командира по IFR — смещённый LDA, крутая ILS 4,46° и уход в горы',
        tagline: 'Три легендарные реальные схемы Jeppesen для Boeing 737, где решает чистая приборная дисциплина.',
        pilotNote:
          'Никаких обзорных кругов — только три самые уважаемые приборные схемы Boeing 737 в мире. Смещённый на 3° LDA с температурными поправками в горах Игл-Вейл, крутое снижение по ILS 4,46° с закрылками 40 и ранним выравниванием в Шамбери, и короткая полоса Бербанка с крутым градиентом ухода на второй круг подарят ощущение настоящей линейной проверки.',
        airports: [
          { name: 'Игл Каунти / Вейл, Колорадо', sight: 'LDA/DME RWY 25: смещение 3°, глиссада 3,80° на высоте 6547 футов и поправки на мороз ниже -19°C' },
          { name: 'Шамбери-Савойя, Франция', sight: 'Спецдопуск ILS RWY 18 с крутой глиссадой 4,46° в узкой альпийской долине над озером Бурже' },
          { name: 'Голливуд Бербанк, Калифорния', sight: 'ILS Z / LOC Z RWY 08 на короткую полосу 1768 м у холмов с крутым градиентом ухода на второй круг' },
        ],
        bestFor: ['Пилоты с допуском к полётам по приборам (IFR)', 'Опытные сим-пилоты', 'Атмосфера настоящей линейной проверки'],
      },
      fr: {
        title: 'Épreuve IFR du commandant — LDA décalé, ILS à 4,46° et remise de gaz raide',
        tagline: 'Trois cartes Jeppesen mythiques du Boeing 737 où la rigueur aux instruments décide de tout.',
        pilotNote:
          'Aucun détour touristique : uniquement trois des procédures aux instruments les plus respectées en Boeing 737. Entre le LDA décalé de 3° avec corrections de froid extrême à Eagle/Vail, la plongée à 4,46° volets 40 et arrondi précoce à Chambéry, et la piste courte de Burbank au fort gradient de remise de gaz, vous vivrez un véritable contrôle en simulateur de compagnie.',
        airports: [
          { name: 'Eagle County / Vail, Colorado', sight: 'LDA/DME RWY 25 : axe décalé de 3°, pente 3,80° à 6 547 ft et corrections grand froid sous -19°C' },
          { name: 'Chambéry-Savoie, France', sight: 'ILS RWY 18 à qualification spéciale, pente raide de 4,46° dans la vallée alpine du lac du Bourget' },
          { name: 'Hollywood Burbank, Californie', sight: 'ILS Z / LOC Z RWY 08 sur piste courte de 1 768 m au pied des collines avec fort gradient de remise' },
        ],
        bestFor: ['Pilotes qualifiés IFR', 'Vétérans du simulateur', 'Véritable contrôle compagnie'],
      },
      ar: {
        title: 'اختبار القبطان للطيران الآلي — LDA منحرف وILS حاد 4.46° وتصعيد شديد',
        tagline: 'ثلاث خرائط Jeppesen حقيقية لبوينغ 737 حيث الانضباط الآلي الكامل هو الفيصل.',
        pilotNote:
          'لا جولات سياحية هنا — بل ثلاث من أكثر خرائط الطيران الآلي احتراماً لطائرة بوينغ 737 في العالم. بين مقاربة LDA المنحرفة 3 درجات وتصحيحات البرد القارس في إيغل فيل، والانحدار الحاد 4.46 درجة بقلابات 40 في شامبيري، والمدرج القصير في بربانك ذي معدل التسلق العالي عند الإلغاء، ستعيش اختبار محاكي شركات الطيران الحقيقي.',
        airports: [
          { name: 'إيغل كاونتي / فيل، كولورادو', sight: 'مقاربة LDA/DME RWY 25: انحراف 3° وزاوية 3.80° على ارتفاع 6,547 قدماً وتصحيحات البرد دون \u2066-19°C\u2069' },
          { name: 'شامبيري سافوا، فرنسا', sight: 'مقاربة ILS RWY 18 بتأهيل خاص بزاوية حادة 4.46° داخل وادي الألب فوق بحيرة بورجيه' },
          { name: 'هوليوود بربانك، كاليفورنيا', sight: 'مقاربة ILS Z / LOC Z RWY 08 نحو مدرج قصير بطول 1,768 متراً وتصعيد حاد عند الإلغاء' },
        ],
        bestFor: ['طيارو الطيران الآلي IFR', 'خبراء المحاكاة', 'تجربة اختبار خطوط جوية حقيقية'],
      },
      es: {
        title: 'Prueba Extrema IFR del Comandante — LDA Desplazado, ILS de 4,46° y Frustrada Empinada',
        tagline: 'Tres cartas Jeppesen míticas de Boeing 737 donde la disciplina instrumental lo es todo.',
        pilotNote:
          'Sin rodeos panorámicos: solo tres de las cartas instrumentales de Boeing 737 más respetadas del planeta. Entre el LDA desplazado 3° con correcciones por frío extremo en Eagle/Vail, el descenso de 4,46° con Flaps 40 y recogida temprana en Chambéry, y la pista corta de Burbank con exigente gradiente de frustrada, sentirás cómo es un verdadero chequeo de aerolínea.',
        airports: [
          { name: 'Eagle County / Vail, Colorado', sight: 'LDA/DME RWY 25: desplazamiento de 3°, senda de 3,80° a 6.547 pies y correcciones bajo -19°C' },
          { name: 'Chambéry-Savoie, Francia', sight: 'ILS RWY 18 con cualificación especial y senda de 4,46° en estrecho valle alpino sobre el lago Bourget' },
          { name: 'Hollywood Burbank, California', sight: 'ILS Z / LOC Z RWY 08 a pista corta de 1.768 m bajo colinas con exigente gradiente de frustrada' },
        ],
        bestFor: ['Pilotos con habilitación IFR', 'Veteranos de simulador', 'Auténtico chequeo de aerolínea'],
      },
      de: {
        title: 'IFR-Härtetest des Kapitäns — Versetzter LDA, 4,46°-Steil-ILS & Steiler Durchstart',
        tagline: 'Drei legendäre Boeing-737-Jeppesen-Karten, auf denen reine Instrumentendisziplin zählt.',
        pilotNote:
          'Keine Rundflug-Umwege – nur drei der meistrespektierten Boeing-737-Instrumentenanflüge der Welt. Zwischen Eagles um 3° versetztem LDA samt Kältekorrektur in den Rockies, Chambérys 4,46°-Steilanflug mit Flaps 40 und frühem Abfangen sowie Burbanks kurzer Piste mit steilem Durchstartgradienten erleben Sie, wie sich ein echter Airline-Checkride anfühlt.',
        airports: [
          { name: 'Eagle County / Vail, Colorado', sight: 'LDA/DME RWY 25: 3° Versatz, 3,80°-Gleitpfad auf 6.547 ft und Kältekorrektur unter -19°C' },
          { name: 'Chambéry-Savoie, Frankreich', sight: 'Sonderqualifikation ILS RWY 18 mit steilen 4,46° im engen Alpental über dem Lac du Bourget' },
          { name: 'Hollywood Burbank, Kalifornien', sight: 'ILS Z / LOC Z RWY 08 auf 1.768 m Kurzbahn unter den Verdugo Hills mit steilem Fehlanflug' },
        ],
        bestFor: ['IFR-Piloten', 'Sim-Veteranen', 'Echter Airline-Checkride'],
      },
    },
  },
];
