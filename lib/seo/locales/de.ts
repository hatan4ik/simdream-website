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
    title: 'Pilot für einen Tag — Boeing 737 MAX Simulator | SimDream',
    description:
      `Pilot für einen Tag im 1:1 Boeing 737 MAX Simulator (3DoF) in ${F.streetEn}, Tel Aviv. 1:1 mit Piloten-Instruktor, ${F.maxGuests} Gäste gratis, So–Do ${F.sunThuRange}.`,
    keywords: [
      ...COMMON_DE_KEYWORDS,
      'Pilot für einen Tag Tel Aviv',
      'beste Attraktion Tel Aviv',
      'Flugsimulator Geschenk Israel',
      'Boeing 737 Cockpit Tel Aviv',
    ],
  },
  book: {
    title: 'Boeing 737 MAX Flugsimulator buchen | SimDream Tel Aviv',
    description:
      `Online-Buchung bei SimDream Tel Aviv (${F.streetEn}): ${F.discovery30Min}, ${F.promo45Min}, ${F.captain60Min}, ${F.ultimate90Min} oder ${F.grand120Min} Min., Welt-Flughäfen und sofortige Bestätigung.`,
    keywords: [
      ...COMMON_DE_KEYWORDS,
      'Flugsimulator buchen Tel Aviv',
      'Flugsimulator Preise Israel',
    ],
  },
  experiences: {
    title: 'Pilot für einen Tag — Pakete & Preise 737 MAX | SimDream',
    description:
      `Boeing 737 MAX Flugsimulator-Pakete (24.000+ Flughäfen): ${F.discovery30Min}m ${F.discovery30Price}, ${F.promo45Min}m ${F.promo45Price}, ${F.captain60Min}m ${F.captain60Price}, ${F.ultimate90Min}m ${F.ultimate90Price}, ${F.grand120Min}m ${F.grand120Price}.`,
    keywords: [
      ...COMMON_DE_KEYWORDS,
      'Pilot für einen Tag Israel',
      'Flugsimulator Pakete Tel Aviv',
      'Boeing 737 Erlebnis Preise',
    ],
  },
  subscriptions: {
    title: 'Boeing 737 MAX Flugprogramme (5 & 10 Flüge) | SimDream',
    description:
      'Cockpit-Routine in 5 oder 10 Sitzungen mit lizenziertem Fluglehrer in Tel Aviv. Einmalzahlung, freie Terminwahl und 20–30 % Ersparnis.',
    keywords: [
      ...COMMON_DE_KEYWORDS,
      'Flugsimulator Abo Tel Aviv',
      'Boeing 737 Trainingsserie',
    ],
  },
  offers: {
    title: 'Flugsimulator-Angebote & Tages-Special | SimDream',
    description:
      `Flugsimulator-Angebote bei SimDream Tel Aviv: ${F.promo45Min}m Tages-Special ${F.promo45Price}, bis ${F.birthdayMaxPercent} % Geburtstag (${F.birthday60Percent} % bei 60m), −20–30 % Programme & Gutscheine.`,
    keywords: [
      ...COMMON_DE_KEYWORDS,
      'Geburtstagsrabatt Flugsimulator Tel Aviv',
      'Angebote SimDream Israel',
    ],
  },
  crewClub: {
    title: 'SimDream Crew Club | Flight Points & Empfehlungen',
    description:
      'SimDream Crew Club Tel Aviv: unbefristete Punkte (₪1 = 1 Pkt., 10 = ₪1), 4 Ränge mit 2×-Bonus (90 T.), Freunde ₪50 Code & ₪100 Karte.',
    keywords: [
      ...COMMON_DE_KEYWORDS,
      'SimDream Crew Club',
      'Treueprogramm Flugsimulator Tel Aviv',
      'Wingman Empfehlung Sim Dream',
    ],
  },
  blog: {
    title: 'Cockpit-Journal | Boeing 737 Ratgeber | SimDream Israel',
    description:
      'Fachartikel von lizenzierten Piloten: Airline-Assessment, Seitenwindlandungen, Boeing 737 MAX Systeme, Flugangst und Geschenkideen.',
    keywords: [
      ...COMMON_DE_KEYWORDS,
      'Luftfahrt Blog Israel',
      'Airline Assessment Vorbereitung',
    ],
  },
  about: {
    title: 'Über SimDream — Ablauf Ihres 737 MAX Flugs | Tel Aviv',
    description:
      `So läuft Ihr Flug im 1:1 Boeing 737 MAX Simulator (${F.streetEn}, Tel Aviv): Briefing mit Piloten-Instruktor, 24.000+ Flughäfen und ${F.maxGuests} Gäste gratis.`,
    keywords: [
      ...COMMON_DE_KEYWORDS,
      'über Sim Dream Tel Aviv',
      'Ablauf Flugsimulator Boeing 737',
    ],
  },
  pro: {
    title: 'Airline-Assessment El Al & Wizz Air | SimDream PRO',
    description:
      `Boeing 737 MAX Vorbereitung in Tel Aviv für El Al, Arkia, Israir und Wizz Air. 60, 90 und 120 PRO: Raw Data, V1 Cut, ILS und QRH.`,
    keywords: [
      ...COMMON_DE_KEYWORDS,
      'El Al Arkia Israir Wizz Air Assessment Tel Aviv',
      'PRO Training Boeing 737',
    ],
  },
  groundSchool: {
    title: 'FAA Ground School Israel — PPL, IFR & CPL | SimDream',
    description:
      `FAA-Theoriekurse in Tel Aviv, online oder hybrid: PPL (${F.gsPplWeeks} Wo., ${F.gsPplHours} Std., ${F.gsPplPrice}), IFR (${F.gsIfrWeeks} Wo., ${F.gsIfrHours} Std., ${F.gsIfrPrice}), CPL (${F.gsCplWeeks} Wo., ${F.gsCplHours} Std., ${F.gsCplPrice}).`,
    keywords: [
      ...COMMON_DE_KEYWORDS,
      'FAA Ground School Israel',
      'FAA PPL IFR CPL Theoriekurs Tel Aviv',
      'Vorbereitung mündliche Prüfung FAA Private Pilot',
      'FAA PPL Checkride Probeprüfung Israel',
    ],
  },
  fearOfFlying: {
    title: 'Flugangst überwinden | Kapitäns-Coaching | SimDream',
    description:
      `Private ${F.fofMin}m-Sitzung (${F.fofPrice}) im 737 MAX Cockpit in Tel Aviv. Luftfahrt-Coaching mit Piloten-Instruktor (keine Behandlung); optional CBT-Therapeut (+${F.cbtAddonPrice}).`,
    keywords: [
      ...COMMON_DE_KEYWORDS,
      'Flugangst Coaching Tel Aviv',
      'Flugangst Flugsimulator Israel',
      'Flugangst CBT Tel Aviv',
    ],
  },
  workshops: {
    title: 'Corporate CRM-Workshops & Führung | SimDream Tel Aviv',
    description:
      'Crew-Resource-Management-Workshops (CRM) für Führungskräfte und Teams im 1:1 Boeing 737 MAX Cockpit in Tel Aviv: Kommunikation und Entscheidung.',
    keywords: [
      ...COMMON_DE_KEYWORDS,
      'Firmenworkshop Tel Aviv',
      'CRM Führungskräftetraining Israel',
    ],
  },
  vouchers: {
    title: 'Geschenk Männer, Partner & Familie — 737 | SimDream',
    description:
      `Sofort per E-Mail (Männer, Partner, Familie): Flugsimulator-Zertifikate (${F.discovery30Price}–${F.grand120Price}, 2 J.) oder Geschenkkarten (${F.giftCardMin}–${F.giftCardMax}, 5 J.).`,
    keywords: [
      ...COMMON_DE_KEYWORDS,
      'Geschenk für Männer Tel Aviv',
      'Last-Minute-Geschenk E-Mail Israel',
      'Flugsimulator Geschenkkarte Israel',
      'Flug Geschenkzertifikat Tel Aviv',
    ],
  },
  contact: {
    title: 'Standort, Zeiten & Parken — Gershon Shatz 36 | SimDream',
    description:
      `Montefiore, Tel Aviv (${F.streetEn}): 4m Yehudit, 9m HaShalom. So–Do ${F.sunThuRange}, Fr ${F.fridayRange}, Sa ${F.saturdayRange}. ${F.phoneDisplay}.`,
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
      `AGB ${F.legalNameEn} (${F.regNumber}), Tel Aviv: Buchung ${F.bookingAge}+, Pilot ${F.minAge}+ (${F.adultRange} mit Erwachsenem), ${F.arriveEarlyMin}m vorher, Umbuchung ${F.freeRescheduleHours}h.`,
    keywords: [
      ...COMMON_DE_KEYWORDS,
      'Sim Dream AGB',
      'Stornierungsbedingungen Flugsimulator',
    ],
  },
  privacy: {
    title: 'Datenschutz- & Cookie-Richtlinie | SimDream',
    description:
      `Datenschutz von ${F.legalNameEn} (${F.regNumber}): Schutz Ihrer Daten, Zahlungssicherheit, Cookies und Rechte nach israelischem Recht.`,
    keywords: [
      ...COMMON_DE_KEYWORDS,
      'Sim Dream Datenschutz',
    ],
  },
  accessibility: {
    title: 'Barrierefreiheitserklärung | SimDream',
    description:
      `Barrierefreiheit ${F.legalNameEn} (${F.regNumber}): WCAG 2.1 AA / IS 5568, Standortzugang ${F.streetEn}, Tel Aviv. Tel. ${F.phoneDisplay}.`,
    keywords: [
      ...COMMON_DE_KEYWORDS,
      'Barrierefreiheit SimDream Tel Aviv',
    ],
  },
};
