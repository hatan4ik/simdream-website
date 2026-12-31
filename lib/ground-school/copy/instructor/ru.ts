import { GROUND_SCHOOL_INSTRUCTOR, GROUND_SCHOOL_INSTRUCTOR_OLEG } from '../../constants';
import type {
  GroundSchoolAdditionalInstructorCopy,
  GroundSchoolInstructorProfileCopy,
} from '../types';

const PASS_RATE = `${GROUND_SCHOOL_INSTRUCTOR.firstTimePassRatePercent}%`;

export const GROUND_SCHOOL_INSTRUCTOR_PROFILE_RU: GroundSchoolInstructorProfileCopy = {
  photoAlt: `Идан Айзенберг (${GROUND_SCHOOL_INSTRUCTOR.credentials}), ведущий инструктор наземной школы FAA, перед двухдвигательным учебным самолётом на перроне`,
  highlights: [
    { value: PASS_RATE, label: 'Сдача чекрайда с первой попытки' },
    { value: 'Hawker 800XPi', label: 'Допуск HS-125 · второй пилот санавиации Part 135' },
    { value: 'Part 141 & 61', label: 'Aviator College и Royal Flight Academy (Флорида)' },
    { value: 'BSc · MBA', label: 'Университет Тель-Авива · Технион · NASA Langley' },
  ],
  bioParagraphs: [
    'Идан Айзенберг сочетает лётное инструкторство и профессиональную лётную работу с инженерным образованием и управлением технологическим бизнесом. Он является коммерческим пилотом FAA с приборным допуском (Instrument), квалификациями инструктора CFI, CFII и MEI, а также допуском на тип воздушного судна HS-125.',
    `Свою преподавательскую карьеру Идан начал в Aviator College of Aeronautical Science & Technology — лётном колледже Part 141 в Форт-Пирсе (Флорида), где вёл академические курсы наземной подготовки по коммерческому пилотированию (Commercial), приборным полётам (Instrument Airplane), авиационной метеорологии, методике обучения (Fundamentals of Instruction) и программам CFI/CFII. Он также работал лётным инструктором в Royal Flight Academy (школа Part 61 в Виро-Бич), подготовив и допустив к экзаменационным полётам десятки курсантов с показателем сдачи ${PASS_RATE} с первого раза.`,
    'Помимо преподавания, Идан летал вторым пилотом на бизнес-джете Hawker 800XPi в санитарной авиации по правилам Part 135, где строгое соблюдение стандартных процедур (SOP), взаимодействие в экипаже (CRM) и выверенные решения в условиях дефицита времени требуются в каждом вылете. Этот практический опыт он переносит в учебный класс, связывая теорию с реальными решениями в кабине.',
    'Идан окончил бакалавриат (BSc) по машиностроению в Тель-Авивском университете и получил степень MBA по управлению технологиями в Технионе. Во время учёбы он работал в университетской аэродинамической лаборатории и участвовал в программе молодых исследователей исследовательского центра NASA Langley. За два десятилетия в технологическом бизнесе он возглавлял стартап в сфере медицинских устройств, стал сооснователем Surgiteca, занимал пост управляющего директора HiTech Strategies и руководит консалтинговой компанией Eisenberg Ventures. В настоящее время Идан занимает должность директора по маркетингу (Chief Marketing Manager) в авиационно-технологической компании Gadfin Ltd., разрабатывающей тяжёлые беспилотные аппараты вертикального взлёта и посадки (eVTOL).',
  ],
};

export const GROUND_SCHOOL_ADDITIONAL_INSTRUCTORS_RU: GroundSchoolAdditionalInstructorCopy[] = [
  {
    id: GROUND_SCHOOL_INSTRUCTOR_OLEG.id,
    badge: 'Инструктор FAA Gold Seal',
    role: 'Инструктор FAA Gold Seal · Бывший главный лётный инструктор · ATP',
    photoAlt: `Олег Казак (${GROUND_SCHOOL_INSTRUCTOR_OLEG.credentials}), старший инструктор наземной школы FAA, в кабине самолёта в гарнитуре и форме командира`,
    highlights: [
      { value: `${GROUND_SCHOOL_INSTRUCTOR_OLEG.yearsExperience}+ лет`, label: 'Опыт лётного и теоретического обучения' },
      { value: `${GROUND_SCHOOL_INSTRUCTOR_OLEG.studentsEndorsedMin}+ чекрайдов`, label: 'PPL · IR · CPL · CFI · CFII · ME · MEI · ATP' },
      { value: 'Gold Seal · ATP', label: 'FAA CFI / CFII / MEI · допуск на реактивный тип' },
      { value: 'Chief CFI · MBA', label: 'Бывший Chief Flight Instructor · MBA в маркетинге' },
    ],
    bioParagraphs: [
      `Имея более ${GROUND_SCHOOL_INSTRUCTOR_OLEG.yearsExperience} лет опыта лётного инструкторства, Олег Казак является инструктором FAA со статусом Gold Seal (CFI, CFII, MEI), обладателем свидетельства линейного пилота (ATP) и пилотом реактивного самолёта с допуском на тип (Type Rating).`,
      `За свою карьеру он успешно подготовил более ${GROUND_SCHOOL_INSTRUCTOR_OLEG.studentsEndorsedMin} курсантов к практическим экзаменам FAA (чекрайдам) на всех ступенях сертификации — включая Private Pilot, Instrument Rating, Commercial Pilot, CFI, CFII, Multi-Engine, MEI и ATP. Его профессиональный опыт включает работу на должности главного лётного инструктора (Chief Flight Instructor) и выполнение полётов как на поршневых, так и на реактивных воздушных судах.`,
      'Олег специализируется на формировании прочной базы авиационных знаний, подготовке к письменным экзаменам (Knowledge Tests) и устным экзаменам FAA, а также сопровождении студентов на пути к их авиационным карьерным целям. Имеет степень MBA в области маркетинга.',
    ],
  },
];
