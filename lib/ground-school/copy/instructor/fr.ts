import { GROUND_SCHOOL_INSTRUCTOR } from '../../constants';
import type { GroundSchoolInstructorProfileCopy } from '../types';

const PASS_RATE = `${GROUND_SCHOOL_INSTRUCTOR.firstTimePassRatePercent} %`;

export const GROUND_SCHOOL_INSTRUCTOR_PROFILE_FR: GroundSchoolInstructorProfileCopy = {
  photoAlt: `${GROUND_SCHOOL_INSTRUCTOR.name} (${GROUND_SCHOOL_INSTRUCTOR.credentials}), instructeur principal de l’école théorique FAA, devant un avion bimoteur d’instruction sur le tarmac`,
  highlights: [
    { value: PASS_RATE, label: 'Réussite au test pratique dès le 1er essai' },
    { value: 'Hawker 800XPi', label: 'Qualification HS-125 · Copilote évacuation sanitaire Part 135' },
    { value: 'Part 141 & 61', label: 'Aviator College & Royal Flight Academy (Floride)' },
    { value: 'BSc · MBA', label: 'Univ. de Tel-Aviv · Technion · NASA Langley' },
  ],
  bioParagraphs: [
    `${GROUND_SCHOOL_INSTRUCTOR.name} allie instruction aéronautique, pilotage professionnel, ingénierie et direction d’entreprises technologiques. Pilote professionnel FAA (Commercial Pilot) titulaire de la qualification aux instruments (Instrument), des qualifications d’instructeur CFI, CFII et MEI, il détient également une qualification de type HS-125.`,
    `Il a débuté sa carrière d’instructeur à l’Aviator College of Aeronautical Science & Technology, école agréée Part 141 à Fort Pierce en Floride, où il a enseigné les cours théoriques universitaires de pilote professionnel (Commercial), vol aux instruments (Instrument Airplane), météorologie aéronautique, pédagogie du vol (Fundamentals of Instruction) et préparation CFI/CFII. Il a aussi instruit en vol à la Royal Flight Academy (école Part 61 à Vero Beach), préparant et recommandant des dizaines d’élèves aux examens pratiques (checkrides) avec un taux de réussite de ${PASS_RATE} dès la première présentation.`,
    'En dehors de la salle de cours, Idan a volé comme copilote sur Hawker 800XPi lors de missions d’évacuation sanitaire en exploitation Part 135, un environnement où la rigueur des procédures standard (SOP), la gestion des ressources de l’équipage (CRM) et le jugement sous contrainte de temps conditionnent chaque vol. Il transpose cette expérience opérationnelle dans ses cours pour relier chaque notion théorique aux décisions réelles en cockpit.',
    'Idan est titulaire d’un BSc en génie mécanique de l’Université de Tel-Aviv et d’un MBA en management technologique du Technion. Durant ses études, il a travaillé au laboratoire d’aérodynamique universitaire et participé au programme des jeunes chercheurs du centre de recherche NASA Langley. Fort de vingt ans à la tête de projets technologiques — PDG d’une start-up de dispositifs médicaux, cofondateur de Surgiteca, directeur général de HiTech Strategies et dirigeant du cabinet de conseil Eisenberg Ventures — il est aujourd’hui Chief Marketing Manager chez Gadfin Ltd., société aéronautique concevant des drones lourds eVTOL.',
  ],
};
