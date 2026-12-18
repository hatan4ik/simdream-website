import { SEO_REGISTRY_FACTS as F, type LocaleSeoDictionary } from './types';

const COMMON_RU_KEYWORDS = [
  'Sim Dream',
  'Сим Дрим Израиль',
  'авиасимулятор Boeing 737 MAX Тель-Авив',
  'симулятор полёта Израиль',
  'Гершон Шац 36 Тель-Авив',
];

export const SEO_COPY_RU: LocaleSeoDictionary = {
  home: {
    title: 'Sim Dream Израиль | Авиасимулятор Boeing 737 MAX в Тель-Авиве',
    description:
      `Возьмите небо под свой контроль в авиатренажёре Boeing 737 MAX 1:1 с платформой подвижности 3DoF в центре Тель-Авива (${F.streetEn}). Действующий пилот авиакомпании рядом, опыт не нужен, до ${F.maxGuests} гостей в кабине бесплатно.`,
    keywords: [
      ...COMMON_RU_KEYWORDS,
      'подарок полёт на симуляторе Израиль',
      'что посетить в Тель-Авиве',
      'кабина Boeing 737 MAX Тель-Авив',
    ],
  },
  book: {
    title: 'Онлайн-бронирование симулятора Boeing 737 MAX | Sim Dream Тель-Авив',
    description:
      `Мгновенная запись в авиасимулятор Boeing 737 MAX в Тель-Авиве (${F.streetEn}). Выберите сессию ${F.discovery30Min}, ${F.promo45Min}, ${F.captain60Min}, ${F.ultimate90Min} или ${F.grand120Min} мин, маршруты по миру и получите подтверждение сразу.`,
    keywords: [
      ...COMMON_RU_KEYWORDS,
      'забронировать авиасимулятор Тель-Авив',
      'цены на авиасимулятор Израиль',
    ],
  },
  experiences: {
    title: 'Пакеты полётов, маршруты по миру и цены | Sim Dream Тель-Авив',
    description:
      `Сравните полёты на Boeing 737 MAX в Тель-Авиве: ${F.discovery30Min} мин (${F.discovery30Price}), дневной ${F.promo45Min} мин (${F.promo45Price}), ${F.captain60Min} мин (${F.captain60Price}), ${F.ultimate90Min} мин (${F.ultimate90Price}), ${F.grand120Min} мин (${F.grand120Price}) и мировые аэропорты.`,
    keywords: [
      ...COMMON_RU_KEYWORDS,
      'пакеты авиасимулятора Тель-Авив',
      'стоимость полёта на симуляторе',
    ],
  },
  subscriptions: {
    title: 'Абонементы на полёты Boeing 737 MAX (5 и 10 сессий) | Sim Dream Тель-Авив',
    description:
      'Развивайте навыки пилотирования за 5 или 10 занятий с действующим командиром авиакомпании в Тель-Авиве. Разовая оплата, удобный график и экономия 20–30% по сравнению с разовыми полётами.',
    keywords: [
      ...COMMON_RU_KEYWORDS,
      'абонемент авиасимулятор Тель-Авив',
      'серия полётов Boeing 737',
    ],
  },
  offers: {
    title: 'Скидки и спецпредложения | День рождения, дневной полёт и сертификаты | Sim Dream',
    description:
      `Прозрачные условия Sim Dream Тель-Авив: скидка до ${F.birthdayMaxPercent}% в месяц дня рождения, дневной полёт ${F.promo45Min} мин за ${F.promo45Price}, экономия на абонементах на полёты, подарочные сертификаты и карты.`,
    keywords: [
      ...COMMON_RU_KEYWORDS,
      'скидка на день рождения авиасимулятор',
      'акции Sim Dream Тель-Авив',
    ],
  },
  crewClub: {
    title: 'SimDream Crew Club | Программа лояльности, ранги и рефералы | Тель-Авив',
    description:
      'Клуб пилотов Sim Dream в Тель-Авиве: копите бессрочные Flight Points (₪1 = 1 балл, списание 10 pts = ₪1 или обмен на ваучеры), повышайте статус среди 4 рангов с бонусом 2× за 90 дней и приглашайте друзей (промокод ₪50 другу и подарочная карта ₪100 вам).',
    keywords: [
      ...COMMON_RU_KEYWORDS,
      'SimDream Crew Club',
      'программа лояльности авиасимулятор Тель-Авив',
      'реферальная программа Sim Dream',
    ],
  },
  blog: {
    title: 'Бортовой журнал | Статьи о Boeing 737 и авиации | Sim Dream Израиль',
    description:
      'Статьи и разборы от действующих пилотов авиакомпаний: подготовка к отбору в авиакомпании, посадки при боковом ветре, системы Boeing 737 MAX, преодоление страха полётов и идеи подарков.',
    keywords: [
      ...COMMON_RU_KEYWORDS,
      'авиационный блог Израиль',
      'подготовка к собеседованию пилотов',
    ],
  },
  about: {
    title: 'О центре Sim Dream и как проходит полёт на Boeing 737 MAX | Тель-Авив',
    description:
      `Узнайте, как устроен полёт в симуляторе Boeing 737 MAX 1:1 по адресу ${F.streetEn}, Тель-Авив: брифинг с капитаном, выбор из 24,000+ аэропортов, ручное пилотирование и до ${F.maxGuests} гостей бесплатно.`,
    keywords: [
      ...COMMON_RU_KEYWORDS,
      'о центре Sim Dream Тель-Авив',
      'как проходит полёт в авиасимуляторе',
    ],
  },
  pro: {
    title: 'Профессиональная подготовка пилотов PRO | Sim Dream Тель-Авив',
    description:
      `Целевая подготовка на симуляторе Boeing 737 MAX 1:1 в Тель-Авиве (${F.streetEn}) к тренажёрным тестам авиакомпаний. Сессии 60, 90 и 120 PRO: Raw Data, V1 Cut, ILS и процедуры QRH.`,
    keywords: [
      ...COMMON_RU_KEYWORDS,
      'подготовка пилотов PRO Тель-Авив',
      'ассессмент авиакомпаний Boeing 737',
    ],
  },
  groundSchool: {
    title: 'Наземная школа FAA — курсы PPL, IFR и CPL | SimDream Тель-Авив',
    description:
      'Программы наземной школы FAA в Тель-Авиве, онлайн или гибридно: Private Pilot PPL (8 нед. · 60 ч), Instrument Rating IFR (6 нед. · 50 ч) и Commercial Pilot CPL (4 нед. · 40 ч) с полным силлабусом и онлайн-регистрацией.',
    keywords: [
      ...COMMON_RU_KEYWORDS,
      'наземная школа FAA Израиль',
      'теория FAA PPL IFR CPL Тель-Авив',
    ],
  },
  fearOfFlying: {
    title: 'Занятие по преодолению страха полётов с капитаном | Sim Dream Тель-Авив',
    description:
      `Спокойная индивидуальная сессия ${F.fofMin} мин (${F.fofPrice}) в кабине Boeing 737 MAX 1:1 в Тель-Авиве. Разберите каждый звук и турбулентность в своём темпе. Авиационный коучинг, не медицинская процедура.`,
    keywords: [
      ...COMMON_RU_KEYWORDS,
      'страх полётов Тель-Авив',
      'аэрофобия авиасимулятор Израиль',
    ],
  },
  workshops: {
    title: 'Корпоративные тренинги CRM и лидерство в кабине | Sim Dream Тель-Авив',
    description:
      'Командные и управленческие воркшопы Crew Resource Management (CRM) в кабине Boeing 737 MAX 1:1 в Тель-Авиве: коммуникация под давлением, принятие решений и слаженность команды.',
    keywords: [
      ...COMMON_RU_KEYWORDS,
      'корпоратив в Тель-Авиве',
      'тренинг CRM для руководителей Израиль',
    ],
  },
  vouchers: {
    title: 'Подарочные сертификаты и карты на полёт Boeing 737 MAX | Sim Dream',
    description:
      `Подарите полёт в симуляторе Boeing 737 MAX в Тель-Авиве: подарочные сертификаты на полёт (${F.discovery30Price}–${F.grand120Price}, срок 2 года) или цифровые подарочные карты (${F.giftCardMin}–${F.giftCardMax}, срок 5 лет). Мгновенная доставка на email, дату выбирает получатель.`,
    keywords: [
      ...COMMON_RU_KEYWORDS,
      'подарочный сертификат авиасимулятор Израиль',
      'подарочная карта авиасимулятор Тель-Авив',
      'оригинальный подарок Тель-Авив',
    ],
  },
  contact: {
    title: 'Адрес, парковка, проезд и часы работы — Гершон Шац 36 | Sim Dream',
    description:
      `Sim Dream в центре Тель-Авива (${F.streetEn}): 4 мин пешком от станции трамвая Йехудит и 9 мин от вокзала Ха-Шалом. Часы работы: вс–сб ${F.hoursRange}, парковка, тел. ${F.phoneDisplay}, ${F.email}.`,
    keywords: [
      ...COMMON_RU_KEYWORDS,
      'как добраться до Sim Dream Тель-Авив',
      'парковка Гершон Шац 36',
      F.phoneDisplay,
    ],
  },
  rules: {
    title: 'Правила центра и условия бронирования | Sim Dream LTD',
    description:
      `Официальные правила ${F.legalNameEn} (Рег. № ${F.regNumber}), ${F.streetEn}, Тель-Авив: бронирование с ${F.bookingAge} лет, пилотирование с ${F.minAge} лет (${F.adultRange} со взрослым), прибытие за ${F.arriveEarlyMin} мин, бесплатный перенос за ${F.freeRescheduleHours} ч.`,
    keywords: [
      ...COMMON_RU_KEYWORDS,
      'правила Sim Dream',
      'условия отмены авиасимулятор',
    ],
  },
  privacy: {
    title: 'Политика конфиденциальности и файлы cookie | Sim Dream LTD',
    description:
      `Политика конфиденциальности ${F.legalNameEn} (Рег. № ${F.regNumber}): защита данных бронирования, безопасность платежей, настройки cookie и права пользователей по закону Израиля.`,
    keywords: [
      ...COMMON_RU_KEYWORDS,
      'политика конфиденциальности Sim Dream',
    ],
  },
};
