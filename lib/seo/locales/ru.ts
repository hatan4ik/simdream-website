import { SEO_REGISTRY_FACTS as F, type LocaleSeoDictionary } from './types';

const COMMON_RU_KEYWORDS = [
  'SimDream',
  'Сим Дрим Израиль',
  'авиасимулятор Boeing 737 MAX Тель-Авив',
  'симулятор полёта Израиль',
  'ул. Гершона Шаца, 36, Тель-Авив',
];

export const SEO_COPY_RU: LocaleSeoDictionary = {
  home: {
    title: 'SimDream Тель-Авив | Авиасимулятор Boeing 737 MAX',
    description:
      `Пилот на день в кабине Boeing 737 MAX (1:1, 3DoF) в Тель-Авиве (ул. Гершона Шаца, 36). Командир рядом, Вс–Чт ${F.sunThuRange}, Пт ${F.fridayRange}, Сб ${F.saturdayRange}, до ${F.maxGuests} гостей бесплатно.`,
    keywords: [
      ...COMMON_RU_KEYWORDS,
      'пилот на один день Израиль',
      'лучшая достопримечательность Тель-Авива',
      'подарок полёт на симуляторе Израиль',
      'кабина Boeing 737 MAX Тель-Авив',
    ],
  },
  book: {
    title: 'Забронировать полёт на Boeing 737 MAX | SimDream',
    description:
      `Онлайн-запись на симулятор Boeing 737 MAX в Тель-Авиве: ${F.discovery30Min}, ${F.promo45Min}, ${F.captain60Min}, ${F.ultimate90Min} или ${F.grand120Min} мин, маршруты по миру и мгновенное подтверждение.`,
    keywords: [
      ...COMMON_RU_KEYWORDS,
      'забронировать авиасимулятор Тель-Авив',
      'цены на авиасимулятор Израиль',
    ],
  },
  experiences: {
    title: 'Программы полётов и цены Boeing 737 MAX | SimDream',
    description:
      `Полёты на авиасимуляторе Boeing 737 MAX (24 000+ аэропортов): ${F.discovery30Min} мин ${F.discovery30Price}, ${F.promo45Min} мин ${F.promo45Price}, ${F.captain60Min} мин ${F.captain60Price}, ${F.ultimate90Min} мин ${F.ultimate90Price}, ${F.grand120Min} мин ${F.grand120Price}.`,
    keywords: [
      ...COMMON_RU_KEYWORDS,
      'пилот на один день Тель-Авив',
      'пакеты авиасимулятора Тель-Авив',
      'стоимость полёта на симуляторе',
    ],
  },
  subscriptions: {
    title: 'Абонементы на 5 и 10 полётов Boeing 737 MAX | SimDream',
    description:
      '5 или 10 сеансов на Boeing 737 MAX с командиром в Тель-Авиве. Разовая оплата, гибкий график и экономия 20–30% по сравнению с разовыми полётами.',
    keywords: [
      ...COMMON_RU_KEYWORDS,
      'абонемент авиасимулятор Тель-Авив',
      'серия полётов Boeing 737',
    ],
  },
  offers: {
    title: 'Акции и скидки на полёты Boeing 737 MAX | SimDream',
    description:
      `Акции на авиасимулятор в Тель-Авиве: дневной ${F.promo45Min} мин за ${F.promo45Price}, до ${F.birthdayMaxPercent}% на день рождения (${F.birthday60Percent}% на 60 мин), абонементы −20–30% и подарочные карты.`,
    keywords: [
      ...COMMON_RU_KEYWORDS,
      'скидка на день рождения авиасимулятор',
      'акции SimDream Тель-Авив',
    ],
  },
  crewClub: {
    title: 'Клуб пилотов SimDream — баллы, звания и бонусы | Тель-Авив',
    description:
      'Клуб пилотов SimDream в Тель-Авиве: несгораемые баллы (₪1 = 1 балл, 10 = ₪1), 4 звания, бонус 2× за 90 дней, другу код ₪50, вам карта ₪100.',
    keywords: [
      ...COMMON_RU_KEYWORDS,
      'SimDream Crew Club',
      'программа лояльности авиасимулятор Тель-Авив',
      'реферальная программа SimDream',
    ],
  },
  blog: {
    title: 'Бортжурнал SimDream | Статьи о Boeing 737 и авиации',
    description:
      'Разборы действующих командиров: тренажёрные отборы, посадки при боковом ветре, системы Boeing 737 MAX, преодоление аэрофобии и идеи подарков.',
    keywords: [
      ...COMMON_RU_KEYWORDS,
      'авиационный блог Израиль',
      'подготовка к собеседованию пилотов',
    ],
  },
  about: {
    title: 'О центре SimDream: полёт на Boeing 737 MAX | Тель-Авив',
    description:
      `Как проходит полёт в кабине Boeing 737 MAX (1:1) на ул. Гершона Шаца, 36 в Тель-Авиве: брифинг с командиром, 24 000+ аэропортов и ${F.maxGuests} гостя бесплатно.`,
    keywords: [
      ...COMMON_RU_KEYWORDS,
      'о центре SimDream Тель-Авив',
      'как проходит полёт в авиасимуляторе',
    ],
  },
  pro: {
    title: 'Подготовка к отбору El Al и Wizz Air | SimDream PRO',
    description:
      'Подготовка на Boeing 737 MAX в Тель-Авиве к отборам El Al, Arkia, Israir и Wizz Air. Сеансы 60, 90 и 120 PRO: Raw Data, V1, заходы ILS и QRH.',
    keywords: [
      ...COMMON_RU_KEYWORDS,
      'подготовка к отбору El Al Arkia Israir Wizz Air',
      'подготовка пилотов PRO Тель-Авив',
      'ассессмент авиакомпаний Boeing 737',
    ],
  },
  groundSchool: {
    title: 'Наземная подготовка FAA — PPL, IFR и CPL | SimDream',
    description:
      `Теория FAA в Тель-Авиве, онлайн и гибридно: PPL (${F.gsPplWeeks} нед., ${F.gsPplHours} ч, ${F.gsPplPrice}), IFR (${F.gsIfrWeeks} нед., ${F.gsIfrHours} ч, ${F.gsIfrPrice}), CPL (${F.gsCplWeeks} нед., ${F.gsCplHours} ч, ${F.gsCplPrice}). Программа и запись.`,
    keywords: [
      ...COMMON_RU_KEYWORDS,
      'наземная школа FAA Израиль',
      'теория FAA PPL IFR CPL Тель-Авив',
      'подготовка к устному экзамену FAA Private Pilot',
      'пробный устный экзамен FAA PPL Израиль',
    ],
  },
  fearOfFlying: {
    title: 'Преодоление аэрофобии с командиром и КПТ | SimDream',
    description:
      `Индивидуальная встреча (${F.fofMin} мин, ${F.fofPrice}) в Boeing 737 MAX в Тель-Авиве: разбор с командиром и экспозиция (не лечение). Опция специалиста по КПТ (+${F.cbtAddonPrice}).`,
    keywords: [
      ...COMMON_RU_KEYWORDS,
      'аэрофобия Тель-Авив',
      'аэрофобия авиасимулятор Израиль',
      'преодоление аэрофобии Израиль',
      'когнитивно-поведенческая терапия аэрофобия Израиль',
      'авиасимулятор от аэрофобии КПТ',
    ],
  },
  workshops: {
    title: 'Корпоративные тренинги CRM в Boeing 737 MAX | SimDream',
    description:
      'Тренинги Crew Resource Management (CRM) в кабине Boeing 737 MAX (1:1) в центре Тель-Авива: чёткая коммуникация, решения под давлением и команда.',
    keywords: [
      ...COMMON_RU_KEYWORDS,
      'корпоратив в Тель-Авиве',
      'тренинг CRM для руководителей Израиль',
    ],
  },
  vouchers: {
    title: 'Подарочный сертификат на Boeing 737 MAX | SimDream',
    description:
      `Подарок мужчине, супругу, партнёру или семье с мгновенной доставкой на email. Сертификаты на симулятор (${F.discovery30Price}–${F.grand120Price}, 2 г.) и карты (${F.giftCardMin}–${F.giftCardMax}, 5 лет).`,
    keywords: [
      ...COMMON_RU_KEYWORDS,
      'подарок мужчине Тель-Авив',
      'подарок в последний момент на email',
      'подарочный сертификат авиасимулятор Израиль',
      'подарочная карта авиасимулятор Тель-Авив',
    ],
  },
  contact: {
    title: 'Контакты и адрес SimDream — ул. Гершона Шаца, 36',
    description:
      `SimDream в районе Монтефиоре, Тель-Авив (ул. Гершона Шаца, 36): 4 мин от трамвая «Йегудит», 9 мин от «Ха-Шалом». Вс–Чт ${F.sunThuRange}, Пт ${F.fridayRange}, Сб ${F.saturdayRange}, тел. ${F.phoneDisplay}.`,
    keywords: [
      ...COMMON_RU_KEYWORDS,
      'авиасимулятор рядом Тель-Авив',
      'район Монтефиоре Тель-Авив',
      'парковка Гершон Шац 36',
      'станция трамвая Йегудит Ха-Шалом',
      F.phoneDisplay,
    ],
  },
  rules: {
    title: 'Правила центра и условия бронирования | SimDream',
    description:
      `Правила ${F.legalNameEn} (${F.regNumber}): бронь с ${F.bookingAge} лет, пилот с ${F.minAge} (${F.adultRange} со взрослым), явка за ${F.arriveEarlyMin} мин, перенос за ${F.freeRescheduleHours} ч.`,
    keywords: [
      ...COMMON_RU_KEYWORDS,
      'правила SimDream',
      'условия отмены авиасимулятор',
    ],
  },
  privacy: {
    title: 'Политика конфиденциальности и cookie | SimDream',
    description:
      `Политика конфиденциальности ${F.legalNameEn} (${F.regNumber}): защита данных, безопасность платежей, cookie и права по законам Израиля.`,
    keywords: [
      ...COMMON_RU_KEYWORDS,
      'политика конфиденциальности SimDream',
    ],
  },
  accessibility: {
    title: 'Заявление о доступности сайта и центра | SimDream',
    description:
      `Доступность ${F.legalNameEn} (${F.regNumber}): WCAG 2.1 AA / IS 5568, доступ на ул. Гершона Шаца, 36, Тель-Авив, ${F.phoneDisplay}.`,
    keywords: [
      ...COMMON_RU_KEYWORDS,
      'доступность сайта SimDream',
    ],
  },
};
