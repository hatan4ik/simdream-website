import { PAGE_FAQ_FACTS as F, type PageFaqsNamespaceCopy } from './types';

export const PAGE_FAQS_COPY_FR: PageFaqsNamespaceCopy = {
  experiences: {
    eyebrow: 'QUESTIONS FRÉQUENTES',
    title: 'Préparer votre premier vol sur 737 MAX',
    subtitle: 'Réponses claires sur les prix, le jour même, les accompagnants, les destinations et l’accès.',
    faqs: [
      {
        question: 'Un débutant complet peut-il devenir « pilote d’un jour » sans expérience ?',
        answer:
          `Oui. Chaque vol découverte est conçu pour les novices, sans aucun prérequis aéronautique. Vous prenez place dans le siège du commandant de notre simulateur Boeing 737 MAX 1:1 à plateforme 3DoF, accompagné d’un pilote breveté actif qui gère les check-lists et guide chaque décollage, virage et atterrissage manuel. Le briefing est inclus.`,
      },
      {
        question: 'Quelle est la formule la plus accessible et puis-je réserver le jour même ?',
        answer:
          `L’option la plus abordable est le vol Découverte de ${F.discovery30Min} min à ${F.discovery30Price}, suivi de l’offre de journée de ${F.promo45Min} min à ${F.promo45Price} (dimanche–mardi, 10:00–18:00). SimDream est un centre de simulation, pas une agence de billets d’avion. Nous ouvrons dim–jeu ${F.sunThuRange}, ven ${F.fridayRange} et sam ${F.saturdayRange}, avec réservation en ligne le jour même.`,
      },
      {
        question: 'Mon conjoint, mes enfants ou mes amis peuvent-ils entrer dans le cockpit ?',
        answer:
          `Oui. On pilote dès ${F.minAge} ans (de ${F.adultRange} ans avec un adulte de ${F.bookingAge} ans ou plus). Jusqu’à ${F.maxGuests} invités prennent place gratuitement sur les sièges observateurs (jumpseat) pour observer et photographier. Sur ${F.ultimate90Min} min (${F.ultimate90Price}) et ${F.grand120Min} min (${F.grand120Price}), deux pilotes peuvent alterner aux commandes.`,
      },
      {
        question: 'Vers quels aéroports puis-je voler sans quitter Tel-Aviv ?',
        answer:
          `Sans passeport ni contrôle de sûreté, choisissez parmi plus de 24 000 aéroports réels dans le monde ainsi que ${F.worldTrioCount} thématiques de trios mondiaux : Innsbruck, Kai Tak, Saint-Martin, New York, Tokyo ou Ben Gourion. Météo, vent et luminosité s’adaptent selon vos envies.`,
      },
      {
        question: 'Où se situe SimDream à Tel-Aviv et comment s’y rendre ?',
        answer:
          `Nous sommes situés au ${F.streetEn}, dans le quartier central de Montefiore à Tel-Aviv : à ${F.yehuditWalkMin} min à pied du tramway Yehudit (ligne rouge) et à ${F.hashalomWalkMin} min de la gare HaShalom et d’Azrieli. Stationnement payant et parkings proches disponibles. Merci d’arriver ${F.arriveEarlyMin} min avant votre créneau.`,
      },
      {
        question: 'Les vols loisir conviennent-ils pour l’entraînement IFR ou les sélections compagnie ?',
        answer:
          `Les vols découverte sont des séances loisir guidées où l’instructeur allège la charge cockpit pour le plaisir du vol. Les cartes IFR publiées, le Raw Data, les pannes V1, les réinitialisations IOS, le travail MCC et les instructeurs externes relèvent des séances PRO (dès ${F.pro60Price}, ou ${F.proTrackHourlyRate}/h en parcours PRO).`,
      },
    ],
  },
  vouchers: {
    eyebrow: 'QUESTIONS BONS CADEAUX',
    title: 'Avant d’offrir une séance de vol',
    subtitle: 'Envoi immédiat, validité légale, choix de date et différence entre certificat et carte.',
    faqs: [
      {
        question: 'Un bon Boeing 737 est-il un bon cadeau pour homme, conjoint ou famille ?',
        answer:
          `Oui. C’est une idée originale pour un homme, un anniversaire marquant, une surprise pour son conjoint ou partenaire, ou une sortie familiale dès ${F.minAge} ans. Jusqu’à ${F.maxGuests} accompagnants assistent gratuitement depuis le cockpit, et les vols de ${F.ultimate90Min} ou ${F.grand120Min} min se partagent aisément à deux pilotes.`,
      },
      {
        question: 'Puis-je acheter un cadeau de dernière minute et le recevoir tout de suite ?',
        answer:
          `Oui. Les certificats cadeaux de vol et cartes cadeaux numériques arrivent instantanément par e-mail en quelques secondes, 24h/24, sans délai postal. Une version PDF prête à imprimer est incluse, ainsi qu’une option pour masquer le prix afin que le destinataire découvre uniquement l’expérience.`,
      },
      {
        question: 'Quelle est la différence entre certificat cadeau et carte cadeau numérique ?',
        answer:
          `Le certificat cadeau bloque le tarif d’une séance précise (de ${F.discovery30Price} à ${F.grand120Price}) et reste valable au moins ${F.voucherYears} ans. La carte cadeau numérique crédite un montant flexible en shekels (de ${F.giftCardMin} à ${F.giftCardMax}) utilisable sur tout forfait, module ou séance PRO, valable au moins ${F.giftCardYears} ans.`,
      },
      {
        question: 'Faut-il choisir la date dès l’achat et le destinataire choisit-il ses escales ?',
        answer:
          `Aucune date n’est requise à l’achat. Le destinataire réserve en ligne le créneau de son choix jusqu’à un an à l’avance (dim–jeu ${F.sunThuRange}, ven ${F.fridayRange}, sam ${F.saturdayRange}). Avant le décollage, il sélectionne ses aéroports, sa météo et son ambiance lumineuse avec le pilote instructeur.`,
      },
    ],
  },
  fearOfFlying: {
    eyebrow: 'QUESTIONS PEUR DE L’AVION',
    title: 'Des réponses apaisantes avant votre séance',
    subtitle: 'Déroulement, coaching aéronautique et co-animation TCC, rythme progressif et accompagnement.',
    faqs: [
      {
        question: 'Comment une séance sur Boeing 737 MAX aide-t-elle face à la peur de l’avion ?',
        answer:
          `Lors d’une séance privée de ${F.fofMin} min (${F.fofPrice}), un pilote breveté actif explique calmement chaque alerte sonore, bruit de volets, assiette au décollage et turbulence depuis un cockpit réel 1:1. Découvrir les systèmes redondants et le radar météo remplace l’incertitude par des repères aéronautiques concrets.`,
      },
      {
        question: 'S’agit-il de coaching aéronautique ou d’un suivi clinique avec thérapeute TCC ?',
        answer:
          `La séance avec commandant seul (${F.fofPrice}) constitue un coaching aéronautique et une exposition progressive, et non un acte médical. Pour un accompagnement clinique, ajoutez notre thérapeute TCC agréé en option (supplément ${F.cbtAddonPrice}) ou invitez votre propre praticien sur le siège observateur gratuit, selon le Règlement du centre (chapitre 9). Aucune guérison n’est garantie.`,
      },
      {
        question: 'Vais-je devoir traverser des orages ou des turbulences ?',
        answer:
          `Jamais. Le parcours suit cinq niveaux progressifs et commence au niveau 0 avec la plateforme 3DoF totalement immobile. Rien n’évolue sans votre accord explicite. Un simple « Pause » ou « Mouvement OFF » fige instantanément le cockpit, et les nuages ou légères secousses du niveau 3 restent facultatifs.`,
      },
      {
        question: 'Un conjoint ou un proche peut-il m’accompagner dans le cockpit ?',
        answer:
          `Oui. Jusqu’à ${F.maxGuests} personnes de confiance — conjoint, partenaire, ami, membre de la famille ou votre propre praticien TCC — peuvent prendre place gratuitement sur les sièges observateurs du cockpit. Cette présence rassurante facilite souvent l’adaptation aux sons de mise en route et au roulage.`,
      },
    ],
  },
  groundSchool: {
    eyebrow: 'QUESTIONS ÉCOLE AU SOL',
    title: 'Parcours FAA Ground School et tarifs',
    subtitle: 'Programmes, modalités de cours, intérêt d’étudier en Israël et cadre réglementaire.',
    faqs: [
      {
        question: 'Quels parcours FAA Ground School proposez-vous et à quel prix ?',
        answer:
          `Trois parcours préparent aux examens écrits et oraux FAA : pilote privé PPL (${F.gsPplWeeks} semaines, ${F.gsPplHours} h, ${F.gsPplLessons} leçons, ${F.gsPplPrice}), qualification aux instruments IFR (${F.gsIfrWeeks} semaines, ${F.gsIfrHours} h, ${F.gsIfrLessons} leçons, ${F.gsIfrPrice}) et pilote commercial CPL (${F.gsCplWeeks} semaines, ${F.gsCplHours} h, ${F.gsCplLessons} leçons, ${F.gsCplPrice}). TVA incluse.`,
      },
      {
        question: 'Peut-on suivre en ligne, à Tel-Aviv ou en hybride sans heures de vol ?',
        answer:
          `Oui, vous pouvez assister en présentiel au ${F.streetEn} à Tel-Aviv, en direct en ligne ou en format hybride. Aucune heure de vol n’est exigée pour démarrer le PPL. Les séances travaillent cartes aéronautiques, calculs E6B, météo et briefings guidés par ${F.gsInstructorName} (${F.gsInstructorCredentials}).`,
      },
      {
        question: 'Pourquoi suivre l’école au sol FAA en Israël plutôt qu’à l’étranger ?',
        answer:
          `Étudier la théorie à l’étranger consomme un budget précieux en billets, hôtels et attentes avant même le premier vol. Fort de 20 ans d’enseignement, notre programme couvre les manuels officiels FAA, l’anglais aéronautique et vos points faibles depuis Israël afin de réserver votre voyage au pilotage réel.`,
      },
      {
        question: 'Cette formation délivre-t-elle une licence FAA ou remplace-t-elle une école de vol ?',
        answer:
          `Non. L’école au sol SimDream propose un accompagnement pédagogique indépendant de préparation aux examens. Ce n’est pas une école agréée FAA ou EASA : elle ne délivre ni licence, ni qualification, ni crédit officiel de formation, et ne garantit pas la réussite aux épreuves externes.`,
      },
      {
        question: 'Proposez-vous une préparation individuelle à l’examen oral FAA Private Pilot ?',
        answer:
          `Oui. Notre forfait individuel 1-sur-1 de ${F.gsPplOralHours} heures (${F.gsPplOralSessions} séances de ${F.gsPplOralSessionHours} heures, en ligne ou à Tel-Aviv) coûte ${F.gsPplOralPrice} (${F.gsPplOralHourlyRate}/heure, TVA incluse) selon la norme officielle ${F.gsPplOralAcsCode} avec ${F.gsInstructorName} (${F.gsInstructorCredentials}). Il couvre réglementation, navigabilité, météo, navigation, systèmes avion et oral blanc chronométré. L’examen pratique officiel est conduit uniquement par un examinateur agréé indépendant de la FAA (DPE).`,
      },
    ],
  },
  pro: {
    eyebrow: 'QUESTIONS TRAINING PRO',
    title: 'Préparation sélections compagnies et MCC',
    subtitle: 'Compagnies ciblées, formules et parcours, statut des heures et travail en équipage.',
    faqs: [
      {
        question: 'À quelles sélections de compagnies puis-je me préparer chez SimDream ?',
        answer:
          `Nos séances PRO reproduisent les profils d’évaluation sur Boeing 737 MAX utilisés par El Al, Arkia, Israir, Wizz Air, Ryanair et les transporteurs européens : vol manuel Raw Data (Flight Director éteint), virages serrés, panne moteur à V1, ILS monomoteur, remise de gaz, QRH et gestion CRM.`,
      },
      {
        question: 'Quelle durée PRO ou formule multi-séances choisir ?',
        answer:
          `Optez pour ${F.pro60Min} PRO (${F.pro60Price}) pour cibler Raw Data ou ILS, ${F.pro90Min} PRO (${F.pro90Price}) pour un profil de sélection complet, ou ${F.pro120Min} PRO (${F.pro120Price}) pour deux scénarios enchaînés. Parcours : ${F.proTrack3x90Sessions} × ${F.proTrack3x90Min} min (${F.proTrack3x90Price}, -${F.proTrack3x90SavePct} %) et ${F.proTrack5x60Sessions} × ${F.proTrack5x60Min} min (${F.proTrack5x60Price}, -${F.proTrack5x60SavePct} %).`,
      },
      {
        question: 'Les séances PRO comptent-elles comme heures officielles FAA, EASA ou CAAI ?',
        answer:
          `Non. Ce sont des séances de préparation aux sélections menées par des pilotes instructeurs brevetés (PPL/CPL/ATPL). SimDream n’étant pas un centre certifié FTD/FFS, ces heures ne sont pas validées par la FAA, l’EASA ou la CAAI, n’accordent aucune qualification de type et ne garantissent pas l’embauche.`,
      },
      {
        question: 'Deux pilotes peuvent-ils s’entraîner ensemble en coopération d’équipage (MCC) ?',
        answer:
          `Oui. Deux pilotes partagent le cockpit et alternent les rôles PF et PM avec doubles commandes couplées, automanette motorisée et gels depuis la station instructeur pour le débriefing. Sinon, notre commandant assure le rôle de PM pendant que vous travaillez vos annonces SOP et check-lists.`,
      },
      {
        question: 'Quelle différence entre un Vol Loisir et une séance PRO — puis-je pratiquer l’IFR en vol loisir ?',
        answer:
          `Le Boeing 737 MAX est identique, mais l’exploitation diffère totalement. Un vol loisir (ex. 60 min à ${F.captain60Price}) reste guidé et scénique, sans réinitialisations IOS, cartes IFR ni grille d’évaluation. En séance PRO (dès ${F.pro60Price}, ou ${F.proTrackHourlyRate}/h en parcours PRO), un instructeur senior gère le rôle PM, le Raw Data, les pannes V1, les repositionnements rapides et l’accès MCC ou instructeur externe.`,
      },
    ],
  },
  workshops: {
    eyebrow: 'QUESTIONS ATELIERS CRM',
    title: 'Organiser un séminaire de direction en cockpit',
    subtitle: 'Déroulé d’équipe, formules tarifaires, langues d’animation et accès à Tel-Aviv.',
    faqs: [
      {
        question: 'Que se passe-t-il durant un atelier CRM d’entreprise dans le cockpit 737 ?',
        answer:
          `Des pilotes instructeurs expérimentés transposent la gestion des ressources de l’équipage (CRM) et le TEM en exercices de décision collective. Les équipes préparent un vol, alternent face à des imprévus météo ou systèmes, réduisent les freins hiérarchiques et concluent par un débriefing constructif directement applicable au management.`,
      },
      {
        question: 'Combien de participants accueillez-vous et quels sont les tarifs ?',
        answer:
          `Deux formules existent : la demi-journée de ${F.workshopHalfHours} h jusqu’à ${F.workshopHalfGuests} participants au tarif de ${F.workshopHalfPrice} HT, et le séminaire journée complète de ${F.workshopFullHours} h jusqu’à ${F.workshopFullGuests} participants au tarif de ${F.workshopFullPrice} HT (sur devis personnalisé). Des groupes plus larges peuvent enchaîner plusieurs sessions.`,
      },
      {
        question: 'Faut-il connaître l’aviation et dans quelles langues se tiennent les ateliers ?',
        answer:
          `Aucune connaissance aéronautique n’est nécessaire. Les exercices portent sur la clarté des échanges, la répartition des rôles, les priorités et la sécurité psychologique. Les ateliers sont animés couramment en hébreu ou en anglais, avec supports bilingues sur demande pour les équipes internationales de passage à Tel-Aviv.`,
      },
      {
        question: 'Où se déroule l’atelier et le site est-il facile d’accès pour une équipe ?',
        answer:
          `Les ateliers ont lieu au ${F.streetEn}, au cœur du quartier d’affaires de Montefiore à Tel-Aviv, à ${F.yehuditWalkMin} min à pied du tramway Yehudit (ligne rouge) et à ${F.hashalomWalkMin} min de la gare HaShalom et d’Azrieli. Des parkings payants privés et municipaux sont accessibles à proximité immédiate.`,
      },
    ],
  },
};
