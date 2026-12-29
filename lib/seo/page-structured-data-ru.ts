import type { GroundSchoolCourseId, SimulatorPackage } from '@/types';

/**
 * Compact Russian SEO-only Schema.org labels for `/ru` JSON-LD graphs.
 * Kept separate from `lib/i18n/translations.ts` so server SEO modules never pull the
 * 7-locale translation bundle into the Worker.
 */

export const LOCAL_BUSINESS_NAME_RU = 'SimDream Израиль — центр авиасимуляции Boeing 737 MAX';

export function buildRuAmenities(params: {
  minAge: number;
  adultRange: string;
  maxGuests: number;
  yehuditMin: number;
  hashalomMin: number;
}) {
  return [
    {
      '@type': 'LocationFeatureSpecification' as const,
      name: `Минимальный возраст пилота ${params.minAge}+ (${params.adultRange} лет в сопровождении взрослого)`,
      value: true,
    },
    {
      '@type': 'LocationFeatureSpecification' as const,
      name: `Бесплатные места наблюдателей в кабине (до ${params.maxGuests} гостей)`,
      value: true,
    },
    {
      '@type': 'LocationFeatureSpecification' as const,
      name: `${params.yehuditMin} минуты пешком от станции трамвая «Йегудит» (Красная линия)`,
      value: true,
    },
    {
      '@type': 'LocationFeatureSpecification' as const,
      name: `${params.hashalomMin} минут пешком от ж/д станции Тель-Авив «Ха-Шалом»`,
      value: true,
    },
  ];
}

const RU_PACKAGE_OFFERS: Readonly<Record<string, { name: string; description: string }>> = {
  'pkg-discovery-30': {
    name: 'Первый полёт (30 мин)',
    description:
      'Ознакомительный 30-минутный полёт в кабине Boeing 737 MAX (1:1) с пилотом-инструктором: взлёт, пилотирование и посадка, до 2 гостей бесплатно.',
  },
  'pkg-promo-45': {
    name: 'Дневной спецполёт (45 мин)',
    description:
      'Дневной тариф (вс–вт, 10:00–18:00): 45 минут в кабине Boeing 737 MAX, две посадки и выбор погоды.',
  },
  'pkg-captain-60': {
    name: 'Командир на час (60 мин)',
    description:
      '60-минутный полёт на Boeing 737 MAX: взлёт и посадка, 1 маршрут «Три аэропорта», настройка погоды и до 2 гостей в кабине бесплатно.',
  },
  'pkg-ultimate-90': {
    name: 'Испытание командира (90 мин)',
    description:
      '90-минутный полёт для 1 или 2 пилотов: до 2 маршрутов «Три аэропорта», запуск Cold & Dark или нештатные сценарии с пилотом-инструктором.',
  },
  'pkg-grand-120': {
    name: 'Большая одиссея командира (120 мин)',
    description:
      'Двухчасовой полёт на Boeing 737 MAX для 1 или 2 пилотов: маршруты по миру, запуск Cold & Dark, заходы по приборам и до 2 гостей бесплатно.',
  },
  'pkg-pro-60': {
    name: 'Подготовка к отбору 60 PRO',
    description:
      '60-минутная профессиональная тренировка PRO: ручное пилотирование Raw Data, заходы ILS/RNAV и отработка процедур отбора в авиакомпании.',
  },
  'pkg-pro-90': {
    name: 'Подготовка к отбору 90 PRO',
    description:
      '90-минутная репетиция тренажёрного отбора PRO: FMS/CDU, SID/STAR, Raw Data, отказ двигателя на V1 и работа по QRH.',
  },
  'pkg-assessment-prep-120': {
    name: 'Подготовка к отбору 120 PRO',
    description:
      'Двухчасовая углублённая подготовка PRO для пилотов и экипажей (MCC): несколько отборочных профилей и детальный разбор с пилотом-инструктором.',
  },
  'pkg-fear-of-flying-90': {
    name: 'Встреча по работе с аэрофобией (60 мин)',
    description:
      'Индивидуальная 60-минутная встреча с лицензированным пилотом-инструктором в Boeing 737 MAX: авиационный разбор звуков, радара и постепенная экспозиция (не лечение).',
  },
  'pkg-corporate-crm': {
    name: 'Корпоративный тренинг CRM в кабине',
    description:
      'Управленческий тренинг Crew Resource Management (CRM) в кабине Boeing 737 MAX для команд и руководителей.',
  },
};

export function localizePackageOfferRu(pkg: SimulatorPackage): { name: string; description: string } {
  return RU_PACKAGE_OFFERS[pkg.id] ?? { name: pkg.title, description: pkg.shortDesc };
}

export const RU_GROUND_SCHOOL_META: Record<
  GroundSchoolCourseId,
  { name: string; educationalLevel: string; describe: (weeks: number, hours: number) => string }
