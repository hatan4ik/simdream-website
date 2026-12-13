import type {
  HeroSpotlightSlideId,
  HeroSpotlightSlideTemplate,
} from './home-hero-spotlight-specs';

export const HERO_SPOTLIGHT_PRIMARY_TEMPLATES: Readonly<
  Record<'he' | 'en' | 'ru', Record<HeroSpotlightSlideId, HeroSpotlightSlideTemplate>>
> = {
  he: {
    'offers-birthday-salute': {
      tag: 'הטבות עד {birthdayMax}% הנחה',
      headline: 'חוגגים יום הולדת או משרתים בביטחון? הקוקפיט מצדיע לכם',
      subline:
        '{birthdayMin}%–{birthdayMax}% הנחה בחודש יום ההולדת ({captainMinutes}–{grandMinutes} דק׳), או {salutePercent}% הנחה בקוד {saluteCode} לאתגר {ultimateMinutes} דק׳.',
      cta: 'למימוש ההטבה',
    },
    'google-reviews': {
      tag: 'דירוג {rating} ★ ב-Google',
      headline: 'אלפי טיסות בתל אביב — דירוג {rating} ★ מ-{reviewCount} ביקורות מאומתות ב-Google',
      subline: 'מההמראה הראשונה בחיים ועד טייסי איירליין — כולם יוצאים מהקוקפיט של SimDream עם חיוך.',
      cta: 'לביקורות ב-Google',
    },
    'world-trios': {
      tag: 'World Trios · {worldTrioCount} מסלולי עולם',
      headline: 'נחתו בסנט מרטין, באינסברוק ובקאי טק — בטיסה אחת',
      subline:
        'בחרו מתוך {worldTrioCount} מסלולי World Trio ו-24,000+ שדות תעופה בעולם. טריו ראשון כלול כבר בטיסת {captainMinutes} דק׳.',
      cta: 'לגלות מסלולי World Trio',
    },
    'daytime-special-45': {
      tag: 'הטבת צהריים · א׳–ג׳',
      headline: 'קפיצה לתא הטייס באמצע השבוע — {daytimeMinutes} דק׳ ב-737 MAX ב-{daytimePrice}',
      subline:
        'בימים א׳–ג׳ בין 10:00–18:00 · תדריך, שתי נחיתות, קברניט פעיל ועד {guestSeats} משקיפים בקוקפיט בחינם.',
      cta: 'לבחור שעת צהריים',
    },
    'crew-club-loyalty': {
      tag: 'SimDream Crew Club',
      headline: 'כל טיסה בונה את הטיסה הבאה — נקודות שלא פגות לעולם',
      subline:
        '₪1 = {pointsPerIls} נקודת טיסה, צבירה כפולה ({currencyMultiplier}×) בחזרה תוך {currencyDays} יום, ו-Wingman: {wingmanFriend} לחבר ו-{wingmanReferrer} מתנה לכם.',
      cta: 'להטבות Crew Club',
    },
    'pro-airline-screening': {
      tag: 'PRO · הכנה למיוני תעופה',
      headline: 'תרגלו את מבחן הקבלה לפני שתשבו מול הבוחן',
      subline: 'Raw Data, תקלת מנוע ב-V1 וגישות ILS 1-על-1 עם קברניטים פעילים · EL AL · Arkia · Ryanair.',
      cta: 'למסלולי אימון PRO',
    },
    'cockpit-blog-story': {
      tag: 'מיומן הקוקפיט · בלוג SimDream',
      headline: 'האם טייס אוטומטי באמת נוחת לבד? תשובה מבפנים',
      subline: 'קברניטי SimDream מסבירים מתי המחשב שומר על המסלול — ומתי ידי הטייס קובעות הכול.',
      cta: 'לקריאת הכתבה',
    },
    'gifts-vouchers': {
      tag: 'מתנת טיסה · ללא תפוגה',
      headline: 'העניקו את מושב הקברניט ב-Boeing 737 MAX',
      subline:
        'שובר טיסה אישי או גיפט קארד דיגיטלי ({giftMin}–{giftMax}) במשלוח מיידי, ועד {guestSeats} מלווים בקוקפיט בחינם.',
      cta: 'להענקת מתנת טיסה',
    },
  },
  en: {
    'offers-birthday-salute': {
      tag: 'Up to {birthdayMax}% Off',
      headline: 'Your birthday month — or serving in uniform? Take the Captain’s seat for less',
      subline:
        '{birthdayMin}%–{birthdayMax}% off birthday flights ({captainMinutes}m–{grandMinutes}m), or {salutePercent}% off the {ultimateMinutes}m Captains’ Challenge with {saluteCode}.',
      cta: 'Claim Your Offer',
    },
    'google-reviews': {
      tag: '{rating} ★ Rated on Google',
      headline: 'Thousands of flights in Tel Aviv — rated {rating} ★ across {reviewCount} Google reviews',
      subline: 'First-time flyers, families, and active airline pilots — five-star cockpit sessions at SimDream.',
      cta: 'Read Google Reviews',
    },
    'world-trios': {
      tag: 'World Trios · {worldTrioCount} Curated Routes',
      headline: 'Land at St. Maarten, Innsbruck, and Kai Tak — in a single flight',
      subline:
        'Pick from {worldTrioCount} World Trio routes across 24,000+ global airports. One Trio is included in every {captainMinutes}m flight.',
      cta: 'Explore World Trios',
    },
    'daytime-special-45': {
      tag: 'Midweek Special · Sun–Tue',
      headline: 'Step off the Tel Aviv street into a 737 MAX — {daytimeMinutes} minutes for {daytimePrice}',
      subline:
        'Sun–Tue, 10:00–18:00 · Briefing, two full landings, active captain, and up to {guestSeats} free jumpseats.',
      cta: 'Book Daytime Slot',
    },
    'crew-club-loyalty': {
      tag: 'SimDream Crew Club',
      headline: 'Every flight builds your next one — Flight Points that never expire',
      subline:
        'Earn {pointsPerIls} pt per ₪1, double points ({currencyMultiplier}×) within {currencyDays} days, plus Wingman: {wingmanFriend} off for a friend, {wingmanReferrer} Gift Card for you.',
      cta: 'Explore Crew Club',
    },
    'pro-airline-screening': {
      tag: 'PRO · Airline Screening Prep',
      headline: 'Fly the checkride profile before you sit across from the assessor',
      subline: 'Raw Data, V1 Engine-Out, and ILS 1-on-1 with active captains · EL AL · Arkia · Ryanair.',
      cta: 'Explore PRO Training',
    },
    'cockpit-blog-story': {
      tag: 'From the Flight Deck · Blog',
      headline: 'Does autopilot really land by itself? An answer from the cockpit',
      subline: 'SimDream captains explain when automation guides the runway — and when pilot hands take over.',
      cta: 'Read the Story',
    },
    'gifts-vouchers': {
      tag: 'Gift a Flight · Never Expires',
      headline: 'Give them the Captain’s seat in a real Boeing 737 MAX',
      subline:
        'Flight Gift Certificates or Digital Gift Cards ({giftMin}–{giftMax}) delivered instantly — up to {guestSeats} free cockpit guests.',
      cta: 'Gift a Flight',
    },
  },
  ru: {
    'offers-birthday-salute': {
      tag: 'Скидки до {birthdayMax}%',
      headline: 'Месяц дня рождения или служба в силах безопасности? Садитесь за штурвал со скидкой',
      subline:
        '{birthdayMin}%–{birthdayMax}% именинникам ({captainMinutes}–{grandMinutes} мин) или {salutePercent}% по коду {saluteCode} на {ultimateMinutes}-минутный вызов командира.',
      cta: 'Смотреть предложения',
    },
    'google-reviews': {
      tag: 'Рейтинг {rating} ★ в Google',
      headline: 'Тысячи полётов в Тель-Авиве — {rating} ★ по {reviewCount} отзывам в Google',
      subline: 'От первого взлёта до линейных пилотов — проверенные впечатления в кабине SimDream.',
      cta: 'Читать отзывы в Google',
    },
    'world-trios': {
      tag: 'World Trios · {worldTrioCount} маршрута',
      headline: 'Посадки на Сен-Мартене, в Инсбруке и Кай Таке — за один полёт',
      subline:
        '{worldTrioCount} авторских маршрута World Trio и 24,000+ аэропортов мира. Первый трио-маршрут уже включён в {captainMinutes} мин.',
      cta: 'Выбрать маршрут World Trio',
    },
    'daytime-special-45': {
      tag: 'Дневной слот · Вс–Вт',
      headline: '{daytimeMinutes} минут в кабине Boeing 737 MAX посреди недели — {daytimePrice}',
      subline:
        'Вс–Вт, 10:00–18:00 · Брифинг, две посадки, действующий КВС и до {guestSeats} гостей в кабине бесплатно.',
      cta: 'Выбрать дневной слот',
    },
    'crew-club-loyalty': {
      tag: 'SimDream Crew Club',
      headline: 'Каждый полёт приближает следующий — баллы без срока сгорания',
      subline:
        '₪1 = {pointsPerIls} балл, двойная ставка ({currencyMultiplier}×) при возврате за {currencyDays} дней и Wingman: {wingmanFriend} другу, карта {wingmanReferrer} вам.',
      cta: 'Привилегии клуба',
    },
    'pro-airline-screening': {
      tag: 'PRO · Подготовка к отбору',
      headline: 'Отработайте профиль проверки до встречи с экзаменатором',
      subline: 'Raw Data, отказ двигателя на V1 и ILS 1-на-1 с действующими КВС · EL AL · Arkia · Ryanair.',
      cta: 'Тренировки PRO',
    },
    'cockpit-blog-story': {
      tag: 'Из кабины · Блог SimDream',
      headline: 'Садится ли автопилот сам? Честный ответ из кабины 737 MAX',
      subline: 'Командиры SimDream разбирают, где помогает автоматика, а где всё решают руки пилота.',
      cta: 'Читать статью',
    },
    'gifts-vouchers': {
      tag: 'Подарок без срока действия',
      headline: 'Подарите кресло командира настоящего Boeing 737 MAX',
      subline:
        'Сертификат на полёт или подарочная карта ({giftMin}–{giftMax}) с мгновенной доставкой и до {guestSeats} гостей бесплатно.',
      cta: 'Подарить полёт',
    },
  },
};
