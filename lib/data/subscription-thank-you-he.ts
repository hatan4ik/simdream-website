export interface SubscriptionThankYouCopy {
  badge: string;
  title: string;
  subtitle: string;
  orderRefLabel: string;
  nextStepsTitle: string;
  step1: string;
  step2: string;
  step3: string;
  dashboardButton: string;
  calendarButton: string;
  dispatchNotice: string;
}

export const SUBSCRIPTION_THANK_YOU_COPY_HE: SubscriptionThankYouCopy = {
  badge: 'הרכישה הושלמה',
  title: 'ברוכים הבאים למועדון הטיסה של SimDream!',
  subtitle:
    'מסלול הטיסה שלכם אושר בהצלחה. כל הטיסות הכלולות פעילות כעת, ואפשר לתאם אותן בבואינג 737 בקצב שלכם.',
  orderRefLabel: 'מספר ההזמנה',
  nextStepsTitle: 'השלבים הבאים לטיסה הראשונה',
  step1: 'פרטי ההזמנה והקבלה נשלחו לכתובת האימייל שלכם.',
  step2: 'באפשרותכם לתאם את הטיסה הראשונה ישירות ביומן או מול מחלקת המבצעים.',
  step3: 'בכל מפגש תיהנו מהדרכה אישית 1-על-1 עם טייס בעל רישיון בחברת תעופה.',
  dashboardButton: 'ללוח הבקרה שלי',
  calendarButton: 'לתיאום טיסה ביומן',
  dispatchNotice: 'זקוקים לעזרה או לתיאום מיוחד? מחלקת המבצעים עומדת לרשותכם.',
};
