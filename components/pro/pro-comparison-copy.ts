import type { LocalizedRecord } from '@/lib/i18n/translations';

interface ProComparisonRow {
  dimension: string;
  experience: string;
  pro: string;
}

export interface ProComparisonCopy {
  badge: string;
  title: string;
  subtitle: string;
  dimensionHeader: string;
  experienceHeader: string;
  proHeader: string;
  rows: readonly ProComparisonRow[];
  onSiteUpgradeNote: string;
  proTracksCta: string;
  experiencesCta: string;
}

/**
 * Side-by-side operational distinction between Regular Experience Flights and PRO Training
 * sessions across all 7 locales. Price tokens (`{experienceRange}`, `{proRange}`,
 * `{trackHourlyRate}`) are filled from the package & track registries at render time.
 */
export const PRO_COMPARISON_COPY: LocalizedRecord<ProComparisonCopy> = {
  en: {
    badge: 'EXPERIENCE VS. PRO',
    title: 'Same Boeing 737 MAX — Different Cockpit Operation',
    subtitle:
      'You are not paying more for the hardware. PRO pricing reflects the senior instructor workload, live IOS approach resets, custom airline profiles, and right-seat crew setup.',
    dimensionHeader: 'Operational Area',
    experienceHeader: 'Experience Flight ({experienceRange})',
    proHeader: 'PRO Training ({proRange})',
    rows: [
      {
        dimension: 'Primary goal',
        experience: 'Memorable guided flight for beginners, enthusiasts, gifts, and families.',
        pro: 'Procedural proficiency, IFR currency practice, and airline simulator screening prep.',
      },
      {
        dimension: 'Instructor role',
        experience: 'Guide managing radios, FMC, autopilot, and workload so you enjoy flying smoothly.',
        pro: 'Senior licensed pilot instructor acting as Pilot Monitoring (PM) and examiner with SOP tolerances.',
      },
      {
        dimension: 'Weather & IFR',
        experience: 'Guided dramatic clouds and crosswind landings with Flight Director assistance.',
        pro: 'Published charts (SID/STAR, ILS, RNAV, RNP-AR), holds, Raw Data (FD OFF), V1 cuts, and QRH flows.',
      },
      {
        dimension: 'IOS station control',
        experience: 'Continuous point-to-point scenic route flow.',
        pro: 'Calibrated system failures, live position freezes, and instant approach resets for rapid repetition.',
      },
      {
        dimension: 'Right seat & output',
        experience: '1-on-1 guided flight with up to 2 free jumpseat guests and an informal recap.',
        pro: 'Two-pilot MCC rotation (PF/PM) or external licensed flight instructor, plus a structured debrief.',
      },
    ],
    onSiteUpgradeNote:
      'Booked a Regular Experience Flight and want procedural IFR or assessment prep? You can upgrade on site for the package price difference (subject to PRO instructor availability), or lower your rate to {trackHourlyRate}/hr with a PRO multi-session track.',
    proTracksCta: 'View PRO Tracks',
    experiencesCta: 'Browse Experience Flights',
  },
  he: {
    badge: 'טיסת חוויה מול PRO',
    title: 'אותו בואינג 737 MAX — תפעול קוקפיט שונה לחלוטין',
    subtitle:
      'ההבדל במחיר אינו על המטוס עצמו אלא על דרגת ההדרכה, עבודת עמדת ה-IOS, איפוסי גישה חוזרים, פרופילי מיון מותאמים והרכב הצוות במושב ימין.',
    dimensionHeader: 'תחום תפעולי',
    experienceHeader: 'טיסת חוויה ({experienceRange})',
    proHeader: 'אימון PRO ({proRange})',
    rows: [
      {
        dimension: 'מטרת המפגש',
        experience: 'חוויית הטסה מודרכת ומהנה למתחילים, לחובבי תעופה, למתנות ולמשפחות.',
        pro: 'אימון נהלים, שמירת כשירות IFR והכנה ממוקדת למיוני סימולטור בחברות תעופה.',
      },
      {
        dimension: 'תפקיד המדריך',
        experience: 'מלווה שמנהל את הקשר, ה-FMC, הטייס האוטומטי והעומס כדי שתיהנו מההטסה.',
        pro: 'מדריך טיסה בכיר הפועל כ-PM ובוחן — כולל קריאות SOP, טולרנסים ומשוב מקצועי.',
      },
      {
        dimension: 'מזג אוויר ו-IFR',
        experience: 'טיסה מודרכת בתוך ענני סערה ורוחות צד עם הנחיית Flight Director.',
        pro: 'דפיות רשמיות (SID/STAR, ILS, RNAV, RNP-AR), המתנות, Raw Data (ללא FD), תקלות V1 ו-QRH.',
      },
      {
        dimension: 'שליטה מעמדת IOS',
        experience: 'זרימת מסלול רציפה בין שדות תעופה ונופים.',
        pro: 'תקלות מכוילות, הקפאות מיקום ואיפוסי גישה מידיים לחזרות מרובות בשעה.',
      },
      {
        dimension: 'מושב ימין ותוצר',
        experience: 'הטסה 1-על-1 עם עד 2 מלווים חינם במושבי המשקיפים וסיכום אישי.',
        pro: 'עבודת צוות MCC לשני טייסים (PF/PM) או מדריך אישי מוסמך, ותחקיר ביצועים מובנה.',
      },
    ],
    onSiteUpgradeNote:
      'הזמנתם טיסת חוויה ומעוניינים באימון IFR או הכנה למיון? ניתן לשדרג במקום בתוספת הפרש המחיר בלבד (בכפוף לזמינות מדריך PRO), או להוזיל את העלות ל-{trackHourlyRate} לשעה במסלולי ה-PRO.',
    proTracksCta: 'למסלולי PRO',
    experiencesCta: 'לטיסות החוויה',
  },
  ru: {
    badge: 'ОБЫЧНЫЙ ПОЛЁТ И PRO',
    title: 'Тот же Boeing 737 MAX — другой формат работы в кабине',
    subtitle:
      'Разница в цене связана не с самим тренажёром, а с уровнем инструктора, активной работой за пультом IOS, сбросами на глиссаду, профилями отбора и конфигурацией правого кресла.',
    dimensionHeader: 'Критерий',
    experienceHeader: 'Обычный полёт ({experienceRange})',
    proHeader: 'Тренировка PRO ({proRange})',
    rows: [
      {
        dimension: 'Главная цель',
        experience: 'Яркий ознакомительный полёт для новичков, любителей авиации, подарков и семей.',
        pro: 'Отработка процедур IFR, поддержание навыков и подготовка к тренажёрному отбору в авиакомпании.',
      },
      {
        dimension: 'Роль инструктора',
        experience: 'Наставник берёт на себя радиообмен, FMC и автопилот, чтобы полёт шёл легко и приятно.',
        pro: 'Старший лицензированный пилот-инструктор в роли PM и экзаменатора с контролем допусков SOP.',
      },
      {
        dimension: 'Погода и IFR',
        experience: 'Эффектные заходы в облаках и при боковом ветре с подсказками Flight Director.',
        pro: 'Опубликованные схемы (SID/STAR, ILS, RNAV, RNP-AR), зоны ожидания, Raw Data (FD OFF), V1 и QRH.',
      },
      {
        dimension: 'Пульт инструктора IOS',
        experience: 'Плавный маршрутный полёт без технических пауз.',
        pro: 'Заданные отказы систем, паузы (Freeze) и мгновенный возврат на заход для повторений.',
      },
      {
        dimension: 'Правое кресло и итог',
        experience: 'Полёт 1 на 1, до 2 гостей бесплатно на креслах наблюдателей и дружеский разбор.',
        pro: 'Экипаж из двух пилотов (MCC: PF/PM) либо ваш внешний инструктор и подробный разбор показателей.',
      },
    ],
    onSiteUpgradeNote:
      'Забронировали обычный полёт, но нужна отработка IFR или отбора? Можно перейти на PRO на месте с доплатой разницы в цене (при наличии инструктора PRO) или снизить стоимость до {trackHourlyRate}/ч в сериях PRO.',
    proTracksCta: 'Смотреть серии PRO',
    experiencesCta: 'Ознакомительные полёты',
  },
  fr: {
    badge: 'LOISIR VS PRO',
    title: 'Même Boeing 737 MAX — une exploitation cockpit différente',
    subtitle:
      'L’écart tarifaire ne porte pas sur la machine : il reflète le niveau d’instruction, la gestion active du poste IOS, les repositionnements rapides, les profils compagnie et l’accès équipage.',
    dimensionHeader: 'Domaine opérationnel',
    experienceHeader: 'Vol Loisir ({experienceRange})',
    proHeader: 'Entraînement PRO ({proRange})',
    rows: [
      {
        dimension: 'Objectif principal',
        experience: 'Expérience de vol guidée et mémorable pour débutants, passionnés, cadeaux et familles.',
        pro: 'Maîtrise procédurale, entraînement IFR et préparation aux sélections simulateur de compagnies.',
      },
      {
        dimension: 'Rôle de l’instructeur',
        experience: 'Accompagnateur qui gère radios, FMC et charge de travail pour un vol fluide.',
        pro: 'Pilote instructeur senior agissant comme Pilot Monitoring (PM) et évaluateur selon les tolérances SOP.',
      },
      {
        dimension: 'Météo et IFR',
        experience: 'Approches guidées dans les nuages et par vent de travers avec le directeur de vol.',
        pro: 'Cartes publiées (SID/STAR, ILS, RNAV, RNP-AR), attentes, Raw Data (FD OFF), pannes V1 et QRH.',
      },
      {
        dimension: 'Station instructeur IOS',
        experience: 'Vol continu d’un aéroport à l’autre.',
        pro: 'Pannes calibrées, gels de position et réinitialisations instantanées d’approche pour enchaîner les essais.',
      },
      {
        dimension: 'Place droite et bilan',
        experience: 'Vol guidé 1-à-1 avec jusqu’à 2 invités gratuits en jumpseat et échange convivial.',
        pro: 'Rotation MCC à deux pilotes (PF/PM) ou instructeur externe agréé, avec débriefing structuré.',
      },
    ],
    onSiteUpgradeNote:
      'Vous avez réservé un Vol Loisir et souhaitez travailler l’IFR ou une sélection ? Un surclassement sur place est possible en réglant la différence tarifaire (selon disponibilité d’un instructeur PRO), ou profitez de {trackHourlyRate}/h avec nos parcours PRO.',
    proTracksCta: 'Voir les parcours PRO',
    experiencesCta: 'Voir les vols loisir',
  },
  ar: {
    badge: 'الرحلة العادية مقابل PRO',
    title: 'نفس طائرة Boeing 737 MAX — تشغيل مختلف بالكامل داخل القمرة',
    subtitle:
      'الفارق في السعر ليس على جهاز المحاكاة نفسه، بل يعكس مستوى المدرب، والعمل المباشر على محطة IOS، وإعادة ضبط الاقترابات، وملفات اختبارات الطيران، وتهيئة المقعد الأيمن للطاقم.',
    dimensionHeader: 'المجال التشغيلي',
    experienceHeader: 'رحلة التجربة ({experienceRange})',
    proHeader: 'تدريب PRO ({proRange})',
    rows: [
      {
        dimension: 'الهدف الأساسي',
        experience: 'تجربة طيران موجّهة وممتعة للمبتدئين والهواة والهدايا والعائلات.',
        pro: 'إتقان الإجراءات والتدريب على الطيران الآلي IFR والتحضير لتقييمات شركات الطيران.',
      },
      {
        dimension: 'دور المدرب',
        experience: 'مرشد يدير الاتصالات وFMC والطيار الآلي لتستمتع بالقيادة بسلاسة.',
        pro: 'طيار مدرب متمرس يعمل بصفة Pilot Monitoring (PM) ومُقيِّم وفق معايير SOP.',
      },
      {
        dimension: 'الطقس والطيران الآلي IFR',
        experience: 'هبوط موجّه وسط السحب والرياح الجانبية بمساعدة موجه الطيران Flight Director.',
        pro: 'خرائط منشورة (SID/STAR وILS وRNAV وRNP-AR) والانتظار وRaw Data (FD OFF) وأعطال V1 وقوائم QRH.',
      },
      {
        dimension: 'التحكم عبر محطة IOS',
        experience: 'مسار طيران متواصل بين المطارات والمشاهد.',
        pro: 'أعطال معايرة، وتجميد فوري للموقع، وإعادة ضبط سريعة للاقتراب لتكرار التمارين.',
      },
      {
        dimension: 'المقعد الأيمن والتقييم',
        experience: 'قيادة فردية مع حتى ضيفين مجاناً في مقاعد المراقبة وملخص ودي.',
        pro: 'تدريب طاقم ثنائي MCC (PF/PM) أو إحضار مدرب طيران مرخص خارجي، مع تقييم أداء منظم.',
      },
    ],
    onSiteUpgradeNote:
      'هل حجزت رحلة عادية وترغب في تدريب IFR أو تحضير لمقابلة طيران؟ يمكنك الترقية في الموقع بدفع فرق السعر فقط (رهناً بتوفر مدرب PRO)، أو خفض التكلفة إلى {trackHourlyRate} في الساعة عبر مسارات PRO.',
    proTracksCta: 'استعراض مسارات PRO',
    experiencesCta: 'استعراض رحلات التجربة',
  },
  es: {
    badge: 'EXPERIENCIA VS. PRO',
    title: 'El mismo Boeing 737 MAX — otra operación en cabina',
    subtitle:
      'No pagas más por el simulador: el formato PRO cubre la carga de un instructor sénior, reinicios rápidos desde la estación IOS, perfiles de aerolínea y configuración de tripulación.',
    dimensionHeader: 'Área operativa',
    experienceHeader: 'Vuelo de Experiencia ({experienceRange})',
    proHeader: 'Entrenamiento PRO ({proRange})',
    rows: [
      {
        dimension: 'Objetivo principal',
        experience: 'Experiencia guiada y memorable para principiantes, aficionados, regalos y familias.',
        pro: 'Dominio de procedimientos, práctica IFR y preparación de evaluaciones de aerolínea.',
      },
      {
        dimension: 'Rol del instructor',
        experience: 'Guía que gestiona radios, FMC y carga de cabina para que disfrutes volando.',
        pro: 'Piloto instructor sénior actuando como Pilot Monitoring (PM) y evaluador bajo tolerancias SOP.',
      },
      {
        dimension: 'Clima e IFR',
        experience: 'Aproximaciones guiadas entre nubes y viento cruzado con ayuda del Flight Director.',
        pro: 'Cartas publicadas (SID/STAR, ILS, RNAV, RNP-AR), esperas, Raw Data (FD OFF), fallos en V1 y QRH.',
      },
      {
        dimension: 'Control estación IOS',
        experience: 'Ruta escénica continua de punto a punto.',
        pro: 'Fallos calibrados, congelaciones de posición y reinicios inmediatos de aproximación para repetir.',
      },
      {
        dimension: 'Asiento derecho y cierre',
        experience: 'Vuelo guiado 1-a-1 con hasta 2 acompañantes gratis en jumpseat y cierre cercano.',
        pro: 'Rotación MCC de dos pilotos (PF/PM) o instructor externo con licencia, más debriefing estructurado.',
      },
    ],
    onSiteUpgradeNote:
      '¿Reservaste un Vuelo de Experiencia y buscas práctica IFR o preparación de entrevista? Puedes actualizar en el centro abonando la diferencia entre paquetes (según disponibilidad de instructor PRO), o bajar el coste a {trackHourlyRate}/h con un programa PRO.',
    proTracksCta: 'Ver programas PRO',
    experiencesCta: 'Ver vuelos de experiencia',
  },
  de: {
    badge: 'ERLEBNISFLUG VS. PRO',
    title: 'Dieselbe Boeing 737 MAX — ein anderer Cockpit-Betrieb',
    subtitle:
      'Der Preisunterschied gilt nicht der Hardware, sondern der Instruktor-Stufe, der aktiven IOS-Steuerung mit Anflug-Resets, Airline-Profilen und der Besatzungs-Konfiguration.',
    dimensionHeader: 'Betriebsbereich',
    experienceHeader: 'Erlebnisflug ({experienceRange})',
    proHeader: 'PRO-Training ({proRange})',
    rows: [
      {
        dimension: 'Hauptziel',
        experience: 'Begleitetes Flugerlebnis für Einsteiger, Luftfahrtfans, Geschenke und Familien.',
        pro: 'Verfahrenssicherheit, IFR-Praxis und gezielte Vorbereitung auf Airline-Simulator-Checks.',
      },
      {
        dimension: 'Rolle des Instruktors',
        experience: 'Begleiter, der Funk, FMC und Arbeitslast übernimmt, damit Sie das Fliegen genießen.',
        pro: 'Erfahrener lizenzierter Piloten-Instruktor als Pilot Monitoring (PM) und Prüfer nach SOP-Toleranzen.',
      },
      {
        dimension: 'Wetter & IFR',
        experience: 'Begleitete Wolken- und Seitenwind-Landungen mit Flight-Director-Unterstützung.',
        pro: 'Veröffentlichte Karten (SID/STAR, ILS, RNAV, RNP-AR), Holdings, Raw Data (FD OFF), V1-Ausfall und QRH.',
      },
      {
        dimension: 'IOS-Steuerung',
        experience: 'Fortlaufender Streckenflug ohne Trainingsunterbrechung.',
        pro: 'Kalibrierte Systemausfälle, Positions-Freezes und sofortige Anflug-Resets für hohe Wiederholungszahl.',
      },
      {
        dimension: 'Rechter Sitz & Auswertung',
        experience: '1-zu-1-Flug mit bis zu 2 kostenlosen Jumpseat-Gästen und persönlichem Abschluss.',
        pro: 'Zweipiloten-MCC-Rotation (PF/PM) oder externer lizenzierter Fluglehrer sowie strukturiertes Debriefing.',
      },
    ],
    onSiteUpgradeNote:
      'Sie haben einen Erlebnisflug gebucht, möchten aber IFR-Verfahren oder ein Assessment trainieren? Vor Ort ist ein Upgrade gegen Zahlung der Paketdifferenz möglich (nach Verfügbarkeit eines PRO-Instruktors) — oder Sie nutzen PRO-Pakete ab {trackHourlyRate}/Std.',
    proTracksCta: 'PRO-Pakete ansehen',
    experiencesCta: 'Erlebnisflüge ansehen',
  },
};
