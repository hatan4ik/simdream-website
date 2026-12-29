import type { SubscriptionPass } from './subscription-passes';

/**
 * Dedicated 10-leg "Around the World in 80 Days" consumer flight tracks.
 * Kept in its own file so `lib/data/subscription-passes.ts` stays concise while
 * every single-payment track shares the same registry, checkout, and loyalty pipeline.
 */
export const WORLD_TOUR_SUBSCRIPTION_PASSES: readonly SubscriptionPass[] = [
  {
    id: 'world-tour-80-10x60',
    audience: 'consumer',
    trackTheme: 'world_tour',
    packageId: 'pkg-captain-60',
    sessions: 10,
    sessionMinutes: 60,
    priceIls: 4850,
    validityMonths: 12,
    trainingAddonIds: ['addon-xwind-ifr', 'addon-cold-dark'],
    copy: {
      en: {
        title: 'Around the World in 80 Days · 10 × 60 min',
        summary:
          'Ten 60-minute Boeing 737 MAX legs around the globe — choose the Northern Hemisphere Jules Verne loop or the Southern Hemisphere Africa & South America loop, flown at your pace with a licensed pilot instructor.',
        curriculum: [
          'Legs 1–2: Launch eastbound from London or Cape Town into iconic continental gateways',
          'Legs 3–4: Ocean crossings, live weather briefings and legendary coastal approaches',
          'Legs 5–6: Cross the 180° International Date Line eastbound and gain a full calendar day',
          'Legs 7–8: Pacific & transcontinental legs into dramatic mountain and bayfront runways',
          'Legs 9–10: Final ocean return, low-visibility finale and your stamped World Tour Logbook',
        ],
      },
      he: {
        title: 'מסביב לעולם ב-80 יום · 10 × 60 דקות',
        summary:
          'עשרה מקטעי טיסה של 60 דקות ב-Boeing 737 MAX מסביב לכדור הארץ — בחרו את המסלול הצפוני הקלאסי של ז׳ול ורן או את המסלול הדרומי דרך אפריקה ודרום אמריקה, בקצב שלכם עם טייס ומדריך מנוסה.',
        curriculum: [
          'מקטעים 1–2: המראה מזרחה מלונדון או קייפטאון אל שערי היבשות האייקוניים',
          'מקטעים 3–4: חציות אוקיינוס, תדריכי מזג אוויר חיים וגישות חוף מרהיבות',
          'מקטעים 5–6: חציית קו התאריך הבינלאומי מזרחה ורווח של יממה שלמה בשעון',
          'מקטעים 7–8: מקטעי פסיפיק ויבשת אל מסלולי הרים ומפרצים מאתגרים',
          'מקטעים 9–10: שיבה חוצת אוקיינוס, נחיתת סיום בראות נמוכה וחותמת ביומן הטיסה העולמי',
        ],
      },
      ru: {
        title: '«Вокруг света за 80 дней» · 10 × 60 мин',
        summary:
          'Десять часовых перелётов на Boeing 737 MAX вокруг земного шара — выберите Северный маршрут Жюля Верна или Южный через Африку и Южную Америку и летите в своём темпе рядом с лицензированным пилотом-инструктором.',
        curriculum: [
          'Этапы 1–2: Вылет на восток из Лондона или Кейптауна к легендарным воротам континентов',
          'Этапы 3–4: Океанские перелёты, разбор реальной погоды и знаковые береговые заходы',
          'Этапы 5–6: Пересечение линии перемены дат на восток и выигрыш целых суток',
          'Этапы 7–8: Тихоокеанские и континентальные плечи на горные и прибрежные полосы',
          'Этапы 9–10: Возвращение через океан, финальная посадка и штамп в журнале кругосветки',
        ],
      },
      fr: {
        title: 'Le Tour du monde en 80 jours · 10 × 60 min',
        summary:
          'Dix étapes de 60 minutes en Boeing 737 MAX autour du globe : choisissez la boucle nord de Jules Verne ou la boucle sud via l’Afrique et l’Amérique du Sud, à votre rythme avec un pilote instructeur breveté en activité.',
        curriculum: [
          'Étapes 1–2 : Départ vers l’est depuis Londres ou Le Cap vers les grandes portes continentales',
          'Étapes 3–4 : Traversées océaniques, briefings météo réels et approches côtières célèbres',
          'Étapes 5–6 : Passage de la ligne de changement de date vers l’est pour gagner une journée',
          'Étapes 7–8 : Étapes pacifiques et continentales vers des pistes de montagne et de baie',
          'Étapes 9–10 : Retour transocéanique, finale aux instruments et carnet de tour du monde tamponné',
        ],
      },
      ar: {
        title: 'حول العالم في 80 يوماً · 10 × 60 دقيقة',
        summary:
          'عشر مراحل مدة كل منها 60 دقيقة على بوينغ 737 MAX حول الكرة الأرضية: اختاروا المسار الشمالي الكلاسيكي أو المسار الجنوبي عبر أفريقيا وأمريكا الجنوبية بإيقاعكم مع كابتن عامل.',
        curriculum: [
          'المرحلتان 1–2: الانطلاق شرقاً من لندن أو كيب تاون نحو بوابات القارات الشهيرة',
          'المرحلتان 3–4: عبور المحيطات وإحاطات الطقس الحي والاقترابات الساحلية المميزة',
          'المرحلتان 5–6: عبور خط التاريخ الدولي شرقاً وكسب يوم كامل على التوقيت',
          'المرحلتان 7–8: مراحل المحيط الهادئ والقارات نحو مدارج الجبال والخلجان',
          'المرحلتان 9–10: العودة عبر المحيط والهبوط الختامي وختم سجل الرحلة حول العالم',
        ],
      },
      es: {
        title: 'La Vuelta al Mundo en 80 Días · 10 × 60 min',
        summary:
          'Diez etapas de 60 minutos en Boeing 737 MAX alrededor del planeta: elige la ruta norte clásica de Julio Verne o la ruta sur por África y Sudamérica, a tu ritmo con un piloto instructor con licencia.',
        curriculum: [
          'Etapas 1–2: Despegue hacia el este desde Londres o Ciudad del Cabo hacia grandes escalas',
          'Etapas 3–4: Travesías oceánicas, briefings de meteorología real y aproximaciones costeras',
          'Etapas 5–6: Cruce de la línea internacional de cambio de fecha hacia el este para ganar un día',
          'Etapas 7–8: Etapas del Pacífico y continentales hacia pistas entre montañas y bahías',
          'Etapas 9–10: Regreso transoceánico, aterrizaje final y libro de vuelo mundial sellado',
        ],
      },
      de: {
        title: 'In 80 Tagen um die Welt · 10 × 60 Min.',
        summary:
          'Zehn 60-Minuten-Etappen im Boeing 737 MAX rund um den Globus: Wählen Sie die nördliche Jules-Verne-Route oder die Südhalbkugel über Afrika und Südamerika, in Ihrem Tempo mit aktivem lizenzierter Pilot.',
        curriculum: [
          'Etappen 1–2: Ostkurs ab London oder Kapstadt zu ikonischen Kontinental-Flughäfen',
          'Etappen 3–4: Ozeanüberquerungen, Live-Wetterbriefings und legendäre Küstenanflüge',
          'Etappen 5–6: Ostwärts über die Datumsgrenze und einen vollen Kalendertag gewinnen',
          'Etappen 7–8: Pazifik- und Kontinentaletappen zu Gebirgs- und Buchtpisten',
          'Etappen 9–10: Rückkehr über den Ozean, Abschlusslandung und gestempeltes Weltreise-Logbuch',
        ],
      },
    },
  },
  {
    id: 'world-tour-80-10x90',
    audience: 'consumer',
    trackTheme: 'world_tour',
    packageId: 'pkg-ultimate-90',
    sessions: 10,
    sessionMinutes: 90,
    priceIls: 5950,
    validityMonths: 12,
    trainingAddonIds: ['addon-cold-dark', 'addon-xwind-ifr', 'addon-extreme-airports'],
    copy: {
      en: {
        title: 'Around the World in 80 Days · 10 × 90 min',
        summary:
          'Our flagship 10-leg global expedition: 90 minutes per leg across the Northern or Southern Hemisphere with Cold & Dark setup, ocean alternate planning and dramatic approaches — fly solo or share controls between 2 pilots.',
        curriculum: [
          'Legs 1–2: Full Cold & Dark cockpit prep, route entry and departure from London or Cape Town',
          'Legs 3–4: Long-range ocean planning, alternate checks and strong crosswind landings',
          'Legs 5–6: Cross the 180° International Date Line eastbound with curved valley or island approaches',
          'Legs 7–8: Short-field, mountain and gusty coastal landings with unhurried captain debriefs',
          'Legs 9–10: Transoceanic finale, low-visibility autoland and your signed World Tour Logbook',
        ],
      },
      he: {
        title: 'מסביב לעולם ב-80 יום · 10 × 90 דקות',
        summary:
          'מסע הדגל העולמי שלנו ב-10 מקטעים של 90 דקות במסלול הצפוני או הדרומי: התנעה קרה, תכנון חלופות אוקייניות וגישות מרתקות — לטייס יחיד או לשני שותפים המתחלפים במושב הקברניט.',
        curriculum: [
          'מקטעים 1–2: התנעה קרה מלאה, הזנת נתיב והמראה מלונדון או קייפטאון',
          'מקטעים 3–4: תכנון טיסה ארוכת טווח, שדות חלופיים ונחיתות ברוח צד חזקה',
          'מקטעים 5–6: חציית קו התאריך מזרחה וגישות עמק מעוקלות או איי אוקיינוס',
          'מקטעים 7–8: מסלולים קצרים, הרים ומשבי רוח חופיים עם תחקיר קברניט מעמיק',
          'מקטעים 9–10: סיום חוצה אוקיינוס, נחיתת מכשירים בערפל ויומן מסע חתום',
        ],
      },
      ru: {
        title: '«Вокруг света за 80 дней» · 10 × 90 мин',
        summary:
          'Флагманская кругосветка из 10 полуторачасовых этапов по Северному или Южному полушарию: запуск из Cold & Dark, расчёт запасных аэродромов и сложные заходы — для одного пилота или экипажа из двоих.',
        curriculum: [
          'Этапы 1–2: Полный запуск из Cold & Dark, ввод маршрута и вылет из Лондона или Кейптауна',
          'Этапы 3–4: Дальние океанские перелёты, запасные аэродромы и посадки при боковом ветре',
          'Этапы 5–6: Пересечение линии перемены дат на восток, горные ущелья и удалённые острова',
          'Этапы 7–8: Короткие полосы, сложный рельеф и спокойный разбор каждого этапа с пилотом-инструктором',
          'Этапы 9–10: Финальный океанский перелёт, посадка в тумане и подписанный журнал кругосветки',
        ],
      },
      fr: {
        title: 'Le Tour du monde en 80 jours · 10 × 90 min',
        summary:
          'Notre expédition mondiale phare en 10 étapes de 90 minutes (hémisphère Nord ou Sud) : démarrage Cold & Dark, préparation océanique et approches spectaculaires, en solo ou à deux pilotes.',
        curriculum: [
          'Étapes 1–2 : Mise en route Cold & Dark complète, préparation de route et départ de Londres ou du Cap',
          'Étapes 3–4 : Planification long-courrier, terrains de dégagement et vents de travers soutenus',
          'Étapes 5–6 : Passage de la ligne de changement de date vers l’est et approches incurvées ou insulaires',
          'Étapes 7–8 : Pistes courtes, relief exigeant et débriefing complet avec votre pilote instructeur',
          'Étapes 9–10 : Retour océanique, atterrissage par faible visibilité et carnet mondial signé',
        ],
      },
      ar: {
        title: 'حول العالم في 80 يوماً · 10 × 90 دقيقة',
        summary:
          'رحلتنا العالمية الرائدة من 10 مراحل مدة كل منها 90 دقيقة في المسار الشمالي أو الجنوبي: تشغيل Cold & Dark وتخطيط المطارات البديلة واقترابات استثنائية — لقبطان واحد أو لطيارين يتبادلان القيادة.',
        curriculum: [
          'المرحلتان 1–2: تشغيل Cold & Dark كامل وإدخال المسار والإقلاع من لندن أو كيب تاون',
          'المرحلتان 3–4: تخطيط الرحلات الطويلة فوق المحيط والمطارات البديلة والهبوط مع رياح جانبية',
          'المرحلتان 5–6: عبور خط التاريخ الدولي شرقاً واقترابات الوديان المنحنية أو الجزر النائية',
          'المرحلتان 7–8: مدارج قصيرة وتضاريس جبلية مع استخلاص تفصيلي مع الطيار المدرب',
          'المرحلتان 9–10: الختام عبر المحيط والهبوط في الضباب وسجل الرحلة العالمي الموقّع',
        ],
      },
      es: {
        title: 'La Vuelta al Mundo en 80 Días · 10 × 90 min',
        summary:
          'Nuestra expedición global insignia en 10 etapas de 90 minutos (hemisferio norte o sur): arranque Cold & Dark, planificación oceánica y aproximaciones memorables, en solitario o compartiendo mandos entre 2 pilotos.',
        curriculum: [
          'Etapas 1–2: Arranque Cold & Dark completo, programación de ruta y salida desde Londres o Ciudad del Cabo',
          'Etapas 3–4: Planificación de largo alcance, aeropuertos alternativos y viento cruzado intenso',
          'Etapas 5–6: Cruce de la línea internacional de fecha hacia el este y aproximaciones en valle o islas',
          'Etapas 7–8: Pistas cortas, terreno montañoso y debriefing pausado con el piloto instructor',
          'Etapas 9–10: Cierre transoceánico, aterrizaje con baja visibilidad y libro mundial firmado',
        ],
      },
      de: {
        title: 'In 80 Tagen um die Welt · 10 × 90 Min.',
        summary:
          'Unsere große 10-Etappen-Weltreise (Nord- oder Südhalbkugel) mit 90 Minuten pro Etappe: Cold-&-Dark-Start, Ozeanplanung und spektakuläre Anflüge — solo oder im Cockpit zu zweit.',
        curriculum: [
          'Etappen 1–2: Vollständiger Cold-&-Dark-Start, Routeneingabe und Abflug ab London oder Kapstadt',
          'Etappen 3–4: Langstrecken-Ozeanplanung, Ausweichflughäfen und kräftiger Seitenwind',
          'Etappen 5–6: Ostwärts über die Datumsgrenze mit gekrümmten Tal- oder Inselanflügen',
          'Etappen 7–8: Kurze Pisten, Gebirgsanflüge und ausführliches Kapitäns-Debriefing',
          'Etappen 9–10: Rückkehr über den Ozean, Nebellandung und signiertes Weltreise-Logbuch',
        ],
      },
    },
  },
];
