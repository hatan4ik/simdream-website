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
    ptsUnit: 'pts',
    checkoutValueHint: '≈ ₪{ils} at checkout',
    flightVoucherCta: 'Flight Voucher: {pts} → ₪{ils}',
    planVoucherCta: 'Flight Track Voucher: {pts} → ₪{ils}',
    friendGiftCardCta: 'Send ₪200 Friend Gift Card ({pts})',
    eyebrow: 'Points Guide',
    triggersTitle: 'How to Stack Flight Points Fast',
    triggersLead: 'Start with 200 bonus points before takeoff, then earn on every single flight, Flight Track, birthday, and Wingman referral.',
    socialLinksLabel: 'Follow SimDream official channels',
    triggers: [
      { id: 'signup', reward: '50 pts + Free Jumpseat', title: 'Free Sign-Up', detail: 'Instant 50 welcome points plus a free Extra Jumpseat (₪90 value) on your first ₪690+ flight.' },
      { id: 'socials', reward: '50 pts × 3 = 150 pts', title: 'Follow SimDream Socials', detail: 'Follow Facebook, Instagram, and TikTok to collect 50 pts on each channel.' },
      { id: 'single_flight', reward: '1 ₪ = 1 pt', title: 'Every Single Flight', detail: '60 min (₪690) earns 690 pts · 90 min (₪850) earns 850 pts. Scales to 1.25× (First Officer) and 1.5× (Captain+).' },
      { id: 'return_90d', reward: '2× Points', title: '90-Day Return Boost', detail: 'Fly again within 90 days for double points — a 60 min flight reaches 1,380 pts.' },
      { id: 'flight_track', reward: '1 ₪ = 1 pt', title: 'Flight Track Plans', detail: '5×60 (₪2,750) earns 2,750 pts · 10×90 (₪5,950) earns 5,950 pts — advances your Crew Rank immediately.' },
      { id: 'birthday_wingman', reward: '150–600 pts & ₪100 Card', title: 'Birthday & Wingman Referral', detail: '150 to 600 birthday pts by rank, plus ₪50 off for your friend and a ₪100 Gift Card for you.' },
    ],
    tableTitle: 'What Your Points Cover',
    tableLead: 'Voucher tiers unlock via 24-month qualifying points (0 / 1,500 / 3,500 / 6,000), while on-site rank perks also unlock via flight count or 5-/10-pack Flight Tracks. Flight Track vouchers deliver up to +54% higher value per point.',
    tableAriaLabel: 'Crew Club points and vouchers comparison across 4 Crew Ranks',
    colRank: 'Crew Rank', colQualifying: '24-Month Points',
    colFlightVoucher: 'Single Flight Voucher', colFlightVoucherSub: 'Bookings',
    colPlanVoucher: 'Flight Track Plan Voucher', bestValueBadge: 'Up to +54% value', colBirthday: 'Birthday Bonus',
    rankNames: { cadet: 'Cadet', first_officer: 'First Officer', captain: 'Captain', fleet_captain: 'Fleet Captain' },
    highlightsTitle: 'Quick Redemption Highlights',
    highlights: [
      { id: 'checkout', badge: '10 pts = ₪1', title: 'Direct Checkout', detail: 'Min 250 pts (₪25), up to ₪300 off any eligible single flight (30% peak / 50% off-peak).' },
      { id: 'perks', badge: 'Best Value', title: 'Cockpit Perks', detail: 'Extra Jumpseat 450 pts (₪90 value) · Off-Peak +30 min 900 pts (₪160) · Cold & Dark / IFR 1,100 pts (₪200–₪250).' },
      { id: 'giftcard', badge: '2,200 pts → ₪200', title: 'Shareable Friend Gift Card', detail: 'Official SimDream Bookings Gift Card — shareable, never expires, 1 per 30 days.' },
    ],
    ctaBook: 'Book a Flight & Start Earning', ctaDashboard: 'Open Flight Deck',
  },
  he: {
    ptsUnit: 'נק׳',
    checkoutValueHint: '≈ ₪{ils} בהזמנה ישירה',
    flightVoucherCta: 'שובר טיסה: {pts} → ₪{ils}',
    planVoucherCta: 'שובר מסלול טיסה: {pts} → ₪{ils}',
    friendGiftCardCta: 'כרטיס מתנה לחבר ב-₪200 ({pts})',
    eyebrow: 'מדריך הנקודות',
    triggersTitle: 'איך צוברים נקודות טיסה מהר',
    triggersLead: 'מתחילים עם 200 נק׳ בונוס עוד לפני ההמראה הראשונה, וממשיכים לצבור בכל טיסה בודדת, מסלול טיסה, יום הולדת והפניית Wingman.',
    socialLinksLabel: 'הרשתות הרשמיות של SimDream',
    triggers: [
      { id: 'signup', reward: '50 נק׳ + מושב משקיף', title: 'הרשמה בחינם', detail: '50 נק׳ מתנה מיידית ומושב משקיף נוסף חינם (שווי ₪90) בטיסה הראשונה בתשלום מ-₪690.' },
      { id: 'socials', reward: '50 נק׳ × 3 = 150 נק׳', title: 'מעקב ברשתות החברתיות', detail: 'עוקבים ב-Facebook, ב-Instagram וב-TikTok וצוברים 50 נק׳ בכל ערוץ.' },
      { id: 'single_flight', reward: '1 ₪ = 1 נק׳', title: 'כל טיסה בודדת', detail: '60 דק׳ (₪690) מעניקה 690 נק׳ · 90 דק׳ (₪850) מעניקה 850 נק׳. עולה ל-1.25× (קצין ראשון) ול-1.5× (קברניט ומעלה).' },
      { id: 'return_90d', reward: '2× נקודות', title: 'בונוס חזרה תוך 90 יום', detail: 'טסים שוב תוך 90 יום ומכפילים נקודות — טיסת 60 דק׳ מזנקת ל-1,380 נק׳.' },
      { id: 'flight_track', reward: '1 ₪ = 1 נק׳', title: 'מסלולי טיסה', detail: 'מסלול 5×60 (₪2,750) מעניק 2,750 נק׳ · מסלול 10×90 (₪5,950) מעניק 5,950 נק׳ ומקדם אתכם בדרגה מיד.' },
      { id: 'birthday_wingman', reward: '150–600 נק׳ וכרטיס ₪100', title: 'יום הולדת והפניית Wingman', detail: '150 עד 600 נק׳ ליום הולדת לפי דרגה, ועוד ₪50 הנחה לחבר וכרטיס מתנה של ₪100 לכם.' },
    ],
    tableTitle: 'מה הנקודות שלכם פותחות',
    tableLead: 'מדרגות השוברים נפתחות לפי נקודות מזכות ב-24 חודשים (0 / 1,500 / 3,500 / 6,000), בעוד הטבות הדרגה באתר נפתחות גם לפי מספר טיסות או מסלול 5 או 10 טיסות. שוברי מסלול טיסה מעניקים עד +54% יותר ערך לנקודה.',
    tableAriaLabel: 'טבלת השוואת נקודות ושוברים בין 4 דרגות מועדון הצוות',
    colRank: 'דרגת צוות', colQualifying: 'נקודות ב-24 חודשים',
    colFlightVoucher: 'שובר טיסה בודדת', colFlightVoucherSub: 'הזמנות טיסה',
    colPlanVoucher: 'שובר מסלול טיסה', bestValueBadge: 'עד +54% ערך לנקודה', colBirthday: 'בונוס יום הולדת',
    rankNames: { cadet: 'צוער (Cadet)', first_officer: 'קצין ראשון (First Officer)', captain: 'קברניט (Captain)', fleet_captain: 'קברניט צי (Fleet Captain)' },
    highlightsTitle: 'אפשרויות מימוש מהירות',
    highlights: [
      { id: 'checkout', badge: '10 נק׳ = ₪1', title: 'מימוש ישיר בהזמנה', detail: 'מינימום 250 נק׳ (₪25), עד ₪300 הנחה לטיסה בודדת (30% שיא / 50% שעות היום).' },
      { id: 'perks', badge: 'שווי מרבי', title: 'שדרוגי קוקפיט', detail: 'מושב משקיף נוסף 450 נק׳ (שווי ₪90) · 30 דק׳ נוספות בשעות היום 900 נק׳ (₪160) · Cold & Dark / IFR ב-1,100 נק׳ (₪200–₪250).' },
      { id: 'giftcard', badge: '2,200 נק׳ → ₪200', title: 'כרטיס מתנה לחבר לשיתוף', detail: 'כרטיס מתנה רשמי להזמנת טיסה בלבד — ניתן להעברה, ללא תפוגה, 1 בכל 30 יום.' },
    ],
    ctaBook: 'הזמינו טיסה והתחילו לצבור', ctaDashboard: 'תא הטייס האישי',
  },
  ru: {
    ptsUnit: 'б.',
    checkoutValueHint: '≈ ₪{ils} при бронировании',
    flightVoucherCta: 'Ваучер на полёт: {pts} → ₪{ils}',
    planVoucherCta: 'Ваучер на абонемент: {pts} → ₪{ils}',
    friendGiftCardCta: 'Карта другу на ₪200 ({pts})',
    eyebrow: 'Гид по баллам',
    triggersTitle: 'Как быстро накопить баллы полёта',
    triggersLead: 'Получите 200 стартовых баллов ещё до первого взлёта, а затем копите баллы за каждый полёт, абонемент, день рождения и друзей.',
    socialLinksLabel: 'Официальные соцсети SimDream',
    triggers: [
      { id: 'signup', reward: '50 б. + кресло', title: 'Бесплатная регистрация', detail: 'Сразу 50 приветственных баллов и бесплатное доп. кресло в кабине (ценность ₪90) на первый полёт от ₪690.' },
      { id: 'socials', reward: '50 б. × 3 = 150 б.', title: 'Подписка на соцсети SimDream', detail: 'Подпишитесь на Facebook, Instagram и TikTok и получите по 50 б. за каждый канал.' },
      { id: 'single_flight', reward: '1 ₪ = 1 б.', title: 'Каждый разовый полёт', detail: '60 мин (₪690) приносит 690 б. · 90 мин (₪850) — 850 б. Растёт до 1.25× (Второй пилот) и 1.5× (Командир и выше).' },
      { id: 'return_90d', reward: '2× баллов', title: 'Бонус за возврат в течение 90 дней', detail: 'Повторите полёт за 90 дней и удвойте баллы — полёт 60 мин приносит сразу 1 380 б.' },
      { id: 'flight_track', reward: '1 ₪ = 1 б.', title: 'Абонементы на полёты', detail: '5×60 (₪2 750) приносит 2 750 б. · 10×90 (₪5 950) — 5 950 б. и сразу повышает ваш ранг.' },
      { id: 'birthday_wingman', reward: '150–600 б. и карта ₪100', title: 'День рождения и Wingman', detail: 'От 150 до 600 б. ко дню рождения по рангу, плюс скидка ₪50 другу и подарочная карта на ₪100 вам.' },
    ],
    tableTitle: 'Что открывают ваши баллы',
    tableLead: 'Уровни ваучеров открываются по квалификационным баллам за 24 месяца (0 / 1 500 / 3 500 / 6 000), а привилегии ранга в клубе также доступны по числу полётов или абонементу на 5 или 10 полётов. Ваучеры на абонементы дают до +54% больше выгоды за балл.',
    tableAriaLabel: 'Сравнение баллов и ваучеров по 4 рангам Клуба пилотов',
    colRank: 'Ранг пилота', colQualifying: 'Баллы за 24 мес.',
    colFlightVoucher: 'Ваучер на полёт', colFlightVoucherSub: 'Бронирования',
    colPlanVoucher: 'Ваучер на абонемент', bestValueBadge: 'До +54% выгоды', colBirthday: 'Бонус в день рождения',
    rankNames: { cadet: 'Кадет (Cadet)', first_officer: 'Второй пилот (First Officer)', captain: 'Командир (Captain)', fleet_captain: 'Командир флота (Fleet Captain)' },
    highlightsTitle: 'Быстрые способы списания',
    highlights: [
      { id: 'checkout', badge: '10 б. = ₪1', title: 'Скидка при бронировании', detail: 'От 250 б. (₪25), до ₪300 скидки на разовый полёт (30% в пик / 50% днём).' },
      { id: 'perks', badge: 'Макс. выгода', title: 'Апгрейды в кабине', detail: 'Доп. кресло в кабине 450 б. (ценность ₪90) · +30 мин днём 900 б. (₪160) · Cold & Dark / IFR 1 100 б. (₪200–₪250).' },
      { id: 'giftcard', badge: '2 200 б. → ₪200', title: 'Подарочная карта другу', detail: 'Официальная карта SimDream на бронирования — можно передать, без срока, 1 раз в 30 дней.' },
    ],
    ctaBook: 'Забронировать полёт и копить', ctaDashboard: 'Открыть личный кабинет',
  },
  fr: {
    ptsUnit: 'pts',
    checkoutValueHint: '≈ ₪{ils} à la réservation',
    flightVoucherCta: 'Bon de vol : {pts} → ₪{ils}',
    planVoucherCta: 'Bon parcours : {pts} → ₪{ils}',
    friendGiftCardCta: 'Carte cadeau proche ₪200 ({pts})',
    eyebrow: 'Guide des Points',
    triggersTitle: 'Comment cumuler des Flight Points vite',
    triggersLead: 'Démarrez avec 200 Flight Points bonus avant même votre premier décollage, puis cumulez sur chaque vol, parcours de vol, anniversaire et parrainage.',
    socialLinksLabel: 'Réseaux officiels SimDream',
    triggers: [
      { id: 'signup', reward: '50 pts + Jumpseat', title: 'Inscription gratuite', detail: '50 Flight Points de bienvenue immédiats et un siège observateur offert (valeur ₪90) sur votre premier vol dès ₪690.' },
      { id: 'socials', reward: '50 pts × 3 = 150 pts', title: 'Suivre SimDream sur les réseaux', detail: 'Abonnez-vous sur Facebook, Instagram et TikTok pour cumuler 50 pts par réseau.' },
      { id: 'single_flight', reward: '1 ₪ = 1 pt', title: 'Chaque vol à l’unité', detail: '60 min (₪690) rapporte 690 pts · 90 min (₪850) rapporte 850 pts. Passe à 1.25× (Copilote) et 1.5× (Commandant et plus).' },
      { id: 'return_90d', reward: '2× Flight Points', title: 'Bonus retour sous 90 jours', detail: 'Volez à nouveau sous 90 jours pour doubler vos points — un vol de 60 min rapporte 1 380 pts.' },
      { id: 'flight_track', reward: '1 ₪ = 1 pt', title: 'Parcours de vol', detail: '5×60 (₪2 750) rapporte 2 750 pts · 10×90 (₪5 950) rapporte 5 950 pts et accélère immédiatement votre rang.' },
      { id: 'birthday_wingman', reward: '150–600 pts et carte ₪100', title: 'Anniversaire & Parrainage Wingman', detail: '150 à 600 pts d’anniversaire selon le rang, plus ₪50 pour votre proche et une carte cadeau de ₪100 pour vous.' },
    ],
    tableTitle: 'Ce que vos points débloquent',
    tableLead: 'Les paliers de bons se débloquent via les points qualifiants sur 24 mois (0 / 1 500 / 3 500 / 6 000), tandis que les avantages de rang sur place se débloquent aussi par nombre de vols ou via un parcours de 5 ou 10 vols. Les bons parcours offrent jusqu’à +54 % de valeur en plus par point.',
    tableAriaLabel: 'Comparatif des points et bons selon les 4 rangs Crew Club',
    colRank: 'Rang d’équipage', colQualifying: 'Points sur 24 mois',
    colFlightVoucher: 'Bon vol à l’unité', colFlightVoucherSub: 'Réservations',
    colPlanVoucher: 'Bon parcours de vol', bestValueBadge: 'Jusqu’à +54 % de valeur', colBirthday: 'Bonus anniversaire',
    rankNames: { cadet: 'Cadet', first_officer: 'Copilote (First Officer)', captain: 'Commandant (Captain)', fleet_captain: 'Commandant de flotte (Fleet Captain)' },
    highlightsTitle: 'Options d’échange rapides',
    highlights: [
      { id: 'checkout', badge: '10 pts = ₪1', title: 'À la réservation', detail: 'Min. 250 pts (₪25), jusqu’à ₪300 de remise sur un vol (30 % pointe / 50 % heures creuses).' },
      { id: 'perks', badge: 'Meilleure valeur', title: 'Avantages Cockpit', detail: 'Siège observateur 450 pts (valeur ₪90) · +30 min heures creuses 900 pts (₪160) · Cold & Dark / IFR 1 100 pts (₪200–₪250).' },
      { id: 'giftcard', badge: '2 200 pts → ₪200', title: 'Carte cadeau pour un proche', detail: 'Carte cadeau officielle SimDream (réservations) — partageable, sans expiration, 1 tous les 30 jours.' },
    ],
    ctaBook: 'Réserver un vol et cumuler', ctaDashboard: 'Ouvrir le Flight Deck',
  },
  ar: {
    ptsUnit: 'نقطة',
    checkoutValueHint: '≈ ₪{ils} عند الحجز',
    flightVoucherCta: 'قسيمة رحلة: {pts} → ₪{ils}',
    planVoucherCta: 'قسيمة مسار: {pts} → ₪{ils}',
    friendGiftCardCta: 'بطاقة هدية لصديق ₪200 ({pts})',
    eyebrow: 'دليل النقاط',
    triggersTitle: 'كيف تجمع نقاط الطيران بسرعة',
    triggersLead: 'ابدأ بـ 200 نقطة مكافأة قبل إقلاعك الأول، ثم واصل الجمع في كل رحلة فردية ومسار طيران وعيد ميلاد ودعوة صديق.',
    socialLinksLabel: 'حسابات SimDream الرسمية',
    triggers: [
      { id: 'signup', reward: '50 نقطة + مقعد مراقب', title: 'تسجيل مجاني', detail: '50 نقطة ترحيبية فورية ومقعد مراقب إضافي مجاني (بقيمة ₪90) في أول رحلة مدفوعة بقيمة ₪690 فأكثر.' },
      { id: 'socials', reward: '50 نقطة × 3 = 150 نقطة', title: 'متابعة حسابات SimDream', detail: 'تابعنا على Facebook وInstagram وTikTok لتجمع 50 نقطة لكل منصة.' },
      { id: 'single_flight', reward: '1 ₪ = 1 نقطة', title: 'كل رحلة فردية', detail: '60 دقيقة (₪690) تمنح 690 نقطة · 90 دقيقة (₪850) تمنح 850 نقطة. ترتفع إلى 1.25× (ضابط أول) و1.5× (قبطان فأعلى).' },
      { id: 'return_90d', reward: '2× نقاط', title: 'مضاعفة العودة خلال 90 يوماً', detail: 'احجز رحلة ثانية خلال 90 يوماً لمضاعفة النقاط — رحلة 60 دقيقة تمنحك 1,380 نقطة.' },
      { id: 'flight_track', reward: '1 ₪ = 1 نقطة', title: 'باقات مسار الطيران', detail: 'مسار 5×60 (₪2,750) يمنح 2,750 نقطة · مسار 10×90 (₪5,950) يمنح 5,950 نقطة ويرفع رتبتك فوراً.' },
      { id: 'birthday_wingman', reward: '150–600 نقطة وبطاقة ₪100', title: 'عيد الميلاد ودعوة Wingman', detail: '150 إلى 600 نقطة لعيد ميلادك حسب الرتبة، إضافة إلى خصم ₪50 لصديقك وبطاقة هدية ₪100 لك.' },
    ],
    tableTitle: 'ما تفتحه لك نقاطك',
    tableLead: 'تُفتح فئات القسائم عبر النقاط المؤهِّلة خلال 24 شهراً (0 / 1,500 / 3,500 / 6,000)، كما تُفتح مزايا الرتب في المقر عبر عدد الرحلات أو مسار 5 أو 10 رحلات. قسائم مسارات الطيران تمنحك قيمة أعلى حتى +54% لكل نقطة.',
    tableAriaLabel: 'مقارنة نقاط وقسائم نادي الطاقم عبر 4 رتب',
    colRank: 'رتبة الطاقم', colQualifying: 'نقاط خلال 24 شهراً',
    colFlightVoucher: 'قسيمة رحلة فردية', colFlightVoucherSub: 'حجوزات الطيران',
    colPlanVoucher: 'قسيمة مسار الطيران', bestValueBadge: 'حتى +54% قيمة إضافية', colBirthday: 'مكافأة عيد الميلاد',
    rankNames: { cadet: 'طالب طيران (Cadet)', first_officer: 'ضابط أول (First Officer)', captain: 'قبطان (Captain)', fleet_captain: 'قبطان أسطول (Fleet Captain)' },
    highlightsTitle: 'أبرز طرق الاستبدال السريع',
    highlights: [
      { id: 'checkout', badge: '10 نقاط = ₪1', title: 'خصم مباشر عند الحجز', detail: 'بحد أدنى 250 نقطة (₪25) وحتى خصم ₪300 لرحلة فردية (30% ذروة / 50% خارج الذروة).' },
      { id: 'perks', badge: 'أعلى قيمة', title: 'ترقيات قمرة القيادة', detail: 'مقعد مراقب إضافي 450 نقطة (قيمة ₪90) · +30 دقيقة نهاراً 900 نقطة (₪160) · Cold & Dark / IFR بـ 1,100 نقطة (₪200–₪250).' },
      { id: 'giftcard', badge: '2,200 نقطة → ₪200', title: 'بطاقة هدية لصديق قابلة للمشاركة', detail: 'بطاقة هدية رسمية لحجوزات SimDream — قابلة للمشاركة، بلا انتهاء، بطاقة 1 كل 30 يوماً.' },
    ],
    ctaBook: 'احجز رحلة وابدأ الجمع', ctaDashboard: 'افتح قمرة الأعضاء',
  },
  es: {
    ptsUnit: 'pts',
    checkoutValueHint: '≈ ₪{ils} al reservar',
    flightVoucherCta: 'Bono de vuelo: {pts} → ₪{ils}',
    planVoucherCta: 'Bono de recorrido: {pts} → ₪{ils}',
    friendGiftCardCta: 'Tarjeta regalo amigo ₪200 ({pts})',
    eyebrow: 'Guía de Puntos',
    triggersTitle: 'Cómo acumular Puntos de Vuelo rápido',
    triggersLead: 'Empieza con 200 pts extra antes de despegar y sigue sumando en cada vuelo, recorrido de vuelo, cumpleaños y referido Wingman.',
    socialLinksLabel: 'Redes oficiales de SimDream',
    triggers: [
      { id: 'signup', reward: '50 pts + Jumpseat', title: 'Registro gratuito', detail: '50 puntos de bienvenida al instante y un asiento de observador extra gratis (valor ₪90) en tu primer vuelo desde ₪690.' },
      { id: 'socials', reward: '50 pts × 3 = 150 pts', title: 'Sigue a SimDream en redes', detail: 'Sigue Facebook, Instagram y TikTok para sumar 50 pts en cada canal.' },
      { id: 'single_flight', reward: '1 ₪ = 1 pt', title: 'Cada vuelo individual', detail: '60 min (₪690) suma 690 pts · 90 min (₪850) suma 850 pts. Sube a 1.25× (Primer Oficial) y 1.5× (Comandante y superior).' },
      { id: 'return_90d', reward: '2× Puntos', title: 'Impulso de regreso en 90 días', detail: 'Vuela de nuevo en 90 días para duplicar puntos: un vuelo de 60 min suma 1,380 pts.' },
      { id: 'flight_track', reward: '1 ₪ = 1 pt', title: 'Recorridos de vuelo', detail: '5×60 (₪2,750) suma 2,750 pts · 10×90 (₪5,950) suma 5,950 pts y acelera tu rango de inmediato.' },
      { id: 'birthday_wingman', reward: '150–600 pts y tarjeta ₪100', title: 'Cumpleaños y Referido Wingman', detail: '150 a 600 pts de cumpleaños según rango, más ₪50 para tu amigo y tarjeta regalo de ₪100 para ti.' },
    ],
    tableTitle: 'Qué desbloquean tus puntos',
    tableLead: 'Los niveles de bonos se desbloquean por puntos calificables en 24 meses (0 / 1,500 / 3,500 / 6,000), mientras que las ventajas presenciales de rango también se activan por número de vuelos o recorridos de 5 o 10 sesiones. Los bonos de recorrido ofrecen hasta +54% más valor por punto.',
    tableAriaLabel: 'Comparación de puntos y bonos entre los 4 rangos Crew Club',
    colRank: 'Rango de tripulación', colQualifying: 'Puntos (24 meses)',
    colFlightVoucher: 'Bono de vuelo', colFlightVoucherSub: 'Reservas',
    colPlanVoucher: 'Bono de recorrido', bestValueBadge: 'Hasta +54% más valor', colBirthday: 'Bono de cumpleaños',
    rankNames: { cadet: 'Cadete (Cadet)', first_officer: 'Primer Oficial (First Officer)', captain: 'Comandante (Captain)', fleet_captain: 'Comandante de Flota (Fleet Captain)' },
    highlightsTitle: 'Canjes rápidos destacados',
    highlights: [
      { id: 'checkout', badge: '10 pts = ₪1', title: 'Descuento directo al reservar', detail: 'Mín. 250 pts (₪25), hasta ₪300 de descuento por vuelo (30% punta / 50% valle).' },
      { id: 'perks', badge: 'Mejor valor', title: 'Ventajas de cabina', detail: 'Asiento de observador extra 450 pts (valor ₪90) · +30 min valle 900 pts (₪160) · Cold & Dark / IFR 1,100 pts (₪200–₪250).' },
      { id: 'giftcard', badge: '2,200 pts → ₪200', title: 'Tarjeta regalo para amigo', detail: 'Tarjeta oficial SimDream solo para reservas — compartible, no caduca, 1 cada 30 días.' },
    ],
    ctaBook: 'Reservar vuelo y empezar a sumar', ctaDashboard: 'Abrir Flight Deck',
  },
  de: {
    ptsUnit: 'Pkt.',
    checkoutValueHint: '≈ ₪{ils} beim Buchen',
    flightVoucherCta: 'Flugvoucher: {pts} → ₪{ils}',
    planVoucherCta: 'Flugpaket-Voucher: {pts} → ₪{ils}',
    friendGiftCardCta: '₪200 Freunde-Geschenkkarte ({pts})',
    eyebrow: 'Punkte-Guide',
    triggersTitle: 'So sammeln Sie schnell Flugpunkte',
    triggersLead: 'Starten Sie schon vor dem ersten Start mit 200 Bonuspunkten und sammeln Sie bei jedem Flug, Flugpaket, Geburtstag und Wingman-Tipp.',
    socialLinksLabel: 'Offizielle SimDream-Kanäle',
    triggers: [
      { id: 'signup', reward: '50 Pkt. + Jumpseat', title: 'Kostenlose Anmeldung', detail: 'Sofort 50 Willkommenspunkte und ein kostenloser zusätzlicher Cockpit-Jumpseat (Wert ₪90) bei Ihrem ersten Flug ab ₪690.' },
      { id: 'socials', reward: '50 Pkt. × 3 = 150 Pkt.', title: 'SimDream auf Social Media folgen', detail: 'Folgen Sie Facebook, Instagram und TikTok für je 50 Pkt. pro Kanal.' },
      { id: 'single_flight', reward: '1 ₪ = 1 Pkt.', title: 'Jeder Einzelflug', detail: '60 Min. (₪690) bringt 690 Pkt. · 90 Min. (₪850) bringt 850 Pkt. Steigt auf 1.25× (First Officer) und 1.5× (Captain und höher).' },
      { id: 'return_90d', reward: '2× Punkte', title: '90-Tage-Rückkehr-Boost', detail: 'Fliegen Sie innerhalb von 90 Tagen erneut für doppelte Punkte — ein 60-Min.-Flug bringt direkt 1,380 Pkt.' },
      { id: 'flight_track', reward: '1 ₪ = 1 Pkt.', title: 'Flight-Track-Pakete', detail: '5×60 (₪2,750) bringt 2,750 Pkt. · 10×90 (₪5,950) bringt 5,950 Pkt. und hebt Ihren Rang sofort.' },
      { id: 'birthday_wingman', reward: '150–600 Pkt. & ₪100 Karte', title: 'Geburtstag & Wingman-Empfehlung', detail: '150 bis 600 Geburtstagspunkte nach Rang, dazu ₪50 für Freunde und eine ₪100 Geschenkkarte für Sie.' },
    ],
    tableTitle: 'Was Ihre Punkte freischalten',
    tableLead: 'Voucher-Stufen werden über qualifizierende Punkte in 24 Monaten freigeschaltet (0 / 1,500 / 3,500 / 6,000), während Rangvorteile vor Ort auch über die Fluganzahl oder 5er-/10er-Flugpakete erreicht werden. Flight-Track-Voucher bieten bis zu +54% mehr Wert pro Punkt.',
    tableAriaLabel: 'Vergleich von Crew-Club-Punkten und Vouchern über 4 Crew-Ränge',
    colRank: 'Crew-Rang', colQualifying: '24-Monate-Punkte',
    colFlightVoucher: 'Einzelflug-Voucher', colFlightVoucherSub: 'Buchungen',
    colPlanVoucher: 'Flight-Track-Voucher', bestValueBadge: 'Bis zu +54% mehr Wert', colBirthday: 'Geburtstagsbonus',
    rankNames: { cadet: 'Cadet', first_officer: 'First Officer', captain: 'Captain', fleet_captain: 'Fleet Captain' },
    highlightsTitle: 'Schnelle Einlöse-Highlights',
    highlights: [
      { id: 'checkout', badge: '10 Pkt. = ₪1', title: 'Direkt beim Buchen', detail: 'Ab 250 Pkt. (₪25), bis zu ₪300 Rabatt pro Einzelflug (30% Peak / 50% Off-Peak).' },
      { id: 'perks', badge: 'Bester Wert', title: 'Cockpit-Upgrades', detail: 'Extra Jumpseat 450 Pkt. (₪90 Wert) · Off-Peak +30 Min. 900 Pkt. (₪160) · Cold & Dark / IFR 1,100 Pkt. (₪200–₪250).' },
      { id: 'giftcard', badge: '2,200 Pkt. → ₪200', title: 'Freunde-Geschenkkarte', detail: 'Offizielle SimDream Buchungs-Geschenkkarte — übertragbar, kein Verfall, 1 pro 30 Tage.' },
    ],
    ctaBook: 'Flug buchen & Punkte sammeln', ctaDashboard: 'Flight Deck öffnen',
  },
};

export function getPointsGuideCopy(language: SupportedLanguage): PointsGuideCopy {
  return POINTS_GUIDE_COPY[language] ?? POINTS_GUIDE_COPY.en;
}
