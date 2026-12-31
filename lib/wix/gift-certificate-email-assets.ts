import 'server-only';

/**
 * Permanent email-safe HTTPS media URLs hosted on Wix Media Manager (`static.wixstatic.com`).
 * Cockpit hero/runway/coastal photos match `components/vouchers/concepts/ConceptShared.tsx` 1:1
 * and use Wix CDN `/v1/fit/.../<name>.jpg` negotiation (without `enc_auto`) so Gmail, Outlook,
 * Apple Mail, and PDF engines receive JPEG/PNG even when they do not advertise WebP support.
 */
export const EMAIL_BRAND_LOGO_URL =
  'https://static.wixstatic.com/media/35f77f_6acfef1ded7443098d2035e164201508~mv2.png';

export const EMAIL_BRAND_PLANE_URL =
  'https://static.wixstatic.com/media/35f77f_04a932e9118442ea81249f8872fad372~mv2.png';

export const EMAIL_CONCEPT_MEDIA = {
  cockpitHero:
    'https://static.wixstatic.com/media/35f77f_9f7b300a8cb74e629b96a8c659ed7c30~mv2.webp/v1/fit/w_1280,h_720,q_85/alpine-approach.jpg',
  runwayGoldenHour:
    'https://static.wixstatic.com/media/35f77f_a7b4f24d04de408a87cb1e5956b0bc4f~mv2.webp/v1/fit/w_960,h_540,q_85/runway-golden-hour.jpg',
  coastalApproach:
    'https://static.wixstatic.com/media/35f77f_1378d3ef571f4f71b6e928730514087e~mv2.webp/v1/fit/w_640,h_360,q_85/coastal-approach.jpg',
} as const;

export const EMAIL_REFERRAL_MEDIA = {
  crewClub:
    'https://static.wixstatic.com/media/35f77f_fd607f52fec8449887d21cf564022505~mv2.jpg',
  captainMentorship:
    'https://static.wixstatic.com/media/35f77f_5baa8cd1f1704b5cb906c9afa79a0366~mv2.jpg',
  captainSeatDaylight:
    'https://static.wixstatic.com/media/35f77f_993074cd45e147489d1194d309ac3786~mv2.jpg',
} as const;
