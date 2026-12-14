import type { CrewClubPromoCopy } from '@/lib/loyalty/crew-club-promo-copy';
import type { HomeReadoutsCopy } from './home-readouts-copy';

export interface HomeReadoutsNamespaceCopy {
  readouts: HomeReadoutsCopy;
  crewClubPromo: CrewClubPromoCopy;
}

/** Waypoint codes of the three steps; the same in every language. */
export const HOME_TIMELINE_WAYPOINTS = ['WPT-01', 'WPT-02', 'WPT-03'] as const;

/** Hebrew-only inline default for Home readouts & hero Crew Club strip. */
export const HOME_READOUTS_NAMESPACE_COPY_HE: HomeReadoutsNamespaceCopy = {
  readouts: {
    experiences: [
      { label: 'המטוס', value: 'B737 MAX · LEAP-1B', valueIsCode: true },
      { label: 'מצערות', value: '1:1, ממונעות' },
      { label: 'שדות תעופה', value: '24,000+', valueIsCode: true },
      { label: 'ליווי', value: 'טייס חברת תעופה, 1-על-1' },
    ],
    pro: [
      { label: 'תא הטייס', value: '1:1 · B737 MAX', valueIsCode: true },
      { label: 'דקות למפגש', value: '60 · 90 · 120', valueIsCode: true },
      { label: 'חברות תעופה', value: 'EL AL · ARKIA · RYANAIR', valueIsCode: true },
      { label: 'ליווי', value: 'טייס חברת תעופה, 1-על-1' },
    ],
    timeline: {
      phaseLabel: 'שלב',
      steps: [
        { tag: 'חדר תדריך', phase: 'לפני הטיסה' },
        { tag: 'תא הטייס', phase: 'בפיקוד' },
        { tag: 'תחקיר', phase: 'אחרי הטיסה' },
      ],
    },
  },
  crewClubPromo: {
    badge: 'מועדון הצוות • SimDream Crew Club',
    title: 'כל ₪1 בטיסה צובר נקודת טיסה אחת — והנקודות לא פגות לעולם',
    body: 'צבירה כפולה (2×) בחזרה תוך 90 יום, בונוסי הצטרפות, מעקב ברשתות ויום הולדת, עד ₪800 הנחה על מסלולי טיסה, וכרטיס מתנה ב-₪100 כשחבר טס בהזמנתכם.',
    cta: 'למועדון הצוות',
    offersTitle: 'טסים היום, מרוויחים כבר בטיסה הבאה — ללא תאריך תפוגה',
    offersBody:
      'כל ₪1 בטיסה צובר נקודת טיסה אחת, וחזרה תוך 90 יום מכפילה את הצבירה (2×). בהצטרפות חינם מקבלים 50 נקודות טיסה ומושב משקיף נוסף חינם (שווי ₪90), מממשים בקליק בהזמנה (10 נק׳ = ₪1), חוסכים עד ₪800 על מסלולי טיסה, ומקבלים כרטיס מתנה ב-₪100 על כל חבר שטס בהזמנתכם.',
    offersHighlights: [
      '50 נק׳ ומושב משקיף נוסף חינם בהצטרפות',
      'צבירה כפולה (2×) בחזרה תוך 90 יום',
      'עד ₪800 למסלולי טיסה · כרטיס מתנה ב-₪100 לחבר',
    ],
    offersCta: 'לכל ההטבות במועדון הצוות',
  },
};
