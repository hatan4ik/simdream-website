import type { CrewClubCopy } from './types';

export const CREW_CLUB_COPY_FR: CrewClubCopy = {
  heroEyebrow: 'Sim Dream Tel Aviv • Fidélité et parrainage',
  heroTitle: 'SimDream Crew Club',
  heroLead:
    'Un programme simple et transparent pour les pilotes réguliers sur Boeing 737 MAX : chaque minute de vol au plein tarif rapporte ₪1 en Flight Credits, sans jamais expirer.',
  neverExpireBadge: 'Vos Flight Credits n’expirent jamais',
  neverExpireNote:
    'Aucune perte pour inactivité et aucune date limite sur les Flight Credits gagnés, les bons convertis ou les cartes cadeaux de parrainage.',
  bookCta: 'Réserver un vol',
  dashboardCta: 'Ouvrir le Flight Deck',
  jumpEarn: 'Cumul',
  jumpRanks: 'Rangs d’équipage',
  jumpRedeem: 'Utilisation',
  jumpWingman: 'Parrainage Wingman',
  jumpFaq: 'FAQ',

  earnEyebrow: 'Calcul transparent',
  earnTitle: '1 minute de vol = ₪1 en Flight Credits',
  earnLead:
    'Effectuez n’importe quelle séance individuelle éligible au plein tarif — loisir, peur de l’avion ou PRO — et cumulez des Flight Credits à 1:1 selon vos minutes de vol payées.',
  earnEquationLabel: 'Flight Credits (1 min de vol = ₪1)',
  earnBaseColumnLabel: 'Cumul de base 1×',
  earnCurrencyColumnLabel: 'Bonus 90 jours (2×)',
  earnExamples: [
    { durationLabel: '30m', creditsLabel: '₪30', currencyCreditsLabel: '₪60', packageHint: 'Découverte 30m (₪450)' },
    { durationLabel: '60m', creditsLabel: '₪60', currencyCreditsLabel: '₪120', packageHint: 'Commandant 60m / PRO / Sérénité' },
    { durationLabel: '90m', creditsLabel: '₪90', currencyCreditsLabel: '₪180', packageHint: 'Aviateur Ultime 90m / PRO 90m' },
    { durationLabel: '120m', creditsLabel: '₪120', currencyCreditsLabel: '₪240', packageHint: 'Grande Odyssée 120m / PRO 120m' },
  ],
  currencyBonusTitle: 'Accélérateur « Maintien de compétence » 90 jours — 2×',
  currencyBonusBadge: 'Jusqu’à 2× Flight Credits',
  currencyBonusBody:
    'Effectuez votre prochain vol éligible au plein tarif dans les 90 jours suivant votre vol terminé précédent pour recevoir 2× Flight Credits. Le bonus 2× remplace le multiplicateur de rang (plafond strict 2×, jamais cumulé).',

  ranksEyebrow: 'Fenêtre glissante de 24 mois',
  ranksTitle: 'Quatre rangs d’équipage pensés pour les vrais pilotes',
  ranksLead:
    'Votre statut est évalué sur 24 mois glissants afin de préserver vos acquis d’une année sur l’autre. Les vols individuels au plein tarif et les parcours de vol prépayés comptent tous deux pour la qualification.',
  ranksMultiplierLabel: 'Cumul standard',
  ranksQualificationLabel: 'Qualification (24 mois)',
  ranks: [
    {
      id: 'cadet',
      name: 'Cadet',
      qualification: 'Inscription gratuite (0–1 vol)',
      multiplierNote: 'Cumul de base 1.0× (1m = ₪1)',
      perks: [
        'Avantage de bienvenue : 1 siège observateur (jumpseat) supplémentaire offert (valeur ₪90) sur votre premier vol payé dès ₪690',
        'Suivi permanent de vos Flight Credits sans expiration dans le Flight Deck',
      ],
    },
    {
      id: 'first_officer',
      name: 'Copilote (First Officer)',
      qualification: '2 vols ou ₪1,500',
      multiplierNote: 'Cumul standard 1.25× (2× sous 90 jours)',
      perks: [
        '1 siège observateur (jumpseat) supplémentaire offert à chaque vol',
        'Synthèse numérique de carnet de vol pour vos missions accomplies',
      ],
    },
    {
      id: 'captain',
      name: 'Commandant (Captain)',
      qualification: '4 vols, ₪3,500 ou un parcours 5 vols',
      multiplierNote: 'Cumul standard 1.5× (2× sous 90 jours)',
      perks: [
        'Tous les avantages Copilote inclus',
        '1 crédit annuel de surclassement hors pointe (60m→90m, dim.–mar. 10:00–18:00)',
        'Demande prioritaire de commandant instructeur lors de la planification',
      ],
    },
    {
      id: 'fleet_captain',
      name: 'Commandant de flotte (Fleet Captain)',
      qualification: '7 vols, ₪6,000 ou un parcours 10 vols',
      multiplierNote: 'Cumul standard 1.5× (2× sous 90 jours)',
      perks: [
        'Tous les avantages Commandant inclus',
        '2 crédits annuels de surclassement hors pointe (60m→90m, dim.–mar. 10:00–18:00)',
        'Accès anticipé de 48h aux créneaux de pointe du vendredi et samedi',
      ],
    },
  ],

  redeemEyebrow: 'Trois façons claires d’utiliser vos crédits',
  redeemTitle: 'Utilisez vos Flight Credits à votre rythme',
  redeemLead:
    'Chaque Flight Credit vaut exactement ₪1 : déduction en un clic au paiement, conversion en bon partageable ou surclassements hors pointe dans le cockpit.',
  redeemPaths: [
    {
      id: 'checkout_offset',
      title: 'Déduction en 1 clic sur votre vol',
      badge: 'Jusqu’à 30% en pointe • 50% hors pointe',
      summary:
        'Appliquez vos Flight Credits par shekels entiers au paiement (minimum ₪25). Le plafond porte sur le sous-total de la commande — jamais sur le solde restant — pour utiliser chaque shekel.',
      highlights: [
        'Jusqu’à 30% du sous-total de votre vol à tout moment',
        'Jusqu’à 50% du sous-total en heures creuses (dim.–mar. 10:00–18:00)',
        'Minimum ₪25 sur les vols individuels éligibles au plein tarif',
      ],
    },
    {
      id: 'shareable_voucher',
      title: 'Bon de vol partageable 1:1',
      badge: '₪100 • ₪200 • ₪300',
      summary:
        'Convertissez vos Flight Credits acquis après des vols effectués en code promotionnel unique et transférable à offrir à un proche.',
      highlights: [
        'Paliers fixes à 1:1 : ₪100, ₪200 ou ₪300',
        'Valable sur tout vol éligible dès ₪450, sans date d’expiration',
        'Code promo à usage unique soumis à la règle d’une seule offre par réservation',
      ],
    },
    {
      id: 'offpeak_upgrades',
      title: 'Surclassements cockpit hors pointe',
      badge: 'Jusqu’à +79% de valeur',
      summary:
        'Valorisez davantage vos crédits avec un siège observateur supplémentaire ou des modules cockpit du dimanche au mardi de 10:00–18:00.',
      highlights: [
        'Siège observateur (jumpseat) supplémentaire pour ₪60 de crédits (valeur ₪90)',
        'Extension hors pointe +30m (60m→90m) pour ₪110 de crédits (valeur ₪160)',
        'Module démarrage Cold & Dark ou X-Wind/IFR pour ₪140 de crédits (valeur ₪200–₪250)',
      ],
    },
  ],
  upgradesTableTitle: 'Barème des surclassements',
  upgradesColReward: 'Surclassement cockpit',
  upgradesColCredits: 'Flight Credits',
  upgradesColValue: 'Valeur catalogue',
  upgradesColWindow: 'Créneau éligible',
  upgrades: [
    { id: 'extra_jumpseat', title: 'Siège observateur (jumpseat) supplémentaire', valueLabel: '₪90', windowLabel: 'Tout créneau loisir' },
    { id: 'offpeak_plus_30m', title: 'Extension hors pointe +30m (60m→90m)', valueLabel: '₪160', windowLabel: 'Dim.–mar. 10:00–18:00' },
    { id: 'offpeak_module', title: 'Module démarrage Cold & Dark ou X-Wind/IFR', valueLabel: '₪200–₪250', windowLabel: 'Dim.–mar. 10:00–18:00' },
  ],

  wingmanEyebrow: 'Parrainage Wingman et avantage de bienvenue',
  wingmanTitle: 'Offrez ₪50, recevez une vraie carte cadeau de ₪100',
  wingmanLead:
    'Après votre premier vol payé et effectué, débloquez votre lien personnel Wingman dans le Flight Deck. Vos proches choisissent eux-mêmes de participer — zéro spam.',
  wingmanFriendTitle: 'Votre ami reçoit',
  wingmanFriendAmount: 'Code promo ₪50',
  wingmanFriendBody:
    'Réservé à un tout nouveau client Sim Dream sur son premier vol payé de 60m ou plus. Non cumulable avec l’offre anniversaire ou d’autres remises.',
  wingmanReferrerTitle: 'Vous recevez automatiquement',
  wingmanReferrerAmount: 'Carte cadeau ₪100',
  wingmanReferrerBody:
    'Émise et envoyée par e-mail 24h après la réalisation effective du vol payé (60m+) de votre ami, sans annulation ni remboursement — valeur réelle en shekels sans expiration.',
  wingmanCapNote: 'Jusqu’à 10 parrainages récompensés par année civile (jusqu’à ₪1,000/an). Auto-parrainage et doublons exclus.',
  welcomePerkEyebrow: 'Avantage inscription vérifiée',
  welcomePerkTitle: 'Siège observateur supplémentaire offert (valeur ₪90) dès votre premier vol',
  welcomePerkBody:
    'Créez un compte vérifié dans le Flight Deck et invitez un observateur supplémentaire gratuitement lors de votre premier vol payé de ₪690 ou plus.',

  finePrintTitle: 'Une seule offre par réservation et règles clés',
  finePrintItems: [
    'Une seule offre par réservation (pas de cumul) : Flight Credits, bons convertis, code Wingman de ₪50, offre anniversaire (10%/15%), vol journée 45m et parcours de vol ne se cumulent pas sur une même commande.',
    'Les commandes bénéficiant d’une remise, d’un code promo, d’une utilisation de crédits, du vol journée 45m, d’un parcours de vol, d’un achat de carte cadeau ou d’un atelier entreprise rapportent ₪0 de nouveaux Flight Credits (les parcours comptent pour le rang sur 24 mois).',
    'Les Flight Credits, bons convertis et cartes cadeaux de parrainage n’expirent jamais. Les Flight Credits ne sont pas remboursables en espèces.',
    'La carte cadeau Wingman de ₪100 est émise strictement 24h après la fin du premier vol payé de 60m+ du filleul, hors annulation ou remboursement (plafond de 10 par année civile).',
    'Sim Dream peut ajuster les modalités avec préavis dans les Conditions générales. Les règles complètes figurent dans la section Crew Club de notre règlement.',
  ],
  finePrintRulesLink: 'Lire les conditions complètes du Crew Club',
  finePrintOffersLink: 'Comparer toutes les offres en cours',

  faqEyebrow: 'Questions Crew Club',
  faqTitle: 'Questions fréquentes',
  faqLead: 'Des réponses claires sur le cumul, l’utilisation, les rangs et le parrainage.',
  faqs: [
    {
      question: 'Les Flight Credits SimDream expirent-ils un jour ?',
      answer:
        'Non. Les Flight Credits acquis, les bons de vol partageables convertis et les cartes cadeaux de parrainage Wingman n’expirent jamais. Seuls le rang d’équipage (24 mois glissants) et le bonus 2× (90 jours) reposent sur des fenêtres d’activité.',
    },
    {
      question: 'Comment fonctionne la règle 1 minute de vol = ₪1 ?',
      answer:
        'Chaque vol individuel éligible au plein tarif rapporte ₪1 en Flight Credits par minute payée : 30m rapportent ₪30, 60m rapportent ₪60, 90m rapportent ₪90 et 120m rapportent ₪120. Revoler sous 90 jours double le cumul à 2× (plafond strict 2×).',
    },
    {
      question: 'Puis-je cumuler les Flight Credits avec l’offre anniversaire ou un code promo ?',
      answer:
        'Non. Sim Dream applique la règle d’une seule offre par réservation : vous choisissez les Flight Credits, la remise anniversaire, un code promo, le vol journée 45m ou un parcours de vol. Les commandes remisées ne génèrent pas de nouveaux Flight Credits.',
    },
    {
      question: 'Puis-je partager mes Flight Credits avec un proche ?',
      answer:
        'Oui. Une fois vos crédits validés après un vol effectué, vous pouvez les convertir à 1:1 dans le Flight Deck en bon de vol transférable à usage unique de ₪100, ₪200 ou ₪300, valable dès ₪450 sans expiration.',
    },
    {
      question: 'Quand vais-je recevoir ma carte cadeau Wingman de ₪100 ?',
      answer:
        'Votre lien personnel se débloque après votre premier vol payé et réalisé. Dès qu’un nouvel ami effectue son premier vol payé de 60m+ avec votre code de ₪50, votre carte cadeau de ₪100 est envoyée automatiquement 24h après la fin du vol (jusqu’à 10 parrainages par an).',
    },
  ],

  ctaTitle: 'Prêt à cumuler vos premiers Flight Credits ?',
  ctaBody: 'Réservez votre prochaine séance sur Boeing 737 MAX ou ouvrez votre Flight Deck.',
  ctaPrimary: 'Réserver un vol',
  ctaSecondary: 'Ouvrir le Flight Deck',
};
