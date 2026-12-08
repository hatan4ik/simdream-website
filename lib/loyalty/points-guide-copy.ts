import type { LocalizedRecord, SupportedLanguage } from '@/lib/i18n/languages';
import type { CrewRankId } from './loyalty-rules';

export type PointsGuideTriggerId =
  | 'signup'
  | 'socials'
  | 'single_flight'
  | 'return_90d'
  | 'flight_track'
  | 'birthday_wingman';

export type PointsGuideHighlightId = 'checkout' | 'perks' | 'giftcard';

export interface PointsGuideTriggerCopy {
  id: PointsGuideTriggerId;
  reward: string;
  title: string;
  detail: string;
}

export interface PointsGuideHighlightCopy {
  id: PointsGuideHighlightId;
  badge: string;
  title: string;
  detail: string;
}

export interface PointsGuideCopy {
  ptsUnit: string;
  pointsName: string;
  checkoutValueHint: string;
  flightVoucherCta: string;
  planVoucherCta: string;
  friendGiftCardCta: string;
  eyebrow: string;
  triggersTitle: string;
  triggersLead: string;
  socialLinksLabel: string;
  triggers: readonly PointsGuideTriggerCopy[];
  tableTitle: string;
  tableLead: string;
  tableAriaLabel: string;
  colRank: string;
  colQualifying: string;
  colFlightVoucher: string;
  colFlightVoucherSub: string;
  colPlanVoucher: string;
  bestValueBadge: string;
  colBirthday: string;
  rankNames: Record<CrewRankId, string>;
  highlightsTitle: string;
  highlights: readonly PointsGuideHighlightCopy[];
  ctaBook: string;
  ctaDashboard: string;
}

