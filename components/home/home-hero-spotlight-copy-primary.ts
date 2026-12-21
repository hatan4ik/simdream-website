import type {
  HeroSpotlightSlideId,
  HeroSpotlightSlideTemplate,
} from './home-hero-spotlight-specs';

export const HERO_SPOTLIGHT_PRIMARY_TEMPLATES: Readonly<
  Record<'he' | 'en' | 'ru', Record<HeroSpotlightSlideId, HeroSpotlightSlideTemplate>>
> = {
  he: {
    'offers-birthday-salute': {
      tag: 'סטטוס במושב השמאלי · עד {birthdayMax}% הנחה',
      headline: 'אל תחגגו כמו כולם — קחו פיקוד על קוקפיט 737 MAX',
      subline:
        'בחודש יום ההולדת ({birthdayMin}%–{birthdayMax}% הנחה, {captainMinutes}–{grandMinutes} דק׳) או למשרתים במדים ({salutePercent}% הנחה בקוד {saluteCode} לאתגר {ultimateMinutes} דק׳).',
      cta: 'לתפוס את ההטבה',
    },
    'google-reviews': {
      tag: 'בלי ניסיון קודם · {rating} ★ ב-Google',
      headline: 'מעולם לא נגעתם בהגה? {rating} ★ מ-{reviewCount} ביקורות מאומתות ב-Google',
      subline:
        'קברניט פעיל יושב לצידכם מההמראה ועד הנגיעה — ב-SimDream תל אביב גם טייסים בפעם הראשונה נוחתים בביטחון מלא.',
      cta: 'לקרוא מה כתבו ב-Google',
    },
    'world-trios': {
      tag: 'שליטה מלאה · World Trios · {worldTrioCount} מסלולים',
      headline: 'המסלול שלכם, רוח הצד שלכם, הידיים שלכם על ההגה',
      subline:
        'בחרו מתוך {worldTrioCount} מסלולי World Trio ו-24,000+ שדות תעופה בעולם — נחתו איפה שרק קברניטים נבחרים מוסמכים. טריו ראשון כלול ב-{captainMinutes} דק׳.',
      cta: 'לבחור את המסלול שלכם',
    },
    'daytime-special-45': {
      tag: 'אפס שעמום · א׳–ג׳ ב-{daytimePrice}',
      headline: 'בלי הקדמות ארוכות — מצערת קדימה ב-737 MAX תוך דקות ({daytimeMinutes} דק׳)',
      subline:
        'א׳–ג׳, 10:00–18:00 · שתי נחיתות אמיתיות, תנועת קוקפיט חיה, קברניט פעיל ועד {guestSeats} חברים שצופים בחינם ממושבי המשקיפים.',
      cta: 'לתפוס שעת צהריים',
    },
    'crew-club-loyalty': {
      tag: 'SimDream Crew Club · מועדון הקבועים',
      headline: 'טוסו כמו קבועים בקוקפיט, לא כמו תיירים — נקודות שלא פגות לעולם',
      subline:
        '₪1 = {pointsPerIls} נקודת טיסה, צבירה כפולה ({currencyMultiplier}×) בחזרה תוך {currencyDays} יום, ו-Wingman: {wingmanFriend} לחבר ו-{wingmanReferrer} מתנה לכם.',
      cta: 'להצטרף ל-Crew Club',
    },
    'pro-airline-screening': {
      tag: 'PRO · לא משאירים מקום לטעויות',
      headline: 'אל תשאירו את מבחן הסימולטור למזל — תרגלו לפני הבוחן',
      subline:
        'חדדו בדיוק את התמרונים שבהם נבחנים נופלים: Raw Data, תקלת מנוע ב-V1 ו-ILS 1-על-1 עם קברניטים פעילים · EL AL · Arkia · Ryanair.',
      cta: 'להתכונן למיוני PRO',
    },
    'cockpit-blog-story': {
      tag: 'מאחורי דלת הקוקפיט · בלוג SimDream',
      headline: 'מי באמת שולט במטוס בגישה סוערת? תשובה ישר מהקוקפיט',
      subline:
        'קברניטי SimDream מפרקים בלי מסתורין מתי הטייס האוטומטי מוביל — ובאיזו שנייה ידי הקברניט לוקחות פיקוד.',
      cta: 'לקרוא מבפנים',
    },
    'gifts-vouchers': {
      tag: 'מתנה שאי אפשר לפספס · תוקף 2–5 שנים',
      headline: 'המתנה שלא מפספסים — שימו אותם בפיקוד על Boeing 737 MAX',
      subline:
        'שובר טיסה אישי או גיפט קארד דיגיטלי ({giftMin}–{giftMax}) במשלוח מיידי, עם {guestSeats} מושבי משקיפים בחינם כדי שתראו אותם נוחתים.',
      cta: 'להעניק מתנת טיסה',
    },
  },
  en: {
    'offers-birthday-salute': {
      tag: 'Left-Seat Status · Up to {birthdayMax}% Off',
      headline: 'Don’t celebrate like everyone else — take command of a 737 MAX',
      subline:
        'Birthday month ({birthdayMin}%–{birthdayMax}% off, {captainMinutes}m–{grandMinutes}m) or serving in uniform ({salutePercent}% off the {ultimateMinutes}m challenge with {saluteCode}).',
      cta: 'Claim Your Offer',
    },
    'google-reviews': {
      tag: 'Zero Experience Needed · {rating} ★ on Google',
      headline: 'Never touched a yoke? {rating} ★ from {reviewCount} Google reviews',
      subline:
        'An active airline captain sits beside you from takeoff to touchdown — first-time flyers land with confidence at SimDream.',
      cta: 'Read Google Reviews',
    },
    'world-trios': {
      tag: 'Full Control · {worldTrioCount} World Trio Routes',
      headline: 'Your runway, your crosswind, your hands on the yoke',
      subline:
        'Command {worldTrioCount} World Trio routes across 24,000+ airports — land where only a handful of captains are certified. First Trio included in {captainMinutes}m.',
      cta: 'Pick Your Route',
    },
    'daytime-special-45': {
      tag: 'Midweek Value · Sun–Tue {daytimePrice}',
      headline: 'Taking off midweek — more flight time, almost the same price ({daytimeMinutes}m)',
      subline:
        'Sun–Tue, 10:00–18:00 · Two real landings, live cockpit motion, active captain, and up to {guestSeats} friends watching free from the jumpseats.',
      cta: 'Pick a Daytime Time',
    },
    'crew-club-loyalty': {
      tag: 'SimDream Crew Club · Insider Access',
      headline: 'Fly like a regular, not a tourist — Flight Points that never expire',
      subline:
        'Earn {pointsPerIls} pt per ₪1, double points ({currencyMultiplier}×) when you return within {currencyDays} days, plus Wingman: {wingmanFriend} for a friend, {wingmanReferrer} Gift Card for you.',
      cta: 'Join Crew Club',
    },
    'pro-airline-screening': {
      tag: 'PRO · Zero Guesswork on Checkride Day',
      headline: 'Don’t leave your airline sim-check to chance — fly it before the assessor watches',
      subline:
        'Drill the exact maneuvers candidates miss: Raw Data, V1 Engine-Out, and ILS 1-on-1 with active captains · EL AL · Arkia · Ryanair.',
      cta: 'Prepare for PRO',
    },
    'cockpit-blog-story': {
      tag: 'Inside the Flight Deck · SimDream Blog',
      headline: 'Who is really in control on a stormy approach? Real captains answer',
      subline:
        'SimDream captains pull back the curtain on what automation actually handles — and the exact moment pilot hands take command.',
      cta: 'Read the Cockpit Story',
    },
    'gifts-vouchers': {
      tag: 'Can’t-Miss Gift · Valid 2–5 Years',
      headline: 'The gift you can’t get wrong — put them in command of a Boeing 737 MAX',
      subline:
        'Instant Flight Gift Certificates or Digital Gift Cards ({giftMin}–{giftMax}) — with {guestSeats} free cockpit jumpseats so you watch them land it.',
      cta: 'Gift a Flight',
    },
  },
  ru: {
    'offers-birthday-salute': {
      tag: 'Кресло командира · Скидка до {birthdayMax}%',
      headline: 'Отметьте по-особенному — займите кресло командира Boeing 737 MAX',
      subline:
        'Скидка в месяц дня рождения ({birthdayMin}%–{birthdayMax}% на полёты {captainMinutes}–{grandMinutes} мин) и акция «Честь нашим героям» ({salutePercent}% по коду {saluteCode} на {ultimateMinutes} мин).',
      cta: 'Получить скидку',
    },
    'google-reviews': {
      tag: 'Опыт не нужен · {rating} ★ в Google',
      headline: 'Впервые в кабине? Рейтинг {rating} ★ в Google по {reviewCount} отзывам',
      subline:
        'Действующий командир авиакомпании сидит рядом от взлёта до касания полосы — в SimDream уверенно сажают лайнер даже те, кто в кабине впервые.',
      cta: 'Читать отзывы в Google',
    },
    'world-trios': {
      tag: 'Полный контроль · {worldTrioCount} маршрутов «Мировое трио»',
      headline: 'Ваш аэропорт, ваш боковой ветер и ваши руки на штурвале',
      subline:
        'Выбирайте из {worldTrioCount} маршрутов «Мировое трио» и более 24 000 аэропортов планеты — садитесь там, куда допущены лишь опытные экипажи. Первое трио включено в сеанс {captainMinutes} мин.',
      cta: 'Выбрать маршрут',
    },
    'daytime-special-45': {
      tag: 'Дневной полёт · Вс–Вт за {daytimePrice}',
      headline: 'Дневной полёт Вс–Вт — {daytimeMinutes} минут за штурвалом Boeing 737 MAX',
      subline:
        'Вс–Вт, 10:00–18:00 · Две настоящие посадки, подвижная кабина, действующий командир рядом и до {guestSeats} гостей в кабине бесплатно.',
      cta: 'Выбрать дневное время',
    },
    'crew-club-loyalty': {
      tag: 'SimDream Crew Club · Клуб пилотов',
      headline: 'Летайте на правах члена экипажа — баллы, которые никогда не сгорают',
      subline:
        '₪1 = {pointsPerIls} балл, двойное начисление ({currencyMultiplier}×) при повторном полёте в течение {currencyDays} дней и программа «Приведи друга»: {wingmanFriend} другу и карта на {wingmanReferrer} для вас.',
      cta: 'О Клубе пилотов',
    },
    'pro-airline-screening': {
      tag: 'PRO · Подготовка к тренажёрному отбору',
      headline: 'Отработайте тренажёрный отбор заранее — на полноразмерном Boeing 737 MAX',
      subline:
        'Ключевые элементы отбора: ручное пилотирование без директоров (Raw Data), отказ двигателя на V1 и заход по ILS один на один с действующим КВС · EL AL · Arkia · Ryanair.',
      cta: 'Подготовка PRO',
    },
    'cockpit-blog-story': {
      tag: 'За дверью кабины · Бортовой журнал SimDream',
      headline: 'Кто на самом деле управляет лайнером в грозу? Отвечают пилоты',
      subline:
        'Командиры SimDream без мифов разбирают, где заканчивается работа автопилота и в какой момент управление полностью переходит в руки пилота.',
      cta: 'Читать статью',
    },
    'gifts-vouchers': {
      tag: 'Подарок по любому поводу · Срок 2–5 лет',
      headline: 'Подарок, который запомнится — кресло командира Boeing 737 MAX',
      subline:
        'Именной сертификат на полёт или подарочная карта ({giftMin}–{giftMax}) с мгновенной отправкой на email и {guestSeats} бесплатными местами в кабине для гостей.',
      cta: 'Подарить полёт',
    },
  },
};
