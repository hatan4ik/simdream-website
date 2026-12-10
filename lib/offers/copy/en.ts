import type { OffersCopy } from './types';

export const OFFERS_COPY_EN: OffersCopy = {
  heroEyebrow: 'Sim Dream Tel Aviv • Flight Deck Privileges',
  heroTitle: 'Offers & Benefits',
  heroLead: 'Every current Sim Dream benefit, in plain words: what you save, when it applies, and how each offer works.',
  jumpBirthday: 'Birthday offer',
  jumpMore: 'More offers',
  jumpTerms: 'Fine print',

  birthdayEyebrow: 'Birthday offer',
  birthdayTitle: 'Fly in your birthday month and save up to {percent}%',
  birthdayLead:
    'Celebrate in the Captain’s seat. Qualifying full-length recreational flights in your birthday month—or within {days} days after your birthday—save up to {percent}%.',
  birthdayUnavailable: 'The birthday discount is not applied at checkout yet. You can already check below whether you qualify.',
  stepsTitle: 'How it works',
  steps: [
    { title: 'Enter the date of birth', body: 'In “Pilot in Command Details” at checkout, enter the date of birth of the person who will fly.' },
    { title: 'Choose your flight date', body: 'Pick a flight date in your birthday month—or inside the {days}-day grace window after it—regardless of when you book.' },
    { title: 'See it before you pay', body: 'Up to {percent}% comes off the flight total, including add-ons, and appears as its own line in your summary.' },
  ],
  exampleTitle: 'A worked example',
  exampleBody: 'The {flight} costs {regular}. In your birthday month you pay {total}: {saving} less.',
  whenTitle: 'Which flights qualify?',
  whenBody:
    'The flight date decides, not the booking date. Full-length recreational flights save up to {percent}% (bare discovery and daytime promotion flights are excluded). Late-month birthdays also carry {days} extra days into the following month so nobody misses out.',

  calcTitle: 'Check my birthday',
  calcIntro: 'Enter a date of birth and a flight date to see whether the offer applies and what you would save.',
  birthLabel: 'Date of birth',
  flightLabel: 'Flight date',
  calcPrivacy: 'This check runs in your browser. Nothing you enter is stored or sent.',
  calcPrompt: 'Enter both dates to see the result.',
  resultSameMonth: 'Yes. Your birthday falls in the month of this flight, so up to {percent}% applies.',
  resultGraceBefore: 'Yes. Your birthday was shortly before this flight, inside the {lookback}-day grace period, so up to {percent}% applies.',
  resultGraceAfter: 'Yes. Your birthday comes shortly after this flight, so up to {percent}% applies.',
  resultNone: 'Not for this date. For this birthday, flights from {start} to {end} qualify.',
  resultWindow: 'Qualifying flight dates: {start} to {end}.',
  tableCaption: 'What you would pay with the birthday discount',
  colRegular: 'Regular price',
  colWithBirthday: 'With birthday discount',

  moreTitle: 'More offers',
  moreLead: 'Each offer stands on its own. They do not combine with one another.',
  daytimeBody:
    'A {minutes}-minute flight at {price} on Sunday to Tuesday daytime slots—with an active airline captain beside you and up to two free cockpit jumpseats.',
  daytimeCta: 'Book this flight',
  tracksTitle: 'Flight tracks',
  tracksBody: 'Build real cockpit confidence across a multi-flight, captain-led series—and save up to {percent}% compared with booking single flights.',
  tracksCta: 'See flight tracks',
  proTracksTitle: 'Professional tracks',
  proTracksBody: 'Multi-session airline assessment prep tracks save from {min}% to {max}% against single sessions.',
  proTracksCta: 'See professional tracks',
  vouchersTitle: 'Gifts and gift cards',
  vouchersBody:
    'Send a flight gift certificate or a digital gift card from {min} to {max} with instant email delivery. The recipient chooses their date, and zero flight experience is needed.',
  vouchersCta: 'See gift options',

  termsTitle: 'The fine print',
  terms: [
    'One offer at a time: offers and promo codes do not combine. The birthday discount cannot be stacked with discount coupons, and does not apply to discovery flights, the daytime promotion flight, flights paid with a flight track, or gift purchases.',
    'Flight gift certificates and digital gift cards are prepaid credit—a payment method, not a promotional discount. The birthday discount comes off first, and your gift credit covers the remaining balance.',
    'The date of birth is the Pilot in Command’s, the person who will fly. Entry to the simulator is from age {minAge}, and the pilot must have reached it by the flight date.',
    'The offer follows the flight date, not the booking date. Only flights inside your birthday window qualify, whenever you book them.',
    'The discount applies to the booking total, the flight and its add-ons. An offer does not hold a date: book early to choose your slot.',
    'Sim Dream may change or end an offer at its discretion, as set out in the Terms. The calculator on this page runs in your browser: nothing you enter is stored or sent.',
  ],
  termsLink: 'Read the Terms',
  ctaTitle: 'Ready to take the Captain’s seat?',
  ctaBody: 'Choose your flight and your date in the booking calendar.',
  ctaButton: 'Book a flight',
};
