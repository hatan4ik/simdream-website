import type { CrewClubPhase2Copy } from './types';

export const CREW_CLUB_PHASE2_COPY_DE: CrewClubPhase2Copy = {
  perks: {
    sectionTitle: 'Aktive Vorteile Ihres Crew-Rangs',
    welcomeJumpseat: 'Willkommen: 1 kostenloser Cockpit-Jumpseat (erster bezahlter Flug ab ₪690)',
    ongoingJumpseat: 'Kostenloser zusätzlicher Cockpit-Jumpseat bei jedem Flug',
    annualUpgrades: '+{count} jährliches Off-Peak-Upgrade (60m→90m)',
    priorityAccess: '48h Vorabzugang zu Freitags- und Samstags-Slots',
  },
  referralDashboard: {
    title: 'Wingman-Empfehlungsprogramm',
    subtitle: 'Schenken Sie einem neuen Piloten ₪50 auf den ersten 60m+-Flug und erhalten Sie eine ₪100 Geschenkkarte.',
    lockedNotice:
      'Absolvieren Sie Ihren ersten bezahlten Flug, um Ihren persönlichen Wingman-Link freizuschalten.',
    linkLabel: 'Ihr persönlicher Wingman-Einladungslink',
    copyLinkCta: 'Einladungslink kopieren',
    copiedLabel: 'Kopiert',
    annualCapLabel: 'In diesem Jahr prämiert: {used} / {cap}',
    pendingLabel: '{count} ausstehende Empfehlung(en) · ₪{amount} nach Flugabschluss',
    friendGetsLabel: 'Ihr Freund erhält (60m+ PromoCode)',
    youGetLabel: 'Sie erhalten (Geschenkkarte 24h nach dem Flug)',
  },
  referralClaim: {
    badge: 'Wingman-Einladung',
    title: 'Sichern Sie sich Ihren ₪50 Erstflug-PromoCode',
    subtitle:
      'Von einem Sim Dream Piloten eingeladen? Geben Sie Ihre Daten ein, um einen einmaligen ₪50 PromoCode für Ihren ersten bezahlten 60m+-Flug zu erhalten.',
    nameLabel: 'Ihr Name (optional)',
    emailLabel: 'Ihre E-Mail-Adresse',
    phoneLabel: 'Ihre Mobilnummer',
    submitCta: 'Meinen ₪50 Code anfordern',
    submittingLabel: 'Code wird erstellt…',
    successTitle: 'Ihr ₪50 Wingman-PromoCode ist bereit',
    successHint:
      'Lösen Sie den Code beim Buchen eines bezahlten 60m+-Flugs ein. Ein Angebot pro Buchung.',
    copyCodeLabel: 'Code kopieren',
    copiedLabel: 'Kopiert',
    bookNowCta: 'Flug buchen',
    errorSelfReferral:
      'Sie können Ihre eigene Wingman-Einladung nicht einlösen. Teilen Sie den Link mit einem Freund, der noch nicht bei Sim Dream geflogen ist.',
    errorExistingCustomer:
      'Diese E-Mail oder Nummer ist bereits mit einem früheren Sim Dream Flug verknüpft. Wingman-Einladungen gelten nur für Erstflieger.',
    errorAnnualCap:
      'Dieser Wingman-Einladungslink hat sein jährliches Prämienlimit erreicht. Sie können Ihren Flug direkt bei Sim Dream buchen.',
    errorSelfOrExisting:
      'Diese Einladung gilt nur für komplett neue Sim Dream Kunden (Selbstempfehlungen und Bestandskunden sind ausgeschlossen).',
    errorInvalid: 'Bitte geben Sie eine gültige E-Mail, Telefonnummer und einen aktiven Einladungslink an.',
    errorUnavailable:
      'Wingman-Empfehlungscodes sind vorübergehend nicht verfügbar. Bitte versuchen Sie es später erneut.',
  },
  bookingUpgrades: {
    sectionTitle: 'Oder gegen ein Cockpit-Upgrade einlösen',
    cashModeLabel: 'Flight-Points-Abzug (10 Pkt. = ₪1)',
    extraJumpseatLabel: 'Zusätzlicher Jumpseat (450 Pkt. → ₪90)',
    plus30mLabel: '+30m Off-Peak-Upgrade (900 Pkt. → ₪160 · So–Di 10:00–18:00)',
    moduleLabel: 'Cold & Dark / X-Wind/IFR Modul (1,100 Pkt. → ₪200–₪250 · So–Di 10:00–18:00)',
    offPeakOnlyHint:
      'Wählen Sie einen Slot So–Di 10:00–18:00, um +30m und Cockpit-Modul-Upgrades freizuschalten.',
  },
  ledger: {
    title: 'Letzte Flight-Points-Aktivitäten',
    empty: 'Noch keine Flight-Points-Buchungen — abgeschlossene berechtigte Flüge und Boni erscheinen hier.',
    typeEarn: 'Gesammelt',
    typeRedeem: 'Eingelöst',
    typeAdjust: 'Anpassung',
  },
};
