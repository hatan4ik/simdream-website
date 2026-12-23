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
    title: 'SimDream Israël | Pilote d’un jour — Boeing 737 MAX à Tel-Aviv',
    description:
      `Devenez pilote d’un jour dans notre simulateur Boeing 737 MAX 1:1 sur plateforme 3DoF au ${F.streetEn}, Tel-Aviv. Accompagnement individuel par un pilote de ligne, dim–jeu ${F.sunThuRange}, ven ${F.fridayRange}, sam ${F.saturdayRange}, sans expérience requise et jusqu’à ${F.maxGuests} invités gratuits.`,
    keywords: [
      ...COMMON_FR_KEYWORDS,
      'pilote d’un jour Tel-Aviv',
      'meilleure activité Tel-Aviv',
      'cadeau simulateur de vol Israël',
      'cockpit Boeing 737 Tel-Aviv',
    ],
  },
  book: {
    title: 'Réserver votre vol en simulateur Boeing 737 MAX | SimDream Tel-Aviv',
    description:
      `Réservation en ligne immédiate chez SimDream Tel-Aviv (${F.streetEn}). Choisissez ${F.discovery30Min}, ${F.promo45Min}, ${F.captain60Min}, ${F.ultimate90Min} ou ${F.grand120Min} min, ajoutez des aéroports mythiques et recevez une confirmation instantanée.`,
    keywords: [
      ...COMMON_FR_KEYWORDS,
      'réserver simulateur de vol Tel-Aviv',
      'tarifs simulateur Boeing 737 Israël',
    ],
  },
  experiences: {
    title: 'Pilote d’un jour — Simulateur de vol et prix | SimDream Tel-Aviv',
    description:
      `Comparez les vols en simulateur Boeing 737 MAX vers plus de 24 000 aéroports sans passeport : Découverte ${F.discovery30Min} min (${F.discovery30Price}), Offre de journée ${F.promo45Min} min (${F.promo45Price}), Commandant ${F.captain60Min} min (${F.captain60Price}), Défi ${F.ultimate90Min} min (${F.ultimate90Price}) et Grand Vol ${F.grand120Min} min (${F.grand120Price}).`,
    keywords: [
      ...COMMON_FR_KEYWORDS,
      'pilote d’un jour Israël',
      'formules simulateur de vol Tel-Aviv',
      'prix simulateur Boeing 737',
    ],
  },
  subscriptions: {
    title: 'Parcours de vol Boeing 737 MAX (5 et 10 séances) | SimDream Tel-Aviv',
    description:
      'Progressez dans le cockpit sur 5 ou 10 séances avec un commandant de bord actif à Tel-Aviv. Paiement unique, réservation à votre rythme et économie de 20 à 30 % par rapport aux vols à l’unité.',
    keywords: [
      ...COMMON_FR_KEYWORDS,
      'abonnement simulateur de vol Tel-Aviv',
      'parcours pilotage Boeing 737',
    ],
  },
  offers: {
    title: 'Meilleures offres et réservation le jour même | SimDream Tel-Aviv',
    description:
      `Les offres SimDream Tel-Aviv en toute clarté : vol de journée en simulateur ${F.promo45Min} min à ${F.promo45Price}, jusqu’à ${F.birthdayMaxPercent} % de réduction anniversaire (${F.birthday60Percent} % sur 60 min), 20 à 30 % d’économie en parcours de vol et cartes cadeaux instantanées.`,
    keywords: [
      ...COMMON_FR_KEYWORDS,
      'réduction anniversaire simulateur de vol',
      'offres SimDream Tel-Aviv',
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
    title: 'Journal de bord | Guides Boeing 737 et aviation | SimDream Israël',
    description:
      'Articles et conseils rédigés par des pilotes de ligne actifs : préparation aux sélections compagnies, atterrissages par vent de travers, systèmes Boeing 737 MAX, peur de l’avion et idées cadeaux.',
    keywords: [
      ...COMMON_FR_KEYWORDS,
      'blog aviation Israël',
      'préparation sélection pilote',
    ],
  },
  about: {
    title: 'À propos de SimDream et déroulement de votre vol Boeing 737 MAX | Tel-Aviv',
    description:
      `Découvrez le déroulement d’un vol dans notre simulateur Boeing 737 MAX 1:1 au ${F.streetEn}, Tel-Aviv : briefing avec votre commandant, choix parmi 24 000+ aéroports et jusqu’à ${F.maxGuests} accompagnateurs gratuits.`,
    keywords: [
      ...COMMON_FR_KEYWORDS,
      'à propos de Sim Dream Tel-Aviv',
      'fonctionnement simulateur Boeing 737',
    ],
  },
  pro: {
    title: 'Préparation sélections El Al, Arkia, Israir & Wizz Air | SimDream PRO',
    description:
      `Préparation ciblée en cockpit Boeing 737 MAX 1:1 (${F.streetEn}, Tel-Aviv) pour El Al, Arkia, Israir, Wizz Air et compagnies européennes. Séances 60, 90 et 120 PRO : Raw Data, panne V1, ILS monomoteur et QRH.`,
    keywords: [
      ...COMMON_FR_KEYWORDS,
      'préparation entretien pilote El Al Arkia Israir Wizz Air',
      'séance PRO Boeing 737',
    ],
  },
  groundSchool: {
    title: 'École au sol FAA en Israël — PPL, IFR et CPL | SimDream Tel-Aviv',
    description:
      `École au sol FAA à Tel-Aviv, en ligne ou hybride : PPL (${F.gsPplWeeks} sem. · ${F.gsPplHours} h · ${F.gsPplPrice}), IFR (${F.gsIfrWeeks} sem. · ${F.gsIfrHours} h · ${F.gsIfrPrice}) et CPL (${F.gsCplWeeks} sem. · ${F.gsCplHours} h · ${F.gsCplPrice}) avec programme complet et inscription en ligne.`,
    keywords: [
      ...COMMON_FR_KEYWORDS,
      'école au sol FAA Israël',
      'préparation examen FAA PPL IFR CPL',
      'préparation examen oral FAA Private Pilot',
      'oral blanc FAA PPL Israël',
    ],
  },
  fearOfFlying: {
    title: 'Surmonter la peur de l’avion à Tel-Aviv | SimDream avec commandant',
    description:
      `Séance privée et apaisante de ${F.fofMin} min (${F.fofPrice}) dans notre cockpit Boeing 737 MAX 1:1 à Tel-Aviv. Comprenez chaque bruit et turbulence à votre rythme. Coaching aéronautique, non médical ; co-animation optionnelle avec thérapeute TCC agréé (supplément ${F.cbtAddonPrice}).`,
    keywords: [
      ...COMMON_FR_KEYWORDS,
      'peur de l’avion Tel-Aviv',
      'stage aérophobie simulateur Israël',
      'peur de l’avion TCC Tel-Aviv',
    ],
  },
  workshops: {
    title: 'Ateliers CRM d’entreprise et leadership en cockpit | SimDream Tel-Aviv',
    description:
      'Ateliers de team-building et Crew Resource Management (CRM) pour dirigeants et équipes dans un cockpit Boeing 737 MAX 1:1 au cœur de Tel-Aviv : communication sous pression et prise de décision.',
    keywords: [
      ...COMMON_FR_KEYWORDS,
      'team building Tel-Aviv',
      'atelier CRM entreprise Israël',
    ],
  },
  vouchers: {
    title: 'Cadeau homme, conjoint et famille — Simulateur 737 MAX | SimDream',
    description:
      `Cadeau original pour homme, conjoint, partenaire ou famille — envoi immédiat par e-mail pour une idée de dernière minute. Certificats cadeaux en simulateur Boeing 737 MAX (${F.discovery30Price}–${F.grand120Price}, valables 2 ans) ou cartes cadeaux numériques (${F.giftCardMin}–${F.giftCardMax}, valables 5 ans).`,
    keywords: [
      ...COMMON_FR_KEYWORDS,
      'cadeau homme Tel-Aviv',
      'cadeau dernière minute e-mail Israël',
      'certificat cadeau simulateur de vol Israël',
      'carte cadeau avion Tel-Aviv',
    ],
  },
  contact: {
    title: 'Accès, horaires & parking à Tel-Aviv — Gershon Shatz 36 | SimDream',
    description:
      `SimDream à Montefiore, centre de Tel-Aviv (${F.streetEn}) : 4 min à pied du tramway Yehudit, 9 min de la gare HaShalom / Azrieli. Horaires : dim–jeu ${F.sunThuRange}, ven ${F.fridayRange}, sam ${F.saturdayRange}. Tél. ${F.phoneDisplay}, ${F.email}.`,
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
      `Conditions officielles de ${F.legalNameEn} (N° d’enregistrement ${F.regNumber}) au ${F.streetEn}, Tel-Aviv : réservation dès ${F.bookingAge} ans, pilote dès ${F.minAge} ans (${F.adultRange} avec adulte), arrivée ${F.arriveEarlyMin} min avant, report gratuit ${F.freeRescheduleHours} h.`,
    keywords: [
      ...COMMON_FR_KEYWORDS,
      'règlement Sim Dream',
      'conditions annulation simulateur',
    ],
  },
  privacy: {
    title: 'Politique de confidentialité et cookies | SimDream',
    description:
      `Politique de confidentialité de ${F.legalNameEn} (N° d’enregistrement ${F.regNumber}) : protection des données de réservation, sécurité des paiements, préférences cookies et droits selon la loi israélienne.`,
    keywords: [
      ...COMMON_FR_KEYWORDS,
      'politique de confidentialité Sim Dream',
    ],
  },
  accessibility: {
    title: 'Déclaration d’accessibilité | SimDream',
    description:
      `Déclaration d’accessibilité de ${F.legalNameEn} (N° d’enregistrement ${F.regNumber}) : conformité web WCAG 2.1 AA / IS 5568, accès physique au centre au ${F.streetEn}, Tel-Aviv, contact ${F.phoneDisplay}.`,
    keywords: [
      ...COMMON_FR_KEYWORDS,
      'accessibilité SimDream Tel-Aviv',
    ],
  },
};
