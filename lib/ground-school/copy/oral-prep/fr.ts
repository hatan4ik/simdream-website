import { formatWholeIls } from '@/lib/utils';
import { GROUND_SCHOOL_INSTRUCTOR, GROUND_SCHOOL_ORAL_PREP } from '../../constants';
import type { GroundSchoolOralPrepCopy } from '../types';

const { acsCode, sessionCount, hoursPerSession, totalHours, hourlyRateIls, tuitionIls } = GROUND_SCHOOL_ORAL_PREP;
const hourlyRate = formatWholeIls(hourlyRateIls);
const tuition = formatWholeIls(tuitionIls);

export const GROUND_SCHOOL_ORAL_PREP_FR: GroundSchoolOralPrepCopy = {
  badge: `COACHING INDIVIDUEL 1-SUR-1 · ${acsCode}`,
  title: 'Préparation à l’examen oral FAA Private Pilot (1-sur-1)',
  subtitle: `Un accompagnement individuel de ${totalHours} heures calé sur les normes officielles de certification FAA pour pilote privé (${acsCode}). Entraînez-vous au questionnement par scénarios depuis Israël avant votre vol pour l’examen pratique aux États-Unis.`,
  priceCardLabel: 'Forfait complet de préparation orale (1-sur-1)',
  hourlyRateNote: `${hourlyRate}/heure · Forfait complet de ${totalHours} heures (TVA incluse)`,
  sessionsMeta: `${totalHours} heures au total · ${sessionCount} séances individuelles de ${hoursPerSession} heures`,
  deliveryMeta: 'En direct en ligne ou en présentiel chez SimDream Tel-Aviv',
  primaryCta: 'S’inscrire et payer en ligne',
  inquiryCta: 'Poser une question',
  sessionsTitle: `Programme en ${sessionCount} séances selon la norme (${acsCode})`,
  sessions: [
    {
      sessionTag: `Séance 1 · ${hoursPerSession} heures`,
      title: 'Préparation pré-vol, réglementation, navigabilité et classeur d’examen',
      description:
        'Vérification des qualifications pilote (14 CFR Part 61), expérience récente, certificat médical, documents de bord obligatoires (règle ARROW), visites d’entretien, consignes de navigabilité et procédure d’équipement inopérant (14 CFR 91.213), tout en structurant et indexant votre classeur d’examen.',
    },
    {
      sessionTag: `Séance 2 · ${hoursPerSession} heures`,
      title: 'Météo, espace aérien, navigation et systèmes avion',
      description:
        'Analyse de METAR, TAF et cartes de prévision réels, règles VFR/SVFR et espaces à statut particulier sur votre carte Sectional, puis défense de votre log de navigation, centrage, calculs de performances et scénarios de panne issus du manuel de vol de votre avion (POH).',
    },
    {
      sessionTag: `Séance 3 · ${hoursPerSession} heures`,
      title: 'Oral blanc chronométré et débriefing écrit ciblé',
      description: `Un oral blanc réaliste de ${hoursPerSession} heures mené comme avec un examinateur agréé de la FAA (DPE) sur le domaine Area I de la norme de certification (${acsCode}) et ses scénarios, suivi d’une fiche écrite de lacunes et d’un plan de révision ciblé.`,
    },
  ],
  whyUsTitle: 'Pourquoi préparer votre oral FAA avec nous',
  benefits: [
    {
      title: 'Questionnement réaliste par scénarios, pas du par-cœur',
      description:
        'Un examinateur agréé de la FAA (DPE) évalue votre jugement, votre gestion des risques et vos réponses au « pourquoi ? », jamais des fiches récitées. Chaque séance vous entraîne à argumenter vos décisions sous pression.',
    },
    {
      title: `20 ans d’instruction FAA (${GROUND_SCHOOL_INSTRUCTOR.credentials})`,
      description: `Travaillez en tête-à-tête avec ${GROUND_SCHOOL_INSTRUCTOR.name} (${GROUND_SCHOOL_INSTRUCTOR.credentials}), entièrement centré sur le manuel de vol de votre avion (POH), votre itinéraire de navigation et vos points à renforcer.`,
    },
    {
      title: 'Un anglais aéronautique fluide avant de partir aux États-Unis',
      description:
        'Entraînez-vous à exposer la réglementation, les bulletins météo, les minimums d’espace aérien et les systèmes avion dans la terminologie exacte de la FAA avant d’arriver face à l’examinateur.',
    },
    {
      title: 'Protégez votre budget d’examen pratique à l’étranger',
      description:
        'Un échec à l’oral aux États-Unis entraîne souvent 700 à 1 200 $ de frais de repassage auprès d’un examinateur agréé de la FAA (DPE), auxquels s’ajoutent nuits d’hôtel, billets modifiés et location d’avion. Bien se préparer avant le départ préserve votre budget.',
    },
    {
      title: 'Un débriefing écrit précis par compétence',
      description: `À l’issue de la séance ${sessionCount}, vous repartez avec un bilan écrit calé sur les codes de la norme officielle (${acsCode}), listant vos acquis solides et les points exacts à affiner avant le jour de l’examen.`,
    },
  ],
  checkoutOptionLabel: `Oral PPL (${totalHours} h)`,
  checkoutTitle: 'Réserver la préparation orale PPL et régler en ligne',
  checkoutSubtitle: `Renseignez vos coordonnées et confirmez les conditions du programme pour accéder au paiement sécurisé du forfait individuel de préparation à l’oral FAA Private Pilot (${totalHours} heures, ${sessionCount} × ${hoursPerSession} h).`,
  tuitionLabel: `Forfait préparation orale (${totalHours} heures)`,
  tuitionDetail: `Tarif total de ${tuition} en shekels israéliens, TVA incluse (${totalHours} heures · ${sessionCount} séances individuelles de ${hoursPerSession} heures à ${hourlyRate}/heure, alignées sur ${acsCode}). Les créneaux sont planifiés directement avec l’instructeur après inscription.`,
  disclosureNote:
    'SimDream propose un coaching pédagogique indépendant et une évaluation orale blanche conduits par un instructeur certifié. L’examen pratique officiel de la FAA et la décision finale relèvent exclusivement d’un examinateur agréé indépendant de la FAA (DPE).',
};
