import type { CrewClubCopy } from './types';

export const CREW_CLUB_COPY_FR: CrewClubCopy = {
  heroEyebrow: 'Sim Dream Tel Aviv • Fidélité et parrainage',
  heroTitle: 'SimDream Crew Club',
  heroLead:
    'Des Flight Points clairs et généreux pour les pilotes réguliers sur Boeing 737 MAX : gagnez 1 Flight Point pour chaque ₪1 dépensé sur les vols individuels et parcours de vol au plein tarif — plus vos bonus d’inscription, réseaux sociaux et anniversaire — sans jamais expirer.',
  neverExpireBadge: 'Vos Flight Points n’expirent jamais',
  neverExpireNote:
    'Aucune perte pour inactivité et aucune date limite sur les Flight Points gagnés, les bons vol et parcours convertis, les cartes cadeaux ami ou les cartes de parrainage Wingman.',
  bookCta: 'Réserver un vol',
  dashboardCta: 'Ouvrir le Flight Deck',
  jumpEarn: 'Cumul',
  jumpRanks: 'Rangs d’équipage',
  jumpRedeem: 'Utilisation',
  jumpWingman: 'Parrainage Wingman',
  jumpFaq: 'FAQ',

  earnEyebrow: 'Calcul transparent',
  earnTitle: '1 ₪ dépensé = 1 Flight Point',
  earnLead:
    'Effectuez toute séance individuelle éligible au plein tarif — loisir, peur de l’avion ou PRO — ou choisissez un parcours de vol au plein tarif pour cumuler 1 Flight Point par ₪1 payé (taux fixe 1× sur les parcours ; 0 pt sur les commandes remisées ou avec coupon). Démarrez avec +50 pts à l’inscription, +50 pts par réseau suivi sur Instagram, Facebook et TikTok (+150 pts au total) et un bonus d’anniversaire de +150 à +600 pts selon votre rang.',
  earnEquationLabel: 'Flight Points (1 ₪ dépensé = 1 pt)',
  earnBaseColumnLabel: 'Cumul de base 1×',
  earnCurrencyColumnLabel: 'Bonus 90 jours (2×)',
  earnExamples: [
    { durationLabel: '30m (₪450)', creditsLabel: '450 pts', currencyCreditsLabel: '900 pts', packageHint: 'Découverte 30m (₪450)' },
    { durationLabel: '60m (₪690)', creditsLabel: '690 pts', currencyCreditsLabel: '1,380 pts', packageHint: 'Commandant 60m / PRO (950 pts) / Sérénité' },
    { durationLabel: '90m (₪850)', creditsLabel: '850 pts', currencyCreditsLabel: '1,700 pts', packageHint: 'Aviateur Ultime 90m / PRO 90m (1,285 pts)' },
    { durationLabel: 'Parcours de vol', creditsLabel: '2,750–5,950 pts', currencyCreditsLabel: 'Fixe 1×', packageHint: 'Parcours 5×60 ₪2,750 → 2,750 pts · Parcours 10×90 ₪5,950 → 5,950 pts' },
  ],
  currencyBonusTitle: 'Accélérateur « Maintien de compétence » 90 jours — 2×',
  currencyBonusBadge: 'Jusqu’à 2× Flight Points',
  currencyBonusBody:
    'Effectuez votre prochain vol individuel éligible au plein tarif dans les 90 jours suivant votre vol terminé précédent pour recevoir 2× Flight Points. Le bonus 2× remplace le multiplicateur de rang (plafond strict 2×, jamais cumulé ; les parcours au plein tarif restent au taux fixe 1×).',

  ranksEyebrow: 'Fenêtre glissante de 24 mois',
  ranksTitle: 'Quatre rangs d’équipage pensés pour les vrais pilotes',
  ranksLead:
    'Votre statut est évalué sur 24 mois glissants avec des seuils alignés sur vos dépenses afin de préserver vos acquis d’une année sur l’autre. Les vols individuels au plein tarif et les parcours prépayés comptent tous deux pour la qualification.',
  ranksMultiplierLabel: 'Cumul standard',
  ranksQualificationLabel: 'Qualification (24 mois)',
  ranks: [
    {
      id: 'cadet',
      name: 'Cadet',
      qualification: 'Inscription gratuite (0–1 vol)',
      multiplierNote: 'Cumul de base 1.0× (1 ₪ = 1 pt)',
      perks: [
        'Avantages de bienvenue : +50 pts à l’inscription, jusqu’à +150 pts pour les réseaux sociaux et 1 siège observateur (jumpseat) offert (valeur ₪90) sur votre premier vol payé dès ₪690',
        '+150 pts de bonus annuel d’anniversaire et solde de Flight Points sans expiration dans le Flight Deck',
      ],
    },
    {
      id: 'first_officer',
      name: 'Copilote (First Officer)',
      qualification: '2 vols ou ₪1,500 (1,500 pts)',
      multiplierNote: 'Cumul standard 1.25× (2× sous 90 jours)',
      perks: [
        '1 siège observateur (jumpseat) supplémentaire offert à chaque vol + synthèse numérique de carnet de vol',
        '+250 pts de bonus annuel d’anniversaire',
      ],
    },
    {
      id: 'captain',
      name: 'Commandant (Captain)',
      qualification: '4 vols, ₪3,500 (3,500 pts) ou un parcours 5 vols',
      multiplierNote: 'Cumul standard 1.5× (2× sous 90 jours)',
      perks: [
        'Tous les avantages Copilote + 1 crédit annuel de surclassement hors pointe (60m→90m, dim.–mar. 10:00–18:00)',
        'Demande prioritaire de commandant instructeur + +400 pts de bonus annuel d’anniversaire',
      ],
    },
    {
      id: 'fleet_captain',
      name: 'Commandant de flotte (Fleet Captain)',
      qualification: '7 vols, ₪6,000 (6,000 pts) ou un parcours 10 vols',
      multiplierNote: 'Cumul standard 1.5× (2× sous 90 jours)',
      perks: [
        'Tous les avantages Commandant + 2 crédits annuels de surclassement hors pointe (60m→90m, dim.–mar. 10:00–18:00)',
        'Accès anticipé de 48h aux créneaux de pointe du vendredi/samedi + +600 pts de bonus annuel d’anniversaire',
      ],
    },
  ],

  redeemEyebrow: 'Trois façons claires d’utiliser vos points',
  redeemTitle: 'Utilisez vos Flight Points à votre rythme',
  redeemLead:
    'Déduisez directement sur /book (10 pts = ₪1), obtenez jusqu’à +45% de valeur en plus sur les bons de parcours, offrez une carte cadeau ami de ₪200 ou choisissez des avantages cockpit.',
  redeemPaths: [
    {
      id: 'checkout_offset',
      title: 'Déduction en 1 clic sur /book (10 pts = ₪1)',
      badge: '10 pts = ₪1 • Jusqu’à 30% pointe / 50% hors pointe (max ₪300)',
      summary:
        'Appliquez vos Flight Points au paiement à raison de 10 pts = ₪1 (minimum 250 pts = ₪25), jusqu’à 30% en pointe ou 50% hors pointe, plafonné à ₪300 (3,000 pts) max par vol individuel. Le plafond porte sur la commande — jamais sur votre solde restant.',
      highlights: [
        'Jusqu’à 30% du sous-total de votre vol à tout moment, plafonné à ₪300 (3,000 pts) par vol individuel',
        'Jusqu’à 50% en heures creuses (dim.–mar. 10:00–18:00), plafonné à ₪300 (3,000 pts) par vol individuel',
        'Minimum 250 pts (₪25) par paliers de 10 pts sur les vols individuels éligibles au plein tarif',
      ],
    },
    {
      id: 'shareable_voucher',
      title: 'Bons vol & parcours par paliers et carte cadeau ami',
      badge: 'Jusqu’à +45% de valeur bonus sur les parcours',
      summary:
        'Convertissez vos Flight Points acquis dans le Flight Deck en coupons Sim Dream à usage unique, transférables, non cumulables et sans expiration — ou émettez une carte cadeau ami officielle de ₪200 (réservations uniquement, 1 tous les 30 jours).',
      highlights: [
        'Bons vol (vols dès ₪450) : 600 pts → ₪50 · 1,000 pts → ₪100 · 1,800 pts → ₪200 (max 1/commande)',
        'Bons parcours de vol (parcours dès ₪2,500, jusqu’à +45% de valeur bonus) : 1,500 pts → ₪200 · 2,700 pts → ₪400 · 5,200 pts → ₪800',
        'Carte cadeau ami plafonnée : 2,200 pts → carte officielle Sim Dream de ₪200 pour réservations (1 tous les 30 jours, sans expiration)',
      ],
    },
    {
      id: 'offpeak_upgrades',
      title: 'Avantages cockpit et surclassements hors pointe',
      badge: 'Jusqu’à +127% de valeur par point',
      summary:
        'Tirez le meilleur parti de chaque point avec un siège observateur supplémentaire sur tout créneau loisir ou des surclassements cockpit du dimanche au mardi de 10:00–18:00.',
      highlights: [
        'Siège observateur (jumpseat) supplémentaire pour 450 pts (valeur ₪90 — tout créneau loisir)',
        'Extension hors pointe +30m (60m→90m) pour 900 pts (valeur ₪160 · dim.–mar. 10:00–18:00)',
        'Module démarrage Cold & Dark ou X-Wind/IFR pour 1,100 pts (valeur ₪200–₪250 · dim.–mar. 10:00–18:00)',
      ],
    },
  ],
  upgradesTableTitle: 'Barème des avantages cockpit',
  upgradesColReward: 'Surclassement cockpit',
  upgradesColCredits: 'Flight Points',
  upgradesColValue: 'Valeur catalogue',
  upgradesColWindow: 'Créneau éligible',
  upgrades: [
    { id: 'extra_jumpseat', title: 'Siège observateur (jumpseat) supplémentaire (450 pts)', valueLabel: '₪90', windowLabel: 'Tout créneau loisir' },
    { id: 'offpeak_plus_30m', title: 'Extension hors pointe +30m (60m→90m · 900 pts)', valueLabel: '₪160', windowLabel: 'Dim.–mar. 10:00–18:00' },
    { id: 'offpeak_module', title: 'Module démarrage Cold & Dark ou X-Wind/IFR (1,100 pts)', valueLabel: '₪200–₪250', windowLabel: 'Dim.–mar. 10:00–18:00' },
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
  welcomePerkTitle: '+50 points bonus et siège observateur offert (valeur ₪90)',
  welcomePerkBody:
    'Créez un compte vérifié dans le Flight Deck pour recevoir +50 Flight Points immédiatement (plus jusqu’à +150 pts en suivant nos réseaux sociaux) et inviter un observateur supplémentaire gratuitement lors de votre premier vol payé de ₪690 ou plus.',

  finePrintTitle: 'Une seule offre par réservation et règles clés',
  finePrintItems: [
    'Une seule offre par réservation (pas de cumul) : déduction de Flight Points, bons vol (₪50/₪100/₪200) ou parcours (₪200/₪400/₪800, max 1/commande), code Wingman de ₪50, offre anniversaire (10%/15%), vol journée 45m et parcours de vol ne se cumulent pas sur une même commande.',
    'Les vols individuels éligibles et parcours de vol au plein tarif rapportent 1 Flight Point par ₪1 payé (taux fixe 1× sur les parcours ; jusqu’à 1.5× selon le rang ou 2× sous 90 jours sur les vols individuels) et comptent pour le rang sur 24 mois. Toute commande avec remise, code promo, bon, utilisation de points, vol journée 45m, achat de carte cadeau ou atelier entreprise rapporte 0 nouveau point.',
    'Les Flight Points, bons vol et parcours convertis, cartes cadeaux ami de ₪200 (2,200 pts, réservations uniquement, max 1 tous les 30 jours) et cartes de parrainage Wingman n’expirent jamais. La déduction directe (10 pts = ₪1) est plafonnée à ₪300 (3,000 pts) max par vol individuel ; les Flight Points ne sont pas remboursables en espèces.',
    'La carte cadeau Wingman de ₪100 est émise strictement 24h après la fin du premier vol payé de 60m+ du filleul, hors annulation ou remboursement (plafond de 10 par année civile).',
    'Sim Dream peut ajuster les modalités avec préavis dans les Conditions générales. Les règles complètes figurent à l’article 16 (/rules#loyalty).',
  ],
  finePrintRulesLink: 'Lire les conditions complètes du Crew Club',
  finePrintOffersLink: 'Comparer toutes les offres en cours',

  faqEyebrow: 'Questions Crew Club',
  faqTitle: 'Questions fréquentes',
  faqLead: 'Des réponses claires sur le cumul, l’utilisation, les rangs et le parrainage.',
  faqs: [
    {
      question: 'Les Flight Points SimDream expirent-ils un jour ?',
      answer:
        'Non. Les Flight Points acquis, les bons vol et parcours convertis, les cartes cadeaux ami et les cartes de parrainage Wingman n’expirent jamais. Seuls le rang d’équipage (24 mois glissants) et le bonus 2× (90 jours) reposent sur des fenêtres d’activité.',
    },
    {
      question: 'Comment cumuler des Flight Points sur les vols, parcours et bonus ?',
      answer:
        'Chaque ₪1 dépensé sur un vol individuel ou parcours de vol éligible au plein tarif rapporte 1 Flight Point : 30m (₪450) → 450 pts, 60m (₪690) → 690 pts, 90m (₪850) → 850 pts, parcours 5×60 (₪2,750) → 2,750 pts et parcours 10×90 (₪5,950) → 5,950 pts (jusqu’à 1.5× par rang ou 2× sous 90 jours sur les vols individuels ; fixe 1× sur les parcours). Ajoutez +50 pts à l’inscription, +50 pts × 3 pour nos réseaux sociaux et +150 à +600 pts d’anniversaire selon votre rang. Les commandes remisées ou avec coupon rapportent 0 pt.',
    },
    {
      question: 'Puis-je cumuler les Flight Points avec l’offre anniversaire ou un code promo ?',
      answer:
        'Non. Sim Dream applique une seule offre par réservation : la déduction directe (10 pts = ₪1, min 250 pts = ₪25) est plafonnée à 30% en pointe ou 50% hors pointe jusqu’à ₪300 (3,000 pts) max par vol, et ne se cumule pas avec la remise anniversaire, un code promo, un bon ou le vol journée 45m. Les commandes remisées génèrent 0 nouveau point.',
    },
    {
      question: 'Comment fonctionnent les bons par paliers et la carte cadeau ami ?',
      answer:
        'Dans le Flight Deck, convertissez vos points acquis en coupons Sim Dream à usage unique, non cumulables et sans expiration (max 1/commande) : bons vol (600 pts → ₪50, 1,000 pts → ₪100, 1,800 pts → ₪200 dès ₪450) ou bons parcours très avantageux (1,500 pts → ₪200, 2,700 pts → ₪400, 5,200 pts → ₪800 dès ₪2,500 — jusqu’à +45% de valeur en plus par point). Vous pouvez aussi convertir 2,200 pts en carte cadeau officielle Sim Dream de ₪200 pour un ami (réservations uniquement, 1 tous les 30 jours).',
    },
    {
      question: 'Quand vais-je recevoir ma carte cadeau Wingman de ₪100 ?',
      answer:
        'Votre lien personnel se débloque après votre premier vol payé et réalisé. Dès qu’un nouvel ami effectue son premier vol payé de 60m+ avec votre code de ₪50, votre carte cadeau de ₪100 est envoyée automatiquement 24h après la fin du vol (jusqu’à 10 parrainages par an).',
    },
  ],

  ctaTitle: 'Prêt à cumuler vos premiers Flight Points ?',
  ctaBody: 'Réservez votre prochaine séance sur Boeing 737 MAX ou ouvrez votre Flight Deck.',
  ctaPrimary: 'Réserver un vol',
  ctaSecondary: 'Ouvrir le Flight Deck',
};
