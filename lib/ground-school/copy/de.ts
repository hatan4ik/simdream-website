import {
  GROUND_SCHOOL_ADDITIONAL_INSTRUCTORS_DE,
  GROUND_SCHOOL_INSTRUCTOR_PROFILE_DE,
} from './instructor/de';
import { GROUND_SCHOOL_ORAL_PREP_DE } from './oral-prep/de';
import type { GroundSchoolCopy } from './types';

export const GROUND_SCHOOL_COPY_DE: GroundSchoolCopy = {
  navLabel: 'Ground School',
  courseSelectorLabel: 'Wählen Sie Ihren FAA-Kurs',
  courseTabs: {
    ppl: {
      tabLabel: 'Privatpilot (PPL)',
      tabMeta: '8 Wochen · 60 Std. · 16 Einheiten',
      tabSummary: 'Alle 17 Kapitel des offiziellen FAA-Handbuchs für Einsteiger und Prüfungsvorbereitung.',
    },
    ifr: {
      tabLabel: 'Instrumentenflug (IFR)',
      tabMeta: '6 Wochen · 50 Std. · 12 Einheiten',
      tabSummary: 'Komplette IFR-Theorie: Freigaben, Holdings, Anflüge, Wetter und Prüfungsvorbereitung.',
    },
    cpl: {
      tabLabel: 'Berufspilot (CPL)',
      tabMeta: '4 Wochen · 40 Std. · 8 Einheiten',
      tabSummary: 'Part-119-Regeln, komplexe und Höhensysteme, CPL-Manöver und Prüfungsvorbereitung.',
    },
  },
  heroBadge: 'FAA PRIVATE PILOT GROUND SCHOOL · 8 WOCHEN · 60 UNTERRICHTSSTUNDEN',
  heroTitle: 'FAA Private Pilot Ground School & Vorbereitung auf den Knowledge Test',
  heroSubtitle:
    'Ein 8-wöchiger Live-Kurs (60 Unterrichtsstunden, 16 Einheiten), direkt aufgebaut auf allen 17 Kapiteln des offiziellen FAA Pilot’s Handbook of Aeronautical Knowledge (FAA-H-8083-25C), 14 CFR Parts 61 & 91 sowie dem Private Pilot ACS.',
  heroPrimaryCta: 'Online anmelden & bezahlen',
  heroSecondaryCta: '8-Wochen-Lehrplan ansehen',
  heroInquiryCta: 'Nächsten Kursstart anfragen',
  stats: {
    durationLabel: 'Dauer',
    durationValue: '8 Wochen',
    hoursLabel: 'Umfang',
    hoursValue: '60 Unterrichtsstunden · 16 Einheiten',
    instructorLabel: 'Leitender Fluglehrer',
    instructorRole: 'FAA-zertifizierter Flug-, Instrumenten- und Mehrmotorenlehrer',
    tuitionLabel: 'Kursgebühr',
    tuitionNote: 'Gesamter 8-Wochen-Kurs in ILS (inkl. MwSt.)',
  },
  whyUsBadge: 'WARUM MIT UNS · 20 JAHRE AUSBILDUNGSERFAHRUNG',
  whyUsTitle: '20 Jahre Ausbildung: von Tag 1 an richtig lernen',
  whyUsLead:
    'Viele Flugschüler wählen den teuersten Weg: unzusammenhängende Fragenkataloge auswendig lernen, technisches FAA-Englisch allein entschlüsseln oder für reinen Klassenunterricht ins Ausland reisen. Mit 20 Jahren Ausbildungserfahrung trainieren wir Sie ab der ersten Stunde im Rechnen, Briefen und Durchdenken aller Handbuch-Kapitel.',
  whyUsPillars: [
    {
      title: '20 Jahre Unterricht: echtes Verständnis statt Auswendiglernen',
      description:
        'Reines Auswendiglernen scheitert, sobald eine Frage umformuliert wird oder der Prüfer im mündlichen Checkride nach dem «Warum?» fragt. Zwei Jahrzehnte Erfahrung sichern solides Grundlagenwissen in Aerodynamik, Wetter, Luftraum und Flugleistung.',
    },
    {
      title: 'Professionelles Luftfahrtenglisch vor dem Prüfungstag',
      description:
        'FAR/AIM-Regeln, Sectional-Chart-Legenden, Wetterbriefings und FAA-Testfragen nutzen präzises Fachenglisch. In 8 Wochen arbeiten Sie direkt mit der offiziellen FAA-Handbuch-Terminologie.',
    },
    {
      title: 'Tausende an Reisekosten sparen: Ausbildung von zu Hause',
      description:
        'Theorie im Ausland verbraucht Budget für Flüge, Hotels und Wartetage noch vor Ihrer ersten Flugstunde. Absolvieren Sie alle 60 Stunden von Israel aus (Tel Aviv, live online oder hybrid) und nutzen Sie Ihr Reisebudget für echte Flugstunden.',
    },
    {
      title: 'Gezielte Vorbereitung auf den FAA Private Pilot Knowledge Test',
      description:
        'Wir gehen das offizielle FAA-Testformat Schritt für Schritt durch: Arbeiten mit dem Testing Supplement, Zeitmanagement bei E6B- und Leistungsrechnungen sowie Erkennen typischer Prüfungsfallen.',
    },
    {
      title: 'Präzise Schwachstellen-Analyse über alle 16 Einheiten',
      description:
        'Statt bereits beherrschte Kapitel zu wiederholen, identifiziert Ihr Fluglehrer Ihre exakten Lücken in den 17 Handbuch-Kapiteln und schließt sie mit gezielten Übungen, Probetests und 1-zu-1-Nachbesprechungen.',
    },
  ],
  overviewBadge: 'KURSFORMAT',
  overviewTitle: 'Strukturierter Unterricht mit aktiven Fluglehrern',
  overview:
    'Unsere Fluglehrer übertragen die offiziellen FAA-Handbücher durch Live-Diskussionen, Sectional-Chart-Übungen und reale Cockpit-Szenarien in die Praxis. Teilnehmen können Sie vor Ort in Tel Aviv, live online oder hybrid.',
  classroomTitle: 'Gemeinsam mit anderen Flugschülern lernen',
  classroomDescription:
    'Jede Einheit bietet Raum für Fragen, Streckenplanung auf Sectional Charts, Winddreiecke mit dem E6B sowie das Auswerten aktueller METARs und TAFs noch vor der ersten Flugstunde.',
  instructorCardBadge: 'LEITENDER FLUGLEHRER',
  instructorCardDescription:
    'Aktiver FAA-Fluglehrer, der Flugschüler Woche für Woche durch alle 17 Kapitel des offiziellen Handbuchs begleitet — von Aerodynamik und Luftraum bis zur VFR-Streckenplanung und mündlichen Checkride-Reife.',
  learnBadge: '8-WOCHEN-FAHRPLAN · ALLE 17 HANDBUCH-KAPITEL',
  learnTitle: 'Was Sie lernen — Woche für Woche',
  learnSubtitle:
    'Jede Woche ist direkt bestimmten Kapiteln des Pilot’s Handbook of Aeronautical Knowledge (FAA-H-8083-25C), 14 CFR Parts 61 & 91 und dem Private Pilot – Airplane ACS (FAA-S-ACS-6C) zugeordnet.',
  learnPillars: [
    {
      weekTag: 'Woche 1 · Kap. 1, 3–5',
      title: 'FAA-Regeln, Flugzeugbau & Aerodynamik',
      description: 'Lizenzregeln (Part 61), Betriebsregeln (Part 91), Zellenaufbau, vier Kräfte im Flug, Strömungsabriss, Stabilität und Wirbelschleppen.',
    },
    {
      weekTag: 'Woche 2 · Kap. 6 & 8',
      title: 'Flugsteuerung & Fluginstrumente',
      description: 'Primäre und sekundäre Steuerflächen, Klappen und Trimmung, Pitot-Statik- und Kreiselgeräte, Magnetkompassfehler und Glass Cockpit.',
    },
    {
      weekTag: 'Woche 3 · Kap. 7 & 9',
      title: 'Flugzeugsysteme & Lufttüchtigkeit',
      description: 'Motor, Propeller, Elektrik und Kraftstoff, Fahrwerk, POH/AFM-Grenzwerte, mitzuführende Borddokumente, Inspektionen und ADs.',
    },
    {
      weekTag: 'Woche 4 · Kap. 10–11',
      title: 'Masse, Schwerpunkt & Flugleistung',
      description: 'Schwerpunktberechnung (CG), Beladungsdiagramme, Dichtehöhe, Start- und Landestreckentabellen, Steigflug, Reiseflug und Reichweite.',
    },
    {
      weekTag: 'Woche 5 · Kap. 14–15',
      title: 'Flugplatzbetrieb & Luftraum (NAS)',
      description: 'Kontrollierte und unkontrollierte Plätze, Platzrunden, Beschilderung, Funkverfahren, Luftraumklassen (A–G), Sectional Charts und NOTAMs.',
    },
    {
      weekTag: 'Woche 6 · Kap. 12–13',
      title: 'Wettertheorie & Flugwetterdienste',
      description: 'Atmosphäre, Fronten, Vereisung, Turbulenz, Gewitter, METAR/TAF/PIREP-Auswertung, AIRMET/SIGMET-Meldungen und Go/No-Go-Entscheidungen.',
    },
    {
      weekTag: 'Woche 7 · Kap. 2 & 17',
      title: 'Flugmedizin & Entscheidungsfindung (ADM)',
      description: 'Flugtauglichkeit vor dem Flug, medizinische Zeugnisse, Hypoxie, räumliche Desorientierung, Flugillusionen, Risikobewertung und Ressourcenmanagement (SRM).',
    },
    {
      weekTag: 'Woche 8 · Kap. 16 & Prüfung',
      title: 'VFR-Navigation, Notverfahren & Prüfung',
      description: 'Sicht- und Koppelnavigation, E6B-Streckenplanung, VFR-Flugpläne, Systemausfälle, Vermeidung von unbeabsichtigtem IMC und Teststrategie.',
    },
  ],
  learnMoreNote:
    'Das Pilot’s Handbook of Aeronautical Knowledge (FAA-H-8083-25C) ist das zentrale Lehrbuch für den schriftlichen FAA Private Pilot Knowledge Test. Das Airplane Flying Handbook (FAA-H-8083-3C) dient separat als Begleitwerk für Flugmanöver und Notverfahren.',
  audienceBadge: 'ZIELGRUPPE',
  audienceTitle: 'Für angehende Piloten und aktive Flugschüler',
  audienceSubtitle: 'Keine vorherigen Flugstunden erforderlich — entscheidend ist die Bereitschaft zu gründlicher Vorbereitung.',
  audienceItems: [
    {
      title: 'Alle, die eine Private-Pilot-Lizenz anstreben',
      description: 'Schaffen Sie ein vollständiges Fundament vor den ersten bezahlten Flugstunden und verstehen Sie die FAA-Anforderungen ab Tag 1.',
    },
    {
      title: 'Flugschüler am Beginn oder mitten in der Flugausbildung',
      description: 'Verbinden Sie Ihre Flugstunden mit wöchentlichem Unterricht, damit jedes Briefing und jedes Manöver sofort sitzt.',
    },
    {
      title: 'Kandidaten für den FAA Private Pilot Knowledge Test',
      description: 'Arbeiten Sie alle 17 Handbuch-Kapitel systematisch durch, üben Sie Karten und E6B und schließen Sie Wissenslücken mit dem Lehrer.',
    },
    {
      title: 'Luftfahrtbegeisterte mit Lust auf fundiertes Wissen',
      description: 'Vertiefen Sie Ihr Verständnis von Luftraum, Meteorologie, Systemen und Cockpit-Entscheidungen in einer aktiven Lerngruppe.',
    },
  ],
  syllabusBadge: 'VOLLSTÄNDIGER LEHRPLAN · GL1–GL16 · ALLE 17 KAPITEL',
  syllabusTitle: '8-Wochen-Lehrplan (60 Unterrichtsstunden)',
  syllabusSubtitle:
    'Direkt aufgebaut auf allen 17 Kapiteln des Pilot’s Handbook of Aeronautical Knowledge (FAA-H-8083-25C), 14 CFR Parts 61 & 91 und dem Private Pilot – Airplane ACS (FAA-S-ACS-6C). Zwei strukturierte Einheiten pro Woche.',
  syllabusAllFilter: 'Alle 16 Einheiten (60 Std.)',
  syllabusCategoryLabels: {
    regulations: 'Regeln & Luftraum',
    aerodynamics: 'Aerodynamik',
    systems: 'Systeme & Instrumente',
    performance: 'Leistung & W&B',
    operations: 'Flugplätze & Notfälle',
    weather: 'Wetter',
    'human-factors': 'ADM & Flugmedizin',
    navigation: 'Navigation',
  },
  syllabusWeekPrefix: 'Woche',
  syllabusHoursUnit: 'Std.',
  syllabusTotalLabel: 'Gesamte Unterrichtsstunden',
  syllabusTopicCol: 'Themen & Umfang',
  syllabusRefsLabel: 'FAA-Quellen',
  materialsBadge: 'LERNMATERIALIEN & FAA-HANDBUCH-LEITFADEN',
  materialsTitle: 'Wöchentlicher Leseplan & offizielle FAA-Bibliothek nach Lizenzstufe',
  materialsSubtitle:
    'Ihr Leseplan folgt dem 8-Wochen-Lehrplan und deckt alle 17 Handbuch-Kapitel ab. Darunter sind die offiziellen FAA-Handbücher nach Lizenz und Berechtigung geordnet, damit sofort klar ist, welche Bücher für jede Stufe gelten.',
  materialsReadingLabel: 'Zugeordnete Kapitel & offizielle Quellen',
  materialsReferencesTitle: 'Offizielle FAA-Handbücher nach Lizenz & Berechtigung',
  materialsReferencesSubtitle:
    'Neu in der FAA-Ausbildung? Konzentrieren Sie sich ausschließlich auf den Tab «Privatpilot (PPL)». Handbücher für Instrumentenflug, Berufspilot und Fluglehrer (CFI) dienen separat als Ausblick.',
  materialsTierLabels: {
    private: 'Privatpilot (PPL)',
    instrument: 'Instrumentenflug (IFR)',
    commercial: 'Berufspilot (CPL)',
    cfi: 'Fluglehrer (CFI)',
  },
  materialsTierDescriptions: {
    private:
      'Pflicht- und Begleitwerke für Private Pilot Ground School: FAA-H-8083-25C deckt den gesamten schriftlichen Teststoff ab, FAR/AIM und ACS definieren Regeln und Standards, und das Airplane Flying Handbook unterstützt Flugmanöver.',
    instrument:
      'Grundlage unseres IFR-Kurses (für Private Pilot nicht erforderlich): aufgebaut auf dem Instrument Flying Handbook (FAA-H-8083-15B) und dem Instrument Procedures Handbook (FAA-H-8083-16B).',
    commercial:
      'Grundlage unseres CPL-Kurses (für Private Pilot nicht erforderlich): aufgebaut auf dem Commercial Pilot ACS (FAA-S-ACS-7B), Part-119-Regeln und CPL-Manövern.',
    cfi:
      'Für PPL, IFR und CPL nicht erforderlich. Das Aviation Instructor’s Handbook und AC 61-65 richten sich ausschließlich an Fluglehrer-Anwärter (CFI).',
  },
  materialsRoleLabels: {
    primary: 'Kernlehrbuch / Standard',
    companion: 'Praxis-Begleitbuch',
    reference: 'Optionale Vertiefung',
  },
  materialsOpenManual: 'Offizielle FAA-Seite öffnen',
  formatTitle: 'Teilnahmeformate',
  formatItems: ['Live-Online-Unterricht', 'Präsenzklasse in Tel Aviv', 'Hybrider Zeitplan nach Absprache'],
  checkoutBadge: 'ONLINE-ANMELDUNG & BEZAHLUNG',
  checkoutTitle: 'Platz sichern & Kursgebühr bezahlen',
  checkoutSubtitle:
    'Tragen Sie Ihre Teilnehmerdaten ein und bestätigen Sie die Kursbedingungen, um direkt zur sicheren Zahlung für den gesamten 8-Wochen-Kurs (60 Stunden) zu gelangen.',
  tuitionLabel: 'Gesamtgebühr (8-Wochen-Kurs)',
  tuitionDetail:
    'Gesamtpreis in Israelischen Schekel inkl. MwSt. (60 Unterrichtsstunden, GL1–GL16, Kapitel 1–17 von FAA-H-8083-25C). Kursdaten und Format werden nach der Anmeldung bestätigt.',
  checkoutSubmit: 'Weiter zur sicheren Zahlung',
  checkoutSubmitting: 'Kasse wird geöffnet…',
  checkoutRedirecting: 'Weiterleitung zur Zahlung…',
  checkoutError: 'Die Zahlungsseite konnte derzeit nicht geöffnet werden. Prüfen Sie Ihre Angaben oder nutzen Sie das Anfrageformular.',
  invalidPhoneError: 'Geben Sie eine Telefonnummer mit Ländervorwahl ein, zum Beispiel +972…',
  requestBadge: 'KURSFRAGEN & ANFRAGE',
  requestTitle: 'Noch Fragen vor der Anmeldung?',
  requestDescription:
    'Fragen Sie den nächsten Kursstart, Abendtermine oder die Wahl zwischen FAA und EASA an. Ihre Anfrage geht direkt an unsere Ausbildungsleitung.',
  formName: 'Vollständiger Name',
  formEmail: 'E-Mail',
  formPhone: 'Telefon / WhatsApp',
  formPathway: 'Ausbildungsweg',
  formModality: 'Bevorzugtes Format',
  formFocus: 'Themen oder Fragen',
  formFocusPlaceholder: 'Zum Beispiel: nächster Kursstart, Abendplan oder Wahl zwischen PPL, IFR und CPL…',
  formConsent: 'Ich stimme zu, dass SimDream diese Angaben zur Beantwortung meiner Ground-School-Anfrage gemäß der Datenschutzerklärung verwendet.',
  formSubmit: 'Anfrage senden',
  formSubmitting: 'Wird gesendet…',
  formSuccessTitle: 'Anfrage erhalten',
  formSuccessDescription: 'Unsere Ausbildungsleitung hat Ihre Anfrage erhalten und sendet Ihnen die nächsten Kurstermine und Unterrichtszeiten.',
  formError: 'Ihre Anfrage konnte nicht gesendet werden. Prüfen Sie die Felder und versuchen Sie es erneut.',
  pathwayOptions: {
    faa: 'FAA Ground School (PPL / IFR / CPL)',
    easa: 'EASA-Grundlagen / mündliche Vorbereitung',
    exploring: 'Unsicher / Beratung zur Kurswahl',
  },
  modalityOptions: {
    online: 'Online (Live)',
    in_person: 'Vor Ort in Tel Aviv',
    hybrid: 'Hybrid',
  },
  disclosureTitle: 'Wichtiger Programmhinweis',
  disclosure:
    'Ground School ist ein unabhängiges Bildungs- und Prüfungsvorbereitungsangebot. Es ist keine von FAA oder EASA zugelassene Flugschule, stellt keine Pilotenlizenz, Berechtigung, offiziellen Ausbildungsnachweise oder Prüfungsergebnisse aus und garantiert nicht das Bestehen einer externen Prüfung. Endgültige Kursdaten werden mit jedem angemeldeten Teilnehmer bestätigt.',
  advancedTracks: {
    ifr: {
      heroBadge: 'FAA INSTRUMENT RATING GROUND SCHOOL · 6 WOCHEN · 50 UNTERRICHTSSTUNDEN',
      heroTitle: 'FAA Instrument Rating (IFR) Ground School & Prüfungsvorbereitung',
      heroSubtitle:
        'Ein 6-wöchiger Live-Kurs (50 Unterrichtsstunden, 12 Einheiten), direkt aufgebaut auf allen 11 Kapiteln des Instrument Flying Handbook (FAA-H-8083-15B), allen 6 Kapiteln des Instrument Procedures Handbook (FAA-H-8083-16B), 14 CFR Part 91 IFR und dem ACS.',
      heroSecondaryCta: '6-Wochen-IFR-Lehrplan ansehen',
      durationValue: '6 Wochen',
      hoursValue: '50 Unterrichtsstunden · 12 Einheiten',
      tuitionNote: 'Gesamter 6-Wochen-IFR-Kurs in ILS (inkl. MwSt.)',
      learnBadge: '6-WOCHEN-IFR-FAHRPLAN · OFFIZIELLE FAA-HANDBÜCHER',
      learnTitle: 'Was Sie im IFR-Kurs beherrschen werden',
      learnSubtitle:
        'Jede Woche führt gezielt von Instrumentenflug und IFR-Regeln über Streckenkarten, Holdings und ILS/RNAV-Anflüge bis zu Vereisung und Funkausfall.',
      learnPillars: [
        {
          weekTag: 'Woche 1 · Regeln & Faktor Mensch',
          title: 'IFR-Regeln, Inübunghaltung & Desorientierung',
          description: 'Voraussetzungen 14 CFR 61.65, Instrumenten-Inübunghaltung und vorgeschriebene Avionik, Sinnestäuschungen in IMC und Single-Pilot-Risikomanagement.',
        },
        {
          weekTag: 'Woche 2 · Instrumente & Scan',
          title: 'Fluginstrumente, Glass Cockpit & Scan-Technik',
          description: 'Pitot-Statik- und Gyro/AHRS-Ausfälle, PFD-Ersatzanzeigen, Scan-Disziplin und Ausleiten ungewöhnlicher Fluglagen bei Teilausfall.',
        },
        {
          weekTag: 'Woche 3 · Navigation & Abflüge',
          title: 'IFR-Navigation, Freigaben & Abflüge (ODP/SID)',
          description: 'VOR, DME, ILS, RNAV/WAAS GPS, Aufnehmen von IFR-Freigaben, Steiggradienten, Obstacle Departure Procedures und SIDs.',
        },
        {
          weekTag: 'Woche 4 · Strecke & Holdings',
          title: 'Streckenkarten, Holdings & Anflugrouten (STARs)',
          description: 'Low-Altitude-Luftstraßen, sichere Mindesthöhen, Holding-Einflüge (Direct, Parallel, Teardrop), STARs und Procedure Turns.',
        },
        {
          weekTag: 'Woche 5 · Anflüge & Wetter',
          title: 'Instrumentenanflüge & IFR-Wettergefahren',
          description: 'Briefing von ILS- und RNAV/VOR-Karten, Minima nach 14 CFR 91.175, Fehlanflüge, Vereisung und eingelagerte Gewitter.',
        },
        {
          weekTag: 'Woche 6 · Planung & Notfälle',
          title: 'IFR-Streckenplanung, Funkausfall & Prüfung',
          description: '1-2-3-Ausweichregel, gesetzliche Treibstoffreserven (91.167), Funkausfall-Verfahren (14 CFR 91.185) und Strategie für den IFR-Test.',
        },
      ],
      learnMoreNote:
        'Aufgebaut auf dem Instrument Flying Handbook (FAA-H-8083-15B) und dem Instrument Procedures Handbook (FAA-H-8083-16B) zusammen mit dem Instrument Rating – Airplane ACS (FAA-S-ACS-8C).',
      syllabusBadge: 'VOLLSTÄNDIGER IFR-LEHRPLAN · IR1–IR12 · 50 STUNDEN',
      syllabusTitle: '6-Wochen-IFR-Lehrplan (50 Unterrichtsstunden)',
      syllabusSubtitle:
        '12 strukturierte Einheiten (2 Termine pro Woche) zu allen Kapiteln von FAA-H-8083-15B und FAA-H-8083-16B, Anflugkarten-Briefings und FAA-IFR-Testübungen.',
      syllabusAllFilter: 'Alle 12 Einheiten (50 Std.)',
      materialsSubtitle:
        'Ihr 4-stufiger IFR-Leseplan folgt direkt den Einheiten IR1–IR12 in FAA-H-8083-15B und 16B. Darunter finden Sie die FAA-Bibliothek nach Lizenzstufe.',
      checkoutTitle: 'IFR-Platz sichern & Kursgebühr bezahlen',
      checkoutSubtitle:
        'Tragen Sie Ihre Daten ein und bestätigen Sie die Kursbedingungen für die sichere Zahlung des 6-Wochen-Kurses FAA Instrument Rating (50 Stunden).',
      tuitionLabel: 'Gesamtgebühr IFR-Kurs (6 Wochen)',
      tuitionDetail:
        'Gesamtpreis in Israelischen Schekel inkl. MwSt. (50 Unterrichtsstunden, IR1–IR12, FAA-H-8083-15B & 16B). Termine und Format werden nach Anmeldung bestätigt.',
    },
    cpl: {
      heroBadge: 'FAA COMMERCIAL PILOT GROUND SCHOOL · 4 WOCHEN · 40 UNTERRICHTSSTUNDEN',
      heroTitle: 'FAA Commercial Pilot (CPL) Ground School & Prüfungsvorbereitung',
      heroSubtitle:
        'Ein 4-wöchiger Live-Kurs (40 Unterrichtsstunden, 8 Einheiten) nach dem Commercial Pilot – Airplane ACS (FAA-S-ACS-7B), 14 CFR Parts 61, 91 & 119 / AC 120-12A, komplexen und Höhensystemen sowie CPL-Manövern.',
      heroSecondaryCta: '4-Wochen-CPL-Lehrplan ansehen',
      durationValue: '4 Wochen',
      hoursValue: '40 Unterrichtsstunden · 8 Einheiten',
      tuitionNote: 'Gesamter 4-Wochen-CPL-Kurs in ILS (inkl. MwSt.)',
      learnBadge: '4-WOCHEN-CPL-FAHRPLAN · ACS-7B & PART 119',
      learnTitle: 'Was Sie im CPL-Kurs beherrschen werden',
      learnSubtitle:
        'Für Privatpiloten auf dem Weg zur Berufspilotenlizenz: gewerbliche Rechtsgrenzen, komplexe und Höhensysteme, CPL-Manöver und sichere Prüfungsvorbereitung.',
      learnPillars: [
        {
          weekTag: 'Woche 1 · Regeln & komplexe Systeme',
          title: 'CPL-Rechte, Part 119 & komplexe Systeme',
          description: 'Gewerbliche vs. private Beförderung (AC 120-12A), Leasing, Verstellpropeller, Einziehfahrwerk, Turboaufladung und Mehrkreis-Elektrik.',
        },
        {
          weekTag: 'Woche 2 · Höhenflug & Manöver',
          title: 'Druckkabine, Sauerstoff & CPL-Manöver',
          description: 'Kabinenbedruckung, Sauerstoffregeln 14 CFR 91.211, Höhenphysiologie, Manövergeschwindigkeitsdiagramme, Chandelles, Lazy Eights und Steilspiralen.',
        },
        {
          weekTag: 'Woche 3 · Leistung & Höhenwetter',
          title: 'Erweiterte W&B, Flugleistung & Höhenwetter',
          description: 'Schwerpunktverschiebung, % MAC, mehrstufige Kraftstoffplanung, maximale Reichweite, Jetstreams, Klarluftturbulenz und Schwergewitter.',
        },
        {
          weekTag: 'Woche 4 · Navigation, Notfälle & Prüfung',
          title: 'CPL-Navigation, Notverfahren & Prüfung',
          description: 'Bezugshöhe (Eights on Pylons), Klasse A/RVSM & nicht funktionsfähige Ausrüstung (91.213), Power-Off-180°-Landeanflug, NTSB 830 und CPL-Prüfungsstrategie.',
        },
      ],
      learnMoreNote:
        'Aufgebaut auf dem Commercial Pilot – Airplane ACS (FAA-S-ACS-7B), 14 CFR Part 119 / AC 120-12A, fortgeschrittenen System- und Leistungskapiteln von FAA-H-8083-25C und den CPL-Manövern im Airplane Flying Handbook.',
      syllabusBadge: 'VOLLSTÄNDIGER CPL-LEHRPLAN · CP1–CP8 · 40 STUNDEN',
      syllabusTitle: '4-Wochen-CPL-Lehrplan (40 Unterrichtsstunden)',
      syllabusSubtitle:
        '8 intensive Einheiten (2 Termine pro Woche) zu gewerblichen Vorschriften, komplexen und Höhensystemen, Leistungsrechnung und Strategie für den schriftlichen FAA-CPL-Test.',
      syllabusAllFilter: 'Alle 8 Einheiten (40 Std.)',
      materialsSubtitle:
        'Ihr 4-wöchiger CPL-Leseplan entspricht direkt den Einheiten CP1–CP8 in ACS-7B, Part 119 und offiziellen FAA-Handbüchern. Darunter die FAA-Bibliothek nach Lizenzstufe.',
      checkoutTitle: 'CPL-Platz sichern & Kursgebühr bezahlen',
      checkoutSubtitle:
        'Tragen Sie Ihre Daten ein und bestätigen Sie die Kursbedingungen für die sichere Zahlung des 4-Wochen-Kurses FAA Commercial Pilot (40 Stunden).',
      tuitionLabel: 'Gesamtgebühr CPL-Kurs (4 Wochen)',
      tuitionDetail:
        'Gesamtpreis in Israelischen Schekel inkl. MwSt. (40 Unterrichtsstunden, CP1–CP8, Commercial ACS-7B & Part 119). Termine und Format werden nach Anmeldung bestätigt.',
    },
  },
  oralPrep: GROUND_SCHOOL_ORAL_PREP_DE,
  instructorProfile: GROUND_SCHOOL_INSTRUCTOR_PROFILE_DE,
  additionalInstructors: GROUND_SCHOOL_ADDITIONAL_INSTRUCTORS_DE,
};
