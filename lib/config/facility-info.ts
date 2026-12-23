/**
 * Canonical Business & Facility Configuration for SimDream Israel
 * Synchronized with Google Business Profile (Place ID: ChIJAyYTsyJLHRURRrWPGuNnmn4)
 */

import { israelMinutesNow, israelTimeZoneLabel, israelToday, weekdayOf } from '@/lib/scheduler/israel-clock';

export interface DailyHoursWindow {
  readonly open: string;
  readonly close: string;
  readonly openMin: number;
  readonly closeMin: number;
}

export const FACILITY_INFO = {
  brandName: 'SimDream Flight Center',
  legalNameHe: 'מערכות הדמיה סימולטורים (ישראל) סיםדרים בע״מ',
  legalNameEn: 'Simulation Systems (Israel) Sim Dream LTD',
  companyRegistrationNumber: '516651031',
  primaryDomain: 'https://www.simdream.co.il',
  alternateDomain: 'https://simdream.aero',
  placeId: 'ChIJAyYTsyJLHRURRrWPGuNnmn4',
  googleMapsUrl: 'https://maps.app.goo.gl/DDvRhUhyPgnR8Pmc9',
  googleReviewsDirectUrl:
    'https://search.google.com/local/reviews?placeid=ChIJAyYTsyJLHRURRrWPGuNnmn4',
  googleDirectionsBaseUrl:
    'https://www.google.com/maps/dir/?api=1&destination=Gershon+Shatz+St+36,+Tel+Aviv-Yafo,+Israel&destination_place_id=ChIJAyYTsyJLHRURRrWPGuNnmn4',
  wazeNavigationUrl: 'https://waze.com/ul?ll=32.0687375,34.79071&navigate=yes',
  googleEmbedUrl:
    'https://www.google.com/maps?q=Gershon+Shatz+36,+Tel+Aviv-Yafo,+Israel&hl=en&z=16&output=embed',
  coordinates: {
    lat: 32.0687375,
    lng: 34.79071,
  },
  address: {
    streetEn: 'Gershon Shatz St 36',
    postalCode: '6701772',
    cityEn: 'Tel Aviv-Yafo, 6701772, Israel',
    neighborhoodEn: 'Montefiore Quarter (Near Yehudit Light Rail & HaShalom Train)',
    streetHe: 'גרשון ש"ץ 36',
    cityHe: 'תל אביב-יפו, 6701772',
  },
  contact: {
    phoneDisplay: '055-507-1307',
    phoneInternational: '+972-55-507-1307',
    phoneHref: 'tel:+972555071307',
    whatsappHref: 'https://wa.me/972555071307',
    email: 'desk@simdream.co.il',
    emailHref: 'mailto:desk@simdream.co.il',
  },
  social: {
    instagramUrl: 'https://www.instagram.com/simdream_israel/',
    facebookUrl: 'https://www.facebook.com/Sim-Dream-Israel-104268755679413',
    youtubeUrl: 'https://www.youtube.com/@SimDreamIsrael',
  },
  requirements: {
    minimumAgeYears: 10,
    adultSupervisionAgeRange: '10–15',
    minBookingCustomerAgeYears: 18,
    arriveEarlyMinutes: 5,
    lateThresholdMinutes: 10,
    maxJumpseatGuests: 2,
    advanceBookingRequired: true,
  },
  hours: {
    /**
     * Authoritative weekly operating schedule (Israel local time, Asia/Jerusalem).
     * Mirrors the simulator facility schedule across /contact, footer, JSON-LD, and scheduler.
     */
    sunThu: { open: '10:00', close: '22:00', openMin: 600, closeMin: 1320 },
    friday: { open: '09:00', close: '17:00', openMin: 540, closeMin: 1020 },
    saturday: { open: '19:00', close: '23:00', openMin: 1140, closeMin: 1380 },
    /** Default Sun–Thu weekday window kept for callers referencing the primary operating window. */
    daily: { open: '10:00', close: '22:00', openMin: 600, closeMin: 1320 },
  },
} as const;

/** Returns the facility operating hours window for a calendar weekday (0 = Sun ... 5 = Fri, 6 = Sat). */
export function getHoursForDayOfWeek(dayOfWeek: number): DailyHoursWindow {
  if (dayOfWeek === 5) return FACILITY_INFO.hours.friday;
  if (dayOfWeek === 6) return FACILITY_INFO.hours.saturday;
  return FACILITY_INFO.hours.sunThu;
}

export interface LiveFacilityStatus {
  isOpen: boolean;
  israelTimeFormatted: string;
  zoneAbbr?: 'IST' | 'IDT';
  currentDayRange: string;
  nextOpenTime?: string;
  statusHeadlineEn: string;
  statusSublineEn: string;
  statusHeadlineHe: string;
  statusSublineHe: string;
}

