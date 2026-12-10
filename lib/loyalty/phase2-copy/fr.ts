import type { CrewClubPhase2Copy } from './types';

export const CREW_CLUB_PHASE2_COPY_FR: CrewClubPhase2Copy = {
  perks: {
    sectionTitle: 'Avantages actifs de votre rang',
    welcomeJumpseat: 'Bienvenue : 1 siège observateur (jumpseat) offert (premier vol payé dès ₪690)',
    ongoingJumpseat: '1 siège observateur (jumpseat) supplémentaire offert à chaque vol',
    annualUpgrades: 'Surclassements annuels en heures creuses (60 → 90 min) : {count}',
    priorityAccess: 'Accès anticipé de 48 h aux créneaux vendredi et samedi',
  },
  referralDashboard: {
    title: 'Parrainage Wingman',
    subtitle: 'Offrez ₪50 à un nouveau pilote sur son premier vol de 60 min ou plus et recevez une carte cadeau de ₪100.',
    lockedNotice:
      'Terminez votre premier vol payé pour débloquer votre lien personnel de parrainage Wingman.',
    linkLabel: 'Votre lien personnel d’invitation Wingman',
    copyLinkCta: 'Copier le lien',
    copiedLabel: 'Copié',
    annualCapLabel: 'Parrainages récompensés cette année : {used} / {cap}',
    pendingLabel: 'Parrainages en attente : {count} · ₪{amount} après le vol',
    friendGetsLabel: 'Votre ami reçoit (code promo dès 60 min)',
    youGetLabel: 'Vous recevez (carte cadeau 24 h après le vol)',
  },
  referralClaim: {
    badge: 'Invitation Wingman',
    title: 'Recevez votre code promo de ₪50',
    subtitle:
      'Invité par un pilote Sim Dream ? Indiquez vos coordonnées pour recevoir un code promo à usage unique de ₪50 sur votre premier vol payé de 60 min ou plus.',
    nameLabel: 'Votre nom (facultatif)',
    emailLabel: 'Votre e-mail',
    phoneLabel: 'Votre téléphone mobile',
    submitCta: 'Obtenir mon code ₪50',
    submittingLabel: 'Création du code…',
    successTitle: 'Votre code Wingman de ₪50 est prêt',
    successHint:
      'Saisissez ce code lors de la réservation de tout vol payé de 60 min ou plus. Une seule offre par réservation.',
    copyCodeLabel: 'Copier le code',
    copiedLabel: 'Copié',
    bookNowCta: 'Réserver votre vol',
    errorSelfReferral:
      'Vous ne pouvez pas utiliser votre propre invitation Wingman. Partagez ce lien avec un proche qui n’a pas encore volé chez Sim Dream.',
    errorExistingCustomer:
      'Cet e-mail ou ce numéro est déjà associé à un vol Sim Dream. L’invitation Wingman est réservée aux nouveaux pilotes.',
    errorAnnualCap:
      'Ce lien d’invitation Wingman a atteint sa limite annuelle de récompenses. Vous pouvez réserver votre vol directement chez Sim Dream.',
    errorSelfOrExisting:
      'Cette invitation est réservée aux tout nouveaux clients Sim Dream (auto-parrainage et clients existants exclus).',
    errorInvalid: 'Veuillez saisir un e-mail et un téléphone valides via un lien actif.',
    errorUnavailable:
      'L’émission des codes Wingman est momentanément indisponible. Veuillez réessayer.',
  },
  bookingUpgrades: {
    sectionTitle: 'Ou échangez contre un avantage cockpit',
    cashModeLabel: 'Déduction Flight Points (10 pts = ₪1)',
    extraJumpseatLabel: 'Siège observateur (jumpseat) supplémentaire (450 pts → ₪90)',
    plus30mLabel: 'Extension +30 min en heures creuses (900 pts → ₪160 · dim.–mar. 10h00–18h00)',
    moduleLabel: 'Module Cold & Dark ou X-Wind/IFR (1 100 pts → ₪200–₪250 · dim.–mar. 10h00–18h00)',
    offPeakOnlyHint:
      'Choisissez un créneau en heures creuses (dim.–mar. 10h00–18h00) pour débloquer l’extension +30 min et les modules cockpit.',
  },
  ledger: {
    title: 'Activité récente des Flight Points',
    empty: 'Aucune opération Flight Points pour le moment — vos vols éligibles et bonus apparaîtront ici.',
    typeEarn: 'Cumulés',
    typeRedeem: 'Utilisés',
    typeAdjust: 'Ajustement',
  },
};
