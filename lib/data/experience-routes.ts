/**
 * Experience Flights ("טיסות חוויה") route catalog — the World Trios and flight adventures a
 * line captain would put in front of a guest.
 *
 * Two kinds of entries live here:
 *  - World Trios: three real-world airports flown back to back. The sixteen trios that are sold as
 *    booking add-ons point at their `FLIGHT_ADDONS` id, so price and extra cockpit minutes always
 *    come from the authoritative catalog (never from this file). The remaining eight trios are proposed
 *    "on request" routes: a guest chooses an eligible 60+ minute flight slot first, then the
 *    requested route is retained with the booking for a captain to confirm. They are not an
 *    automatically priced add-on and must never be presented as a guaranteed online purchase.
 *  - Adventures: scenario-style missions (a transatlantic ETOPS leg, a Dead Sea low pass, ...) that
 *    are flown inside a booked session on request.
 *
 * Every airport is real, every ICAO code is real, and every destination is one the Boeing 737 can
 * operate to in reality (AGENTS.md §1, pillar 5 "Authentic Aviation Integrity"). All text is
 * provided for all seven supported languages (AGENTS.md §2); ICAO codes are telemetry and are
 * rendered in LTR.
 */
import { EXPERIENCES_COPY_HE } from '@/lib/data/experience-routes-he';
import { LANGUAGES, type Language } from '@/lib/i18n/languages';
import type { LocalizedRecord } from '@/lib/i18n/translations';
import { EXPANSION_ROUTES_WEST } from '@/lib/data/experience-routes-expansion-west';
import { EXPANSION_ROUTES_EAST } from '@/lib/data/experience-routes-expansion-east';
import { WAVE2_ROUTES_AURORA_WONDERS } from '@/lib/data/experience-routes-wave2-aurora-wonders';
import { WAVE2_ROUTES_SKYLINES_STORIES } from '@/lib/data/experience-routes-wave2-skylines-stories';
import { WAVE2_ROUTES_IFR_CHARTS } from '@/lib/data/experience-routes-wave2-ifr-charts';
import { WAVE3_ROUTES_SPACE_ETOPS } from '@/lib/data/experience-routes-wave3-space-etops';
import { EXPANSION_ADVENTURES } from '@/lib/data/experience-adventures-expansion';
import {
  MINIMUM_ROUTE_REQUEST_MINUTES,
  ROUTE_REGIONS,
  countRouteAirports,
  hydrateExperienceRoutesCopy,
  type AdventureCopy,
  type AdventureMeta,
  type ExperienceRoutesCopy,
  type RouteAirport,
  type RouteAirportCopy,
  type RouteRegion,
  type WorldRouteCopy,
  type WorldRouteMeta,
} from '@/lib/data/experience-routes-meta';
import { EXPERIENCE_ROUTES_SECTION_TEMPLATES } from '@/lib/data/experience-routes-section-copy';

export {
  MINIMUM_ROUTE_REQUEST_MINUTES,
  ROUTE_REGIONS,
  countRouteAirports,
  type AdventureCopy,
  type ExperienceRoutesCopy,
  type RouteAirport,
  type RouteAirportCopy,
  type RouteRegion,
  type WorldRouteCopy,
};

export interface WorldRoute extends WorldRouteMeta {
  copy: LocalizedRecord<WorldRouteCopy>;
}

export interface Adventure extends AdventureMeta {
  copy: LocalizedRecord<AdventureCopy>;
}

