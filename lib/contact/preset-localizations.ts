import type { SupportedLanguage } from '@/lib/i18n/translations';
import type { RouteOriginPreset } from '@/lib/config/facility-info';

export type ContactTravelMode = 'transit' | 'driving' | 'walking';

interface PresetTranslation {
  label: string;
  transit: string;
  driving: string;
  walking?: string;
}

type PresetSecondaryLocale = 'ru' | 'fr' | 'ar' | 'es' | 'de';

export const PRESET_LOCALIZATIONS: Record<string, Record<PresetSecondaryLocale, PresetTranslation>> = {
  'yehudit-lrt': {
    ru: {
      label: 'Станция трамвая «Йегудит» (Красная линия)',
      transit:
        'Выход из подземной станции «Йегудит» (Красная линия) к ул. Ицхака Саде и Ха-Масгер → 4 минуты пешком (~350 м) по тихим улицам района Монтефиоре до ул. Гершона Шаца, 36.',
      driving:
        'С шоссе Менахема Бегина сверните на ул. Ицхака Саде, а затем на ул. Гершона Шаца (дом 36). Рядом есть городская парковка с сине-белой разметкой (Pango / Cello) и частные платные паркинги.',
    },
    fr: {
      label: 'Tramway — Station Yehudit (Ligne Rouge)',
      transit:
        'Sortez de la station souterraine « Yehudit » (Ligne Rouge) vers HaMasger / Yitzhak Sadeh → 4 minutes à pied (350 m) dans le quartier Montefiore jusqu’au 36 rue Gershon Shatz.',
      driving:
        'Depuis Derech Menachem Begin, tournez rue Yitzhak Sadeh → entrez rue Gershon Shatz 36. Stationnement voirie (bleu-blanc) ou parkings privés disponibles.',
    },
    ar: {
      label: 'القطار الخفيف — محطة يهوديت (الخط الأحمر)',
      transit:
        'اخرج من محطة القطار الخفيف تحت الأرض "يهوديت" (الخط الأحمر) باتجاه يتسحاق سديه / هماسغير ← سير لمدة 4 دقائق (350 متراً) عبر حي مونتيفيوري حتى شارع غيرشون شاتس 36.',
      driving:
        'من طريق بيغن انعطف إلى شارع يتسحاق سديه ← ادخل شارع غيرشون شاتس 36. تتوفر مواقف بلدية (أزرق وأبيض) أو مواقف خاصة مدفوعة.',
    },
    es: {
      label: 'Tren ligero — Estación Yehudit (Línea Roja)',
      transit:
        'Sal de la estación subterránea «Yehudit» (Línea Roja) hacia Yitzhak Sadeh / HaMasger → 4 minutos a pie (350 m) por el barrio Montefiore hasta Gershon Shatz 36.',
      driving:
        'Desde Derech Menachem Begin gira en la calle Yitzhak Sadeh → entra en Gershon Shatz 36. Hay aparcamiento municipal (azul y blanco) y parkings de pago cercanos.',
    },
    de: {
      label: 'Stadtbahn — Station Yehudit (Rote Linie)',
      transit:
        'Verlassen Sie die unterirdische Station „Yehudit“ (Rote Linie) Richtung Yitzhak Sadeh / HaMasger → 4 Gehminuten (350 m) durch das Montefiore-Viertel bis Gershon Shatz 36.',
      driving:
        'Biegen Sie von der Derech Menachem Begin in die Yitzhak Sadeh ein → weiter in die Gershon Shatz 36. Städtische Parkplätze (Blau-Weiß) und Parkhäuser sind in der Nähe.',
    },
  },
  'hashalom-train': {
    ru: {
      label: 'Ж/д станция Тель-Авив «Ха-Шалом»',
      transit:
        'Выход со станции «Ха-Шалом» (Азриэли) на запад к шоссе Менахема Бегина → 8–10 минут пешком на юг через ул. Ицхака Саде до ул. Гершона Шаца, 36. Либо пройдите к станции «Шауль ха-Мелех» и проедьте 1 остановку на трамвае Красной линии до «Йегудит».',
      walking:
        'Выход со станции «Ха-Шалом» (Азриэли) на запад к шоссе Менахема Бегина → 8–10 минут пешком на юг через ул. Ицхака Саде до ул. Гершона Шаца, 36.',
      driving:
        'От развязки Азриэли двигайтесь на юг по шоссе Менахема Бегина, поверните налево на ул. Ицхака Саде и сверните на ул. Гершона Шаца (дом 36).',
    },
    fr: {
      label: 'Train — Gare Tel Aviv HaShalom',
      transit:
        'Sortez de la gare HaShalom (Azrieli) vers Derech Begin → 8–10 min à pied vers le sud par Yitzhak Sadeh jusqu’au 36 rue Gershon Shatz (ou marchez jusqu’à la station Sha’ul HaMelekh pour prendre 1 arrêt de la Ligne Rouge jusqu’à Yehudit).',
      walking:
        'Sortez de la gare HaShalom (Azrieli) vers Derech Begin → 8–10 min à pied vers le sud par Yitzhak Sadeh → 36 rue Gershon Shatz.',
      driving:
        'Depuis Azrieli, prenez vers le sud sur Derech Menachem Begin → tournez à gauche rue Yitzhak Sadeh → entrez rue Gershon Shatz 36.',
    },
    ar: {
      label: 'القطار — محطة تل أبيب هشالوم',
      transit:
        'اخرج من محطة قطار هشالوم (عزرائيلي) غرباً نحو طريق بيغن ← مشي 8–10 دقائق جنوباً عبر يتسحاق سديه حتى شارع غيرشون شاتس 36 (أو امشِ إلى محطة شاؤول هميلخ واستقل الخط الأحمر محطة واحدة إلى يهوديت).',
      walking:
        'اخرج من محطة قطار هشالوم (عزرائيلي) غرباً نحو طريق بيغن ← مشي 8–10 دقائق جنوباً عبر يتسحاق سديه ← الوصول إلى شارع غيرشون شاتس 36.',
      driving:
        'من مفرق عزرائيلي اتجه جنوباً على طريق مناحيم بيغن ← انعطف يساراً إلى شارع يتسحاق سديه ← ادخل شارع غيرشون شاتس 36.',
    },
    es: {
      label: 'Tren — Estación Tel Aviv HaShalom',
      transit:
        'Sal de la estación HaShalom (Azrieli) hacia Derech Begin → 8–10 min a pie hacia el sur por Yitzhak Sadeh hasta Gershon Shatz 36 (o camina hasta la estación Sha’ul HaMelekh para tomar 1 parada de la Línea Roja hasta Yehudit).',
      walking:
        'Sal de la estación HaShalom (Azrieli) hacia Derech Begin → 8–10 min a pie hacia el sur por Yitzhak Sadeh → Gershon Shatz 36.',
      driving:
        'Desde el enlace de Azrieli dirígete al sur por Derech Menachem Begin → gira a la izquierda en Yitzhak Sadeh → entra en Gershon Shatz 36.',
    },
    de: {
      label: 'Bahn — Bahnhof Tel Aviv HaShalom',
      transit:
        'Verlassen Sie den Bahnhof HaShalom (Azrieli) Richtung Derech Begin → 8–10 Gehminuten nach Süden über Yitzhak Sadeh bis Gershon Shatz 36 (oder kurzer Fußweg zur Station Sha’ul HaMelekh und 1 Station mit der Roten Linie bis Yehudit).',
      walking:
        'Verlassen Sie den Bahnhof HaShalom (Azrieli) Richtung Derech Begin → 8–10 Gehminuten nach Süden über Yitzhak Sadeh → Gershon Shatz 36.',
      driving:
        'Von Azrieli nach Süden auf der Derech Menachem Begin → links in die Yitzhak Sadeh → weiter in die Gershon Shatz 36.',
    },
  },
  'ben-gurion-llbg': {
    ru: {
      label: 'Аэропорт Бен-Гурион (TLV / LLBG)',
      transit:
        'Прямой поезд от аэропорта Бен-Гурион до ж/д станции «Ха-Шалом» (12 минут в пути) → 9 минут пешком через ул. Ицхака Саде до ул. Гершона Шаца, 36.',
      driving:
        'По шоссе № 1 на запад, затем на север по трассе Аялон (шоссе 20) → съезд Ла-Гвардия / Ха-Шалом в сторону ул. Ицхака Саде → поворот на ул. Гершона Шаца, 36.',
    },
    fr: {
      label: 'Aéroport Ben Gourion (TLV / LLBG)',
      transit:
        'Prenez le train depuis l’aéroport Ben Gourion jusqu’à la gare Tel Aviv HaShalom (12 min) → 9 min à pied via Yitzhak Sadeh jusqu’au 36 rue Gershon Shatz.',
      driving:
        'Prenez la Route 1 Ouest vers Ayalon Nord (Route 20) → Sortie La Guardia / HaShalom vers Yitzhak Sadeh → 36 rue Gershon Shatz.',
    },
    ar: {
      label: 'مطار بن غوريون (TLV / LLBG)',
      transit:
        'استقل قطار إسرائيل من محطة مطار بن غوريون مباشرة إلى محطة تل أبيب هشالوم (12 دقيقة) ← 9 دقائق سيراً عبر شارع يتسحاق سديه إلى شارع غيرشون شاتس 36.',
      driving:
        'اسلك طريق 1 غرباً باتجاه أيالون شمالاً (طريق 20) ← اخرج عند مفرق لاغوارديا / هشالوم باتجاه شارع يتسحاق سديه ← انعطف إلى شارع غيرشون شاتس 36.',
    },
    es: {
      label: 'Aeropuerto Ben Gurión (TLV / LLBG)',
      transit:
        'Toma el tren de Israel Railways desde el aeropuerto Ben Gurión hasta Tel Aviv HaShalom (12 min) → 9 min a pie por Yitzhak Sadeh hasta Gershon Shatz 36.',
      driving:
        'Toma la Autopista 1 oeste hacia Ayalon Norte (Ruta 20) → salida La Guardia / HaShalom hacia Yitzhak Sadeh → Gershon Shatz 36.',
    },
    de: {
      label: 'Flughafen Ben Gurion (TLV / LLBG)',
      transit:
        'Nehmen Sie den Zug der Israel Railways vom Flughafen Ben Gurion bis Tel Aviv HaShalom (12 Min.) → 9 Gehminuten über Yitzhak Sadeh bis Gershon Shatz 36.',
      driving:
        'Über den Highway 1 Richtung Westen auf den Ayalon Nord (Route 20) → Ausfahrt La Guardia / HaShalom Richtung Yitzhak Sadeh → Gershon Shatz 36.',
    },
  },
  'herzliya-north': {
    ru: {
      label: 'Герцлия / Северный Тель-Авив',
      transit:
        'Поезд на юг от Герцлии или станции «Тель-Авив Университет» до ж/д станции «Ха-Шалом» → 9 минут пешком через шоссе Менахема Бегина и ул. Ицхака Саде до ул. Гершона Шаца, 36.',
      driving:
        'На юг по трассе Аялон (шоссе 20) → съезд Ха-Шалом → к ул. Ицхака Саде и поворот на ул. Гершона Шаца, 36.',
    },
    fr: {
      label: 'Herzliya / Nord de Tel-Aviv',
      transit:
        'Prenez le train Israel Railways vers le sud depuis Herzliya ou la gare Tel Aviv University jusqu’à Tel Aviv HaShalom → 9 min à pied via Derech Menachem Begin et Yitzhak Sadeh jusqu’au 36 rue Gershon Shatz.',
      driving:
        'Ayalon Sud (Route 20) → Sortie HaShalom → continuez sur Yitzhak Sadeh et tournez rue Gershon Shatz 36.',
    },
    ar: {
      label: 'هرتسليا / شمال تل أبيب',
      transit:
        'استقل قطار إسرائيل جنوباً من هرتسليا أو محطة جامعة تل أبيب إلى محطة تل أبيب هشالوم ← 9 دقائق سيراً عبر طريق مناحيم بيغن وشارع يتسحاق سديه إلى شارع غيرشون شاتس 36.',
      driving:
        'اسلك أيالون جنوباً (طريق 20) ← اخرج عند مفرق هشالوم ← تابع إلى شارع يتسحاق سديه وانعطف إلى شارع غيرشون شاتس 36.',
    },
    es: {
      label: 'Herzliya / Norte de Tel Aviv',
      transit:
        'Toma el tren de Israel Railways hacia el sur desde Herzliya o la estación Tel Aviv University hasta Tel Aviv HaShalom → 9 min a pie por Derech Menachem Begin y Yitzhak Sadeh hasta Gershon Shatz 36.',
      driving:
        'Ayalon Sur (Ruta 20) → salida HaShalom → continúa hacia Yitzhak Sadeh y gira en Gershon Shatz 36.',
    },
    de: {
      label: 'Herzlia / Nord-Tel-Aviv',
      transit:
        'Nehmen Sie den Zug der Israel Railways ab Herzlia oder Tel Aviv University nach Süden bis Tel Aviv HaShalom → 9 Gehminuten über Derech Menachem Begin und Yitzhak Sadeh bis Gershon Shatz 36.',
      driving:
        'Ayalon Süd (Route 20) → Ausfahrt HaShalom → weiter über Yitzhak Sadeh und abbiegen in die Gershon Shatz 36.',
    },
  },
  'rishon-south': {
    ru: {
      label: 'Ришон-ле-Цион / Бат-Ям / Юг',
      transit:
        'Из Бат-Яма — на трамвае Красной линии прямо до станции «Йегудит» (4 минуты пешком); из Ришон-ле-Циона и с юга — поездом до ж/д станции «Ха-Шалом» (9 минут пешком до ул. Гершона Шаца, 36).',
      driving:
        'На север по трассе Аялон (шоссе 20) → съезд Ла-Гвардия в сторону ул. Ицхака Саде → поворот на ул. Гершона Шаца, 36.',
    },
    fr: {
      label: 'Rishon LeZion / Bat Yam / Sud',
      transit:
        'Depuis Bat Yam, prenez la Ligne Rouge du tramway directement jusqu’à Yehudit (4 min à pied) ; depuis Rishon LeZion et le sud, prenez le train Israel Railways jusqu’à Tel Aviv HaShalom (9 min à pied jusqu’au 36 rue Gershon Shatz).',
      driving:
        'Ayalon Nord (Route 20) → Sortie La Guardia vers Yitzhak Sadeh → tournez rue Gershon Shatz 36.',
    },
    ar: {
      label: 'ريشون لتسيون / بات يام / الجنوب',
      transit:
        'من بات يام: استقل الخط الأحمر للقطار الخفيف مباشرة إلى محطة يهوديت (4 دقائق مشي)؛ ومن ريشون لتسيون والجنوب: استقل قطار إسرائيل إلى محطة تل أبيب هشالوم (9 دقائق مشي إلى شارع غيرشون شاتس 36).',
      driving:
        'اسلك أيالون شمالاً (طريق 20) ← اخرج عند مفرق لاغوارديا باتجاه شارع يتسحاق سديه ← انعطف إلى شارع غيرشون شاتس 36.',
    },
    es: {
      label: 'Rishón LeTzión / Bat Yam / Sur',
      transit:
        'Desde Bat Yam, toma la Línea Roja del tren ligero directo hasta Yehudit (4 min a pie); desde Rishón LeTzión y el sur, toma el tren de Israel Railways hasta Tel Aviv HaShalom (9 min a pie hasta Gershon Shatz 36).',
      driving:
        'Ayalon Norte (Ruta 20) → salida La Guardia hacia Yitzhak Sadeh → gira en Gershon Shatz 36.',
    },
    de: {
      label: 'Rischon LeZion / Bat Jam / Süden',
      transit:
        'Ab Bat Jam direkt mit der Roten Linie bis Yehudit (4 Gehminuten); ab Rischon LeZion und dem Süden mit dem Zug der Israel Railways bis Tel Aviv HaShalom (9 Gehminuten bis Gershon Shatz 36).',
      driving:
        'Ayalon Nord (Route 20) → Ausfahrt La Guardia Richtung Yitzhak Sadeh → abbiegen in die Gershon Shatz 36.',
    },
  },
};

