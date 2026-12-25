import type { WorldTour80NamespaceCopy } from './world-tour-80-meta';

export const WORLD_TOUR_80_COPY_SECONDARY: Readonly<Record<'fr' | 'ar', WorldTour80NamespaceCopy>> = {
  fr: {
    badge: 'EXPÉDITION PHARE DU CHEF PILOTE',
    title: 'Le Tour du monde en 80 jours — Boeing 737 MAX 8',
    subtitle:
      'Dix étapes réelles en Boeing 737 MAX 8 cap à l’est autour du globe. Choisissez la boucle nord classique de Phileas Fogg ou notre odyssée australe à travers l’Afrique, l’Océanie et l’Amérique du Sud.',
    telemetryAircraft: '737 MAX 8 · Autonomie 3,550 NM',
    telemetryLegs: '10 étapes · Cap à l’est',
    telemetryDateLine: 'Ligne de date 180° · +1 jour',
    legPrefix: 'Étape',
    nmUnit: 'NM',
    totalLabel: 'Boucle complète',
    tags: {
      'date-line': 'Ligne de date 180°',
      'etops-180': 'ETOPS-180',
      'short-field': 'SFP 1,323 m',
      'rnp-ar': 'Vallée RNP-AR',
      cat3: 'Autoland CAT III',
      classic: 'Étape phare',
    },
    hemispheres: {
      northern: {
        tabLabel: 'Hémisphère Nord · Classique Jules Verne',
        subtitle:
          'Suivez Phileas Fogg vers l’est de Londres Heathrow à Londres Heathrow — chaque étape respecte le rayon d’action réel du 737 MAX 8.',
        legs: [
          { routeName: 'Londres → Le Caire', brief: 'Départ d’Heathrow vers l’est au-dessus de l’Europe et de la Méditerranée jusqu’au delta du Nil.' },
          { routeName: 'Le Caire → Mumbai', brief: 'Croisière mer Rouge et mer d’Oman vers la mousson côtière et le trafic dense de Mumbai.' },
          { routeName: 'Mumbai → Calcutta', brief: 'Traversée du sous-continent indien jusqu’à la faible visibilité humide du fleuve Hooghly.' },
          { routeName: 'Calcutta → Hong Kong Kai Tak', brief: 'Finale sur la légendaire approche IGS 13 et son virage à droite de 47° devant le damier.' },
          { routeName: 'Hong Kong → Tokyo Haneda', brief: 'Mer de Chine orientale et arrivée crépusculaire sur la baie de Tokyo face au mont Fuji.' },
          { routeName: 'Tokyo → Honolulu', brief: 'Grande traversée Pacifique ETOPS-180 avec Midway en dégagement : franchissez 180° vers l’est et gagnez un jour.' },
          { routeName: 'Honolulu → San Francisco', brief: 'Survol du Golden Gate et approches parallèles serrées sur la baie de San Francisco.' },
          { routeName: 'San Francisco → New York JFK', brief: 'Vol transcontinental porté par le jet-stream jusqu’à la célèbre Parkway Visual 13L.' },
          { routeName: 'New York → Cork, Irlande', brief: 'Traversée Nord-Atlantique ETOPS-180 cap à l’est avec de forts vents arrière vers l’Irlande.' },
          { routeName: 'Cork → Londres Heathrow', brief: 'Dernier saut dans le brouillard londonien : concluez le pari par un autoland CAT III.' },
        ],
      },
      southern: {
        tabLabel: 'Hémisphère Sud · Afrique & Amérique du Sud',
        subtitle:
          'Boucle australe vers l’est via l’Afrique, les Quarantièmes rugissants, la Nouvelle-Zélande, le Pacifique Sud, la Patagonie, Rio et Sainte-Hélène.',
        homeBaseNote:
          'Option départ d’Israël : ouvrez ou clôturez votre carnet austral par une étape Tel Aviv (LLBG) → Nairobi (HKJK).',
        legs: [
          { routeName: 'Le Cap → Kilimandjaro', brief: 'Montée devant Table Mountain, survol des chutes Victoria et descente près des neiges du Kilimandjaro.' },
          { routeName: 'Kilimandjaro → Maurice', brief: 'Cap à l’est via Zanzibar et Madagascar vers une approche récifale sous les alizés.' },
          { routeName: 'Maurice → Perth', brief: 'Traversée phare ETOPS-180 de l’océan Indien austral poussée par les Quarantièmes rugissants.' },
          { routeName: 'Perth → Queenstown', brief: 'Outback australien, mer de Tasman et approche incurvée RNP-AR dans la vallée glaciaire néo-zélandaise.' },
          { routeName: 'Queenstown → Tahiti', brief: 'Franchissez la ligne de changement de date vers l’est en Polynésie et gagnez 24 heures.' },
          { routeName: 'Tahiti → Île de Pâques', brief: 'Briefing point de non-retour vers Mataveri, la piste commerciale la plus isolée de la planète.' },
          { routeName: 'Île de Pâques → Ushuaïa', brief: 'Arrivée en Amérique du Sud par 54°50′S dans le canal Beagle sous des vents catabatiques soutenus.' },
          { routeName: 'Ushuaïa → Rio de Janeiro', brief: 'Atterrissage sur les 1,323 m de Santos Dumont au pied du Pain de Sucre et du Christ Rédempteur.' },
          { routeName: 'Rio de Janeiro → Sainte-Hélène', brief: 'Départ lourd de Galeão à travers l’Atlantique Sud vers la falaise volcanique et son cisaillement réputé.' },
          { routeName: 'Sainte-Hélène → Le Cap', brief: 'Retour doré devant Robben Island et Table Mountain pour refermer la boucle australe.' },
        ],
      },
    },
    packagesTitle: 'Trois façons de voler le Tour du monde en 80 jours',
    packagesSubtitle:
      'Choisissez un parcours mondial dédié de 10 étapes, condensez les temps forts en une session de 120 minutes ou suivez cet itinéraire sur votre parcours existant.',
    dedicated60Badge: 'Tour dédié 10 étapes · 1 étape / visite',
    dedicated90Badge: 'Tour phare 10 étapes · 1–2 pilotes',
    dedicated90CoPilotNote: 'Partagez le siège du commandant à deux : ₪2,975 par pilote pour 15 heures de cockpit.',
    express120Badge: 'Express en 1 session · 120 min',
    express120Title: '80 Jours Express · Grande Odyssée (120 min)',
    express120Desc:
      'Peu de visites disponibles ? Enchaînez 4 à 5 étapes emblématiques en une seule session de 2 heures avec repositionnement instantané.',
    express120Cta: 'Réserver l’Express 120 min',
    startTourCta: 'Lancer le Tour du monde',
    existingTrackTitle: 'Vous suivez déjà un parcours de 5 ou 10 vols ?',
    existingTrackDesc:
      'Les deux hémisphères sont inclus sans supplément dans vos parcours 10×60 et 10×90 (1 étape par visite) ou à raison de 2 étapes condensées par visite sur 5×60 et 5×90.',
    fundraisingBadge: 'VOL SOLIDAIRE · RELAIS CARITATIF',
    fundraisingTitle: 'Transformez la route des 80 jours en campagne caritative',
    fundraisingSubtitle:
      'Associations, entreprises et communautés peuvent mobiliser leurs donateurs autour des 10 étapes et de défis météo en direct.',
    fundraisingFormats: [
      {
        title: 'Relais caritatif 10 étapes',
        tag: 'Mécènes & équipes d’entreprise',
        description:
          'Chaque entreprise ou donateur parraine une étape, la vole (ou l’offre) et figure sur la carte de progression mondiale.',
      },
      {
        title: 'Marathon simulateur en direct',
        tag: 'Live interactif 24 h / 48 h',
        description:
          'Nos commandants et invités enchaînent les 10 étapes en direct pendant que les dons déclenchent vents de travers et orages.',
      },
      {
        title: 'Offrir une étape solidaire',
        tag: 'Vétérans & jeunes dès 10 ans',
        description:
          'Les donateurs financent une étape commandant d’un jour pour des vétérans blessés ou des jeunes dès 10 ans avec 2 proches gratuits.',
      },
    ],
    fundraisingComplianceNote:
      'Pour les reçus fiscaux en Israël, chaque campagne s’associe directement à une association agréée (Article 46) afin que les dons lui soient versés directement. Les vols en simulateur sont pédagogiques et non médicaux.',
    fundraisingCta: 'Organiser une campagne solidaire',
    fundraisingContactPrefill:
      'Bonjour SimDream, nous souhaitons organiser une campagne caritative sur la route du Tour du monde en 80 jours (Relais 10 étapes / Marathon live / Offrir une étape). Merci de nous envoyer le dossier sponsors.',
  },
  ar: {
    badge: 'الرحلة الرائدة لكبير الطيارين',
    title: 'حول العالم في 80 يوماً — بوينغ 737 MAX 8',
    subtitle:
      'عشر مراحل حقيقية ضمن مدى بوينغ 737 MAX 8 شرقاً حول الكوكب. اختاروا المسار الشمالي الكلاسيكي أو جولة نصف الكرة الجنوبي عبر أفريقيا وأوقيانوسيا وأمريكا الجنوبية.',
    telemetryAircraft: '737 MAX 8 · مدى 3,550 NM',
    telemetryLegs: '10 مراحل · باتجاه الشرق',
    telemetryDateLine: 'خط التاريخ 180° · +1 يوم',
    legPrefix: 'المرحلة',
    nmUnit: 'NM',
    totalLabel: 'إجمالي المسار',
    tags: {
      'date-line': 'خط التاريخ 180°',
      'etops-180': 'ETOPS-180',
      'short-field': 'مدرج قصير 1,323 م',
      'rnp-ar': 'وادي RNP-AR',
      cat3: 'هبوط آلي CAT III',
      classic: 'مرحلة مميزة',
    },
    hemispheres: {
      northern: {
        tabLabel: 'نصف الكرة الشمالي · كلاسيكية جول فيرن',
        subtitle:
          'اتبعوا خطى فيلياس فوغ شرقاً من لندن هيثرو والعودة إليها — كل مرحلة ضمن المدى الفعلي لطائرة 737 MAX 8.',
        legs: [
          { routeName: 'لندن ← القاهرة', brief: 'إقلاع شرقاً من هيثرو فوق أوروبا والبحر المتوسط نحو دلتا النيل وأهرامات الجيزة.' },
          { routeName: 'القاهرة ← مومباي', brief: 'عبور البحر الأحمر وبحر العرب نحو سحب الرياح الموسمية وحركة مومباي الكثيفة.' },
          { routeName: 'مومباي ← كولكاتا', brief: 'رحلة عبر شبه القارة الهندية نحو رطوبة نهر هوغلي وانخفاض مدى الرؤية.' },
          { routeName: 'كولكاتا ← هونغ كونغ كاي تاك', brief: 'اختتام الرحلة بالاقتراب الأسطوري IGS 13 والانعطاف الحاد 47 درجة أمام اللوحة المربعة.' },
          { routeName: 'هونغ كونغ ← طوكيو هانيدا', brief: 'عبور بحر الصين الشرقي نحو اقتراب مسائي فوق خليج طوكيو قرب جبل فوجي.' },
          { routeName: 'طوكيو ← هونولولو', brief: 'مرحلة ETOPS-180 عبر الهادئ مع مطار ميدواي البديل: عبور خط التاريخ 180° شرقاً وكسب يوم كامل.' },
          { routeName: 'هونولولو ← سان فرانسيسكو', brief: 'تحليق قرب جسر البوابة الذهبية واقتراب ساحلي متوازٍ إلى مطار سان فرانسيسكو.' },
          { routeName: 'سان فرانسيسكو ← نيويورك JFK', brief: 'عبور القارة الأمريكية مع التيار النفاث نحو الاقتراب البصري الشهير للمدرج 13L.' },
          { routeName: 'نيويورك ← كورك، أيرلندا', brief: 'عبور شمال الأطلسي شرقاً ضمن ETOPS-180 بمساعدة الرياح الخلفية نحو أيرلندا.' },
          { routeName: 'كورك ← لندن هيثرو', brief: 'المرحلة الختامية وسط ضباب لندن وإغلاق الدورة بهبوط آلي دقيق CAT III.' },
        ],
      },
      southern: {
        tabLabel: 'نصف الكرة الجنوبي · أفريقيا وأمريكا الجنوبية',
        subtitle:
          'دورة شرقية عبر أفريقيا والمحيط الهندي ونيوزيلندا وجنوب الهادئ وباتاغونيا وريو دي جانيرو وسانت هيلينا.',
        homeBaseNote:
          'خيار الانطلاق من تل أبيب: يمكن بدء أو إنهاء سجل الرحلة الجنوبية بمرحلة تمهيدية من بن غوريون (LLBG) ← نيروبي (HKJK).',
        legs: [
          { routeName: 'كيب تاون ← كليمنجارو', brief: 'صعود بجوار جبل الطاولة وفوق شلالات فيكتوريا نحو سفوح جبل كليمنجارو المغطاة بالثلوج.' },
          { routeName: 'كليمنجارو ← موريشيوس', brief: 'تحليق شرقاً فوق زنجبار ومدغشقر نحو اقتراب فوق الشعاب المرجانية مع الرياح التجارية.' },
          { routeName: 'موريشيوس ← بيرث', brief: 'أطول عبور بحري في المسار الجنوبي ضمن ETOPS-180 فوق المحيط الهندي مع رياح الأربعينيات.' },
          { routeName: 'بيرث ← كوينزتاون', brief: 'عبور الصحراء الأسترالية وبحر تسمان إلى اقتراب RNP-AR المنحني بين جبال الألب الجنوبية.' },
          { routeName: 'كوينزتاون ← تاهيتي', brief: 'عبور خط التاريخ الدولي 180° شرقاً إلى بولينيزيا الفرنسية وكسب يوم إضافي.' },
          { routeName: 'تاهيتي ← جزيرة الفصح', brief: 'إحاطة نقطة اللاعودة نحو مدرج ماتافيري، أكثر مدرج تجاري عزلة على وجه الأرض.' },
          { routeName: 'جزيرة الفصح ← أوشوايا', brief: 'الوصول إلى أمريكا الجنوبية عند 54°50′ جنوباً عبر قناة بيغل ورياح باتاغونيا القوية.' },
          { routeName: 'أوشوايا ← ريو دي جانيرو', brief: 'هبوط على مدرج سانتوس دومون القصير (1,323 م) بجوار جبل رغيف السكر.' },
          { routeName: 'ريو دي جانيرو ← سانت هيلينا', brief: 'إقلاع بوزن عالٍ من غالياو عبر جنوب الأطلسي إلى مدرج الجرف البركاني الشهير بقص الرياح.' },
          { routeName: 'سانت هيلينا ← كيب تاون', brief: 'رحلة العودة عند الغروب بجوار جزيرة روبن وجبل الطاولة لإتمام دورة نصف الكرة الجنوبي.' },
        ],
      },
    },
    packagesTitle: 'ثلاث طرق للتحليق في رحلة حول العالم في 80 يوماً',
    packagesSubtitle:
      'اختاروا مساراً مخصصاً من 10 مراحل، أو عيشوا أبرز المحطات في جلسة واحدة مدتها 120 دقيقة، أو نفّذوا المسار ضمن مسارات الطيران الحالية.',
    dedicated60Badge: 'جولة مخصصة 10 مراحل · مرحلة في كل زيارة',
    dedicated90Badge: 'الجولة الرائدة 10 مراحل · طيار أو طياران',
    dedicated90CoPilotNote: 'تقاسموا مقعد القبطان بين طيارين — ₪2,975 لكل شخص مقابل 15 ساعة في قمرة القيادة.',
    express120Badge: 'جولة سريعة في جلسة واحدة · 120 دقيقة',
    express120Title: 'إكسبريس 80 يوماً · الأوديسة الكبرى (120 دقيقة)',
    express120Desc:
      'وقتك محدود؟ حلّق عبر 4 إلى 5 محطات رئيسية متتالية في جلسة واحدة مدتها ساعتان مع انتقال فوري بين القارات.',
    express120Cta: 'احجز إكسبريس 120 دقيقة',
    startTourCta: 'ابدأ الجولة حول العالم',
    existingTrackTitle: 'هل تملكون بالفعل مسار 5 أو 10 رحلات؟',
    existingTrackDesc:
      'يمكن تنفيذ المسار الشمالي أو الجنوبي دون رسوم إضافية ضمن مسارات 10×60 و10×90 (مرحلة في كل زيارة) أو مرحلتين مختصرتين في كل زيارة ضمن مسارات 5×60 و5×90.',
    fundraisingBadge: 'طيران لهدف إنساني · تتابع خيري',
    fundraisingTitle: 'حوّلوا مسار الـ 80 يوماً إلى حملة لجمع التبرعات',
    fundraisingSubtitle:
      'يمكن للجمعيات والشركات والمجتمعات استثمار المراحل العشر لرعاية الرحلات وتنظيم بث مباشر تفاعلي من قمرة القيادة.',
    fundraisingFormats: [
      {
        title: 'تتابع خيري من 10 مراحل',
        tag: 'رعاة الشركات والمجتمع',
        description:
          'ترعى كل شركة أو متبرع إحدى المراحل العشر، وتحلق فيها أو تهديها، ويظهر اسمها على لوحة تقدم المسار العالمي.',
      },
      {
        title: 'ماراثون محاكاة في بث مباشر',
        tag: 'بث تفاعلي لمدة 24 / 48 ساعة',
        description:
          'ينفذ الكباتن والضيوف المراحل العشر تباعاً على الهواء بينما يختار المتبرعون تحديات الطقس والرياح الجانبية.',
      },
      {
        title: 'إهداء مرحلة للمجتمع',
        tag: 'المصابون والشباب من عمر 10+',
        description:
          'يموّل المتبرعون مرحلة قبطان ليوم واحد للمحاربين المصابين أو اليافعين بعمر 10+ مع مقعدين مجانيين للعائلة.',
      },
    ],
    fundraisingComplianceNote:
      'لإيصالات الإعفاء الضريبي في إسرائيل، تتم الحملات بالشراكة المباشرة مع جمعية مسجلة (بند 46) بحيث تصل التبرعات مباشرة إلى الجمعية. رحلات المحاكاة تعليمية وليست ساعات مسجلة أو علاجاً طبياً.',
    fundraisingCta: 'خطط لحملة طيران خيرية',
    fundraisingContactPrefill:
      'مرحباً بفريق SimDream، نود تنظيم حملة تبرعات عبر مسار حول العالم في 80 يوماً (تتابع 10 مراحل / ماراثون مباشر / إهداء مرحلة). يرجى مشاركة ملف الرعاة والمواعيد المتاحة.',
  },
};
