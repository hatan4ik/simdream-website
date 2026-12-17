import type { GroundSchoolCopy } from './types';

export const GROUND_SCHOOL_COPY_FR: GroundSchoolCopy = {
  navLabel: 'Cours au sol',
  courseSelectorLabel: 'Choisissez votre parcours FAA',
  courseTabs: {
    ppl: {
      tabLabel: 'Private Pilot (PPL · PAR)',
      tabMeta: '8 semaines · 60 h · 16 leçons',
      tabSummary: 'Les 17 chapitres du PHAK pour débuter et préparer l’examen PAR.',
    },
    ifr: {
      tabLabel: 'Instrument Rating (IFR · IRA)',
      tabMeta: '6 semaines · 50 h · 12 leçons',
      tabSummary: 'Maîtrise IFH & IPH : approches, attentes, clairances et examen IRA.',
    },
    cpl: {
      tabLabel: 'Commercial Pilot (CPL · CAX)',
      tabMeta: '4 semaines · 40 h · 8 leçons',
      tabSummary: 'Règles Part 119, systèmes complexes/haute altitude, manœuvres et CAX.',
    },
  },
  heroBadge: 'COURS AU SOL FAA PRIVATE PILOT · 8 SEMAINES · 60 HEURES EN CLASSE',
  heroTitle: 'Cours au sol FAA Private Pilot et préparation à l’examen',
  heroSubtitle:
    'Une formation en direct de 8 semaines (60 heures en classe, 16 leçons) construite directement sur les 17 chapitres du Pilot’s Handbook of Aeronautical Knowledge (PHAK, FAA-H-8083-25C), les 14 CFR Parts 61 & 91 et le Private Pilot ACS.',
  heroPrimaryCta: 'S’inscrire et payer en ligne',
  heroSecondaryCta: 'Programme PHAK sur 8 semaines',
  heroInquiryCta: 'Dates de la prochaine session',
  stats: {
    durationLabel: 'Durée',
    durationValue: '8 semaines',
    hoursLabel: 'Programme',
    hoursValue: '60 heures de cours · 16 leçons',
    instructorLabel: 'Instructeur principal',
    instructorRole: 'Instructeur certifié FAA (CFI / CFII / MEI)',
    tuitionLabel: 'Frais de formation',
    tuitionNote: 'Formation complète 8 semaines en ILS (TVA incluse)',
  },
  whyUsBadge: 'POURQUOI NOUS CHOISIR · 20 ANS D’ENSEIGNEMENT AÉRONAUTIQUE',
  whyUsTitle: '20 ans d’instruction : poser des bases solides dès le premier jour',
  whyUsLead:
    'Beaucoup d’élèves-pilotes commencent par la voie la plus coûteuse : mémoriser des banques de questions sans logique, déchiffrer seuls l’anglais réglementaire de la FAA ou voyager à l’étranger uniquement pour suivre des cours en salle. Forts de 20 ans d’instruction, nous vous apprenons à calculer, briefer et raisonner sur l’ensemble du PHAK dès le premier cours.',
  whyUsPillars: [
    {
      title: '20 ans d’instruction : comprendre au lieu de réciter par cœur',
      description:
        'Le par-cœur s’effondre dès qu’une question change de formulation ou que l’examinateur demande « pourquoi ? » lors de l’épreuve orale. Deux décennies de pédagogie construisent une maîtrise solide de l’aérodynamique, de la météo, de l’espace aérien et des performances.',
    },
    {
      title: 'Maîtriser l’anglais aéronautique avant le jour de l’examen',
      description:
        'Les règlements FAR/AIM, les légendes de cartes Sectional, les bulletins météo et les sujets FAA reposent sur un anglais technique exigeant. Pendant 8 semaines, vous travaillez directement avec le vocabulaire officiel du PHAK.',
    },
    {
      title: 'Économiser sur les déplacements en étudiant depuis chez vous',
      description:
        'Suivre les cours au sol à l’étranger consomme un budget considérable en vols, hôtels et journées d’attente avant même votre première heure de vol. Complétez les 60 heures depuis Israël (Tel-Aviv, en ligne ou hybride) et gardez votre budget pour voler.',
    },
    {
      title: 'Préparation guidée au FAA Private Pilot Knowledge Test (PAR)',
      description:
        'Nous parcourons étape par étape le format officiel du test FAA : lecture du livret de figures (Testing Supplement), gestion du temps sur les calculs E6B et repérage des pièges classiques.',
    },
    {
      title: 'Diagnostic ciblé de vos points faibles sur les 16 leçons',
      description:
        'Au lieu de relire ce que vous maîtrisez déjà, votre instructeur identifie vos lacunes précises dans les 17 chapitres du PHAK et les comble par des exercices ciblés et des débriefings individuels.',
    },
  ],
  overviewBadge: 'ENVIRONNEMENT DE CLASSE',
  overviewTitle: 'Un enseignement au sol structuré avec des pilotes en activité',
  overview:
    'Nos instructeurs donnent vie aux manuels de la FAA à travers des échanges en classe, des exercices sur cartes Sectional et des cas réels de cockpit. Participez à Tel-Aviv, en direct en ligne ou en format hybride.',
  classroomTitle: 'Apprendre et pratiquer avec d’autres élèves-pilotes',
  classroomDescription:
    'Chaque séance laisse le temps de poser vos questions, de tracer des navigations sur carte Sectional, de résoudre des calculs de vent au E6B et de décoder des METAR et TAF réels avant votre premier vol.',
  instructorCardBadge: 'INSTRUCTEUR PRINCIPAL',
  instructorCardDescription:
    'Instructeur de vol FAA en activité qui accompagne les candidats semaine après semaine à travers les 17 chapitres du PHAK, de l’aérodynamique à la navigation VFR et à la préparation de l’oral.',
  learnBadge: 'FEUILLE DE ROUTE 8 SEMAINES · CHAPITRES PHAK 1–17',
  learnTitle: 'Ce que vous apprendrez, semaine après semaine',
  learnSubtitle:
    'Chaque semaine correspond directement à des chapitres précis du Pilot’s Handbook of Aeronautical Knowledge (PHAK, FAA-H-8083-25C), aux 14 CFR Parts 61 & 91 et au Private Pilot – Airplane ACS (FAA-S-ACS-6C).',
  learnPillars: [
    {
      weekTag: 'Semaine 1 · PHAK ch. 1, 3–5',
      title: 'Règles FAA, cellule et aérodynamique',
      description: 'Certification (Part 61), règles d’exploitation (Part 91), structure de l’avion, quatre forces en vol, décrochage, stabilité et turbulence de sillage.',
    },
    {
      weekTag: 'Semaine 2 · PHAK ch. 6 et 8',
      title: 'Commandes et instruments de vol',
      description: 'Gouvernes primaires et secondaires, volets et trim, instruments pitot-statiques et gyroscopiques, erreurs du compas magnétique et Glass Cockpit.',
    },
    {
      weekTag: 'Semaine 3 · PHAK ch. 7 et 9',
      title: 'Systèmes avion et navigabilité',
      description: 'Moteur, hélice, circuits électrique et carburant, train d’atterrissage, limitations POH/AFM, documents obligatoires, visites et consignes AD.',
    },
    {
      weekTag: 'Semaine 4 · PHAK ch. 10–11',
      title: 'Masse, centrage et performances',
      description: 'Calculs de centrage (CG), abaques de chargement, altitude densité, distances de décollage et d’atterrissage, montée, croisière et autonomie.',
    },
    {
      weekTag: 'Semaine 5 · PHAK ch. 14–15',
      title: 'Aérodromes et espace aérien (NAS)',
      description: 'Aérodromes contrôlés et non contrôlés, circuits de piste, balisage, phraséologie ATC, classes d’espace (A–G), cartes Sectional et NOTAM.',
    },
    {
      weekTag: 'Semaine 6 · PHAK ch. 12–13',
      title: 'Météorologie et services météo',
      description: 'Atmosphère, fronts, givrage, turbulence, orages, décodage METAR/TAF/PIREP, avis AIRMET/SIGMET et prise de décision Go/No-Go.',
    },
    {
      weekTag: 'Semaine 7 · PHAK ch. 2 et 17',
      title: 'Facteurs aéromédicaux et ADM',
      description: 'Aptitude IMSAFE, certificats médicaux, hypoxie, désorientation spatiale, illusions en vol, modèles PAVE/DECIDE et gestion des ressources (SRM).',
    },
    {
      weekTag: 'Semaine 8 · PHAK ch. 16 et ACS',
      title: 'Navigation VFR, urgences et préparation PAR',
      description: 'Cheminement, estime, préparation au E6B, plan de vol VFR, pannes systèmes, évitement de l’IMC involontaire et stratégie d’examen.',
    },
  ],
  learnMoreNote:
    'Le PHAK (FAA-H-8083-25C) constitue le manuel principal de l’examen écrit FAA Private Pilot. L’Airplane Flying Handbook (FAA-H-8083-3C) intervient séparément comme support aux manœuvres en vol et aux procédures d’urgence.',
  audienceBadge: 'PUBLIC VISÉ',
  audienceTitle: 'À qui s’adressent ces cours au sol',
  audienceSubtitle: 'Aucune heure de vol préalable n’est requise : il suffit de vouloir maîtriser les fondamentaux.',
  audienceItems: [
    {
      title: 'Futurs candidats au certificat Private Pilot',
      description: 'Construisez une base aéronautique complète avant d’investir dans vos heures de vol et comprenez le parcours FAA dès le début.',
    },
    {
      title: 'Élèves en début ou en cours de formation pratique',
      description: 'Associez vos vols à un cours au sol hebdomadaire structuré pour donner un sens concret à chaque briefing et chaque manœuvre.',
    },
    {
      title: 'Candidats au FAA Private Pilot Knowledge Test (PAR)',
      description: 'Parcourez méthodiquement les 17 chapitres du PHAK, entraînez-vous sur cartes et E6B et corrigez vos points faibles avec un instructeur.',
    },
    {
      title: 'Passionnés souhaitant approfondir leurs connaissances',
      description: 'Renforcez votre compréhension de l’espace aérien, de la météo, des systèmes avion et de la prise de décision en groupe.',
    },
  ],
  syllabusBadge: 'SYLLABUS COMPLET · GL1–GL16 · 17 CHAPITRES PHAK',
  syllabusTitle: 'Programme sur 8 semaines (60 heures en classe)',
  syllabusSubtitle:
    'Construit directement sur les 17 chapitres du Pilot’s Handbook of Aeronautical Knowledge (PHAK, FAA-H-8083-25C), les 14 CFR Parts 61 & 91 et le Private Pilot – Airplane ACS (FAA-S-ACS-6C). Deux séances par semaine.',
  syllabusAllFilter: 'Toutes les 16 leçons (60 h)',
  syllabusCategoryLabels: {
    regulations: 'Règles & espace aérien',
    aerodynamics: 'Aérodynamique',
    systems: 'Systèmes & instruments',
    performance: 'Performances & centrage',
    operations: 'Aérodromes & urgences',
    weather: 'Météo',
    'human-factors': 'ADM & médecine',
    navigation: 'Navigation',
  },
  syllabusWeekPrefix: 'Semaine',
  syllabusHoursUnit: 'h',
  syllabusTotalLabel: 'Total d’heures en classe',
  syllabusTopicCol: 'Thèmes et portée',
  syllabusRefsLabel: 'Réf. FAA',
  materialsBadge: 'SUPPORTS DE COURS ET GUIDE DES MANUELS FAA',
  materialsTitle: 'Plan de lecture PHAK et bibliothèque FAA par qualification',
  materialsSubtitle:
    'Votre plan de lecture suit fidèlement le syllabus sur 8 semaines et couvre les 17 chapitres du PHAK. Ci-dessous, les manuels officiels de la FAA sont classés par certificat et qualification afin de distinguer clairement les ouvrages Private Pilot des étapes ultérieures.',
  materialsReadingLabel: 'Chapitres assignés et sources officielles',
  materialsReferencesTitle: 'Manuels officiels FAA par certificat et qualification',
  materialsReferencesSubtitle:
    'Vous débutez la formation FAA ? Concentrez-vous uniquement sur l’onglet « Private Pilot ». Les manuels Instrument, Commercial et Flight Instructor (CFI) figurent séparément à titre de feuille de route et ne font pas partie de ce cours.',
  materialsTierLabels: {
    private: 'Private Pilot (ce cours)',
    instrument: 'Qualification IFR (suite)',
    commercial: 'Pilote commercial (CPL)',
    cfi: 'Instructeur (CFI)',
  },
  materialsTierDescriptions: {
    private:
      'Ouvrages principaux et complémentaires du cours Private Pilot : le PHAK couvre tout l’examen écrit, le FAR/AIM et l’ACS fixent les règles et standards, et l’Airplane Flying Handbook accompagne les manœuvres en vol.',
    instrument:
      'Non requis pour le Private Pilot. Ces manuels servent ensuite pour la qualification aux instruments (Instrument Rating / IRA).',
    commercial:
      'Non requis pour le Private Pilot. Ces références servent plus tard pour la certification Commercial Pilot (CAX).',
    cfi:
      'Non requis pour le Private Pilot. L’Aviation Instructor’s Handbook (FOI) et l’AC 61-65 concernent exclusivement les candidats instructeurs (CFI).',
  },
  materialsRoleLabels: {
    primary: 'Manuel / standard principal',
    companion: 'Compagnon de vol',
    reference: 'Référence optionnelle',
  },
  materialsOpenManual: 'Ouvrir sur le site FAA',
  formatTitle: 'Modalités de participation',
  formatItems: ['Séances en direct en ligne', 'Salle de cours à Tel-Aviv', 'Format hybride défini avec le coordinateur'],
  checkoutBadge: 'INSCRIPTION ET PAIEMENT EN LIGNE',
  checkoutTitle: 'Réservez votre place et réglez la formation',
  checkoutSubtitle:
    'Renseignez vos coordonnées et confirmez les conditions du programme pour accéder au paiement sécurisé du cours complet Private Pilot Ground School (8 semaines, 60 heures).',
  tuitionLabel: 'Tarif complet du cours (8 semaines)',
  tuitionDetail:
    'Montant total affiché en shekels israéliens, TVA incluse (60 heures en classe, GL1–GL16, chapitres PHAK 1 à 17). Les dates et le format sont confirmés après inscription.',
  checkoutSubmit: 'Passer au paiement sécurisé',
  checkoutSubmitting: 'Ouverture du paiement…',
  checkoutRedirecting: 'Redirection vers le paiement…',
  checkoutError: 'Impossible d’ouvrir le paiement pour le moment. Vérifiez vos informations ou utilisez le formulaire ci-dessous.',
  invalidPhoneError: 'Indiquez un numéro de téléphone avec indicatif pays, par exemple +972…',
  requestBadge: 'QUESTIONS SUR LA PROCHAINE SESSION',
  requestTitle: 'Des questions avant de vous inscrire ?',
  requestDescription:
    'Demandez la date de la prochaine session, les horaires du soir ou un conseil entre les parcours FAA et EASA. Votre demande est transmise directement au coordinateur.',
  formName: 'Nom complet',
  formEmail: 'Adresse e-mail',
  formPhone: 'Téléphone / WhatsApp',
  formPathway: 'Parcours de formation',
  formModality: 'Format souhaité',
  formFocus: 'Sujets ou questions',
  formFocusPlaceholder: 'Ex. : date de la prochaine session, horaires du soir ou calendrier pour le FAA Private Pilot Knowledge Test…',
  formConsent: 'J’accepte que Sim Dream utilise ces informations pour répondre à ma demande concernant les cours au sol, conformément à la Politique de confidentialité.',
  formSubmit: 'Envoyer la demande',
  formSubmitting: 'Envoi…',
  formSuccessTitle: 'Demande enregistrée',
  formSuccessDescription: 'Notre coordinateur a bien reçu votre demande et vous transmettra les dates et horaires de la prochaine session.',
  formError: 'Impossible d’envoyer votre demande. Vérifiez les champs et réessayez.',
  pathwayOptions: {
    faa: 'Cours au sol FAA Private Pilot (PAR)',
    easa: 'Préparation aux connaissances / oral EASA',
    exploring: 'Hésitation / qualifications futures (IR, CPL, CFI)',
  },
  modalityOptions: {
    online: 'En ligne (en direct)',
    in_person: 'En présentiel à Tel-Aviv',
    hybrid: 'Hybride',
  },
  disclosureTitle: 'Information réglementaire importante',
  disclosure:
    'Ces cours au sol constituent un accompagnement pédagogique indépendant et une préparation aux examens. Ce programme n’est pas une école de pilotage agréée par la FAA ou l’EASA, ne délivre ni certificat, ni qualification, ni crédit officiel de formation ni résultat d’examen, et ne garantit pas la réussite à un examen externe. Les dates définitives sont confirmées avec chaque élève inscrit.',
  advancedTracks: {
    ifr: {
      heroBadge: 'COURS AU SOL FAA INSTRUMENT RATING · 6 SEMAINES · 50 HEURES EN CLASSE',
      heroTitle: 'Cours au sol FAA Instrument Rating (IFR) et préparation IRA',
      heroSubtitle:
        'Une formation en direct de 6 semaines (50 heures en classe, 12 leçons) construite sur les 11 chapitres de l’Instrument Flying Handbook (IFH, FAA-H-8083-15B), les 6 chapitres de l’Instrument Procedures Handbook (IPH, FAA-H-8083-16B), le Part 91 IFR et l’ACS.',
      heroSecondaryCta: 'Programme IFR sur 6 semaines',
      durationValue: '6 semaines',
      hoursValue: '50 heures de cours · 12 leçons',
      tuitionNote: 'Formation IFR complète 6 semaines en ILS (TVA incluse)',
      learnBadge: 'FEUILLE DE ROUTE IFR 6 SEMAINES · IFH CH. 1–11 & IPH CH. 1–6',
      learnTitle: 'Ce que vous maîtriserez en cours au sol IFR',
      learnSubtitle:
        'Chaque semaine progresse du vol aux instruments et des règles IFR aux cartes en route, circuits d’attente, approches ILS/RNAV, givrage et pannes radio.',
      learnPillars: [
        {
          weekTag: 'Semaine 1 · IFH ch. 1–3',
          title: 'Règles IFR, maintien de compétences et désorientation',
          description: 'Prérequis 14 CFR 61.65, règle 6 HITS, équipement GRABCARD, illusions en IMC et gestion des risques IFR monopilote.',
        },
        {
          weekTag: 'Semaine 2 · IFH ch. 4–7',
          title: 'Instruments, Glass Cockpit et circuit visuel',
          description: 'Pannes pitot-statiques et gyro/AHRS, modes dégradés PFD, discipline de scan et récupération en panneau partiel.',
        },
        {
          weekTag: 'Semaine 3 · IFH ch. 9–10 · IPH ch. 1',
          title: 'Navigation IFR, clairances et départs (ODP/SID)',
          description: 'VOR, DME, ILS, RNAV/WAAS GPS, clairances CRAFT, pentes de montée, ODP et procédures SID.',
        },
        {
          weekTag: 'Semaine 4 · IPH ch. 2–3',
          title: 'Cartes en route, attentes et arrivées (STAR)',
          description: 'Routes basse altitude, altitudes MEA/MOCA/OROCA, entrées d’attente (directe, parallèle, goutte d’eau), STAR et virages conventionnels.',
        },
        {
          weekTag: 'Semaine 5 · IPH ch. 4 · Météo',
          title: 'Approches aux instruments et météo IFR',
          description: 'Briefing des fiches ILS et RNAV/VOR, minimums 14 CFR 91.175, remise de gaz, givrage structural et orages noyés.',
        },
        {
          weekTag: 'Semaine 6 · IFH ch. 8 & 11 · IPH ch. 5–6',
          title: 'Navigation IFR, perte radio et préparation IRA',
          description: 'Règle 1-2-3 de dégagement, minimums 600-2/800-2, réserves carburant (91.167), perte radio AVEF/MEA (91.185) et stratégie IRA.',
        },
      ],
      learnMoreNote:
        'Construit sur l’Instrument Flying Handbook (FAA-H-8083-15B) et l’Instrument Procedures Handbook (FAA-H-8083-16B), associés à l’Instrument Rating – Airplane ACS (FAA-S-ACS-8C).',
      syllabusBadge: 'SYLLABUS IFR COMPLET · IR1–IR12 · IFH & IPH',
      syllabusTitle: 'Programme Instrument Rating sur 6 semaines (50 heures)',
      syllabusSubtitle:
        '12 leçons structurées (2 séances par semaine) couvrant l’intégralité de l’IFH (ch. 1–11) et de l’IPH (ch. 1–6), l’étude de fiches d’approche et l’examen FAA IRA.',
      syllabusAllFilter: 'Toutes les 12 leçons (50 h)',
      materialsSubtitle:
        'Votre plan de lecture IFR en 4 étapes suit exactement les leçons IR1–IR12 de l’IFH et de l’IPH. La bibliothèque FAA ci-dessous est triée par qualification.',
      checkoutTitle: 'Réservez votre place IFR et réglez la formation',
      checkoutSubtitle:
        'Renseignez vos coordonnées et confirmez les conditions du programme pour accéder au paiement sécurisé du cours complet FAA Instrument Rating (6 semaines, 50 heures).',
      tuitionLabel: 'Tarif complet IFR (6 semaines)',
      tuitionDetail:
        'Montant total en shekels israéliens, TVA incluse (50 heures en classe, IR1–IR12, IFH ch. 1–11 & IPH ch. 1–6). Les dates et le format sont confirmés après inscription.',
    },
    cpl: {
      heroBadge: 'COURS AU SOL FAA COMMERCIAL PILOT · 4 SEMAINES · 40 HEURES EN CLASSE',
      heroTitle: 'Cours au sol FAA Commercial Pilot (CPL) et préparation CAX',
      heroSubtitle:
        'Une formation en direct de 4 semaines (40 heures en classe, 8 leçons) basée sur le Commercial Pilot – Airplane ACS (FAA-S-ACS-7B), les 14 CFR Parts 61, 91 & 119 / AC 120-12A, les systèmes avancés du PHAK et les manœuvres commerciales de l’AFH.',
      heroSecondaryCta: 'Programme CPL sur 4 semaines',
      durationValue: '4 semaines',
      hoursValue: '40 heures de cours · 8 leçons',
      tuitionNote: 'Formation CPL complète 4 semaines en ILS (TVA incluse)',
      learnBadge: 'FEUILLE DE ROUTE CPL 4 SEMAINES · ACS-7B & PART 119',
      learnTitle: 'Ce que vous maîtriserez en cours au sol CPL',
      learnSubtitle:
        'Conçu pour les pilotes privés visant le niveau professionnel : cadre réglementaire, systèmes complexes et haute altitude, manœuvres commerciales et examen CAX.',
      learnPillars: [
        {
          weekTag: 'Semaine 1 · 14 CFR 61/119 · PHAK ch. 7',
          title: 'Privilèges CPL, Part 119 et systèmes complexes',
          description: 'Transport public vs privé (AC 120-12A), locations, hélice à pas variable, train rentrant, turbocompression et circuits électriques avancés.',
        },
        {
          weekTag: 'Semaine 2 · PHAK ch. 5 & 17 · AFH ch. 7, 10, 16',
          title: 'Pressurisation, oxygène et manœuvres commerciales',
          description: 'Pressurisation cabine, règles oxygène 14 CFR 91.211, physiologie haute altitude, diagrammes Va/Vg, Chandelles, Lazy Eights et spirales serrées.',
        },
        {
          weekTag: 'Semaine 3 · PHAK ch. 10–13 · Météo',
          title: 'Centrage avancé, performances et météo haute altitude',
          description: 'Transferts de masse, % MAC, consommation multi-étapes, rayon d’action (L/Dmax), courants-jets, turbulence en air clair et orages violents.',
        },
        {
          weekTag: 'Semaine 4 · PHAK ch. 15–16 · AFH ch. 9 & 18',
          title: 'Navigation commerciale, urgences et préparation CAX',
          description: 'Altitude pivot (Eights on Pylons), classe A/RVSM et MEL (91.213), approche Power-Off 180°, rapports NTSB 830 et stratégie CAX.',
        },
      ],
      learnMoreNote:
        'Construit sur le Commercial Pilot – Airplane ACS (FAA-S-ACS-7B), les 14 CFR Part 119 / AC 120-12A, les chapitres avancés du PHAK et les manœuvres commerciales de l’AFH.',
      syllabusBadge: 'SYLLABUS CPL COMPLET · CP1–CP8 · ACS-7B',
      syllabusTitle: 'Programme Commercial Pilot sur 4 semaines (40 heures)',
      syllabusSubtitle:
        '8 leçons intensives (2 séances par semaine) couvrant la réglementation commerciale, les systèmes complexes/haute altitude, les calculs avancés et l’examen FAA CAX.',
      syllabusAllFilter: 'Toutes les 8 leçons (40 h)',
      materialsSubtitle:
        'Votre plan de lecture CPL suit directement les leçons CP1–CP8 sur l’ACS-7B, Part 119, le PHAK et l’AFH. Les manuels FAA sont triés par qualification ci-dessous.',
      checkoutTitle: 'Réservez votre place CPL et réglez la formation',
      checkoutSubtitle:
        'Renseignez vos coordonnées et confirmez les conditions du programme pour accéder au paiement sécurisé du cours complet FAA Commercial Pilot (4 semaines, 40 heures).',
      tuitionLabel: 'Tarif complet CPL (4 semaines)',
      tuitionDetail:
        'Montant total en shekels israéliens, TVA incluse (40 heures en classe, CP1–CP8, Commercial ACS-7B & Part 119). Les dates et le format sont confirmés après inscription.',
    },
  },
};