export function getPresetLabel(preset: RouteOriginPreset, lang: SupportedLanguage): string {
  if (lang === 'he') return preset.labelHe;
  if (lang !== 'en') {
    const localized = PRESET_LOCALIZATIONS[preset.id]?.[lang];
    if (localized) return localized.label;
  }
  return preset.labelEn;
}

const HASHALOM_WALKING_CORE: Record<'en' | 'he', string> = {
  en: 'Exit HaShalom Train Station (Azrieli) west toward Begin Rd → Walk 8–10 minutes south via Derech Menachem Begin & Yitzhak Sadeh St → Arrive at 36 Gershon Shatz St.',
  he: 'צאו מתחנת רכבת השלום (עזריאלי) מערבה לכיוון דרך בגין ← הליכה נוחה של 8–10 דקות דרומה דרך יצחק שדה ← הגעה לגרשון ש"ץ 36.',
};

export function getPresetSteps(
  preset: RouteOriginPreset,
  lang: SupportedLanguage,
  mode: ContactTravelMode
): string {
  if (lang === 'he') {
    if (mode === 'driving') return preset.drivingStepsHe;
    if (mode === 'walking' && preset.id === 'hashalom-train') return HASHALOM_WALKING_CORE.he;
    return preset.transitStepsHe;
  }
  if (lang !== 'en') {
    const localized = PRESET_LOCALIZATIONS[preset.id]?.[lang];
    if (localized) {
      if (mode === 'driving') return localized.driving;
      if (mode === 'walking' && localized.walking) return localized.walking;
      return localized.transit;
    }
  }
  if (mode === 'driving') return preset.drivingStepsEn;
  if (mode === 'walking' && preset.id === 'hashalom-train') return HASHALOM_WALKING_CORE.en;
  return preset.transitStepsEn;
}
