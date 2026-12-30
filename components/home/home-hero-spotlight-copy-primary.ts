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
        'טייס ומדריך מנוסה יושב לצידכם מההמראה ועד הנגיעה — ב-SimDream תל אביב גם טייסים בפעם הראשונה נוחתים בביטחון מלא.',
      cta: 'לקרוא מה כתבו ב-Google',
    },
    'world-trios': {
      tag: 'שליטה מלאה · World Trios · {worldTrioCount} מסלולים',
      headline: 'המסלול שלכם, רוח הצד שלכם, הידיים שלכם על ההגה',
      subline:
        'בחרו מתוך {worldTrioCount} מסלולי World Trio ו-24,000+ שדות תעופה בעולם — נחתו איפה שרק קברניטים נבחרים מוסמכים. טריו ראשון כלול ב-{captainMinutes} דק׳.',
      cta: 'לבחור את המסלול שלכם',
    },
    'world-tour-80': {
      tag: 'מסע הדגל · 10 מקטעי Boeing 737 MAX 8',
      headline: 'מסביב לעולם ב-80 יום — צפון או דרום, מרוויחים יום בקו התאריך',
      subline:
        'הקיפו את כדור הארץ ב-10 מקטעים אמיתיים (לונדון–טוקיו–ניו יורק או קייפטאון–טהיטי–ריו) עם טייס ומדריך מנוסה — או באקספרס {grandMinutes} דק׳.',
      cta: 'לצאת למסביב לעולם',
    },
    'daytime-special-45': {
      tag: 'אפס שעמום · א׳–ג׳ ב-{daytimePrice}',
      headline: 'בלי הקדמות ארוכות — מצערת קדימה ב-737 MAX תוך דקות ({daytimeMinutes} דק׳)',
      subline:
        'א׳–ג׳, 10:00–18:00 · שתי נחיתות אמיתיות, תנועת קוקפיט חיה, טייס ומדריך מנוסה ועד {guestSeats} חברים שצופים בחינם ממושבי המשקיפים.',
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
        'חדדו בדיוק את התמרונים שבהם נבחנים נופלים: Raw Data, תקלת מנוע ב-V1 ו-ILS 1-על-1 עם טייסים ומדריכים מנוסים · EL AL · Arkia · Ryanair.',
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
        'שובר טיסה אישי ({certMin}–{certMax}) או גיפט קארד דיגיטלי ({giftMin}–{giftMax}) במשלוח מיידי, עם {guestSeats} מושבי משקיפים בחינם כדי שתראו אותם נוחתים.',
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
        'A licensed pilot instructor sits beside you from takeoff to touchdown — first-time flyers land with confidence at SimDream.',
      cta: 'Read Google Reviews',
    },
    'world-trios': {
      tag: 'Full Control · {worldTrioCount} World Trio Routes',
      headline: 'Your runway, your crosswind, your hands on the yoke',
      subline:
        'Command {worldTrioCount} World Trio routes across 24,000+ airports — land where only a handful of captains are certified. First Trio included in {captainMinutes}m.',
      cta: 'Pick Your Route',
    },
    'world-tour-80': {
      tag: 'Flagship Expedition · 10 Boeing 737 MAX 8 Legs',
      headline: 'Around the World in 80 Days — North or South, gain a day across the Date Line',
      subline:
        'Circle the globe eastbound in 10 real-range legs (London–Tokyo–JFK or Cape Town–Tahiti–Rio) with an experienced pilot instructor — or fly the {grandMinutes}m Express.',
      cta: 'Explore the 80-Day Tour',
    },
    'daytime-special-45': {
      tag: 'Midweek Value · Sun–Tue {daytimePrice}',
      headline: 'Taking off midweek — more flight time, almost the same price ({daytimeMinutes}m)',
      subline:
        'Sun–Tue, 10:00–18:00 · Two real landings, live cockpit motion, experienced pilot instructor, and up to {guestSeats} friends watching free from the jumpseats.',
      cta: 'Pick a Midweek Time',
    },
    'crew-club-loyalty': {
      tag: 'SimDream Crew Club · Insider Access',
      headline: 'Fly like a regular, not a tourist — Flight Points that never expire',
      subline:
        'Earn {pointsPerIls} pt per ₪1, double points ({currencyMultiplier}×) when you return within {currencyDays} days, plus Wingman: {wingmanFriend} for a friend, {wingmanReferrer} Gift Card for you.',
      cta: 'Join Crew Club',
    },
    'pro-airline-screening': {
      tag: 'PRO · Zero Guesswork on Assessment Day',
      headline: 'Don’t leave your airline sim-check to chance — fly it before the assessor watches',
      subline:
        'Drill the exact maneuvers candidates miss: Raw Data, V1 Engine-Out, and ILS 1-on-1 with experienced pilot instructors · EL AL · Arkia · Ryanair.',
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
        'Instant Flight Gift Certificates ({certMin}–{certMax}) or Digital Gift Cards ({giftMin}–{giftMax}) — with {guestSeats} free cockpit jumpseats so you watch them land it.',
      cta: 'Gift a Flight',
    },
  },
  ru: {
    'offers-birthday-salute': {
      tag: 'Левое кресло · Скидка до {birthdayMax}%',
      headline: 'Отметьте день рождения за штурвалом Boeing 737 MAX',
      subline:
        'В месяц дня рождения — скидка {birthdayMin}%–{birthdayMax}% на полёты {captainMinutes}–{grandMinutes} мин. Защитникам и спасателям — {salutePercent}% по коду {saluteCode} на сеанс {ultimateMinutes} мин.',
      cta: 'Выбрать привилегию',
    },
    'google-reviews': {
      tag: 'Опыт не нужен · {rating} ★ в Google',
      headline: 'Ни разу не держали штурвал? {rating} ★ по {reviewCount} отзывам в Google',
      subline:
        'От взлёта до касания полосы рядом сидит опытный пилот-инструктор — в SimDream уверенно сажают самолёт даже с первого раза.',
      cta: 'Читать отзывы в Google',
    },
    'world-trios': {
      tag: '{worldTrioCount} маршрутов «Три аэропорта»',
      headline: 'Ваша полоса, ваш боковой ветер, ваши руки на штурвале',
      subline:
        '{worldTrioCount} маршрутов «Три аэропорта» и более 24 000 аэродромов мира — садитесь там, куда допускают лишь избранных командиров. Первый маршрут включён в полёт {captainMinutes} мин.',
      cta: 'Выбрать маршрут',
    },
    'world-tour-80': {
      tag: 'Флагманский тур · 10 этапов Boeing 737 MAX 8',
      headline: 'Вокруг света за 80 дней — Север или Юг, выигрываем сутки на линии дат',
      subline:
        'Облетите земной шар на восток за 10 реальных по дальности этапов (Лондон–Токио–Нью-Йорк или Кейптаун–Таити–Рио) с пилотом-инструктором — или в Экспрессе {grandMinutes} мин.',
      cta: 'Открыть кругосветку',
    },
    'daytime-special-45': {
      tag: 'Дневной вылет · Вс–Вт за {daytimePrice}',
      headline: 'Вылет в будни днём — {daytimeMinutes} минут в кабине Boeing 737 MAX',
      subline:
        'Вс–Вт, 10:00–18:00 · Две посадки, подвижная кабина, пилот-инструктор рядом и до {guestSeats} гостей в кабине бесплатно.',
      cta: 'Выбрать время днём',
    },
    'crew-club-loyalty': {
      tag: 'Клуб пилотов SimDream',
      headline: 'Станьте своим в экипаже — полётные баллы не сгорают',
      subline:
        '₪1 = {pointsPerIls} полётный балл, двойные баллы ({currencyMultiplier}×) при возвращении за {currencyDays} дней и программа «Ведомый» (Wingman): {wingmanFriend} другу и карта на {wingmanReferrer} вам.',
      cta: 'Вступить в клуб',
    },
    'pro-airline-screening': {
      tag: 'PRO · Без случайностей на отборе',
      headline: 'Пройдите тренажёрный отбор заранее — до встречи с экзаменатором',
      subline:
        'Отработка ключевых элементов отбора: ручной полёт без директоров (Raw Data), отказ двигателя на V1 и заход по ILS один на один с лицензированным пилотом-инструктором · EL AL · Arkia · Ryanair.',
      cta: 'Программы PRO',
    },
    'cockpit-blog-story': {
      tag: 'За дверью кабины · Бортжурнал SimDream',
      headline: 'Кто на самом деле ведёт лайнер сквозь грозу? Отвечают командиры',
      subline:
        'Пилоты SimDream просто и честно объясняют, где заканчивается работа автопилота и в какую секунду управление берут руки командира.',
      cta: 'Открыть бортжурнал',
    },
    'gifts-vouchers': {
      tag: 'Подарок, который запомнят · Срок 2–5 лет',
      headline: 'Подарите левое кресло Boeing 737 MAX',
      subline:
        'Именной сертификат на полёт ({certMin}–{certMax}) или подарочная карта ({giftMin}–{giftMax}) с мгновенной отправкой на почту — и {guestSeats} бесплатных места в кабине, чтобы увидеть посадку своими глазами.',
      cta: 'Подарить полёт',
    },
  },
};
