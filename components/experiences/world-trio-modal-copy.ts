import type { LocalizedRecord } from '@/lib/i18n/languages';

interface WorldTrioModalCopy {
  whatIsWorldTrio: string;
  inspectTrioRoute: string;
  browseAllTrios: string;
  openFullGuide: string;
  closeDialogLabel: string;
  closeBtn: string;
  airportsHeading: string;
  opensInNewTab: string;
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
    opensInNewTab: '(נפתח בלשונית חדשה)',
  },
  en: {
    whatIsWorldTrio: 'What’s a World Trio?',
    inspectTrioRoute: 'See 3 airports & captain’s note',
    browseAllTrios: 'Browse all World Trios',
    openFullGuide: 'Open full Experiences guide',
    closeDialogLabel: 'Close World Trio dialog',
    closeBtn: 'Close',
    airportsHeading: '3 real-world airports in this Trio',
    opensInNewTab: '(opens in a new tab)',
  },
  ru: {
    whatIsWorldTrio: 'Что такое World Trio?',
    inspectTrioRoute: '3 аэропорта и заметка командира',
    browseAllTrios: 'Все маршруты World Trio',
    openFullGuide: 'Открыть полный гид маршрутов',
    closeDialogLabel: 'Закрыть окно World Trio',
    closeBtn: 'Закрыть',
    airportsHeading: '3 реальных аэропорта в этом Trio',
    opensInNewTab: '(откроется в новой вкладке)',
  },
  fr: {
    whatIsWorldTrio: 'Qu’est-ce qu’un Trio mondial ?',
    inspectTrioRoute: 'Voir les 3 aéroports et la note',
    browseAllTrios: 'Voir tous les Trios mondiaux',
    openFullGuide: 'Ouvrir le guide complet',
    closeDialogLabel: 'Fermer la fenêtre Trio mondial',
    closeBtn: 'Fermer',
    airportsHeading: 'Les 3 aéroports réels de ce Trio',
    opensInNewTab: '(s’ouvre dans un nouvel onglet)',
  },
  ar: {
    whatIsWorldTrio: 'ما هي باقة ثلاثية المطارات (Trio)؟',
    inspectTrioRoute: 'عرض المطارات الـ3 وملاحظة القبطان',
    browseAllTrios: 'تصفح جميع الباقات الثلاثية',
    openFullGuide: 'فتح الدليل الكامل للوجهات',
    closeDialogLabel: 'إغلاق نافذة ثلاثية المطارات',
    closeBtn: 'إغلاق',
    airportsHeading: 'المطارات الحقيقية الـ3 في هذه الباقة',
    opensInNewTab: '(يُفتح في علامة تبويب جديدة)',
  },
  es: {
    whatIsWorldTrio: '¿Qué es un Trío Mundial?',
    inspectTrioRoute: 'Ver los 3 aeropuertos y nota',
    browseAllTrios: 'Ver todos los Tríos Mundiales',
    openFullGuide: 'Abrir la guía completa',
    closeDialogLabel: 'Cerrar ventana de Trío Mundial',
    closeBtn: 'Cerrar',
    airportsHeading: 'Los 3 aeropuertos reales de este Trío',
    opensInNewTab: '(se abre en una pestaña nueva)',
  },
  de: {
    whatIsWorldTrio: 'Was ist ein Welt-Trio?',
    inspectTrioRoute: '3 Flughäfen & Kapitänsnotiz',
    browseAllTrios: 'Alle Welt-Trios ansehen',
    openFullGuide: 'Kompletten Routen-Guide öffnen',
    closeDialogLabel: 'Welt-Trio-Fenster schließen',
    closeBtn: 'Schließen',
    airportsHeading: '3 echte Flughäfen in diesem Trio',
    opensInNewTab: '(öffnet in einem neuen Tab)',
  },
};
