export interface DashboardVouchersCopy {
  // Option B Capped ₪200 Friend Gift Card Converter
  giftCardTitle: string;
  giftCardSubtitle: string;
  friendNameLabel: string;
  friendNamePlaceholder: string;
  friendEmailLabel: string;
  friendEmailPlaceholder: string;
  personalMessageLabel: string;
  personalMessagePlaceholder: string;
  sendGiftCardSubmit: string;
  sendingLabel: string;
  giftCardSuccessTitle: string;
  giftCardEmailSentNote: string;
  giftCardManualShareNote: string;
  giftCardCodeEmailedOnly: string;
  giftCardCodeMaskedNoEmail: string;
  invalidEmailError: string;
  giftCardError: string;
  voucherTierNote: string;
  pointsNeededHint: string;
  directCheckoutAvailableHint: string;
  loadErrorNotice: string;
  retryCta: string;
  referralUnavailableNotice: string;
  openFlightDeckCta: string;
  // Dashboard Crew Club Tabs & Persistent Wallet
  tabWallet: string;
  tabWingman: string;
  tabActivity: string;
  useAtCheckoutCta: string;
  redeemVoucherCta: string;
  convertedPlanCodeTitle: string;
  receivedForYouLabel: string;
  fromSenderLabel: string;
  showAllLabel: string;
  showFewerLabel: string;
  pastItemsLabel: string;
  refreshBookingsLabel: string;
  myVouchersTitle: string;
  myVouchersSubtitle: string;
  emptyVouchers: string;
  flightVoucherLabel: string;
  planVoucherLabel: string;
  otherVoucherLabel: string;
  statusActive: string;
  statusUsed: string;
  statusPending: string;
  statusArchived: string;
  shareWhatsappCta: string;
  shareEmailCta: string;
  copyCodeCta: string;
  copiedCta: string;
  myGiftCardsTitle: string;
  balanceRemainingLabel: string;
  sentToLabel: string;
  giftCardDisabledBadge: string;
  voucherShareMessage: string;
  // Wingman Direct WhatsApp & Email Invite Composer
  inviteComposerTitle: string;
  inviteComposerHint: string;
  friendNameInputLabel: string;
  friendNameInputPlaceholder: string;
  whatsappLabel: string;
  whatsappPlaceholder: string;
  whatsappSendCta: string;
  emailLabel: string;
  emailPlaceholder: string;
  emailSendCta: string;
  nativeShareCta: string;
  inviteMessageTemplate: string;
  inviteEmailSubject: string;
}

