import type { LocalizedRecord } from '@/lib/i18n/translations';
import type { SimulatorPackage } from '@/types';

/** Authoritative set of bookable World Trio add-on IDs (shared by booking & modal triggers). */
export const WORLD_TRIO_ADDON_IDS: ReadonlySet<string> = new Set([
  'addon-classical-eu',
  'addon-med-islands',
  'addon-us-megacities',
  'addon-night-neon',
  'addon-alpine-mountains',
  'addon-tropical-ocean',
  'addon-middle-east-legends',
  'addon-extreme-airports',
  'addon-lost-runways',
  'addon-italian-volcanoes',
  'addon-patagonia-end',
  'addon-atlantic-stepping-stones',
  'addon-ring-of-fire-sea',
  'addon-east-asia-insiders',
  'addon-red-sea-rift',
  'addon-aegean-meltemi',
]);

/** True when an add-on ID represents one of the 16 bookable World Trio routes. */
export function isWorldTrioAddonId(addonId: string): boolean {
  return WORLD_TRIO_ADDON_IDS.has(addonId);
}

/** True when a flight package includes at least one World Trio (recreational 60m+). */
export function packageHasWorldTrio(
  pkg: Pick<SimulatorPackage, 'category' | 'durationMinutes'>
): boolean {
  return pkg.category === 'recreational' && pkg.durationMinutes >= 60;
}

interface WorldTrioModalCopy {
  whatIsWorldTrio: string;
  inspectTrioRoute: string;
  browseAllTrios: string;
  openFullGuide: string;
  closeDialogLabel: string;
  closeBtn: string;
  airportsHeading: string;
}

export const WORLD_TRIO_MODAL_COPY: LocalizedRecord<WorldTrioModalCopy> = {
  he: {
    whatIsWorldTrio: 'מהי שלישיית עולם (Trio)?',
    inspectTrioRoute: 'ל-3 השדות והמלצת הקברניט',
    browseAllTrios: 'לכל שלישיות העולם',
    openFullGuide: 'למדריך המלא בעמוד החוויות',
    closeDialogLabel: 'סגירת חלון שלישיות העולם',
    closeBtn: 'סגור',
    airportsHeading: '3 שדות התעופה בשלישייה הזו',
  },
  en: {
    whatIsWorldTrio: 'What’s a World Trio?',
    inspectTrioRoute: 'See 3 airports & captain’s note',
    browseAllTrios: 'Browse all World Trios',
    openFullGuide: 'Open full Experiences guide',
    closeDialogLabel: 'Close World Trio dialog',
    closeBtn: 'Close',
    airportsHeading: '3 real-world airports in this Trio',
  },
  ru: {
    whatIsWorldTrio: 'Что такое World Trio?',
    inspectTrioRoute: '3 аэропорта и заметка командира',
    browseAllTrios: 'Все маршруты World Trio',
    openFullGuide: 'Открыть полный гид маршрутов',
    closeDialogLabel: 'Закрыть окно World Trio',
    closeBtn: 'Закрыть',
    airportsHeading: '3 реальных аэропорта в этом Trio',
  },
  fr: {
    whatIsWorldTrio: 'Qu’est-ce qu’un Trio mondial ?',
    inspectTrioRoute: 'Voir les 3 aéroports et la note',
    browseAllTrios: 'Voir tous les Trios mondiaux',
    openFullGuide: 'Ouvrir le guide complet',
    closeDialogLabel: 'Fermer la fenêtre Trio mondial',
    closeBtn: 'Fermer',
    airportsHeading: 'Les 3 aéroports réels de ce Trio',
  },
  ar: {
    whatIsWorldTrio: 'ما هي باقة ثلاثية المطارات (Trio)؟',
    inspectTrioRoute: 'عرض المطارات الـ3 وملاحظة القبطان',
    browseAllTrios: 'تصفح جميع الباقات الثلاثية',
    openFullGuide: 'فتح الدليل الكامل للوجهات',
    closeDialogLabel: 'إغلاق نافذة ثلاثية المطارات',
    closeBtn: 'إغلاق',
    airportsHeading: 'المطارات الحقيقية الـ3 في هذه الباقة',
  },
  es: {
    whatIsWorldTrio: '¿Qué es un Trío Mundial?',
    inspectTrioRoute: 'Ver los 3 aeropuertos y nota',
    browseAllTrios: 'Ver todos los Tríos Mundiales',
    openFullGuide: 'Abrir la guía completa',
    closeDialogLabel: 'Cerrar ventana de Trío Mundial',
    closeBtn: 'Cerrar',
    airportsHeading: 'Los 3 aeropuertos reales de este Trío',
  },
  de: {
    whatIsWorldTrio: 'Was ist ein Welt-Trio?',
    inspectTrioRoute: '3 Flughäfen & Kapitänsnotiz',
    browseAllTrios: 'Alle Welt-Trios ansehen',
    openFullGuide: 'Kompletten Routen-Guide öffnen',
    closeDialogLabel: 'Welt-Trio-Fenster schließen',
    closeBtn: 'Schließen',
    airportsHeading: '3 echte Flughäfen in diesem Trio',
  },
};
