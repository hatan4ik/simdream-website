import {
  GROUND_SCHOOL_ADDITIONAL_INSTRUCTORS_FR,
  GROUND_SCHOOL_INSTRUCTOR_PROFILE_FR,
} from './instructor/fr';
import { GROUND_SCHOOL_ORAL_PREP_FR } from './oral-prep/fr';
import type { GroundSchoolCopy } from './types';

export const GROUND_SCHOOL_COPY_FR: GroundSchoolCopy = {
  navLabel: 'Cours au sol',
  courseSelectorLabel: 'Choisissez votre parcours FAA',
  courseTabs: {
    ppl: {
      tabLabel: 'Pilote privé (PPL)',
      tabMeta: '8 semaines · 60 h · 16 leçons',
      tabSummary: 'Les 17 chapitres du manuel officiel de la FAA pour débuter et préparer l’examen écrit.',
    },
    ifr: {
      tabLabel: 'Qualification aux instruments (IFR)',
      tabMeta: '6 semaines · 50 h · 12 leçons',
      tabSummary: 'Cours au sol IFR complet : clairances, attentes, approches, météo et examen théorique.',
    },
    cpl: {
      tabLabel: 'Pilote commercial (CPL)',
      tabMeta: '4 semaines · 40 h · 8 leçons',
      tabSummary: 'Règles commerciales Part 119, systèmes complexes et haute altitude, manœuvres et examen écrit.',
    },
  },
  heroBadge: 'COURS AU SOL FAA PRIVATE PILOT · 8 SEMAINES · 60 HEURES EN CLASSE',
  heroTitle: 'Cours au sol FAA Private Pilot et préparation à l’examen',
  heroSubtitle:
    'Une formation en direct de 8 semaines (60 heures en classe, 16 leçons) construite directement sur les 17 chapitres du manuel officiel Pilot’s Handbook of Aeronautical Knowledge (FAA-H-8083-25C), les 14 CFR Parts 61 & 91 et le Private Pilot ACS.',
  heroPrimaryCta: 'S’inscrire et payer en ligne',
  heroSecondaryCta: 'Voir le programme (8 semaines)',
  heroInquiryCta: 'Dates de la prochaine session',
  stats: {
    durationLabel: 'Durée',
    durationValue: '8 semaines',
    hoursLabel: 'Programme',
    hoursValue: '60 heures de cours · 16 leçons',
    instructorLabel: 'Instructeur principal',
    instructorRole: 'Instructeur certifié FAA (vol, instruments et multimoteur)',
    tuitionLabel: 'Frais de formation',
    tuitionNote: 'Formation complète 8 semaines en ILS (TVA incluse)',
  },
  whyUsBadge: 'POURQUOI NOUS CHOISIR · 20 ANS D’ENSEIGNEMENT AÉRONAUTIQUE',
  whyUsTitle: '20 ans d’instruction : poser des bases solides dès le premier jour',
  whyUsLead:
    'Beaucoup d’élèves-pilotes commencent par la voie la plus coûteuse : mémoriser des banques de questions sans logique, déchiffrer seuls l’anglais réglementaire de la FAA ou voyager à l’étranger uniquement pour suivre des cours en salle. Forts de 20 ans d’instruction, nous vous apprenons à calculer, briefer et raisonner sur l’ensemble du manuel officiel dès le premier cours.',
  whyUsPillars: [
    {
      title: '20 ans d’instruction : comprendre au lieu de réciter par cœur',
      description:
        'Le par-cœur s’effondre dès qu’une question change de formulation ou que l’examinateur demande « pourquoi ? » lors de l’épreuve orale. Deux décennies de pédagogie construisent une maîtrise solide de l’aérodynamique, de la météo, de l’espace aérien et des performances.',
    },
    {
      title: 'Maîtriser l’anglais aéronautique avant le jour de l’examen',
      description:
        'Les règlements FAR/AIM, les légendes de cartes Sectional, les bulletins météo et les sujets FAA reposent sur un anglais technique exigeant. Pendant 8 semaines, vous travaillez directement avec le vocabulaire officiel des manuels FAA.',
    },
    {
      title: 'Économiser sur les déplacements en étudiant depuis chez vous',
      description:
        'Suivre les cours au sol à l’étranger consomme un budget considérable en vols, hôtels et journées d’attente avant même votre première heure de vol. Complétez les 60 heures depuis Israël (Tel-Aviv, en ligne ou hybride) et gardez votre budget pour voler.',
    },
    {
      title: 'Préparation guidée à l’examen écrit FAA Private Pilot',
      description:
        'Nous parcourons étape par étape le format officiel du test FAA : lecture du livret de figures (Testing Supplement), gestion du temps sur les calculs E6B et repérage des pièges classiques.',
    },
    {
      title: 'Diagnostic ciblé de vos points faibles sur les 16 leçons',
      description:
        'Au lieu de relire ce que vous maîtrisez déjà, votre instructeur identifie vos lacunes précises dans les 17 chapitres du manuel officiel et les comble par des exercices ciblés et des débriefings individuels.',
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
    'Instructeur de vol FAA en activité qui accompagne les candidats semaine après semaine à travers les 17 chapitres du manuel officiel, de l’aérodynamique à la navigation VFR et à la préparation de l’oral.',
  learnBadge: 'FEUILLE DE ROUTE 8 SEMAINES · LES 17 CHAPITRES DU MANUEL',
  learnTitle: 'Ce que vous apprendrez, semaine après semaine',
  learnSubtitle:
    'Chaque semaine correspond directement à des chapitres précis du Pilot’s Handbook of Aeronautical Knowledge (FAA-H-8083-25C), aux 14 CFR Parts 61 & 91 et au Private Pilot – Airplane ACS (FAA-S-ACS-6C).',
  learnPillars: [
    {
      weekTag: 'Semaine 1 · Ch. 1, 3–5',
      title: 'Règles FAA, cellule et aérodynamique',
      description: 'Certification (Part 61), règles d’exploitation (Part 91), structure de l’avion, quatre forces en vol, décrochage, stabilité et turbulence de sillage.',
    },
    {
      weekTag: 'Semaine 2 · Ch. 6 et 8',
      title: 'Commandes et instruments de vol',
      description: 'Gouvernes primaires et secondaires, volets et trim, instruments pitot-statiques et gyroscopiques, erreurs du compas magnétique et Glass Cockpit.',
    },
    {
      weekTag: 'Semaine 3 · Ch. 7 et 9',
      title: 'Systèmes avion et navigabilité',
      description: 'Moteur, hélice, circuits électrique et carburant, train d’atterrissage, limitations POH/AFM, documents obligatoires, visites et consignes AD.',
    },
    {
      weekTag: 'Semaine 4 · Ch. 10–11',
      title: 'Masse, centrage et performances',
      description: 'Calculs de centrage (CG), abaques de chargement, altitude densité, distances de décollage et d’atterrissage, montée, croisière et autonomie.',
    },
    {
      weekTag: 'Semaine 5 · Ch. 14–15',
      title: 'Aérodromes et espace aérien (NAS)',
      description: 'Aérodromes contrôlés et non contrôlés, circuits de piste, balisage, phraséologie ATC, classes d’espace (A–G), cartes Sectional et NOTAM.',
    },
    {
      weekTag: 'Semaine 6 · Ch. 12–13',
      title: 'Météorologie et services météo',
      description: 'Atmosphère, fronts, givrage, turbulence, orages, décodage METAR/TAF/PIREP, avis AIRMET/SIGMET et prise de décision Go/No-Go.',
    },
    {
      weekTag: 'Semaine 7 · Ch. 2 et 17',
      title: 'Facteurs aéromédicaux et prise de décision (ADM)',
      description: 'Aptitude du pilote avant le vol, certificats médicaux, hypoxie, désorientation spatiale, illusions en vol, gestion des risques et ressources monopilote (SRM).',
    },
    {
      weekTag: 'Semaine 8 · Ch. 16 et examen',
      title: 'Navigation VFR, urgences et préparation à l’examen',
      description: 'Cheminement, estime, préparation au E6B, plan de vol VFR, pannes systèmes, évitement de l’IMC involontaire et stratégie d’examen.',
    },
  ],
  learnMoreNote:
    'Le Pilot’s Handbook of Aeronautical Knowledge (FAA-H-8083-25C) constitue le manuel principal de l’examen écrit FAA Private Pilot. L’Airplane Flying Handbook (FAA-H-8083-3C) intervient séparément comme support aux manœuvres en vol et aux procédures d’urgence.',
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
      title: 'Candidats à l’examen écrit FAA Private Pilot',
      description: 'Parcourez méthodiquement les 17 chapitres du manuel officiel, entraînez-vous sur cartes et E6B et corrigez vos points faibles avec un instructeur.',
    },
    {
      title: 'Passionnés souhaitant approfondir leurs connaissances',
      description: 'Renforcez votre compréhension de l’espace aérien, de la météo, des systèmes avion et de la prise de décision en groupe.',
    },
  ],
  syllabusBadge: 'SYLLABUS COMPLET · GL1–GL16 · 17 CHAPITRES',
  syllabusTitle: 'Programme sur 8 semaines (60 heures en classe)',
  syllabusSubtitle:
    'Construit directement sur les 17 chapitres du Pilot’s Handbook of Aeronautical Knowledge (FAA-H-8083-25C), les 14 CFR Parts 61 & 91 et le Private Pilot – Airplane ACS (FAA-S-ACS-6C). Deux séances par semaine.',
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
  materialsTitle: 'Plan de lecture hebdomadaire et bibliothèque FAA par qualification',
  materialsSubtitle:
    'Votre plan de lecture suit fidèlement le syllabus sur 8 semaines et couvre les 17 chapitres du manuel officiel. Ci-dessous, les manuels de la FAA sont classés par certificat et qualification afin de repérer clairement les ouvrages correspondant à chaque étape.',
  materialsReadingLabel: 'Chapitres assignés et sources officielles',
  materialsReferencesTitle: 'Manuels officiels FAA par certificat et qualification',
  materialsReferencesSubtitle:
    'Vous débutez la formation FAA ? Concentrez-vous uniquement sur l’onglet « Pilote privé (PPL) ». Les manuels Instrument, Commercial et Instructeur (CFI) figurent séparément à titre de feuille de route.',
  materialsTierLabels: {
    private: 'Pilote privé (PPL)',
    instrument: 'Qualification aux instruments (IFR)',
    commercial: 'Pilote commercial (CPL)',
    cfi: 'Instructeur de vol (CFI)',
  },
  materialsTierDescriptions: {
    private:
      'Ouvrages principaux et complémentaires du cours Private Pilot : le FAA-H-8083-25C couvre tout l’examen écrit, le FAR/AIM et l’ACS fixent les règles et standards, et l’Airplane Flying Handbook accompagne les manœuvres en vol.',
    instrument:
      'Utilisés dans notre cours au sol IFR (non requis pour le Private Pilot) : centrés sur l’Instrument Flying Handbook (FAA-H-8083-15B) et l’Instrument Procedures Handbook (FAA-H-8083-16B).',
    commercial:
      'Utilisés dans notre cours au sol CPL (non requis pour le Private Pilot) : centrés sur le Commercial Pilot ACS (FAA-S-ACS-7B), les règles Part 119 et les manœuvres commerciales.',
    cfi:
      'Non requis pour PPL, IFR ou CPL. L’Aviation Instructor’s Handbook et la circulaire AC 61-65 concernent exclusivement les candidats instructeurs (CFI).',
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
    'Montant total affiché en shekels israéliens, TVA incluse (60 heures en classe, GL1–GL16, chapitres 1 à 17 du FAA-H-8083-25C). Les dates et le format sont confirmés après inscription.',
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
  formFocusPlaceholder: 'Ex. : date de la prochaine session, horaires du soir ou choix entre PPL, IFR et CPL…',
  formConsent: 'J’accepte que SimDream utilise ces informations pour répondre à ma demande concernant les cours au sol, conformément à la Politique de confidentialité.',
  formSubmit: 'Envoyer la demande',
  formSubmitting: 'Envoi…',
  formSuccessTitle: 'Demande enregistrée',
  formSuccessDescription: 'Notre coordinateur a bien reçu votre demande et vous transmettra les dates et horaires de la prochaine session.',
  formError: 'Impossible d’envoyer votre demande. Vérifiez les champs et réessayez.',
  pathwayOptions: {
    faa: 'Cours au sol FAA (PPL / IFR / CPL)',
    easa: 'Préparation aux connaissances / oral EASA',
    exploring: 'Hésitation / conseil sur le parcours',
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
      heroTitle: 'Cours au sol FAA Instrument Rating (IFR) et préparation à l’examen',
      heroSubtitle:
        'Une formation en direct de 6 semaines (50 heures en classe, 12 leçons) construite sur les 11 chapitres de l’Instrument Flying Handbook (FAA-H-8083-15B), les 6 chapitres de l’Instrument Procedures Handbook (FAA-H-8083-16B), le 14 CFR Part 91 IFR et l’ACS.',
      heroSecondaryCta: 'Voir le programme IFR (6 semaines)',
      durationValue: '6 semaines',
      hoursValue: '50 heures de cours · 12 leçons',
      tuitionNote: 'Formation IFR complète 6 semaines en ILS (TVA incluse)',
      learnBadge: 'FEUILLE DE ROUTE IFR 6 SEMAINES · MANUELS OFFICIELS FAA',
      learnTitle: 'Ce que vous maîtriserez en cours au sol IFR',
      learnSubtitle:
        'Chaque semaine progresse du vol aux instruments et des règles IFR aux cartes en route, circuits d’attente, approches ILS/RNAV, givrage et pannes radio.',
      learnPillars: [
        {
          weekTag: 'Semaine 1 · Règles & facteurs humains',
          title: 'Règles IFR, maintien de compétences et désorientation',
          description: 'Prérequis 14 CFR 61.65, maintien de l’expérience récente, équipement obligatoire en IFR, illusions en IMC et gestion des risques monopilote.',
        },
        {
          weekTag: 'Semaine 2 · Instruments & circuit visuel',
          title: 'Instruments, Glass Cockpit et circuit visuel',
          description: 'Pannes pitot-statiques et gyro/AHRS, modes dégradés PFD, discipline de scan et récupération en panneau partiel.',
        },
        {
          weekTag: 'Semaine 3 · Navigation & départs',
          title: 'Navigation IFR, clairances et départs (ODP/SID)',
          description: 'VOR, DME, ILS, RNAV/WAAS GPS, prise de clairances IFR, pentes de montée, procédures de départ ODP et SID.',
        },
        {
          weekTag: 'Semaine 4 · En route & attentes',
          title: 'Cartes en route, attentes et arrivées (STAR)',
          description: 'Routes basse altitude, altitudes minimales de sécurité, entrées d’attente (directe, parallèle, goutte d’eau), STAR et virages conventionnels.',
        },
        {
          weekTag: 'Semaine 5 · Approches & météo',
          title: 'Approches aux instruments et météo IFR',
          description: 'Briefing des fiches ILS et RNAV/VOR, minimums 14 CFR 91.175, remise de gaz, givrage structural et orages noyés.',
        },
        {
          weekTag: 'Semaine 6 · Préparation & urgences',
          title: 'Navigation IFR, perte radio et préparation à l’examen',
          description: 'Règle 1-2-3 de dégagement, réserves carburant légales (91.167), procédures de perte radio (14 CFR 91.185) et stratégie d’examen écrit IFR.',
        },
      ],
      learnMoreNote:
        'Construit sur l’Instrument Flying Handbook (FAA-H-8083-15B) et l’Instrument Procedures Handbook (FAA-H-8083-16B), associés à l’Instrument Rating – Airplane ACS (FAA-S-ACS-8C).',
      syllabusBadge: 'SYLLABUS IFR COMPLET · IR1–IR12 · 50 HEURES',
      syllabusTitle: 'Programme Instrument Rating sur 6 semaines (50 heures)',
      syllabusSubtitle:
        '12 leçons structurées (2 séances par semaine) couvrant l’intégralité des manuels FAA-H-8083-15B et FAA-H-8083-16B, l’étude de fiches d’approche et l’examen écrit FAA IFR.',
      syllabusAllFilter: 'Toutes les 12 leçons (50 h)',
      materialsSubtitle:
        'Votre plan de lecture IFR en 4 étapes suit exactement les leçons IR1–IR12 dans les manuels FAA-H-8083-15B et 16B. La bibliothèque FAA ci-dessous est triée par qualification.',
      checkoutTitle: 'Réservez votre place IFR et réglez la formation',
      checkoutSubtitle:
        'Renseignez vos coordonnées et confirmez les conditions du programme pour accéder au paiement sécurisé du cours complet FAA Instrument Rating (6 semaines, 50 heures).',
      tuitionLabel: 'Tarif complet IFR (6 semaines)',
      tuitionDetail:
        'Montant total en shekels israéliens, TVA incluse (50 heures en classe, IR1–IR12, couvrant FAA-H-8083-15B et 16B). Les dates et le format sont confirmés après inscription.',
    },
    cpl: {
      heroBadge: 'COURS AU SOL FAA COMMERCIAL PILOT · 4 SEMAINES · 40 HEURES EN CLASSE',
      heroTitle: 'Cours au sol FAA Commercial Pilot (CPL) et préparation à l’examen',
      heroSubtitle:
        'Une formation en direct de 4 semaines (40 heures en classe, 8 leçons) basée sur le Commercial Pilot – Airplane ACS (FAA-S-ACS-7B), les 14 CFR Parts 61, 91 & 119 / AC 120-12A, les systèmes complexes et haute altitude et les manœuvres commerciales.',
      heroSecondaryCta: 'Voir le programme CPL (4 semaines)',
      durationValue: '4 semaines',
      hoursValue: '40 heures de cours · 8 leçons',
      tuitionNote: 'Formation CPL complète 4 semaines en ILS (TVA incluse)',
      learnBadge: 'FEUILLE DE ROUTE CPL 4 SEMAINES · ACS-7B & PART 119',
      learnTitle: 'Ce que vous maîtriserez en cours au sol CPL',
      learnSubtitle:
        'Conçu pour les pilotes privés visant le niveau professionnel : cadre réglementaire, systèmes complexes et haute altitude, manœuvres commerciales et réussite à l’examen écrit.',
      learnPillars: [
        {
          weekTag: 'Semaine 1 · Règles & systèmes complexes',
          title: 'Privilèges CPL, Part 119 et systèmes complexes',
          description: 'Transport public vs privé (AC 120-12A), locations, hélice à pas variable, train rentrant, turbocompression et circuits électriques avancés.',
        },
        {
          weekTag: 'Semaine 2 · Haute altitude & manœuvres',
          title: 'Pressurisation, oxygène et manœuvres commerciales',
          description: 'Pressurisation cabine, règles oxygène 14 CFR 91.211, physiologie haute altitude, diagrammes de vitesses de manœuvre, Chandelles, Lazy Eights et spirales serrées.',
        },
        {
          weekTag: 'Semaine 3 · Performances & météo altitude',
          title: 'Centrage avancé, performances et météo haute altitude',
          description: 'Transferts de masse, % MAC, consommation multi-étapes, rayon d’action maximal, courants-jets, turbulence en air clair et orages violents.',
        },
        {
          weekTag: 'Semaine 4 · Navigation, urgences & examen',
          title: 'Navigation commerciale, urgences et préparation à l’examen',
          description: 'Altitude pivot (Eights on Pylons), classe A/RVSM et équipement inopérant (91.213), approche Power-Off 180°, rapports NTSB 830 et stratégie d’examen CPL.',
        },
      ],
      learnMoreNote:
        'Construit sur le Commercial Pilot – Airplane ACS (FAA-S-ACS-7B), les 14 CFR Part 119 / AC 120-12A, les chapitres avancés du FAA-H-8083-25C et les manœuvres commerciales de l’Airplane Flying Handbook.',
      syllabusBadge: 'SYLLABUS CPL COMPLET · CP1–CP8 · 40 HEURES',
      syllabusTitle: 'Programme Commercial Pilot sur 4 semaines (40 heures)',
      syllabusSubtitle:
        '8 leçons intensives (2 séances par semaine) couvrant la réglementation commerciale, les systèmes complexes et haute altitude, les calculs avancés et l’examen écrit FAA Commercial Pilot.',
      syllabusAllFilter: 'Toutes les 8 leçons (40 h)',
      materialsSubtitle:
        'Votre plan de lecture CPL suit directement les leçons CP1–CP8 sur l’ACS-7B, Part 119 et les manuels officiels FAA. Les ouvrages sont triés par qualification ci-dessous.',
      checkoutTitle: 'Réservez votre place CPL et réglez la formation',
      checkoutSubtitle:
        'Renseignez vos coordonnées et confirmez les conditions du programme pour accéder au paiement sécurisé du cours complet FAA Commercial Pilot (4 semaines, 40 heures).',
      tuitionLabel: 'Tarif complet CPL (4 semaines)',
      tuitionDetail:
        'Montant total en shekels israéliens, TVA incluse (40 heures en classe, CP1–CP8, Commercial ACS-7B & Part 119). Les dates et le format sont confirmés après inscription.',
    },
  },
  oralPrep: GROUND_SCHOOL_ORAL_PREP_FR,
  instructorProfile: GROUND_SCHOOL_INSTRUCTOR_PROFILE_FR,
  additionalInstructors: GROUND_SCHOOL_ADDITIONAL_INSTRUCTORS_FR,
};
