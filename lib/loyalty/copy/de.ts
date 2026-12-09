import type { CrewClubCopy } from './types';

export const CREW_CLUB_COPY_DE: CrewClubCopy = {
  heroEyebrow: 'Sim Dream Tel Aviv • Treueprogramm & Empfehlungen',
  heroTitle: 'SimDream Crew Club',
  heroLead:
    'Klare, lohnende Flight Points für wiederkehrende Boeing 737 MAX Piloten: Sammeln Sie 1 Flight Point für jeden ausgegebenen ₪1 bei regulären Einzelflügen und Flugpaketen — plus Anmelde-, Social- und Geburtstagsboni — dauerhaft ohne Verfall.',
  neverExpireBadge: 'Flight Points verfallen nie',
  neverExpireNote:
    'Keine Abzüge bei Pausen und kein Ablaufdatum für gesammelte Flight Points, umgewandelte Flug- oder Paketvoucher, Freunde-Geschenkkarten oder Wingman-Empfehlungskarten.',
  bookCta: 'Flug buchen',
  dashboardCta: 'Flight Deck öffnen',
  jumpEarn: 'Sammeln',
  jumpRanks: 'Crew-Ränge',
  jumpRedeem: 'Einlösen',
  jumpWingman: 'Wingman-Empfehlung',
  jumpFaq: 'FAQ',

  earnEyebrow: 'Klare Rechnung',
  earnTitle: '1 ₪ ausgegeben = 1 Flight Point',
  earnLead:
    'Fliegen Sie eine berechtigte reguläre Einzelsession — Erlebnisflug, Flugangst-Coaching oder PRO — oder buchen Sie ein reguläres Flugpaket und sammeln Sie 1 Flight Point pro bezahltem ₪1 (Flugpakete pauschal 1×; rabattierte oder Coupon-Bestellungen bringen 0 pts). Starten Sie direkt mit +50 pts bei Registrierung, +50 pts je Social-Follow auf Instagram, Facebook und TikTok (+150 pts gesamt) sowie +150 bis +600 Geburtstags-Bonuspunkten nach Crew-Rang.',
  earnEquationLabel: 'Flight Points (1 ₪ = 1 pt)',
  earnBaseColumnLabel: 'Basis 1×',
  earnCurrencyColumnLabel: '90-Tage-Bonus (2×)',
  earnExamples: [
    { durationLabel: '30m (₪450)', creditsLabel: '450 pts', currencyCreditsLabel: '900 pts', packageHint: 'Discovery 30m (₪450)' },
    { durationLabel: '60m (₪690)', creditsLabel: '690 pts', currencyCreditsLabel: '1,380 pts', packageHint: 'Kapitäns-Kommando / PRO (950 pts) / Flugangst' },
    { durationLabel: '90m (₪850)', creditsLabel: '850 pts', currencyCreditsLabel: '1,700 pts', packageHint: 'Ultimate Aviator 90m / PRO 90m (1,285 pts)' },
    { durationLabel: 'Flugpakete', creditsLabel: '2,750–5,950 pts', currencyCreditsLabel: 'Fix 1×', packageHint: '5×60 Track ₪2,750 → 2,750 pts · 10×90 Track ₪5,950 → 5,950 pts' },
  ],
  currencyBonusTitle: '90-Tage-„Stay Current“-Beschleuniger — 2× Flight Points',
  currencyBonusBadge: 'Bis zu 2× Flight Points',
  currencyBonusBody:
    'Absolvieren Sie Ihren nächsten berechtigten Einzelflug zum regulären Preis innerhalb von 90 Tagen nach Ihrem letzten abgeschlossenen Flug und erhalten Sie 2× Flight Points. Der 2×-Bonus ersetzt den Rang-Multiplikator (festes Maximum 2×, keine Addition; reguläre Flugpakete sammeln pauschal 1×).',

  ranksEyebrow: 'Rollierendes 24-Monats-Fenster',
  ranksTitle: 'Vier Crew-Ränge für echte Vielflieger und Gelegenheitspiloten',
  ranksLead:
    'Ihr Status wird über 24 rollierende Monate mit ausgabengleichen Punkteschwellen berechnet, damit kein Jahresende Ihren Rang löscht. Sowohl reguläre Einzelflüge als auch vorausbezahlte Flugpakete zählen für die Qualifikation.',
  ranksMultiplierLabel: 'Standard-Faktor',
  ranksQualificationLabel: 'Qualifikation (24 Mon.)',
  ranks: [
    {
      id: 'cadet',
      name: 'Cadet',
      qualification: 'Kostenlose Teilnahme (0–1 Flug)',
      multiplierNote: '1.0× Standard (1 ₪ = 1 pt)',
      perks: [
        'Willkommensvorteile: +50 pts bei Registrierung, bis zu +150 pts für Social-Follows und 1 kostenloser Cockpit-Jumpseat (Wert ₪90) beim ersten bezahlten Flug ab ₪690',
        '+150 pts jährlicher Geburtstagsbonus und unverfallbare Flight Points im Flight Deck',
      ],
    },
    {
      id: 'first_officer',
      name: 'First Officer',
      qualification: '2 Flüge oder ₪1,500 (1,500 pts)',
      multiplierNote: '1.25× Standard (2× innerhalb von 90 Tagen)',
      perks: [
        '1 kostenloser zusätzlicher Cockpit-Jumpseat bei jedem Flug + digitale Flight-Deck-Logbuch-Zusammenfassung',
        '+250 pts jährlicher Geburtstagsbonus',
      ],
    },
    {
      id: 'captain',
      name: 'Captain',
      qualification: '4 Flüge, ₪3,500 (3,500 pts) oder ein 5er-Flugpaket',
      multiplierNote: '1.5× Standard (2× innerhalb von 90 Tagen)',
      perks: [
        'Alle Vorteile des First Officer + 1 jährlicher Off-Peak-Upgrade-Credit (60m→90m, So–Di 10:00–18:00)',
        'Bevorzugter Flugkapitän-Wunsch + +400 pts jährlicher Geburtstagsbonus',
      ],
    },
    {
      id: 'fleet_captain',
      name: 'Fleet Captain',
      qualification: '7 Flüge, ₪6,000 (6,000 pts) oder ein 10er-Flugpaket',
      multiplierNote: '1.5× Standard (2× innerhalb von 90 Tagen)',
      perks: [
        'Alle Vorteile des Captain + 2 jährliche Off-Peak-Upgrade-Credits (60m→90m, So–Di 10:00–18:00)',
        '48h Vorabzugang zu Freitags-/Samstags-Slots + +600 pts jährlicher Geburtstagsbonus',
      ],
    },
  ],

  redeemEyebrow: 'Drei klare Einlösewege',
  redeemTitle: 'Lösen Sie Ihre Flight Points flexibel ein',
  redeemLead:
    'Lösen Sie direkt auf /book ein (10 pts = ₪1), erzielen Sie bis zu +45% höheren Punktewert bei Flugpaket-Vouchern, schenken Sie Freunden eine ₪200 Geschenkkarte oder nutzen Sie wertstarke Cockpit-Vorteile.',
  redeemPaths: [
    {
      id: 'checkout_offset',
      title: '1-Klick-Abzug auf /book (10 pts = ₪1)',
      badge: '10 pts = ₪1 • Bis zu 30% regulär / 50% Off-Peak (max. ₪300)',
      summary:
        'Lösen Sie Flight Points direkt beim Checkout zu 10 pts = ₪1 ein (Mindestbetrag 250 pts = ₪25) — bis zu 30% regulär oder 50% Off-Peak, begrenzt auf maximal ₪300 (3,000 pts) pro Einzelflug. Die Obergrenze gilt für die Bestellung, nie für Ihr Restguthaben.',
      highlights: [
        'Bis zu 30% der Flugsumme zu jeder Tageszeit, Obergrenze max. ₪300 (3,000 pts) pro Einzelflug',
        'Bis zu 50% in Off-Peak-Zeiten (So–Di 10:00–18:00), max. ₪300 (3,000 pts) pro Einzelflug',
        'Mindesteinlösung 250 pts (₪25) in 10-Punkte-Schritten bei berechtigten regulären Einzelflügen',
      ],
    },
    {
      id: 'shareable_voucher',
      title: 'Gestaffelte Flug- & Paketvoucher + Freunde-Karte',
      badge: 'Bis zu +45% Bonuswert auf Flugpakete',
      summary:
        'Wandeln Sie bestätigte Flight Points im Flight Deck in einmalige, übertragbare, nicht kombinierbare Sim Dream Coupons ohne Ablaufdatum um — oder stellen Sie eine offizielle ₪200 Freunde-Geschenkkarte für Flugbuchungen aus (max. 1 pro 30 Tage).',
      highlights: [
        'Flugvoucher (Flüge ab ₪450): 600 pts → ₪50 · 1,000 pts → ₪100 · 1,800 pts → ₪200 (max. 1/Bestellung)',
        'Flugpaket-Voucher (Pakete ab ₪2,500, bis zu +45% Bonuswert): 1,500 pts → ₪200 · 2,700 pts → ₪400 · 5,200 pts → ₪800',
        'Limitierte Freunde-Geschenkkarte: 2,200 pts → offizielle ₪200 Sim Dream Buchungs-Geschenkkarte (1 pro 30 Tage, ohne Verfall)',
      ],
    },
    {
      id: 'offpeak_upgrades',
      title: 'Cockpit-Vorteile & Off-Peak-Upgrades',
      badge: 'Bis zu +127% Mehrwert pro Punkt',
      summary:
        'Holen Sie den höchsten Gegenwert aus Ihren Punkten — mit einem zusätzlichen Cockpit-Jumpseat auf jedem Erlebnis-Slot oder Off-Peak-Upgrades von Sonntag bis Dienstag zwischen 10:00–18:00.',
      highlights: [
        'Zusätzlicher Cockpit-Jumpseat für 450 pts (Wert ₪90 — jeder Erlebnis-Slot)',
        'Off-Peak +30m Upgrade (60m→90m) für 900 pts (Wert ₪160 · So–Di 10:00–18:00)',
        'Cold & Dark-Start oder X-Wind/IFR-Modul für 1,100 pts (Wert ₪200–₪250 · So–Di 10:00–18:00)',
      ],
    },
  ],
  upgradesTableTitle: 'Cockpit-Vorteile Einlösetabelle',
  upgradesColReward: 'Cockpit-Upgrade',
  upgradesColCredits: 'Flight Points',
  upgradesColValue: 'Regulärer Wert',
  upgradesColWindow: 'Gültiges Zeitfenster',
  upgrades: [
    { id: 'extra_jumpseat', title: 'Zusätzlicher Cockpit-Jumpseat (450 pts)', valueLabel: '₪90', windowLabel: 'Jeder Erlebnis-Slot' },
    { id: 'offpeak_plus_30m', title: 'Off-Peak +30m Upgrade (60m→90m · 900 pts)', valueLabel: '₪160', windowLabel: 'So–Di 10:00–18:00' },
    { id: 'offpeak_module', title: 'Cold & Dark-Start oder X-Wind/IFR-Modul (1,100 pts)', valueLabel: '₪200–₪250', windowLabel: 'So–Di 10:00–18:00' },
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
  welcomePerkTitle: '+50 Bonuspunkte & kostenloser Cockpit-Jumpseat (Wert ₪90)',
  welcomePerkBody:
    'Erstellen Sie ein verifiziertes Flight-Deck-Konto für sofortige +50 Flight Points (plus bis zu +150 pts für Social-Follows) und nehmen Sie bei Ihrem ersten bezahlten Flug ab ₪690 einen zusätzlichen Beobachter kostenlos mit ins Cockpit.',

  finePrintTitle: 'Ein Angebot pro Buchung & wichtige Regeln',
  finePrintItems: [
    'Ein Angebot pro Buchung (keine Doppelrabatte): Flight-Points-Einlösungen, Flugvoucher (₪50/₪100/₪200) oder Paketvoucher (₪200/₪400/₪800, max. 1 pro Bestellung), Wingman ₪50 PromoCodes, Geburtstagsrabatt (10%/15%), 45m Tagesangebot und Flugpakete sind nicht miteinander kombinierbar.',
    'Reguläre berechtigte Einzelflüge und Flugpakete bringen 1 Flight Point pro bezahltem ₪1 (Flugpakete pauschal 1×; Einzelflüge bis zu 1.5× je nach Rang oder 2× innerhalb von 90 Tagen) und zählen für den 24-Monats-Rang. Bestellungen mit Rabatt, PromoCode, Voucher, Punkteeinlösung, 45m Tagesangebot, Geschenkkartenkauf oder Firmen-Workshop sammeln 0 neue Punkte.',
    'Flight Points, umgewandelte Flug- und Paketvoucher, limitierte ₪200 Freunde-Geschenkkarten (2,200 pts, nur Flugbuchungen, max. 1 pro 30 Tage) und Wingman-Geschenkkarten verfallen nie. Die direkte Einlösung (10 pts = ₪1) ist auf max. ₪300 (3,000 pts) pro Einzelflug begrenzt; Flight Points sind nicht bar auszahlbar.',
    'Die ₪100 Wingman-Geschenkkarte wird erst 24h nach Abschluss des ersten bezahlten 60m+-Flugs des geworbenen Freundes ohne Stornierung oder Erstattung ausgestellt (maximal 10 pro Kalenderjahr).',
    'Sim Dream kann Programmbedingungen mit Vorankündigung in den AGB anpassen. Die vollständigen verbindlichen Bedingungen stehen in Ziffer 16 (/rules#loyalty).',
  ],
  finePrintRulesLink: 'Vollständige Crew-Club-Bedingungen lesen',
  finePrintOffersLink: 'Alle aktuellen Angebote vergleichen',

  faqEyebrow: 'Fragen zum Crew Club',
  faqTitle: 'Häufig gestellte Fragen',
  faqLead: 'Klare Antworten zu Sammeln, Einlösen, Crew-Rängen und Empfehlungen.',
  faqs: [
    {
      question: 'Verfallen SimDream Flight Points irgendwann?',
      answer:
        'Nein. Gesammelte Flight Points, umgewandelte Flug- und Paketvoucher, Freunde-Geschenkkarten und Wingman-Geschenkkarten haben kein Ablaufdatum. Nur der Crew-Rang (24 rollierende Monate) und der 2×-Bonus (90 Tage) nutzen Aktivitätsfenster.',
    },
    {
      question: 'Wie sammle ich Flight Points bei Flügen, Flugpaketen und Boni?',
      answer:
        'Jeder bezahlte ₪1 bei berechtigten regulären Einzelflügen und Flugpaketen bringt 1 Flight Point: 30m (₪450) → 450 pts, 60m (₪690) → 690 pts, 90m (₪850) → 850 pts, 5×60 Track (₪2,750) → 2,750 pts und 10×90 Track (₪5,950) → 5,950 pts (bis zu 1.5× nach Crew-Rang oder 2× innerhalb von 90 Tagen bei Einzelflügen; pauschal 1× bei Paketen). Dazu kommen +50 pts bei Registrierung, +50 pts × 3 für Social-Follows und +150 bis +600 Geburtstagspunkte nach Rang. Rabattierte oder Coupon-Bestellungen bringen 0 pts.',
    },
    {
      question: 'Kann ich Flight Points mit dem Geburtstagsrabatt oder einem PromoCode kombinieren?',
      answer:
        'Nein. Bei Sim Dream gilt ein Angebot pro Buchung: Die direkte Einlösung (10 pts = ₪1, min. 250 pts = ₪25) ist auf 30% regulär oder 50% Off-Peak bis maximal ₪300 (3,000 pts) pro Einzelflug begrenzt und nicht mit Geburtstagsrabatt, PromoCode, Voucher oder dem 45m Tagesangebot kombinierbar. Rabattierte Buchungen sammeln 0 neue Punkte.',
    },
    {
      question: 'Wie funktionieren gestaffelte Voucher und die Freunde-Geschenkkarte?',
      answer:
        'Im Flight Deck wandeln Sie bestätigte Punkte in einmalige, nicht kombinierbare Sim Dream Coupons ohne Verfall um (max. 1/Bestellung): Flugvoucher (600 pts → ₪50, 1,000 pts → ₪100, 1,800 pts → ₪200 ab ₪450) oder besonders wertstarke Flugpaket-Voucher (1,500 pts → ₪200, 2,700 pts → ₪400, 5,200 pts → ₪800 ab ₪2,500 — bis zu +45% mehr Wert pro Punkt). Zudem lassen sich 2,200 pts in eine offizielle ₪200 Freunde-Geschenkkarte nur für Flugbuchungen umwandeln (1 pro 30 Tage).',
    },
    {
      question: 'Wann erhalte ich meine ₪100 Wingman-Geschenkkarte?',
      answer:
        'Ihr persönlicher Link wird nach Ihrem ersten bezahlten und abgeschlossenen Flug freigeschaltet. Sobald ein neuer Freund seinen ersten bezahlten 60m+-Flug mit Ihrem ₪50 PromoCode absolviert, erhalten Sie Ihre ₪100 Geschenkkarte automatisch 24h nach Flugende per E-Mail (bis zu 10 pro Jahr).',
    },
  ],

  ctaTitle: 'Bereit, Flight Points für jeden Flug zu sammeln?',
  ctaBody: 'Buchen Sie Ihre nächste Boeing 737 MAX Session oder öffnen Sie Ihr Flight Deck.',
  ctaPrimary: 'Flug buchen',
  ctaSecondary: 'Flight Deck öffnen',
};