export const DASHBOARD_VOUCHERS_COPY_HE: DashboardVouchersCopy = {
  giftCardTitle: 'כרטיס מתנה לחבר ב-₪200',
  giftCardSubtitle: 'המירו 2,200 נקודות טיסה לכרטיס מתנה רשמי ב-₪200 של SimDream הנשלח במייל לחבר — ללא הגבלת כמות וללא תפוגה.',
  friendNameLabel: 'שם המקבלים (אופציונלי)', friendNamePlaceholder: 'לדוגמה: דנה',
  friendEmailLabel: 'אימייל המקבלים (אופציונלי — שולח כרטיס מתנה רשמי)', friendEmailPlaceholder: 'friend@example.com',
  personalMessageLabel: 'הקדשה אישית (אופציונלי, עד 300 תווים)', personalMessagePlaceholder: 'טיסה מהנה ב-Boeing 737 MAX בתל אביב.',
  sendGiftCardSubmit: 'הנפקת כרטיס מתנה ב-₪200', sendingLabel: 'מנפיק כרטיס מתנה…',
  giftCardSuccessTitle: 'כרטיס המתנה שלכם ב-₪200 מוכן', giftCardEmailSentNote: 'כרטיס המתנה הרשמי נשלח ישירות למייל שהזנתם.',
  giftCardManualShareNote: 'העתיקו ושתפו את קוד כרטיס המתנה.',
  giftCardCodeEmailedOnly: 'קוד כרטיס המתנה המלא נשלח במייל (סיומת ****-{suffix}).',
  giftCardCodeMaskedNoEmail: 'כרטיס המתנה הונפק (סיומת ****-{suffix}). שליחת המייל לא אושרה — בדקו בכרטיסי המתנה שלי או צרו קשר עם SimDream.',
  invalidEmailError: 'יש להזין כתובת אימייל תקינה.', giftCardError: 'לא ניתן להנפיק כרטיס מתנה כרגע. נסו שוב.',
  voucherTierNote: 'מדרגות השוברים נקבעות לפי נקודות ב-24 חודשים (0 / 1,500 / 3,500 / 6,000), בעוד הטבות הדרגה נפתחות גם לפי מספר טיסות.',
  pointsNeededHint: 'חסרות +{pts}', directCheckoutAvailableHint: 'אפשר כבר לממש נקודות ישירות בהזמנה (10 נק׳ = ₪1).',
  loadErrorNotice: 'לא ניתן לטעון את נתוני מועדון הצוות כרגע. נסו שוב.', retryCta: 'ניסיון חוזר',
  referralUnavailableNotice: 'קישור ההפניה האישי שלכם אינו זמין זמנית. נסו שוב בעוד זמן קצר.', openFlightDeckCta: 'למעבר לתא הטייס האישי',
  tabWallet: 'ארנק ושוברים', tabWingman: 'חבר מביא חבר', tabActivity: 'פעילות נקודות',
  useAtCheckoutCta: 'מימוש בהזמנה', redeemVoucherCta: 'מימוש כעת',
  convertedPlanCodeTitle: 'קוד שובר מסלול הטיסה שלכם',
  receivedForYouLabel: 'עבורכם · הקוד המלא נשלח במייל',
  fromSenderLabel: 'מאת {sender} · הקוד המלא נשלח במייל',
  showAllLabel: 'הצגת הכול ({count})', showFewerLabel: 'הצגה מצומצמת', pastItemsLabel: 'מומשו ובארכיון ({count})', refreshBookingsLabel: 'רענון',
  myVouchersTitle: 'השוברים וכרטיסי המתנה שלי',
  myVouchersSubtitle: 'שוברים חד-פעמיים רשמיים וכרטיסי מתנה המשויכים לחשבון מועדון הצוות שלכם.',
  emptyVouchers: 'עדיין לא הונפקו שוברים או כרטיסי מתנה — קודים שתמירו יופיעו כאן אוטומטית.',
  flightVoucherLabel: 'שובר טיסה', planVoucherLabel: 'שובר מסלול טיסה', otherVoucherLabel: 'שובר',
  statusActive: 'פעיל', statusUsed: 'מומש', statusPending: 'ממתין', statusArchived: 'בארכיון',
  shareWhatsappCta: 'WhatsApp', shareEmailCta: 'אימייל', copyCodeCta: 'העתקה', copiedCta: 'הועתק',
  myGiftCardsTitle: 'כרטיסי המתנה שלי',
  balanceRemainingLabel: 'יתרה: {balance} מתוך {initial}',
  sentToLabel: 'נשלח אל {recipient}', giftCardDisabledBadge: 'מושבת',
  voucherShareMessage: 'מצורף שובר של SimDream על סך {amount} לסימולטור Boeing 737 MAX בתל אביב. הזינו את הקוד {code} בעמוד ההזמנה: {url}',
  inviteComposerTitle: 'שליחת הזמנת Wingman אישית',
  inviteComposerHint: 'נפתח ישירות באפליקציית ה-WhatsApp או המייל שלכם — SimDream לעולם לא שולחת הודעות לחברים שלכם במקומכם.',
  friendNameInputLabel: 'שם המוזמנים (אופציונלי)', friendNameInputPlaceholder: 'לדוגמה: דנה',
  whatsappLabel: 'מספר WhatsApp (אופציונלי)', whatsappPlaceholder: '050-123-4567', whatsappSendCta: 'שליחה ב-WhatsApp',
  emailLabel: 'אימייל המוזמנים (אופציונלי)', emailPlaceholder: 'friend@example.com', emailSendCta: 'שליחה באימייל',
  nativeShareCta: 'שיתוף',
  inviteMessageTemplate: 'היי{name}, מזמינים אותך לטוס בסימולטור Boeing 737 MAX בתל אביב — הנה {discount} הנחה לטיסה הראשונה (60 דק׳+) ב-SimDream: {url}',
  inviteEmailSubject: 'הזמנת Wingman לטיסת Boeing 737 MAX בתל אביב — ₪50 הנחה',
};