/**
 * Dynamically calculates whether SimDream Tel Aviv is currently OPEN or CLOSED
 * in Israel Standard/Daylight Time (Asia/Jerusalem) against the official schedule:
 * - Sun–Thu: 10:00 – 22:00
 * - Friday:  09:00 – 17:00
 * - Saturday: 19:00 – 23:00
 */
export function getLiveFacilityStatus(now: Date = new Date()): LiveFacilityStatus {
  try {
    const currentMin = israelMinutesNow(now);
    const hour = Math.floor(currentMin / 60);
    const minute = currentMin % 60;
    const israelTimeFormatted = `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`;
    const zoneAbbr = israelTimeZoneLabel(now);
    const todayDow = weekdayOf(israelToday(now));
    const todayHours = getHoursForDayOfWeek(todayDow);
    const tomorrowHours = getHoursForDayOfWeek((todayDow + 1) % 7);

    const { open: openLabel, close: closeLabel, openMin, closeMin } = todayHours;

    const isOpen = currentMin >= openMin && currentMin < closeMin;
    const currentDayRange = `${openLabel} – ${closeLabel}`;

    if (isOpen) {
      const remainingMin = closeMin - currentMin;
      const remHours = Math.floor(remainingMin / 60);
      const remMins = remainingMin % 60;
      const remTextEn = remHours > 0 ? `${remHours}h ${remMins}m` : `${remMins}m`;
      const remTextHe = remHours > 0 ? `${remHours} שע׳ ו-${remMins} דק׳` : `${remMins} דק׳`;

      return {
        isOpen: true,
        israelTimeFormatted,
        zoneAbbr,
        currentDayRange,
        statusHeadlineEn: `OPEN BY APPOINTMENT • Today ${currentDayRange}`,
        statusSublineEn: `Tel Aviv Time: ${israelTimeFormatted} ${zoneAbbr} • Advance booking required (Closes in ${remTextEn})`,
        statusHeadlineHe: `פתוח בתיאום מראש • היום ${currentDayRange}`,
        statusSublineHe: `שעון תל אביב: ${israelTimeFormatted} (נסגר בעוד ${remTextHe})`,
      };
    }

    const opensTomorrow = currentMin >= closeMin;
    const nextOpenTime = opensTomorrow ? tomorrowHours.open : openLabel;
    const nextOpenEn = opensTomorrow ? `Tomorrow at ${nextOpenTime}` : `Today at ${nextOpenTime}`;
    const nextOpenHe = opensTomorrow ? `מחר ב-${nextOpenTime}` : `היום ב-${nextOpenTime}`;

    return {
      isOpen: false,
      israelTimeFormatted,
      zoneAbbr,
      currentDayRange,
      nextOpenTime,
      statusHeadlineEn: `CLOSED • Opens ${nextOpenEn}`,
      statusSublineEn: `Tel Aviv Time: ${israelTimeFormatted} ${zoneAbbr} • Advance Booking Open 24/7`,
      statusHeadlineHe: `סגור כעת • נפתח ${nextOpenHe}`,
      statusSublineHe: `שעון תל אביב: ${israelTimeFormatted} • הזמנה אונליין פתוחה 24/7`,
    };
  } catch {
    return {
      isOpen: true,
      israelTimeFormatted: '12:00',
      zoneAbbr: 'IST',
      currentDayRange: '10:00 – 22:00',
      statusHeadlineEn: 'OPEN BY APPOINTMENT • Sun–Thu 10:00–22:00',
      statusSublineEn: 'Sun–Thu 10:00–22:00 · Fri 09:00–17:00 · Sat 19:00–23:00',
      statusHeadlineHe: 'פתוח ופעיל • בתיאום והזמנה מראש',
      statusSublineHe: 'א׳–ה׳ 10:00–22:00 · שישי 09:00–17:00 · שבת 19:00–23:00',
    };
  }
}

export function formatFacilityStatusHeadline(liveStatus: LiveFacilityStatus, language: string): string {
  switch (language) {
    case 'he':
      return liveStatus.statusHeadlineHe;
    case 'ru':
      return liveStatus.isOpen
        ? `ОТКРЫТО ПО ЗАПИСИ · Сегодня ${liveStatus.currentDayRange}`
        : `СЕЙЧАС ЗАКРЫТО · Откроемся в ${liveStatus.nextOpenTime ?? FACILITY_INFO.hours.sunThu.open}`;
    case 'fr':
      return liveStatus.isOpen ? 'OUVERT • Sur réservation préalable' : 'FERMÉ • Réservation en ligne 24/7';
    case 'ar':
      return liveStatus.isOpen ? 'مفتوح ويعمل • بالحجز المسبق' : 'مغلق حالياً • الحجز الإلكتروني متاح 24/7';
    case 'es':
      return liveStatus.isOpen ? 'ABIERTO • Con reserva previa' : 'CERRADO • Reservas en línea 24/7';
    case 'de':
      return liveStatus.isOpen ? 'GEÖFFNET • Mit vorheriger Buchung' : 'GESCHLOSSEN • Online-Buchung 24/7';
    default:
      return liveStatus.statusHeadlineEn;
  }
}

