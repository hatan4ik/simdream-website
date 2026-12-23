import type { LocalizedRecord, SupportedLanguage } from '@/lib/i18n/languages';

export type SaluteHeroesGroupId =
  | 'idf'
  | 'police'
  | 'fire'
  | 'mda'
  | 'zaka'
  | 'prison'
  | 'rapid_response';

interface SaluteHeroesGroup {
  id: SaluteHeroesGroupId;
  label: string;
}

export interface SaluteHeroesCopy {
  /** Uses `{percent}` from registry. */
  badge: string;
  /** Uses `{percent}` from registry. */
  title: string;
  /** Uses `{percent}`, `{minutes}`, `{price}` from registry. */
  body: string;
  closing: string;
  groupsHeading: string;
  groups: readonly SaluteHeroesGroup[];
  codeLabel: string;
  copyCodeCta: string;
  copiedLabel: string;
  /** Uses `{minutes}` from registry. */
  bookCta: string;
  /** Uses `{minutes}` from registry. */
  finePrint: string;
}

/**
 * 7-language copy for the Saluting Our Heroes (`BRAVO15`) promotion on `/offers`,
 * scoped strictly to the 90-minute Captains' Challenge (`pkg-ultimate-90`).
 * Every percentage, duration, and price is interpolated from `getSaluteHeroesOffer()`.
 */
