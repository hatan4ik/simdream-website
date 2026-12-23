import { SEO_REGISTRY_FACTS as F, type LocaleSeoDictionary } from './types';

const COMMON_DE_KEYWORDS = [
  'SimDream',
  'Sim Dream',
  'Sim Dream Israel',
  'Boeing 737 MAX Flugsimulator Tel Aviv',
  'Flugsimulator Israel',
  'Gershon Shatz 36 Tel Aviv',
];

export const SEO_COPY_DE: LocaleSeoDictionary = {
  home: {
    title: 'SimDream Israel | Pilot für einen Tag — Boeing 737 MAX Tel Aviv',
    description:
      `Werden Sie Pilot für einen Tag im 1:1 Boeing 737 MAX Flugsimulator mit 3DoF-Bewegung in ${F.streetEn}, Tel Aviv. 1:1-Begleitung durch einen aktiven Kapitän, So–Do ${F.sunThuRange}, Fr ${F.fridayRange}, Sa ${F.saturdayRange}, ohne Vorkenntnisse und bis zu ${F.maxGuests} Gäste gratis.`,
    keywords: [
      ...COMMON_DE_KEYWORDS,
      'Pilot für einen Tag Tel Aviv',
      'beste Attraktion Tel Aviv',
      'Flugsimulator Geschenk Israel',
      'Boeing 737 Cockpit Tel Aviv',
    ],
  },
  book: {
    title: 'Boeing 737 MAX Flugsimulator online buchen | SimDream Tel Aviv',
    description:
      `Sofortige Online-Buchung bei SimDream Tel Aviv (${F.streetEn}). Wählen Sie ${F.discovery30Min}, ${F.promo45Min}, ${F.captain60Min}, ${F.ultimate90Min} oder ${F.grand120Min} Minuten, buchen Sie Welt-Flughäfen hinzu und erhalten Sie sofortige Bestätigung.`,
    keywords: [
      ...COMMON_DE_KEYWORDS,
      'Flugsimulator buchen Tel Aviv',
      'Flugsimulator Preise Israel',
    ],
  },
  experiences: {
    title: 'Pilot für einen Tag — Flugsimulator-Pakete & Preise | SimDream Tel Aviv',
    description:
      `Vergleichen Sie Boeing 737 MAX Flugsimulator-Pakete zu über 24.000 Flughäfen ohne Reisepass: Schnupperflug ${F.discovery30Min} Min. (${F.discovery30Price}), Tages-Special ${F.promo45Min} Min. (${F.promo45Price}), Kapitänsflug ${F.captain60Min} Min. (${F.captain60Price}), Challenge ${F.ultimate90Min} Min. (${F.ultimate90Price}) und ${F.grand120Min} Min. (${F.grand120Price}).`,
    keywords: [
      ...COMMON_DE_KEYWORDS,
      'Pilot für einen Tag Israel',
      'Flugsimulator Pakete Tel Aviv',
      'Boeing 737 Erlebnis Preise',
    ],
  },
  subscriptions: {
    title: 'Boeing 737 MAX Flugprogramme (5 & 10 Sitzungen) | SimDream Tel Aviv',
    description:
      'Entwickeln Sie Sicherheit und Cockpit-Routine in 5 oder 10 Sitzungen mit einem aktiven Airline-Kapitän in Tel Aviv. Einmalzahlung, flexible Terminwahl und 20–30 % Ersparnis gegenüber Einzelflügen.',
    keywords: [
      ...COMMON_DE_KEYWORDS,
      'Flugsimulator Abo Tel Aviv',
      'Boeing 737 Trainingsserie',
    ],
  },
  offers: {
    title: 'Top-Angebote & Buchung am selben Tag | SimDream Tel Aviv',
    description:
      `Klare Konditionen im Flugsimulator bei SimDream Tel Aviv: ${F.promo45Min}-Minuten-Tages-Special für ${F.promo45Price}, bis zu ${F.birthdayMaxPercent} % Geburtstagsrabatt (${F.birthday60Percent} % bei 60 Min.), 20–30 % Ersparnis bei Flugprogrammen und sofortige Geschenkkarten.`,
    keywords: [
      ...COMMON_DE_KEYWORDS,
      'Geburtstagsrabatt Flugsimulator Tel Aviv',
      'Angebote SimDream Israel',
    ],
  },
  crewClub: {
    title: 'SimDream Crew Club | Flight Points, Crew-Ränge & Empfehlungen | Tel Aviv',
    description:
      'Der SimDream Crew Club in Tel Aviv: Sammeln Sie unbefristete Flight Points (₪1 = 1 Punkt, Einlösung 10 Pkt. = ₪1 oder gestaffelte Flug- und Paketgutscheine), erreichen Sie 4 Crew-Ränge mit 2×-Bonus innerhalb von 90 Tagen und empfehlen Sie Freunde (₪50 Promo-Code für Freunde, ₪100 Geschenkkarte für Sie).',
    keywords: [
      ...COMMON_DE_KEYWORDS,
      'SimDream Crew Club',
      'Treueprogramm Flugsimulator Tel Aviv',
      'Wingman Empfehlung Sim Dream',
    ],
  },
  blog: {
    title: 'Cockpit-Journal | Boeing 737 & Luftfahrt-Ratgeber | SimDream Israel',
    description:
      'Fachartikel und Einblicke von aktiven Verkehrspiloten: Airline-Assessment-Vorbereitung, Seitenwindlandungen, Boeing 737 MAX Systeme, Umgang mit Flugangst und Geschenkideen.',
    keywords: [
      ...COMMON_DE_KEYWORDS,
      'Luftfahrt Blog Israel',
      'Airline Assessment Vorbereitung',
    ],
  },
  about: {
    title: 'Über SimDream & Ablauf Ihres Boeing 737 MAX Flugs | Tel Aviv',
    description:
      `So läuft Ihr Flug im 1:1 Boeing 737 MAX Simulator in ${F.streetEn}, Tel Aviv ab: persönliches Briefing mit Airline-Kapitän, über 24.000 Flughäfen weltweit und bis zu ${F.maxGuests} Begleitpersonen gratis im Cockpit.`,
    keywords: [
      ...COMMON_DE_KEYWORDS,
      'über Sim Dream Tel Aviv',
      'Ablauf Flugsimulator Boeing 737',
    ],
  },
  pro: {
    title: 'Airline-Assessment El Al, Arkia, Israir & Wizz Air | SimDream PRO',
    description:
      `Gezielte Vorbereitung im 1:1 Boeing 737 MAX Cockpit (${F.streetEn}, Tel Aviv) für El Al, Arkia, Israir, Wizz Air und europäische Airlines. 60, 90 und 120 PRO Sitzungen: Raw Data, V1 Cut, ILS und QRH.`,
    keywords: [
      ...COMMON_DE_KEYWORDS,
      'El Al Arkia Israir Wizz Air Assessment Tel Aviv',
      'PRO Training Boeing 737',
    ],
  },
  groundSchool: {
    title: 'FAA Ground School in Israel — PPL, IFR & CPL | SimDream Tel Aviv',
    description:
      `FAA-Theoriekurse in Tel Aviv, live online oder hybrid: PPL (${F.gsPplWeeks} Wo. · ${F.gsPplHours} Std. · ${F.gsPplPrice}), IFR (${F.gsIfrWeeks} Wo. · ${F.gsIfrHours} Std. · ${F.gsIfrPrice}) und CPL (${F.gsCplWeeks} Wo. · ${F.gsCplHours} Std. · ${F.gsCplPrice}) mit Lehrplan und Online-Anmeldung.`,
    keywords: [
      ...COMMON_DE_KEYWORDS,
      'FAA Ground School Israel',
      'FAA PPL IFR CPL Theoriekurs Tel Aviv',
      'Vorbereitung mündliche Prüfung FAA Private Pilot',
      'FAA PPL Checkride Probeprüfung Israel',
    ],
  },
  fearOfFlying: {
    title: 'Flugangst überwinden in Tel Aviv | SimDream Kapitäns-Coaching',
    description:
      `Ruhige, private ${F.fofMin}-Minuten-Sitzung (${F.fofPrice}) im 1:1 Boeing 737 MAX Cockpit in Tel Aviv. Verstehen Sie jedes Geräusch und jede Turbulenz in Ihrem Tempo. Luftfahrt-Coaching, keine medizinische Behandlung; optional mit lizenziertem CBT-Therapeuten (${F.cbtAddonPrice} Aufpreis).`,
    keywords: [
      ...COMMON_DE_KEYWORDS,
      'Flugangst Coaching Tel Aviv',
      'Flugangst Flugsimulator Israel',
      'Flugangst CBT Tel Aviv',
    ],
  },
  workshops: {
    title: 'Corporate CRM-Workshops & Führungskräftetraining | SimDream Tel Aviv',
    description:
      'Teambuilding- und Crew-Resource-Management-Workshops (CRM) für Führungskräfte und Teams im 1:1 Boeing 737 MAX Cockpit im Zentrum von Tel Aviv: Kommunikation unter Druck und Entscheidungsfindung.',
    keywords: [
      ...COMMON_DE_KEYWORDS,
      'Firmenworkshop Tel Aviv',
      'CRM Führungskräftetraining Israel',
    ],
  },
  vouchers: {
    title: 'Geschenk für Männer, Partner & Familie — Flugsimulator | SimDream',
    description:
      `Originelles Geschenk für Männer, Partner oder Familie — sofort per E-Mail auch als Last-Minute-Geschenk. Flugsimulator-Geschenkzertifikate (${F.discovery30Price}–${F.grand120Price}, 2 Jahre gültig) oder digitale Geschenkkarten (${F.giftCardMin}–${F.giftCardMax}, 5 Jahre gültig).`,
    keywords: [
      ...COMMON_DE_KEYWORDS,
      'Geschenk für Männer Tel Aviv',
      'Last-Minute-Geschenk E-Mail Israel',
      'Flugsimulator Geschenkkarte Israel',
      'Flug Geschenkzertifikat Tel Aviv',
    ],
  },
  contact: {
    title: 'Standort, Öffnungszeiten & Parken in Tel Aviv — Gershon Shatz 36 | SimDream',
    description:
      `SimDream in Montefiore, Zentrum von Tel Aviv (${F.streetEn}): 4 Min. zu Fuß von der Stadtbahn Yehudit, 9 Min. vom Bahnhof HaShalom / Azrieli. So–Do ${F.sunThuRange}, Fr ${F.fridayRange}, Sa ${F.saturdayRange}. Tel. ${F.phoneDisplay}, ${F.email}.`,
    keywords: [
      ...COMMON_DE_KEYWORDS,
      'Flugsimulator in meiner Nähe Tel Aviv',
      'Viertel Montefiore Tel Aviv',
      'Parken Gershon Shatz 36',
      'Stadtbahn Yehudit Bahnhof HaShalom',
      F.phoneDisplay,
    ],
  },
  rules: {
    title: 'Hausordnung & Allgemeine Geschäftsbedingungen | SimDream',
    description:
      `Offizielle Bedingungen von ${F.legalNameEn} (Reg.-Nr. ${F.regNumber}) in ${F.streetEn}, Tel Aviv: Buchung ab ${F.bookingAge}, Pilot ab ${F.minAge} (${F.adultRange} mit Erwachsenem), ${F.arriveEarlyMin} Min. vorher ankommen, kostenlose Umbuchung bis ${F.freeRescheduleHours} Std.`,
    keywords: [
      ...COMMON_DE_KEYWORDS,
      'Sim Dream AGB',
      'Stornierungsbedingungen Flugsimulator',
    ],
  },
  privacy: {
    title: 'Datenschutz- & Cookie-Richtlinie | SimDream',
    description:
      `Datenschutzrichtlinie von ${F.legalNameEn} (Reg.-Nr. ${F.regNumber}): Schutz Ihrer Buchungsdaten, Zahlungssicherheit, Cookie-Einstellungen und Rechte nach israelischem Recht.`,
    keywords: [
      ...COMMON_DE_KEYWORDS,
      'Sim Dream Datenschutz',
    ],
  },
  accessibility: {
    title: 'Barrierefreiheitserklärung | SimDream',
    description:
      `Barrierefreiheitserklärung von ${F.legalNameEn} (Reg.-Nr. ${F.regNumber}): Web-Konformität WCAG 2.1 AA / IS 5568, Standortzugang in ${F.streetEn}, Tel Aviv, Kontakt ${F.phoneDisplay}.`,
    keywords: [
      ...COMMON_DE_KEYWORDS,
      'Barrierefreiheit SimDream Tel Aviv',
    ],
  },
};
