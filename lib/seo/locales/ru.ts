import { SEO_REGISTRY_FACTS as F, type LocaleSeoDictionary } from './types';

const COMMON_RU_KEYWORDS = [
  'SimDream',
  'Sim Dream',
  'Сим Дрим Израиль',
  'авиасимулятор Boeing 737 MAX Тель-Авив',
  'симулятор полёта Израиль',
  'Гершон Шац 36 Тель-Авив',
];

export const SEO_COPY_RU: LocaleSeoDictionary = {
  home: {
    title: 'SimDream Израиль | Пилот на один день — Boeing 737 MAX Тель-Авив',
    description:
      `Почувствуйте себя пилотом на один день в авиатренажёре Boeing 737 MAX 1:1 на платформе подвижности 3DoF в центре Тель-Авива (${F.streetEn}). Действующий командир рядом, запись день в день (${F.hoursRange}), опыт не нужен, до ${F.maxGuests} гостей бесплатно.`,
    keywords: [
      ...COMMON_RU_KEYWORDS,
      'пилот на один день Израиль',
      'лучшая достопримечательность Тель-Авива',
      'подарок полёт на симуляторе Израиль',
      'кабина Boeing 737 MAX Тель-Авив',
    ],
  },
  book: {
    title: 'Онлайн-бронирование симулятора Boeing 737 MAX | SimDream Тель-Авив',
    description:
      `Мгновенная запись в авиасимулятор Boeing 737 MAX в Тель-Авиве (${F.streetEn}). Выберите сессию ${F.discovery30Min}, ${F.promo45Min}, ${F.captain60Min}, ${F.ultimate90Min} или ${F.grand120Min} мин, маршруты по миру и получите подтверждение сразу.`,
    keywords: [
      ...COMMON_RU_KEYWORDS,
      'забронировать авиасимулятор Тель-Авив',
      'цены на авиасимулятор Израиль',
    ],
  },
  experiences: {
    title: 'Пилот на один день — пакеты авиасимулятора и цены | SimDream Тель-Авив',
    description:
      `Сравните полёты в авиасимуляторе Boeing 737 MAX в более чем 24,000 аэропортов мира без паспорта: ${F.discovery30Min} мин (${F.discovery30Price}), дневной ${F.promo45Min} мин (${F.promo45Price}), ${F.captain60Min} мин (${F.captain60Price}), ${F.ultimate90Min} мин (${F.ultimate90Price}) и ${F.grand120Min} мин (${F.grand120Price}).`,
    keywords: [
      ...COMMON_RU_KEYWORDS,
      'пилот на один день Тель-Авив',
      'пакеты авиасимулятора Тель-Авив',
      'стоимость полёта на симуляторе',
    ],
  },
  subscriptions: {
    title: 'Абонементы на полёты Boeing 737 MAX (5 и 10 сессий) | SimDream Тель-Авив',
    description:
      'Развивайте навыки пилотирования за 5 или 10 занятий с действующим командиром авиакомпании в Тель-Авиве. Разовая оплата, удобный график и экономия 20–30% по сравнению с разовыми полётами.',
    keywords: [
      ...COMMON_RU_KEYWORDS,
      'абонемент авиасимулятор Тель-Авив',
      'серия полётов Boeing 737',
    ],
  },
  offers: {
    title: 'Выгодные предложения и запись день в день | SimDream Тель-Авив',
    description:
      `Прозрачные условия SimDream Тель-Авив: дневной полёт на авиасимуляторе ${F.promo45Min} мин за ${F.promo45Price}, скидка до ${F.birthdayMaxPercent}% в месяц дня рождения (${F.birthday60Percent}% на 60 мин), экономия 20–30% на абонементах и мгновенные подарочные карты.`,
    keywords: [
      ...COMMON_RU_KEYWORDS,
      'скидка на день рождения авиасимулятор',
      'акции SimDream Тель-Авив',
    ],
  },
  crewClub: {
    title: 'SimDream Crew Club | Программа лояльности, ранги и рефералы | Тель-Авив',
    description:
      'Клуб пилотов SimDream в Тель-Авиве: копите бессрочные Flight Points (₪1 = 1 балл, списание 10 pts = ₪1 или обмен на ваучеры), повышайте статус среди 4 рангов с бонусом 2× за 90 дней и приглашайте друзей (промокод ₪50 другу и подарочная карта ₪100 вам).',
    keywords: [
      ...COMMON_RU_KEYWORDS,
      'SimDream Crew Club',
      'программа лояльности авиасимулятор Тель-Авив',
      'реферальная программа Sim Dream',
    ],
  },
  blog: {
    title: 'Бортовой журнал | Статьи о Boeing 737 и авиации | SimDream Израиль',
    description:
      'Статьи и разборы от действующих пилотов авиакомпаний: подготовка к отбору в авиакомпании, посадки при боковом ветре, системы Boeing 737 MAX, преодоление страха полётов и идеи подарков.',
    keywords: [
      ...COMMON_RU_KEYWORDS,
      'авиационный блог Израиль',
      'подготовка к собеседованию пилотов',
    ],
  },
  about: {
    title: 'О центре SimDream и как проходит полёт на Boeing 737 MAX | Тель-Авив',
    description:
      `Узнайте, как устроен полёт в симуляторе Boeing 737 MAX 1:1 по адресу ${F.streetEn}, Тель-Авив: брифинг с капитаном, выбор из 24,000+ аэропортов, ручное пилотирование и до ${F.maxGuests} гостей бесплатно.`,
    keywords: [
      ...COMMON_RU_KEYWORDS,
      'о центре Sim Dream Тель-Авив',
      'как проходит полёт в авиасимуляторе',
    ],
  },
  pro: {
    title: 'Подготовка к отбору El Al, Arkia, Israir и Wizz Air | SimDream PRO',
    description:
      `Подготовка на Boeing 737 MAX 1:1 (${F.streetEn}, Тель-Авив) к тренажёрным отборам El Al, Arkia, Israir, Wizz Air и европейских авиакомпаний. Сессии 60, 90 и 120 PRO: Raw Data, V1 Cut, ILS и QRH.`,
    keywords: [
      ...COMMON_RU_KEYWORDS,
      'подготовка к отбору El Al Arkia Israir Wizz Air',
      'подготовка пилотов PRO Тель-Авив',
      'ассессмент авиакомпаний Boeing 737',
    ],
  },
  groundSchool: {
    title: 'Наземная школа FAA в Израиле — PPL, IFR и CPL | SimDream Тель-Авив',
    description:
      `Наземная школа FAA в Тель-Авиве, онлайн или гибридно: PPL (${F.gsPplWeeks} нед. · ${F.gsPplHours} ч · ${F.gsPplPrice}), IFR (${F.gsIfrWeeks} нед. · ${F.gsIfrHours} ч · ${F.gsIfrPrice}) и CPL (${F.gsCplWeeks} нед. · ${F.gsCplHours} ч · ${F.gsCplPrice}) с полным силлабусом и онлайн-регистрацией.`,
    keywords: [
      ...COMMON_RU_KEYWORDS,
      'наземная школа FAA Израиль',
      'теория FAA PPL IFR CPL Тель-Авив',
      'подготовка к устному экзамену FAA Private Pilot',
      'пробный устный экзамен FAA PPL Израиль',
    ],
  },
  fearOfFlying: {
    title: 'Преодоление страха полётов с капитаном | SimDream Тель-Авив',
    description:
      `Спокойная индивидуальная сессия ${F.fofMin} мин (${F.fofPrice}) в кабине Boeing 737 MAX 1:1 в Тель-Авиве. Разберите каждый звук и турбулентность в своём темпе. Авиационный коучинг, не медицинская процедура; опционально с лицензированным CBT-терапевтом (доплата ${F.cbtAddonPrice}).`,
    keywords: [
      ...COMMON_RU_KEYWORDS,
      'страх полётов Тель-Авив',
      'аэрофобия авиасимулятор Израиль',
      'преодоление страха полётов CBT',
    ],
  },
  workshops: {
    title: 'Корпоративные тренинги CRM и лидерство в кабине | SimDream Тель-Авив',
    description:
      'Командные и управленческие воркшопы Crew Resource Management (CRM) в кабине Boeing 737 MAX 1:1 в центре Тель-Авива: коммуникация под давлением, принятие решений и слаженность команды.',
    keywords: [
      ...COMMON_RU_KEYWORDS,
      'корпоратив в Тель-Авиве',
      'тренинг CRM для руководителей Израиль',
    ],
  },
  vouchers: {
    title: 'Подарок мужчине, партнёру и семье — авиасимулятор | SimDream',
    description:
      `Оригинальный подарок для мужчины, супруга или партнёра и всей семьи — даже в последний момент с мгновенной отправкой на email. Сертификаты на полёт в авиасимуляторе Boeing 737 MAX (${F.discovery30Price}–${F.grand120Price}, срок 2 года) или карты (${F.giftCardMin}–${F.giftCardMax}, срок 5 лет).`,
    keywords: [
      ...COMMON_RU_KEYWORDS,
      'подарок мужчине Тель-Авив',
      'подарок в последний момент на email',
      'подарочный сертификат авиасимулятор Израиль',
      'подарочная карта авиасимулятор Тель-Авив',
    ],
  },
  contact: {
    title: 'Авиасимулятор рядом со мной в Тель-Авиве — Гершон Шац 36 | SimDream',
    description:
      `SimDream в районе Монтефиоре, центр Тель-Авива (${F.streetEn}): 4 мин пешком от трамвая Йехудит и 9 мин от вокзала Ха-Шалом / Азриэли. Часы: вс–сб ${F.hoursRange}, парковка, тел. ${F.phoneDisplay}, ${F.email}.`,
    keywords: [
      ...COMMON_RU_KEYWORDS,
      'авиасимулятор рядом Тель-Авив',
      'район Монтефиоре Тель-Авив',
      'парковка Гершон Шац 36',
      'станция трамвая Йехудит Ха-Шалом',
      F.phoneDisplay,
    ],
  },
  rules: {
    title: 'Правила центра и условия бронирования | SimDream',
    description:
      `Официальные правила ${F.legalNameEn} (Рег. № ${F.regNumber}), ${F.streetEn}, Тель-Авив: бронирование с ${F.bookingAge} лет, пилотирование с ${F.minAge} лет (${F.adultRange} со взрослым), прибытие за ${F.arriveEarlyMin} мин, бесплатный перенос за ${F.freeRescheduleHours} ч.`,
    keywords: [
      ...COMMON_RU_KEYWORDS,
      'правила Sim Dream',
      'условия отмены авиасимулятор',
    ],
  },
  privacy: {
    title: 'Политика конфиденциальности и файлы cookie | SimDream',
    description:
      `Политика конфиденциальности ${F.legalNameEn} (Рег. № ${F.regNumber}): защита данных бронирования, безопасность платежей, настройки cookie и права пользователей по закону Израиля.`,
    keywords: [
      ...COMMON_RU_KEYWORDS,
      'политика конфиденциальности Sim Dream',
    ],
  },
  accessibility: {
    title: 'Заявление о доступности | SimDream',
    description:
      `Заявление о доступности ${F.legalNameEn} (Рег. № ${F.regNumber}): соответствие сайта WCAG 2.1 AA / IS 5568, физический доступ в центр по адресу ${F.streetEn}, Тель-Авив, телефон ${F.phoneDisplay}.`,
    keywords: [
      ...COMMON_RU_KEYWORDS,
      'доступность сайта SimDream',
    ],
  },
};
