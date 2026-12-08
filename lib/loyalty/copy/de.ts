import type { CrewClubCopy } from './types';

export const CREW_CLUB_COPY_DE: CrewClubCopy = {
  heroEyebrow: 'Sim Dream Tel Aviv • Treueprogramm & Empfehlungen',
  heroTitle: 'SimDream Crew Club',
  heroLead:
    'Klare, transparente Vorteile für wiederkehrende Boeing 737 MAX Piloten: Sammeln Sie ₪1 pro Flugminute bei regulären Einzelflügen und ₪1 pro bezahltem ₪1 bei regulären Flugpaketen — dauerhaft ohne Verfall.',
  neverExpireBadge: 'Flight Credits verfallen nie',
  neverExpireNote:
    'Keine Abzüge bei Pausen und kein Ablaufdatum für gesammelte Flight Credits, umgewandelte Flugvoucher oder Empfehlungs-Geschenkkarten.',
  bookCta: 'Flug buchen',
  dashboardCta: 'Flight Deck öffnen',
  jumpEarn: 'Sammeln',
  jumpRanks: 'Crew-Ränge',
  jumpRedeem: 'Einlösen',
  jumpWingman: 'Wingman-Empfehlung',
  jumpFaq: 'FAQ',

  earnEyebrow: 'Klare Rechnung',
  earnTitle: '1 Flugminute = ₪1 in Flight Credits',
  earnLead:
    'Fliegen Sie eine beliebige berechtigte Einzelsession zum regulären Preis — Erlebnisflug, Flugangst-Coaching oder PRO — und sammeln Sie Flight Credits 1:1 pro bezahlter Flugminute. Reguläre Flugpakete (5er-Paket, 10er-Paket oder PRO-Tracks) bringen pauschal 1 Flight Credit pro bezahltem ₪1 (z. B. bringt ein Flight Foundations Paket für ₪2,750 genau ₪2,750 in Flight Credits; rabattierte oder Coupon-Bestellungen bringen ₪0).',
  earnEquationLabel: 'Flight Credits (1 Flugminute = ₪1)',
  earnBaseColumnLabel: 'Basis 1×',
  earnCurrencyColumnLabel: '90-Tage-Bonus (2×)',
  earnExamples: [
    { durationLabel: '30m', creditsLabel: '₪30', currencyCreditsLabel: '₪60', packageHint: 'Discovery 30m (₪450)' },
    { durationLabel: '60m', creditsLabel: '₪60', currencyCreditsLabel: '₪120', packageHint: 'Kapitäns-Kommando / PRO / Flugangst' },
    { durationLabel: '90m', creditsLabel: '₪90', currencyCreditsLabel: '₪180', packageHint: 'Ultimate Aviator 90m / PRO 90m' },
    { durationLabel: '120m', creditsLabel: '₪120', currencyCreditsLabel: '₪240', packageHint: 'Grand Odyssey 120m / PRO 120m' },
  ],
  currencyBonusTitle: '90-Tage-„Stay Current“-Beschleuniger — 2× Flight Credits',
  currencyBonusBadge: 'Bis zu 2× Flight Credits',
  currencyBonusBody:
    'Absolvieren Sie Ihren nächsten berechtigten Einzelflug zum regulären Preis innerhalb von 90 Tagen nach Ihrem letzten abgeschlossenen Flug und erhalten Sie 2× Flight Credits. Der 2×-Bonus ersetzt den Rang-Multiplikator (festes Maximum 2×, keine Addition; reguläre Flugpakete sammeln pauschal 1×).',

  ranksEyebrow: 'Rollierendes 24-Monats-Fenster',
  ranksTitle: 'Vier Crew-Ränge für echte Vielflieger und Gelegenheitspiloten',
  ranksLead:
    'Ihr Status wird über 24 rollierende Monate berechnet, damit kein Jahresende Ihren Rang löscht. Sowohl reguläre Einzelflüge als auch vorausbezahlte Flugpakete zählen für die Rang-Qualifikation.',
  ranksMultiplierLabel: 'Standard-Faktor',
  ranksQualificationLabel: 'Qualifikation (24 Mon.)',
  ranks: [
    {
      id: 'cadet',
      name: 'Cadet',
      qualification: 'Kostenlose Teilnahme (0–1 Flug)',
      multiplierNote: '1.0× Standard (1m = ₪1)',
      perks: [
        'Willkommensvorteil: 1 kostenloser zusätzlicher Cockpit-Jumpseat (Wert ₪90) bei Ihrem ersten bezahlten Flug ab ₪690',
        'Dauerhafte Übersicht Ihrer unverfallbaren Flight Credits im Flight Deck',
      ],
    },
    {
      id: 'first_officer',
      name: 'First Officer',
      qualification: '2 Flüge oder ₪1,500',
      multiplierNote: '1.25× Standard (2× innerhalb von 90 Tagen)',
      perks: [
        '1 kostenloser zusätzlicher Cockpit-Jumpseat bei jedem Flug',
        'Digitale Flight-Deck-Logbuch-Zusammenfassung Ihrer absolvierten Missionen',
      ],
    },
    {
      id: 'captain',
      name: 'Captain',
      qualification: '4 Flüge, ₪3,500 oder ein 5er-Flugpaket',
      multiplierNote: '1.5× Standard (2× innerhalb von 90 Tagen)',
      perks: [
        'Alle Vorteile des First Officer inklusive',
        '1 jährlicher Off-Peak-Upgrade-Credit (60m→90m, So–Di 10:00–18:00)',
        'Bevorzugter Flugkapitän-Wunsch bei der Terminplanung',
      ],
    },
    {
      id: 'fleet_captain',
      name: 'Fleet Captain',
      qualification: '7 Flüge, ₪6,000 oder ein 10er-Flugpaket',
      multiplierNote: '1.5× Standard (2× innerhalb von 90 Tagen)',
      perks: [
        'Alle Vorteile des Captain inklusive',
        '2 jährliche Off-Peak-Upgrade-Credits (60m→90m, So–Di 10:00–18:00)',
        '48h Vorabzugang zu stark nachgefragten Freitags- und Samstags-Slots',
      ],
    },
  ],

  redeemEyebrow: 'Drei klare Einlösewege',
  redeemTitle: 'Lösen Sie Ihre Flight Credits flexibel ein',
  redeemLead:
    'Jeder Flight Credit entspricht genau ₪1: als 1-Klick-Abzug beim Buchen, als übertragbarer Gutschein oder für wertstarke Off-Peak-Upgrades im Cockpit.',
  redeemPaths: [
    {
      id: 'checkout_offset',
      title: '1-Klick-Abzug bei der Buchung',
      badge: 'Bis zu 30% regulär • 50% Off-Peak (max. ₪300)',
      summary:
        'Lösen Sie Flight Credits in ganzen Schekel-Schritten direkt im Checkout ein (Mindestbetrag ₪25) — bis zu 30% regulär oder 50% Off-Peak, begrenzt auf maximal ₪300 pro Einzelflug. Die Obergrenze gilt für die Bestellung, nie für Ihr Restguthaben.',
      highlights: [
        'Bis zu 30% der Flugsumme zu jeder Tageszeit (Obergrenze max. ₪300 pro Einzelflug)',
        'Bis zu 50% der Flugsumme in Off-Peak-Zeiten (So–Di 10:00–18:00), max. ₪300 pro Einzelflug',
        'Mindesteinlösung ₪25 in ganzen Schekel bei berechtigten regulären Einzelflügen',
      ],
    },
    {
      id: 'shareable_voucher',
      title: 'Übertragbare 1:1 Flug- & Paketvoucher',
      badge: '₪200 Flugvoucher · ₪800 Paketvoucher',
      summary:
        'Wandeln Sie freigegebene Flight Credits 1:1 in einen einmaligen, übertragbaren, nicht kombinierbaren Wix Coupon ohne Ablaufdatum um — in ₪200-Schritten für Einzelflüge oder als ₪800-Voucher für ein Flugpaket.',
      highlights: [
        '₪200 Flugvoucher: Umwandlung nur in ₪200-Schritten für berechtigte Einzelflüge ab ₪450 (max. 1/Bestellung, übertragbar)',
        '₪800 Paketvoucher: 800 Credits umwandeln für ein berechtigtes Flugpaket ab ₪2,500 (max. 1/Bestellung)',
        'Einmalige Wix Coupons verfallen nie und folgen der Regel „Ein Angebot pro Buchung“ (nicht kombinierbar)',
      ],
    },
    {
      id: 'offpeak_upgrades',
      title: 'Off-Peak Cockpit-Upgrades',
      badge: 'Bis zu +79% Mehrwert',
      summary:
        'Holen Sie noch mehr aus Ihren Credits heraus — mit einem zusätzlichen Cockpit-Jumpseat oder Off-Peak-Upgrades von Sonntag bis Dienstag zwischen 10:00–18:00.',
      highlights: [
        'Zusätzlicher Cockpit-Jumpseat für ₪60 Credits (Wert ₪90)',
        'Off-Peak +30m Upgrade (60m→90m) für ₪110 Credits (Wert ₪160)',
        'Cold & Dark-Start oder X-Wind/IFR-Modul für ₪140 Credits (Wert ₪200–₪250)',
      ],
    },
  ],
  upgradesTableTitle: 'Upgrade-Einlösetabelle',
  upgradesColReward: 'Cockpit-Upgrade',
  upgradesColCredits: 'Flight Credits',
  upgradesColValue: 'Regulärer Wert',
  upgradesColWindow: 'Gültiges Zeitfenster',
  upgrades: [
    { id: 'extra_jumpseat', title: 'Zusätzlicher Cockpit-Jumpseat', valueLabel: '₪90', windowLabel: 'Jeder Erlebnis-Slot' },
    { id: 'offpeak_plus_30m', title: 'Off-Peak +30m Upgrade (60m→90m)', valueLabel: '₪160', windowLabel: 'So–Di 10:00–18:00' },
    { id: 'offpeak_module', title: 'Cold & Dark-Start oder X-Wind/IFR-Modul', valueLabel: '₪200–₪250', windowLabel: 'So–Di 10:00–18:00' },
  ],

  wingmanEyebrow: 'Wingman-Empfehlung & Willkommensvorteil',
  wingmanTitle: '₪50 schenken, echte ₪100 Geschenkkarte erhalten',
  wingmanLead:
    'Nach Ihrem ersten bezahlten und abgeschlossenen Flug wird Ihr persönlicher Wingman-Empfehlungslink im Flight Deck freigeschaltet. Freunde melden sich selbst an — ganz ohne Spam.',
  wingmanFriendTitle: 'Ihr Freund erhält',
  wingmanFriendAmount: '₪50 PromoCode',
  wingmanFriendBody:
    'Gültig für komplett neue Sim Dream Kunden auf ihren ersten bezahlten Flug ab 60m. Nicht mit Geburtstagsrabatt oder anderen Aktionen kombinierbar.',
  wingmanReferrerTitle: 'Sie erhalten automatisch',
  wingmanReferrerAmount: '₪100 Geschenkkarte',
  wingmanReferrerBody:
    'Wird 24h nach erfolgreichem Abschluss des bezahlten 60m+-Flugs Ihres Freundes (ohne Stornierung oder Erstattung) automatisch per E-Mail gesendet — echtes Schekel-Guthaben ohne Verfall.',
  wingmanCapNote: 'Bis zu 10 prämierte Empfehlungen pro Kalenderjahr (bis zu ₪1,000/Jahr). Selbstempfehlungen und doppelte Konten sind ausgeschlossen.',
  welcomePerkEyebrow: 'Vorteil für verifizierte Registrierung',
  welcomePerkTitle: 'Kostenloser zusätzlicher Cockpit-Jumpseat (Wert ₪90) beim ersten Flug',
  welcomePerkBody:
    'Erstellen Sie ein verifiziertes Flight-Deck-Konto und nehmen Sie bei Ihrem ersten bezahlten Flug ab ₪690 einen zusätzlichen Beobachter kostenlos mit ins Cockpit.',

  finePrintTitle: 'Ein Angebot pro Buchung & wichtige Regeln',
  finePrintItems: [
    'Ein Angebot pro Buchung (keine Doppelrabatte): Flight Credits, umgewandelte ₪200 Flugvoucher oder ₪800 Paketvoucher (max. 1 pro Bestellung), Wingman ₪50 PromoCodes, Geburtstagsrabatt (10%/15%), 45m Tagesangebot und Flugpakete sind nicht miteinander kombinierbar.',
    'Reguläre Flugpakete sammeln pauschal 1 Flight Credit pro bezahltem ₪1 (z. B. ₪2,750 → ₪2,750) und zählen für den 24-Monats-Rang. Bestellungen mit Rabatt, PromoCode, Voucher, Credit-Einlösung, 45m Tagesangebot, Geschenkkartenkauf oder Firmen-Workshop sammeln ₪0 neue Flight Credits.',
    'Flight Credits, ₪200 Flugvoucher, ₪800 Paketvoucher und Empfehlungs-Geschenkkarten verfallen nie. Die direkte Einlösung bei Einzelflügen ist auf max. ₪300 pro Flug begrenzt; Flight Credits sind kein Bargeld und nicht auszahlbar.',
    'Die ₪100 Wingman-Geschenkkarte wird erst 24h nach Abschluss des ersten bezahlten 60m+-Flugs des geworbenen Freundes ohne Stornierung oder Erstattung ausgestellt (maximal 10 pro Kalenderjahr).',
    'Sim Dream kann Programmbedingungen mit Vorankündigung in den AGB anpassen. Die vollständigen verbindlichen Bedingungen stehen im Abschnitt Crew Club der Regeln.',
  ],
  finePrintRulesLink: 'Vollständige Crew-Club-Bedingungen lesen',
  finePrintOffersLink: 'Alle aktuellen Angebote vergleichen',

  faqEyebrow: 'Fragen zum Crew Club',
  faqTitle: 'Häufig gestellte Fragen',
  faqLead: 'Klare Antworten zu Sammeln, Einlösen, Crew-Rängen und Empfehlungen.',
  faqs: [
    {
      question: 'Verfallen SimDream Flight Credits irgendwann?',
      answer:
        'Nein. Gesammelte Flight Credits, umgewandelte ₪200 Flugvoucher, ₪800 Paketvoucher und Wingman-Geschenkkarten haben kein Ablaufdatum. Nur der Crew-Rang (24 rollierende Monate) und der 2×-Bonus (90 Tage) nutzen Aktivitätsfenster.',
    },
    {
      question: 'Wie sammle ich Flight Credits bei Einzelflügen und Flugpaketen?',
      answer:
        'Jeder berechtigte reguläre Einzelflug bringt ₪1 pro bezahlter Flugminute: 30m bringen ₪30, 60m bringen ₪60, 90m bringen ₪90 und 120m bringen ₪120 (bis zu 1.5× je nach Crew-Rang oder 2× bei erneutem Flug innerhalb von 90 Tagen). Reguläre Flugpakete (5er-, 10er- oder PRO-Tracks) bringen pauschal 1 Flight Credit pro bezahltem ₪1 — z. B. bringt Flight Foundations für ₪2,750 genau ₪2,750. Rabattierte oder Coupon-Bestellungen bringen ₪0.',
    },
    {
      question: 'Kann ich Flight Credits mit dem Geburtstagsrabatt oder einem PromoCode kombinieren?',
      answer:
        'Nein. Bei Sim Dream gilt ein Angebot pro Buchung: Die direkte Einlösung bei Einzelflügen ist auf 30% regulär oder 50% Off-Peak bis maximal ₪300 pro Flug begrenzt und nicht mit Geburtstagsrabatt, PromoCode, Voucher oder dem 45m Tagesangebot kombinierbar. Rabattierte Buchungen sammeln ₪0 neue Flight Credits.',
    },
    {
      question: 'Kann ich Flight Credits in übertragbare Voucher umwandeln oder für ein Flugpaket nutzen?',
      answer:
        'Ja. Bestätigte Flight Credits lassen sich im Flight Deck 1:1 in einmalige, übertragbare, nicht kombinierbare Wix Coupons ohne Verfall umwandeln: in ₪200-Schritten für berechtigte Einzelflüge ab ₪450 (max. 1 pro Bestellung) oder als ₪800 Flugpaket-Voucher für berechtigte Flugpakete ab ₪2,500 (max. 1 pro Bestellung).',
    },
    {
      question: 'Wann erhalte ich meine ₪100 Wingman-Geschenkkarte?',
      answer:
        'Ihr persönlicher Link wird nach Ihrem ersten bezahlten und abgeschlossenen Flug freigeschaltet. Sobald ein neuer Freund seinen ersten bezahlten 60m+-Flug mit Ihrem ₪50 PromoCode absolviert, erhalten Sie Ihre ₪100 Geschenkkarte automatisch 24h nach Flugende per E-Mail (bis zu 10 pro Jahr).',
    },
  ],

  ctaTitle: 'Bereit, Flight Credits für jeden Flug zu sammeln?',
  ctaBody: 'Buchen Sie Ihre nächste Boeing 737 MAX Session oder öffnen Sie Ihr Flight Deck.',
  ctaPrimary: 'Flug buchen',
  ctaSecondary: 'Flight Deck öffnen',
};
