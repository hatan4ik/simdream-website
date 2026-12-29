import { SEO_REGISTRY_FACTS as F, type LocaleSeoDictionary } from './types';

const COMMON_FR_KEYWORDS = [
  'SimDream',
  'Sim Dream',
  'Sim Dream Israël',
  'simulateur de vol Boeing 737 MAX Tel-Aviv',
  'simulateur de vol Israël',
  'Gershon Shatz 36 Tel-Aviv',
];

export const SEO_COPY_FR: LocaleSeoDictionary = {
  home: {
    title: 'Pilote d’un jour — Simulateur Boeing 737 MAX | SimDream',
    description:
      `Pilote d’un jour en simulateur 737 MAX 1:1 (3DoF) à Tel-Aviv (${F.streetEn}). Commandant 1-à-1, ${F.maxGuests} invités gratuits, dim–jeu ${F.sunThuRange}.`,
    keywords: [
      ...COMMON_FR_KEYWORDS,
      'pilote d’un jour Tel-Aviv',
      'meilleure activité Tel-Aviv',
      'cadeau simulateur de vol Israël',
      'cockpit Boeing 737 Tel-Aviv',
    ],
  },
  book: {
    title: 'Réserver un vol simulateur Boeing 737 MAX | SimDream',
    description:
      `Réservation en ligne chez SimDream Tel-Aviv (${F.streetEn}) : ${F.discovery30Min}, ${F.promo45Min}, ${F.captain60Min}, ${F.ultimate90Min} ou ${F.grand120Min} min, routes mondiales et confirmation immédiate.`,
    keywords: [
      ...COMMON_FR_KEYWORDS,
      'réserver simulateur de vol Tel-Aviv',
      'tarifs simulateur Boeing 737 Israël',
    ],
  },
  experiences: {
    title: 'Pilote d’un jour — Formules & prix 737 MAX | SimDream',
    description:
      `Vols en simulateur Boeing 737 MAX (24 000+ aéroports) : ${F.discovery30Min}m ${F.discovery30Price}, ${F.promo45Min}m ${F.promo45Price}, ${F.captain60Min}m ${F.captain60Price}, ${F.ultimate90Min}m ${F.ultimate90Price}, ${F.grand120Min}m ${F.grand120Price}.`,
    keywords: [
      ...COMMON_FR_KEYWORDS,
      'pilote d’un jour Israël',
      'formules simulateur de vol Tel-Aviv',
      'prix simulateur Boeing 737',
    ],
  },
  subscriptions: {
    title: 'Parcours Boeing 737 MAX (5 et 10 séances) | SimDream',
    description:
      'Progressez sur 5 ou 10 séances avec un pilote instructeur breveté à Tel-Aviv. Paiement unique, réservation libre et 20–30 % d’économie vs vols à l’unité.',
    keywords: [
      ...COMMON_FR_KEYWORDS,
      'abonnement simulateur de vol Tel-Aviv',
      'parcours pilotage Boeing 737',
    ],
  },
  offers: {
    title: 'Offres simulateur & vol de journée 737 MAX | SimDream',
    description:
      `Offres simulateur SimDream Tel-Aviv : vol de journée ${F.promo45Min}m à ${F.promo45Price}, jusqu’à ${F.birthdayMaxPercent} % anniversaire (${F.birthday60Percent} % sur 60m), −20–30 % parcours et cartes cadeaux.`,
    keywords: [
      ...COMMON_FR_KEYWORDS,
      'réduction anniversaire simulateur de vol',
      'offres SimDream Tel-Aviv',
    ],
  },
  crewClub: {
    title: 'SimDream Crew Club | Flight Points & Parrainage',
    description:
      'Rejoignez SimDream Crew Club à Tel-Aviv : points sans expiration (₪1 = 1 pt, 10 pts = ₪1), 4 rangs avec bonus 2× (90 j), parrainage ₪50 / carte ₪100.',
    keywords: [
      ...COMMON_FR_KEYWORDS,
      'SimDream Crew Club',
      'programme fidélité simulateur de vol Tel-Aviv',
      'parrainage Wingman Sim Dream',
    ],
  },
  blog: {
    title: 'Journal de bord | Guides Boeing 737 | SimDream Israël',
    description:
      'Guides rédigés par des pilotes instructeurs expérimentés : sélections compagnies, vent de travers, systèmes Boeing 737 MAX, peur de l’avion et idées cadeaux.',
    keywords: [
      ...COMMON_FR_KEYWORDS,
      'blog aviation Israël',
      'préparation sélection pilote',
    ],
  },
  about: {
    title: 'À propos de SimDream — Votre vol 737 MAX | Tel-Aviv',
    description:
      `Déroulement d’un vol en simulateur Boeing 737 MAX 1:1 (${F.streetEn}, Tel-Aviv) : briefing commandant, 24 000+ aéroports et ${F.maxGuests} accompagnateurs gratuits.`,
    keywords: [
      ...COMMON_FR_KEYWORDS,
      'à propos de Sim Dream Tel-Aviv',
      'fonctionnement simulateur Boeing 737',
    ],
  },
  pro: {
    title: 'Préparation sélections El Al & Wizz Air | SimDream PRO',
    description:
      `Préparation 737 MAX 1:1 à Tel-Aviv pour El Al, Arkia, Israir et Wizz Air. Séances 60, 90 et 120 PRO : Raw Data, panne V1, ILS monomoteur et QRH.`,
    keywords: [
      ...COMMON_FR_KEYWORDS,
      'préparation entretien pilote El Al Arkia Israir Wizz Air',
      'séance PRO Boeing 737',
    ],
  },
  groundSchool: {
    title: 'École au sol FAA Israël — PPL, IFR & CPL | SimDream',
    description:
      `École au sol FAA Tel-Aviv, en ligne ou hybride : PPL (${F.gsPplWeeks} sem., ${F.gsPplHours} h, ${F.gsPplPrice}), IFR (${F.gsIfrWeeks} sem., ${F.gsIfrHours} h, ${F.gsIfrPrice}), CPL (${F.gsCplWeeks} sem., ${F.gsCplHours} h, ${F.gsCplPrice}).`,
    keywords: [
      ...COMMON_FR_KEYWORDS,
      'école au sol FAA Israël',
      'préparation examen FAA PPL IFR CPL',
      'préparation examen oral FAA Private Pilot',
      'oral blanc FAA PPL Israël',
    ],
  },
  fearOfFlying: {
    title: 'Surmonter la peur de l’avion | Commandant | SimDream',
    description:
      `Séance privée de ${F.fofMin} min (${F.fofPrice}) en cockpit 737 MAX à Tel-Aviv. Coaching aérien avec pilote instructeur (non médical) ; option TCC (+${F.cbtAddonPrice}).`,
    keywords: [
      ...COMMON_FR_KEYWORDS,
      'peur de l’avion Tel-Aviv',
      'stage aérophobie simulateur Israël',
      'peur de l’avion TCC Tel-Aviv',
    ],
  },
  workshops: {
    title: 'Ateliers CRM & leadership en cockpit | SimDream',
    description:
      'Ateliers Crew Resource Management (CRM) pour dirigeants et équipes en cockpit Boeing 737 MAX 1:1 à Tel-Aviv : communication sous pression et décision.',
    keywords: [
      ...COMMON_FR_KEYWORDS,
      'team building Tel-Aviv',
      'atelier CRM entreprise Israël',
    ],
  },
  vouchers: {
    title: 'Cadeau homme, conjoint & famille — Vol 737 | SimDream',
    description:
      `Cadeau immédiat par e-mail (homme, conjoint, famille) : certificats simulateur 737 MAX (${F.discovery30Price}–${F.grand120Price}, 2 ans) ou cartes cadeaux (${F.giftCardMin}–${F.giftCardMax}, 5 ans).`,
    keywords: [
      ...COMMON_FR_KEYWORDS,
      'cadeau homme Tel-Aviv',
      'cadeau dernière minute e-mail Israël',
      'certificat cadeau simulateur de vol Israël',
      'carte cadeau avion Tel-Aviv',
    ],
  },
  contact: {
    title: 'Accès, horaires & parking — Gershon Shatz 36 | SimDream',
    description:
      `Montefiore, Tel-Aviv (${F.streetEn}) : 4 min tram Yehudit, 9 min HaShalom. Dim–jeu ${F.sunThuRange}, ven ${F.fridayRange}, sam ${F.saturdayRange}. ${F.phoneDisplay}.`,
    keywords: [
      ...COMMON_FR_KEYWORDS,
      'simulateur de vol près de moi Tel-Aviv',
      'quartier Montefiore Tel-Aviv',
      'parking Gershon Shatz 36',
      'tramway Yehudit gare HaShalom',
      F.phoneDisplay,
    ],
  },
  rules: {
    title: 'Règlement du centre et conditions générales | SimDream',
    description:
      `Règlement ${F.legalNameEn} (${F.regNumber}), Tel-Aviv : réservation ${F.bookingAge}+, pilote ${F.minAge}+ (${F.adultRange} avec adulte), arrivée ${F.arriveEarlyMin}m, report ${F.freeRescheduleHours}h.`,
    keywords: [
      ...COMMON_FR_KEYWORDS,
      'règlement Sim Dream',
      'conditions annulation simulateur',
    ],
  },
  privacy: {
    title: 'Politique de confidentialité et cookies | SimDream',
    description:
      `Confidentialité ${F.legalNameEn} (${F.regNumber}) : protection des données, sécurité paiements, cookies et droits selon la loi israélienne.`,
    keywords: [
      ...COMMON_FR_KEYWORDS,
      'politique de confidentialité Sim Dream',
    ],
  },
  accessibility: {
    title: 'Déclaration d’accessibilité | SimDream',
    description:
      `Accessibilité ${F.legalNameEn} (${F.regNumber}) : WCAG 2.1 AA / IS 5568, accès physique au ${F.streetEn}, Tel-Aviv. Tél. ${F.phoneDisplay}.`,
    keywords: [
      ...COMMON_FR_KEYWORDS,
      'accessibilité SimDream Tel-Aviv',
    ],
  },
};
