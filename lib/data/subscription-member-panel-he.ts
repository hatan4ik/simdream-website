export interface SubscriptionMemberPanelCopy {
  eyebrow: string;
  title: string;
  signedOut: string;
  signedIn: string;
  signIn: string;
  signOut: string;
  loading: string;
  noActive: string;
  exploreTracks: string;
  active: string;
  redeem: string;
  signInFailed: string;
  loadFailed: string;
}

export const SUBSCRIPTION_MEMBER_PANEL_COPY_HE: SubscriptionMemberPanelCopy = {
  eyebrow: 'חברי SIM DREAM',
  title: 'לוח הטיסות של המסלול שלכם',
  signedOut: 'התחברו או צרו חשבון חבר לפני רכישת מסלול טיסה או תיאום טיסה הכלולה בו.',
  signedIn: 'מסלולי הטיסה הפעילים שלכם ב-SimDream מופיעים למטה. נדרשת חברות לרכישת מסלול ולתיאום הטיסות שבו.',
  signIn: 'התחברות או יצירת חשבון',
  signOut: 'התנתקות',
  loading: 'טוענים את מסלולי הטיסה שלכם…',
  noActive: 'עדיין אין מסלולי טיסה פעילים.',
  exploreTracks: 'למסלולי הטיסה',
  active: 'פעיל',
  redeem: 'תיאום טיסה הכלולה במסלול',
  signInFailed: 'לא ניתן היה לפתוח את התחברות החברים. נסו שוב.',
  loadFailed: 'לא ניתן לטעון כרגע את מסלולי הטיסה שלכם. רעננו את העמוד או התחברו מחדש.',
};
