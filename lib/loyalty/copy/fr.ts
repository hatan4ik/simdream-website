import type { CrewClubCopy } from './types';

export const CREW_CLUB_COPY_FR: CrewClubCopy = {
  heroEyebrow: 'Sim Dream Tel Aviv · Fidélité et parrainage',
  heroTitle: 'SimDream Crew Club',
  heroLead:
    'Des Flight Points clairs et durables pour les pilotes réguliers sur Boeing 737 MAX : gagnez 1 Flight Point pour chaque ₪1 réglé sur les vols individuels et les parcours de vol au plein tarif, en plus de vos bonus d’inscription, réseaux sociaux et anniversaire — sans jamais expirer.',
  neverExpireBadge: 'Vos Flight Points n’expirent jamais',
  neverExpireNote: 'Aucune perte pour inactivité — points, bons et cartes cadeaux inclus.',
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
    'Chaque ₪1 réglé sur un vol individuel ou un parcours de vol au plein tarif rapporte 1 Flight Point (taux fixe 1× sur les parcours de vol ; 0 pt sur les commandes remisées ou avec coupon). Complétez votre solde avec vos bonus d’inscription, réseaux sociaux et anniversaire.',
  earnEquationLabel: '1 ₪ dépensé = 1 Flight Point',
  earnBaseColumnLabel: 'Cumul de base 1×',
  earnCurrencyColumnLabel: 'Retour sous 90 jours (2×)',
  earnExamples: [
    {
      durationLabel: '30 min (₪450)',
      creditsLabel: '450 pts',
      currencyCreditsLabel: '900 pts',
      packageHint: 'Vol Découverte 30 min (₪450)',
    },
    {
      durationLabel: '60 min (₪690)',
      creditsLabel: '690 pts',
      currencyCreditsLabel: '1 380 pts',
      packageHint: 'Vol Commandant / PRO 60 (950 pts) / Peur de l’avion',
    },
    {
      durationLabel: '90 min (₪850)',
      creditsLabel: '850 pts',
      currencyCreditsLabel: '1 700 pts',
      packageHint: 'Défi des Commandants 90 min / PRO 90 (1 285 pts)',
    },
    {
      durationLabel: 'Parcours de vol',
      creditsLabel: '2 750–5 950 pts',
      currencyCreditsLabel: 'Fixe 1×',
      packageHint: 'Parcours 5×60 (₪2 750) → 2 750 pts · 10×90 (₪5 950) → 5 950 pts',
    },
  ],
  currencyBonusTitle: 'Bonus retour sous 90 jours (2×)',
  currencyBonusBadge: 'Jusqu’à 2× Flight Points',
  currencyBonusBody:
    'Reprenez les commandes pour un nouveau vol individuel au plein tarif dans les 90 jours suivant votre vol précédent et recevez 2× Flight Points. Ce bonus remplace le multiplicateur de rang (plafond strict 2×, jamais cumulé ; les parcours de vol au plein tarif restent au taux fixe 1×).',

  ranksEyebrow: 'Fenêtre glissante de 24 mois',
  ranksTitle: 'Quatre rangs d’équipage pensés pour les vrais pilotes',
  ranksLead:
    'Votre statut est calculé sur 24 mois glissants selon votre nombre de vols ou votre montant dépensé, sans remise à zéro en fin d’année. Les vols individuels au plein tarif et les parcours de vol comptent tous deux pour la qualification.',
  ranksMultiplierLabel: 'Cumul standard',
  ranksQualificationLabel: 'Qualification (24 mois)',
  ranks: [
    {
      id: 'cadet',
      name: 'Cadet',
      qualification: 'Inscription gratuite (0–1 vol)',
      multiplierNote: '1,0× (1 ₪ = 1 pt)',
      perks: [
        'Avantages de bienvenue : 50 pts à l’inscription, 50 pts par réseau suivi sur Instagram, Facebook et TikTok (jusqu’à 150 pts) et 1 siège observateur (jumpseat) offert (valeur ₪90) sur votre premier vol payé dès ₪690',
        'Bonus annuel d’anniversaire de 150 pts et solde de Flight Points sans expiration dans le Flight Deck',
      ],
    },
    {
      id: 'first_officer',
      name: 'Copilote (First Officer)',
      qualification: '2 vols ou ₪1 500 (1 500 pts)',
      multiplierNote: '1,25× (2× sous 90 jours)',
      perks: [
        '1 siège observateur (jumpseat) supplémentaire offert à chaque vol et synthèse numérique de carnet de vol',
        'Bonus annuel d’anniversaire de 250 pts',
      ],
    },
    {
      id: 'captain',
      name: 'Commandant (Captain)',
      qualification: '4 vols, ₪3 500 (3 500 pts) ou un parcours de vol 5 séances',
      multiplierNote: '1,5× (2× sous 90 jours)',
      perks: [
        'Tous les avantages Copilote et 1 crédit annuel de surclassement en heures creuses (60 → 90 min, dim.–mar. 10h00–18h00)',
        'Demande prioritaire de commandant instructeur et bonus annuel d’anniversaire de 400 pts',
      ],
    },
    {
      id: 'fleet_captain',
      name: 'Commandant de flotte (Fleet Captain)',
      qualification: '7 vols, ₪6 000 (6 000 pts) ou un parcours de vol 10 séances',
      multiplierNote: '1,5× (2× sous 90 jours)',
      perks: [
        'Tous les avantages Commandant et 2 crédits annuels de surclassement en heures creuses (60 → 90 min, dim.–mar. 10h00–18h00)',
        'Accès anticipé de 48 h aux créneaux de pointe du vendredi et samedi, et bonus annuel d’anniversaire de 600 pts',
      ],
    },
  ],

  redeemEyebrow: 'Trois façons claires d’utiliser vos points',
  redeemTitle: 'Utilisez vos Flight Points à votre rythme',
  redeemLead:
    'Déduisez directement sur /book (10 pts = ₪1), obtenez jusqu’à +54 % de valeur sur les bons parcours de vol, offrez une carte cadeau de ₪200 à un proche ou choisissez des avantages cockpit.',
  redeemPaths: [
    {
      id: 'checkout_offset',
      title: 'Déduction en 1 clic sur /book',
      badge: '10 pts = ₪1 · max ₪300',
      summary:
        'Appliquez vos Flight Points au paiement à raison de 10 pts = ₪1 (minimum 250 pts = ₪25), jusqu’à 30 % en heures de pointe ou 50 % en heures creuses, plafonné à ₪300 (3 000 pts) par vol individuel. Ce plafond s’applique à la commande — jamais à votre solde restant.',
      highlights: [
        'Jusqu’à 30 % du montant de votre vol à tout moment, plafonné à ₪300 (3 000 pts) par vol individuel',
        'Jusqu’à 50 % en heures creuses (dim.–mar. 10h00–18h00), plafonné à ₪300 (3 000 pts) par vol individuel',
        'Minimum 250 pts (₪25) par paliers de 10 pts sur les vols individuels éligibles au plein tarif',
      ],
    },
    {
      id: 'shareable_voucher',
      title: 'Bons de vol, bons parcours de vol et carte cadeau',
      badge: 'Jusqu’à +54 % sur les parcours',
      summary:
        'Convertissez vos Flight Points dans le Flight Deck en bons Sim Dream à usage unique, transférables et sans expiration — ou créez une carte cadeau officielle de ₪200 pour un proche (réservations uniquement, sans limite de quantité).',
      highlights: [
        'Bons de vol (vols dès ₪450) : 600 pts → ₪50 · 1 000 pts → ₪100 · 1 400 pts → ₪150 · 1 800 pts → ₪200 (max 1 par commande)',
        'Bons parcours de vol (parcours dès ₪2 500, jusqu’à +54 % de valeur) : 1 500 pts → ₪200 · 2 700 pts → ₪400 · 4 200 pts → ₪650 · 5 200 pts → ₪800',
        'Carte cadeau pour un proche : 2 200 pts → carte officielle Sim Dream de ₪200 pour réservations (sans limite de quantité, sans expiration)',
      ],
    },
    {
      id: 'offpeak_upgrades',
      title: 'Avantages cockpit et surclassements en heures creuses',
      badge: 'Jusqu’à +127 % par point',
      summary:
        'Tirez le meilleur parti de chaque point avec un siège observateur (jumpseat) supplémentaire sur tout vol loisir ou des surclassements cockpit du dimanche au mardi de 10h00 à 18h00.',
      highlights: [
        'Siège observateur (jumpseat) supplémentaire pour 450 pts (valeur ₪90 — tout vol loisir)',
        'Extension +30 min en heures creuses (60 → 90 min) pour 900 pts (valeur ₪160 · dim.–mar. 10h00–18h00)',
        'Module démarrage Cold & Dark ou X-Wind/IFR pour 1 100 pts (valeur ₪200–₪250 · dim.–mar. 10h00–18h00)',
      ],
    },
  ],
  upgradesTableTitle: 'Barème des avantages cockpit',
  upgradesColReward: 'Surclassement cockpit',
  upgradesColCredits: 'Flight Points',
  upgradesColValue: 'Valeur catalogue',
  upgradesColWindow: 'Créneau éligible',
  upgrades: [
    { id: 'extra_jumpseat', title: 'Siège observateur (jumpseat) supplémentaire', valueLabel: '₪90', windowLabel: 'Tout vol loisir' },
    { id: 'offpeak_plus_30m', title: 'Extension +30 min en heures creuses (60 → 90 min)', valueLabel: '₪160', windowLabel: 'Dim.–mar. 10h00–18h00' },
    { id: 'offpeak_module', title: 'Module démarrage Cold & Dark ou X-Wind/IFR', valueLabel: '₪200–₪250', windowLabel: 'Dim.–mar. 10h00–18h00' },
  ],

  wingmanEyebrow: 'Parrainage Wingman et avantage de bienvenue',
  wingmanTitle: 'Offrez ₪50, recevez une vraie carte cadeau de ₪100',
  wingmanLead:
    'Après votre premier vol payé et terminé, débloquez votre lien personnel Wingman dans le Flight Deck. Vos proches choisissent eux-mêmes de participer — zéro spam.',
  wingmanFriendTitle: 'Votre ami reçoit',
  wingmanFriendAmount: 'Code promo ₪50',
  wingmanFriendBody:
    'Réservé à un tout nouveau client Sim Dream sur son premier vol payé de 60 min ou plus. Non cumulable avec l’offre anniversaire ou d’autres remises.',
  wingmanReferrerTitle: 'Vous recevez automatiquement',
  wingmanReferrerAmount: 'Carte cadeau ₪100',
  wingmanReferrerBody:
    'Envoyée par e-mail 24 h après le premier vol payé (60 min ou plus) de votre ami, sans annulation ni remboursement — valeur réelle en shekels sans expiration.',
  wingmanCapNote: 'Jusqu’à 10 parrainages récompensés par année civile (jusqu’à ₪1 000 par an). Auto-parrainage et doublons exclus.',
  welcomePerkEyebrow: 'Avantage inscription vérifiée',
  welcomePerkTitle: '50 points bonus et siège observateur (jumpseat) offert (valeur ₪90)',
  welcomePerkBody:
    'Créez un compte vérifié dans le Flight Deck pour recevoir 50 Flight Points immédiatement (et jusqu’à 150 pts en suivant nos réseaux sociaux) et inviter un observateur supplémentaire gratuitement lors de votre premier vol payé de ₪690 ou plus.',

  finePrintTitle: 'Une seule offre par réservation et règles clés',
  finePrintItems: [
    'Une seule offre par réservation : déduction de Flight Points, bons de vol (₪50/₪100/₪150/₪200), bons parcours de vol (₪200/₪400/₪650/₪800, max 1 par commande), code Wingman de ₪50, offre anniversaire (10 % / 15 %), vol de journée 45 min et parcours de vol ne se cumulent pas.',
    'Les vols individuels et parcours de vol au plein tarif rapportent 1 Flight Point par ₪1 payé (taux fixe 1× sur les parcours ; jusqu’à 1,5× par rang ou 2× sous 90 jours sur les vols individuels) et comptent pour le rang sur 24 mois. Toute commande avec remise, code promo, bon, points utilisés, vol de journée 45 min, carte cadeau ou atelier entreprise rapporte 0 nouveau point.',
    'Les Flight Points, bons de vol, bons parcours de vol, cartes cadeaux pour un proche de ₪200 (2 200 pts, réservations uniquement, sans limite de quantité) et cartes Wingman n’expirent jamais. La déduction directe (10 pts = ₪1) est plafonnée à ₪300 (3 000 pts) par vol individuel et non convertible en espèces.',
    'La carte cadeau Wingman de ₪100 est envoyée 24 h après le premier vol payé de 60 min ou plus du filleul, hors annulation ou remboursement (plafond de 10 par année civile).',
    'Sim Dream peut ajuster les modalités avec préavis dans les Conditions générales ; le règlement complet figure à l’article 16 (/rules#loyalty).',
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
        'Non. Les Flight Points cumulés, les bons de vol, les bons parcours de vol, les cartes cadeaux pour un proche et les cartes Wingman n’expirent jamais. Seuls le rang d’équipage (24 mois glissants) et le Bonus retour sous 90 jours (2×) dépendent de votre rythme de vol.',
    },
    {
      question: 'Comment cumuler des Flight Points sur les vols, parcours et bonus ?',
      answer:
        'Chaque ₪1 dépensé sur un vol individuel ou un parcours de vol éligible au plein tarif rapporte 1 Flight Point : 30 min (₪450) → 450 pts, 60 min (₪690) → 690 pts, 90 min (₪850) → 850 pts, parcours 5×60 (₪2 750) → 2 750 pts et parcours 10×90 (₪5 950) → 5 950 pts (jusqu’à 1,5× par rang ou 2× sous 90 jours sur les vols individuels ; fixe 1× sur les parcours). Ajoutez 50 pts à l’inscription, 50 pts par réseau suivi sur Instagram, Facebook et TikTok et 150 à 600 pts d’anniversaire selon votre rang. Les commandes remisées ou avec coupon rapportent 0 pt.',
    },
    {
      question: 'Puis-je cumuler les Flight Points avec l’offre anniversaire ou un code promo ?',
      answer:
        'Non. Sim Dream applique une seule offre par réservation : la déduction directe (10 pts = ₪1, min 250 pts = ₪25) est plafonnée à 30 % en pointe ou 50 % en heures creuses jusqu’à ₪300 (3 000 pts) par vol, et ne se cumule pas avec la remise anniversaire, un code promo, un bon ou le vol de journée 45 min. Les commandes remisées génèrent 0 nouveau point.',
    },
    {
      question: 'Comment fonctionnent les bons par paliers et la carte cadeau pour un proche ?',
      answer:
        'Dans le Flight Deck, convertissez vos points en coupons Sim Dream à usage unique, non cumulables et sans expiration (max 1 par commande) : bons de vol dès ₪450 (600 pts → ₪50, 1 000 pts → ₪100, 1 400 pts → ₪150, 1 800 pts → ₪200) ou bons parcours de vol dès ₪2 500 avec jusqu’à +54 % de valeur par point (1 500 pts → ₪200, 2 700 pts → ₪400, 4 200 pts → ₪650, 5 200 pts → ₪800). Vous pouvez aussi convertir 2 200 pts en carte cadeau officielle Sim Dream de ₪200 pour un proche (réservations uniquement, sans limite de quantité).',
    },
    {
      question: 'Quand vais-je recevoir ma carte cadeau Wingman de ₪100 ?',
      answer:
        'Votre lien personnel se débloque après votre premier vol payé et terminé. Dès qu’un proche qui découvre Sim Dream boucle son premier vol payé de 60 min ou plus avec votre code de ₪50, votre carte cadeau de ₪100 est envoyée automatiquement 24 h après le vol (jusqu’à 10 parrainages par an).',
    },
  ],

  ctaTitle: 'Prêt à cumuler vos premiers Flight Points ?',
  ctaBody: 'Réservez votre prochaine séance sur Boeing 737 MAX ou ouvrez votre Flight Deck.',
  ctaPrimary: 'Réserver un vol',
  ctaSecondary: 'Ouvrir le Flight Deck',
};