export const POINTS_GUIDE_COPY: LocalizedRecord<PointsGuideCopy> = {
  en: {
    ptsUnit: 'pts', pointsName: 'Flight Points',
    checkoutValueHint: '≈ ₪{ils} at /book',
    flightVoucherCta: 'Flight Voucher: {pts} → ₪{ils}',
    planVoucherCta: 'Flight Track Voucher: {pts} → ₪{ils}',
    friendGiftCardCta: 'Send ₪200 Friend Gift Card ({pts})',
    eyebrow: 'Points Guide',
    triggersTitle: 'How to Stack Flight Points Fast',
    triggersLead: 'Start with 200 bonus points before takeoff, then earn on every single flight, Flight Track, birthday, and Wingman referral.',
    socialLinksLabel: 'Follow SimDream official channels',
    triggers: [
      { id: 'signup', reward: '+50 pts', title: 'Free Sign-Up', detail: 'Instant head-start the moment you open your free Crew Club account.' },
      { id: 'socials', reward: '+50 pts × 3 = +150 pts', title: 'Follow SimDream Socials', detail: 'Follow Facebook, Instagram & TikTok to stack +50 pts on each channel.' },
      { id: 'single_flight', reward: '1 ₪ = 1 pt', title: 'Every Single Flight', detail: '60m ₪690 → 690 pts · 90m ₪850 → 850 pts. Scales to 1.25× (First Officer) & 1.5× (Captain+).' },
      { id: 'return_90d', reward: '2× Points', title: '90-Day Return Boost', detail: 'Fly again within 90 days for double points — a 60m flight jumps straight to 1,380 pts!' },
      { id: 'flight_track', reward: '1 ₪ = 1 pt', title: 'Flight Track Plans', detail: '5×60 (₪2,750) → 2,750 pts · 10×90 (₪5,950) → 5,950 pts — accelerates your Crew Rank immediately.' },
      { id: 'birthday_wingman', reward: '+150–600 pts + ₪100 GC', title: 'Birthday & Wingman Referral', detail: '+150 to +600 birthday pts by rank, plus ₪50 off for your friend & a ₪100 Gift Card for you.' },
    ],
    tableTitle: 'What Your Points Unlock',
    tableLead: 'Compare rewards side by side across all 4 Crew Ranks. Flight Track vouchers deliver up to +45% more shekel value per point.',
    tableAriaLabel: 'Crew Club points and vouchers comparison across 4 Crew Ranks',
    colRank: 'Crew Rank', colQualifying: '24-Month Points',
    colFlightVoucher: 'Single Flight Voucher', colFlightVoucherSub: 'Bookings',
    colPlanVoucher: 'Flight Track Plan Voucher', bestValueBadge: 'Best Value +45%', colBirthday: 'Birthday Bonus',
    rankNames: { cadet: 'Cadet', first_officer: 'First Officer', captain: 'Captain', fleet_captain: 'Fleet Captain' },
    highlightsTitle: 'Quick Redemption Highlights',
    highlights: [
      { id: 'checkout', badge: '10 pts = ₪1', title: 'Direct /book Checkout', detail: 'Min 250 pts (₪25), up to ₪300 off any eligible single flight (30% peak / 50% off-peak).' },
      { id: 'perks', badge: 'Best Value', title: 'Cockpit Perks', detail: 'Extra Jumpseat 450 pts (₪90 value) · Off-Peak +30m 900 pts (₪160) · Cold & Dark / IFR 1,100 pts (₪200–₪250).' },
      { id: 'giftcard', badge: '2,200 pts → ₪200', title: 'Shareable Friend Gift Card', detail: 'Official SimDream Bookings Gift Card — shareable, never expires, 1 per 30 days.' },
    ],
    ctaBook: 'Book a Flight & Start Earning', ctaDashboard: 'Open My Crew Club Dashboard',
  },
  he: {
    ptsUnit: 'נק׳', pointsName: 'נקודות טיסה',
    checkoutValueHint: '≈ ₪{ils} בהזמנה ישירה',
    flightVoucherCta: 'שובר טיסה: {pts} → ₪{ils}',
    planVoucherCta: 'שובר מסלול טיסה: {pts} → ₪{ils}',
    friendGiftCardCta: 'כרטיס מתנה לחבר ב-₪200 ({pts})',
    eyebrow: 'מדריך הנקודות',
    triggersTitle: 'איך צוברים נקודות טיסה מהר',
    triggersLead: 'מתחילים עם 200 נק׳ בונוס עוד לפני ההמראה הראשונה, וממשיכים לצבור בכל טיסה בודדת, מסלול טיסה, יום הולדת והמלצת Wingman.',
    socialLinksLabel: 'ערוצי הסושיאל הרשמיים של SimDream',
    triggers: [
      { id: 'signup', reward: '+50 נק׳', title: 'הרשמה בחינם', detail: 'מקדמה מיידית של 50 נק׳ ברגע שפותחים חשבון מועדון צוות בחינם.' },
      { id: 'socials', reward: '+50 נק׳ × 3 = +150 נק׳', title: 'עוקבים אחרי SimDream בסושיאל', detail: 'עקבו ב-Facebook, Instagram ו-TikTok וצברו +50 נק׳ על כל ערוץ.' },
      { id: 'single_flight', reward: '1 ₪ = 1 נק׳', title: 'כל טיסה בודדת', detail: '60m (₪690) → 690 נק׳ · 90m (₪850) → 850 נק׳. עולה ל-1.25× (קצין ראשון) ו-1.5× (קברניט+).' },
      { id: 'return_90d', reward: '2× נקודות', title: 'בוסט חזרה תוך 90 יום', detail: 'טסים שוב תוך 90 יום ומכפילים נקודות — טיסת 60m מזנקת ל-1,380 נק׳!' },
      { id: 'flight_track', reward: '1 ₪ = 1 נק׳', title: 'מסלולי טיסה (Flight Tracks)', detail: '5×60 (₪2,750) → 2,750 נק׳ · 10×90 (₪5,950) → 5,950 נק׳ — מקפיץ אתכם בדרגה מיידית.' },
      { id: 'birthday_wingman', reward: '+150–600 נק׳ + כרטיס ₪100', title: 'יום הולדת והמלצת Wingman', detail: '+150 עד +600 נק׳ ליום הולדת לפי דרגה, ועוד ₪50 לחבר וכרטיס מתנה אמיתי של ₪100 לכם.' },
    ],
    tableTitle: 'מה הנקודות שלכם פותחות',
    tableLead: 'השוו בין 4 דרגות הצוות. המרת נקודות לשובר מסלול טיסה מעניקה עד +45% יותר ערך בשקלים לכל נקודה.',
    tableAriaLabel: 'טבלת השוואת נקודות ושוברים בין 4 דרגות מועדון הצוות',
    colRank: 'דרגת צוות', colQualifying: 'נקודות ב-24 חודשים',
    colFlightVoucher: 'שובר טיסה בודדת', colFlightVoucherSub: 'הזמנות טיסה',
    colPlanVoucher: 'שובר מסלול טיסה', bestValueBadge: 'הערך הגבוה +45%', colBirthday: 'בונוס יום הולדת',
    rankNames: { cadet: 'צוער (Cadet)', first_officer: 'קצין ראשון (First Officer)', captain: 'קברניט (Captain)', fleet_captain: 'קברניט צי (Fleet Captain)' },
    highlightsTitle: 'אפשרויות מימוש מהירות',
    highlights: [
      { id: 'checkout', badge: '10 נק׳ = ₪1', title: 'מימוש ישיר ב-/book', detail: 'מינימום 250 נק׳ (₪25), עד ₪300 הנחה לטיסה בודדת (30% שיא / 50% שפל).' },
      { id: 'perks', badge: 'שווי מרבי', title: 'שדרוגי קוקפיט', detail: 'מושב Jumpseat נוסף 450 נק׳ (שווי ₪90) · +30m בשפל 900 נק׳ (₪160) · Cold & Dark / IFR ב-1,100 נק׳ (₪200–₪250).' },
      { id: 'giftcard', badge: '2,200 נק׳ → ₪200', title: 'כרטיס מתנה לחבר לשיתוף', detail: 'כרטיס מתנה רשמי להזמנת טיסה בלבד — ניתן להעברה, ללא תפוגה, 1 בכל 30 יום.' },
    ],
    ctaBook: 'הזמינו טיסה והתחילו לצבור', ctaDashboard: 'ללוח מועדון הצוות שלי',
  },
  ru: {
    ptsUnit: 'б.', pointsName: 'Баллы полёта',
    checkoutValueHint: '≈ ₪{ils} на /book',
    flightVoucherCta: 'Ваучер на полёт: {pts} → ₪{ils}',
    planVoucherCta: 'Ваучер на пакет: {pts} → ₪{ils}',
    friendGiftCardCta: 'Карта другу на ₪200 ({pts})',
    eyebrow: 'Гид по баллам',
    triggersTitle: 'Как быстро накопить баллы полёта',
    triggersLead: 'Получите 200 стартовых баллов ещё до первого взлёта, а затем копите баллы за каждый полёт, пакет, день рождения и друзей.',
    socialLinksLabel: 'Официальные соцсети SimDream',
    triggers: [
      { id: 'signup', reward: '+50 б.', title: 'Бесплатная регистрация', detail: 'Мгновенный старт в момент открытия бесплатного аккаунта Клуба пилотов.' },
      { id: 'socials', reward: '+50 б. × 3 = +150 б.', title: 'Подписка на соцсети SimDream', detail: 'Подпишитесь на Facebook, Instagram и TikTok — +50 б. за каждый канал.' },
      { id: 'single_flight', reward: '1 ₪ = 1 б.', title: 'Каждый разовый полёт', detail: '60m ₪690 → 690 б. · 90m ₪850 → 850 б. Растёт до 1.25× (Второй пилот) и 1.5× (Командир+).' },
      { id: 'return_90d', reward: '2× балла', title: 'Возврат в течение 90 дней', detail: 'Повторите полёт за 90 дней и удвойте баллы — полёт 60m приносит сразу 1,380 б.!' },
      { id: 'flight_track', reward: '1 ₪ = 1 б.', title: 'Пакеты полётов (Flight Tracks)', detail: '5×60 (₪2,750) → 2,750 б. · 10×90 (₪5,950) → 5,950 б. — ускоряет повышение ранга сразу.' },
      { id: 'birthday_wingman', reward: '+150–600 б. + ₪100 карта', title: 'День рождения и Wingman', detail: '+150–600 б. на день рождения по рангу, плюс ₪50 другу и подарочная карта ₪100 вам.' },
    ],
    tableTitle: 'Что открывают ваши баллы',
    tableLead: 'Сравните награды по всем 4 рангам. Обмен баллов на пакеты Flight Track даёт до +45% больше выгоды в шекелях.',
    tableAriaLabel: 'Сравнение баллов и ваучеров по 4 рангам Клуба пилотов',
    colRank: 'Ранг пилота', colQualifying: 'Баллы за 24 мес.',
    colFlightVoucher: 'Ваучер на полёт', colFlightVoucherSub: 'Бронирования',
    colPlanVoucher: 'Ваучер на пакет полётов', bestValueBadge: 'Выгода +45%', colBirthday: 'Бонус в день рождения',
    rankNames: { cadet: 'Кадет (Cadet)', first_officer: 'Второй пилот (First Officer)', captain: 'Командир (Captain)', fleet_captain: 'Командир флота (Fleet Captain)' },
    highlightsTitle: 'Быстрые способы списания',
    highlights: [
      { id: 'checkout', badge: '10 б. = ₪1', title: 'Прямо при оплате в /book', detail: 'От 250 б. (₪25), до ₪300 скидки на разовый полёт (30% пик / 50% вне пика).' },
      { id: 'perks', badge: 'Макс. выгода', title: 'Апгрейды в кабине', detail: 'Доп. кресло Jumpseat 450 б. (ценность ₪90) · +30m вне пика 900 б. (₪160) · Cold & Dark / IFR 1,100 б. (₪200–₪250).' },
      { id: 'giftcard', badge: '2,200 б. → ₪200', title: 'Подарочная карта другу', detail: 'Официальная карта SimDream на бронирования — можно передать, без срока, 1 раз в 30 дней.' },
    ],
    ctaBook: 'Забронировать полёт и копить', ctaDashboard: 'Открыть мой Клуб пилотов',
  },
  fr: {
    ptsUnit: 'pts', pointsName: 'Points de Vol',
    checkoutValueHint: '≈ ₪{ils} sur /book',
    flightVoucherCta: 'Bon de vol : {pts} → ₪{ils}',
    planVoucherCta: 'Bon forfait : {pts} → ₪{ils}',
    friendGiftCardCta: 'Carte cadeau ami ₪200 ({pts})',
    eyebrow: 'Guide des Points',
    triggersTitle: 'Comment cumuler des Points de Vol vite',
    triggersLead: 'Démarrez avec 200 pts bonus avant même votre premier décollage, puis cumulez sur chaque vol, forfait, anniversaire et parrainage.',
    socialLinksLabel: 'Réseaux officiels SimDream',
    triggers: [
      { id: 'signup', reward: '+50 pts', title: 'Inscription gratuite', detail: 'Un bonus immédiat dès l’ouverture de votre compte Crew Club gratuit.' },
      { id: 'socials', reward: '+50 pts × 3 = +150 pts', title: 'Suivre SimDream sur les réseaux', detail: 'Abonnez-vous sur Facebook, Instagram et TikTok pour cumuler +50 pts par réseau.' },
      { id: 'single_flight', reward: '1 ₪ = 1 pt', title: 'Chaque vol à l’unité', detail: '60m ₪690 → 690 pts · 90m ₪850 → 850 pts. Passe à 1.25× (Copilote) et 1.5× (Commandant+).' },
      { id: 'return_90d', reward: '2× Points', title: 'Boost retour sous 90 jours', detail: 'Volez à nouveau sous 90 jours pour doubler vos points — un vol de 60m rapporte 1,380 pts !' },
      { id: 'flight_track', reward: '1 ₪ = 1 pt', title: 'Forfaits Flight Track', detail: '5×60 (₪2,750) → 2,750 pts · 10×90 (₪5,950) → 5,950 pts — accélère immédiatement votre rang.' },
      { id: 'birthday_wingman', reward: '+150–600 pts + ₪100 carte', title: 'Anniversaire & Parrainage Wingman', detail: '+150 à +600 pts d’anniversaire selon le rang, plus ₪50 pour votre ami et une carte cadeau de ₪100.' },
    ],
    tableTitle: 'Ce que vos points débloquent',
    tableLead: 'Comparez les récompenses sur les 4 rangs. Les bons Flight Track offrent jusqu’à +45% de valeur en plus par point.',
    tableAriaLabel: 'Comparatif des points et bons selon les 4 rangs Crew Club',
    colRank: 'Rang d’équipage', colQualifying: 'Points sur 24 mois',
    colFlightVoucher: 'Bon vol à l’unité', colFlightVoucherSub: 'Réservations',
    colPlanVoucher: 'Bon forfait Flight Track', bestValueBadge: 'Meilleure valeur +45%', colBirthday: 'Bonus anniversaire',
    rankNames: { cadet: 'Cadet', first_officer: 'Copilote (First Officer)', captain: 'Commandant (Captain)', fleet_captain: 'Commandant de flotte (Fleet Captain)' },
    highlightsTitle: 'Options d’échange rapides',
    highlights: [
      { id: 'checkout', badge: '10 pts = ₪1', title: 'Paiement direct /book', detail: 'Min. 250 pts (₪25), jusqu’à ₪300 de remise sur un vol (30% plein / 50% heures creuses).' },
      { id: 'perks', badge: 'Meilleure valeur', title: 'Avantages Cockpit', detail: 'Jumpseat supp. 450 pts (valeur ₪90) · +30m creux 900 pts (₪160) · Cold & Dark / IFR 1,100 pts (₪200–₪250).' },
      { id: 'giftcard', badge: '2,200 pts → ₪200', title: 'Carte cadeau ami partageable', detail: 'Carte cadeau officielle SimDream (réservations) — partageable, sans expiration, 1 / 30 jours.' },
    ],
    ctaBook: 'Réserver un vol et cumuler', ctaDashboard: 'Ouvrir mon espace Crew Club',
  },
  ar: {
    ptsUnit: 'نقطة', pointsName: 'نقاط الطيران',
    checkoutValueHint: '≈ ₪{ils} عند الحجز',
    flightVoucherCta: 'قسيمة رحلة: {pts} → ₪{ils}',
    planVoucherCta: 'قسيمة مسار: {pts} → ₪{ils}',
    friendGiftCardCta: 'بطاقة هدية لصديق ₪200 ({pts})',
    eyebrow: 'دليل النقاط',
    triggersTitle: 'كيف تجمع نقاط الطيران بسرعة',
    triggersLead: 'ابدأ بـ 200 نقطة مكافأة قبل إقلاعك الأول، ثم واصل الجمع في كل رحلة فردية ومسار طيران وعيد ميلاد ودعوة صديق.',
    socialLinksLabel: 'حسابات SimDream الرسمية',
    triggers: [
      { id: 'signup', reward: '+50 نقطة', title: 'تسجيل مجاني', detail: 'بداية فورية لحظة فتح حسابك المجاني في نادي الطاقم.' },
      { id: 'socials', reward: '+50 نقطة × 3 = +150 نقطة', title: 'متابعة حسابات SimDream', detail: 'تابعنا على Facebook وInstagram وTikTok لتجمع +50 نقطة لكل منصة.' },
      { id: 'single_flight', reward: '1 ₪ = 1 نقطة', title: 'كل رحلة فردية', detail: '60m (₪690) → 690 نقطة · 90m (₪850) → 850 نقطة. ترتفع إلى 1.25× (ضابط أول) و1.5× (قبطان+).' },
      { id: 'return_90d', reward: '2× نقاط', title: 'مضاعفة العودة خلال 90 يوماً', detail: 'احجز رحلة ثانية خلال 90 يوماً لمضاعفة النقاط — رحلة 60m تمنحك 1,380 نقطة!' },
      { id: 'flight_track', reward: '1 ₪ = 1 نقطة', title: 'باقات مسار الطيران', detail: '5×60 (₪2,750) → 2,750 نقطة · 10×90 (₪5,950) → 5,950 نقطة — ترفع رتبتك فوراً.' },
      { id: 'birthday_wingman', reward: '+150–600 نقطة + ₪100 بطاقة', title: 'عيد الميلاد ودعوة Wingman', detail: '+150 إلى +600 نقطة لعيد ميلادك حسب الرتبة، إضافة إلى خصم ₪50 لصديقك وبطاقة هدية ₪100 لك.' },
    ],
    tableTitle: 'ما تفتحه لك نقاطك',
    tableLead: 'قارن المكافآت عبر رتب الطاقم الـ 4. تحويل النقاط لقسائم مسارات الطيران يمنحك قيمة أعلى حتى +45% لكل نقطة.',
    tableAriaLabel: 'مقارنة نقاط وقسائم نادي الطاقم عبر 4 رتب',
    colRank: 'رتبة الطاقم', colQualifying: 'نقاط خلال 24 شهراً',
    colFlightVoucher: 'قسيمة رحلة فردية', colFlightVoucherSub: 'حجوزات الطيران',
    colPlanVoucher: 'قسيمة مسار الطيران', bestValueBadge: 'أفضل قيمة +45%', colBirthday: 'مكافأة عيد الميلاد',
    rankNames: { cadet: 'طالب طيران (Cadet)', first_officer: 'ضابط أول (First Officer)', captain: 'قبطان (Captain)', fleet_captain: 'قبطان أسطول (Fleet Captain)' },
    highlightsTitle: 'أبرز طرق الاستبدال السريع',
    highlights: [
      { id: 'checkout', badge: '10 نقطة = ₪1', title: 'استخدام مباشر في /book', detail: 'بحد أدنى 250 نقطة (₪25) وحتى خصم ₪300 لرحلة فردية (30% ذروة / 50% خارج الذروة).' },
      { id: 'perks', badge: 'أعلى قيمة', title: 'ترقيات قمرة القيادة', detail: 'مقعد Jumpseat إضافي 450 نقطة (قيمة ₪90) · +30m خارج الذروة 900 نقطة (₪160) · Cold & Dark / IFR بـ 1,100 نقطة (₪200–₪250).' },
      { id: 'giftcard', badge: '2,200 نقطة → ₪200', title: 'بطاقة هدية لصديق قابلة للمشاركة', detail: 'بطاقة هدية رسمية لحجوزات SimDream — قابلة للمشاركة، بلا انتهاء، بطاقة 1 كل 30 يوماً.' },
    ],
    ctaBook: 'احجز رحلة وابدأ الجمع', ctaDashboard: 'افتح لوحة نادي الطاقم',
  },
  es: {
    ptsUnit: 'pts', pointsName: 'Puntos de Vuelo',
    checkoutValueHint: '≈ ₪{ils} en /book',
    flightVoucherCta: 'Bono de vuelo: {pts} → ₪{ils}',
    planVoucherCta: 'Bono de pack: {pts} → ₪{ils}',
    friendGiftCardCta: 'Tarjeta regalo amigo ₪200 ({pts})',
    eyebrow: 'Guía de Puntos',
    triggersTitle: 'Cómo acumular Puntos de Vuelo rápido',
    triggersLead: 'Empieza con 200 pts extra antes de despegar y sigue sumando en cada vuelo, pack Flight Track, cumpleaños y referido Wingman.',
    socialLinksLabel: 'Redes oficiales de SimDream',
    triggers: [
      { id: 'signup', reward: '+50 pts', title: 'Registro gratuito', detail: 'Impulso inmediato en el momento en que abres tu cuenta gratuita de Crew Club.' },
      { id: 'socials', reward: '+50 pts × 3 = +150 pts', title: 'Sigue a SimDream en redes', detail: 'Sigue Facebook, Instagram y TikTok para sumar +50 pts en cada canal.' },
      { id: 'single_flight', reward: '1 ₪ = 1 pt', title: 'Cada vuelo individual', detail: '60m ₪690 → 690 pts · 90m ₪850 → 850 pts. Sube a 1.25× (Primer Oficial) y 1.5× (Comandante+).' },
      { id: 'return_90d', reward: '2× Puntos', title: 'Impulso de regreso en 90 días', detail: 'Vuela de nuevo en 90 días para duplicar puntos: ¡un vuelo de 60m salta a 1,380 pts!' },
      { id: 'flight_track', reward: '1 ₪ = 1 pt', title: 'Planes Flight Track', detail: '5×60 (₪2,750) → 2,750 pts · 10×90 (₪5,950) → 5,950 pts — acelera tu rango de inmediato.' },
      { id: 'birthday_wingman', reward: '+150–600 pts + ₪100 tarjeta', title: 'Cumpleaños y Referido Wingman', detail: '+150 a +600 pts de cumpleaños según rango, más ₪50 para tu amigo y tarjeta regalo de ₪100 para ti.' },
    ],
    tableTitle: 'Qué desbloquean tus puntos',
    tableLead: 'Compara las recompensas entre los 4 rangos. Los bonos para Flight Track rinden hasta +45% más valor por punto.',
    tableAriaLabel: 'Comparación de puntos y bonos entre los 4 rangos Crew Club',
    colRank: 'Rango de tripulación', colQualifying: 'Puntos (24 meses)',
    colFlightVoucher: 'Bono de vuelo', colFlightVoucherSub: 'Reservas',
    colPlanVoucher: 'Bono Flight Track', bestValueBadge: 'Mejor valor +45%', colBirthday: 'Bono de cumpleaños',
    rankNames: { cadet: 'Cadete (Cadet)', first_officer: 'Primer Oficial (First Officer)', captain: 'Comandante (Captain)', fleet_captain: 'Comandante de Flota (Fleet Captain)' },
    highlightsTitle: 'Canjes rápidos destacados',
    highlights: [
      { id: 'checkout', badge: '10 pts = ₪1', title: 'Descuento directo en /book', detail: 'Mín. 250 pts (₪25), hasta ₪300 de descuento por vuelo (30% punta / 50% valle).' },
      { id: 'perks', badge: 'Mejor valor', title: 'Ventajas de cabina', detail: 'Jumpseat extra 450 pts (valor ₪90) · +30m valle 900 pts (₪160) · Cold & Dark / IFR 1,100 pts (₪200–₪250).' },
      { id: 'giftcard', badge: '2,200 pts → ₪200', title: 'Tarjeta regalo para amigo', detail: 'Tarjeta oficial SimDream solo para reservas — compartible, no caduca, 1 cada 30 días.' },
    ],
    ctaBook: 'Reservar vuelo y empezar a sumar', ctaDashboard: 'Abrir mi panel Crew Club',
  },
  de: {
    ptsUnit: 'Pkt.', pointsName: 'Flugpunkte',
    checkoutValueHint: '≈ ₪{ils} auf /book',
    flightVoucherCta: 'Flugvoucher: {pts} → ₪{ils}',
    planVoucherCta: 'Flugpaket-Voucher: {pts} → ₪{ils}',
    friendGiftCardCta: '₪200 Freunde-Geschenkkarte ({pts})',
    eyebrow: 'Punkte-Guide',
    triggersTitle: 'So sammeln Sie schnell Flugpunkte',
    triggersLead: 'Starten Sie schon vor dem ersten Start mit 200 Bonuspunkten und sammeln Sie bei jedem Flug, Flugpaket, Geburtstag und Wingman-Tipp.',
    socialLinksLabel: 'Offizielle SimDream-Kanäle',
    triggers: [
      { id: 'signup', reward: '+50 Pkt.', title: 'Kostenlose Anmeldung', detail: 'Sofortiger Startbonus, sobald Sie Ihr kostenloses Crew-Club-Konto eröffnen.' },
      { id: 'socials', reward: '+50 Pkt. × 3 = +150 Pkt.', title: 'SimDream auf Social Media folgen', detail: 'Folgen Sie Facebook, Instagram & TikTok für +50 Pkt. pro Kanal.' },
      { id: 'single_flight', reward: '1 ₪ = 1 Pkt.', title: 'Jeder Einzelflug', detail: '60m ₪690 → 690 Pkt. · 90m ₪850 → 850 Pkt. Steigt auf 1.25× (First Officer) & 1.5× (Captain+).' },
      { id: 'return_90d', reward: '2× Punkte', title: '90-Tage-Rückkehr-Boost', detail: 'Fliegen Sie innerhalb von 90 Tagen erneut für doppelte Punkte — 60m bringen direkt 1,380 Pkt.!' },
      { id: 'flight_track', reward: '1 ₪ = 1 Pkt.', title: 'Flight-Track-Pakete', detail: '5×60 (₪2,750) → 2,750 Pkt. · 10×90 (₪5,950) → 5,950 Pkt. — beschleunigt Ihren Rang sofort.' },
      { id: 'birthday_wingman', reward: '+150–600 Pkt. + ₪100 Karte', title: 'Geburtstag & Wingman-Empfehlung', detail: '+150 bis +600 Geburtstagspunkte nach Rang, plus ₪50 für Freunde & ₪100 Geschenkkarte für Sie.' },
    ],
    tableTitle: 'Was Ihre Punkte freischalten',
    tableLead: 'Vergleichen Sie alle 4 Crew-Ränge direkt nebeneinander. Flight-Track-Voucher bieten bis zu +45% mehr Wert pro Punkt.',
    tableAriaLabel: 'Vergleich von Crew-Club-Punkten und Vouchern über 4 Crew-Ränge',
    colRank: 'Crew-Rang', colQualifying: '24-Monate-Punkte',
    colFlightVoucher: 'Einzelflug-Voucher', colFlightVoucherSub: 'Buchungen',
    colPlanVoucher: 'Flight-Track-Voucher', bestValueBadge: 'Bester Wert +45%', colBirthday: 'Geburtstagsbonus',
    rankNames: { cadet: 'Cadet', first_officer: 'First Officer', captain: 'Captain', fleet_captain: 'Fleet Captain' },
    highlightsTitle: 'Schnelle Einlöse-Highlights',
    highlights: [
      { id: 'checkout', badge: '10 Pkt. = ₪1', title: 'Direkt im /book-Checkout', detail: 'Ab 250 Pkt. (₪25), bis zu ₪300 Rabatt pro Einzelflug (30% Peak / 50% Off-Peak).' },
      { id: 'perks', badge: 'Bester Wert', title: 'Cockpit-Upgrades', detail: 'Extra Jumpseat 450 Pkt. (₪90 Wert) · Off-Peak +30m 900 Pkt. (₪160) · Cold & Dark / IFR 1,100 Pkt. (₪200–₪250).' },
      { id: 'giftcard', badge: '2,200 Pkt. → ₪200', title: 'Freunde-Geschenkkarte', detail: 'Offizielle SimDream Buchungs-Geschenkkarte — übertragbar, kein Verfall, 1 pro 30 Tage.' },
    ],
    ctaBook: 'Flug buchen & Punkte sammeln', ctaDashboard: 'Mein Crew-Club-Dashboard öffnen',
  },
};

export function getPointsGuideCopy(language: SupportedLanguage): PointsGuideCopy {
  return POINTS_GUIDE_COPY[language] ?? POINTS_GUIDE_COPY.en;
}
