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
      tag: 'מתנה שאי אפשר לפספס · תוקף ל-12 חודשים',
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
      headline: 'Never touched a yoke? {rating} ★ across {reviewCount} verified Google reviews',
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
      tag: 'Instant Throttle · Sun–Tue {daytimePrice}',
      headline: 'Skip the small talk — full throttle in a 737 MAX in minutes ({daytimeMinutes}m)',
      subline:
        'Sun–Tue, 10:00–18:00 · Two real landings, live cockpit motion, active captain, and up to {guestSeats} friends watching free from the jumpseats.',
      cta: 'Grab a Daytime Slot',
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
      tag: 'Can’t-Miss Gift · Valid 12 Months',
      headline: 'The gift you can’t get wrong — put them in command of a Boeing 737 MAX',
      subline:
        'Instant Flight Gift Certificates or Digital Gift Cards ({giftMin}–{giftMax}) — with {guestSeats} free cockpit jumpseats so you watch them land it.',
      cta: 'Gift a Flight',
    },
  },
  ru: {
    'offers-birthday-salute': {
      tag: 'Статус левого кресла · До {birthdayMax}%',
      headline: 'Не отмечайте как все — возьмите управление Boeing 737 MAX на себя',
      subline:
        'В месяц дня рождения ({birthdayMin}%–{birthdayMax}%, {captainMinutes}–{grandMinutes} мин) или для служащих в форме ({salutePercent}% по коду {saluteCode} на {ultimateMinutes} мин).',
      cta: 'Забрать привилегию',
    },
    'google-reviews': {
      tag: 'Опыт не нужен · {rating} ★ в Google',
      headline: 'Никогда не держали штурвал? {rating} ★ по {reviewCount} отзывам в Google',
      subline:
        'Действующий командир страхует рядом от взлёта до касания — в SimDream Тель-Авив уверенно садят лайнер даже в первый раз.',
      cta: 'Читать отзывы в Google',
    },
    'world-trios': {
      tag: 'Пульт в ваших руках · {worldTrioCount} World Trio',
      headline: 'Ваш аэропорт, ваш боковой ветер и ваши руки на штурвале',
      subline:
        '{worldTrioCount} маршрута World Trio и 24,000+ аэропортов мира — садитесь там, куда допущены единицы. Первый маршрут уже включён в {captainMinutes} мин.',
      cta: 'Выбрать свой маршрут',
    },
    'daytime-special-45': {
      tag: 'Сразу в дело · Вс–Вт за {daytimePrice}',
      headline: 'Без скучных лекций — полный газ на 737 MAX за считаные минуты ({daytimeMinutes} мин)',
      subline:
        'Вс–Вт, 10:00–18:00 · Две настоящие посадки, подвижная кабина, действующий КВС и до {guestSeats} друзей на откидных креслах бесплатно.',
      cta: 'Занять дневной слот',
    },
    'crew-club-loyalty': {
      tag: 'SimDream Crew Club · Клуб своих',
      headline: 'Летайте как свой в кабине, а не как турист — баллы без сгорания',
      subline:
        '₪1 = {pointsPerIls} балл, двойная ставка ({currencyMultiplier}×) при возврате за {currencyDays} дней и Wingman: {wingmanFriend} другу, карта {wingmanReferrer} вам.',
      cta: 'Узнать привилегии',
    },
    'pro-airline-screening': {
      tag: 'PRO · Без права на промах',
      headline: 'Не оставляйте сим-чек на волю случая — отлетайте профиль до экзаменатора',
      subline:
        'Отработайте ровно то, на чём режут на отборе: Raw Data, отказ на V1 и ILS 1-на-1 с действующими КВС · EL AL · Arkia · Ryanair.',
      cta: 'Подготовка PRO',
    },
    'cockpit-blog-story': {
      tag: 'За дверью кабины · Блог SimDream',
      headline: 'Кто на самом деле управляет лайнером в грозу? Ответ из кабины',
      subline:
        'Командиры SimDream без мифов разбирают, за что отвечает автопилот и в какую секунду всё берут руки пилота.',
      cta: 'Читать разбор',
    },
    'gifts-vouchers': {
      tag: 'Подарок без промаха · Срок 12 месяцев',
      headline: 'Подарок, которым невозможно промахнуться — кресло КВС в Boeing 737 MAX',
      subline:
        'Сертификат на полёт или карта ({giftMin}–{giftMax}) с мгновенной доставкой и {guestSeats} бесплатными местами в кабине — смотрите на посадку сами.',
      cta: 'Подарить полёт',
    },
  },
};
