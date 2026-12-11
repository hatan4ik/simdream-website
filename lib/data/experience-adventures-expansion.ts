import type { Adventure } from '@/lib/data/experience-routes';

/**
 * Chief Pilot's Logbook expansion — four story-driven scenario missions flown inside
 * a booked session on request:
 *  - The Old Eilat Hotel-Top Challenge (45m+)
 *  - Hudson Climb-Out: Dual-Engine Bird Strike Decision (60m+)
 *  - Mount Etna Ash Cloud Diversion (60m+)
 *  - Polar Night Line Sector: Tromsø to Svalbard (90m+)
 */
export const EXPANSION_ADVENTURES: Adventure[] = [
  {
    id: 'adventure-old-eilat',
    icon: 'Compass',
    minimumSessionMinutes: 45,
    copy: {
      en: {
        title: 'The Old Eilat Hotel-Top Challenge',
        where: 'Old Eilat (LLET), closed 2019',
        description:
          'Fly the approach Israeli airline crews flew for seventy years before Ramon opened. Descend between the Edom and Eilat mountains, skim past the resort hotels on short final and bring a Boeing 737 to a firm stop on the vanished 1,900-metre downtown runway.',
      },
      he: {
        title: 'אתגר אילת הישנה מעל גגות המלונות',
        where: 'שדה אילת הישן (LLET), נסגר ב-2019',
        description:
          'טוסו את הגישה שצוותי חברות התעופה בישראל ביצעו במשך שבעים שנה לפני שנפתח רמון. יורדים בין הרי אדום והרי אילת, חולפים בסמוך לגגות המלונות בפיינל קצר ועוצרים בואינג 737 על המסלול העירוני באורך 1,900 מטר שכבר איננו.',
      },
      ru: {
        title: 'Старый Эйлат: посадка над крышами отелей',
        where: 'Старый аэропорт Эйлата (LLET), закрыт в 2019 году',
        description:
          'Выполните заход, которым израильские экипажи летали семьдесят лет до открытия Рамона. Снижение между горами Эдом и Эйлата, проход мимо крыш отелей на короткой прямой и чёткое торможение Boeing 737 на исчезнувшей городской полосе длиной 1900 метров.',
      },
      fr: {
        title: 'Le défi de l’ancien Eilat au ras des hôtels',
        where: 'Ancien Eilat (LLET), fermé en 2019',
        description:
          'Volez l’approche que les équipages israéliens ont assurée pendant soixante-dix ans avant l’ouverture de Ramon. Descendez entre les monts d’Édom et d’Eilat, frôlez les hôtels en courte finale et freinez votre Boeing 737 sur la piste urbaine disparue de 1 900 mètres.',
      },
      ar: {
        title: 'تحدي مطار إيلات القديم فوق الفنادق',
        where: 'إيلات القديم (LLET)، أُغلق عام 2019',
        description:
          'حلّق في المقاربة التي نفذتها أطقم الطيران لمدة 70 عاماً قبل افتتاح رامون. اهبط بين جبال أدوم وإيلات، وامرُر قرب أسطح الفنادق في المقاربة القصيرة، وأوقف بوينغ 737 بثبات على المدرج الحضري المختفي بطول 1,900 متر.',
      },
      es: {
        title: 'El Desafío del Antiguo Eilat sobre los Hoteles',
        where: 'Antiguo Eilat (LLET), cerrado en 2019',
        description:
          'Vuela la aproximación que las tripulaciones israelíes ejecutaron durante setenta años antes de abrir Ramón. Desciende entre los montes de Edom y Eilat, roza los hoteles en final corta y detén el Boeing 737 en la desaparecida pista urbana de 1.900 metros.',
      },
      de: {
        title: 'Die alte Eilat-Challenge über den Hoteldächern',
        where: 'Altes Eilat (LLET), 2019 geschlossen',
        description:
          'Fliegen Sie den Anflug, den israelische Airline-Crews siebzig Jahre lang vor der Eröffnung von Ramon flogen. Sinken Sie zwischen den Edom- und Eilat-Bergen ab, passieren Sie die Hotelzeile im kurzen Endanflug und bringen Sie die Boeing 737 auf der verschwundenen 1.900-Meter-Stadtpiste zum Stehen.',
      },
    },
  },
  {
    id: 'adventure-hudson-bird-strike',
    icon: 'CloudLightning',
    minimumSessionMinutes: 60,
    copy: {
      en: {
        title: 'Hudson Climb-Out: Dual-Engine Bird Strike',
        where: 'New York LaGuardia (KLGA), Runway 04',
        description:
          'Depart LaGuardia on a crisp winter afternoon and lose both engines during the climb at 2,800 feet. Work the real crew decision loop beside your captain: manage airspeed and glide energy, weigh a turn back to LaGuardia or Teterboro against the river, and experience calm CRM under pressure.',
      },
      he: {
        title: 'טיפוס מעל ההדסון: פגיעת ציפורים בשני המנועים',
        where: 'ניו יורק לה גווארדיה (KLGA), מסלול 04',
        description:
          'ממריאים מלה גווארדיה באחר צהריים חורפי ומאבדים דחף בשני המנועים בטיפוס בגובה 2,800 רגל. עובדים יחד עם הקברניט לפי סדר הפעולות האמיתי: שומרים על מהירות ואנרגיית גלישה, בוחנים חזרה ללה גווארדיה או טטרבורו מול נהר ההדסון ומתרגלים CRM רגוע תחת לחץ.',
      },
      ru: {
        title: 'Набор над Гудзоном: отказ обоих двигателей',
        where: 'Нью-Йорк Ла-Гуардия (KLGA), полоса 04',
        description:
          'Вылет из Ла-Гуардии ясным зимним днём и потеря тяги обоих двигателей в наборе на 2800 футах. Пройдите реальный алгоритм решений рядом с командиром: контроль скорости и энергии планирования, оценка возврата в Ла-Гуардию или Тетерборо против реки и спокойный CRM под нагрузкой.',
      },
      fr: {
        title: 'Montée sur l’Hudson : double impact aviaire',
        where: 'New York LaGuardia (KLGA), piste 04',
        description:
          'Décollez de LaGuardia par un clair après-midi d’hiver et perdez les deux moteurs en montée à 2 800 pieds. Appliquez la vraie boucle de décision avec votre commandant : vitesse et énergie de plané, retour vers LaGuardia ou Teterboro face au fleuve, et CRM posé sous pression.',
      },
      ar: {
        title: 'صعود فوق نهر هدسون: تعطل المحركين بالطيور',
        where: 'نيويورك لاغوارديا (KLGA)، المدرج 04',
        description:
          'أقلع من لاغوارديا في ظهيرة شتوية صافية وافقد دفع المحركين أثناء الصعود على ارتفاع 2,800 قدم. نفّذ حلقة القرار الحقيقية مع قبطانك: إدارة السرعة وطاقة الانزلاق، والموازنة بين العودة إلى لاغوارديا أو تيتربورو مقابل النهر، وممارسة CRM هادئ تحت الضغط.',
      },
      es: {
        title: 'Ascenso sobre el Hudson: Doble Fallo de Motores',
        where: 'Nueva York LaGuardia (KLGA), pista 04',
        description:
          'Despega de LaGuardia en una tarde despejada de invierno y pierde ambos motores en ascenso a 2.800 pies. Trabaja la toma de decisiones real junto a tu comandante: controla velocidad y planeo, valora volver a LaGuardia o Teterboro frente al río y practica CRM sereno bajo presión.',
      },
      de: {
        title: 'Hudson-Steigflug: Doppelter Triebwerksausfall',
        where: 'New York LaGuardia (KLGA), Piste 04',
        description:
          'Starten Sie an einem klaren Winternachmittag von LaGuardia und verlieren Sie im Steigflug auf 2.800 Fuß beide Triebwerke. Durchlaufen Sie neben Ihrem Kapitän die echte Crew-Entscheidung: Fahrt und Gleitenergie sichern, Rückkehr nach LaGuardia oder Teterboro gegen den Fluss abwägen und ruhiges CRM unter Druck erleben.',
      },
    },
  },
  {
    id: 'adventure-etna-ash-diversion',
    icon: 'CloudLightning',
    minimumSessionMinutes: 60,
    copy: {
      en: {
        title: 'Mount Etna Ash Cloud Diversion',
        where: 'Catania (LICC) to Malta (LMML), Central Med',
        description:
          'Climb out of Sicily as Mount Etna sends a volcanic ash plume drifting across your departure corridor. Interpret the weather and ash advisory with your captain, re-plan the route in the FMC and bring the 737 safely into Malta’s crosswind runway at dusk.',
      },
      he: {
        title: 'הסטה מענן אפר של הר אטנה',
        where: 'קטניה (LICC) אל מלטה (LMML), מרכז הים התיכון',
        description:
          'מטפסים מסיציליה בדיוק כשענן אפר געשי מהר אטנה נסחף אל נתיב היציאה שלכם. קוראים יחד עם הקברניט את התראת האפר ומזג האוויר, מתכננים מחדש את הנתיב ב-FMC ומנחיתים את ה-737 בבטחה על מסלול רוח הצד של מלטה בין ערביים.',
      },
      ru: {
        title: 'Уход от облака пепла вулкана Этна',
        where: 'Катания (LICC) — Мальта (LMML), Средиземноморье',
        description:
          'Набор высоты с Сицилии в момент, когда шлейф вулканического пепла Этны перекрывает коридор вылета. Разберите с командиром сводку по пеплу и погоде, перестройте маршрут в FMC и безопасно посадите 737 на ветреную полосу Мальты в сумерках.',
      },
      fr: {
        title: 'Déroutement face au panache de l’Etna',
        where: 'Catane (LICC) vers Malte (LMML), Méditerranée',
        description:
          'Montez depuis la Sicile alors qu’un panache de cendres de l’Etna dérive sur votre couloir de départ. Analysez le bulletin cendres et météo avec votre commandant, reprogrammez la route dans le FMC et posez le 737 en sécurité sur la piste ventée de Malte au crépuscule.',
      },
      ar: {
        title: 'التحويل بعيداً عن سحابة رماد إتنا',
        where: 'كاتانيا (LICC) إلى مالطا (LMML)، وسط المتوسط',
        description:
          'اصعد من صقلية بينما ينجرف عمود رماد بركاني من جبل إتنا عبر ممر الإقلاع. حلّل نشرة الرماد والطقس مع قبطانك، وأعد برمجة المسار في FMC، واهبط بطائرة 737 بأمان على مدرج مالطا مع الرياح الجانبية عند الغسق.',
      },
      es: {
        title: 'Desvío por Nube de Ceniza del Etna',
        where: 'Catania (LICC) a Malta (LMML), Mediterráneo central',
        description:
          'Asciende desde Sicilia mientras una columna de ceniza del Etna se desplaza sobre tu corredor de salida. Interpreta el aviso volcánico con tu comandante, reprograma la ruta en el FMC y lleva el 737 con seguridad a la pista con viento cruzado de Malta al anochecer.',
      },
      de: {
        title: 'Ausweichflug vor der Ätna-Aschewolke',
        where: 'Catania (LICC) nach Malta (LMML), Mittelmeer',
        description:
          'Steigen Sie aus Sizilien auf, während eine Vulkanaschewolke des Ätna über Ihren Abflugkorridor zieht. Werten Sie die Asche- und Wettermeldung mit Ihrem Kapitän aus, planen Sie die Route im FMC neu und landen Sie die 737 sicher bei Seitenwind in der Abenddämmerung auf Malta.',
      },
    },
  },
  {
    id: 'adventure-polar-night-sector',
    icon: 'Globe',
    minimumSessionMinutes: 90,
    copy: {
      en: {
        title: 'Polar Night Line Sector: Tromsø to Svalbard',
        where: 'Arctic Circle (ENTC to ENSB), 78° North',
        description:
          'Fly a real-world northern-winter airline sector across the Barents Sea into perpetual polar night. Apply cold-temperature altitude corrections, brief a snow-contaminated runway from braking-action reports and manage fuel knowing your nearest diversion alternate is 500 nautical miles behind you.',
      },
      he: {
        title: 'קטע קו בליל הקוטב: טרומסה אל סוולבארד',
        where: 'החוג הארקטי (ENTC אל ENSB), קו רוחב 78° צפון',
        description:
          'טוסו קטע קו חורפי אמיתי מעל ים ברנץ אל ליל הקוטב התמידי. מיישמים תיקוני גובה לטמפרטורות קפואות, מתדרכים נחיתה על מסלול מושלג לפי דיווחי בלימה ומנהלים דלק בידיעה ששדה החלופה הקרוב ביותר נמצא 500 מייל ימי מאחוריכם.',
      },
      ru: {
        title: 'Полярная ночь: рейс Тромсё — Шпицберген',
        where: 'За Полярным кругом (ENTC — ENSB), 78° с. ш.',
        description:
          'Выполните настоящий зимний линейный рейс через Баренцево море в полярную ночь. Введите температурные поправки высоты, разберите посадку на заснеженную полосу по коэффициенту сцепления и рассчитайте топливо, зная, что ближайший запасной остался в 500 морских милях позади.',
      },
      fr: {
        title: 'Vol de ligne en nuit polaire : Tromsø à Svalbard',
        where: 'Cercle arctique (ENTC vers ENSB), 78° Nord',
        description:
          'Assurez un vrai tronçon hivernal de compagnie au-dessus de la mer de Barents vers la nuit polaire permanente. Appliquez les corrections d’altitude par grand froid, préparez une piste enneigée d’après l’état de freinage et gérez votre carburant avec le dégagement le plus proche à 500 milles derrière vous.',
      },
      ar: {
        title: 'رحلة الليل القطبي: ترومسو إلى سفالبارد',
        where: 'الدائرة القطبية (ENTC إلى ENSB)، خط عرض 78° شمالاً',
        description:
          'قُد رحلة خطوط شتوية حقيقية عبر بحر بارنتس نحو الليل القطبي الدائم. طبّق تصحيحات الارتفاع للبرودة الشديدة، وناقش الهبوط على مدرج ثلجي وفق تقارير الكبح، وأدِر الوقود وأنت تعلم أن أقرب مطار بديل يبعد 500 ميل بحري خلفك.',
      },
      es: {
        title: 'Ruta de Noche Polar: Tromsø a Svalbard',
        where: 'Círculo Polar Ártico (ENTC a ENSB), 78° Norte',
        description:
          'Vuela una etapa comercial real de invierno sobre el mar de Barents hacia la noche polar permanente. Aplica correcciones de altitud por frío extremo, prepara una pista nevada según los informes de frenado y gestiona el combustible sabiendo que tu alternativo más cercano queda 500 millas atrás.',
      },
      de: {
        title: 'Polarnacht-Linienflug: Tromsø nach Spitzbergen',
        where: 'Polarkreis (ENTC nach ENSB), 78° Nord',
        description:
          'Fliegen Sie eine echte Winter-Linienstrecke über die Barentssee in die ständige Polarnacht. Wenden Sie Kälte-Höhenkorrekturen an, briefen Sie eine schneebedeckte Piste anhand der Bremswerte und managen Sie den Treibstoff mit dem nächsten Ausweichflughafen 500 Seemeilen hinter sich.',
      },
    },
  },
];