export const WORLD_ROUTES: WorldRoute[] = [
  // ───────────────────────── Bookable add-on trios (FLIGHT_ADDONS) ─────────────────────────
  {
    id: 'route-extreme-airports',
    addonId: 'addon-extreme-airports',
    region: 'extreme',
    difficulty: 5,
    icon: 'Compass',
    airports: [
      { icao: 'VQPR', iata: 'PBH' },
      { icao: 'VHHX', iata: 'HKG' },
      { icao: 'LOWI', iata: 'INN' },
    ],
    copy: {
      en: {
        title: 'Extreme World Airports',
        tagline: 'Three approaches where only a captain’s hands can land the jet.',
        pilotNote:
          'Fewer than a few dozen licensed pilot instructors in the world are certified for Paro. The autopilot is off, the valley walls are close, and you fly by eye. It is the closest a guest will ever get to real mountain airline flying.',
        airports: [
          { name: 'Paro, Bhutan', sight: 'Visual weave between 18,000-ft Himalayan ridges to a hidden valley runway' },
          { name: 'Hong Kong Kai Tak', sight: 'The legendary 47° checkerboard turn at 650 ft over Kowloon rooftops' },
          { name: 'Innsbruck', sight: 'Steep Alpine valley descent with a circling visual onto Runway 08' },
        ],
        bestFor: ['Thrill seekers', 'Experienced sim pilots', 'Bucket-list gifts'],
      },
      he: EXPERIENCES_COPY_HE.routes["route-extreme-airports"],
      ru: {
        title: 'Самые экстремальные аэропорты мира',
        tagline: 'Три захода, где посадить самолёт могут только руки командира.',
        pilotNote:
          'Лишь несколько десятков линейных командиров в мире допущены к посадке в Паро. Автопилот выключен, стены долины рядом, и вы летите визуально, по ориентирам. Это максимально близко к настоящему горному полёту авиакомпании.',
        airports: [
          { name: 'Паро, Бутан', sight: 'Визуальное маневрирование между гималайскими гребнями высотой 18 000 футов к скрытой в долине полосе' },
          { name: 'Гонконг Кай-Так', sight: 'Легендарный разворот на 47° у «шахматной доски» на высоте 650 футов над крышами Коулуна' },
          { name: 'Инсбрук', sight: 'Крутое снижение в альпийской долине и визуальный круг на полосу 08' },
        ],
        bestFor: ['Любители адреналина', 'Опытные сим-пилоты', 'Подарок мечты'],
      },
      fr: {
        title: 'Les aéroports les plus extrêmes du monde',
        tagline: 'Trois approches où seules les mains d’un commandant posent l’avion.',
        pilotNote:
          'Quelques dizaines de pilotes instructeurs brevetés dans le monde sont qualifiés pour Paro. Pilote automatique coupé, parois de la vallée toutes proches : on vole à vue. C’est ce qui se rapproche le plus du vrai vol de ligne en montagne.',
        airports: [
          { name: 'Paro, Bhoutan', sight: 'Slalom visuel entre des crêtes himalayennes de 18 000 ft vers une piste cachée dans la vallée' },
          { name: 'Hong Kong Kai Tak', sight: 'Le légendaire virage à 47° du damier, à 650 ft au-dessus des toits de Kowloon' },
          { name: 'Innsbruck', sight: 'Descente abrupte dans la vallée alpine et circuit à vue vers la piste 08' },
        ],
        bestFor: ['Amateurs de sensations', 'Pilotes sim expérimentés', 'Cadeau de rêve'],
      },
      ar: {
        title: 'أكثر مطارات العالم تطرفاً',
        tagline: 'ثلاث مقاربات لا تهبط فيها الطائرة إلا بيدي قبطان.',
        pilotNote:
          'بضع عشرات فقط من قباطنة الخطوط الجوية في العالم مؤهلون للهبوط في بارو. الطيار الآلي مطفأ، وجدران الوادي قريبة، وتقود بعينيك. هذه أقرب تجربة لطيران شركات الطيران الحقيقي في الجبال.',
        airports: [
          { name: 'بارو، بوتان', sight: 'مناورة بصرية بين قمم الهيمالايا على ارتفاع 18,000 قدم نحو مدرج مخفي في الوادي' },
          { name: 'هونغ كونغ كاي تاك', sight: 'انعطاف «رقعة الشطرنج» الأسطوري بزاوية 47° على ارتفاع 650 قدماً فوق أسطح كولون' },
          { name: 'إنسبروك', sight: 'هبوط حاد في وادٍ ألبي مع دورة بصرية نحو المدرج 08' },
        ],
        bestFor: ['عشاق الإثارة', 'طيارو المحاكاة المتمرسون', 'هدايا الأحلام'],
      },
      es: {
        title: 'Aeropuertos Extremos del Mundo',
        tagline: 'Tres aproximaciones donde solo las manos de un comandante pueden aterrizar el reactor.',
        pilotNote:
          'Menos de unas pocas decenas de pilotos instructores con licencia en el mundo están certificados para Paro. El piloto automático va desconectado, las paredes del valle quedan muy cerca y vuelas a vista. Es lo más parecido que vivirás al vuelo comercial de alta montaña.',
        airports: [
          { name: 'Paro, Bután', sight: 'Slalom visual entre crestas del Himalaya de 18.000 pies hasta una pista oculta en el valle' },
          { name: 'Hong Kong Kai Tak', sight: 'El legendario viraje de 47° sobre el tablero a 650 pies sobre los tejados de Kowloon' },
          { name: 'Innsbruck', sight: 'Descenso pronunciado por el valle alpino con circuito visual hacia la pista 08' },
        ],
        bestFor: ['Amantes de la adrenalina', 'Pilotos de simulador experimentados', 'Regalos inolvidables'],
      },
      de: {
        title: 'Extreme Flughäfen der Welt',
        tagline: 'Drei Anflüge, bei denen nur die Hände eines Kapitäns das Flugzeug landen können.',
        pilotNote:
          'Nur wenige Dutzend Linienkapitäne weltweit sind für Paro zertifiziert. Der Autopilot ist aus, die Talwände sind zum Greifen nah und man fliegt nach Sicht. Näher kommt ein Gast echtem Gebirgs-Linienflug nicht.',
        airports: [
          { name: 'Paro, Bhutan', sight: 'Sichtflug-Slalom zwischen 18.000 ft hohen Himalaya-Graten zu einer versteckten Talpiste' },
          { name: 'Hongkong Kai Tak', sight: 'Die legendäre 47°-Checkerboard-Kurve in 650 ft Höhe über den Dächern von Kowloon' },
          { name: 'Innsbruck', sight: 'Steiler Sinkflug im Alpental mit Sichtplatzrunde auf Piste 08' },
        ],
        bestFor: ['Adrenalin-Fans', 'Erfahrene Sim-Piloten', 'Bucket-List-Geschenke'],
      },
    },
  },
  {
    id: 'route-classical-eu',
    addonId: 'addon-classical-eu',
    region: 'europe',
    difficulty: 2,
    icon: 'Globe',
    airports: [
      { icao: 'EGLL', iata: 'LHR' },
      { icao: 'LFPG', iata: 'CDG' },
      { icao: 'EHAM', iata: 'AMS' },
    ],
    copy: {
      en: {
        title: 'Classical European Hubs',
        tagline: 'The three megahubs every licensed pilot knows by heart.',
        pilotNote:
          'This is my daily office. Heathrow’s 27L over the Thames, the parallel runways at Charles de Gaulle, and Schiphol’s Polderbaan four meters below sea level. You will fly real ILS approaches exactly as the airlines do.',
        airports: [
          { name: 'London Heathrow', sight: 'ILS RWY 27L over the Thames past Canary Wharf and Central London' },
          { name: 'Paris Charles de Gaulle', sight: 'Parallel-runway operations with the Eiffel Tower on the horizon' },
          { name: 'Amsterdam Schiphol', sight: 'The Polderbaan: a runway four meters below sea level' },
        ],
        bestFor: ['First-time pilots', 'Frequent flyers', 'Families'],
      },
      he: EXPERIENCES_COPY_HE.routes["route-classical-eu"],
      ru: {
        title: 'Классические хабы Европы',
        tagline: 'Три мегахаба, которые каждый линейный пилот знает наизусть.',
        pilotNote:
          'Это наш ежедневный рабочий кабинет. Полоса 27L в Хитроу над Темзой, параллельные полосы аэропорта Шарль-де-Голль и полоса Полдербан в Схипхоле на четыре метра ниже уровня моря. Вы выполните настоящие заходы по ILS точно так же, как авиакомпании.',
        airports: [
          { name: 'Лондон Хитроу', sight: 'Заход по ILS на ВПП 27L над Темзой мимо Кэнэри-Уорф и центра Лондона' },
          { name: 'Париж Шарль-де-Голль', sight: 'Работа с параллельными полосами с Эйфелевой башней на горизонте' },
          { name: 'Амстердам Схипхол', sight: 'Полдербан — полоса на четыре метра ниже уровня моря' },
        ],
        bestFor: ['Новички', 'Частые пассажиры', 'Семьи'],
      },
      fr: {
        title: 'Les grands hubs européens',
        tagline: 'Les trois mégahubs que tout pilote breveté connaît par cœur.',
        pilotNote:
          'C’est mon bureau quotidien. La 27L de Heathrow au-dessus de la Tamise, les pistes parallèles de Roissy et la Polderbaan de Schiphol, quatre mètres sous le niveau de la mer. Vous volerez de vraies approches ILS, exactement comme les compagnies.',
        airports: [
          { name: 'Londres Heathrow', sight: 'ILS piste 27L au-dessus de la Tamise, de Canary Wharf et du centre de Londres' },
          { name: 'Paris Charles-de-Gaulle', sight: 'Pistes parallèles avec la tour Eiffel à l’horizon' },
          { name: 'Amsterdam Schiphol', sight: 'La Polderbaan : une piste quatre mètres sous le niveau de la mer' },
        ],
        bestFor: ['Premiers vols', 'Grands voyageurs', 'Familles'],
      },
      ar: {
        title: 'مراكز أوروبا الكلاسيكية',
        tagline: 'ثلاثة مطارات محورية يعرفها كل طيار خطوط عن ظهر قلب.',
        pilotNote:
          'هذا مكتبي اليومي. المدرج 27L في هيثرو فوق نهر التايمز، والمدرجات المتوازية في شارل دو غول، ومدرج بولدربان في سخيبول على عمق أربعة أمتار تحت سطح البحر. ستنفّذ مقاربات ILS حقيقية كما تفعل شركات الطيران تماماً.',
        airports: [
          { name: 'لندن هيثرو', sight: 'مقاربة ILS للمدرج 27L فوق التايمز بمحاذاة كناري وارف ووسط لندن' },
          { name: 'باريس شارل دو غول', sight: 'عمليات المدرجات المتوازية وبرج إيفل في الأفق' },
          { name: 'أمستردام سخيبول', sight: 'بولدربان: مدرج على عمق أربعة أمتار تحت سطح البحر' },
        ],
        bestFor: ['الطيارون لأول مرة', 'المسافرون الدائمون', 'العائلات'],
      },
      es: {
        title: 'Grandes Hubs Clásicos de Europa',
        tagline: 'Los tres grandes aeropuertos que todo piloto con licencia conoce de memoria.',
        pilotNote:
          'Esta es mi oficina diaria. La pista 27L de Heathrow sobre el Támesis, las pistas paralelas de Charles de Gaulle y la Polderbaan de Schiphol, cuatro metros bajo el nivel del mar. Volarás aproximaciones ILS reales tal como lo hacen las aerolíneas.',
        airports: [
          { name: 'Londres Heathrow', sight: 'ILS pista 27L sobre el Támesis pasando Canary Wharf y el centro de Londres' },
          { name: 'París Charles de Gaulle', sight: 'Operaciones en pistas paralelas con la Torre Eiffel en el horizonte' },
          { name: 'Ámsterdam Schiphol', sight: 'La Polderbaan: una pista situada cuatro metros bajo el nivel del mar' },
        ],
        bestFor: ['Pilotos por primera vez', 'Viajeros frecuentes', 'Familias'],
      },
      de: {
        title: 'Klassische Europa-Drehkreuze',
        tagline: 'Die drei Megahubs, die jeder Linienpilot im Schlaf kennt.',
        pilotNote:
          'Das ist mein tägliches Büro. Heathrows 27L über der Themse, die Parallelbahnen von Charles de Gaulle und Schiphols Polderbaan vier Meter unter dem Meeresspiegel. Sie fliegen echte ILS-Anflüge genau wie die Airlines.',
        airports: [
          { name: 'London Heathrow', sight: 'ILS auf Bahn 27L über der Themse vorbei an Canary Wharf und der Londoner Innenstadt' },
          { name: 'Paris Charles de Gaulle', sight: 'Parallelbahnbetrieb mit dem Eiffelturm am Horizont' },
          { name: 'Amsterdam Schiphol', sight: 'Die Polderbaan: eine Landebahn vier Meter unter dem Meeresspiegel' },
        ],
        bestFor: ['Erstflieger', 'Vielflieger', 'Familien'],
      },
    },
  },
  {
    id: 'route-med-islands',
    addonId: 'addon-med-islands',
    region: 'europe',
    difficulty: 3,
    icon: 'Globe',
    airports: [
      { icao: 'LGKR', iata: 'CFU' },
      { icao: 'LGSK', iata: 'JSI' },
      { icao: 'LFMN', iata: 'NCE' },
    ],
    copy: {
      en: {
        title: 'Mediterranean Islands & Riviera',
        tagline: 'Sun-drenched coastal approaches across the Mediterranean and the Riviera.',
        pilotNote:
          'Summer charter flying at its best. Corfu’s runway starts at the water, Skiathos has sunbathers under the threshold, and the Riviera Visual (RWY 04L/R) into Nice curves around Cap d’Antibes. Pure visual flying, feet on the rudder.',
        airports: [
          { name: 'Corfu', sight: 'Over the Vlacherna monastery causeway onto a runway bordered by water' },
          { name: 'Skiathos', sight: 'Europe’s St. Maarten: plane-spotters on the beach under the threshold' },
          { name: 'Nice Côte d’Azur', sight: 'The Riviera Visual (RWY 04L/R): a curving coastal turn around Cap d’Antibes' },
        ],
        bestFor: ['Couples', 'Summer-holiday lovers', 'Visual-flying fans'],
      },
      he: EXPERIENCES_COPY_HE.routes["route-med-islands"],
      ru: {
        title: 'Острова Средиземноморья и Ривьера',
        tagline: 'Солнечные прибрежные заходы Средиземноморья и Лазурного Берега.',
        pilotNote:
          'Летние чартеры в лучшем виде. Полоса на Корфу начинается у воды, в Скиатосе отдыхающие лежат прямо под торцом, а визуальный заход в Ниццу (RWY 04L/R) огибает мыс Антиб. Чистый визуальный полёт, ноги на педалях.',
        airports: [
          { name: 'Корфу', sight: 'Над дамбой монастыря Влахерна на полосу, окружённую водой' },
          { name: 'Скиатос', sight: 'Европейский Сен-Мартен: споттеры на пляже под торцом полосы' },
          { name: 'Ницца Лазурный Берег', sight: 'Riviera Visual (RWY 04L/R) — дугообразный прибрежный заход вокруг мыса Антиб' },
        ],
        bestFor: ['Пары', 'Любители летнего отдыха', 'Поклонники визуальных полётов'],
      },
      fr: {
        title: 'Îles de Méditerranée et Riviera',
        tagline: 'Des approches côtières ensoleillées à une heure et demie de Tel-Aviv.',
        pilotNote:
          'Le charter d’été dans ce qu’il a de meilleur. La piste de Corfou commence dans l’eau, à Skiathos les baigneurs sont sous le seuil, et la Riviera Visual vers Nice s’incurve devant Monaco. Du vol à vue pur, les pieds sur le palonnier.',
        airports: [
          { name: 'Corfou', sight: 'Au-dessus de la digue du monastère de Vlacherna vers une piste bordée d’eau' },
          { name: 'Skiathos', sight: 'Le Saint-Martin européen : des spotters sur la plage sous le seuil de piste' },
          { name: 'Nice Côte d’Azur', sight: 'La Riviera Visual : une approche en courbe devant Monaco et le cap d’Antibes' },
        ],
        bestFor: ['Couples', 'Amoureux des vacances d’été', 'Fans de vol à vue'],
      },
      ar: {
        title: 'جزر البحر المتوسط والريفييرا',
        tagline: 'مقاربات ساحلية مشمسة على بعد ساعة ونصف من تل أبيب.',
        pilotNote:
          'طيران الصيف المستأجر في أفضل حالاته. مدرج كورفو يبدأ عند الماء، وفي سكياثوس يستلقي المصطافون تحت عتبة المدرج، والمقاربة البصرية إلى نيس تنحني أمام موناكو. طيران بصري خالص والأقدام على الدفة.',
        airports: [
          { name: 'كورفو', sight: 'فوق جسر دير فلاخيرنا نحو مدرج تحيط به المياه' },
          { name: 'سكياثوس', sight: 'سانت مارتن الأوروبية: مصوّرو الطائرات على الشاطئ تحت عتبة المدرج' },
          { name: 'نيس كوت دازور', sight: 'المقاربة البصرية للريفييرا: منعطف منحنٍ أمام موناكو ورأس أنتيب' },
        ],
        bestFor: ['الأزواج', 'عشاق عطلات الصيف', 'محبو الطيران البصري'],
      },
      es: {
        title: 'Islas del Mediterráneo y Riviera',
        tagline: 'Aproximaciones costeras bañadas de sol a hora y media de Tel Aviv.',
        pilotNote:
          'Vuelo veraniego en estado puro. La pista de Corfú nace en el agua, en Scíathos los bañistas miran bajo el umbral y la Riviera Visual de Niza dibuja una curva frente a Mónaco. Vuelo visual puro, pies en los pedales.',
        airports: [
          { name: 'Corfú', sight: 'Sobre la pasarela del monasterio de Vlacherna hacia una pista rodeada de agua' },
          { name: 'Scíathos', sight: 'El San Martín de Europa: observadores en la playa justo bajo el umbral' },
          { name: 'Niza Costa Azul', sight: 'La Riviera Visual: aproximación curva bordeando Mónaco y Cap d’Antibes' },
        ],
        bestFor: ['Parejas', 'Amantes de las vacaciones de verano', 'Aficionados al vuelo visual'],
      },
      de: {
        title: 'Mittelmeerinseln & Riviera',
        tagline: 'Sonnenverwöhnte Küstenanflüge, anderthalb Flugstunden von Tel Aviv entfernt.',
        pilotNote:
          'Sommer-Charterfliegerei vom Feinsten. Korfus Piste beginnt am Wasser, in Skiathos liegen Sonnenanbeter direkt unter der Schwelle, und der Riviera Visual nach Nizza schwingt sich an Monaco vorbei. Purer Sichtflug, Füße am Seitenruder.',
        airports: [
          { name: 'Korfu', sight: 'Über den Damm des Klosters Vlacherna auf eine von Wasser umgebene Piste' },
          { name: 'Skiathos', sight: 'Europas St. Maarten: Planespotter am Strand unter der Landebahnschwelle' },
          { name: 'Nizza Côte d’Azur', sight: 'Der Riviera Visual: ein geschwungener Anflug vorbei an Monaco und Cap d’Antibes' },
        ],
        bestFor: ['Paare', 'Sommerurlaubs-Fans', 'Sichtflug-Begeisterte'],
      },
    },
  },
  {
    id: 'route-us-megacities',
    addonId: 'addon-us-megacities',
    region: 'americas',
    difficulty: 3,
    icon: 'Globe',
    airports: [
      { icao: 'KLGA', iata: 'LGA' },
      { icao: 'KDCA', iata: 'DCA' },
      { icao: 'KSFO', iata: 'SFO' },
    ],
    copy: {
      en: {
        title: 'American Megacity Skylines',
        tagline: 'The three most photographed visual approaches in the United States.',
        pilotNote:
          'The Expressway Visual into LaGuardia is a hand-flown turn at 1,500 ft with Manhattan filling the windshield. The River Visual into Washington follows the Potomac between prohibited areas. These are the approaches pilots brag about.',
        airports: [
          { name: 'New York LaGuardia', sight: 'Expressway Visual to Runway 31 past the Empire State Building and the Statue of Liberty' },
          { name: 'Washington National', sight: 'River Visual to Runway 19 down the Potomac past the Monument and the Pentagon' },
          { name: 'San Francisco', sight: 'Descent over the Golden Gate Bridge into the Bay with Alcatraz below' },
        ],
        bestFor: ['US travelers', 'City lovers', 'Landmark lovers'],
      },
      he: EXPERIENCES_COPY_HE.routes["route-us-megacities"],
      ru: {
        title: 'Небоскрёбы американских мегаполисов',
        tagline: 'Три самых фотографируемых визуальных захода в США.',
        pilotNote:
          'Expressway Visual в Ла-Гуардию — это ручной разворот на 1500 футах, когда Манхэттен заполняет лобовое стекло. River Visual в Вашингтон идёт вдоль Потомака между запретными зонами. Этими заходами пилоты гордятся.',
        airports: [
          { name: 'Нью-Йорк Ла-Гуардия', sight: 'Expressway Visual на полосу 31 мимо Эмпайр-стейт-билдинг и статуи Свободы' },
          { name: 'Вашингтон Нэшнл', sight: 'River Visual на полосу 19 вдоль Потомака мимо Монумента Вашингтона и Пентагона' },
          { name: 'Сан-Франциско', sight: 'Снижение над мостом Золотые Ворота в залив, Алькатрас внизу' },
        ],
        bestFor: ['Путешественники в США', 'Ценители городских панорам', 'Любители знаковых видов'],
      },
      fr: {
        title: 'Skylines des mégapoles américaines',
        tagline: 'Les trois approches à vue les plus photographiées des États-Unis.',
        pilotNote:
          'L’Expressway Visual vers LaGuardia est un virage à la main à 1 500 ft, Manhattan plein pare-brise. La River Visual vers Washington suit le Potomac entre des zones interdites. Ce sont les approches dont les pilotes se vantent.',
        airports: [
          { name: 'New York LaGuardia', sight: 'Expressway Visual piste 31 devant l’Empire State Building et la statue de la Liberté' },
          { name: 'Washington National', sight: 'River Visual piste 19 le long du Potomac, devant le Monument et le Pentagone' },
          { name: 'San Francisco', sight: 'Descente au-dessus du Golden Gate vers la baie, Alcatraz en dessous' },
        ],
        bestFor: ['Voyageurs aux États-Unis', 'Amoureux des villes', 'Amateurs de monuments urbains'],
      },
      ar: {
        title: 'أفق المدن الأمريكية الكبرى',
        tagline: 'المقاربات البصرية الثلاث الأكثر تصويراً في الولايات المتحدة.',
        pilotNote:
          'مقاربة Expressway Visual إلى لاغوارديا هي انعطاف يدوي على ارتفاع 1,500 قدم ومانهاتن تملأ الزجاج الأمامي. ومقاربة River Visual إلى واشنطن تتبع نهر بوتوماك بين مناطق محظورة. هذه هي المقاربات التي يتفاخر بها الطيارون.',
        airports: [
          { name: 'نيويورك لاغوارديا', sight: 'Expressway Visual نحو المدرج 31 بجوار إمباير ستيت وتمثال الحرية' },
          { name: 'واشنطن ناشيونال', sight: 'River Visual نحو المدرج 19 على طول بوتوماك بجوار النصب والبنتاغون' },
          { name: 'سان فرانسيسكو', sight: 'هبوط فوق جسر البوابة الذهبية نحو الخليج وألكاتراز في الأسفل' },
        ],
        bestFor: ['المسافرون إلى أمريكا', 'عشاق المدن', 'محبو المعالم الحضرية'],
      },
      es: {
        title: 'Horizontes de las Megaciudades de EE. UU.',
        tagline: 'Las tres aproximaciones visuales más fotografiadas de Estados Unidos.',
        pilotNote:
          'La Expressway Visual a LaGuardia es un viraje manual a 1.500 pies con Manhattan llenando el parabrisas. La River Visual a Washington sigue el río Potomac entre zonas prohibidas. Son las aproximaciones de las que presumen los pilotos.',
        airports: [
          { name: 'Nueva York LaGuardia', sight: 'Expressway Visual a la pista 31 pasando junto al Empire State y la Estatua de la Libertad' },
          { name: 'Washington National', sight: 'River Visual a la pista 19 siguiendo el Potomac junto al Monumento y el Pentágono' },
          { name: 'San Francisco', sight: 'Descenso sobre el puente Golden Gate hacia la bahía con Alcatraz debajo' },
        ],
        bestFor: ['Viajeros a EE. UU.', 'Amantes de las ciudades', 'Aficionados a los grandes iconos'],
      },
      de: {
        title: 'Amerikanische Megacity-Skylines',
        tagline: 'Die drei meistfotografierten Sichtanflüge der Vereinigten Staaten.',
        pilotNote:
          'Der Expressway Visual nach LaGuardia ist eine handgeflogene Kurve in 1.500 ft Höhe, während Manhattan die Frontscheibe füllt. Der River Visual nach Washington folgt dem Potomac zwischen Sperrgebieten hindurch. Anflüge, mit denen Piloten angeben.',
        airports: [
          { name: 'New York LaGuardia', sight: 'Expressway Visual auf Piste 31 vorbei am Empire State Building und der Freiheitsstatue' },
          { name: 'Washington National', sight: 'River Visual auf Piste 19 den Potomac hinunter vorbei an Monument und Pentagon' },
          { name: 'San Francisco', sight: 'Sinkflug über die Golden Gate Bridge in die Bucht mit Alcatraz darunter' },
        ],
        bestFor: ['USA-Reisende', 'Städte-Fans', 'Wahrzeichen-Liebhaber'],
      },
    },
  },
  {
    id: 'route-night-neon',
    addonId: 'addon-night-neon',
    region: 'asia_pacific',
    difficulty: 3,
    icon: 'Globe',
    airports: [
      { icao: 'EGLC', iata: 'LCY' },
      { icao: 'RJTT', iata: 'HND' },
      { icao: 'KLAS', iata: 'LAS' },
    ],
    copy: {
      en: {
        title: 'City-Center & Night Neon',
        tagline: 'Sunset and night landings in three of the brightest cities on Earth.',
        pilotNote:
          'Night flying changes everything: the runway becomes a ribbon of light and the city a carpet of neon. London City’s 5.5° glideslope is too steep and too short for a real-world 737 — which is exactly why we dare it in the simulator — and Tokyo at night is the most beautiful approach I have flown.',
        airports: [
          { name: 'London City', sight: 'A steep 5.5° approach past Tower Bridge and Canary Wharf' },
          { name: 'Tokyo Haneda', sight: 'Over Rainbow Bridge and Tokyo Tower onto a runway built in the bay' },
          { name: 'Las Vegas', sight: 'Landing parallel to the Strip, the Sphere and the Bellagio fountains' },
        ],
        bestFor: ['Evening sessions', 'Romantic gifts', 'Shared flight memories'],
      },
      he: EXPERIENCES_COPY_HE.routes["route-night-neon"],
      ru: {
        title: 'Центры городов и ночной неон',
        tagline: 'Посадки на закате и ночью в трёх самых ярких городах планеты.',
        pilotNote:
          'Ночной полёт меняет всё: полоса превращается в ленту света, а город — в ковёр неона. Глиссада 5,5° в Лондон-Сити слишком крута и коротка для реального 737 — именно поэтому мы решаемся на неё в симуляторе, — а ночной Токио — самый красивый заход, который доводилось выполнять нашим командирам.',
        airports: [
          { name: 'Лондон-Сити', sight: 'Крутой заход 5,5° мимо Тауэрского моста и Кэнэри-Уорф' },
          { name: 'Токио Ханэда', sight: 'Над Радужным мостом и Токийской башней на полосу, построенную в заливе' },
          { name: 'Лас-Вегас', sight: 'Посадка параллельно Стрипу, Sphere и фонтанам «Белладжио»' },
        ],
        bestFor: ['Вечерние сеансы', 'Романтический подарок', 'Совместные воспоминания о полёте'],
      },
      fr: {
        title: 'Centres-villes et néons de nuit',
        tagline: 'Atterrissages au couchant et de nuit dans trois des villes les plus lumineuses du monde.',
        pilotNote:
          'Le vol de nuit change tout : la piste devient un ruban de lumière et la ville un tapis de néons. La pente de 5,5° de London City est trop raide et trop courte pour un 737 en ligne — c’est précisément pourquoi nous la tentons au simulateur — et Tokyo de nuit reste la plus belle approche que j’aie volée.',
        airports: [
          { name: 'London City', sight: 'Approche raide à 5,5° devant Tower Bridge et Canary Wharf' },
          { name: 'Tokyo Haneda', sight: 'Au-dessus du Rainbow Bridge et de la tour de Tokyo vers une piste construite dans la baie' },
          { name: 'Las Vegas', sight: 'Atterrissage parallèle au Strip, à la Sphere et aux fontaines du Bellagio' },
        ],
        bestFor: ['Séances du soir', 'Cadeaux romantiques', 'Souvenirs partagés du vol'],
      },
      ar: {
        title: 'قلب المدن ونيون الليل',
        tagline: 'هبوط عند الغروب وفي الليل في ثلاث من أكثر مدن الأرض إشراقاً.',
        pilotNote:
          'الطيران الليلي يغيّر كل شيء: يصبح المدرج شريطاً من الضوء والمدينة بساطاً من النيون. زاوية الانحدار 5.5° في لندن سيتي شديدة الانحدار وقصيرة جداً على طائرة 737 في الواقع — ولهذا تحديداً نجرؤ عليها في المحاكي — وطوكيو ليلاً هي أجمل مقاربة قمت بها.',
        airports: [
          { name: 'لندن سيتي', sight: 'مقاربة حادة بزاوية 5.5° بجوار جسر البرج وكناري وورف' },
          { name: 'طوكيو هانيدا', sight: 'فوق جسر قوس قزح وبرج طوكيو نحو مدرج مبني في الخليج' },
          { name: 'لاس فيغاس', sight: 'هبوط بمحاذاة الستريب وكرة Sphere ونوافير بيلاجيو' },
        ],
        bestFor: ['جلسات المساء', 'هدايا رومانسية', 'ذكريات مشتركة من الرحلة'],
      },
      es: {
        title: 'Centros Urbanos y Neón Nocturno',
        tagline: 'Aterrizajes al atardecer y de noche en tres de las ciudades más luminosas del planeta.',
        pilotNote:
          'Volar de noche lo cambia todo: la pista se convierte en una cinta de luz y la ciudad en una alfombra de neón. La senda de 5,5° de London City es demasiado empinada y corta para un 737 real — justo por eso nos atrevemos en el simulador — y Tokio de noche es la aproximación más hermosa que he volado.',
        airports: [
          { name: 'London City', sight: 'Aproximación empinada de 5,5° junto al Puente de la Torre y Canary Wharf' },
          { name: 'Tokio Haneda', sight: 'Sobre el Rainbow Bridge y la Torre de Tokio hasta una pista ganada a la bahía' },
          { name: 'Las Vegas', sight: 'Aterrizaje en paralelo al Strip, The Sphere y las fuentes del Bellagio' },
        ],
        bestFor: ['Sesiones de tarde-noche', 'Regalos románticos', 'Recuerdos compartidos'],
      },
      de: {
        title: 'City-Centre & Nacht-Neon',
        tagline: 'Sonnenuntergangs- und Nachtlandungen in drei der hellsten Städte der Welt.',
        pilotNote:
          'Nachtflug verändert alles: Die Piste wird zum Lichtband und die Stadt zum Neonteppich. London Citys 5,5°-Gleitpfad ist für eine echte 737 zu steil und zu kurz – genau deshalb wagen wir ihn im Simulator –, und Tokio bei Nacht ist der schönste Anflug, den ich je geflogen bin.',
        airports: [
          { name: 'London City', sight: 'Steiler 5,5°-Anflug vorbei an Tower Bridge und Canary Wharf' },
          { name: 'Tokio Haneda', sight: 'Über Rainbow Bridge und Tokyo Tower auf eine in der Bucht gebaute Piste' },
          { name: 'Las Vegas', sight: 'Landung parallel zum Strip, der Sphere und den Bellagio-Fontänen' },
        ],
        bestFor: ['Abend-Sitzungen', 'Romantische Geschenke', 'Gemeinsame Flugerinnerungen'],
      },
    },
  },
  {
    id: 'route-alpine-mountains',
    addonId: 'addon-alpine-mountains',
    region: 'extreme',
    difficulty: 4,
    icon: 'Compass',
    airports: [
      { icao: 'NZQN', iata: 'ZQN' },
      { icao: 'LSGG', iata: 'GVA' },
      { icao: 'LOWS', iata: 'SZG' },
    ],
    copy: {
      en: {
        title: 'Alpine & Fjord Mountain Masters',
        tagline: 'Snow-capped peaks, glacial lakes and curved approaches between the rocks.',
        pilotNote:
          'Mountain flying is about energy management: you cannot go around the usual way, so every knot and every foot matters. Queenstown’s curved RNP path through the Remarkables is the most precise flying an airliner does.',
        airports: [
          { name: 'Queenstown', sight: 'Curved RNP-AR approach through the Remarkables over Lake Wakatipu' },
          { name: 'Geneva', sight: 'Descent past Mont Blanc along the length of Lake Geneva' },
          { name: 'Salzburg', sight: 'Visual circling beneath the Untersberg cliffs in Mozart’s city' },
        ],
        bestFor: ['Ski lovers', 'Nature photographers', 'Precision-flying fans'],
      },
      he: EXPERIENCES_COPY_HE.routes["route-alpine-mountains"],
      ru: {
        title: 'Мастера гор: Альпы и фьорды',
        tagline: 'Снежные вершины, ледниковые озёра и криволинейные заходы между скалами.',
        pilotNote:
          'Горный полёт — это управление энергией: обычный уход на второй круг невозможен, поэтому важен каждый узел и каждый фут. Криволинейный RNP-заход в Куинстаун через хребет Ремаркаблс — самое точное пилотирование, которое выполняет лайнер.',
        airports: [
          { name: 'Куинстаун', sight: 'Криволинейный заход RNP-AR через хребет Ремаркаблс над озером Уакатипу' },
          { name: 'Женева', sight: 'Снижение мимо Монблана вдоль всего Женевского озера' },
          { name: 'Зальцбург', sight: 'Визуальный круг под скалами Унтерсберга в городе Моцарта' },
        ],
        bestFor: ['Любители лыж', 'Фотографы природы', 'Поклонники точного пилотирования'],
      },
      fr: {
        title: 'Maîtres des montagnes : Alpes et fjords',
        tagline: 'Sommets enneigés, lacs glaciaires et approches en courbe entre les rochers.',
        pilotNote:
          'Le vol en montagne, c’est la gestion de l’énergie : impossible de remettre les gaz comme d’habitude, chaque nœud et chaque pied comptent. La trajectoire RNP en courbe de Queenstown à travers les Remarkables est le pilotage le plus précis qu’un avion de ligne exécute.',
        airports: [
          { name: 'Queenstown', sight: 'Approche RNP-AR en courbe à travers les Remarkables au-dessus du lac Wakatipu' },
          { name: 'Genève', sight: 'Descente devant le Mont Blanc le long du lac Léman' },
          { name: 'Salzbourg', sight: 'Circuit à vue sous les falaises de l’Untersberg, dans la ville de Mozart' },
        ],
        bestFor: ['Amateurs de ski', 'Photographes nature', 'Fans de vol de précision'],
      },
      ar: {
        title: 'أساتذة الجبال: الألب والمضايق',
        tagline: 'قمم مكللة بالثلوج وبحيرات جليدية ومقاربات منحنية بين الصخور.',
        pilotNote:
          'طيران الجبال هو إدارة الطاقة: لا يمكنك الدوران للإعادة بالطريقة المعتادة، لذلك تهم كل عقدة وكل قدم. مسار RNP المنحني في كوينزتاون عبر جبال ريماركابلز هو أدق طيران تقوم به طائرة ركاب.',
        airports: [
          { name: 'كوينزتاون', sight: 'مقاربة RNP-AR منحنية عبر جبال ريماركابلز فوق بحيرة واكاتيبو' },
          { name: 'جنيف', sight: 'هبوط بجوار مون بلان على طول بحيرة جنيف' },
          { name: 'سالزبورغ', sight: 'دورة بصرية تحت منحدرات أونترسبرغ في مدينة موزارت' },
        ],
        bestFor: ['عشاق التزلج', 'مصوّرو الطبيعة', 'محبو الطيران الدقيق'],
      },
      es: {
        title: 'Maestros de los Alpes y Fiordos',
        tagline: 'Picos nevados, lagos glaciares y aproximaciones curvas entre paredes de roca.',
        pilotNote:
          'El vuelo de montaña es gestión de energía: no puedes frustrar como de costumbre, así que cada nudo y cada pie cuentan. La trayectoria curva RNP de Queenstown entre los Remarkables es el vuelo más preciso que ejecuta un avión comercial.',
        airports: [
          { name: 'Queenstown', sight: 'Aproximación curva RNP-AR entre los Remarkables sobre el lago Wakatipu' },
          { name: 'Ginebra', sight: 'Descenso junto al Mont Blanc a lo largo del lago Lemán' },
          { name: 'Salzburgo', sight: 'Circuito visual bajo los acantilados del Untersberg en la ciudad de Mozart' },
        ],
        bestFor: ['Aficionados al esquí', 'Amantes de la naturaleza', 'Entusiastas de la precisión'],
      },
      de: {
        title: 'Alpen- & Fjord-Bergmeister',
        tagline: 'Schneebedeckte Gipfel, Gletscherseen und geschwungene Anflüge zwischen Felsen.',
        pilotNote:
          'Gebirgsfliegerei ist Energiemanagement: Man kann nicht auf die übliche Art durchstarten, also zählt jeder Knoten und jeder Fuß. Queenstowns geschwungener RNP-Pfad durch die Remarkables ist das präziseste Fliegen eines Verkehrsflugzeugs.',
        airports: [
          { name: 'Queenstown', sight: 'Geschwungener RNP-AR-Anflug durch die Remarkables über dem Lake Wakatipu' },
          { name: 'Genf', sight: 'Sinkflug vorbei am Mont Blanc entlang des gesamten Genfersees' },
          { name: 'Salzburg', sight: 'Sichtplatzrunde unter den Klippen des Untersbergs in Mozarts Stadt' },
        ],
        bestFor: ['Ski-Fans', 'Naturfotografen', 'Präzisionsflug-Liebhaber'],
      },
    },
  },
  {
    id: 'route-tropical-ocean',
    addonId: 'addon-tropical-ocean',
    region: 'americas',
    difficulty: 3,
    icon: 'Globe',
    airports: [
      { icao: 'TNCM', iata: 'SXM' },
      { icao: 'SBRJ', iata: 'SDU' },
      { icao: 'VRMM', iata: 'MLE' },
    ],
    copy: {
      en: {
        title: 'Tropical Caribbean & Ocean Runways',
        tagline: 'Turquoise reefs, beach thresholds and strips built in the sea.',
        pilotNote:
          'Short, wet, hot and humid: ocean runways punish a long flare. Santos Dumont is 1,323 meters with water at both ends, so the touchdown point is everything. I will show you how airline crews land on the numbers.',
        airports: [
          { name: 'St. Maarten Princess Juliana', sight: 'Forty feet over the Maho Beach fence onto Runway 10' },
          { name: 'Rio de Janeiro Santos Dumont', sight: 'Past Christ the Redeemer and Sugarloaf onto a 1,323-meter bay runway' },
          { name: 'Malé Velana', sight: 'A coral-atoll strip surrounded by Indian Ocean lagoon' },
        ],
        bestFor: ['Honeymooners', 'Beach lovers', 'Short-field challenge'],
      },
      he: EXPERIENCES_COPY_HE.routes["route-tropical-ocean"],
      ru: {
        title: 'Тропики Карибов и океанские полосы',
        tagline: 'Бирюзовые рифы, торцы на пляже и полосы, построенные в море.',
        pilotNote:
          'Короткие, влажные и жаркие: океанские полосы наказывают за долгое выравнивание. Сантос-Дюмон — 1323 метра с водой с обеих сторон, поэтому точка касания решает всё. Мы покажем, как экипажи сажают самолёт точно «на цифры».',
        airports: [
          { name: 'Сен-Мартен Принцесса Юлиана', sight: 'Проход в 12 метрах (40 футах) над ограждением пляжа Махо на полосу 10' },
          { name: 'Рио-де-Жанейро Сантос-Дюмон', sight: 'Мимо статуи Христа и Сахарной Головы на полосу 1323 м в заливе' },
          { name: 'Мале Велана', sight: 'Полоса на коралловом атолле среди лагуны Индийского океана' },
        ],
        bestFor: ['Молодожёны', 'Любители пляжей', 'Короткая полоса как вызов'],
      },
      fr: {
        title: 'Caraïbes tropicales et pistes océanes',
        tagline: 'Récifs turquoise, seuils de piste sur la plage et pistes construites dans la mer.',
        pilotNote:
          'Court, mouillé, chaud et humide : les pistes océanes punissent un arrondi trop long. Santos Dumont fait 1 323 mètres avec de l’eau aux deux bouts, le point de toucher est donc tout. Je vous montrerai comment les équipages posent « sur les chiffres ».',
        airports: [
          { name: 'Saint-Martin Princess Juliana', sight: 'Quarante pieds au-dessus de la clôture de Maho Beach vers la piste 10' },
          { name: 'Rio de Janeiro Santos Dumont', sight: 'Devant le Christ Rédempteur et le Pain de Sucre vers une piste de 1 323 m dans la baie' },
          { name: 'Malé Velana', sight: 'Une piste sur un atoll corallien entourée du lagon de l’océan Indien' },
        ],
        bestFor: ['Lune de miel', 'Amoureux des plages', 'Défi piste courte'],
      },
      ar: {
        title: 'الكاريبي الاستوائي ومدارج المحيط',
        tagline: 'شعاب فيروزية وعتبات مدارج على الشاطئ ومدارج مبنية في البحر.',
        pilotNote:
          'قصير ورطب وحار: مدارج المحيط تعاقب على الانسياب الطويل قبل الملامسة. طول سانتوس دومون 1,323 متراً والماء على طرفيه، لذا نقطة الملامسة هي كل شيء. سأريك كيف تهبط أطقم شركات الطيران على الأرقام تماماً.',
        airports: [
          { name: 'سانت مارتن برينسيس جوليانا', sight: 'أربعون قدماً فوق سور شاطئ ماهو نحو المدرج 10' },
          { name: 'ريو دي جانيرو سانتوس دومون', sight: 'بجوار تمثال المسيح الفادي وجبل السكر نحو مدرج خليجي طوله 1,323 متراً' },
          { name: 'ماليه فيلانا', sight: 'مدرج على جزيرة مرجانية تحيط به بحيرة المحيط الهندي' },
        ],
        bestFor: ['شهر العسل', 'عشاق الشواطئ', 'تحدي المدرج القصير'],
      },
      es: {
        title: 'Caribe Tropical y Pistas Oceánicas',
        tagline: 'Arrecifes turquesa, umbrales sobre la playa y pistas construidas en el mar.',
        pilotNote:
          'Cortas, húmedas y calurosas: las pistas oceánicas castigan una recogida larga. Santos Dumont mide 1.323 metros con agua en ambos extremos, así que el punto de toma lo es todo. Te enseñaré cómo clavan el aterrizaje las tripulaciones comerciales.',
        airports: [
          { name: 'San Martín Princess Juliana', sight: 'A doce metros sobre la valla de Maho Beach rumbo a la pista 10' },
          { name: 'Río de Janeiro Santos Dumont', sight: 'Junto al Cristo Redentor y el Pan de Azúcar hacia una pista de 1.323 m en la bahía' },
          { name: 'Malé Velana', sight: 'Una pista sobre un atolón de coral rodeada por la laguna del océano Índico' },
        ],
        bestFor: ['Lunas de miel', 'Amantes de la playa', 'Reto de pista corta'],
      },
      de: {
        title: 'Tropische Karibik & Ozean-Pisten',
        tagline: 'Türkisfarbene Riffe, Strandschwellen und mitten ins Meer gebaute Landebahnen.',
        pilotNote:
          'Kurz, nass, heiß und feucht: Ozeanpisten bestrafen langes Ausschweben. Santos Dumont misst 1.323 Meter mit Wasser an beiden Enden – der Aufsetzpunkt ist alles. Ich zeige Ihnen, wie Airline-Crews exakt auf den Zahlen landen.',
        airports: [
          { name: 'St. Maarten Princess Juliana', sight: 'Vierzig Fuß über dem Zaun von Maho Beach auf Piste 10' },
          { name: 'Rio de Janeiro Santos Dumont', sight: 'Vorbei an Christusstatue und Zuckerhut auf eine 1.323-m-Buchtpiste' },
          { name: 'Malé Velana', sight: 'Eine Korallenatoll-Piste umgeben von der Lagune des Indischen Ozeans' },
        ],
        bestFor: ['Flitterwochen', 'Strandliebhaber', 'Kurzstrecken-Herausforderung'],
      },
    },
  },
  {
    id: 'route-middle-east-legends',
    addonId: 'addon-middle-east-legends',
    region: 'africa_middle_east',
    difficulty: 3,
    icon: 'Globe',
    airports: [
      { icao: 'OMDB', iata: 'DXB' },
      { icao: 'LXGB', iata: 'GIB' },
      { icao: 'LCLK', iata: 'LCA' },
    ],
    copy: {
      en: {
        title: 'Aviation Legends & Iconic Hubs',
        tagline: 'From the Burj Khalifa to the Rock of Gibraltar and home via Cyprus.',
        pilotNote:
          'Dubai is the busiest international airport in the world and Gibraltar has a main road crossing its runway. Larnaca is the approach every Israeli crew knows: it is our closest alternate, forty minutes from Ben Gurion.',
        airports: [
          { name: 'Dubai International', sight: 'Past the Burj Khalifa and Palm Jumeirah onto parallel runways' },
          { name: 'Gibraltar', sight: 'Wind rotors off the 1,400-ft Rock onto a runway crossed by Winston Churchill Avenue' },
          { name: 'Larnaca', sight: 'The classic Eastern Mediterranean coastal approach, Israel’s nearest alternate' },
        ],
        bestFor: ['Gulf travelers', 'History buffs', 'First world trio'],
      },
      he: EXPERIENCES_COPY_HE.routes["route-middle-east-legends"],
      ru: {
        title: 'Легенды авиации и знаковые хабы',
        tagline: 'От Бурдж-Халифы до Гибралтарской скалы и домой через Кипр.',
        pilotNote:
          'Дубай — самый загруженный международный аэропорт мира, а в Гибралтаре полосу пересекает главная автодорога. Ларнаку знает каждый израильский экипаж: это наш ближайший запасной аэродром, сорок минут от Бен-Гуриона.',
        airports: [
          { name: 'Дубай Интернэшнл', sight: 'Мимо Бурдж-Халифы и Палм-Джумейры на параллельные полосы' },
          { name: 'Гибралтар', sight: 'Роторы ветра от 1400-футовой Гибралтарской скалы на полосу, которую пересекает авеню Уинстона Черчилля' },
          { name: 'Ларнака', sight: 'Классический прибрежный заход Восточного Средиземноморья, ближайший запасной для Израиля' },
        ],
        bestFor: ['Гости Дубая и Персидского залива', 'Любители истории', 'Первый маршрут «Три аэропорта»'],
      },
      fr: {
        title: 'Légendes de l’aviation et hubs iconiques',
        tagline: 'Du Burj Khalifa au rocher de Gibraltar, puis retour par Chypre.',
        pilotNote:
          'Dubaï est l’aéroport international le plus fréquenté du monde et à Gibraltar, une route principale traverse la piste. Larnaca, c’est l’approche que tout équipage israélien connaît : notre dégagement le plus proche, à quarante minutes de Ben Gourion.',
        airports: [
          { name: 'Dubaï International', sight: 'Devant le Burj Khalifa et Palm Jumeirah vers des pistes parallèles' },
          { name: 'Gibraltar', sight: 'Rotors de vent au pied du Rocher (1 400 ft) vers une piste traversée par la Winston Churchill Avenue' },
          { name: 'Larnaca', sight: 'L’approche côtière classique de Méditerranée orientale, dégagement le plus proche d’Israël' },
        ],
        bestFor: ['Voyageurs du Golfe', 'Passionnés d’histoire', 'Premier trio mondial'],
      },
      ar: {
        title: 'أساطير الطيران والمطارات الأيقونية',
        tagline: 'من برج خليفة إلى صخرة جبل طارق، والعودة عبر قبرص.',
        pilotNote:
          'دبي أكثر مطارات العالم الدولية ازدحاماً، وفي جبل طارق يقطع طريق رئيسي المدرج. ولارنكا هي المقاربة التي يعرفها كل طاقم إسرائيلي: أقرب مطار بديل لنا، على بعد أربعين دقيقة من بن غوريون.',
        airports: [
          { name: 'دبي الدولي', sight: 'بجوار برج خليفة ونخلة جميرا نحو مدرجات متوازية' },
          { name: 'جبل طارق', sight: 'دوامات رياح من الصخرة بارتفاع 1,400 قدم نحو مدرج يقطعه شارع ونستون تشرشل' },
          { name: 'لارنكا', sight: 'المقاربة الساحلية الكلاسيكية لشرق المتوسط، أقرب مطار بديل لإسرائيل' },
        ],
        bestFor: ['المسافرون إلى الخليج', 'عشاق التاريخ', 'أول ثلاثية عالمية'],
      },
      es: {
        title: 'Leyendas de la Aviación y Hubs Icónicos',
        tagline: 'Del Burj Khalifa al Peñón de Gibraltar y regreso a casa vía Chipre.',
        pilotNote:
          'Dubái es el aeropuerto internacional con más tráfico del mundo y Gibraltar tiene una avenida principal cruzando la pista. Lárnaca es la aproximación que conoce toda tripulación israelí: nuestro alternativo más cercano, a cuarenta minutos de Ben Gurión.',
        airports: [
          { name: 'Dubái Internacional', sight: 'Junto al Burj Khalifa y Palm Jumeirah hacia pistas paralelas' },
          { name: 'Gibraltar', sight: 'Turbulencias del Peñón de 1.400 pies hacia una pista cruzada por la avenida Winston Churchill' },
          { name: 'Lárnaca', sight: 'La clásica aproximación costera del Mediterráneo oriental, el alternativo más próximo a Israel' },
        ],
        bestFor: ['Viajeros del Golfo', 'Apasionados de la historia', 'Primer trío mundial'],
      },
      de: {
        title: 'Luftfahrt-Legenden & Ikonische Hubs',
        tagline: 'Vom Burj Khalifa zum Felsen von Gibraltar und über Zypern zurück nach Hause.',
        pilotNote:
          'Dubai ist der verkehrsreichste internationale Flughafen der Welt, und in Gibraltar kreuzt eine Hauptstraße die Piste. Larnaka ist der Anflug, den jede israelische Crew kennt: unser nächster Ausweichflughafen, vierzig Minuten ab Ben Gurion.',
        airports: [
          { name: 'Dubai International', sight: 'Vorbei am Burj Khalifa und Palm Jumeirah auf parallele Pisten' },
          { name: 'Gibraltar', sight: 'Windrotoren vom 1.400 ft hohen Felsen auf eine von der Winston Churchill Avenue gekreuzte Piste' },
          { name: 'Larnaka', sight: 'Der klassische Küstenanflug im östlichen Mittelmeer, Israels nächster Ausweichplatz' },
        ],
        bestFor: ['Golf-Reisende', 'Geschichtsfans', 'Erstes Welt-Trio'],
      },
    },
  },

  // ───────────────────────── Proposed trios (on request, briefed via /contact) ─────────────────────────
  {
    id: 'route-israel-home-skies',
    region: 'israel',
    difficulty: 2,
    icon: 'Compass',
    airports: [
      { icao: 'LLBG', iata: 'TLV' },
      { icao: 'LLER', iata: 'ETM' },
      { icao: 'LLOV', iata: 'VDA' },
    ],
    copy: {
      en: {
        title: 'Israel Home Skies',
        tagline: 'Take off from Ben Gurion, see your own country from the captain’s seat.',
        pilotNote:
          'Nothing beats recognizing your own street from 3,000 feet. We depart Runway 26 over Tel Aviv, run down the coast and the Dead Sea at 1,400 feet below sea level, and land in the Timna desert at Ramon. Every Israeli should fly this once.',
        airports: [
          { name: 'Tel Aviv Ben Gurion', sight: 'Departure over the Tel Aviv shoreline and the Azrieli towers' },
          { name: 'Eilat Ramon', sight: 'Desert valley approach beside the Timna mountains with the Red Sea ahead' },
          { name: 'Ovda', sight: 'A former air-force runway in the Negev, flown as a scenic desert landing' },
        ],
        bestFor: ['Families', 'Grandparents and grandchildren', 'New immigrants'],
      },
      he: EXPERIENCES_COPY_HE.routes["route-israel-home-skies"],
      ru: {
        title: 'Родное небо: Израиль',
        tagline: 'Взлетите из Бен-Гуриона и увидьте свою страну из кресла командира.',
        pilotNote:
          'Ничто не сравнится с тем, чтобы узнать свою улицу с высоты 3000 футов. Взлетаем с полосы 26 над Тель-Авивом, идём вдоль побережья и над Мёртвым морем на 1400 футов ниже уровня моря и садимся в пустыне Тимна в аэропорту Рамон. Каждый израильтянин должен пролететь это хотя бы раз.',
        airports: [
          { name: 'Тель-Авив Бен-Гурион', sight: 'Вылет над побережьем Тель-Авива и башнями «Азриэли»' },
          { name: 'Эйлат Рамон', sight: 'Заход по пустынной долине у гор Тимна, впереди Красное море' },
          { name: 'Овда', sight: 'Бывшая полоса ВВС в Негеве — живописная посадка в пустыне' },
        ],
        bestFor: ['Семьи', 'Бабушки, дедушки и внуки', 'Новые репатрианты'],
      },
      fr: {
        title: 'Le ciel de la maison : Israël',
        tagline: 'Décollez de Ben Gourion et découvrez votre pays depuis le siège du commandant.',
        pilotNote:
          'Rien ne vaut reconnaître sa propre rue depuis 3 000 pieds. Nous décollons de la piste 26 au-dessus de Tel-Aviv, longeons la côte et la mer Morte à 1 400 pieds sous le niveau de la mer, puis nous posons dans le désert de Timna, à Ramon. Chaque Israélien devrait voler cela une fois.',
        airports: [
          { name: 'Tel-Aviv Ben Gourion', sight: 'Décollage au-dessus du littoral de Tel-Aviv et des tours Azrieli' },
          { name: 'Eilat Ramon', sight: 'Approche dans la vallée désertique le long des monts Timna, mer Rouge droit devant' },
          { name: 'Ovda', sight: 'Une ancienne piste de l’armée de l’air dans le Néguev, en atterrissage panoramique' },
        ],
        bestFor: ['Familles', 'Grands-parents et petits-enfants', 'Nouveaux immigrants'],
      },
      ar: {
        title: 'سماء الوطن: إسرائيل',
        tagline: 'أقلع من بن غوريون وشاهد بلدك من مقعد القبطان.',
        pilotNote:
          'لا شيء يضاهي التعرف على شارعك من ارتفاع 3,000 قدم. نقلع من المدرج 26 فوق تل أبيب، ونتجه على طول الساحل والبحر الميت على ارتفاع 1,400 قدم تحت سطح البحر، ونهبط في صحراء تمنع في مطار رامون. على كل إسرائيلي أن يطير هذه الرحلة مرة واحدة.',
        airports: [
          { name: 'تل أبيب بن غوريون', sight: 'إقلاع فوق شاطئ تل أبيب وأبراج عزرائيلي' },
          { name: 'إيلات رامون', sight: 'مقاربة في وادٍ صحراوي بجوار جبال تمنع والبحر الأحمر في الأمام' },
          { name: 'عوفدا', sight: 'مدرج سابق لسلاح الجو في النقب، يُطار كهبوط صحراوي خلاب' },
        ],
        bestFor: ['العائلات', 'الأجداد والأحفاد', 'المهاجرون الجدد'],
      },
      es: {
        title: 'Cielos de Israel',
        tagline: 'Despega desde Ben Gurión y contempla el país desde el asiento del comandante.',
        pilotNote:
          'Nada supera reconocer tu propia calle desde 3.000 pies. Salimos por la pista 26 sobre Tel Aviv, recorremos la costa y el mar Muerto a 1.400 pies bajo el nivel del mar y aterrizamos en el desierto de Timna en Ramón. Todo el mundo debería volar esta ruta al menos una vez.',
        airports: [
          { name: 'Tel Aviv Ben Gurión', sight: 'Despegue sobre la costa de Tel Aviv y las torres Azrieli' },
          { name: 'Eilat Ramón', sight: 'Aproximación por el valle desértico junto a las montañas de Timna con el mar Rojo al frente' },
          { name: 'Ovda', sight: 'Antigua pista aérea en el Néguev volada como aterrizaje panorámico en el desierto' },
        ],
        bestFor: ['Familias', 'Abuelos y nietos', 'Quienes quieren ver Israel desde el aire'],
      },
      de: {
        title: 'Heimathimmel Israel',
        tagline: 'Starten Sie in Ben Gurion und sehen Sie Ihr Land vom Kapitänssitz aus.',
        pilotNote:
          'Nichts übertrifft es, die eigene Straße aus 3.000 Fuß zu erkennen. Wir starten auf Piste 26 über Tel Aviv, fliegen die Küste entlang und über das Tote Meer 1.400 Fuß unter dem Meeresspiegel und landen in der Timna-Wüste in Ramon. Jeder Israeli sollte das einmal fliegen.',
        airports: [
          { name: 'Tel Aviv Ben Gurion', sight: 'Abflug über die Küste von Tel Aviv und die Azrieli-Türme' },
          { name: 'Eilat Ramon', sight: 'Wüstental-Anflug neben den Timna-Bergen mit dem Roten Meer voraus' },
          { name: 'Ovda', sight: 'Eine ehemalige Luftwaffenpiste im Negev als malerische Wüstenlandung' },
        ],
        bestFor: ['Familien', 'Großeltern und Enkel', 'Neueinwanderer'],
      },
    },
  },
  {
    id: 'route-atlantic-outposts',
    region: 'europe',
    difficulty: 4,
    icon: 'Compass',
    airports: [
      { icao: 'LPMA', iata: 'FNC' },
      { icao: 'EKVG', iata: 'FAE' },
      { icao: 'GCXO', iata: 'TFN' },
    ],
    copy: {
      en: {
        title: 'Atlantic Outposts',
        tagline: 'Island runways on stilts, in fjords and in the clouds.',
        pilotNote:
          'Madeira requires a special captain qualification: the runway sits on concrete pillars and the wind rolls off the cliffs. Vágar hides between Faroese fjords, and Tenerife North lives in orographic cloud. Three airports that demand respect.',
        airports: [
          { name: 'Madeira Funchal', sight: 'A hand-flown curved approach onto a runway extended on 180 concrete pillars' },
          { name: 'Faroe Islands Vágar', sight: 'Through North Atlantic fjords onto a short wind-swept strip' },
          { name: 'Tenerife North', sight: 'ILS into fast-moving cloud 2,000 ft up Mount Teide’s slopes' },
        ],
        bestFor: ['Weather-flying fans', 'Experienced sim pilots', 'Island hoppers'],
      },
      he: EXPERIENCES_COPY_HE.routes["route-atlantic-outposts"],
      ru: {
        title: 'Форпосты Атлантики',
        tagline: 'Островные полосы на сваях, во фьордах и в облаках.',
        pilotNote:
          'Для Мадейры нужен особый допуск командира: полоса стоит на бетонных опорах, а ветер скатывается со скал. Вагар прячется между фарерскими фьордами, а Тенерифе-Северный живёт в орографической облачности. Три аэропорта, требующих уважения.',
        airports: [
          { name: 'Мадейра Фуншал', sight: 'Ручной криволинейный заход на полосу, удлинённую на 180 бетонных опорах' },
          { name: 'Фарерские острова Вагар', sight: 'Сквозь фьорды Северной Атлантики на короткую, продуваемую ветром полосу' },
          { name: 'Тенерифе-Северный', sight: 'ILS в стремительно несущуюся низкую облачность на 2000 футах по склонам вулкана Тейде' },
        ],
        bestFor: ['Любители полётов в непогоду', 'Опытные сим-пилоты', 'Островные путешественники'],
      },
      fr: {
        title: 'Avant-postes de l’Atlantique',
        tagline: 'Des pistes insulaires sur pilotis, dans les fjords et dans les nuages.',
        pilotNote:
          'Madère exige une qualification spéciale du commandant : la piste repose sur des piliers de béton et le vent déferle des falaises. Vágar se cache entre les fjords féringiens, et Tenerife Nord vit dans le nuage orographique. Trois aéroports qui imposent le respect.',
        airports: [
          { name: 'Madère Funchal', sight: 'Approche en courbe à la main vers une piste prolongée sur 180 piliers de béton' },
          { name: 'Îles Féroé Vágar', sight: 'À travers les fjords de l’Atlantique Nord vers une piste courte et ventée' },
          { name: 'Tenerife Nord', sight: 'ILS dans des nuages rapides à 2 000 ft sur les pentes du Teide' },
        ],
        bestFor: ['Fans de vol par mauvais temps', 'Pilotes sim expérimentés', 'Sauteurs d’îles'],
      },
      ar: {
        title: 'مواقع الأطلسي النائية',
        tagline: 'مدارج جزر على أعمدة، وفي المضايق، وداخل الغيوم.',
        pilotNote:
          'ماديرا تتطلب تأهيلاً خاصاً للقبطان: المدرج يقوم على أعمدة خرسانية والرياح تتدحرج من المنحدرات. فاغار يختبئ بين مضايق جزر فارو، وتينيريفي الشمالي يعيش داخل غيوم جبلية. ثلاثة مطارات تستحق الاحترام.',
        airports: [
          { name: 'ماديرا فونشال', sight: 'مقاربة يدوية منحنية نحو مدرج مُمدَّد على 180 عموداً خرسانياً' },
          { name: 'جزر فارو فاغار', sight: 'عبر مضايق شمال الأطلسي نحو مدرج قصير تعصف به الرياح' },
          { name: 'تينيريفي الشمالي', sight: 'مقاربة ILS داخل غيوم سريعة الحركة على ارتفاع 2,000 قدم فوق منحدرات جبل تيدي' },
        ],
        bestFor: ['محبو الطيران في الأحوال الجوية', 'طيارو المحاكاة المتمرسون', 'متنقلو الجزر'],
      },
      es: {
        title: 'Puestos Avanzados del Atlántico',
        tagline: 'Pistas insulares sobre pilares, entre fiordos y envueltas en nubes.',
        pilotNote:
          'Madeira exige una cualificación especial de comandante: la pista se apoya sobre pilares de hormigón y el viento cae desde los acantilados. Vágar se esconde entre fiordos feroeses y Tenerife Norte vive entre nubes orográficas. Tres aeropuertos que imponen respeto.',
        airports: [
          { name: 'Madeira Funchal', sight: 'Aproximación curva manual hacia una pista prolongada sobre 180 pilares de hormigón' },
          { name: 'Islas Feroe Vágar', sight: 'Entre fiordos del Atlántico Norte hasta una pista corta batida por el viento' },
          { name: 'Tenerife Norte', sight: 'ILS entre nubes cambiantes a 2.000 pies en las laderas del Teide' },
        ],
        bestFor: ['Amantes de la meteorología', 'Pilotos de simulador experimentados', 'Exploradores de islas'],
      },
      de: {
        title: 'Atlantik-Außenposten',
        tagline: 'Inselpisten auf Stelzen, in Fjorden und mitten in den Wolken.',
        pilotNote:
          'Madeira erfordert eine besondere Kapitänsqualifikation: Die Piste ruht auf Betonpfeilern und der Wind fällt von den Klippen. Vágar versteckt sich zwischen Färöer-Fjorden, und Teneriffa Nord liegt oft in orografischen Wolken. Drei Flughäfen, die Respekt verlangen.',
        airports: [
          { name: 'Madeira Funchal', sight: 'Handgeflogener Kurvenanflug auf eine Piste auf 180 Betonpfeilern' },
          { name: 'Färöer-Inseln Vágar', sight: 'Durch Nordatlantik-Fjorde auf eine kurze, windumtoste Piste' },
          { name: 'Teneriffa Nord', sight: 'ILS in schnell ziehende Wolken 2.000 ft hoch an den Hängen des Teide' },
        ],
        bestFor: ['Schlechtwetter-Fans', 'Erfahrene Sim-Piloten', 'Inselhüpfer'],
      },
    },
  },
  {
    id: 'route-arctic-lights',
    region: 'europe',
    difficulty: 3,
    icon: 'Compass',
    airports: [
      { icao: 'ENTC', iata: 'TOS' },
      { icao: 'ENSB', iata: 'LYR' },
      { icao: 'BIKF', iata: 'KEF' },
    ],
    copy: {
      en: {
        title: 'Arctic Northern Lights',
        tagline: 'Snow, aurora and icy runways above the Arctic Circle.',
        pilotNote:
          'Svalbard is the northernmost airport a Boeing 737 flies to on a scheduled service, at 78° north. In winter the sun never rises, the braking action is reported in friction coefficients and the aurora dances above the glideslope. Bring a sweater.',
        airports: [
          { name: 'Tromsø', sight: 'Fjord approach between snow-covered peaks under the northern lights' },
          { name: 'Svalbard Longyearbyen', sight: 'The world’s northernmost 737 destination: polar night and a frozen runway' },
          { name: 'Keflavík', sight: 'Lava fields and Atlantic gusts on Iceland’s windswept ILS' },
        ],
        bestFor: ['Winter romantics', 'Northern-lights dreamers', 'Cold-weather handling'],
      },
      he: EXPERIENCES_COPY_HE.routes["route-arctic-lights"],
      ru: {
        title: 'Северное сияние Арктики',
        tagline: 'Снег, полярное сияние и обледенелые полосы за Полярным кругом.',
        pilotNote:
          'Шпицберген — самый северный аэропорт, куда Boeing 737 летает по расписанию, 78° северной широты. Зимой солнце не восходит, эффективность торможения сообщают коэффициентом сцепления, а сияние танцует над глиссадой. Возьмите свитер.',
        airports: [
          { name: 'Тромсё', sight: 'Заход по фьорду между заснеженными вершинами под северным сиянием' },
          { name: 'Шпицберген Лонгйир', sight: 'Самый северный пункт назначения 737: полярная ночь и замёрзшая полоса' },
          { name: 'Кеблавик', sight: 'Лавовые поля и порывы атлантического ветра на заходе по ILS в Исландии' },
        ],
        bestFor: ['Зимние романтики', 'Мечтающие о северном сиянии', 'Полёты в холод'],
      },
      fr: {
        title: 'Aurores boréales de l’Arctique',
        tagline: 'Neige, aurores et pistes verglacées au-delà du cercle polaire.',
        pilotNote:
          'Le Svalbard est l’aéroport le plus septentrional desservi en ligne régulière par un Boeing 737, à 78° nord. En hiver le soleil ne se lève pas, le freinage se mesure en coefficients de friction et l’aurore danse au-dessus du plan de descente. Prenez un pull.',
        airports: [
          { name: 'Tromsø', sight: 'Approche dans le fjord entre des sommets enneigés sous les aurores boréales' },
          { name: 'Svalbard Longyearbyen', sight: 'La destination 737 la plus au nord du monde : nuit polaire et piste gelée' },
          { name: 'Keflavík', sight: 'Champs de lave et rafales atlantiques sur l’ILS balayé par le vent d’Islande' },
        ],
        bestFor: ['Romantiques de l’hiver', 'Rêveurs d’aurores boréales', 'Pilotage par temps froid'],
      },
      ar: {
        title: 'الشفق القطبي في القطب الشمالي',
        tagline: 'ثلج وشفق قطبي ومدارج جليدية شمال الدائرة القطبية.',
        pilotNote:
          'سفالبارد هو أقصى مطار شمالي تصل إليه بوينغ 737 في رحلات منتظمة، عند خط عرض 78° شمالاً. في الشتاء لا تشرق الشمس، ويُبلَّغ عن فعالية الكبح بمعاملات الاحتكاك، ويرقص الشفق القطبي فوق مسار الانحدار. أحضر سترة.',
        airports: [
          { name: 'ترومسو', sight: 'مقاربة في المضيق بين قمم مكللة بالثلوج تحت الشفق القطبي' },
          { name: 'سفالبارد لونغييربين', sight: 'أقصى وجهة شمالية لطائرة 737 في العالم: ليل قطبي ومدرج متجمد' },
          { name: 'كيفلافيك', sight: 'حقول الحمم وهبّات الأطلسي على مقاربة ILS عاصفة في آيسلندا' },
        ],
        bestFor: ['رومانسيو الشتاء', 'الحالمون بالشفق القطبي', 'التعامل مع الطقس البارد'],
      },
      es: {
        title: 'Auroras Boreales del Ártico',
        tagline: 'Nieve, auroras y pistas heladas más allá del Círculo Polar Ártico.',
        pilotNote:
          'Svalbard es el aeropuerto más septentrional al que vuela un Boeing 737 en servicio regular, a 78° norte. En invierno el sol no sale, la frenada se notifica en coeficientes de fricción y la aurora baila sobre la senda de planeo. Trae abrigo.',
        airports: [
          { name: 'Tromsø', sight: 'Aproximación por el fiordo entre cumbres nevadas bajo la aurora boreal' },
          { name: 'Svalbard Longyearbyen', sight: 'El destino 737 más al norte del mundo: noche polar y pista helada' },
          { name: 'Keflavík', sight: 'Campos de lava y rachas atlánticas en el ventoso ILS de Islandia' },
        ],
        bestFor: ['Amantes del invierno', 'Soñadores de la aurora boreal', 'Operaciones en clima frío'],
      },
      de: {
        title: 'Arktisches Nordlicht',
        tagline: 'Schnee, Polarlichter und vereiste Pisten jenseits des Polarkreises.',
        pilotNote:
          'Spitzbergen ist der nördlichste Flughafen, den eine Boeing 737 im Linienbetrieb anfliegt, auf 78° Nord. Im Winter geht die Sonne nie auf, die Bremswirkung wird in Reibungskoeffizienten gemeldet und das Nordlicht tanzt über dem Gleitpfad. Pullover mitbringen!',
        airports: [
          { name: 'Tromsø', sight: 'Fjordanflug zwischen schneebedeckten Gipfeln unter dem Nordlicht' },
          { name: 'Spitzbergen Longyearbyen', sight: 'Das nördlichste 737-Ziel der Welt: Polarnacht und gefrorene Piste' },
          { name: 'Keflavík', sight: 'Lavafelder und Atlantikböen auf Islands windumtostem ILS' },
        ],
        bestFor: ['Winterromantiker', 'Nordlicht-Träumer', 'Kaltwetter-Fliegerei'],
      },
    },
  },
  {
    id: 'route-himalaya-roof',
    region: 'extreme',
    difficulty: 5,
    icon: 'Compass',
    airports: [
      { icao: 'VNKT', iata: 'KTM' },
      { icao: 'VILH', iata: 'IXL' },
      { icao: 'ZULS', iata: 'LXA' },
    ],
    copy: {
      en: {
        title: 'Roof of the World',
        tagline: 'Three high-altitude airports where the air is thin and the margins thinner.',
        pilotNote:
          'At 11,000 feet elevation the 737 lands faster, climbs slower and needs most of the runway. Kathmandu’s steep VOR descent toward the Himalaya, Leh’s one-way valley, Lhasa on the Tibetan plateau: this is where performance calculations stop being theory.',
        airports: [
          { name: 'Kathmandu Tribhuvan', sight: 'A steep VOR/DME descent into the bowl with Everest on the horizon' },
          { name: 'Leh Kushok Bakula Rimpochee', sight: 'A one-way valley landing at 10,682 ft, no go-around beyond the point of commitment' },
          { name: 'Lhasa Gonggar', sight: 'The Tibetan plateau at 11,713 ft along the Yarlung Tsangpo river' },
        ],
        bestFor: ['Mountain lovers', 'Trekkers and climbers', 'Pilots who want the numbers'],
      },
      he: EXPERIENCES_COPY_HE.routes["route-himalaya-roof"],
      ru: {
        title: 'Крыша мира',
        tagline: 'Три высокогорных аэропорта, где воздух разрежён, а запас по характеристикам минимален.',
        pilotNote:
          'На высоте 11 000 футов 737 садится быстрее, набирает медленнее и использует почти всю полосу. Крутое снижение в Катманду к Гималаям, односторонняя долина Леха, Лхаса на Тибетском плато — здесь расчёты характеристик перестают быть теорией.',
        airports: [
          { name: 'Катманду Трибхуван', sight: 'Крутое снижение по VOR/DME в котловину с Эверестом на горизонте' },
          { name: 'Лех Кушок Бакула Римпочи', sight: 'Посадка в односторонней долине на 10 682 футах, без ухода на второй круг после точки принятия решения' },
          { name: 'Лхаса Гонггар', sight: 'Тибетское плато на 11 713 футах вдоль реки Ярлунг Цангпо' },
        ],
        bestFor: ['Любители гор', 'Трекеры и альпинисты', 'Пилоты, ценящие точные расчёты'],
      },
      fr: {
        title: 'Le toit du monde',
        tagline: 'Trois aéroports de haute altitude où l’air est rare et les marges plus encore.',
        pilotNote:
          'À 11 000 pieds d’altitude, le 737 se pose plus vite, monte plus lentement et utilise presque toute la piste. La descente VOR abrupte de Katmandou vers l’Himalaya, la vallée à sens unique de Leh, Lhassa sur le plateau tibétain : ici, les calculs de performances cessent d’être de la théorie.',
        airports: [
          { name: 'Katmandou Tribhuvan', sight: 'Descente VOR/DME abrupte dans la cuvette, l’Everest à l’horizon' },
          { name: 'Leh Kushok Bakula Rimpochee', sight: 'Atterrissage dans une vallée à sens unique à 10 682 ft, sans remise de gaz après le point d’engagement' },
          { name: 'Lhassa Gonggar', sight: 'Le plateau tibétain à 11 713 ft le long du Yarlung Tsangpo' },
        ],
        bestFor: ['Amoureux des montagnes', 'Trekkeurs et alpinistes', 'Pilotes qui veulent les chiffres'],
      },
      ar: {
        title: 'سقف العالم',
        tagline: 'ثلاثة مطارات شاهقة الارتفاع حيث الهواء رقيق والهوامش أرقّ.',
        pilotNote:
          'على ارتفاع 11,000 قدم تهبط 737 أسرع وتصعد أبطأ وتحتاج معظم المدرج. الهبوط الحاد في كاتماندو نحو الهيمالايا، ووادي ليه أحادي الاتجاه، ولاسا على هضبة التبت: هنا تتوقف حسابات الأداء عن كونها نظرية.',
        airports: [
          { name: 'كاتماندو تريبهوفان', sight: 'هبوط VOR/DME حاد إلى الحوض وإيفرست في الأفق' },
          { name: 'ليه كوشوك باكولا ريمبوتشي', sight: 'هبوط في وادٍ أحادي الاتجاه على ارتفاع 10,682 قدماً، بلا إعادة دوران بعد نقطة الالتزام' },
          { name: 'لاسا غونغار', sight: 'هضبة التبت على ارتفاع 11,713 قدماً على طول نهر يارلونغ تسانغبو' },
        ],
        bestFor: ['عشاق الجبال', 'المتنزهون والمتسلقون', 'طيارون يريدون الأرقام'],
      },
      es: {
        title: 'El Techo del Mundo',
        tagline: 'Tres aeropuertos de gran altitud donde el aire es fino y los márgenes aún más.',
        pilotNote:
          'A 11.000 pies de elevación el 737 aterriza más rápido, asciende más lento y necesita casi toda la pista. El pronunciado descenso VOR de Katmandú hacia el Himalaya, el valle de sentido único de Leh y Lhasa en la meseta tibetana: aquí el rendimiento deja de ser teoría.',
        airports: [
          { name: 'Katmandú Tribhuvan', sight: 'Pronunciado descenso VOR/DME hacia el valle con el Everest en el horizonte' },
          { name: 'Leh Kushok Bakula Rimpochee', sight: 'Aterrizaje en valle de un solo sentido a 10.682 pies, sin frustrada tras el punto de compromiso' },
          { name: 'Lhasa Gonggar', sight: 'La meseta tibetana a 11.713 pies junto al río Yarlung Tsangpo' },
        ],
        bestFor: ['Amantes de la montaña', 'Alpinistas y senderistas', 'Pilotos apasionados por el rendimiento'],
      },
      de: {
        title: 'Dach der Welt',
        tagline: 'Drei Hochgebirgsflughäfen, wo die Luft dünn ist und die Reserven noch dünner.',
        pilotNote:
          'In 11.000 Fuß Höhe landet die 737 schneller, steigt langsamer und braucht fast die gesamte Piste. Kathmandus steiler VOR-Sinkflug zum Himalaya, Lehs Einbahn-Tal, Lhasa auf dem Tibet-Plateau: Hier wird Leistungsberechnung zur Realität.',
        airports: [
          { name: 'Kathmandu Tribhuvan', sight: 'Steiler VOR/DME-Sinkflug in den Kessel mit dem Everest am Horizont' },
          { name: 'Leh Kushok Bakula Rimpochee', sight: 'Einbahn-Tallandung auf 10.682 ft, kein Durchstarten nach dem Entscheidungspunkt' },
          { name: 'Lhasa Gonggar', sight: 'Das tibetische Hochplateau auf 11.713 ft entlang des Yarlung-Tsangpo-Flusses' },
        ],
        bestFor: ['Bergliebhaber', 'Trekker und Bergsteiger', 'Piloten, die es genau wissen wollen'],
      },
    },
  },
  {
    id: 'route-african-horizons',
    region: 'africa_middle_east',
    difficulty: 2,
    icon: 'Globe',
    airports: [
      { icao: 'FACT', iata: 'CPT' },
      { icao: 'HTKJ', iata: 'JRO' },
      { icao: 'HECA', iata: 'CAI' },
    ],
    copy: {
      en: {
        title: 'African Great Horizons',
        tagline: 'Table Mountain, Kilimanjaro and the Pyramids from the flight deck.',
        pilotNote:
          'Africa is the continent of big skies. The approach into Cape Town turns right under Table Mountain, Kilimanjaro’s snow sits above the clouds on short final, and Cairo at dawn puts the Pyramids of Giza under your left wing. Long, calm, unforgettable.',
        airports: [
          { name: 'Cape Town', sight: 'Approach beneath Table Mountain with the two oceans meeting below' },
          { name: 'Kilimanjaro', sight: 'Final approach pointed at Africa’s highest peak above the clouds' },
          { name: 'Cairo', sight: 'Dawn arrival over the Nile with the Pyramids of Giza off the wing' },
        ],
        bestFor: ['Safari dreamers', 'Relaxed sightseeing', 'Grandparents'],
      },
      he: EXPERIENCES_COPY_HE.routes["route-african-horizons"],
      ru: {
        title: 'Великие горизонты Африки',
        tagline: 'Столовая гора, Килиманджаро и пирамиды из кабины экипажа.',
        pilotNote:
          'Африка — континент большого неба. Заход в Кейптаун поворачивает вправо под Столовой горой, снег Килиманджаро лежит над облаками на короткой прямой, а рассветный Каир открывает пирамиды Гизы под левым крылом. Долго, спокойно, незабываемо.',
        airports: [
          { name: 'Кейптаун', sight: 'Заход под Столовой горой, где внизу встречаются два океана' },
          { name: 'Килиманджаро', sight: 'Предпосадочная прямая нацелена на высочайшую вершину Африки над облаками' },
          { name: 'Каир', sight: 'Прибытие на рассвете над Нилом с пирамидами Гизы под крылом' },
        ],
        bestFor: ['Мечтающие о сафари', 'Спокойный обзорный полёт', 'Бабушки и дедушки'],
      },
      fr: {
        title: 'Grands horizons d’Afrique',
        tagline: 'La montagne de la Table, le Kilimandjaro et les pyramides depuis le cockpit.',
        pilotNote:
          'L’Afrique est le continent des grands ciels. L’approche du Cap vire à droite sous la montagne de la Table, la neige du Kilimandjaro repose au-dessus des nuages en courte finale, et Le Caire à l’aube place les pyramides de Gizeh sous l’aile gauche. Long, calme, inoubliable.',
        airports: [
          { name: 'Le Cap', sight: 'Approche sous la montagne de la Table, les deux océans se rejoignant en bas' },
          { name: 'Kilimandjaro', sight: 'Finale pointée vers le plus haut sommet d’Afrique au-dessus des nuages' },
          { name: 'Le Caire', sight: 'Arrivée à l’aube au-dessus du Nil, les pyramides de Gizeh sous l’aile' },
        ],
        bestFor: ['Rêveurs de safari', 'Tourisme aérien détendu', 'Grands-parents'],
      },
      ar: {
        title: 'آفاق أفريقيا الكبرى',
        tagline: 'جبل الطاولة وكليمنجارو والأهرامات من مقصورة القيادة.',
        pilotNote:
          'أفريقيا قارة السماء الواسعة. المقاربة إلى كيب تاون تنعطف يميناً تحت جبل الطاولة، وثلوج كليمنجارو تجلس فوق الغيوم في النهائي القصير، والقاهرة عند الفجر تضع أهرامات الجيزة تحت جناحك الأيسر. طويلة، هادئة، لا تُنسى.',
        airports: [
          { name: 'كيب تاون', sight: 'مقاربة تحت جبل الطاولة حيث يلتقي المحيطان في الأسفل' },
          { name: 'كليمنجارو', sight: 'نهائي موجّه نحو أعلى قمة في أفريقيا فوق الغيوم' },
          { name: 'القاهرة', sight: 'وصول عند الفجر فوق النيل وأهرامات الجيزة بجوار الجناح' },
        ],
        bestFor: ['الحالمون بالسفاري', 'جولة مريحة', 'الأجداد'],
      },
      es: {
        title: 'Grandes Horizontes de África',
        tagline: 'La Montaña de la Mesa, el Kilimanjaro y las Pirámides desde la cabina.',
        pilotNote:
          'África es el continente de los cielos inmensos. La aproximación a Ciudad del Cabo vira justo bajo la Montaña de la Mesa, la nieve del Kilimanjaro asoma sobre las nubes en final corta y El Cairo al alba coloca las Pirámides de Guiza bajo tu ala izquierda. Sereno e inolvidable.',
        airports: [
          { name: 'Ciudad del Cabo', sight: 'Aproximación bajo la Montaña de la Mesa con ambos océanos encontrándose debajo' },
          { name: 'Kilimanjaro', sight: 'Tramo final apuntando a la cumbre más alta de África por encima de las nubes' },
          { name: 'El Cairo', sight: 'Llegada al amanecer sobre el Nilo con las Pirámides de Guiza junto al ala' },
        ],
        bestFor: ['Soñadores de safari', 'Vuelo panorámico relajado', 'Abuelos y familias'],
      },
      de: {
        title: 'Afrikas große Horizonte',
        tagline: 'Tafelberg, Kilimandscharo und die Pyramiden aus dem Cockpit.',
        pilotNote:
          'Afrika ist der Kontinent der weiten Himmel. Der Anflug auf Kapstadt dreht direkt unter dem Tafelberg rechts ein, der Schnee des Kilimandscharos liegt im kurzen Endanflug über den Wolken, und Kairo im Morgengrauen legt die Pyramiden von Gizeh unter Ihre linke Tragfläche. Ruhig, weit, unvergesslich.',
        airports: [
          { name: 'Kapstadt', sight: 'Anflug unter dem Tafelberg, wo sich unten zwei Ozeane treffen' },
          { name: 'Kilimandscharo', sight: 'Endanflug direkt auf Afrikas höchsten Gipfel über den Wolken' },
          { name: 'Kairo', sight: 'Ankunft im Morgengrauen über dem Nil mit den Pyramiden von Gizeh unter dem Flügel' },
        ],
        bestFor: ['Safari-Träumer', 'Entspannte Rundflüge', 'Großeltern'],
      },
    },
  },
  {
    id: 'route-pacific-winds',
    region: 'asia_pacific',
    difficulty: 3,
    icon: 'Globe',
    airports: [
      { icao: 'NZWN', iata: 'WLG' },
      { icao: 'YSSY', iata: 'SYD' },
      { icao: 'PHNL', iata: 'HNL' },
    ],
    copy: {
      en: {
        title: 'Pacific Rim & Trade Winds',
        tagline: 'Harbor bridges, volcanic coasts and the windiest runway in the Pacific.',
        pilotNote:
          'Wellington is famous among crews for a reason: a short runway with the sea at both ends and a gusting southerly that never stops. Sydney’s 34L puts the Harbour Bridge and Opera House on your right, and Honolulu’s Reef Runway was built in the ocean.',
        airports: [
          { name: 'Wellington', sight: 'Gusting crosswind onto a 2,081-meter strip with Cook Strait at both ends' },
          { name: 'Sydney Kingsford Smith', sight: 'Harbour Bridge and Opera House off the wing on Runway 34L' },
          { name: 'Honolulu Daniel K. Inouye', sight: 'Diamond Head and Waikiki before touchdown on the Reef Runway' },
        ],
        bestFor: ['Far-East travelers', 'Crosswind practice', 'Tropical sunsets'],
      },
      he: EXPERIENCES_COPY_HE.routes["route-pacific-winds"],
      ru: {
        title: 'Тихоокеанский пояс и пассаты',
        tagline: 'Портовые мосты, вулканические берега и самая ветреная полоса Тихого океана.',
        pilotNote:
          'Веллингтон не зря знаменит среди экипажей: короткая полоса с морем с обеих сторон и порывистый южный ветер, который не стихает. Полоса 34L в Сиднее ставит Харбор-Бридж и Оперный театр справа, а рифовая полоса Гонолулу построена в океане.',
        airports: [
          { name: 'Веллингтон', sight: 'Порывистый боковой ветер на полосу 2081 м с проливом Кука с обеих сторон' },
          { name: 'Сидней Кингсфорд-Смит', sight: 'Харбор-Бридж и Оперный театр под крылом на полосе 34L' },
          { name: 'Гонолулу имени Дэниела Иноуэ', sight: 'Даймонд-Хед и Вайкики перед касанием на рифовой полосе' },
        ],
        bestFor: ['Австралия и Океания', 'Тренировка бокового ветра', 'Тропические закаты'],
      },
      fr: {
        title: 'Bord du Pacifique et alizés',
        tagline: 'Ponts de baie, côtes volcaniques et la piste la plus ventée du Pacifique.',
        pilotNote:
          'Wellington est célèbre chez les équipages pour une bonne raison : piste courte, mer aux deux extrémités et un vent du sud en rafales qui ne cesse jamais. La 34L de Sydney place le Harbour Bridge et l’Opéra à votre droite, et la Reef Runway d’Honolulu a été construite dans l’océan.',
        airports: [
          { name: 'Wellington', sight: 'Vent de travers en rafales sur une piste de 2 081 m, le détroit de Cook aux deux bouts' },
          { name: 'Sydney Kingsford Smith', sight: 'Harbour Bridge et Opéra sous l’aile sur la piste 34L' },
          { name: 'Honolulu Daniel K. Inouye', sight: 'Diamond Head et Waikiki avant le toucher sur la Reef Runway' },
        ],
        bestFor: ['Voyageurs en Extrême-Orient', 'Entraînement vent de travers', 'Couchers de soleil tropicaux'],
      },
      ar: {
        title: 'حافة المحيط الهادئ والرياح التجارية',
        tagline: 'جسور المرافئ والسواحل البركانية وأكثر مدارج المحيط الهادئ عصفاً بالرياح.',
        pilotNote:
          'ويلينغتون مشهورة بين الأطقم لسبب: مدرج قصير والبحر على طرفيه ورياح جنوبية هوجاء لا تهدأ. المدرج 34L في سيدني يضع جسر المرفأ ودار الأوبرا على يمينك، ومدرج الشعاب في هونولولو بُني داخل المحيط.',
        airports: [
          { name: 'ويلينغتون', sight: 'رياح جانبية هوجاء نحو مدرج طوله 2,081 متراً ومضيق كوك على طرفيه' },
          { name: 'سيدني كينغسفورد سميث', sight: 'جسر المرفأ ودار الأوبرا بجوار الجناح على المدرج 34L' },
          { name: 'هونولولو دانيال ك. إينوي', sight: 'دايموند هيد ووايكيكي قبل الملامسة على مدرج الشعاب' },
        ],
        bestFor: ['المسافرون إلى الشرق الأقصى', 'تدريب الرياح الجانبية', 'غروب استوائي'],
      },
      es: {
        title: 'Cinturón del Pacífico y Vientos Alisios',
        tagline: 'Puentes icónicos, costas volcánicas y la pista más ventosa del Pacífico.',
        pilotNote:
          'Wellington tiene fama entre tripulaciones por una razón: pista corta con el mar en ambos extremos y un viento sur racheado que no cesa. La 34L de Sídney deja el Puente del Puerto y la Ópera a tu derecha, y la Reef Runway de Honolulú se construyó sobre el océano.',
        airports: [
          { name: 'Wellington', sight: 'Viento cruzado racheado hacia una pista de 2.081 m con el estrecho de Cook en ambos extremos' },
          { name: 'Sídney Kingsford Smith', sight: 'El Puente del Puerto y la Ópera junto al ala en la pista 34L' },
          { name: 'Honolulú Daniel K. Inouye', sight: 'Diamond Head y Waikiki antes de tomar en la Reef Runway' },
        ],
        bestFor: ['Viajeros de Asia-Pacífico', 'Práctica de viento cruzado', 'Atardeceres tropicales'],
      },
      de: {
        title: 'Pazifik-Ring & Passatwinde',
        tagline: 'Hafenbrücken, Vulkanküsten und die windigste Landebahn im Pazifik.',
        pilotNote:
          'Wellington ist unter Crews aus gutem Grund berühmt: eine kurze Piste mit Meer an beiden Enden und ein böiger Südwind, der nie aufhört. Sydneys 34L legt Harbour Bridge und Opera House zu Ihrer Rechten, und Honolulus Reef Runway wurde direkt ins Meer gebaut.',
        airports: [
          { name: 'Wellington', sight: 'Böiger Seitenwind auf eine 2.081-m-Piste mit der Cookstraße an beiden Enden' },
          { name: 'Sydney Kingsford Smith', sight: 'Harbour Bridge und Opera House unter der Tragfläche auf Piste 34L' },
          { name: 'Honolulu Daniel K. Inouye', sight: 'Diamond Head und Waikiki vor dem Aufsetzen auf der Reef Runway' },
        ],
        bestFor: ['Fernost-Reisende', 'Seitenwind-Training', 'Tropische Sonnenuntergänge'],
      },
    },
  },
  {
    id: 'route-andes-altitude',
    region: 'americas',
    difficulty: 4,
    icon: 'Compass',
    airports: [
      { icao: 'MHTG', iata: 'TGU' },
      { icao: 'SEQM', iata: 'UIO' },
      { icao: 'SLLP', iata: 'LPB' },
    ],
    copy: {
      en: {
        title: 'Latin American Altitude',
        tagline: 'From a hillside strip in Honduras to the highest international airport on Earth.',
        pilotNote:
          'La Paz El Alto sits at 13,325 feet: the 737 needs a 4,000-meter runway and still touches down at speeds that feel like takeoff. Toncontín is the opposite problem, a short runway tucked behind a ridge. Two extremes of the same aircraft.',
        airports: [
          { name: 'Tegucigalpa Toncontín', sight: 'A tight descending turn behind the ridge onto a short hillside runway' },
          { name: 'Quito Mariscal Sucre', sight: 'Approach at 7,900 ft between Andean volcanoes, Cotopaxi on the horizon' },
          { name: 'La Paz El Alto', sight: 'The highest international airport in the world, 13,325 ft above the Altiplano' },
        ],
        bestFor: ['South America fans', 'Performance geeks', 'Experienced sim pilots'],
      },
      he: EXPERIENCES_COPY_HE.routes["route-andes-altitude"],
      ru: {
        title: 'Высоты Латинской Америки',
        tagline: 'От полосы на склоне в Гондурасе до самого высокого международного аэропорта Земли.',
        pilotNote:
          'Ла-Пас Эль-Альто расположен на 13 325 футах: 737 нужна полоса 4000 метров, и всё равно касание происходит на скорости, близкой к взлётной. Тонконтин — противоположная задача: короткая полоса, спрятанная за хребтом. Две крайности одного самолёта.',
        airports: [
          { name: 'Тегусигальпа Тонконтин', sight: 'Крутой нисходящий разворот за хребтом на короткую полосу на склоне' },
          { name: 'Кито Марискаль Сукре', sight: 'Заход на 7900 футах между андскими вулканами, Котопахи на горизонте' },
          { name: 'Ла-Пас Эль-Альто', sight: 'Самый высокий международный аэропорт мира, 13 325 футов над Альтиплано' },
        ],
        bestFor: ['Поклонники Южной Америки', 'Любители расчётов характеристик', 'Опытные сим-пилоты'],
      },
      fr: {
        title: 'Altitudes d’Amérique latine',
        tagline: 'D’une piste à flanc de colline au Honduras au plus haut aéroport international du monde.',
        pilotNote:
          'La Paz El Alto se trouve à 13 325 pieds : le 737 a besoin d’une piste de 4 000 mètres et touche quand même à des vitesses de décollage. Toncontín, c’est le problème inverse : une piste courte cachée derrière une crête. Deux extrêmes d’un même avion.',
        airports: [
          { name: 'Tegucigalpa Toncontín', sight: 'Un virage descendant serré derrière la crête vers une courte piste à flanc de colline' },
          { name: 'Quito Mariscal Sucre', sight: 'Approche à 7 900 ft entre les volcans andins, le Cotopaxi à l’horizon' },
          { name: 'La Paz El Alto', sight: 'Le plus haut aéroport international du monde, 13 325 ft au-dessus de l’Altiplano' },
        ],
        bestFor: ['Fans d’Amérique du Sud', 'Passionnés de performances', 'Pilotes sim expérimentés'],
      },
      ar: {
        title: 'ارتفاعات أمريكا اللاتينية',
        tagline: 'من مدرج على سفح تل في هندوراس إلى أعلى مطار دولي على وجه الأرض.',
        pilotNote:
          'لاباز إل ألتو يقع على ارتفاع 13,325 قدماً: تحتاج 737 إلى مدرج طوله 4,000 متر وما زالت تلامس الأرض بسرعات تشبه الإقلاع. تونكونتين هو المشكلة المعاكسة، مدرج قصير مختبئ خلف سلسلة جبلية. طرفان متناقضان لنفس الطائرة.',
        airports: [
          { name: 'تيغوسيغالبا تونكونتين', sight: 'انعطاف هابط ضيق خلف السلسلة الجبلية نحو مدرج قصير على سفح تل' },
          { name: 'كيتو ماريسكال سوكري', sight: 'مقاربة على ارتفاع 7,900 قدم بين براكين الأنديز وكوتوباكسي في الأفق' },
          { name: 'لاباز إل ألتو', sight: 'أعلى مطار دولي في العالم، 13,325 قدماً فوق هضبة ألتيبلانو' },
        ],
        bestFor: ['عشاق أمريكا الجنوبية', 'مهووسو الأداء', 'طيارو المحاكاة المتمرسون'],
      },
      es: {
        title: 'Altitud de América Latina',
        tagline: 'De una pista de ladera en Honduras al aeropuerto internacional más alto del planeta.',
        pilotNote:
          'La Paz El Alto está a 13.325 pies: el 737 necesita 4.000 metros de pista y aun así toma a velocidades que parecen de despegue. Toncontín es el reto opuesto: una pista corta escondida tras una cresta. Dos extremos para el mismo avión.',
        airports: [
          { name: 'Tegucigalpa Toncontín', sight: 'Viraje cerrado en descenso tras la cresta hacia una pista corta en ladera' },
          { name: 'Quito Mariscal Sucre', sight: 'Aproximación a 7.900 pies entre volcanes andinos con el Cotopaxi al fondo' },
          { name: 'La Paz El Alto', sight: 'El aeropuerto internacional más alto del mundo, a 13.325 pies en el Altiplano' },
        ],
        bestFor: ['Amantes de Sudamérica', 'Entusiastas del rendimiento', 'Pilotos de simulador experimentados'],
      },
      de: {
        title: 'Lateinamerikanische Höhenflüge',
        tagline: 'Von einer Hangpiste in Honduras bis zum höchsten internationalen Flughafen der Erde.',
        pilotNote:
          'La Paz El Alto liegt auf 13.325 Fuß: Die 737 braucht eine 4.000-Meter-Piste und setzt trotzdem mit Geschwindigkeiten auf, die sich wie ein Start anfühlen. Toncontín ist das genaue Gegenteil – eine kurze Piste hinter einem Bergrücken. Zwei Extreme desselben Flugzeugs.',
        airports: [
          { name: 'Tegucigalpa Toncontín', sight: 'Enge Sinkflugkurve hinter dem Bergrücken auf eine kurze Hangpiste' },
          { name: 'Quito Mariscal Sucre', sight: 'Anflug auf 7.900 ft zwischen Andenvulkanen, Cotopaxi am Horizont' },
          { name: 'La Paz El Alto', sight: 'Der höchste internationale Flughafen der Welt, 13.325 ft über dem Altiplano' },
        ],
        bestFor: ['Südamerika-Fans', 'Performance-Enthusiasten', 'Erfahrene Sim-Piloten'],
      },
    },
  },
  {
    id: 'route-north-american-wilderness',
    region: 'americas',
    difficulty: 3,
    icon: 'Compass',
    airports: [
      { icao: 'KJAC', iata: 'JAC' },
      { icao: 'PANC', iata: 'ANC' },
      { icao: 'CYVR', iata: 'YVR' },
    ],
    copy: {
      en: {
        title: 'North American Wilderness',
        tagline: 'Glaciers, the Grand Tetons and a mountain-ringed Pacific harbor.',
        pilotNote:
          'Jackson Hole is the only US airport inside a national park: the Tetons rise 7,000 feet straight off the runway. Anchorage brings Denali and the Chugach glaciers, and Vancouver’s approach threads between the North Shore mountains and the Strait of Georgia.',
        airports: [
          { name: 'Jackson Hole', sight: 'Steep approach below the Grand Tetons inside Grand Teton National Park' },
          { name: 'Anchorage Ted Stevens', sight: 'Glaciers and Denali on the horizon, the cargo hub of the Pacific' },
          { name: 'Vancouver', sight: 'Between the North Shore mountains and the Strait of Georgia onto the sea-level runway' },
        ],
        bestFor: ['Nature lovers', 'Ski and hiking fans', 'Calm scenic flying'],
      },
      he: EXPERIENCES_COPY_HE.routes["route-north-american-wilderness"],
      ru: {
        title: 'Дикая природа Северной Америки',
        tagline: 'Ледники, Гранд-Титон и тихоокеанская гавань в кольце гор.',
        pilotNote:
          'Джексон-Хоул — единственный аэропорт США внутри национального парка: Титоны поднимаются на 7000 футов прямо от полосы. Анкоридж — это Денали и ледники Чугач, а заход в Ванкувер идёт между горами Норт-Шор и проливом Джорджия.',
        airports: [
          { name: 'Джексон-Хоул', sight: 'Крутой заход под хребтом Гранд-Титон внутри национального парка' },
          { name: 'Анкоридж имени Теда Стивенса', sight: 'Ледники и Денали на горизонте, грузовой хаб Тихого океана' },
          { name: 'Ванкувер', sight: 'Между горами Норт-Шор и проливом Джорджия на полосу на уровне моря' },
        ],
        bestFor: ['Любители природы', 'Лыжники и любители горных троп', 'Спокойный обзорный полёт'],
      },
      fr: {
        title: 'Grands espaces d’Amérique du Nord',
        tagline: 'Glaciers, Grand Tetons et un port du Pacifique cerné de montagnes.',
        pilotNote:
          'Jackson Hole est le seul aéroport américain situé dans un parc national : les Tetons s’élèvent de 7 000 pieds droit depuis la piste. Anchorage apporte le Denali et les glaciers du Chugach, et l’approche de Vancouver se glisse entre les montagnes de la North Shore et le détroit de Géorgie.',
        airports: [
          { name: 'Jackson Hole', sight: 'Approche raide sous les Grand Tetons, dans le parc national' },
          { name: 'Anchorage Ted Stevens', sight: 'Glaciers et Denali à l’horizon, le hub cargo du Pacifique' },
          { name: 'Vancouver', sight: 'Entre les montagnes de la North Shore et le détroit de Géorgie vers une piste au niveau de la mer' },
        ],
        bestFor: ['Amoureux de la nature', 'Fans de ski et de randonnée', 'Vol panoramique tranquille'],
      },
      ar: {
        title: 'براري أمريكا الشمالية',
        tagline: 'أنهار جليدية وجبال غراند تيتون ومرفأ على المحيط الهادئ تحيط به الجبال.',
        pilotNote:
          'جاكسون هول هو المطار الأمريكي الوحيد داخل حديقة وطنية: ترتفع جبال تيتون 7,000 قدم مباشرة من المدرج. أنكوريج تجلب دينالي وأنهار تشوغاتش الجليدية، ومقاربة فانكوفر تنسلّ بين جبال الشاطئ الشمالي ومضيق جورجيا.',
        airports: [
          { name: 'جاكسون هول', sight: 'مقاربة حادة تحت جبال غراند تيتون داخل الحديقة الوطنية' },
          { name: 'أنكوريج تيد ستيفنز', sight: 'أنهار جليدية ودينالي في الأفق، مركز الشحن في المحيط الهادئ' },
          { name: 'فانكوفر', sight: 'بين جبال الشاطئ الشمالي ومضيق جورجيا نحو مدرج على مستوى سطح البحر' },
        ],
        bestFor: ['عشاق الطبيعة', 'محبو التزلج والمشي', 'طيران خلاب هادئ'],
      },
      es: {
        title: 'Naturaleza Salvaje de Norteamérica',
        tagline: 'Glaciares, los Grand Tetons y un puerto del Pacífico rodeado de montañas.',
        pilotNote:
          'Jackson Hole es el único aeropuerto de Estados Unidos dentro de un parque nacional: los Tetons se alzan 7.000 pies junto a la pista. Anchorage regala el Denali y los glaciares Chugach, y Vancouver se abre paso entre las montañas North Shore y el estrecho de Georgia.',
        airports: [
          { name: 'Jackson Hole', sight: 'Aproximación pronunciada bajo los Grand Tetons dentro del Parque Nacional Grand Teton' },
          { name: 'Anchorage Ted Stevens', sight: 'Glaciares y el Denali en el horizonte, el gran centro de carga del Pacífico' },
          { name: 'Vancouver', sight: 'Entre las montañas North Shore y el estrecho de Georgia hasta la pista a nivel del mar' },
        ],
        bestFor: ['Amantes de la naturaleza', 'Aficionados al esquí y senderismo', 'Vuelo panorámico sereno'],
      },
      de: {
        title: 'Nordamerikanische Wildnis',
        tagline: 'Gletscher, die Grand Tetons und ein von Bergen umrahmter Pazifikhafen.',
        pilotNote:
          'Jackson Hole ist der einzige US-Flughafen in einem Nationalpark: Die Tetons ragen 7.000 Fuß direkt neben der Piste auf. Anchorage bringt den Denali und die Chugach-Gletscher, und Vancouvers Anflug fädelt sich zwischen den North Shore Mountains und der Strait of Georgia hindurch.',
        airports: [
          { name: 'Jackson Hole', sight: 'Steiler Anflug unter den Grand Tetons im Grand-Teton-Nationalpark' },
          { name: 'Anchorage Ted Stevens', sight: 'Gletscher und Denali am Horizont, das Frachtdrehkreuz des Pazifiks' },
          { name: 'Vancouver', sight: 'Zwischen den North Shore Mountains und der Strait of Georgia auf die Meereshöhen-Piste' },
        ],
        bestFor: ['Naturfreunde', 'Ski- und Wanderfans', 'Ruhiges Panoramafliegen'],
      },
    },
  },
  ...EXPANSION_ROUTES_WEST,
  ...EXPANSION_ROUTES_EAST,
  ...WAVE2_ROUTES_AURORA_WONDERS,
  ...WAVE2_ROUTES_SKYLINES_STORIES,
  ...WAVE2_ROUTES_IFR_CHARTS,
  ...WAVE3_ROUTES_SPACE_ETOPS,
];