export function formatFacilityStatusSubline(liveStatus: LiveFacilityStatus, language: string): string {
  const tz = liveStatus.zoneAbbr ?? 'IST';
  switch (language) {
    case 'he':
      return liveStatus.statusSublineHe;
    case 'ru':
      return `В Тель-Авиве ${liveStatus.israelTimeFormatted} (${tz}) · онлайн-запись круглосуточно`;
    case 'fr':
      return `Heure de Tel-Aviv : ${liveStatus.israelTimeFormatted} ${tz} • Réservation en ligne 24/7`;
    case 'ar':
      return `توقيت تل أبيب: ${liveStatus.israelTimeFormatted} ${tz} • الحجز الإلكتروني متاح 24/7`;
    case 'es':
      return `Hora de Tel Aviv: ${liveStatus.israelTimeFormatted} ${tz} • Reservas en línea 24/7`;
    case 'de':
      return `Ortszeit Tel Aviv: ${liveStatus.israelTimeFormatted} ${tz} • Online-Buchung 24/7`;
    default:
      return liveStatus.statusSublineEn;
  }
}

export interface RouteOriginPreset {
  id: string;
  labelEn: string;
  labelHe: string;
  query: string;
  lat: number;
  lng: number;
  transitStepsEn: string;
  transitStepsHe: string;
  drivingStepsEn: string;
  drivingStepsHe: string;
  walkingMinutes?: number;
  transitMinutes: number;
  drivingMinutes: number;
  distanceKm: number;
}

/**
 * Dynamic Google Maps Route Presets & Algorithmic Haversine/Transit Estimator
 * for arriving at Gershon Shatz St 36, Tel Aviv-Yafo
 */
