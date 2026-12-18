import { SEO_REGISTRY_FACTS as F, type LocaleSeoDictionary } from './types';

const COMMON_FR_KEYWORDS = [
  'Sim Dream',
  'Sim Dream Israël',
  'simulateur de vol Boeing 737 MAX Tel-Aviv',
  'simulateur de vol Israël',
  'Gershon Shatz 36 Tel-Aviv',
];

export const SEO_COPY_FR: LocaleSeoDictionary = {
  home: {
    title: 'Sim Dream Israël | Simulateur de vol Boeing 737 MAX à Tel-Aviv',
    description:
      `Prenez les commandes du ciel dans notre simulateur Boeing 737 MAX à l’échelle 1:1 sur plateforme 3DoF au ${F.streetEn}, Tel-Aviv. Accompagnement individuel par un pilote de ligne, sans expérience requise et jusqu’à ${F.maxGuests} invités gratuits.`,
    keywords: [
      ...COMMON_FR_KEYWORDS,
      'activité insolite Tel-Aviv',
      'cadeau simulateur de vol Israël',
      'cockpit Boeing 737 Tel-Aviv',
    ],
  },
  book: {
    title: 'Réserver votre vol en simulateur Boeing 737 MAX | Sim Dream Tel-Aviv',
    description:
      `Réservation en ligne immédiate chez Sim Dream Tel-Aviv (${F.streetEn}). Choisissez ${F.discovery30Min}, ${F.promo45Min}, ${F.captain60Min}, ${F.ultimate90Min} ou ${F.grand120Min} min, ajoutez des aéroports mythiques et recevez une confirmation instantanée.`,
    keywords: [
      ...COMMON_FR_KEYWORDS,
      'réserver simulateur de vol Tel-Aviv',
      'tarifs simulateur Boeing 737 Israël',
    ],
  },
  experiences: {
    title: 'Formules de vol, aéroports du monde et prix | Sim Dream Tel-Aviv',
    description:
      `Comparez les vols sur Boeing 737 MAX à Tel-Aviv : Découverte ${F.discovery30Min} min (${F.discovery30Price}), Offre de journée ${F.promo45Min} min (${F.promo45Price}), Commandant ${F.captain60Min} min (${F.captain60Price}), Défi ${F.ultimate90Min} min (${F.ultimate90Price}) et Grand Vol ${F.grand120Min} min (${F.grand120Price}).`,
    keywords: [
      ...COMMON_FR_KEYWORDS,
      'formules simulateur de vol Tel-Aviv',
      'prix simulateur Boeing 737',
    ],
  },
  subscriptions: {
    title: 'Parcours de vol Boeing 737 MAX (5 et 10 séances) | Sim Dream Tel-Aviv',
    description:
      'Progressez dans le cockpit sur 5 ou 10 séances avec un commandant de bord actif à Tel-Aviv. Paiement unique, réservation à votre rythme et économie de 20 à 30 % par rapport aux vols à l’unité.',
    keywords: [
      ...COMMON_FR_KEYWORDS,
      'abonnement simulateur de vol Tel-Aviv',
      'parcours pilotage Boeing 737',
    ],
  },
  offers: {
    title: 'Offres et avantages | Réduction anniversaire, vol de journée et cartes cadeaux | Sim Dream',
    description:
      `Les offres Sim Dream Tel-Aviv en toute clarté : jusqu’à ${F.birthdayMaxPercent} % de réduction pendant votre mois d’anniversaire, vol de journée ${F.promo45Min} min à ${F.promo45Price}, parcours de vol, certificats et cartes cadeaux.`,
    keywords: [
      ...COMMON_FR_KEYWORDS,
      'réduction anniversaire simulateur de vol',
      'offres Sim Dream Tel-Aviv',
    ],
  },
  crewClub: {
    title: 'SimDream Crew Club | Flight Points, rangs d’équipage et parrainage | Tel-Aviv',
    description:
      'Rejoignez le SimDream Crew Club à Tel-Aviv : cumulez des Flight Points sans expiration (₪1 dépensé = 1 pt, déduction 10 pts = ₪1 ou bons vol et parcours), progressez sur 4 rangs avec bonus 2× sous 90 jours et parrainez un proche (code promo ₪50 pour l’ami, carte cadeau ₪100 pour vous).',
    keywords: [
      ...COMMON_FR_KEYWORDS,
      'SimDream Crew Club',
      'programme fidélité simulateur de vol Tel-Aviv',
      'parrainage Wingman Sim Dream',
    ],
  },
  blog: {
    title: 'Journal de bord | Guides Boeing 737 et aviation | Sim Dream Israël',
    description:
      'Articles et conseils rédigés par des pilotes de ligne actifs : préparation aux sélections compagnies, atterrissages par vent de travers, systèmes Boeing 737 MAX, peur de l’avion et idées cadeaux.',
    keywords: [
      ...COMMON_FR_KEYWORDS,
      'blog aviation Israël',
      'préparation sélection pilote',
    ],
  },
  about: {
    title: 'À propos de Sim Dream et déroulement de votre vol Boeing 737 MAX | Tel-Aviv',
    description:
      `Découvrez le déroulement d’un vol dans notre simulateur Boeing 737 MAX 1:1 au ${F.streetEn}, Tel-Aviv : briefing avec votre commandant, choix parmi 24 000+ aéroports et jusqu’à ${F.maxGuests} accompagnateurs gratuits.`,
    keywords: [
      ...COMMON_FR_KEYWORDS,
      'à propos de Sim Dream Tel-Aviv',
      'fonctionnement simulateur Boeing 737',
    ],
  },
  pro: {
    title: 'Formation pilotes PRO et préparation aux entretiens compagnies | Sim Dream Tel-Aviv',
    description:
      `Préparation ciblée en cockpit Boeing 737 MAX 1:1 au ${F.streetEn}, Tel-Aviv. Séances 60, 90 et 120 PRO avec commandants actifs : Raw Data, panne V1, ILS monomoteur et QRH.`,
    keywords: [
      ...COMMON_FR_KEYWORDS,
      'préparation entretien pilote Tel-Aviv',
      'séance PRO Boeing 737',
    ],
  },
  groundSchool: {
    title: 'École au sol FAA — Parcours PPL, IFR et CPL | SimDream Tel-Aviv',
    description:
      'Formations d’école au sol FAA à Tel-Aviv, en ligne ou hybrides : Private Pilot PPL (8 sem. · 60 h), Instrument Rating IFR (6 sem. · 50 h) et Commercial Pilot CPL (4 sem. · 40 h) avec programme complet et inscription en ligne.',
    keywords: [
      ...COMMON_FR_KEYWORDS,
      'école au sol FAA Israël',
      'préparation examen FAA PPL IFR CPL',
    ],
  },
  fearOfFlying: {
    title: 'Séance peur de l’avion avec un commandant de bord | Sim Dream Tel-Aviv',
    description:
      `Séance privée et apaisante de ${F.fofMin} min (${F.fofPrice}) dans notre cockpit Boeing 737 MAX 1:1 à Tel-Aviv. Comprenez chaque bruit et turbulence à votre rythme. Coaching aéronautique, non médical.`,
    keywords: [
      ...COMMON_FR_KEYWORDS,
      'peur de l’avion Tel-Aviv',
      'stage aérophobie simulateur Israël',
    ],
  },
  workshops: {
    title: 'Ateliers CRM d’entreprise et leadership en cockpit | Sim Dream Tel-Aviv',
    description:
      'Ateliers de team-building et Crew Resource Management (CRM) pour dirigeants et équipes dans un cockpit Boeing 737 MAX 1:1 à Tel-Aviv : communication sous pression et prise de décision.',
    keywords: [
      ...COMMON_FR_KEYWORDS,
      'team building Tel-Aviv',
      'atelier CRM entreprise Israël',
    ],
  },
  vouchers: {
    title: 'Cadeaux et cartes cadeaux simulateur Boeing 737 MAX | Sim Dream Tel-Aviv',
    description:
      `Offrez un vol en simulateur Boeing 737 MAX à Tel-Aviv : certificats cadeaux de vol (${F.discovery30Price}–${F.grand120Price}, valables 2 ans) ou cartes cadeaux numériques (${F.giftCardMin}–${F.giftCardMax}, valables 5 ans), envoyés immédiatement par e-mail. Date libre.`,
    keywords: [
      ...COMMON_FR_KEYWORDS,
      'certificat cadeau simulateur de vol Israël',
      'carte cadeau avion Tel-Aviv',
      'cadeau vol Boeing 737 Tel-Aviv',
    ],
  },
  contact: {
    title: 'Adresse, accès, parking et horaires — Gershon Shatz 36 | Sim Dream Tel-Aviv',
    description:
      `Sim Dream au ${F.streetEn}, Tel-Aviv (4 min à pied du tramway Yehudit, 9 min de la gare HaShalom). Horaires : dim–sam ${F.hoursRange}, parking à proximité, tél. ${F.phoneDisplay}, ${F.email}.`,
    keywords: [
      ...COMMON_FR_KEYWORDS,
      'adresse Sim Dream Tel-Aviv',
      'parking Gershon Shatz 36',
      F.phoneDisplay,
    ],
  },
  rules: {
    title: 'Règlement du centre et conditions générales | Sim Dream LTD',
    description:
      `Conditions officielles de ${F.legalNameEn} (N° d’enregistrement ${F.regNumber}) au ${F.streetEn}, Tel-Aviv : réservation dès ${F.bookingAge} ans, pilote dès ${F.minAge} ans (${F.adultRange} avec adulte), arrivée ${F.arriveEarlyMin} min avant, report gratuit ${F.freeRescheduleHours} h.`,
    keywords: [
      ...COMMON_FR_KEYWORDS,
      'règlement Sim Dream',
      'conditions annulation simulateur',
    ],
  },
  privacy: {
    title: 'Politique de confidentialité et cookies | Sim Dream LTD',
    description:
      `Politique de confidentialité de ${F.legalNameEn} (N° d’enregistrement ${F.regNumber}) : protection des données de réservation, sécurité des paiements, préférences cookies et droits selon la loi israélienne.`,
    keywords: [
      ...COMMON_FR_KEYWORDS,
      'politique de confidentialité Sim Dream',
    ],
  },
};