export const ADVENTURES: Adventure[] = [
  {
    id: 'adventure-dead-sea-low-pass',
    icon: 'Compass',
    minimumSessionMinutes: 45,
    copy: {
      en: {
        title: 'Dead Sea Low Pass & Masada Sunrise',
        where: 'Israel, from Ben Gurion',
        description:
          'The lowest flight on Earth. Depart Ben Gurion, cross Jerusalem at dawn and descend over the Judean Desert to fly along the Dead Sea 1,400 feet below sea level, with Masada and the Ein Gedi cliffs on your wing.',
      },
      he: EXPERIENCES_COPY_HE.adventures["adventure-dead-sea-low-pass"],
      ru: {
        title: 'Низкий проход над Мёртвым морем и рассвет над Масадой',
        where: 'Израиль, из Бен-Гуриона',
        description:
          'Самый низкий полёт на Земле. Вылет из Бен-Гуриона, Иерусалим на рассвете, снижение над Иудейской пустыней и полёт вдоль Мёртвого моря на 1400 футов ниже уровня моря с Масадой и скалами Эйн-Геди под крылом.',
      },
      fr: {
        title: 'Passage bas sur la mer Morte et lever de soleil à Massada',
        where: 'Israël, depuis Ben Gourion',
        description:
          'Le vol le plus bas de la planète. Décollage de Ben Gourion, Jérusalem à l’aube, descente au-dessus du désert de Judée et vol le long de la mer Morte à 1 400 pieds sous le niveau de la mer, Massada et les falaises d’Ein Gedi sous l’aile.',
      },
      ar: {
        title: 'تحليق منخفض فوق البحر الميت وشروق مسعدة',
        where: 'إسرائيل، من بن غوريون',
        description:
          'أدنى رحلة على وجه الأرض. أقلع من بن غوريون، واعبر القدس عند الفجر، وانزل فوق صحراء يهودا لتطير على طول البحر الميت على ارتفاع 1,400 قدم تحت سطح البحر، ومسعدة ومنحدرات عين جدي بجوار جناحك.',
      },
      es: {
        title: 'Vuelo Rasante sobre el Mar Muerto y Amanecer en Masada',
        where: 'Israel, saliendo de Ben Gurión',
        description:
          'El vuelo más bajo de la Tierra. Despega de Ben Gurión, cruza Jerusalén al amanecer y desciende sobre el desierto de Judea para recorrer el mar Muerto a 1.400 pies bajo el nivel del mar, con Masada y los acantilados de Ein Gedi junto al ala.',
      },
      de: {
        title: 'Tiefflug über das Tote Meer & Sonnenaufgang über Masada',
        where: 'Israel, ab Ben Gurion',
        description:
          'Der tiefste Flug der Erde. Start in Ben Gurion, Überflug Jerusalems im Morgengrauen und Sinkflug über die Judäische Wüste, um 1.400 Fuß unter dem Meeresspiegel entlang des Toten Meeres zu fliegen – mit Masada und den Klippen von En Gedi neben der Tragfläche.',
      },
    },
  },
  {
    id: 'adventure-etops-crossing',
    icon: 'Globe',
    minimumSessionMinutes: 90,
    copy: {
      en: {
        title: 'Transatlantic ETOPS Crossing',
        where: 'North Atlantic, Keflavík as the alternate',
        description:
          'Fly a compressed New York to London oceanic leg the way long-haul 737 crews do: oceanic clearance, position reports, a fuel decision over the ocean and an engine failure that sends you to the ice-bound alternate at Keflavík.',
      },
      he: EXPERIENCES_COPY_HE.adventures["adventure-etops-crossing"],
      ru: {
        title: 'Трансатлантический перелёт ETOPS',
        where: 'Северная Атлантика, Кеблавик как запасной',
        description:
          'Пролетите сжатый океанский участок Нью-Йорк — Лондон так, как это делают экипажи 737 на дальних рейсах: океаническое разрешение, доклады о местоположении, решение по топливу над океаном и отказ двигателя, уводящий вас на обледенелый запасной Кеблавик.',
      },
      fr: {
        title: 'Traversée transatlantique ETOPS',
        where: 'Atlantique Nord, Keflavík en dégagement',
        description:
          'Volez un tronçon océanique New York – Londres condensé, comme les équipages 737 long-courrier : clairance océanique, comptes rendus de position, décision carburant au-dessus de l’océan et une panne moteur qui vous envoie vers le dégagement glacé de Keflavík.',
      },
      ar: {
        title: 'عبور الأطلسي ETOPS',
        where: 'شمال الأطلسي، كيفلافيك كمطار بديل',
        description:
          'حلّق في مرحلة محيطية مكثفة من نيويورك إلى لندن كما تفعل أطقم 737 في الرحلات الطويلة: تصريح محيطي، وتقارير موقع، وقرار وقود فوق المحيط، وعطل محرك يرسلك إلى المطار البديل المتجمد في كيفلافيك.',
      },
      es: {
        title: 'Travesía Transatlántica ETOPS',
        where: 'Atlántico Norte, con Keflavík como alternativo',
        description:
          'Vuela una etapa oceánica comprimida entre Nueva York y Londres como lo hacen las tripulaciones de 737 de largo alcance: autorización oceánica, informes de posición, decisión de combustible en medio del océano y un fallo de motor que te desvía al alternativo helado de Keflavík.',
      },
      de: {
        title: 'Transatlantik-ETOPS-Überquerung',
        where: 'Nordatlantik, Keflavík als Ausweichflughafen',
        description:
          'Fliegen Sie eine komprimierte Ozean-Etappe von New York nach London wie Langstrecken-737-Crews: ozeanische Freigabe, Positionsmeldungen, eine Treibstoffentscheidung über dem Meer und ein Triebwerksausfall, der Sie zum vereisten Ausweichflughafen Keflavík führt.',
      },
    },
  },
  {
    id: 'adventure-everest-flyover',
    icon: 'Compass',
    minimumSessionMinutes: 60,
    copy: {
      en: {
        title: 'Everest Mountain Flight',
        where: 'Himalaya, from Kathmandu',
        description:
          'The scenic flight Nepal is famous for, flown in a 737. Climb out of Kathmandu at sunrise and track east along the Himalayan range at 29,000 feet, eye to eye with Everest, Lhotse and Makalu, before returning to the valley.',
      },
      he: EXPERIENCES_COPY_HE.adventures["adventure-everest-flyover"],
      ru: {
        title: 'Горный полёт к Эвересту',
        where: 'Гималаи, из Катманду',
        description:
          'Обзорный полёт, которым славится Непал, — на 737. Набор высоты из Катманду на рассвете и полёт на восток вдоль Гималайского хребта на 29 000 футов, глаза в глаза с Эверестом, Лхоцзе и Макалу, затем возвращение в долину.',
      },
      fr: {
        title: 'Vol de montagne vers l’Everest',
        where: 'Himalaya, depuis Katmandou',
        description:
          'Le vol panoramique qui a fait la renommée du Népal, en 737. Montée depuis Katmandou au lever du soleil, puis cap à l’est le long de la chaîne himalayenne à 29 000 pieds, face à l’Everest, au Lhotse et au Makalu, avant de revenir dans la vallée.',
      },
      ar: {
        title: 'رحلة جبلية إلى إيفرست',
        where: 'الهيمالايا، من كاتماندو',
        description:
          'الرحلة الخلابة التي تشتهر بها نيبال، على متن 737. اصعد من كاتماندو عند الشروق واتجه شرقاً على طول سلسلة الهيمالايا على ارتفاع 29,000 قدم، وجهاً لوجه مع إيفرست ولوتسي وماكالو، قبل العودة إلى الوادي.',
      },
      es: {
        title: 'Vuelo Panorámico al Everest',
        where: 'Himalaya, desde Katmandú',
        description:
          'El célebre vuelo escénico de Nepal, ahora a los mandos de un 737. Asciende desde Katmandú al amanecer y sigue hacia el este la cordillera del Himalaya a 29.000 pies, cara a cara con el Everest, el Lhotse y el Makalu, antes de regresar al valle.',
      },
      de: {
        title: 'Everest-Gebirgsrundflug',
        where: 'Himalaya, ab Kathmandu',
        description:
          'Der berühmte Rundflug Nepals – geflogen in einer 737. Steigen Sie bei Sonnenaufgang aus Kathmandu auf und folgen Sie der Himalaya-Kette auf 29.000 Fuß nach Osten, auf Augenhöhe mit Everest, Lhotse und Makalu, bevor es zurück ins Tal geht.',
      },
    },
  },
  {
    id: 'adventure-storm-diversion',
    icon: 'CloudLightning',
    minimumSessionMinutes: 60,
    copy: {
      en: {
        title: 'Thunderstorm Diversion Decision',
        where: 'Any destination, live or custom weather',
        description:
          'Arrive to find a cell sitting over the airport. Hold, read the weather radar, weigh fuel against time and make the captain’s call: wait it out, or divert to the alternate and land in rain with a 25-knot crosswind. The decision is yours.',
      },
      he: EXPERIENCES_COPY_HE.adventures["adventure-storm-diversion"],
      ru: {
        title: 'Решение об уходе на запасной в грозу',
        where: 'Любой пункт назначения, реальная или заданная погода',
        description:
          'Вы прибываете, а над аэропортом стоит грозовая ячейка. Зона ожидания, чтение метеорадара, топливо против времени — и решение командира: ждать или уходить на запасной и садиться под дождём с боковым ветром 25 узлов. Решать вам.',
      },
      fr: {
        title: 'Décision de déroutement orageux',
        where: 'Toute destination, météo réelle ou personnalisée',
        description:
          'À l’arrivée, une cellule orageuse stationne sur l’aéroport. Attente, lecture du radar météo, carburant contre temps, et la décision du commandant : patienter, ou dérouter vers le dégagement et poser sous la pluie avec 25 nœuds de travers. La décision est la vôtre.',
      },
      ar: {
        title: 'قرار التحويل في عاصفة رعدية',
        where: 'أي وجهة، طقس حي أو مخصص',
        description:
          'تصل لتجد خلية عاصفة تجلس فوق المطار. انتظر في نمط الانتظار، واقرأ رادار الطقس، ووازن الوقود مقابل الوقت، واتخذ قرار القبطان: الانتظار، أو التحويل إلى المطار البديل والهبوط تحت المطر مع رياح جانبية بسرعة 25 عقدة. القرار قرارك.',
      },
      es: {
        title: 'Decisión de Desvío por Tormenta',
        where: 'Cualquier destino, con meteorología real o a medida',
        description:
          'Llegas y encuentras una célula tormentosa sobre el aeropuerto. Entra en espera, interpreta el radar meteorológico, sopesa combustible frente a tiempo y toma la decisión del comandante: aguardar o desviarte al alternativo y aterrizar bajo lluvia con 25 nudos de viento cruzado. La decisión es tuya.',
      },
      de: {
        title: 'Gewitter-Ausweichentscheidung',
        where: 'Jedes Ziel, Live- oder Wunschwetter',
        description:
          'Bei der Ankunft liegt eine Gewitterzelle direkt über dem Flughafen. Im Warteschleifenverfahren kreisen, Wetterradar lesen, Treibstoff gegen Zeit abwägen und die Kapitänsentscheidung treffen: abwarten oder zum Ausweichflughafen abdrehen und bei Regen mit 25 Knoten Seitenwind landen. Sie entscheiden.',
      },
    },
  },
  {
    id: 'adventure-round-the-world',
    icon: 'Globe',
    minimumSessionMinutes: 90,
    copy: {
      en: {
        title: 'Around the World in 90 Minutes',
        where: 'Six continents, six landings',
        description:
          'A time-compressed world tour: one landing on each continent, chosen with your pilot instructor. Sunrise in Sydney, noon over Cape Town, sunset into Rio and the lights of Tokyo, with the simulator repositioning between legs so every minute is spent on approach.',
      },
      he: EXPERIENCES_COPY_HE.adventures["adventure-round-the-world"],
      ru: {
        title: 'Вокруг света за 90 минут',
        where: 'Шесть континентов, шесть посадок',
        description:
          'Кругосветка в сжатом времени: по одной посадке на каждом континенте, выбранной вместе с пилотом-инструктором. Рассвет в Сиднее, полдень над Кейптауном, закат в Рио и огни Токио — инструктор мгновенно переносит самолёт к следующему заходу, чтобы каждая минута шла на пилотирование.',
      },
      fr: {
        title: 'Le tour du monde en 90 minutes',
        where: 'Six continents, six atterrissages',
        description:
          'Un tour du monde en temps condensé : un atterrissage sur chaque continent, choisi avec votre pilote instructeur. Lever de soleil à Sydney, midi au-dessus du Cap, coucher de soleil à Rio et les lumières de Tokyo, le simulateur se repositionnant entre les étapes pour que chaque minute soit consacrée à l’approche.',
      },
      ar: {
        title: 'حول العالم في 90 دقيقة',
        where: 'ست قارات، ست عمليات هبوط',
        description:
          'جولة حول العالم بزمن مكثف: هبوط واحد في كل قارة تختاره مع طيار مرخصك. شروق في سيدني، وظهيرة فوق كيب تاون، وغروب في ريو، وأضواء طوكيو، مع إعادة تموضع المحاكي بين المراحل لتُقضى كل دقيقة في المقاربة.',
      },
      es: {
        title: 'La Vuelta al Mundo en 90 Minutos',
        where: 'Seis continentes, seis aterrizajes',
        description:
          'Una vuelta al mundo en tiempo comprimido: un aterrizaje en cada continente elegido junto a tu piloto instructor. Amanecer en Sídney, mediodía sobre Ciudad del Cabo, atardecer en Río y las luces de Tokio, reposicionando el simulador entre etapas para aprovechar cada minuto en aproximación.',
      },
      de: {
        title: 'In 90 Minuten um die Welt',
        where: 'Sechs Kontinente, sechs Landungen',
        description:
          'Eine zeitlich komprimierte Weltreise: eine Landung auf jedem Kontinent, gemeinsam mit Ihrem Fluglehrer gewählt. Sonnenaufgang in Sydney, Mittag über Kapstadt, Sonnenuntergang in Rio und die Lichter von Tokio – der Simulator versetzt Sie zwischen den Etappen, damit jede Minute im Anflug verbracht wird.',
      },
    },
  },
  {
    id: 'adventure-your-hometown',
    icon: 'Compass',
    minimumSessionMinutes: 45,
    copy: {
      en: {
        title: 'Fly Home: Your Own Airport',
        where: 'Any of 24,000 airports worldwide',
        description:
          'Where did you grow up? Where do your parents live? Tell us the city and we load the real airport, the real terrain and today’s weather. Land where your family lives, with them watching from the jumpseats.',
      },
      he: EXPERIENCES_COPY_HE.adventures["adventure-your-hometown"],
      ru: {
        title: 'Полёт домой: ваш собственный аэропорт',
        where: 'Любой из 24 000 аэропортов мира',
        description:
          'Где вы выросли? Где живут ваши родители? Назовите город — и мы загрузим реальный аэропорт, реальный рельеф и сегодняшнюю погоду. Сядьте там, где живёт ваша семья, пока она наблюдает с кресел наблюдателей в кабине.',
      },
      fr: {
        title: 'Rentrer chez soi : votre propre aéroport',
        where: 'N’importe lequel des 24 000 aéroports du monde',
        description:
          'Où avez-vous grandi ? Où vivent vos parents ? Dites-nous la ville et nous chargeons le vrai aéroport, le vrai relief et la météo du jour. Posez-vous là où vit votre famille, pendant qu’elle regarde depuis les sièges du cockpit.',
      },
      ar: {
        title: 'الطيران إلى الوطن: مطارك أنت',
        where: 'أي مطار من 24,000 مطار حول العالم',
        description:
          'أين نشأت؟ أين يعيش والداك؟ أخبرنا بالمدينة ونحمّل المطار الحقيقي والتضاريس الحقيقية وطقس اليوم. اهبط حيث تعيش عائلتك، وهم يشاهدون من مقاعد المقصورة.',
      },
      es: {
        title: 'Vuela a Casa: Tu Propio Aeropuerto',
        where: 'Cualquiera de los 24.000 aeropuertos del mundo',
        description:
          '¿Dónde creciste? ¿Dónde vive tu familia? Dinos la ciudad y cargamos el aeropuerto real, el relieve real y la meteorología de hoy. Aterriza donde viven los tuyos mientras te observan desde los asientos de cabina.',
      },
      de: {
        title: 'Heimflug: Ihr eigener Flughafen',
        where: 'Jeder von 24.000 Flughäfen weltweit',
        description:
          'Wo sind Sie aufgewachsen? Wo leben Ihre Eltern? Nennen Sie uns die Stadt und wir laden den echten Flughafen, das echte Gelände und das heutige Wetter. Landen Sie dort, wo Ihre Familie lebt, während sie von den Cockpit-Sitzen zuschaut.',
      },
    },
  },
  ...EXPANSION_ADVENTURES,
];

export const EXPERIENCE_ROUTES_COPY: LocalizedRecord<ExperienceRoutesCopy> = Object.fromEntries(
  LANGUAGES.map(({ code }) => [code, hydrateExperienceRoutesCopy(EXPERIENCE_ROUTES_SECTION_TEMPLATES[code])])
) as LocalizedRecord<ExperienceRoutesCopy>;
