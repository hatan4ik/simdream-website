import { SEO_REGISTRY_FACTS as F, type LocaleSeoDictionary } from './types';

const COMMON_DE_KEYWORDS = [
  'Sim Dream',
  'Sim Dream Israel',
  'Boeing 737 MAX Flugsimulator Tel Aviv',
  'Flugsimulator Israel',
  'Gershon Shatz 36 Tel Aviv',
];

export const SEO_COPY_DE: LocaleSeoDictionary = {
  home: {
    title: 'Sim Dream Israel | Boeing 737 MAX Flugsimulator in Tel Aviv',
    description:
      `Übernehmen Sie die Kontrolle am Himmel in unserem 1:1 Boeing 737 MAX Flugsimulator mit 3DoF-Bewegung in ${F.streetEn}, Tel Aviv. 1:1-Begleitung durch einen aktiven Airline-Kapitän, ohne Vorkenntnisse und bis zu ${F.maxGuests} Begleitpersonen kostenlos.`,
    keywords: [
      ...COMMON_DE_KEYWORDS,
      'Erlebnis Tel Aviv',
      'Flugsimulator Geschenk Israel',
      'Flugsimulator Geschenkkarte Tel Aviv',
      'Boeing 737 Cockpit Tel Aviv',
    ],
  },
  book: {
    title: 'Boeing 737 MAX Flugsimulator online buchen | Sim Dream Tel Aviv',
    description:
      `Sofortige Online-Buchung bei Sim Dream Tel Aviv (${F.streetEn}). Wählen Sie ${F.discovery30Min}, ${F.promo45Min}, ${F.captain60Min}, ${F.ultimate90Min} oder ${F.grand120Min} Minuten, buchen Sie Welt-Flughäfen hinzu und erhalten Sie sofortige Bestätigung.`,
    keywords: [
      ...COMMON_DE_KEYWORDS,
      'Flugsimulator buchen Tel Aviv',
      'Flugsimulator Preise Israel',
    ],
  },
  experiences: {
    title: 'Flugpakete, Welt-Flughäfen & Preise | Sim Dream Tel Aviv',
    description:
      `Vergleichen Sie Boeing 737 MAX Pakete in Tel Aviv: Schnupperflug ${F.discovery30Min} Min. (${F.discovery30Price}), Tages-Special ${F.promo45Min} Min. (${F.promo45Price}), Kapitänsflug ${F.captain60Min} Min. (${F.captain60Price}), Challenge ${F.ultimate90Min} Min. (${F.ultimate90Price}) und ${F.grand120Min} Min. (${F.grand120Price}).`,
    keywords: [
      ...COMMON_DE_KEYWORDS,
      'Flugsimulator Pakete Tel Aviv',
      'Boeing 737 Erlebnis Preise',
    ],
  },
  subscriptions: {
    title: 'Boeing 737 MAX Flugprogramme (5 & 10 Sitzungen) | Sim Dream Tel Aviv',
    description:
      'Entwickeln Sie Sicherheit und Cockpit-Routine in 5 oder 10 Sitzungen mit einem aktiven Airline-Kapitän in Tel Aviv. Einmalzahlung, flexible Terminwahl und 20–30 % Ersparnis gegenüber Einzelflügen.',
    keywords: [
      ...COMMON_DE_KEYWORDS,
      'Flugsimulator Abo Tel Aviv',
      'Boeing 737 Trainingsserie',
    ],
  },
  offers: {
    title: 'Angebote & Vorteile | Geburtstagsrabatt, Tages-Special & Geschenkkarten | Sim Dream',
    description:
      `Klare Konditionen bei Sim Dream Tel Aviv: bis zu ${F.birthdayMaxPercent} % Geburtstagsrabatt, das ${F.promo45Min}-Minuten-Tages-Special für ${F.promo45Price}, Flugprogramm-Vorteile sowie Flug-Zertifikate und digitale Geschenkkarten.`,
    keywords: [
      ...COMMON_DE_KEYWORDS,
      'Geburtstagsrabatt Flugsimulator Tel Aviv',
      'Angebote Sim Dream Israel',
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
    title: 'Cockpit-Journal | Boeing 737 & Luftfahrt-Ratgeber | Sim Dream Israel',
    description:
      'Fachartikel und Einblicke von aktiven Verkehrspiloten: Airline-Assessment-Vorbereitung, Seitenwindlandungen, Boeing 737 MAX Systeme, Umgang mit Flugangst und Geschenkideen.',
    keywords: [
      ...COMMON_DE_KEYWORDS,
      'Luftfahrt Blog Israel',
      'Airline Assessment Vorbereitung',
    ],
  },
  about: {
    title: 'Über Sim Dream & Ablauf Ihres Boeing 737 MAX Flugs | Tel Aviv',
    description:
      `So läuft Ihr Flug im 1:1 Boeing 737 MAX Simulator in ${F.streetEn}, Tel Aviv ab: persönliches Briefing mit Airline-Kapitän, über 24.000 Flughäfen weltweit und bis zu ${F.maxGuests} Begleitpersonen gratis im Cockpit.`,
    keywords: [
      ...COMMON_DE_KEYWORDS,
      'über Sim Dream Tel Aviv',
      'Ablauf Flugsimulator Boeing 737',
    ],
  },
  pro: {
    title: 'Professionelles Pilotentraining PRO | Sim Dream Tel Aviv',
    description:
      `Gezielte Vorbereitung im 1:1 Boeing 737 MAX Cockpit in ${F.streetEn}, Tel Aviv. 60, 90 und 120 PRO Sitzungen mit aktiven Kapitänen: Raw Data, V1 Cut, Single-Engine ILS und QRH.`,
    keywords: [
      ...COMMON_DE_KEYWORDS,
      'Airline Interview Prep Tel Aviv',
      'PRO Training Boeing 737',
    ],
  },
  groundSchool: {
    title: 'FAA Ground School — PPL-, IFR- & CPL-Kurse | SimDream Tel Aviv',
    description:
      'FAA-Theoriekurse in Tel Aviv, live online oder hybrid: Private Pilot PPL (8 Wochen · 60 Std.), Instrument Rating IFR (6 Wochen · 50 Std.) und Commercial Pilot CPL (4 Wochen · 40 Std.) mit komplettem Lehrplan und Online-Anmeldung.',
    keywords: [
      ...COMMON_DE_KEYWORDS,
      'FAA Ground School Israel',
      'FAA PPL IFR CPL Theoriekurs Tel Aviv',
    ],
  },
  fearOfFlying: {
    title: 'Flugangst-Coaching mit einem Airline-Kapitän | Sim Dream Tel Aviv',
    description:
      `Eine ruhige, private ${F.fofMin}-Minuten-Sitzung (${F.fofPrice}) im 1:1 Boeing 737 MAX Cockpit in Tel Aviv. Verstehen Sie jedes Geräusch und jede Turbulenz in Ihrem Tempo. Luftfahrt-Coaching, keine medizinische Behandlung.`,
    keywords: [
      ...COMMON_DE_KEYWORDS,
      'Flugangst Coaching Tel Aviv',
      'Flugangst Flugsimulator Israel',
    ],
  },
  workshops: {
    title: 'Corporate CRM-Workshops & Führungskräftetraining | Sim Dream Tel Aviv',
    description:
      'Teambuilding- und Crew-Resource-Management-Workshops (CRM) für Führungskräfte und Teams im 1:1 Boeing 737 MAX Cockpit in Tel Aviv: Kommunikation unter Druck und Entscheidungsfindung.',
    keywords: [
      ...COMMON_DE_KEYWORDS,
      'Firmenworkshop Tel Aviv',
      'CRM Führungskräftetraining Israel',
    ],
  },
  vouchers: {
    title: 'Fluggeschenke & digitale Geschenkkarten Boeing 737 MAX | Sim Dream Tel Aviv',
    description:
      `Verschenken Sie einen Flug im Boeing 737 MAX Simulator in Tel Aviv: Flug-Geschenkzertifikate (${F.discovery30Price}–${F.grand120Price}, 2 Jahre gültig) oder flexible digitale Geschenkkarten (${F.giftCardMin}–${F.giftCardMax}, 5 Jahre gültig), sofort per E-Mail, freie Terminwahl.`,
    keywords: [
      ...COMMON_DE_KEYWORDS,
      'Flugsimulator Geschenkkarte Israel',
      'Flug Geschenkzertifikat Tel Aviv',
      'Geschenkidee Tel Aviv',
    ],
  },
  contact: {
    title: 'Standort, Parken, Anfahrt & Öffnungszeiten — Gershon Shatz 36 | Sim Dream',
    description:
      `Besuchen Sie Sim Dream in ${F.streetEn}, Tel Aviv (4 Min. zu Fuß von der Stadtbahn Yehudit, 9 Min. vom Bahnhof HaShalom). Geöffnet So–Sa ${F.hoursRange}, Parkinfos, Tel. ${F.phoneDisplay}, ${F.email}.`,
    keywords: [
      ...COMMON_DE_KEYWORDS,
      'Sim Dream Adresse Tel Aviv',
      'Parken Gershon Shatz 36',
      F.phoneDisplay,
    ],
  },
  rules: {
    title: 'Hausordnung & Allgemeine Geschäftsbedingungen | Sim Dream LTD',
    description:
      `Offizielle Bedingungen von ${F.legalNameEn} (Reg.-Nr. ${F.regNumber}) in ${F.streetEn}, Tel Aviv: Buchung ab ${F.bookingAge}, Pilot ab ${F.minAge} (${F.adultRange} mit Erwachsenem), ${F.arriveEarlyMin} Min. vorher ankommen, kostenlose Umbuchung bis ${F.freeRescheduleHours} Std.`,
    keywords: [
      ...COMMON_DE_KEYWORDS,
      'Sim Dream AGB',
      'Stornierungsbedingungen Flugsimulator',
    ],
  },
  privacy: {
    title: 'Datenschutz- & Cookie-Richtlinie | Sim Dream LTD',
    description:
      `Datenschutzrichtlinie von ${F.legalNameEn} (Reg.-Nr. ${F.regNumber}): Schutz Ihrer Buchungsdaten, Zahlungssicherheit, Cookie-Einstellungen und Rechte nach israelischem Recht.`,
    keywords: [
      ...COMMON_DE_KEYWORDS,
      'Sim Dream Datenschutz',
    ],
  },
};