> = {
  ppl: {
    name: 'Наземная подготовка FAA Private Pilot (PPL)',
    educationalLevel: 'Частный пилот (PPL)',
    describe: (weeks, hours) =>
      `Курс теории FAA Private Pilot (14 CFR Part 61): ${weeks} недель, ${hours} часов очно в Тель-Авиве, онлайн или гибридно.`,
  },
  ifr: {
    name: 'Наземная подготовка FAA Instrument Rating (IFR)',
    educationalLevel: 'Допуск по приборам (IFR)',
    describe: (weeks, hours) =>
      `Курс теории FAA Instrument Rating: ${weeks} недель, ${hours} часов — приборные карты, зоны ожидания, заходы ILS/RNAV и погода.`,
  },
  cpl: {
    name: 'Наземная подготовка FAA Commercial Pilot (CPL)',
    educationalLevel: 'Коммерческий пилот (CPL)',
    describe: (weeks, hours) =>
      `Курс теории FAA Commercial Pilot: ${weeks} недели, ${hours} часов — сложные и высотные системы, правила Part 119 и расчёты.`,
  },
};

export const RU_PAGE_NODES_COPY = {
  groundSchoolListName: 'Курсы наземной подготовки FAA SimDream (PPL, IFR, CPL и устный экзамен PPL)',
  oralPrepName: 'Подготовка к устному экзамену FAA Private Pilot (индивидуально)',
  oralPrepLevel: 'Частный пилот (PPL)',
  oralPrepDesc: (totalHours: number, sessions: number, sessionHours: number, acsCode: string) =>
    `Индивидуальная подготовка к устному экзамену FAA Private Pilot по стандарту ${acsCode}: ${totalHours} часов (${sessions} × ${sessionHours} ч), онлайн или в Тель-Авиве.`,
  experiencesServiceName: 'Ознакомительные полёты на Boeing 737 MAX — SimDream Тель-Авив',
  experiencesServiceDesc: (maxGuests: number, trios: number, airports: number, adventures: number) =>
    `Полноразмерный авиасимулятор Boeing 737 MAX (1:1) с лицензированным пилотом-инструктором: до ${maxGuests} гостей бесплатно, ${trios} маршрутов «Три аэропорта» (${airports} аэропортов) и ${adventures} сценариев.`,
  experiencesCatalogName: 'Любительские программы полётов на Boeing 737 MAX',
  proServiceName: 'Подготовка пилотов к тренажёрному отбору в авиакомпании (PRO)',
  proServiceType: 'Профессиональная подготовка пилотов на тренажёре Boeing 737 MAX к отбору в авиакомпании',
  proCatalogName: 'Разовые тренировки PRO и серии подготовки к отбору',
  proTrackOfferName: (sessions: number, minutes: number, id: string) =>
    `Серия подготовки к отбору PRO ${sessions} × ${minutes} мин (${id})`,
  offersCatalogName: 'Акции, лётные абонементы и подарочные сертификаты SimDream',
  birthdayOfferName: 'Скидка на полёт ко дню рождения',
  birthdayOfferDesc: (pct60: number, minDur: number, pctLong: number) =>
    `Скидка ${pct60}% на полёт ${minDur} минут и ${pctLong}% на полёты 90 и 120 минут (одно предложение на заказ, без суммирования).`,
  consumerTracksAggregateName: 'Лётные абонементы на 5 и 10 полётов',
  giftCertsAggregateName: 'Подарочные сертификаты на полёт (срок действия 2 года)',
  giftCardsAggregateName: 'Цифровые подарочные карты (срок действия 5 лет)',
  giftCertOfferName: (title: string, minutes: number) => `Подарочный сертификат — ${title} (${minutes} мин)`,
  giftCertOfferDesc: (minutes: number, maxGuests: number) =>
    `Подарочный сертификат на ${minutes}-минутный полёт в Boeing 737 MAX с фиксированной ценой, сроком действия 2 года и до ${maxGuests} гостей в кабине бесплатно.`,
  blogCollectionName: 'Бортжурнал SimDream Израиль',
  blogRssName: 'RSS-лента Бортжурнала SimDream',
  giftsServiceName: 'Подарочные сертификаты и карты на полёт в Boeing 737 MAX — SimDream',
  giftsCatalogName: 'Подарочные сертификаты на полёт и цифровые подарочные карты',
  subsServiceName: 'Лётные абонементы Boeing 737 MAX — SimDream',
  subsCatalogName: 'Лётные абонементы Boeing 737 MAX (5 и 10 полётов)',
  subsOfferName: (sessions: number, minutes: number, id: string) =>
    `Лётный абонемент ${sessions} × ${minutes} мин (${id})`,
  fofServiceName: 'Авиационная работа с аэрофобией и постепенная экспозиция в кабине',
  fofServiceType: 'Немедицинский авиационный разбор с пилотом-инструктором и постепенная экспозиция в кабине Boeing 737 MAX',
  cbtAddonName: 'Сопровождение лицензированного специалиста по КПТ (опция)',
  cbtAddonDesc: 'Опциональное совместное занятие с лицензированным специалистом по когнитивно-поведенческой терапии в кабине Boeing 737 MAX.',
  workshopsServiceName: 'Корпоративный тренинг CRM в кабине Boeing 737 MAX',
  workshopsServiceType: 'Корпоративный тренинг Crew Resource Management (CRM) и принятия решений для команд и руководителей',
} as const;