export const ROUTE_ORIGIN_PRESETS: RouteOriginPreset[] = [
  {
    id: 'yehudit-lrt',
    labelEn: 'Yehudit Light Rail Station (Red Line)',
    labelHe: 'תחנת הרכבת הקלה יהודית (הקו האדום)',
    query: 'Yehudit Station, Tel Aviv-Yafo',
    lat: 32.0702,
    lng: 34.7891,
    walkingMinutes: 4,
    transitMinutes: 4,
    drivingMinutes: 2,
    distanceKm: 0.35,
    transitStepsEn:
      'Exit Yehudit underground station (Red Line) toward Yitzhak Sadeh / HaMasger → Walk southeast along Montefiore streets to 36 Gershon Shatz St (~350m, 4-min walk).',
    transitStepsHe:
      'צאו מתחנת הרכבת הקלה "יהודית" (הקו האדום) לכיוון המסגר / יצחק שדה ← הליכה קצרה של כ-350 מטר (4 דקות) לתוך שכונת מונטיפיורי עד רחוב גרשון ש"ץ 36.',
    drivingStepsEn:
      'From Begin Rd / Yehudit Blvd turn onto Yitzhak Sadeh St → Turn onto Gershon Shatz St and continue to No. 36. Paid municipal street parking (Blue & White curb via Pango/Cello) or nearby private paid lots available.',
    drivingStepsHe:
      'מדרך בגין פנו לרחוב יצחק שדה ← כניסה לרחוב גרשון ש"ץ 36. חניה בכחול-לבן ברחוב או בחניונים פרטיים בתשלום בסביבה.',
  },
  {
    id: 'hashalom-train',
    labelEn: 'Tel Aviv HaShalom Train Station (Israel Railways)',
    labelHe: 'תחנת רכבת השלום תל אביב (רכבת ישראל)',
    query: 'Tel Aviv HaShalom Railway Station',
    lat: 32.0734,
    lng: 34.7932,
    walkingMinutes: 9,
    transitMinutes: 6,
    drivingMinutes: 4,
    distanceKm: 0.75,
    transitStepsEn:
      'Exit HaShalom Train Station (Azrieli) west toward Begin Rd → Walk 8–10 minutes south via Derech Menachem Begin & Yitzhak Sadeh St (or walk to Sha’ul HaMelekh Station and ride 1 stop south on the Red Line Light Rail to Yehudit Station) → Arrive at 36 Gershon Shatz St.',
    transitStepsHe:
      'צאו מתחנת רכבת השלום (עזריאלי) מערבה לכיוון דרך בגין ← הליכה נוחה של 8–10 דקות דרומה דרך יצחק שדה עד גרשון ש"ץ 36 (או הליכה קצרה צפונה לתחנת "שאול המלך" ותחנה אחת בקו האדום עד "יהודית").',
    drivingStepsEn:
      'Head south on Derech Menachem Begin from Azrieli Junction → Turn left onto Yitzhak Sadeh St → Turn onto Gershon Shatz St and continue to No. 36.',
    drivingStepsHe:
      'מצומת עזריאלי סעו דרומה על דרך מנחם בגין ← פנו שמאלה לרחוב יצחק שדה ← כניסה לרחוב גרשון ש"ץ 36.',
  },
  {
    id: 'ben-gurion-llbg',
    labelEn: 'Ben Gurion Airport (TLV / LLBG)',
    labelHe: 'נמל התעופה בן גוריון (נתב״ג)',
    query: 'Ben Gurion Airport, Israel',
    lat: 32.0055,
    lng: 34.8854,
    transitMinutes: 22,
    drivingMinutes: 18,
    distanceKm: 14.5,
    transitStepsEn:
      'Take Israel Railways from Ben Gurion Airport Station directly to Tel Aviv HaShalom Station (12-min train ride) → Walk 9 minutes via Yitzhak Sadeh St to 36 Gershon Shatz St.',
    transitStepsHe:
      'קחו רכבת ישירה מתחנת נתב״ג לתחנת תל אביב השלום (12 דקות נסיעה) ← משם 9 דקות הליכה דרך רחוב יצחק שדה אל גרשון ש"ץ 36.',
    drivingStepsEn:
      'Take Route 1 West (Tel Aviv Highway) to Ayalon North (Route 20) → Exit at La Guardia / HaShalom toward Yitzhak Sadeh St → Turn onto Gershon Shatz St and continue to No. 36. Paid street parking or private parking lots nearby.',
    drivingStepsHe:
      'צאו מכביש 1 מערב לאיילון צפון (כביש 20) ← צאו במחלף לה גווארדיה / השלום לכיוון רחוב יצחק שדה ← פנו לגרשון ש"ץ 36. חניה בכחול-לבן או בחניונים פרטיים בתשלום.',
  },
  {
    id: 'herzliya-north',
    labelEn: 'Herzliya / North Tel Aviv',
    labelHe: 'הרצליה / צפון תל אביב',
    query: 'Herzliya, Israel',
    lat: 32.1624,
    lng: 34.8447,
    transitMinutes: 24,
    drivingMinutes: 20,
    distanceKm: 12.8,
    transitStepsEn:
      'Take Israel Railways south from Herzliya or Tel Aviv University Station to Tel Aviv HaShalom Station → 9-minute walk southwest via Derech Menachem Begin and Yitzhak Sadeh St to 36 Gershon Shatz St.',
    transitStepsHe:
      'קחו רכבת ישראל דרומה מהרצליה או מתחנת תל אביב אוניברסיטה אל תחנת תל אביב השלום ← 9 דקות הליכה דרך דרך מנחם בגין ורחוב יצחק שדה עד גרשון ש"ץ 36.',
    drivingStepsEn:
      'Take Ayalon South (Route 20) → Exit at HaShalom → Continue to Yitzhak Sadeh St and turn onto Gershon Shatz St to No. 36.',
    drivingStepsHe:
      'סעו באיילון דרום (כביש 20) ← צאו במחלף השלום ← המשיכו לרחוב יצחק שדה ופנו לגרשון ש"ץ 36.',
  },
  {
    id: 'rishon-south',
    labelEn: 'Rishon LeZion / Bat Yam / South',
    labelHe: 'ראשון לציון / בת ים / דרום',
    query: 'Rishon LeZion, Israel',
    lat: 31.973,
    lng: 34.7925,
    transitMinutes: 26,
    drivingMinutes: 19,
    distanceKm: 11.4,
    transitStepsEn:
      'From Bat Yam, ride the Red Line Light Rail directly to Yehudit Station (4-minute walk to 36 Gershon Shatz St); from Rishon LeZion, take Israel Railways to Tel Aviv HaShalom Station (9-minute walk).',
    transitStepsHe:
      'מבת ים — בקו האדום של הרכבת הקלה ישירות עד תחנת "יהודית" (4 דקות הליכה אל גרשון ש"ץ 36); מראשון לציון ומהדרום — ברכבת ישראל עד תחנת תל אביב השלום (9 דקות הליכה).',
    drivingStepsEn:
      'Take Ayalon North (Route 20) → Exit at La Guardia / Yitzhak Sadeh St → Turn onto Gershon Shatz St and continue to No. 36.',
    drivingStepsHe:
      'סעו באיילון צפון (כביש 20) ← צאו במחלף לה גווארדיה / יצחק שדה ← פנו לרחוב גרשון ש"ץ 36.',
  },
];
