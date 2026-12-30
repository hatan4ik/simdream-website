import type { WorldTour80NamespaceCopy } from './world-tour-80-meta';

export const WORLD_TOUR_80_COPY_ES_DE: Readonly<Record<'es' | 'de', WorldTour80NamespaceCopy>> = {
  es: {
    badge: 'EXPEDICIÓN INSIGNIA DEL JEFE DE PILOTOS',
    title: 'La Vuelta al Mundo en 80 Días — Boeing 737 MAX 8',
    subtitle:
      'Diez etapas reales dentro del alcance del Boeing 737 MAX 8 rumbo al este. Elige el circuito clásico norte de Phileas Fogg o nuestra travesía austral por África, Oceanía y Sudamérica.',
    telemetryAircraft: '737 MAX 8 · Alcance 3,550 NM',
    telemetryLegs: '10 etapas · Rumbo al este',
    telemetryDateLine: 'Línea de fecha 180° · +1 día',
    legPrefix: 'Etapa',
    nmUnit: 'NM',
    totalLabel: 'Ruta total',
    tags: {
      'date-line': 'Línea de fecha 180°',
      'etops-180': 'ETOPS-180',
      'short-field': 'SFP 1,323 m',
      'rnp-ar': 'Valle RNP-AR',
      cat3: 'Autoland CAT III',
      classic: 'Etapa clave',
    },
    hemispheres: {
      northern: {
        tabLabel: 'Hemisferio Norte · Clásico de Julio Verne',
        subtitle:
          'Sigue a Phileas Fogg rumbo al este de Londres Heathrow a Londres Heathrow, con cada etapa dentro del alcance real del 737 MAX 8.',
        legs: [
          { routeName: 'Londres → El Cairo', brief: 'Despegue de Heathrow hacia el este sobre Europa y el Mediterráneo hasta el delta del Nilo.' },
          { routeName: 'El Cairo → Bombay', brief: 'Crucero por el mar Rojo y el mar Arábigo hacia nubes de monzón y vectores densos en Bombay.' },
          { routeName: 'Bombay → Calcuta', brief: 'Travesía del subcontinente indio hasta la bruma húmeda del río Hooghly.' },
          { routeName: 'Calcuta → Hong Kong Kai Tak', brief: 'Final en la mítica aproximación IGS 13 con viraje de 47° frente al tablero ajedrezado.' },
          { routeName: 'Hong Kong → Tokio Haneda', brief: 'Mar de China Oriental y llegada al atardecer sobre la bahía de Tokio frente al monte Fuji.' },
          { routeName: 'Tokio → Honolulu', brief: 'Gran etapa ETOPS-180 con Midway como alternativo: cruza los 180° al este y gana un día entero.' },
          { routeName: 'Honolulu → San Francisco', brief: 'Sobrevolando el Golden Gate hacia aproximaciones paralelas cerradas sobre la bahía.' },
          { routeName: 'San Francisco → Nueva York JFK', brief: 'Vuelo transcontinental con corriente en chorro hasta la icónica Parkway Visual 13L.' },
          { routeName: 'Nueva York → Cork, Irlanda', brief: 'Cruce del Atlántico Norte ETOPS-180 hacia el este aprovechando vientos de cola.' },
          { routeName: 'Cork → Londres Heathrow', brief: 'Salto final hacia la niebla londinense para cerrar la apuesta con un autoland CAT III.' },
        ],
      },
      southern: {
        tabLabel: 'Hemisferio Sur · África y Sudamérica',
        subtitle:
          'Circunnavegación austral hacia el este por África, los Cuarenta Rugientes, Nueva Zelanda, Pacífico Sur, Patagonia, Río y Santa Elena.',
        homeBaseNote:
          'Opción base Tel Aviv: inicia o cierra tu libro del Hemisferio Sur con un prólogo Tel Aviv (LLBG) → Nairobi (HKJK).',
        legs: [
          { routeName: 'Ciudad del Cabo → Kilimanjaro', brief: 'Ascenso junto a Table Mountain, cataratas Victoria en ruta y llegada junto al Kilimanjaro.' },
          { routeName: 'Kilimanjaro → Mauricio', brief: 'Rumbo este sobre Zanzíbar y Madagascar hacia arrecifes de coral bajo vientos alisios.' },
          { routeName: 'Mauricio → Perth', brief: 'Etapa reina ETOPS-180 por el Índico Sur impulsada por los vientos de los Cuarenta Rugientes.' },
          { routeName: 'Perth → Queenstown', brief: 'Outback australiano, mar de Tasmania y aproximación curva RNP-AR por los Alpes del Sur.' },
          { routeName: 'Queenstown → Tahití', brief: 'Cruza la línea internacional de fecha rumbo al este en Polinesia y gana 24 horas.' },
          { routeName: 'Tahití → Isla de Pascua', brief: 'Briefing de punto de no retorno hacia Mataveri, la pista comercial más aislada del planeta.' },
          { routeName: 'Isla de Pascua → Ushuaia', brief: 'Llegada a Sudamérica en 54°50′S por el canal Beagle con rachas catabáticas patagónicas.' },
          { routeName: 'Ushuaia → Río de Janeiro', brief: 'Aterrizaje en los 1,323 m de Santos Dumont junto al Pan de Azúcar y el Cristo Redentor.' },
          { routeName: 'Río de Janeiro → Santa Elena', brief: 'Salida pesada desde Galeão por el Atlántico Sur hacia el acantilado volcánico y su cizalladura.' },
          { routeName: 'Santa Elena → Ciudad del Cabo', brief: 'Regreso al atardecer junto a Robben Island y Table Mountain cerrando el círculo austral.' },
        ],
      },
    },
    packagesTitle: 'Tres formas de volar la Vuelta al Mundo en 80 Días',
    packagesSubtitle:
      'Elige un programa dedicado de 10 etapas, condensa los grandes hitos en 120 minutos o vuela esta misma secuencia en tu programa de vuelo actual.',
    dedicated60Badge: 'Tour dedicado 10 etapas · 1 etapa / visita',
    dedicated90Badge: 'Tour insignia 10 etapas · 1–2 pilotos',
    dedicated90CoPilotNote: 'Comparte el asiento izquierdo entre 2 pilotos: ₪2,975 cada uno por 15 horas de cabina.',
    express120Badge: 'Exprés en 1 sesión · 120 min',
    express120Title: '80 Días Exprés · Gran Odisea (120 min)',
    express120Desc:
      '¿Poco tiempo? Encadena 4 o 5 etapas icónicas en una sola sesión de 2 horas con reposicionamiento inmediato entre continentes.',
    express120Cta: 'Reservar Exprés 120 min',
    startTourCta: 'Iniciar Vuelta al Mundo',
    existingTrackTitle: '¿Ya vuelas con un programa de 5 o 10 vuelos?',
    existingTrackDesc:
      'Puedes volar cualquiera de los dos hemisferios sin coste extra en los programas 10×60 y 10×90 (1 etapa por visita) o 2 etapas compactas por visita en 5×60 y 5×90.',
    fundraisingBadge: 'VUELO SOLIDARIO · RELEVO BENÉFICO',
    fundraisingTitle: 'Convierte la ruta de 80 días en una campaña solidaria',
    fundraisingSubtitle:
      'ONG, empresas y comunidades pueden usar las 10 etapas para patrocinar vuelos y emitir retos en directo desde la cabina.',
    fundraisingFormats: [
      {
        title: 'Relevo solidario de 10 etapas',
        tag: 'Empresas y patrocinadores',
        description:
          'Cada empresa o donante patrocina una de las 10 etapas, la vuela o la dona y aparece en el mapa de progreso.',
      },
      {
        title: 'Maratón en directo en simulador',
        tag: 'Emisión interactiva 24 h / 48 h',
        description:
          'Comandantes e invitados completan las 10 etapas en vivo mientras las donaciones activan tormentas y viento cruzado.',
      },
      {
        title: 'Regala una etapa solidaria',
        tag: 'Veteranos y jóvenes de 10+',
        description:
          'Los donantes financian una etapa de comandante por un día para veteranos heridos o jóvenes de 10+ con 2 acompañantes gratis.',
      },
    ],
    fundraisingComplianceNote:
      'Para recibos deducibles en Israel, las campañas se realizan en alianza directa con una ONG registrada (Artículo 46) para que los fondos lleguen directo a la entidad. Los vuelos son experiencias educativas de aviación.',
    fundraisingCta: 'Planificar campaña solidaria',
    fundraisingContactPrefill:
      'Hola SimDream, queremos organizar una campaña benéfica con la ruta La Vuelta al Mundo en 80 Días (Relevo 10 etapas / Maratón en vivo / Regala una etapa). Por favor envíennos el dossier de patrocinadores.',
  },
  de: {
    badge: 'FLAGGSCHIFF-EXPEDITION DES CHEFPILOTEN',
    title: 'In 80 Tagen um die Welt — Boeing 737 MAX 8',
    subtitle:
      'Zehn reichweitenechte Boeing-737-MAX-8-Etappen ostwärts um den Globus. Wählen Sie Phileas Foggs klassische Nordroute oder unsere Südhalbkugel-Expedition über Afrika, Ozeanien und Südamerika.',
    telemetryAircraft: '737 MAX 8 · 3,550 NM Reichweite',
    telemetryLegs: '10 Etappen · Ostkurs',
    telemetryDateLine: 'Datumsgrenze 180° · +1 Tag',
    legPrefix: 'Etappe',
    nmUnit: 'NM',
    totalLabel: 'Gesamtrunde',
    tags: {
      'date-line': 'Datumsgrenze 180°',
      'etops-180': 'ETOPS-180',
      'short-field': 'SFP 1,323 m',
      'rnp-ar': 'RNP-AR Tal',
      cat3: 'CAT III Autoland',
      classic: 'Schlüsseletappe',
    },
    hemispheres: {
      northern: {
        tabLabel: 'Nordhalbkugel · Jules-Verne-Klassiker',
        subtitle:
          'Folgen Sie Phileas Fogg ostwärts von London Heathrow zurück nach Heathrow — jede Etappe liegt im echten Reichweitenprofil der 737 MAX 8.',
        legs: [
          { routeName: 'London → Kairo', brief: 'Ostkurs ab Heathrow über Europa und das Mittelmeer ins Nildelta vor den Pyramiden.' },
          { routeName: 'Kairo → Mumbai', brief: 'Über Rotes und Arabisches Meer in Monsunwolken und den dichten Anflugverkehr von Mumbai.' },
          { routeName: 'Mumbai → Kalkutta', brief: 'Quer über den indischen Subkontinent in feuchten Dunst entlang des Hooghly-Flusses.' },
          { routeName: 'Kalkutta → Hongkong Kai Tak', brief: 'Legendärer IGS-13-Anflug mit der 47-Grad-Rechtskurve vor dem Schachbrett-Hügel.' },
          { routeName: 'Hongkong → Tokio Haneda', brief: 'Ostchinesisches Meer und Abendanflug über die Bucht von Tokio mit Blick auf den Fuji.' },
          { routeName: 'Tokio → Honolulu', brief: 'Pazifik-ETOPS-180-Etappe mit Midway als Ausweichplatz: ostwärts über 180° und einen Tag gewinnen.' },
          { routeName: 'Honolulu → San Francisco', brief: 'Vorbeiflug an der Golden Gate Bridge und enge Parallelanflüge auf die Bucht.' },
          { routeName: 'San Francisco → New York JFK', brief: 'Transkontinental im Jetstream über die Rockies bis zum berühmten Parkway Visual 13L.' },
          { routeName: 'New York → Cork, Irland', brief: 'Nordatlantik-ETOPS-180-Überquerung ostwärts mit kräftigem Rückenwind nach Irland.' },
          { routeName: 'Cork → London Heathrow', brief: 'Schlussspurt in den Londoner Nebel — schließen Sie die Wette mit einer CAT-III-Landung ab.' },
        ],
      },
      southern: {
        tabLabel: 'Südhalbkugel · Afrika & Südamerika',
        subtitle:
          'Ostwärts rund um die Südhalbkugel über Afrika, den Indischen Ozean, Neuseeland, den Südpazifik, Patagonien, Rio und St. Helena.',
        homeBaseNote:
          'Heimatbasis-Option Tel Aviv: Starten oder beenden Sie Ihr Süd-Logbuch mit einer Prolog-Etappe Tel Aviv (LLBG) → Nairobi (HKJK).',
        legs: [
          { routeName: 'Kapstadt → Kilimandscharo', brief: 'Steigflug am Tafelberg vorbei, Victoriafälle auf Kurs und Anflug am schneebedeckten Kilimandscharo.' },
          { routeName: 'Kilimandscharo → Mauritius', brief: 'Ostkurs über Sansibar und Madagaskar zum Korallenriff-Anflug im Passatwind.' },
          { routeName: 'Mauritius → Perth', brief: 'Königsetappe über den südlichen Indischen Ozean (ETOPS-180) mit Rückenwind der Roaring Forties.' },
          { routeName: 'Perth → Queenstown', brief: 'Australisches Outback, Tasmansee und gekrümmter RNP-AR-Anflug in Neuseelands Südalpen.' },
          { routeName: 'Queenstown → Tahiti', brief: 'Ostwärts über die 180°-Datumsgrenze nach Französisch-Polynesien — ein voller Tag Gewinn.' },
          { routeName: 'Tahiti → Osterinsel', brief: 'Point-of-No-Return-Briefing nach Mataveri, der abgelegensten Verkehrsbahn der Erde.' },
          { routeName: 'Osterinsel → Ushuaia', brief: 'Ankunft in Südamerika auf 54°50′S entlang des Beagle-Kanals in böigen Fallwinden.' },
          { routeName: 'Ushuaia → Rio de Janeiro', brief: 'Kurzbahnanflug auf 1,323 m in Santos Dumont direkt neben Zuckerhut und Christusstatue.' },
          { routeName: 'Rio de Janeiro → St. Helena', brief: 'Schwerer Start ab Galeão über den Südatlantik zur vulkanischen Klippenpiste mit berüchtigter Scherung.' },
          { routeName: 'St. Helena → Kapstadt', brief: 'Heimkehr im Abendlicht vorbei an Robben Island und dem Tafelberg zum 360°-Abschluss.' },
        ],
      },
    },
    packagesTitle: 'Drei Wege für „In 80 Tagen um die Welt“',
    packagesSubtitle:
      'Buchen Sie einen eigenen 10-Etappen-Weltreise-Track, fliegen Sie die Highlights kompakt in 120 Minuten oder nutzen Sie jeden bestehenden Flug-Track.',
    dedicated60Badge: 'Eigene 10-Etappen-Tour · 1 Etappe / Besuch',
    dedicated90Badge: 'Flaggschiff 10 Etappen · 1–2 Piloten',
    dedicated90CoPilotNote: 'Teilen Sie den Kapitänssitz zu zweit — ₪2,975 pro Person für 15 Stunden Cockpitzeit.',
    express120Badge: 'Express in 1 Sitzung · 120 Min.',
    express120Title: '80 Tage Express · Große Odyssee (120 Min.)',
    express120Desc:
      'Wenig Zeit? Fliegen Sie 4–5 Schlüsseletappen direkt hintereinander in einer zweistündigen Sitzung mit sofortigem Kontinentwechsel.',
    express120Cta: '120-Min.-Express buchen',
    startTourCta: 'Weltreise starten',
    existingTrackTitle: 'Sie fliegen bereits einen 5er- oder 10er-Track?',
    existingTrackDesc:
      'Beide Halbkugeln sind ohne Aufpreis in bestehenden 10×60- und 10×90-Tracks enthalten (1 Etappe pro Besuch) — oder 2 kompakte Etappen pro Besuch auf 5×60 und 5×90.',
    fundraisingBadge: 'FLUG FÜR DEN GUTEN ZWECK · SPENDENSTAFFEL',
    fundraisingTitle: 'Nutzen Sie die 80-Tage-Route für Ihre Spendenaktion',
    fundraisingSubtitle:
      'Gemeinnützige Organisationen, Unternehmen und Teams können die 10 Etappen für Patenschaften und Live-Cockpit-Challenges nutzen.',
    fundraisingFormats: [
      {
        title: '10-Etappen-Spendenstaffel',
        tag: 'Firmen- & Community-Paten',
        description:
          'Jedes Unternehmen oder jeder Förderer übernimmt eine Etappe, fliegt sie (oder verschenkt sie) und erscheint auf der Weltkarte.',
      },
      {
        title: 'Livestream-Simulator-Marathon',
        tag: '24- / 48-Stunden-Live-Event',
        description:
          'Kapitäne und Gäste fliegen alle 10 Etappen am Stück live, während Zuschauer per Spende Seitenwind und Wetterlagen auslösen.',
      },
      {
        title: 'Etappe verschenken',
        tag: 'Veteranen & Jugendliche ab 10+',
        description:
          'Spender ermöglichen verwundeten Veteranen oder Jugendlichen ab 10 Jahren eine Etappe am Steuer inklusive 2 Begleitplätzen.',
      },
    ],
    fundraisingComplianceNote:
      'Für steuerlich absetzbare Quittungen in Israel arbeiten Kampagnen direkt mit einer anerkannten gemeinnützigen Organisation (§ 46) zusammen, sodass Spenden direkt dorthin fließen. Simulatorflüge sind rein pädagogisch.',
    fundraisingCta: 'Spendenflug-Kampagne planen',
    fundraisingContactPrefill:
      'Hallo SimDream-Team, wir möchten eine Spendenaktion rund um „In 80 Tagen um die Welt“ planen (10-Etappen-Staffel / Live-Marathon / Etappe verschenken). Bitte senden Sie uns das Sponsorenpaket und freie Termine.',
  },
};