export const SALUTE_HEROES_COPY: LocalizedRecord<SaluteHeroesCopy> = {
  he: {
    badge: 'מצדיעים לגיבורים שלנו • {percent}% הנחה',
    title: 'מצדיעים לגיבורים שלנו: {percent}% הנחה לכוחות הביטחון וההצלה',
    body: 'לכל מי שרץ אל האש, למי ששומר על הגבולות ולמי שנמצא שם ברגעים הקריטיים — זה הרגע שלכם לקחת נשימה ולהמריא. ב-SimDream אנו מצדיעים לכם ומעניקים {percent}% הנחה על חבילת ״אתגר קברניטים״ ({minutes} דקות, מחיר רגיל {price}) למשרתים ולמתנדבים בגופי הביטחון וההצלה:',
    closing: 'המסירות שלכם היא הכנפיים של כולנו. בואו להתנתק מהשגרה וליהנות מהתרגשות ואדרנלין טהור בקוקפיט.',
    groupsHeading: 'זכאים להטבה:',
    groups: [
      { id: 'idf', label: 'צה״ל ומערך המילואים' },
      { id: 'police', label: 'משטרת ישראל ומשמר הגבול (מג״ב)' },
      { id: 'fire', label: 'כבאות והצלה' },
      { id: 'mda', label: 'מד״א ואיחוד הצלה' },
      { id: 'zaka', label: 'ארגון זק״א וידידים' },
      { id: 'prison', label: 'שירות בתי הסוהר (שב״ס)' },
      { id: 'rapid_response', label: 'כיתות הכוננות והביטחון העירוני' },
    ],
    codeLabel: 'קוד קופון',
    copyCodeCta: 'העתקת קוד',
    copiedLabel: 'הועתק',
    bookCta: 'להזמנת אתגר קברניטים ({minutes} דק׳)',
    finePrint:
      'ההטבה חלה על חבילת אתגר קברניטים ({minutes} דקות) בלבד, מותנית בהצגת תעודה רלוונטית (חוגר, מילואים, שוטר, מתנדב או שירות לאומי) בעת ההגעה, ואינה ניתנת לשילוב עם הנחות או מבצעים אחרים.',
  },
  en: {
    badge: 'Saluting Our Heroes • {percent}% Off',
    title: '{percent}% off for Security & Rescue Forces',
    body: 'To those who run toward danger, protect our borders, and stand strong in critical moments — this is your moment to catch your breath and fly. At SimDream, we honor active-duty personnel, reservists, and volunteers with {percent}% off our {minutes}-minute Captains’ Challenge flight (regularly {price}). Eligible forces and organizations:',
    closing: 'Your dedication gives us wings. Step away from routine and take command of the Boeing 737 MAX flight deck.',
    groupsHeading: 'Eligible forces & volunteers:',
    groups: [
      { id: 'idf', label: 'IDF (Regular & Reserve)' },
      { id: 'police', label: 'Israel Police & Border Police (Magav)' },
      { id: 'fire', label: 'Fire & Rescue Services' },
      { id: 'mda', label: 'Magen David Adom (MDA) & United Hatzalah' },
      { id: 'zaka', label: 'ZAKA, Yedidim & National Service' },
      { id: 'prison', label: 'Israel Prison Service (Shabas)' },
      { id: 'rapid_response', label: 'Rapid Response Teams (Kitat Konenut) & Municipal Security' },
    ],
    codeLabel: 'Promo Code',
    copyCodeCta: 'Copy code',
    copiedLabel: 'Copied',
    bookCta: 'Book {minutes}-min Captains’ Challenge',
    finePrint:
      'Valid exclusively on the {minutes}-minute Captains’ Challenge flight. Present a valid service, reserve, volunteer, or National Service ID at check-in (otherwise the standard rate applies). Cannot be combined with other discounts or promotions.',
  },
  ru: {
    badge: 'Защитникам и спасателям • Скидка {percent}%',
    title: 'В знак благодарности — скидка {percent}% для сил безопасности и спасателей',
    body: 'Тем, кто первым идёт навстречу опасности, бережёт границы и приходит на помощь в критическую минуту, — пора перевести дыхание и подняться в небо. В знак благодарности SimDream дарит скидку {percent}% на полёт «Испытание командира» ({minutes} мин, обычная цена {price}) военнослужащим, резервистам, сотрудникам и волонтёрам:',
    closing: 'Ваша служба — наша опора и наши крылья. Оставьте заботы за дверью и займите кресло командира Boeing 737 MAX.',
    groupsHeading: 'На кого распространяется льгота:',
    groups: [
      { id: 'idf', label: 'ЦАХАЛ — срочная, контрактная служба и резерв' },
      { id: 'police', label: 'Полиция Израиля и пограничная полиция (МАГАВ)' },
      { id: 'fire', label: 'Пожарно-спасательная служба' },
      { id: 'mda', label: 'Маген Давид Адом (МАДА) и Ихуд Ацала' },
      { id: 'zaka', label: 'ЗАКА, «Едидим» и национальная служба (Шерут Леуми)' },
      { id: 'prison', label: 'Управление тюрем Израиля (ШАБАС)' },
      { id: 'rapid_response', label: 'Отряды быстрого реагирования (Китат Коненут) и муниципальная охрана' },
    ],
    codeLabel: 'Промокод',
    copyCodeCta: 'Скопировать код',
    copiedLabel: 'Скопировано',
    bookCta: 'Забронировать «Испытание командира» ({minutes} мин)',
    finePrint:
      'Скидка распространяется только на полёт «Испытание командира» ({minutes} мин) при предъявлении действующего удостоверения по прибытии (хогер, милуим, полиция, спасательные службы, Шерут Леуми или волонтёр). Без удостоверения действует обычная цена. Не суммируется с другими скидками, акциями, промокодами и полётными баллами.',
  },
  fr: {
    badge: 'Hommage à nos héros • {percent} % de réduction',
    title: '{percent} % offerts aux forces de sécurité et de secours',
    body: 'À celles et ceux qui courent vers le danger, protègent les frontières et répondent présent dans les moments critiques : c’est votre moment pour souffler et prendre les commandes. SimDream vous offre {percent} % de réduction sur la séance Défi des Commandants ({minutes} min, prix standard {price}) pour les membres actifs et bénévoles de :',
    closing: 'Votre engagement nous donne des ailes. Coupez avec le quotidien et profitez d’un moment d’adrénaline pure dans le cockpit du Boeing 737 MAX.',
    groupsHeading: 'Corps et bénévoles éligibles :',
    groups: [
      { id: 'idf', label: 'Tsahal (service actif et réserve)' },
      { id: 'police', label: 'Police d’Israël et Police aux frontières (Magav)' },
      { id: 'fire', label: 'Services d’incendie et de secours' },
      { id: 'mda', label: 'Magen David Adom (MDA) et United Hatzalah' },
      { id: 'zaka', label: 'ZAKA et Yedidim' },
      { id: 'prison', label: 'Service pénitentiaire israélien (Shabas)' },
      { id: 'rapid_response', label: 'Équipes d’intervention rapide (Kitat Konenut) et sécurité municipale' },
    ],
    codeLabel: 'Code promo',
    copyCodeCta: 'Copier le code',
    copiedLabel: 'Copié',
    bookCta: 'Réserver le Défi des Commandants ({minutes} min)',
    finePrint:
      'Offre valable uniquement sur la séance Défi des Commandants ({minutes} min) sur présentation d’une carte de service, réserve, bénévole ou service national à l’arrivée. Non cumulable avec d’autres remises ou promotions.',
  },
  ar: {
    badge: 'تحية لأبطالنا • خصم {percent}%',
    title: 'خصم {percent}% لقوات الأمن وفرق الإنقاذ والطوارئ',
    body: 'لكل من يقف في الصفوف الأمامية ويحمي الأرواح في اللحظات الحرجة — حان وقتكم لالتقاط الأنفاس والتحليق. في SimDream نحيّيكم ونمنحكم خصماً بنسبة {percent}% على رحلة تحدي القباطنة ({minutes} دقيقة، السعر الاعتيادي {price}) للخدمة الفعلية والمتطوعين في:',
    closing: 'تفانيكم يمنحنا الأجنحة. ابتعدوا عن الروتين واستمتعوا بتجربة قيادة حقيقية في قمرة Boeing 737 MAX.',
    groupsHeading: 'الجهات والمتطوعون المؤهلون:',
    groups: [
      { id: 'idf', label: 'جيش الدفاع (الخدمة النظامية والاحتياط)' },
      { id: 'police', label: 'شرطة إسرائيل وحرس الحدود (ماغاف)' },
      { id: 'fire', label: 'خدمات الإطفاء والإنقاذ' },
      { id: 'mda', label: 'نجمة داود الحمراء (MDA) وإيحود هتسلاه' },
      { id: 'zaka', label: 'منظمتا زاكا ويديديم' },
      { id: 'prison', label: 'مصلحة السجون (شاباس)' },
      { id: 'rapid_response', label: 'فرق الاستجابة السريعة والأمن البلدي' },
    ],
    codeLabel: 'رمز القسيمة',
    copyCodeCta: 'نسخ الرمز',
    copiedLabel: 'تم النسخ',
    bookCta: 'احجز تحدي القباطنة ({minutes} دقيقة)',
    finePrint:
      'يسري الخصم على رحلة تحدي القباطنة ({minutes} دقيقة) فقط عند إبراز بطاقة خدمة أو احتياط أو تطوع أو خدمة وطنية سارية عند الوصول. لا يجمع مع عروض أو خصومات أخرى.',
  },
  es: {
    badge: 'Homenaje a nuestros héroes • {percent}% de descuento',
    title: '{percent}% de descuento para fuerzas de seguridad y rescate',
    body: 'A quienes corren hacia el peligro, protegen las fronteras y responden en los momentos críticos: este es vuestro momento para tomar aire y volar. En SimDream os honramos con un {percent}% de descuento en la sesión Desafío de Comandantes ({minutes} min, precio habitual {price}) para personal en activo y voluntarios de:',
    closing: 'Vuestra entrega nos da alas. Desconecta de la rutina y disfruta de pura adrenalina al mando del Boeing 737 MAX.',
    groupsHeading: 'Cuerpos y voluntarios elegibles:',
    groups: [
      { id: 'idf', label: 'FDI (servicio activo y reserva)' },
      { id: 'police', label: 'Policía de Israel y Policía de Fronteras (Magav)' },
      { id: 'fire', label: 'Cuerpo de Bomberos y Rescate' },
      { id: 'mda', label: 'Magen David Adom (MDA) y United Hatzalah' },
      { id: 'zaka', label: 'ZAKA y Yedidim' },
      { id: 'prison', label: 'Servicio Penitenciario de Israel (Shabas)' },
      { id: 'rapid_response', label: 'Equipos de Respuesta Rápida (Kitat Konenut) y seguridad municipal' },
    ],
    codeLabel: 'Código promocional',
    copyCodeCta: 'Copiar código',
    copiedLabel: 'Copiado',
    bookCta: 'Reservar Desafío de Comandantes ({minutes} min)',
    finePrint:
      'Válido únicamente para la sesión Desafío de Comandantes ({minutes} min) presentando una acreditación vigente de servicio, reserva, voluntariado o servicio nacional al llegar. No acumulable con otros descuentos o promociones.',
  },
  de: {
    badge: 'Dank an unsere Helden • {percent}% Rabatt',
    title: '{percent}% Rabatt für Sicherheits- und Rettungskräfte',
    body: 'Für alle, die in kritischen Momenten vorangehen, Grenzen schützen und Leben retten — jetzt ist Ihr Moment zum Durchatmen und Abheben. Bei SimDream bedanken wir uns mit {percent}% Rabatt auf die Captains’ Challenge ({minutes} Min., regulär {price}) für Aktive und Freiwillige bei:',
    closing: 'Ihr Einsatz verleiht uns Flügel. Schalten Sie vom Alltag ab und übernehmen Sie das Steuer im Boeing 737 MAX Cockpit.',
    groupsHeading: 'Berechtigte Dienste und Freiwillige:',
    groups: [
      { id: 'idf', label: 'IDF (Wehrdienst und Reserve)' },
      { id: 'police', label: 'Israelische Polizei und Grenzpolizei (Magav)' },
      { id: 'fire', label: 'Feuerwehr und Rettungsdienst' },
      { id: 'mda', label: 'Magen David Adom (MDA) und United Hatzalah' },
      { id: 'zaka', label: 'ZAKA und Yedidim' },
      { id: 'prison', label: 'Israelischer Strafvollzugsdienst (Shabas)' },
      { id: 'rapid_response', label: 'Schnelleinsatzteams (Kitat Konenut) und kommunaler Sicherheitsdienst' },
    ],
    codeLabel: 'Gutscheincode',
    copyCodeCta: 'Code kopieren',
    copiedLabel: 'Kopiert',
    bookCta: 'Captains’ Challenge ({minutes} Min.) buchen',
    finePrint:
      'Gilt ausschließlich für die Captains’ Challenge ({minutes} Min.) bei Vorlage eines gültigen Dienst-, Reserve-, Freiwilligen- oder Nationaldienstausweises vor Ort. Nicht mit anderen Rabatten oder Aktionen kombinierbar.',
  },
};
