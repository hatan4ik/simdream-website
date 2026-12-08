import type { CrewClubPhase2Copy } from './types';

export const CREW_CLUB_PHASE2_COPY_RU: CrewClubPhase2Copy = {
  perks: {
    sectionTitle: 'Активные привилегии вашего ранга',
    welcomeJumpseat: 'Приветственный бонус: 1 бесплатное кресло наблюдателя (первый полёт от ₪690)',
    ongoingJumpseat: 'Бесплатное доп. кресло наблюдателя на каждый полёт',
    annualUpgrades: '+{count} ежегодный дневной апгрейд (60m→90m)',
    priorityAccess: 'Ранний доступ за 48h к слотам пятницы и субботы',
  },
  referralDashboard: {
    title: 'Реферальная программа Wingman',
    subtitle: 'Подарите новому пилоту скидку ₪50 на первый полёт 60m+ и получите подарочную карту ₪100.',
    lockedNotice:
      'Завершите свой первый оплаченный полёт, чтобы открыть персональную ссылку Wingman.',
    linkLabel: 'Ваша персональная ссылка-приглашение Wingman',
    copyLinkCta: 'Скопировать ссылку',
    copiedLabel: 'Скопировано',
    annualCapLabel: 'Вознаграждено в этом году: {used} / {cap}',
    pendingLabel: '{count} реферал(ов) в ожидании · ₪{amount} после завершения полёта',
    friendGetsLabel: 'Друг получает (промокод на 60m+)',
    youGetLabel: 'Вы получаете (подарочная карта через 24ч после полёта)',
  },
  referralClaim: {
    badge: 'Приглашение Wingman',
    title: 'Получите промокод ₪50 на первый полёт',
    subtitle:
      'Вас пригласил пилот Sim Dream? Укажите контакты, чтобы выпустить одноразовый промокод ₪50 на первый оплаченный полёт от 60m.',
    emailLabel: 'Ваш e-mail',
    phoneLabel: 'Ваш мобильный телефон',
    submitCta: 'Получить код ₪50',
    submittingLabel: 'Выпускаем код…',
    successTitle: 'Ваш промокод Wingman на ₪50 готов',
    successHint:
      'Примените код при бронировании любого оплаченного полёта 60m+. Одна акция на заказ.',
    copyCodeLabel: 'Скопировать код',
    copiedLabel: 'Скопировано',
    bookNowCta: 'Забронировать полёт',
    errorSelfReferral:
      'Нельзя активировать собственное приглашение Wingman. Поделитесь ссылкой с другом, который ещё не летал в Sim Dream.',
    errorExistingCustomer:
      'Этот e-mail или телефон уже связан с прошлым полётом в Sim Dream. Приглашение Wingman действует только для новых клиентов.',
    errorAnnualCap:
      'Эта ссылка-приглашение Wingman достигла годового лимита вознаграждений. Вы можете забронировать полёт напрямую в Sim Dream.',
    errorSelfOrExisting:
      'Приглашение действует только для новых клиентов Sim Dream (саморефералы и действующие клиенты исключены).',
    errorInvalid: 'Проверьте e-mail, номер телефона и актуальность ссылки-приглашения.',
    errorUnavailable:
      'Выдача реферальных кодов Wingman временно недоступна. Попробуйте позже.',
  },
  bookingUpgrades: {
    sectionTitle: 'Или обменяйте на привилегию в кабине',
    cashModeLabel: 'Списание Flight Points (10 pts = ₪1)',
    extraJumpseatLabel: 'Доп. кресло наблюдателя (450 pts → ₪90)',
    plus30mLabel: 'Дневной апгрейд +30m (900 pts → ₪160 · вс–вт 10:00–18:00)',
    moduleLabel: 'Модуль Cold & Dark / X-Wind/IFR (1,100 pts → ₪200 · вс–вт 10:00–18:00)',
    offPeakOnlyHint:
      'Выберите слот вс–вт 10:00–18:00, чтобы открыть апгрейд +30m и модули кабины.',
  },
  ledger: {
    title: 'История операций Flight Points',
    empty: 'Операций с Flight Points пока нет — завершённые полёты и бонусы появятся здесь.',
    typeEarn: 'Начислено',
    typeRedeem: 'Списано',
    typeAdjust: 'Корректировка',
  },
};
