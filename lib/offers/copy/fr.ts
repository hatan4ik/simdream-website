import type { OffersCopy } from './types';

export const OFFERS_COPY_FR: OffersCopy = {
  heroEyebrow: 'Sim Dream Tel Aviv • Privilèges du cockpit',
  heroTitle: 'Offres et avantages',
  heroLead: 'Tous les avantages Sim Dream en clair : combien vous économisez, quand chaque offre s’applique et comment elle fonctionne.',
  jumpBirthday: 'Offre anniversaire',
  jumpMore: 'Autres offres',
  jumpTerms: 'Conditions',

  birthdayEyebrow: 'Offre anniversaire',
  birthdayTitle: 'Volez le mois de votre anniversaire et économisez jusqu’à {percent} %',
  birthdayLead:
    'Fêtez votre anniversaire au siège du commandant. Économisez jusqu’à {percent} % sur les vols de loisir complets effectués le mois de votre anniversaire ou dans les {days} jours suivants.',
  birthdayUnavailable: 'La remise anniversaire n’est pas encore appliquée au paiement. Vous pouvez déjà vérifier ci-dessous si vous y avez droit.',
  stepsTitle: 'Comment ça marche',
  steps: [
    { title: 'Indiquez la date de naissance', body: 'Dans « Coordonnées du Commandant de Bord », au paiement, saisissez la date de naissance de la personne qui pilotera.' },
    { title: 'Choisissez la date du vol', body: 'Réservez un vol dans le mois de votre anniversaire ou pendant le délai de {days} jours qui suit, quelle que soit la date de réservation.' },
    { title: 'Voyez la remise avant de payer', body: 'Jusqu’à {percent} % sont déduits du total du vol, options comprises, et apparaissent sur une ligne distincte du récapitulatif.' },
  ],
  exampleTitle: 'Un exemple',
  exampleBody: '{flight} coûte {regular}. Le mois de votre anniversaire, vous payez {total}, soit {saving} de moins.',
  whenTitle: 'Quels vols sont concernés ?',
  whenBody:
    'C’est la date du vol qui compte, pas celle de la réservation. Les vols de loisir complets ouvrent droit à une remise pouvant atteindre {percent} % (hors vol découverte et vol promotionnel de jour). Pour les anniversaires de fin de mois, la fenêtre se prolonge de {days} jours sur le mois suivant.',

  calcTitle: 'Vérifiez votre anniversaire',
  calcIntro: 'Saisissez une date de naissance et une date de vol pour savoir si l’offre s’applique et ce que vous économisez.',
  birthLabel: 'Date de naissance',
  flightLabel: 'Date du vol',
  calcPrivacy: 'Cette vérification s’effectue dans votre navigateur. Rien de ce que vous saisissez n’est conservé ni envoyé.',
  calcPrompt: 'Saisissez les deux dates pour voir le résultat.',
  resultSameMonth: 'Oui. Votre anniversaire tombe le mois de ce vol : jusqu’à {percent} % de remise s’appliquent.',
  resultGraceBefore: 'Oui. Votre anniversaire était peu avant ce vol, dans la limite de {lookback} jours : jusqu’à {percent} % de remise s’appliquent.',
  resultGraceAfter: 'Oui. Votre anniversaire tombe peu après ce vol : jusqu’à {percent} % de remise s’appliquent.',
  resultNone: 'Pas à cette date. Pour cet anniversaire, les vols du {start} au {end} sont éligibles.',
  resultWindow: 'Dates de vol éligibles : du {start} au {end}.',
  tableCaption: 'Ce que vous paieriez avec la remise anniversaire',
  colRegular: 'Prix normal',
  colWithBirthday: 'Avec la remise anniversaire',

  moreTitle: 'Autres offres',
  moreLead: 'Chaque offre est indépendante. Elles ne se cumulent pas entre elles.',
  daytimeBody:
    'Un vol de {minutes} minutes au tarif spécial de {price} sur les créneaux de journée du dimanche au mardi — avec un commandant de ligne en activité à vos côtés et jusqu’à deux sièges observateurs (jumpseats) gratuits dans le cockpit.',
  daytimeCta: 'Réserver ce vol',
  tracksTitle: 'Parcours de vols',
  tracksBody: 'Gagnez en aisance aux commandes grâce à une série de vols guidés par un commandant et économisez jusqu’à {percent} % par rapport aux vols à l’unité.',
  tracksCta: 'Voir les parcours de vols',
  proTracksTitle: 'Parcours professionnels',
  proTracksBody: 'Les parcours multi-séances de préparation aux sélections en compagnie aérienne permettent d’économiser de {min} % à {max} % par rapport aux séances à l’unité.',
  proTracksCta: 'Voir les parcours professionnels',
  vouchersTitle: 'Cadeaux et cartes cadeaux',
  vouchersBody:
    'Offrez un certificat cadeau de vol ou une carte cadeau numérique de {min} à {max}, livrés immédiatement par email. Le bénéficiaire choisit sa date, aucune expérience de vol n’est requise.',
  vouchersCta: 'Voir les idées cadeaux',

  termsTitle: 'Conditions',
  terms: [
    'Une offre à la fois : les offres et codes promo ne se cumulent pas. La remise anniversaire n’est pas cumulable avec un coupon de réduction et ne s’applique ni aux vols découverte, ni au vol promotionnel de jour, ni aux vols payés via un parcours, ni à l’achat d’un cadeau.',
    'Les certificats cadeaux de vol et cartes cadeaux représentent un crédit prépayé — un moyen de paiement, et non une remise promotionnelle. La remise anniversaire est déduite en premier, puis votre crédit cadeau couvre le solde.',
    'La date de naissance est celle du commandant de bord, la personne qui pilotera. L’accès au simulateur est possible dès {minAge} ans, âge à atteindre au plus tard à la date du vol.',
    'L’offre dépend de la date du vol, pas de la date de réservation. Seuls les vols situés dans votre fenêtre d’anniversaire sont éligibles, quel que soit le moment de la réservation.',
    'La remise s’applique au total de la réservation, vol et options compris. Une offre ne bloque pas de date : réservez tôt pour choisir votre créneau.',
    'Sim Dream peut modifier ou mettre fin à une offre à sa discrétion, comme indiqué dans le règlement. Le calculateur de cette page fonctionne dans votre navigateur : rien de ce que vous saisissez n’est conservé ni envoyé.',
  ],
  termsLink: 'Lire le règlement',
  ctaTitle: 'Prêt à prendre place côté commandant ?',
  ctaBody: 'Choisissez votre vol et votre date dans le calendrier de réservation.',
  ctaButton: 'Réserver un vol',
};
