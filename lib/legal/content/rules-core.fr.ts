import { FACILITY_INFO } from '@/lib/config/facility-info';
import {
  REFUND_MIN_BUSINESS_DAYS_BEFORE_SESSION,
  REFUND_WINDOW_DAYS,
  RESCHEDULE_FEE_ILS,
  SUBSCRIPTION_REFUND_USED_SESSION_RATE_ILS as RATES,
} from '../policy-constants';
import type { LegalBody } from '../types';

const { requirements, contact, address } = FACILITY_INFO;

/**
 * French translation of rules clauses 1 to 12 and the privacy appendix. The Hebrew original
 * (`rules-core.he.ts`) prevails; this is a faithful translation with identical numbering.
 * NEEDS LEGAL REVIEW: the translation has not been checked by counsel.
 */
const RULES_CORE_FR: LegalBody = {
  sections: [
    {
      id: 'definitions',
      clauses: [
        {
          number: '1.1',
          term: 'Le Centre –',
          text: `${FACILITY_INFO.legalNameEn}, immatriculation n° ${FACILITY_INFO.companyRegistrationNumber}, ${address.streetEn}, Tel Aviv-Yafo.`,
        },
        {
          number: '1.2',
          term: 'Simulateur –',
          text: 'Un cockpit simulé ou une voiture de course (VR / écran panoramique) doté d’un logiciel simulant des systèmes réels. Le simulateur est une installation de divertissement et n’est pas destiné à la formation professionnelle ni aux entraînements officiels.',
        },
        {
          number: '1.3',
          term: 'Service / session –',
          text: 'Une activité expérientielle ou pédagogique en simulateur, accompagnée d’un instructeur.',
        },
        {
          number: '1.4',
          term: 'Durée du service –',
          text: 'Le temps d’utilisation du simulateur, briefing préliminaire inclus.',
        },
        {
          number: '1.5',
          term: 'Bon cadeau –',
          text: 'Une carte ou un fichier PDF portant un numéro d’identification, une date d’expiration, le type de simulateur et la durée de la session.',
        },
        {
          number: '1.6',
          term: 'Bon externe –',
          text: 'Un bon émis par un tiers ; il est soumis au présent règlement.',
        },
        {
          number: '1.7',
          term: 'Tarifs –',
          text: 'Les prix affichés sur le site web ; le Centre peut les modifier à tout moment.',
        },
        {
          number: '1.8',
          term: 'Acceptation –',
          text: 'Le paiement ou l’utilisation d’un bon vaut acceptation pleine et entière du présent règlement.',
        },
        {
          number: '1.9',
          term: 'Force majeure –',
          text: 'Événements indépendants de la volonté des parties (guerre, épidémie, catastrophe naturelle, grève générale et similaires).',
        },
        { number: '1.10', term: 'Le site web –', text: 'simdream.co.il et simdream.aero.' },
        {
          number: '1.11',
          term: 'Client / acheteur –',
          text: 'Toute personne juridiquement capable (âgée de plus de 18 ans) qui passe commande, paie ou utilise un bon afin de bénéficier des services du Centre et accepte ainsi le présent règlement.',
        },
        {
          number: '1.12',
          term: 'Visiteur –',
          text: 'Toute personne présente dans les locaux du Centre, y compris les accompagnateurs, membres de la famille ou invités qui ne pilotent pas le simulateur mais séjournent dans l’enceinte.',
        },
      ],
    },
    {
      id: 'principles',
      clauses: [
        {
          number: '2.1',
          text: 'Les services comprennent : (a) des sessions expérientielles/pédagogiques ; (b) l’usage temporaire des espaces, équipements et systèmes du Centre ; (c) d’autres services à valeur ajoutée convenus par écrit.',
        },
        {
          number: '2.2',
          text: 'Le client est tenu de régler selon les tarifs en vigueur et de respecter les dispositions du présent règlement.',
        },
        {
          number: '2.3',
          text: 'Le Centre peut reporter une activité (pour maintenance, panne technique ou force majeure) et proposer une autre date.',
        },
      ],
    },
    {
      id: 'booking',
      clauses: [
        {
          number: '3.1',
          text: `La commande s’effectue sur le site web ; un âge minimum de ${requirements.minBookingCustomerAgeYears} ans est requis pour commander par carte bancaire.`,
        },
        {
          number: '3.2',
          text: 'Lors de la réservation d’une session à l’aide d’un bon cadeau ou d’un bon donnant droit au service, le client doit saisir dans le champ prévu à cet effet le numéro complet et exact du bon. Les informations saisies sont vérifiées par un système automatisé : si le numéro du bon n’a pas été saisi, comporte une erreur, ne correspond pas au service sélectionné ou si le bon est expiré, la commande sera annulée automatiquement et le client en sera informé par e-mail.',
        },
        {
          number: '3.3',
          text: 'Une confirmation de commande est envoyée automatiquement par e-mail ; tout refus de transaction par l’émetteur de la carte entraîne l’annulation immédiate de la commande.',
        },
        {
          number: '3.4',
          term: 'Début du service :',
          text: 'Décompté à partir du moment où le client s’installe dans le cockpit du simulateur et où l’instructeur commence le briefing.',
        },
        {
          number: '3.5',
          term: 'Arrivée et retard :',
          text: `Le client doit arriver au Centre ${requirements.arriveEarlyMinutes} minutes avant l’heure de début de la session. Un retard de plus de ${requirements.lateThresholdMinutes} minutes entraînera une réduction de la durée de la session (sans remboursement du temps perdu) ou un report de date moyennant des frais de modification (voir article 4).`,
        },
        {
          number: '3.6',
          term: 'Âges :',
          text: `L’accès au simulateur est autorisé dès l’âge de ${requirements.minimumAgeYears} ans. Les enfants âgés de ${requirements.adultSupervisionAgeRange.replace('–', '-')} ans doivent être accompagnés d’un adulte.`,
        },
        {
          number: '3.7',
          text: 'Le seul fait de passer commande, de payer ou d’utiliser un bon constitue une déclaration par laquelle le client reconnaît avoir lu, compris et accepté intégralement le présent règlement.',
        },
      ],
    },
    {
      id: 'changes',
      clauses: [
        {
          number: '4.1',
          term: 'Report sans frais :',
          text: 'La date de la session peut être modifiée gratuitement à condition que la demande soit reçue au moins 24 heures avant l’horaire initial.',
        },
        {
          number: '4.2',
          term: 'Report à moins de 24 heures :',
          text: `Toute demande de changement de date reçue moins de 24 heures avant la session entraîne des frais de modification de ${RESCHEDULE_FEE_ILS} NIS, sous réserve de disponibilité du calendrier.`,
        },
        {
          number: '4.3',
          term: 'Annulation et remboursement intégral :',
          text: `Une commande peut être annulée avec un remboursement intégral (100%) à condition que moins de ${REFUND_WINDOW_DAYS} jours se soient écoulés depuis la date de commande et que l’annulation intervienne au moins ${REFUND_MIN_BUSINESS_DAYS_BEFORE_SESSION} jours ouvrables avant la session réservée.`,
        },
        {
          number: '4.4',
          term: 'Annulation tardive / absence :',
          text: 'En cas d’annulation le jour même de la session ou de non-présentation (No Show), aucun remboursement ne sera accordé.',
        },
        {
          number: '4.5',
          term: 'Écourtement d’une session à l’initiative du client :',
          text: 'Si le client met fin à la session de manière anticipée, le remboursement éventuel est calculé au prorata selon le tarif de base du temps effectivement fourni.',
        },
        {
          number: '4.6',
          text: 'La remise accordée lors de l’achat d’un abonnement n’est valable que si toutes les sessions comprises dans l’abonnement sont utilisées intégralement. En cas de remboursement d’un abonnement partiellement utilisé, le montant remboursé est calculé au plein tarif des sessions déjà effectuées, comme suit :',
          items: [`30 minutes – ${RATES[30]} NIS`, `60 minutes – ${RATES[60]} NIS`, `90 minutes – ${RATES[90]} NIS`],
        },
      ],
    },
    {
      id: 'liability',
      clauses: [
        {
          number: '5.1',
          text: 'En cas de retard ou d’annulation imputable au Centre (par exemple une panne technique), le client a droit à un remboursement intégral ou à la programmation d’une autre date.',
        },
        {
          number: '5.2',
          text: 'L’indemnisation pour un retard ou une annulation imputable au Centre est déterminée selon la durée de la session et les circonstances du cas.',
        },
        {
          number: '5.3',
          text: `Un retard du client supérieur à ${requirements.lateThresholdMinutes} minutes entraîne une session raccourcie ou la possibilité d’un report payant (comme indiqué à l’article 4).`,
        },
        {
          number: '5.4',
          text: 'Le client et/ou le visiteur assument l’entière responsabilité financière de tout dommage causé aux équipements du Centre par négligence, usage non autorisé ou non-respect des consignes.',
        },
        {
          number: '5.5',
          text: 'Le Centre dispose d’une assurance responsabilité civile tiers, mais le client déclare être médicalement apte à participer à l’activité.',
        },
      ],
    },
    {
      id: 'safety',
      clauses: [
        {
          number: '6.1',
          term: 'Interdiction absolue :',
          text: 'Il est interdit d’accéder au simulateur ou aux locaux sous l’influence d’alcool, de drogues ou de médicaments sédatifs. Le Centre peut refuser le service dans ces cas sans remboursement.',
        },
        {
          number: '6.2',
          term: 'Restrictions médicales :',
          text: 'L’activité est déconseillée aux femmes en grossesse avancée ainsi qu’aux personnes souffrant d’hypertension sévère, de troubles cardiaques ou de troubles de l’équilibre.',
        },
        {
          number: '6.3',
          term: 'Discipline :',
          text: 'Les instructions de l’instructeur doivent être respectées à tout moment. L’accès des clients aux zones techniques et aux bureaux est strictement interdit.',
        },
        {
          number: '6.4',
          term: 'Captation d’images :',
          text: 'Le Centre peut filmer l’activité à des fins de contrôle ou de marketing. Tout client qui ne le souhaite pas peut en faire la demande par écrit (Opt-out).',
        },
      ],
    },
    {
      id: 'disclaimer',
      clauses: [
        {
          number: '7.1',
          text: 'Le Centre ne saurait être tenu responsable de l’aggravation d’un état médical ou de blessures corporelles si le client n’a pas déclaré un problème médical au préalable.',
        },
        {
          number: '7.2',
          text: 'Le Centre n’est pas responsable des dommages corporels, matériels ou financiers résultant d’un acte ou d’une omission du client ou d’un autre visiteur.',
        },
        {
          number: '7.3',
          text: 'Le centre Sim Dream Israel utilise l’e-mail pour communiquer avec ses clients et les informer. Le centre Sim Dream Israel décline toute responsabilité en cas de préjudice, désagrément ou autre conséquence résultant de la non-lecture en temps utile des messages envoyés au nom du Centre, ou de leur non-réception en raison de filtres anti-spam, de blocages par des systèmes de sécurité d’entreprise, de pare-feu ou de toute autre défaillance technique indépendante de sa volonté.',
        },
        {
          number: '7.4',
          text: 'Le Centre n’est pas responsable de la perte ou du vol d’effets personnels.',
        },
        {
          number: '7.5',
          text: 'Aucune responsabilité n’est engagée pour les désagréments causés par des travaux extérieurs (municipaux) ou des pannes de l’immeuble échappant au contrôle du Centre.',
        },
        {
          number: '7.6',
          text: 'En cas de force majeure (voir article 11), le Centre ne saurait être tenu responsable des retards ou annulations.',
        },
        {
          number: '7.7',
          term: 'Limitation de responsabilité :',
          text: 'La responsabilité du Centre est en tout état de cause limitée au montant payé par le client pour le service concerné.',
        },
        {
          number: '7.8',
          text: 'Le centre Sim Dream Israel se réserve le droit d’utiliser à des fins commerciales, publicitaires et de promotion d’image, y compris dans ses publications et sur ses sites web, des photographies et vidéos dans lesquelles apparaissent des clients du centre Sim Dream Israel, à condition que ces supports aient été obtenus légalement et avec l’accord des clients lors de leur visite. L’existence même de ces supports vaut confirmation du consentement verbal du client à la prise de vue.',
        },
      ],
    },
    {
      id: 'promotions',
      clauses: [
        {
          number: '8.1',
          text: 'Le Centre peut publier des promotions limitées dans le temps et les annuler à sa discrétion. Les promotions ne sont pas cumulables.',
        },
      ],
    },
    {
      id: 'website',
      clauses: [
        {
          number: '9.1',
          text: 'L’ensemble du contenu du site web est la propriété exclusive du Centre. Toute copie, reproduction ou exploitation commerciale sans autorisation est interdite.',
        },
        {
          number: '9.2',
          text: 'Le site web est fourni « en l’état » (As-Is). Le Centre ne s’engage pas à assurer une disponibilité continue exempte d’erreurs.',
        },
        {
          number: '9.3',
          term: 'Cookies :',
          text: 'Le site web utilise des « Cookies » à des fins opérationnelles et statistiques.',
        },
      ],
    },
    {
      id: 'accessibility',
      clauses: [
        {
          number: '10.1',
          text: `Le Centre agit conformément à la norme d’accessibilité 5568 (niveau AA). Le site prend en charge la navigation au clavier, le réglage du contraste et d’autres adaptations. Pour toute demande relative à l’accessibilité : ${contact.email}.`,
        },
      ],
    },
    {
      id: 'force-majeure',
      clauses: [
        {
          number: '11.1',
          text: 'Des événements tels qu’une guerre, une épidémie, une grève nationale ou une catastrophe naturelle sont considérés comme des cas de force majeure. L’inexécution d’une obligation en raison de ces circonstances ne constitue pas une rupture de contrat.',
        },
      ],
    },
    {
      id: 'disputes',
      clauses: [
        {
          number: '12.1',
          text: 'Tout litige fait d’abord l’objet d’une démarche écrite auprès du Centre (délai de réponse de 14 jours). À défaut de règlement amiable, les tribunaux du district de Tel Aviv-Yafo ont compétence exclusive.',
        },
      ],
    },
    {
      id: 'privacy-appendix',
      clauses: [
        {
          term: 'Collecte d’informations :',
          text: 'Le Centre collecte des données personnelles (nom, téléphone, e-mail) pour assurer une communication efficace, fournir le service et envoyer des informations marketing (sous réserve de consentement).',
        },
        {
          term: 'Utilisation des informations :',
          text: 'Les informations servent à améliorer le service et ne sont pas transférées à des tiers, sauf dans les cas prévus par la loi.',
        },
        {
          term: 'Désinscription :',
          text: 'Le client peut retirer à tout moment son consentement aux envois (Unsubscribe) via le lien figurant dans les messages ou par demande écrite.',
        },
      ],
    },
  ],
};

export default RULES_CORE_FR;
