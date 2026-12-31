import type { LegalBody } from '../types';

/**
 * Rules Chapter 24 (SimDream Crew Club & Wingman Referrals) in French.
 * Harmonized with the 2026.12 Terms (clauses 16.2, 16.9, 4.26 and 5.5).
 */
const RULES_EXTRA_FR: LegalBody = {
  sections: [
    {
      id: 'loyalty',
      clauses: [
        {
          number: '24.1',
          text: 'Dans le SimDream Crew Club, 1 ₪ dépensé = 1 Flight Point, crédité après réalisation des vols individuels éligibles et parcours Flight Tracks au tarif plein (plus les bonus d’engagement facultatifs : +50 pts à l’inscription, +50 pts par réseau social suivi jusqu’à +150 pts, et +150 à +600 pts annuels d’anniversaire selon le rang). Les Flight Points ne constituent pas des espèces, ne peuvent pas être retirés et n’expirent jamais ; seules la période glissante de 24 mois des rangs d’équipage (1,500 / 3,500 / 6,000 pts ou vols/parcours) et la prime de régularité 2× sur 90 jours (vols individuels uniquement) utilisent des fenêtres glissantes.',
          action: { href: '/crew-club', label: 'Découvrir le SimDream Crew Club' },
          added: true,
        },
        {
          number: '24.2',
          text: 'Les commandes de forfaits Flight Tracks au tarif plein rapportent un taux fixe de 1 Flight Point par ₪1 payé (1×, sans multiplicateur) ; les commandes de forfaits avec remise ou coupon rapportent 0 point. Conformément à la règle de non-cumul de l’article 16.2 et sous réserve des protections légales d’utilisation des bons prévues à l’article 16.9, une seule offre s’applique par réservation : les Flight Points ne peuvent être ni cumulés ni utilisés avec les remises d’anniversaire (10 %/15 %), les codes promo, les bons, l’offre de journée 45 minutes, l’achat de cartes cadeaux (Gift Cards) ou les ateliers d’entreprise.',
          added: true,
        },
        {
          number: '24.3',
          text: 'La déduction directe au paiement sur les vols individuels éligibles s’effectue à raison de 10 pts = ₪1 par shekels entiers (minimum 250 pts = ₪25), plafonnée à 30 % du sous-total en heures pleines ou à 50 % en heures creuses (dim.–mar., 10:00–18:00), dans la limite maximale de ₪300 (3,000 pts) par vol individuel, ou contre des avantages cockpit (450 pts siège observateur supplémentaire, 900 pts extension hors pointe +30m, 1,100 pts module Cold & Dark ou X-Wind/IFR hors pointe). Les points acquis peuvent également être convertis en bons fidélité Sim Dream Crew Club à usage unique, transférables, non cumulables et sans expiration (max 1 par commande) : bons vol (600 pts → ₪50, 1,000 pts → ₪100, 1,400 pts → ₪150, 1,800 pts → ₪200 dès ₪450) ou bons parcours Flight Track (1,500 pts → ₪200, 2,700 pts → ₪400, 4,200 pts → ₪650, 5,200 pts → ₪800 dès ₪2,500), ou en carte cadeau ami de ₪200 réservée aux réservations de vol (2,200 pts, sans limite de quantité, sans expiration).',
          added: true,
        },
        {
          number: '24.4',
          text: 'Dans le cadre du parrainage Wingman, un nouveau pilote strictement inédit (vérifié par e-mail, téléphone et compte) reçoit un code promo de ₪50 sur son premier vol payé d’au moins 60 minutes. 24 heures après la réalisation de ce vol sans annulation ni remboursement, le parrain reçoit automatiquement une carte cadeau numérique de ₪100 sans expiration, dans la limite de 1 000 parrainages récompensés par année civile ; l’auto-parrainage, les comptes multiples ou tout abus entraînent la révocation.',
          added: true,
        },
        {
          number: '24.5',
          text: 'L’annulation ou le remboursement d’un vol ou d’un parcours Flight Track annule les Flight Points en attente ou gagnés sur cette commande et restitue les points utilisés. SimDream peut mettre à jour les règles du programme pour l’avenir via /rules#loyalty et /crew-club sans révoquer les soldes déjà acquis. Rien dans le présent chapitre 24 ne déroge aux droits légaux impératifs et inaliénables des consommateurs.',
          added: true,
        },
      ],
    },
  ],
};

export default RULES_EXTRA_FR;
