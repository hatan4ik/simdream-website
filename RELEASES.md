# SimDream Release Ledger

> Generated from [CHANGELOG.md](CHANGELOG.md) by `npm run releases:generate`. Do not edit by hand.

## What this proves

- Each entry is an immutable SemVer release tag and its customer-facing feature or bug-fix summary.
- Releases created after this ledger is introduced receive a Wix publication record only after the protected release job succeeds. That record includes the deployed tag commit, UTC publish time, Wix URL, workflow evidence, and the public-route smoke-test result. Earlier versions retain their GitHub Release and workflow history; this document never infers a deployment merely from a tag.
- A Wix frontend publication does **not** claim that Wix Bookings, payments, coupons, members, or other business settings were activated. Their operational state is deliberately recorded as **not asserted** unless a separately controlled process verifies it.

## Product changes by version

### [v1.146.0](https://github.com/hatan4ik/simdream-website/releases/tag/v1.146.0) — 2027-01-02

#### Features

- **wix-app:** show voucher origin, date & Loyalty V1 warning in Customer Reset (#1087) (bb1b5eb)

Deployment evidence: [GitHub Release](https://github.com/hatan4ik/simdream-website/releases/tag/v1.146.0).

### [v1.145.2](https://github.com/hatan4ik/simdream-website/releases/tag/v1.145.2) — 2027-01-01

#### Bug Fixes

- **admin,loyalty:** discover & delete Loyalty Coupons V1 via memberId filter (#1084) (b95f6ee)

Deployment evidence: [GitHub Release](https://github.com/hatan4ik/simdream-website/releases/tag/v1.145.2).

### [v1.145.1](https://github.com/hatan4ik/simdream-website/releases/tag/v1.145.1) — 2027-01-01

#### Bug Fixes

- **wix-app:** mount WipeConfirmModal outside WDS Page so resets execute (#1082) (6834fa0)

Deployment evidence: [GitHub Release](https://github.com/hatan4ik/simdream-website/releases/tag/v1.145.1).

### [v1.145.0](https://github.com/hatan4ik/simdream-website/releases/tag/v1.145.0) — 2027-01-01

#### Features

- **wix-app:** add Customer Inspector & Reset dashboard page with RBAC (#1080) (bf82648)

Deployment evidence: [GitHub Release](https://github.com/hatan4ik/simdream-website/releases/tag/v1.145.0).

### [v1.144.2](https://github.com/hatan4ik/simdream-website/releases/tag/v1.144.2) — 2027-01-01

#### Bug Fixes

- **i18n:** tighten booking step2Title across locales (#1076) (a309762)

Deployment evidence: [GitHub Release](https://github.com/hatan4ik/simdream-website/releases/tag/v1.144.2).

### [v1.144.1](https://github.com/hatan4ik/simdream-website/releases/tag/v1.144.1) — 2027-01-01

#### Bug Fixes

- **gift-cert:** unwrap Wix $date timestamps and send coupon fieldMask on deactivate (#1077) (d3843fe)

Deployment evidence: [GitHub Release](https://github.com/hatan4ik/simdream-website/releases/tag/v1.144.1).

### [v1.144.0](https://github.com/hatan4ik/simdream-website/releases/tag/v1.144.0) — 2027-01-01

#### Features

- **loyalty:** one-way live Wix voucher sync and collapsible past items (#1074) (a90030e)

Deployment evidence: [GitHub Release](https://github.com/hatan4ik/simdream-website/releases/tag/v1.144.0).

### [v1.143.0](https://github.com/hatan4ik/simdream-website/releases/tag/v1.143.0) — 2027-01-01

#### Features

- **loyalty:** replace settlement email scan, add sparse queue and email retry sweep (#1071) (60d58ab)

Deployment evidence: [GitHub Release](https://github.com/hatan4ik/simdream-website/releases/tag/v1.143.0).

### [v1.142.0](https://github.com/hatan4ik/simdream-website/releases/tag/v1.142.0) — 2027-01-01

#### Features

- **loyalty:** harden settlement scale, 10-probe health, and hourly cron (#1069) (8494c2b)

Deployment evidence: [GitHub Release](https://github.com/hatan4ik/simdream-website/releases/tag/v1.142.0).

### [v1.141.2](https://github.com/hatan4ik/simdream-website/releases/tag/v1.141.2) — 2027-01-01

#### Bug Fixes

- **loyalty:** close P0 race, tombstone, clawback, email fallback, and cron auth bugs (#1066) (5d2b68c)

Deployment evidence: [GitHub Release](https://github.com/hatan4ik/simdream-website/releases/tag/v1.141.2).

### [v1.141.1](https://github.com/hatan4ik/simdream-website/releases/tag/v1.141.1) — 2027-01-01

#### Bug Fixes

- **i18n:** remove residual airline-captain wording and fix two Hebrew strings (#1065) (1763470)

Deployment evidence: [GitHub Release](https://github.com/hatan4ik/simdream-website/releases/tag/v1.141.1).

### [v1.141.0](https://github.com/hatan4ik/simdream-website/releases/tag/v1.141.0) — 2027-01-01

#### Features

- **a11y:** add IS 5568 / WCAG 2.1 AA accessibility menu button (#1056) (9831438)

Deployment evidence: [GitHub Release](https://github.com/hatan4ik/simdream-website/releases/tag/v1.141.0).

### [v1.140.2](https://github.com/hatan4ik/simdream-website/releases/tag/v1.140.2) — 2027-01-01

#### Bug Fixes

- **wave2:** close audit findings in refund, media-release, loyalty, and voucher flow (#1057) (643589d)

Deployment evidence: [GitHub Release](https://github.com/hatan4ik/simdream-website/releases/tag/v1.140.2).

### [v1.140.1](https://github.com/hatan4ik/simdream-website/releases/tag/v1.140.1) — 2027-01-01

#### Bug Fixes

- **wave:** harden gift cert races, Wingman caps, 428 errors & lean cleanups (#1051) (e796538)

Deployment evidence: [GitHub Release](https://github.com/hatan4ik/simdream-website/releases/tag/v1.140.1).

### [v1.140.0](https://github.com/hatan4ik/simdream-website/releases/tag/v1.140.0) — 2026-12-31

#### Features

- **loyalty:** raise Wingman annual referral cap to 1,000 & bump legal version (#1048) (039ae4f)

Deployment evidence: [GitHub Release](https://github.com/hatan4ik/simdream-website/releases/tag/v1.140.0).

### [v1.139.2](https://github.com/hatan4ik/simdream-website/releases/tag/v1.139.2) — 2026-12-31

#### Bug Fixes

- **email,qr:** handle Wix internal http request origin in resolveRequestPublicSiteOrigin (#1045) (e569eab)

Deployment evidence: [GitHub Release](https://github.com/hatan4ik/simdream-website/releases/tag/v1.139.2).

### [v1.139.1](https://github.com/hatan4ik/simdream-website/releases/tag/v1.139.1) — 2026-12-31

#### Bug Fixes

- **booking,email:** clamp slots to operating hours, surface cart errors, fix QR & staging origin (#1043) (5ef76c3)

Deployment evidence: [GitHub Release](https://github.com/hatan4ik/simdream-website/releases/tag/v1.139.1).

### [v1.139.0](https://github.com/hatan4ik/simdream-website/releases/tag/v1.139.0) — 2026-12-31

#### Features

- **loyalty:** redesign 7-locale Wingman referral gift card email (#1040) (ce69f06)

Deployment evidence: [GitHub Release](https://github.com/hatan4ik/simdream-website/releases/tag/v1.139.0).

### [v1.138.1](https://github.com/hatan4ik/simdream-website/releases/tag/v1.138.1) — 2026-12-31

#### Bug Fixes

- **gifts:** email-safe media, dual PDFs, A4 redesign & dynamic site origin (#1039) (77a0974)

Deployment evidence: [GitHub Release](https://github.com/hatan4ik/simdream-website/releases/tag/v1.138.1).

### [v1.138.0](https://github.com/hatan4ik/simdream-website/releases/tag/v1.138.0) — 2026-12-31

#### Features

- **wix:** accept Hebrew primary base names in catalog reconciliation and plan lane matcher (#1037) (8ebc45b)

Deployment evidence: [GitHub Release](https://github.com/hatan4ik/simdream-website/releases/tag/v1.138.0).

### [v1.137.0](https://github.com/hatan4ik/simdream-website/releases/tag/v1.137.0) — 2026-12-31

#### Features

- **gifts:** add 7 Google Drive certificate concepts mapped 1:1 to color swatches (#1035) (99f64c6)

Deployment evidence: [GitHub Release](https://github.com/hatan4ik/simdream-website/releases/tag/v1.137.0).

### [v1.136.2](https://github.com/hatan4ik/simdream-website/releases/tag/v1.136.2) — 2026-12-31

#### Bug Fixes

- **gifts:** validate /api/checkout before throttling & align 30/10m cap with bookings (#1032) (49516bf)

Deployment evidence: [GitHub Release](https://github.com/hatan4ik/simdream-website/releases/tag/v1.136.2).

### [v1.136.1](https://github.com/hatan4ik/simdream-website/releases/tag/v1.136.1) — 2026-12-31

#### Bug Fixes

- **wave2:** restore fallback SDGC cancel, persist sender pass name, pin media XMP, tighten a11y (#1027) (6911c46)

Deployment evidence: [GitHub Release](https://github.com/hatan4ik/simdream-website/releases/tag/v1.136.1).

### [v1.136.0](https://github.com/hatan4ik/simdream-website/releases/tag/v1.136.0) — 2026-12-31

#### Features

- **ground-school:** add Senior Instructor Oleg Kazak to FAA faculty spotlight (#1025) (2dc63e2)

Deployment evidence: [GitHub Release](https://github.com/hatan4ik/simdream-website/releases/tag/v1.136.0).

### [v1.135.0](https://github.com/hatan4ik/simdream-website/releases/tag/v1.135.0) — 2026-12-31

#### Features

- **book:** add scenic approach banners, ICAO chips & two-band route layout (#1022) (6275cc2)

Deployment evidence: [GitHub Release](https://github.com/hatan4ik/simdream-website/releases/tag/v1.135.0).

### [v1.134.5](https://github.com/hatan4ik/simdream-website/releases/tag/v1.134.5) — 2026-12-31

#### Bug Fixes

- **gifts,email,book,a11y:** bound PDF failover/memory, fix gift retries, CTA/focus/contrast (#1019 wave A) (#1019) (33ac25e)

Deployment evidence: [GitHub Release](https://github.com/hatan4ik/simdream-website/releases/tag/v1.134.5).

### [v1.134.4](https://github.com/hatan4ik/simdream-website/releases/tag/v1.134.4) — 2026-12-31

#### Bug Fixes

- **book,i18n:** dedupe World Trio triggers, align promo badges & fix 7-locale copy (#1017) (06544c2)

Deployment evidence: [GitHub Release](https://github.com/hatan4ik/simdream-website/releases/tag/v1.134.4).

### [v1.134.3](https://github.com/hatan4ik/simdream-website/releases/tag/v1.134.3) — 2026-12-30

#### Bug Fixes

- **consent,checkout:** slim expandable consent disclosures & single-line payment CTA (#1013) (fe8aa0a)

Deployment evidence: [GitHub Release](https://github.com/hatan4ik/simdream-website/releases/tag/v1.134.3).

### [v1.134.2](https://github.com/hatan4ik/simdream-website/releases/tag/v1.134.2) — 2026-12-30

#### Bug Fixes

- **book,i18n:** fix Step 2 overflow, align 5 cards, drop emojis/mono & polish 7-locale copy (#1011) (c4a980d)

Deployment evidence: [GitHub Release](https://github.com/hatan4ik/simdream-website/releases/tag/v1.134.2).

### [v1.134.1](https://github.com/hatan4ik/simdream-website/releases/tag/v1.134.1) — 2026-12-30

#### Bug Fixes

- **gifts:** use lowercase 'a4' for Cloudflare Browser Rendering & add auto PDF failover (#1009) (f57f8c5)

Deployment evidence: [GitHub Release](https://github.com/hatan4ik/simdream-website/releases/tag/v1.134.1).

### [v1.134.0](https://github.com/hatan4ik/simdream-website/releases/tag/v1.134.0) — 2026-12-30

#### Features

- **gifts:** attach print-ready A4 Boarding Pass PDF to Gift Certificate emails via Wix Email Transmission V1 (#1006) (1872444)

Deployment evidence: [GitHub Release](https://github.com/hatan4ik/simdream-website/releases/tag/v1.134.0).

### [v1.133.5](https://github.com/hatan4ik/simdream-website/releases/tag/v1.133.5) — 2026-12-30

#### Bug Fixes

- **email:** use canonical Wix Email Transmission V1 endpoint path (#1004) (9dd5ae7)

Deployment evidence: [GitHub Release](https://github.com/hatan4ik/simdream-website/releases/tag/v1.133.5).

### [v1.133.4](https://github.com/hatan4ik/simdream-website/releases/tag/v1.133.4) — 2026-12-30

#### Bug Fixes

- **experiences,i18n:** align cards, fix ILS format, RTL ranges, tab underline & copy (#1002) (a13f13d)

Deployment evidence: [GitHub Release](https://github.com/hatan4ik/simdream-website/releases/tag/v1.133.4).

### [v1.133.3](https://github.com/hatan4ik/simdream-website/releases/tag/v1.133.3) — 2026-12-30

#### Bug Fixes

- **pricing:** remove approximate USD prices from package cards (#997) (b2eeaed)

Deployment evidence: [GitHub Release](https://github.com/hatan4ik/simdream-website/releases/tag/v1.133.3).

### [v1.133.2](https://github.com/hatan4ik/simdream-website/releases/tag/v1.133.2) — 2026-12-30

#### Bug Fixes

- **prod:** fail-closed Gift Card lookup, licensed instructor parity, WCAG social contrast & dead i18n cleanup (#998) (9cf204b)

Deployment evidence: [GitHub Release](https://github.com/hatan4ik/simdream-website/releases/tag/v1.133.2).

### [v1.133.1](https://github.com/hatan4ik/simdream-website/releases/tag/v1.133.1) — 2026-12-30

#### Bug Fixes

- **footer,i18n:** fix RTL hours/phone/email/Boeing® Bidi, align brandSub & HE/RU copy (#995) (d97873c)

Deployment evidence: [GitHub Release](https://github.com/hatan4ik/simdream-website/releases/tag/v1.133.1).

### [v1.133.0](https://github.com/hatan4ik/simdream-website/releases/tag/v1.133.0) — 2026-12-30

#### Features

- **a11y,footer:** upgrade Israeli IS 5568 / Reg. 35 accessibility statement & deduplicate footer (#990) (65552e5)
- **fear-of-flying:** add 'Why does flying feel scary?' section in all 7 locales (#993) (1a69ddd)

Deployment evidence: [GitHub Release](https://github.com/hatan4ik/simdream-website/releases/tag/v1.133.0).

### [v1.132.0](https://github.com/hatan4ik/simdream-website/releases/tag/v1.132.0) — 2026-12-30

#### Features

- **gifts:** default 'Hide price on gift certificate' checkbox to checked (#989) (556c9f9)

Deployment evidence: [GitHub Release](https://github.com/hatan4ik/simdream-website/releases/tag/v1.132.0).

### [v1.131.0](https://github.com/hatan4ik/simdream-website/releases/tag/v1.131.0) — 2026-12-30

#### Features

- **theme:** default Clean Studio everywhere, auto Squadron Night, retire Classic tone (#986) (aec155d)

Deployment evidence: [GitHub Release](https://github.com/hatan4ik/simdream-website/releases/tag/v1.131.0).

### [v1.130.0](https://github.com/hatan4ik/simdream-website/releases/tag/v1.130.0) — 2026-12-30

#### Features

- **ui,mobile:** lift mobile legibility floor, remove sub-12px classes & declutter mobile footer (#984) (eebc995)

Deployment evidence: [GitHub Release](https://github.com/hatan4ik/simdream-website/releases/tag/v1.130.0).

### [v1.129.0](https://github.com/hatan4ik/simdream-website/releases/tag/v1.129.0) — 2026-12-29

#### Features

- **pro,experiences,rules:** separate Experience vs. PRO scope, comparison, FAQs & Clause 8.9 (#981) (543eef3)

Deployment evidence: [GitHub Release](https://github.com/hatan4ik/simdream-website/releases/tag/v1.129.0).

### [v1.128.2](https://github.com/hatan4ik/simdream-website/releases/tag/v1.128.2) — 2026-12-29

#### Bug Fixes

- **home:** remove micro-trust strip below hero booking CTAs (#978) (9eb2fd4)

Deployment evidence: [GitHub Release](https://github.com/hatan4ik/simdream-website/releases/tag/v1.128.2).

### [v1.128.1](https://github.com/hatan4ik/simdream-website/releases/tag/v1.128.1) — 2026-12-29

#### Bug Fixes

- **home:** remove technical spec box from HomeRouteGate anchor cards (#976) (574efb6)

Deployment evidence: [GitHub Release](https://github.com/hatan4ik/simdream-website/releases/tag/v1.128.1).

### [v1.128.0](https://github.com/hatan4ik/simdream-website/releases/tag/v1.128.0) — 2026-12-29

#### Features

- **seo:** bespoke XMP OG/Discover thumbnails, blog Discover metadata & LocalBusiness ReserveAction (#973) (4e14ed8)

#### Bug Fixes

- **copy:** replace active airline captain instructor claims with licensed pilot instructors across all 7 locales (#974) (87957ee)

Deployment evidence: [GitHub Release](https://github.com/hatan4ik/simdream-website/releases/tag/v1.128.0).

### [v1.127.0](https://github.com/hatan4ik/simdream-website/releases/tag/v1.127.0) — 2026-12-29

#### Features

- **seo:** enforce Google Site Name, 60/160c 7-locale SERP budgets, concise breadcrumbs & Hebrew JSON-LD (#971) (faa31a9)

Deployment evidence: [GitHub Release](https://github.com/hatan4ik/simdream-website/releases/tag/v1.127.0).

### [v1.126.0](https://github.com/hatan4ik/simdream-website/releases/tag/v1.126.0) — 2026-12-29

#### Features

- **refund:** harden gov.il Consumer Protection rules, B2B/course splits, §14C1 conversation gate & §14C(b) disclosure emails (#969) (35e6627)

Deployment evidence: [GitHub Release](https://github.com/hatan4ik/simdream-website/releases/tag/v1.126.0).

### [v1.125.0](https://github.com/hatan4ik/simdream-website/releases/tag/v1.125.0) — 2026-12-29

#### Features

- **legal:** add 3-tier proprietary IP protection across 7 locales, catalog pages, JSON-LD & llms.txt (#967) (360c1f9)

Deployment evidence: [GitHub Release](https://github.com/hatan4ik/simdream-website/releases/tag/v1.125.0).

### [v1.124.0](https://github.com/hatan4ik/simdream-website/releases/tag/v1.124.0) — 2026-12-29

#### Features

- **home:** upgrade Main Page with Option B editorial rhythm, 9/9 unique Spotlight slides, and bespoke plates (#964) (b3ceb8f)

Deployment evidence: [GitHub Release](https://github.com/hatan4ik/simdream-website/releases/tag/v1.124.0).

### [v1.123.0](https://github.com/hatan4ik/simdream-website/releases/tag/v1.123.0) — 2026-12-28

#### Features

- **experiences:** add bespoke World Tour banners, SVG great-circle map, 10 Adventure banners, and teaser visuals (#962) (e05fbbf)

Deployment evidence: [GitHub Release](https://github.com/hatan4ik/simdream-website/releases/tag/v1.123.0).

### [v1.122.0](https://github.com/hatan4ik/simdream-website/releases/tag/v1.122.0) — 2026-12-28

#### Features

- **email:** send transactional mail natively via Wix Email Transmission V1 (#958) (fa57f53)

Deployment evidence: [GitHub Release](https://github.com/hatan4ik/simdream-website/releases/tag/v1.122.0).

### [v1.121.0](https://github.com/hatan4ik/simdream-website/releases/tag/v1.121.0) — 2026-12-28

#### Features

- **experiences:** add 39 bespoke 1-of-1 scenic approach banners for World Trio cards (#957) (602923a)

#### Bug Fixes

- **gift-certs:** switch to 4 DIGITAL Catalog V3 products and surface sendgridConfigured (#956) (dacbec5)

Deployment evidence: [GitHub Release](https://github.com/hatan4ik/simdream-website/releases/tag/v1.121.0).

### [v1.120.3](https://github.com/hatan4ik/simdream-website/releases/tag/v1.120.3) — 2026-12-28

#### Bug Fixes

- **gift-cards:** add ORDER_PAID fallback fulfillment & 7-locale designed email (#954) (666af31)

Deployment evidence: [GitHub Release](https://github.com/hatan4ik/simdream-website/releases/tag/v1.120.3).

### [v1.120.2](https://github.com/hatan4ik/simdream-website/releases/tag/v1.120.2) — 2026-12-28

#### Bug Fixes

- **reviews:** refresh Google rating to 5.0 (494 reviews) (#952) (56defb5)

Deployment evidence: [GitHub Release](https://github.com/hatan4ik/simdream-website/releases/tag/v1.120.2).

### [v1.120.1](https://github.com/hatan4ik/simdream-website/releases/tag/v1.120.1) — 2026-12-28

#### Bug Fixes

- **booking-qa:** match bdi[dir=ltr] slot-time markup, not stale span (#950) (95403d8)

Deployment evidence: [GitHub Release](https://github.com/hatan4ik/simdream-website/releases/tag/v1.120.1).

### [v1.120.0](https://github.com/hatan4ik/simdream-website/releases/tag/v1.120.0) — 2026-12-28

#### Features

- **workshops:** update corporate workshop pricing to 7,900 / 11,900 ILS excl. VAT (#949) (f914c65)

#### Bug Fixes

- **i18n:** localize Wingman, media release & refund customer emails to 7 locales (#947) (e86fa77)

Deployment evidence: [GitHub Release](https://github.com/hatan4ik/simdream-website/releases/tag/v1.120.0).

### [v1.119.1](https://github.com/hatan4ik/simdream-website/releases/tag/v1.119.1) — 2026-12-28

#### Bug Fixes

- **cli:** stub server-only for Wix CLI scripts & clean stale globs/comments (#945) (5d8dabb)

Deployment evidence: [GitHub Release](https://github.com/hatan4ik/simdream-website/releases/tag/v1.119.1).

### [v1.119.0](https://github.com/hatan4ik/simdream-website/releases/tag/v1.119.0) — 2026-12-27

#### Features

- **experiences:** lead Recreational Flights tab with Captain's Logbook (#943) (936e1a4)

Deployment evidence: [GitHub Release](https://github.com/hatan4ik/simdream-website/releases/tag/v1.119.0).

### [v1.118.0](https://github.com/hatan4ik/simdream-website/releases/tag/v1.118.0) — 2026-12-27

#### Features

- **experiences:** single-row visual discovery tabs & featured routes preview (#941) (e1fe7d3)

Deployment evidence: [GitHub Release](https://github.com/hatan4ik/simdream-website/releases/tag/v1.118.0).

### [v1.117.4](https://github.com/hatan4ik/simdream-website/releases/tag/v1.117.4) — 2026-12-27

#### Bug Fixes

- **refund:** make orderReference optional on statutory cancellation (Cl. 4.21) (#932) (f974564)

Deployment evidence: [GitHub Release](https://github.com/hatan4ik/simdream-website/releases/tag/v1.117.4).

### [v1.117.3](https://github.com/hatan4ik/simdream-website/releases/tag/v1.117.3) — 2026-12-27

#### Bug Fixes

- **legal:** align marketing, privacy, VAT, and disclaimer copy (v2026-12-27.1) (#930) (7c21b6c)

Deployment evidence: [GitHub Release](https://github.com/hatan4ik/simdream-website/releases/tag/v1.117.3).

### [v1.117.2](https://github.com/hatan4ik/simdream-website/releases/tag/v1.117.2) — 2026-12-27

#### Bug Fixes

- **wix,tests:** honor blog limit fallback, tighten retryable errors, and add helper tests (#926) (c052fc0)

Deployment evidence: [GitHub Release](https://github.com/hatan4ik/simdream-website/releases/tag/v1.117.2).

### [v1.117.1](https://github.com/hatan4ik/simdream-website/releases/tag/v1.117.1) — 2026-12-27

#### Bug Fixes

- **a11y:** fix daylight focus rings, #921 ConsentBlock touch/disclosure, and blog contrast (#925) (8ae9454)

Deployment evidence: [GitHub Release](https://github.com/hatan4ik/simdream-website/releases/tag/v1.117.1).

### [v1.117.0](https://github.com/hatan4ik/simdream-website/releases/tag/v1.117.0) — 2026-12-27

#### Features

- **legal:** add standalone 7-locale signable /media-release waiver page & API (#923) (111c334)

Deployment evidence: [GitHub Release](https://github.com/hatan4ik/simdream-website/releases/tag/v1.117.0).

### [v1.116.0](https://github.com/hatan4ik/simdream-website/releases/tag/v1.116.0) — 2026-12-26

#### Features

- **seo:** add proprietary licence notice and site copyright metadata (#920) (d9eb368)

Deployment evidence: [GitHub Release](https://github.com/hatan4ik/simdream-website/releases/tag/v1.116.0).

### [v1.115.0](https://github.com/hatan4ik/simdream-website/releases/tag/v1.115.0) — 2026-12-25

#### Features

- **legal:** add Ch.15 Clause 15.9 media release terms & full checkout parity across 7 locales (#918) (9f667a9)

Deployment evidence: [GitHub Release](https://github.com/hatan4ik/simdream-website/releases/tag/v1.115.0).

### [v1.114.0](https://github.com/hatan4ik/simdream-website/releases/tag/v1.114.0) — 2026-12-25

#### Features

- **legal,checkout:** add separate optional Ch.15 media release consent & cutover hygiene (#913) (8e0d318)

Deployment evidence: [GitHub Release](https://github.com/hatan4ik/simdream-website/releases/tag/v1.114.0).

### [v1.113.2](https://github.com/hatan4ik/simdream-website/releases/tag/v1.113.2) — 2026-12-25

#### Bug Fixes

- **security,cli,tests:** tighten media referer guards, gift card rollback, CLI parity, and migrate fetch stubs (#911) (25a2214)

Deployment evidence: [GitHub Release](https://github.com/hatan4ik/simdream-website/releases/tag/v1.113.2).

### [v1.113.1](https://github.com/hatan4ik/simdream-website/releases/tag/v1.113.1) — 2026-12-25

#### Bug Fixes

- **ui,a11y,e2e:** Round 5 navbar allowlist, RTL/a11y polish & E2E consolidation (#910) (e8f1c24)

Deployment evidence: [GitHub Release](https://github.com/hatan4ik/simdream-website/releases/tag/v1.113.1).

### [v1.113.0](https://github.com/hatan4ik/simdream-website/releases/tag/v1.113.0) — 2026-12-25

#### Features

- **legal,security:** IP Ch.14 terms, XMP asset metadata, security.txt & split AI robots.txt (#907) (d67000a)

Deployment evidence: [GitHub Release](https://github.com/hatan4ik/simdream-website/releases/tag/v1.113.0).

### [v1.112.2](https://github.com/hatan4ik/simdream-website/releases/tag/v1.112.2) — 2026-12-25

#### Bug Fixes

- **ui:** fix quick-jump nav chrome, G201 hints, and consolidate test stubs (#905) (f897146)
- **wix:** fix Wingman disabled-card cap, fail-closed coupons, and social claim (#904) (b8f43d9)

Deployment evidence: [GitHub Release](https://github.com/hatan4ik/simdream-website/releases/tag/v1.112.2).

### [v1.112.1](https://github.com/hatan4ik/simdream-website/releases/tag/v1.112.1) — 2026-12-25

#### Bug Fixes

- **crew-club:** add track card anchor IDs on /subscriptions and isolate 10:1 ratios in BidiText (#902) (7e1e922)

Deployment evidence: [GitHub Release](https://github.com/hatan4ik/simdream-website/releases/tag/v1.112.1).

### [v1.112.0](https://github.com/hatan4ik/simdream-website/releases/tag/v1.112.0) — 2026-12-25

#### Features

- **ux:** surface Recreational flights & 80-Day World Tour across Navbar, Home Hero, /experiences, /subscriptions & /world-tour (#898) (e39121b)

Deployment evidence: [GitHub Release](https://github.com/hatan4ik/simdream-website/releases/tag/v1.112.0).

### [v1.111.1](https://github.com/hatan4ik/simdream-website/releases/tag/v1.111.1) — 2026-12-25

#### Bug Fixes

- **ui:** resolve /gifts safe-area and RTL input bugs and consolidate test stubs (#897) (31b5cae)
- **wix:** enforce strict ledger pagination and harden backend routes (#896) (e9607dd)

Deployment evidence: [GitHub Release](https://github.com/hatan4ik/simdream-website/releases/tag/v1.111.1).

### [v1.111.0](https://github.com/hatan4ik/simdream-website/releases/tag/v1.111.0) — 2026-12-25

#### Features

- **world-tour:** add 80-Day World Tour (North & South), Charity Relay hub, Staging plans & Chief Pilot skill (#894) (42dce38)

Deployment evidence: [GitHub Release](https://github.com/hatan4ik/simdream-website/releases/tag/v1.111.0).

### [v1.110.0](https://github.com/hatan4ik/simdream-website/releases/tag/v1.110.0) — 2026-12-25

#### Features

- **crew-club:** redesign #earn calculator, wire /dashboard social claim & fix 7-locale P0 copy (#889) (19cf34f)

Deployment evidence: [GitHub Release](https://github.com/hatan4ik/simdream-website/releases/tag/v1.110.0).

### [v1.109.0](https://github.com/hatan4ik/simdream-website/releases/tag/v1.109.0) — 2026-12-25

#### Features

- **ux:** optimize smartphone and tablet navigation, touch targets, inputs, and /gifts flow (#888) (748d9d6)

Deployment evidence: [GitHub Release](https://github.com/hatan4ik/simdream-website/releases/tag/v1.109.0).

### [v1.108.3](https://github.com/hatan4ik/simdream-website/releases/tag/v1.108.3) — 2026-12-24

#### Bug Fixes

- **ui:** R2 PR B daylight overrides, RTL bdi units, shared crew formatter, corpus sync & tests (#886) (5bbf750)

Deployment evidence: [GitHub Release](https://github.com/hatan4ik/simdream-website/releases/tag/v1.108.3).

### [v1.108.2](https://github.com/hatan4ik/simdream-website/releases/tag/v1.108.2) — 2026-12-24

#### Bug Fixes

- **wix:** R2 PR A coupon limitPerCustomer 2nd cancel, agorot precision, tag bounds & P1 tests (#885) (abec374)

Deployment evidence: [GitHub Release](https://github.com/hatan4ik/simdream-website/releases/tag/v1.108.2).

### [v1.108.1](https://github.com/hatan4ik/simdream-website/releases/tag/v1.108.1) — 2026-12-24

#### Bug Fixes

- **i18n:** restore simdream.co.il/ru homepage Hero H1 on /ru (#883) (d3abfe1)

Deployment evidence: [GitHub Release](https://github.com/hatan4ik/simdream-website/releases/tag/v1.108.1).

### [v1.108.0](https://github.com/hatan4ik/simdream-website/releases/tag/v1.108.0) — 2026-12-24

#### Features

- **fear-of-flying:** add verified customer review screenshots and 7-locale testimonials (#881) (a3ccb86)

Deployment evidence: [GitHub Release](https://github.com/hatan4ik/simdream-website/releases/tag/v1.108.0).

### [v1.107.0](https://github.com/hatan4ik/simdream-website/releases/tag/v1.107.0) — 2026-12-24

#### Features

- **ground-school:** update Lead Instructor spotlight with Idan Eisenberg bio and ramp photo across 7 locales (#878) (f7ce9cb)

Deployment evidence: [GitHub Release](https://github.com/hatan4ik/simdream-website/releases/tag/v1.107.0).

### [v1.106.5](https://github.com/hatan4ik/simdream-website/releases/tag/v1.106.5) — 2026-12-24

#### Bug Fixes

- **wix:** full wave PR A coupon restore, strict reversals, 7-locale GC email, BRAVO15 fail-closed & tests (#873) (29be595)

Deployment evidence: [GitHub Release](https://github.com/hatan4ik/simdream-website/releases/tag/v1.106.5).

### [v1.106.4](https://github.com/hatan4ik/simdream-website/releases/tag/v1.106.4) — 2026-12-24

#### Bug Fixes

- **ui:** full wave PR B a11y, RTL, mobile polish, DashboardView backoff & test consolidation (#874) (89533ed)

Deployment evidence: [GitHub Release](https://github.com/hatan4ik/simdream-website/releases/tag/v1.106.4).

### [v1.106.3](https://github.com/hatan4ik/simdream-website/releases/tag/v1.106.3) — 2026-12-23

#### Bug Fixes

- **audit:** wave C UI bugs, namespace loader, hours docs/blog/skills, lean & tests (#868) (5db4517)
- **ci:** send current consent versions in smoke & staging subscription checkout checks (#872) (294028e)
- **security:** wave B referral HMAC, checkout consent/GET, dashboard retry, /r throttle & headers (#869) (77b1825)
- **wix:** wave A CLI app hours, coupon restore hardening, /accessibility hours & deps (#870) (98633e2)

Deployment evidence: [GitHub Release](https://github.com/hatan4ik/simdream-website/releases/tag/v1.106.3).

### [v1.106.2](https://github.com/hatan4ik/simdream-website/releases/tag/v1.106.2) — 2026-12-23

#### Bug Fixes

- **hours,catalog:** update weekly operating hours and 90m price to 890 ILS (#866) (4a4aa75)

Deployment evidence: [GitHub Release](https://github.com/hatan4ik/simdream-website/releases/tag/v1.106.2).

### [v1.106.1](https://github.com/hatan4ik/simdream-website/releases/tag/v1.106.1) — 2026-12-23

#### Bug Fixes

- **contact:** overhaul transit truth, 7-locale copy, brand pills, and RTL layout (#864) (4fac8d9)

Deployment evidence: [GitHub Release](https://github.com/hatan4ik/simdream-website/releases/tag/v1.106.1).

### [v1.106.0](https://github.com/hatan4ik/simdream-website/releases/tag/v1.106.0) — 2026-12-23

#### Features

- **wix:** restore single-use coupons on canceled flight & stamp all gift cards on contact (#862) (132fed5)

Deployment evidence: [GitHub Release](https://github.com/hatan4ik/simdream-website/releases/tag/v1.106.0).

### [v1.105.3](https://github.com/hatan4ik/simdream-website/releases/tag/v1.105.3) — 2026-12-23

#### Bug Fixes

- **audit:** wave 1 checkout, gift delivery/consent, CBT slots, promo45 UX & minor guidance (#856) (a61a475)

Deployment evidence: [GitHub Release](https://github.com/hatan4ik/simdream-website/releases/tag/v1.105.3).

### [v1.105.2](https://github.com/hatan4ik/simdream-website/releases/tag/v1.105.2) — 2026-12-23

#### Bug Fixes

- **dashboard:** auto-refresh bookings on focus, remove canceled flights, and deduplicate by eventId (#858) (e96fe6d)

Deployment evidence: [GitHub Release](https://github.com/hatan4ik/simdream-website/releases/tag/v1.105.2).

### [v1.105.1](https://github.com/hatan4ik/simdream-website/releases/tag/v1.105.1) — 2026-12-23

#### Bug Fixes

- **i18n:** Wave 3 copy parity, briefing accuracy, pricing anchors & hydration safety (#855) (3a8ba3b)

Deployment evidence: [GitHub Release](https://github.com/hatan4ik/simdream-website/releases/tag/v1.105.1).

### [v1.105.0](https://github.com/hatan4ik/simdream-website/releases/tag/v1.105.0) — 2026-12-22

#### Features

- **ru:** close 17-role Russian audit P0/P1 blockers and bump legal versions 2026-12-22.1 (#853) (2038f75)

Deployment evidence: [GitHub Release](https://github.com/hatan4ik/simdream-website/releases/tag/v1.105.0).

### [v1.104.1](https://github.com/hatan4ik/simdream-website/releases/tag/v1.104.1) — 2026-12-22

#### Bug Fixes

- **e2e:** ignore WebKit loopback teardown cancel on local /data/i18n JSON fetches (#849) (4fe6490)
- **i18n:** close remaining Russian & English P1 SEO, aviation, and UX defects (#851) (ecdeb9d)

Deployment evidence: [GitHub Release](https://github.com/hatan4ik/simdream-website/releases/tag/v1.104.1).

### [v1.104.0](https://github.com/hatan4ik/simdream-website/releases/tag/v1.104.0) — 2026-12-22

#### Features

- **i18n:** align Russian Aerophobia section with EN/HE Когнитивно-поведенческая терапия (КПТ) (#847) (a112181)

Deployment evidence: [GitHub Release](https://github.com/hatan4ik/simdream-website/releases/tag/v1.104.0).

### [v1.103.0](https://github.com/hatan4ik/simdream-website/releases/tag/v1.103.0) — 2026-12-22

#### Features

- **i18n:** deep literary & civil-aviation overhaul of Russian (/ru) portal (#845) (c34d42f)

Deployment evidence: [GitHub Release](https://github.com/hatan4ik/simdream-website/releases/tag/v1.103.0).

### [v1.102.3](https://github.com/hatan4ik/simdream-website/releases/tag/v1.102.3) — 2026-12-21

#### Bug Fixes

- **i18n:** native Russian (/ru) section-by-section linguistic & contextual UX overhaul (#843) (87b3d4a)

Deployment evidence: [GitHub Release](https://github.com/hatan4ik/simdream-website/releases/tag/v1.102.3).

### [v1.102.2](https://github.com/hatan4ik/simdream-website/releases/tag/v1.102.2) — 2026-12-21

#### Bug Fixes

- **i18n:** complete 17-role native English portal overhaul (#841) (9c98449)

Deployment evidence: [GitHub Release](https://github.com/hatan4ik/simdream-website/releases/tag/v1.102.2).

### [v1.102.1](https://github.com/hatan4ik/simdream-website/releases/tag/v1.102.1) — 2026-12-21

#### Bug Fixes

- **i18n:** replace Russian homepage hero and section headers with simdream.co.il/ru copy (#839) (eb192f6)

Deployment evidence: [GitHub Release](https://github.com/hatan4ik/simdream-website/releases/tag/v1.102.1).

### [v1.102.0](https://github.com/hatan4ik/simdream-website/releases/tag/v1.102.0) — 2026-12-21

#### Features

- **book:** add Included World Trio picker in Step 2 & Express Shop for all 21 on-request routes (#837) (16b2c09)

Deployment evidence: [GitHub Release](https://github.com/hatan4ik/simdream-website/releases/tag/v1.102.0).

### [v1.101.1](https://github.com/hatan4ik/simdream-website/releases/tag/v1.101.1) — 2026-12-21

#### Bug Fixes

- **i18n:** overhaul all Russian (/ru) pages to native idiomatic Russian (#835) (777335c)

Deployment evidence: [GitHub Release](https://github.com/hatan4ik/simdream-website/releases/tag/v1.101.1).

### [v1.101.0](https://github.com/hatan4ik/simdream-website/releases/tag/v1.101.0) — 2026-12-21

#### Features

- **experiences:** add 3 Wave 3 90m World Trios (KTTS, ZKPY, ETOPS) & VIAG RWY 23 (#833) (2fa6d20)

#### Bug Fixes

- **reviews:** refresh Google rating to 5.0 (472 reviews) (#670) (9341aaa)

Deployment evidence: [GitHub Release](https://github.com/hatan4ik/simdream-website/releases/tag/v1.101.0).

### [v1.100.2](https://github.com/hatan4ik/simdream-website/releases/tag/v1.100.2) — 2026-12-20

#### Bug Fixes

- **i18n:** rewrite /ru home, navigation, packages, and spotlight copy to native Russian (#830) (cb242da)

#### Performance Improvements

- **bundle:** lazy-load TrackCheckoutModal and offload remaining 7-locale UI dictionaries to i18n namespaces (#832) (7816afa)

Deployment evidence: [GitHub Release](https://github.com/hatan4ik/simdream-website/releases/tag/v1.100.2).

### [v1.100.1](https://github.com/hatan4ik/simdream-website/releases/tag/v1.100.1) — 2026-12-20

#### Bug Fixes

- **golive:** close M1-M3 + P1-1..5 bugs, slim prod code & release Wix App v5.5.0 (#826) (e95b850)

Deployment evidence: [GitHub Release](https://github.com/hatan4ik/simdream-website/releases/tag/v1.100.1).

### [v1.100.0](https://github.com/hatan4ik/simdream-website/releases/tag/v1.100.0) — 2026-12-19

#### Features

- **ux,a11y:** ship Tier 1 audit conversion, /accessibility, ICS invites & mobile polish (#824) (1862d73)

Deployment evidence: [GitHub Release](https://github.com/hatan4ik/simdream-website/releases/tag/v1.100.0).

### [v1.99.1](https://github.com/hatan4ik/simdream-website/releases/tag/v1.99.1) — 2026-12-19

#### Bug Fixes

- **legal:** include full corporate entity & reg. 516651031 in privacy policy/rules (v2026-12-19.1) and record Staging 09:00-24:00 hours sync (#822) (1e1b0e9)

Deployment evidence: [GitHub Release](https://github.com/hatan4ik/simdream-website/releases/tag/v1.99.1).

### [v1.99.0](https://github.com/hatan4ik/simdream-website/releases/tag/v1.99.0) — 2026-12-19

#### Features

- **subscriptions:** move track consent into native pre-checkout modal and add consumer-vs-PRO scope guard (#820) (97d9a74)

Deployment evidence: [GitHub Release](https://github.com/hatan4ik/simdream-website/releases/tag/v1.99.0).

### [v1.98.0](https://github.com/hatan4ik/simdream-website/releases/tag/v1.98.0) — 2026-12-19

#### Features

- **pricing:** align PRO yield ladder to PRO-60 base rate and display % discount sale pitch badges (#818) (fe4f538)

Deployment evidence: [GitHub Release](https://github.com/hatan4ik/simdream-website/releases/tag/v1.98.0).

### [v1.97.3](https://github.com/hatan4ik/simdream-website/releases/tag/v1.97.3) — 2026-12-19

#### Bug Fixes

- **audit:** close Wave 19 17-role P0/P1 truth, consent, CBT scheduling, promo SPI & i18n findings (#815) (861b56a)

Deployment evidence: [GitHub Release](https://github.com/hatan4ik/simdream-website/releases/tag/v1.97.3).

### [v1.97.2](https://github.com/hatan4ik/simdream-website/releases/tag/v1.97.2) — 2026-12-19

#### Bug Fixes

- **frontend,seo,edge:** harden SSR locales, metadata isolation, GBP reviews, Safari hydration & SimDream brand (#811) (5180273)

Deployment evidence: [GitHub Release](https://github.com/hatan4ik/simdream-website/releases/tag/v1.97.2).

### [v1.97.1](https://github.com/hatan4ik/simdream-website/releases/tag/v1.97.1) — 2026-12-19

#### Bug Fixes

- **checkout:** harden birthday opt-out, cart rollback, gift cert fulfillment, and Crew Club referrals (#812) (964bc4a)

Deployment evidence: [GitHub Release](https://github.com/hatan4ik/simdream-website/releases/tag/v1.97.1).

### [v1.97.0](https://github.com/hatan4ik/simdream-website/releases/tag/v1.97.0) — 2026-12-19

#### Features

- **ops:** harden production cutover deploy workflows and verification guards (#809) (cdffbc2)

Deployment evidence: [GitHub Release](https://github.com/hatan4ik/simdream-website/releases/tag/v1.97.0).

### [v1.96.1](https://github.com/hatan4ik/simdream-website/releases/tag/v1.96.1) — 2026-12-19

#### Bug Fixes

- **seo,booking:** preserve blog AEO fields, zero-Hebrew SSR parity, cold-start guide reads, mounted coupon sync, and SimDream brand guard (#802) (066f19b)
- Wave 18 money, data-loss, scale, privacy & dashboard speed fixes (#804) (d615cb5)

Deployment evidence: [GitHub Release](https://github.com/hatan4ik/simdream-website/releases/tag/v1.96.1).

### [v1.96.0](https://github.com/hatan4ik/simdream-website/releases/tag/v1.96.0) — 2026-12-19

#### Features

- **ground-school:** add FAA Private Pilot Oral Exam Preparation (6h · ₪500/hr · ₪3,000) (#800) (08f6f4e)

Deployment evidence: [GitHub Release](https://github.com/hatan4ik/simdream-website/releases/tag/v1.96.0).

### [v1.95.1](https://github.com/hatan4ik/simdream-website/releases/tag/v1.95.1) — 2026-12-19

#### Bug Fixes

- **seo:** unify brand spelling to SimDream / סימדרים across all 7 locales with permanent regression guard (#796) (e6a10c5)

Deployment evidence: [GitHub Release](https://github.com/hatan4ik/simdream-website/releases/tag/v1.95.1).

### [v1.95.0](https://github.com/hatan4ik/simdream-website/releases/tag/v1.95.0) — 2026-12-19

#### Features

- **seo:** visible 7-locale AEO FAQs, SpeakableSpecification, and Related Guides clusters (PR 2/2) (#795) (6ae92a5)

Deployment evidence: [GitHub Release](https://github.com/hatan4ik/simdream-website/releases/tag/v1.95.0).

### [v1.94.0](https://github.com/hatan4ik/simdream-website/releases/tag/v1.94.0) — 2026-12-18

#### Features

- **seo:** 7-locale commercial intent SEO, rich PageJsonLd, non-JS SSR parity, and llms.txt upgrade (PR 1/2) (#792) (1b0207f)

Deployment evidence: [GitHub Release](https://github.com/hatan4ik/simdream-website/releases/tag/v1.94.0).

### [v1.93.2](https://github.com/hatan4ik/simdream-website/releases/tag/v1.93.2) — 2026-12-18

#### Bug Fixes

- **checkout:** unify language, coupon URL, member name, birthDate, and Cart V2 prefill inheritance (#791) (42af009)

Deployment evidence: [GitHub Release](https://github.com/hatan4ik/simdream-website/releases/tag/v1.93.2).

### [v1.93.1](https://github.com/hatan4ik/simdream-website/releases/tag/v1.93.1) — 2026-12-18

#### Bug Fixes

- **booking:** preserve applied promo coupons across Wix cart draft resets (#789) (955bfb0)

Deployment evidence: [GitHub Release](https://github.com/hatan4ik/simdream-website/releases/tag/v1.93.1).

### [v1.93.0](https://github.com/hatan4ik/simdream-website/releases/tag/v1.93.0) — 2026-12-18

#### Features

- **blog:** publish 2 flagship 7-locale articles (Fear of Flying CBT & FAA Ground School) and sync 41-article corpus (#787) (7d49386)

Deployment evidence: [GitHub Release](https://github.com/hatan4ik/simdream-website/releases/tag/v1.93.0).

### [v1.92.0](https://github.com/hatan4ik/simdream-website/releases/tag/v1.92.0) — 2026-12-18

#### Features

- **blog:** add TOC anchors, AEO quick-answer/FAQ, RSS feed, named authors, and 7-locale CTAs (#784) (dc9a158)

Deployment evidence: [GitHub Release](https://github.com/hatan4ik/simdream-website/releases/tag/v1.92.0).

### [v1.91.0](https://github.com/hatan4ik/simdream-website/releases/tag/v1.91.0) — 2026-12-18

#### Features

- **seo:** harden SEO, AEO, and GEO structured data, crawlers, and 7-locale gift parity (#780) (0b2c4ac)

Deployment evidence: [GitHub Release](https://github.com/hatan4ik/simdream-website/releases/tag/v1.91.0).

### [v1.90.0](https://github.com/hatan4ik/simdream-website/releases/tag/v1.90.0) — 2026-12-18

#### Features

- **seo:** add 1200x630 progressive JPEG Open Graph preview cards (#777) (147790d)

Deployment evidence: [GitHub Release](https://github.com/hatan4ik/simdream-website/releases/tag/v1.90.0).

### [v1.89.1](https://github.com/hatan4ik/simdream-website/releases/tag/v1.89.1) — 2026-12-18

#### Bug Fixes

- **wave16:** restore Daylight contrast, fix Wave-2 World Trios & web-best-practices (#774) (b446d4c)

Deployment evidence: [GitHub Release](https://github.com/hatan4ik/simdream-website/releases/tag/v1.89.1).

### [v1.89.0](https://github.com/hatan4ik/simdream-website/releases/tag/v1.89.0) — 2026-12-18

#### Features

- **experiences:** add 12 Wave 2 90m World Trios, IFR Easter-Egg charts & 2 native staging add-ons (#772) (df0869d)

Deployment evidence: [GitHub Release](https://github.com/hatan4ik/simdream-website/releases/tag/v1.89.0).

### [v1.88.3](https://github.com/hatan4ik/simdream-website/releases/tag/v1.88.3) — 2026-12-18

#### Bug Fixes

- **ground-school:** editorial 7-locale copy rewrite removing raw FAA acronym clutter (#769) (8ff0d54)
- **wave15:** harden audit-gate, gift-cert/refund edge cases, and web-best-practices (#768) (88f9296)

Deployment evidence: [GitHub Release](https://github.com/hatan4ik/simdream-website/releases/tag/v1.88.3).

### [v1.88.2](https://github.com/hatan4ik/simdream-website/releases/tag/v1.88.2) — 2026-12-18

#### Bug Fixes

- **security:** harden /r/[code], key Wingman HMAC codes, and tighten checkout/SPI routes (#764) (a8d5f12)

Deployment evidence: [GitHub Release](https://github.com/hatan4ik/simdream-website/releases/tag/v1.88.2).

### [v1.88.1](https://github.com/hatan4ik/simdream-website/releases/tag/v1.88.1) — 2026-12-17

#### Bug Fixes

- Wave 14 #753-#757 hardening, modern-web-guidance upgrades & regression tests (#761) (63bc3ed)

Deployment evidence: [GitHub Release](https://github.com/hatan4ik/simdream-website/releases/tag/v1.88.1).

### [v1.88.0](https://github.com/hatan4ik/simdream-website/releases/tag/v1.88.0) — 2026-12-17

#### Features

- **gifts:** integrate framed 737 MAX cockpit vignette into boarding pass redeem stub (#757) (348d7c9)

Deployment evidence: [GitHub Release](https://github.com/hatan4ik/simdream-website/releases/tag/v1.88.0).

### [v1.87.0](https://github.com/hatan4ik/simdream-website/releases/tag/v1.87.0) — 2026-12-17

#### Features

- **gifts:** show calculated +2 year validity date on flight gift certificate boarding pass (#756) (57b35b2)

Deployment evidence: [GitHub Release](https://github.com/hatan4ik/simdream-website/releases/tag/v1.87.0).

### [v1.86.0](https://github.com/hatan4ik/simdream-website/releases/tag/v1.86.0) — 2026-12-17

#### Features

- **gifts,qr,book:** real scannable QR boarding pass, /r/[code] smart redeem, /book auto-apply & ₪1,200 parity (#755) (6a07add)
- **ground-school:** add FAA IFR and CPL tracks with full syllabi, 7-locale copy, and Wix Staging checkout (#753) (86c0c96)

Deployment evidence: [GitHub Release](https://github.com/hatan4ik/simdream-website/releases/tag/v1.86.0).

### [v1.85.0](https://github.com/hatan4ik/simdream-website/releases/tag/v1.85.0) — 2026-12-17

#### Features

- **ground-school:** align syllabus to PHAK Ch. 1–17, tier FAA library by rating, and polish 7-locale FAA copy (#749) (bde9c4c)

Deployment evidence: [GitHub Release](https://github.com/hatan4ik/simdream-website/releases/tag/v1.85.0).

### [v1.84.1](https://github.com/hatan4ik/simdream-website/releases/tag/v1.84.1) — 2026-12-17

#### Bug Fixes

- **gift-certs:** harden lifecycle, enforce coupon rules, and slim production modules (Wave 13 PR A) (#747) (7df6dbb)

Deployment evidence: [GitHub Release](https://github.com/hatan4ik/simdream-website/releases/tag/v1.84.1).

### [v1.84.0](https://github.com/hatan4ik/simdream-website/releases/tag/v1.84.0) — 2026-12-17

#### Features

- **gifts:** horizontal boarding pass under packages & (i) flight details modal (#745) (b50eff2)

Deployment evidence: [GitHub Release](https://github.com/hatan4ik/simdream-website/releases/tag/v1.84.0).

### [v1.83.0](https://github.com/hatan4ik/simdream-website/releases/tag/v1.83.0) — 2026-12-17

#### Features

- **gifts,wix:** price-locked Wix Coupons V2 gift certificates (30/60/90/120m), SDGC-* flow & /gifts UI (#738) (99d4ea7)

Deployment evidence: [GitHub Release](https://github.com/hatan4ik/simdream-website/releases/tag/v1.83.0).

### [v1.82.2](https://github.com/hatan4ik/simdream-website/releases/tag/v1.82.2) — 2026-12-17

#### Bug Fixes

- **wix:** keep lib/wix/http.ts CLI-safe without server-only for wix:check-blog-languages (#741) (358e8b8)

Deployment evidence: [GitHub Release](https://github.com/hatan4ik/simdream-website/releases/tag/v1.82.2).

### [v1.82.1](https://github.com/hatan4ik/simdream-website/releases/tag/v1.82.1) — 2026-12-17

#### Bug Fixes

- **wave12:** boarding pass & proxy polish, Wix pagination timeouts, form guards, and prod slimming (#736) (fe2e9c3)

Deployment evidence: [GitHub Release](https://github.com/hatan4ik/simdream-website/releases/tag/v1.82.1).

### [v1.82.0](https://github.com/hatan4ik/simdream-website/releases/tag/v1.82.0) — 2026-12-17

#### Features

- **i18n,ui:** native FAA ground-school localization across 7 locales & self-hosted Hebrew web fonts (#733) (dd2f4b1)

Deployment evidence: [GitHub Release](https://github.com/hatan4ik/simdream-website/releases/tag/v1.82.0).

### [v1.81.0](https://github.com/hatan4ik/simdream-website/releases/tag/v1.81.0) — 2026-12-17

#### Features

- **gifts:** redesign flight gift certificate as 7-palette boarding pass (#730) (1815c6a)

Deployment evidence: [GitHub Release](https://github.com/hatan4ik/simdream-website/releases/tag/v1.81.0).

### [v1.80.4](https://github.com/hatan4ik/simdream-website/releases/tag/v1.80.4) — 2026-12-17

#### Bug Fixes

- **loyalty,wix:** prevent Wingman settlement starvation & fail-closed loyalty hold replay (#727) (a7b85fc)

Deployment evidence: [GitHub Release](https://github.com/hatan4ik/simdream-website/releases/tag/v1.80.4).

### [v1.80.3](https://github.com/hatan4ik/simdream-website/releases/tag/v1.80.3) — 2026-12-16

#### Bug Fixes

- **refund,wix,ground-school:** resolve Wave-10 Must-Fix items #1-#4 (#724) (d3ab39d)

Deployment evidence: [GitHub Release](https://github.com/hatan4ik/simdream-website/releases/tag/v1.80.3).

### [v1.80.2](https://github.com/hatan4ik/simdream-website/releases/tag/v1.80.2) — 2026-12-16

#### Bug Fixes

- **refund,wix,scheduler:** resolve Wave-9 Must-Fix items #1-#7 (#721) (3278f50)

Deployment evidence: [GitHub Release](https://github.com/hatan4ik/simdream-website/releases/tag/v1.80.2).

### [v1.80.1](https://github.com/hatan4ik/simdream-website/releases/tag/v1.80.1) — 2026-12-16

#### Bug Fixes

- **refund,bookings,slots:** resolve Wave-8 Must-Fix items #1-#7 (#718) (cae346e)

Deployment evidence: [GitHub Release](https://github.com/hatan4ik/simdream-website/releases/tag/v1.80.1).

### [v1.80.0](https://github.com/hatan4ik/simdream-website/releases/tag/v1.80.0) — 2026-12-16

#### Features

- **fear-of-flying:** add CBT & Graduated Exposure Therapy, 5-level ladder, and ₪350 CBT Therapist add-on (#713) (fc85314)

Deployment evidence: [GitHub Release](https://github.com/hatan4ik/simdream-website/releases/tag/v1.80.0).

### [v1.79.0](https://github.com/hatan4ik/simdream-website/releases/tag/v1.79.0) — 2026-12-16

#### Features

- **refund:** align /refund calculator with full /rules cancellation and Chapter 7 policy (#714) (a5dda4b)

Deployment evidence: [GitHub Release](https://github.com/hatan4ik/simdream-website/releases/tag/v1.79.0).

### [v1.78.3](https://github.com/hatan4ik/simdream-website/releases/tag/v1.78.3) — 2026-12-16

#### Bug Fixes

- **runtime,ui,staging:** Wave 7 reviews pagination, refund race, loyalty horizon, SSoT & staging cache (#710) (3238a80)

Deployment evidence: [GitHub Release](https://github.com/hatan4ik/simdream-website/releases/tag/v1.78.3).

### [v1.78.2](https://github.com/hatan4ik/simdream-website/releases/tag/v1.78.2) — 2026-12-16

#### Bug Fixes

- **wix-apps,loyalty:** harden pricing/coupon SPIs, phone parity, health 504, and close high-risk test gaps (#705) (b03f808)

Deployment evidence: [GitHub Release](https://github.com/hatan4ik/simdream-website/releases/tag/v1.78.2).

### [v1.78.1](https://github.com/hatan4ik/simdream-website/releases/tag/v1.78.1) — 2026-12-15

#### Performance Improvements

- **worker:** offload blog slug map & Hebrew legal JSONs and harden static loader SSRF (#700) (85da02b)

Deployment evidence: [GitHub Release](https://github.com/hatan4ik/simdream-website/releases/tag/v1.78.1).

### [v1.78.0](https://github.com/hatan4ik/simdream-website/releases/tag/v1.78.0) — 2026-12-15

#### Features

- **ground-school:** update tuition to 5,400 ILS across site and tests (#697) (a20d6d6)

Deployment evidence: [GitHub Release](https://github.com/hatan4ik/simdream-website/releases/tag/v1.78.0).

### [v1.77.1](https://github.com/hatan4ik/simdream-website/releases/tag/v1.77.1) — 2026-12-15

#### Bug Fixes

- **staging:** cache static assets across contexts, retry subresource 429s, and wait for legal anchor scroll (#695) (d190f6d)

Deployment evidence: [GitHub Release](https://github.com/hatan4ik/simdream-website/releases/tag/v1.77.1).

### [v1.77.0](https://github.com/hatan4ik/simdream-website/releases/tag/v1.77.0) — 2026-12-15

#### Features

- **legal:** adopt 2026.12.2 (Rev2) Terms across all 7 locales and bump legal/consent versions (#693) (a7cb9ae)

Deployment evidence: [GitHub Release](https://github.com/hatan4ik/simdream-website/releases/tag/v1.77.0).

### [v1.76.1](https://github.com/hatan4ik/simdream-website/releases/tag/v1.76.1) — 2026-12-15

#### Bug Fixes

- **worker:** resolve trusted request host for static JSON fallback and drop workerd-incompatible force-cache (#690) (99022c4)

Deployment evidence: [GitHub Release](https://github.com/hatan4ik/simdream-website/releases/tag/v1.76.1).

### [v1.76.0](https://github.com/hatan4ik/simdream-website/releases/tag/v1.76.0) — 2026-12-15

#### Features

- **ground-school:** add 7-locale Why Study With Us 5-pillar section (#685) (b78f822)
- **refund:** upgrade /refund cancellation flow to /rules Chapter 4 engine (#686) (e02b827)

#### Bug Fixes

- **legal,refund:** align privacy policy, checkout validation, /gifts validity, refund rules, and staging legal check (#684) (2924929)

#### Performance Improvements

- **worker:** load SSR i18n namespaces from static assets and split legal UI copy into JSON namespaces (#683) (bf495dc)

Deployment evidence: [GitHub Release](https://github.com/hatan4ik/simdream-website/releases/tag/v1.76.0).

### [v1.75.0](https://github.com/hatan4ik/simdream-website/releases/tag/v1.75.0) — 2026-12-15

#### Features

- **legal:** adopt 2026.12 Terms across 7 locales and align checkout, /refund, Footer, and /gifts (#679) (403a7ee)

Deployment evidence: [GitHub Release](https://github.com/hatan4ik/simdream-website/releases/tag/v1.75.0).

### [v1.74.0](https://github.com/hatan4ik/simdream-website/releases/tag/v1.74.0) — 2026-12-14

#### Features

- **ground-school:** groom 8-week FAA syllabus, materials, Wix form & checkout (#675) (ee2dc2a)

Deployment evidence: [GitHub Release](https://github.com/hatan4ik/simdream-website/releases/tag/v1.74.0).

### [v1.73.2](https://github.com/hatan4ik/simdream-website/releases/tag/v1.73.2) — 2026-12-14

#### Bug Fixes

- **backend:** harden pagination/coupon-stacking/REST timeouts and prune dead scheduler/wix micro-files (#672) (4e1a60e)

Deployment evidence: [GitHub Release](https://github.com/hatan4ik/simdream-website/releases/tag/v1.73.2).

### [v1.73.1](https://github.com/hatan4ik/simdream-website/releases/tag/v1.73.1) — 2026-12-14

#### Bug Fixes

- **i18n:** complete Spanish translations, fix 7-locale fact-locks, and polish prestige copy (#668) (2194f5a)

Deployment evidence: [GitHub Release](https://github.com/hatan4ik/simdream-website/releases/tag/v1.73.1).

### [v1.73.0](https://github.com/hatan4ik/simdream-website/releases/tag/v1.73.0) — 2026-12-14

#### Features

- **home:** sharpen 8 Hero Spotlight carousel hooks across 7 locales around buyer psychology (#664) (eca8b09)

Deployment evidence: [GitHub Release](https://github.com/hatan4ik/simdream-website/releases/tag/v1.73.0).

### [v1.72.6](https://github.com/hatan4ik/simdream-website/releases/tag/v1.72.6) — 2026-12-14

#### Bug Fixes

- harden loyalty/coupon fail-closed guards, HMAC order, and WCAG/RTL/i18n defects (#654) (5e8878b)

Deployment evidence: [GitHub Release](https://github.com/hatan4ik/simdream-website/releases/tag/v1.72.6).

### [v1.72.5](https://github.com/hatan4ik/simdream-website/releases/tag/v1.72.5) — 2026-12-13

#### Performance Improvements

- **tests:** lazy-load Vitest setup and deduplicate cross-browser Playwright specs (#650) (c55ab12)

Deployment evidence: [GitHub Release](https://github.com/hatan4ik/simdream-website/releases/tag/v1.72.5).

### [v1.72.4](https://github.com/hatan4ik/simdream-website/releases/tag/v1.72.4) — 2026-12-13

#### Bug Fixes

- harden loyalty add-on claims, guest rank history, /gifts consent, and gift-card idempotency (#647) (e9dc387)

Deployment evidence: [GitHub Release](https://github.com/hatan4ik/simdream-website/releases/tag/v1.72.4).

### [v1.72.3](https://github.com/hatan4ik/simdream-website/releases/tag/v1.72.3) — 2026-12-13

#### Bug Fixes

- add /gifts checkout consent, harden /api/checkout, and polish /book responsive UX (#643) (5cbf8b7)

Deployment evidence: [GitHub Release](https://github.com/hatan4ik/simdream-website/releases/tag/v1.72.3).

### [v1.72.2](https://github.com/hatan4ik/simdream-website/releases/tag/v1.72.2) — 2026-12-13

#### Bug Fixes

- **ui,i18n:** fix RTL Crew Club Bidi, blog theme CSS/digits, and hero-spotlight JSON namespace (#640) (7b1302c)

Deployment evidence: [GitHub Release](https://github.com/hatan4ik/simdream-website/releases/tag/v1.72.2).

### [v1.72.1](https://github.com/hatan4ik/simdream-website/releases/tag/v1.72.1) — 2026-12-13

#### Bug Fixes

- **loyalty:** harden rank history, hold settlement, coupon guard, promo ledger, and Wix CLI pricing (#639) (0fd2ad3)

Deployment evidence: [GitHub Release](https://github.com/hatan4ik/simdream-website/releases/tag/v1.72.1).

### [v1.72.0](https://github.com/hatan4ik/simdream-website/releases/tag/v1.72.0) — 2026-12-13

#### Features

- **booking:** clean up mobile booking UX and unify checkout consent (#636) (7a21eb5)

Deployment evidence: [GitHub Release](https://github.com/hatan4ik/simdream-website/releases/tag/v1.72.0).

### [v1.71.0](https://github.com/hatan4ik/simdream-website/releases/tag/v1.71.0) — 2026-12-13

#### Features

- **home:** upgrade Hero Spotlight to 8-slide 7-locale editorial carousel (#633) (988022c)

#### Bug Fixes

- **blog:** strip full article bodies from /blog index SSR payload (#632) (99a8ca9)

Deployment evidence: [GitHub Release](https://github.com/hatan4ik/simdream-website/releases/tag/v1.71.0).

### [v1.70.0](https://github.com/hatan4ik/simdream-website/releases/tag/v1.70.0) — 2026-12-13

#### Features

- **home:** add live Google reviews social-proof slide to hero spotlight (#629) (8ace4ac)

Deployment evidence: [GitHub Release](https://github.com/hatan4ik/simdream-website/releases/tag/v1.70.0).

### [v1.69.0](https://github.com/hatan4ik/simdream-website/releases/tag/v1.69.0) — 2026-12-13

#### Features

- **home:** add 5-slide 4.5s Flight Deck Spotlight Carousel in HomeHero (#627) (9c34190)

Deployment evidence: [GitHub Release](https://github.com/hatan4ik/simdream-website/releases/tag/v1.69.0).

### [v1.68.4](https://github.com/hatan4ik/simdream-website/releases/tag/v1.68.4) — 2026-12-13

#### Bug Fixes

- **frontend:** harden SSR blog/experiences, RTL bidi, route intent, and subscription-passes i18n (#622) (cce6ea7)

Deployment evidence: [GitHub Release](https://github.com/hatan4ik/simdream-website/releases/tag/v1.68.4).

### [v1.68.3](https://github.com/hatan4ik/simdream-website/releases/tag/v1.68.3) — 2026-12-12

#### Bug Fixes

- **wix:** harden Bookings Reader V2, Contacts V4, and promo traceability (#621) (208f1e8)

Deployment evidence: [GitHub Release](https://github.com/hatan4ik/simdream-website/releases/tag/v1.68.3).

### [v1.68.2](https://github.com/hatan4ik/simdream-website/releases/tag/v1.68.2) — 2026-12-12

#### Bug Fixes

- **wix-pricing:** exempt PENDING re-prices from live grid gate and fail closed on booking pagination (#620) (fc4c3ab)

Deployment evidence: [GitHub Release](https://github.com/hatan4ik/simdream-website/releases/tag/v1.68.2).

### [v1.68.1](https://github.com/hatan4ik/simdream-website/releases/tag/v1.68.1) — 2026-12-12

#### Bug Fixes

- enforce live Wix availability in CLI pricing grid and SSR /&lt;lang&gt;/experiences (#614) (5339c95)

Deployment evidence: [GitHub Release](https://github.com/hatan4ik/simdream-website/releases/tag/v1.68.1).

### [v1.68.0](https://github.com/hatan4ik/simdream-website/releases/tag/v1.68.0) — 2026-12-12

#### Features

- **loyalty:** fix settled-hold/unapplied-claim reversals and add Wix promo traceability (#615) (333d05f)

Deployment evidence: [GitHub Release](https://github.com/hatan4ik/simdream-website/releases/tag/v1.68.0).

### [v1.67.2](https://github.com/hatan4ik/simdream-website/releases/tag/v1.67.2) — 2026-12-12

#### Bug Fixes

- **wix-app:** enforce schedule grid and loyalty hold-replay parity with handler tests (#602) (15cbe4c)

Deployment evidence: [GitHub Release](https://github.com/hatan4ik/simdream-website/releases/tag/v1.67.2).

### [v1.67.1](https://github.com/hatan4ik/simdream-website/releases/tag/v1.67.1) — 2026-12-12

#### Bug Fixes

- **frontend,ci:** split experience-routes i18n bundle, localize ARIA/RTL, fail-closed health cron, and lean cleanup (#601) (1f97f97)
- **loyalty:** harden hold replay, reversal retry, Wingman fail-closed checks, and plan earn (#600) (a09fef1)

Deployment evidence: [GitHub Release](https://github.com/hatan4ik/simdream-website/releases/tag/v1.67.1).

### [v1.67.0](https://github.com/hatan4ik/simdream-website/releases/tag/v1.67.0) — 2026-12-12

#### Features

- **booking:** promote 8 Chief Pilot World Trios to native Wix add-ons in Cockpit Upgrades & Route Add-Ons (#589) (6e42699)

#### Bug Fixes

- prevent older or non-loyalty bookings from blocking expired hold releases (#591) (80a55aa)
- resolve Wingman phone prior-booking checks via Contacts V4 contactId instead of non-filterable Bookings phone PII field (#590) (e935dff)

Deployment evidence: [GitHub Release](https://github.com/hatan4ik/simdream-website/releases/tag/v1.67.0).

### [v1.66.0](https://github.com/hatan4ik/simdream-website/releases/tag/v1.66.0) — 2026-12-11

#### Features

- **experiences:** add 8 Chief Pilot World Trios and 4 Flight Adventures across 7 locales (#586) (5fd707a)

Deployment evidence: [GitHub Release](https://github.com/hatan4ik/simdream-website/releases/tag/v1.66.0).

### [v1.65.5](https://github.com/hatan4ik/simdream-website/releases/tag/v1.65.5) — 2026-12-11

#### Bug Fixes

- **loyalty:** harden hold replay, webhook status, gift-card rollback, referrals, and blog backoff (#581) (ce08fb1)

Deployment evidence: [GitHub Release](https://github.com/hatan4ik/simdream-website/releases/tag/v1.65.5).

### [v1.65.4](https://github.com/hatan4ik/simdream-website/releases/tag/v1.65.4) — 2026-12-11

#### Bug Fixes

- **wix-app:** enforce promo-45 window, fail-loud webhook retries, strict claim parsing, and CLI parity tests (#579) (1f2f4a7)

Deployment evidence: [GitHub Release](https://github.com/hatan4ik/simdream-website/releases/tag/v1.65.4).

### [v1.65.3](https://github.com/hatan4ik/simdream-website/releases/tag/v1.65.3) — 2026-12-11

#### Bug Fixes

- **booking,i18n,ci:** fix slot races, i18n cache/copy, auth teardown, and secret-scan dispatch (#578) (e625680)

Deployment evidence: [GitHub Release](https://github.com/hatan4ik/simdream-website/releases/tag/v1.65.3).

### [v1.65.2](https://github.com/hatan4ik/simdream-website/releases/tag/v1.65.2) — 2026-12-11

#### Bug Fixes

- **wix:** harden eCom coupon-stacking guard for Crew Club loyalty coupons and Daytime Promo 45m (#577) (c3a8710)

Deployment evidence: [GitHub Release](https://github.com/hatan4ik/simdream-website/releases/tag/v1.65.2).

### [v1.65.1](https://github.com/hatan4ik/simdream-website/releases/tag/v1.65.1) — 2026-12-11

#### Bug Fixes

- **ci:** use pull_request trigger in enable-trusted-automerge for public repo (#572) (b320440)

Deployment evidence: [GitHub Release](https://github.com/hatan4ik/simdream-website/releases/tag/v1.65.1).

### [v1.65.0](https://github.com/hatan4ik/simdream-website/releases/tag/v1.65.0) — 2026-12-11

#### Features

- **wix:** track SimDream Birthday Pricing v5.0.0 CLI app and add HMAC CLI webhook verification (#568) (da11ee3)

Deployment evidence: [GitHub Release](https://github.com/hatan4ik/simdream-website/releases/tag/v1.65.0).

### [v1.64.0](https://github.com/hatan4ik/simdream-website/releases/tag/v1.64.0) — 2026-12-11

#### Features

- **experiences:** add lazy World Trio explainer modal across packages and booking (#566) (b8b2247)

Deployment evidence: [GitHub Release](https://github.com/hatan4ik/simdream-website/releases/tag/v1.64.0).

### [v1.63.2](https://github.com/hatan4ik/simdream-website/releases/tag/v1.63.2) — 2026-12-11

#### Bug Fixes

- **loyalty:** filter Wingman settlement orders by redeemed coupon IDs to prevent 504 timeouts (#563) (8c5d782)

Deployment evidence: [GitHub Release](https://github.com/hatan4ik/simdream-website/releases/tag/v1.63.2).

### [v1.63.1](https://github.com/hatan4ik/simdream-website/releases/tag/v1.63.1) — 2026-12-11

#### Performance Improvements

- **release:** ship 5-phase slimming architecture, semantic CSS & per-locale i18n bundles (#561) (d00804f)

Deployment evidence: [GitHub Release](https://github.com/hatan4ik/simdream-website/releases/tag/v1.63.1).

### [v1.63.0](https://github.com/hatan4ik/simdream-website/releases/tag/v1.63.0) — 2026-12-11

#### Features

- **gifts:** rename /vouchers to /gifts with 301 redirects and 7-locale copy cleanup (#555) (48b0f98)

#### Bug Fixes

- **book:** resolve all 14 Express Shop ponytail audit findings across UI, contrast, RTL/bidi, a11y, and 7-locale copy (#553) (d19d6a4)

Deployment evidence: [GitHub Release](https://github.com/hatan4ik/simdream-website/releases/tag/v1.63.0).

### [v1.62.1](https://github.com/hatan4ik/simdream-website/releases/tag/v1.62.1) — 2026-12-10

#### Bug Fixes

- **loyalty,dashboard:** resolve ponytail audit findings across Crew Club UI, Wix V1/V2 APIs & Wingman referrals (#551) (22f1461)

Deployment evidence: [GitHub Release](https://github.com/hatan4ik/simdream-website/releases/tag/v1.62.1).

### [v1.62.0](https://github.com/hatan4ik/simdream-website/releases/tag/v1.62.0) — 2026-12-10

#### Features

- **home,loyalty:** 7-locale 3DoF home copy, 2 jumpseats, unlimited gift cards & Wingman contacts upsert (#547) (ad4cc89)

Deployment evidence: [GitHub Release](https://github.com/hatan4ik/simdream-website/releases/tag/v1.62.0).

### [v1.61.0](https://github.com/hatan4ik/simdream-website/releases/tag/v1.61.0) — 2026-12-10

#### Features

- **dashboard:** redesign Flight Deck UX, harden Wix Gift Card/Coupon flow & sync docs (#545) (afa4df7)

Deployment evidence: [GitHub Release](https://github.com/hatan4ik/simdream-website/releases/tag/v1.61.0).

### [v1.60.0](https://github.com/hatan4ik/simdream-website/releases/tag/v1.60.0) — 2026-12-10

#### Features

- **offers,crew-club:** add BRAVO15 heroes offer, restructure /crew-club, and polish 7-locale copy (#542) (9501711)

Deployment evidence: [GitHub Release](https://github.com/hatan4ik/simdream-website/releases/tag/v1.60.0).

### [v1.59.0](https://github.com/hatan4ik/simdream-website/releases/tag/v1.59.0) — 2026-12-09

#### Features

- **ci:** add npm run gh:storage for GitHub Actions storage inventory and cleanup (#538) (a9624e3)

Deployment evidence: [GitHub Release](https://github.com/hatan4ik/simdream-website/releases/tag/v1.59.0).

### [v1.58.3](https://github.com/hatan4ik/simdream-website/releases/tag/v1.58.3) — 2026-12-09

#### Bug Fixes

- **loyalty,memory,ux:** resolve M1-M8 memory leaks and all 20 Round-16 ponytail-audit findings (#537) (129c2c5)

Deployment evidence: [GitHub Release](https://github.com/hatan4ik/simdream-website/releases/tag/v1.58.3).

### [v1.58.2](https://github.com/hatan4ik/simdream-website/releases/tag/v1.58.2) — 2026-12-09

#### Bug Fixes

- **loyalty,perf:** resolve all 19 Round-15 ponytail-audit findings (#535) (a00192f)

Deployment evidence: [GitHub Release](https://github.com/hatan4ik/simdream-website/releases/tag/v1.58.2).

### [v1.58.1](https://github.com/hatan4ik/simdream-website/releases/tag/v1.58.1) — 2026-12-09

#### Bug Fixes

- **loyalty,security,perf:** resolve audit #1-18 and add anonymous checkout guest benefit detection (#529) (2e0fe15)

Deployment evidence: [GitHub Release](https://github.com/hatan4ik/simdream-website/releases/tag/v1.58.1).

### [v1.58.0](https://github.com/hatan4ik/simdream-website/releases/tag/v1.58.0) — 2026-12-08

#### Features

- **loyalty:** Option 1 Flight Points economy, Crew Club guide table & psychology docs (#526) (0dae94a)

Deployment evidence: [GitHub Release](https://github.com/hatan4ik/simdream-website/releases/tag/v1.58.0).

### [v1.57.0](https://github.com/hatan4ik/simdream-website/releases/tag/v1.57.0) — 2026-12-08

#### Features

- **loyalty:** native Wix Loyalty Coupons, Option B gift card, Referral V1 & Hero callout (#524) (db96d5b)

Deployment evidence: [GitHub Release](https://github.com/hatan4ik/simdream-website/releases/tag/v1.57.0).

### [v1.56.1](https://github.com/hatan4ik/simdream-website/releases/tag/v1.56.1) — 2026-12-08

#### Bug Fixes

- **loyalty,security,perf:** resolve Round-13 ponytail-audit money, scale, auth, and bundle findings (#522) (98fbdb7)

Deployment evidence: [GitHub Release](https://github.com/hatan4ik/simdream-website/releases/tag/v1.56.1).

### [v1.56.0](https://github.com/hatan4ik/simdream-website/releases/tag/v1.56.0) — 2026-12-08

#### Features

- **ui:** sync docs, fix mobile/tablet parity, add hover depth, and improve typography readability (#520) (3c012b8)

Deployment evidence: [GitHub Release](https://github.com/hatan4ik/simdream-website/releases/tag/v1.56.0).

### [v1.55.1](https://github.com/hatan4ik/simdream-website/releases/tag/v1.55.1) — 2026-12-08

#### Bug Fixes

- **loyalty:** use GET /pricing-plans/v2/orders for rank history and health probe (#518) (eaca4cc)

Deployment evidence: [GitHub Release](https://github.com/hatan4ik/simdream-website/releases/tag/v1.55.1).

### [v1.55.0](https://github.com/hatan4ik/simdream-website/releases/tag/v1.55.0) — 2026-12-08

#### Features

- **loyalty:** implement Plan B Flight Track 1:1 earn, ₪300 flight cap, and non-stackable ₪200/₪800 vouchers across 7 locales (#516) (c0f42a2)

Deployment evidence: [GitHub Release](https://github.com/hatan4ik/simdream-website/releases/tag/v1.55.0).

### [v1.54.1](https://github.com/hatan4ik/simdream-website/releases/tag/v1.54.1) — 2026-12-08

#### Bug Fixes

- **loyalty:** migrate Wix Loyalty REST calls to live V1 endpoints and schemas (#514) (95f1b19)

Deployment evidence: [GitHub Release](https://github.com/hatan4ik/simdream-website/releases/tag/v1.54.1).

### [v1.54.0](https://github.com/hatan4ik/simdream-website/releases/tag/v1.54.0) — 2026-12-07

#### Features

- **loyalty:** harden Burn Path #3 add-on binding, claim cache, dashboard ledger, SendGrid referral email, live Wix health probe, and maintenance cron (#512) (2db52b5)

Deployment evidence: [GitHub Release](https://github.com/hatan4ik/simdream-website/releases/tag/v1.54.0).

### [v1.53.0](https://github.com/hatan4ik/simdream-website/releases/tag/v1.53.0) — 2026-12-07

#### Features

- **loyalty:** complete Phase 2 Wingman referrals, off-peak cockpit upgrades, perks UI, and Phase C staging loyalty QA (#509) (dd757a9)
- **vouchers:** polish 7-locale gift voucher lead copy (#508) (653b9cc)

Deployment evidence: [GitHub Release](https://github.com/hatan4ik/simdream-website/releases/tag/v1.53.0).

### [v1.52.0](https://github.com/hatan4ik/simdream-website/releases/tag/v1.52.0) — 2026-12-07

#### Features

- **loyalty:** add Phase 1.5 Wix order webhooks, abandoned-hold reconciliation, and dual-metric 24m Crew Rank sync (#506) (2088343)

Deployment evidence: [GitHub Release](https://github.com/hatan4ik/simdream-website/releases/tag/v1.52.0).

### [v1.51.1](https://github.com/hatan4ik/simdream-website/releases/tag/v1.51.1) — 2026-12-07

#### Bug Fixes

- **scheduler:** fix Wix capacity-preserving slot wipeouts, tight-window 2x packing, Blocked Time splits, and tight Kantorovich rescue (#504) (053921d)

Deployment evidence: [GitHub Release](https://github.com/hatan4ik/simdream-website/releases/tag/v1.51.1).

### [v1.51.0](https://github.com/hatan4ik/simdream-website/releases/tag/v1.51.0) — 2026-12-07

#### Features

- **reviews:** support full-scroll Google Business Profile paginated reviews (#497) (d958479)

Deployment evidence: [GitHub Release](https://github.com/hatan4ik/simdream-website/releases/tag/v1.51.0).

### [v1.50.1](https://github.com/hatan4ik/simdream-website/releases/tag/v1.50.1) — 2026-12-07

#### Bug Fixes

- **reviews:** refresh Google rating to 5.0 (459 reviews) (#501) (d542a79)

Deployment evidence: [GitHub Release](https://github.com/hatan4ik/simdream-website/releases/tag/v1.50.1).

### [v1.50.0](https://github.com/hatan4ik/simdream-website/releases/tag/v1.50.0) — 2026-12-07

#### Features

- **loyalty:** implement Crew Club Phase 1 Wix Loyalty V2 backend, pricing claims, and member/booking flows (#499) (75ebae0)

Deployment evidence: [GitHub Release](https://github.com/hatan4ik/simdream-website/releases/tag/v1.50.0).

### [v1.49.0](https://github.com/hatan4ik/simdream-website/releases/tag/v1.49.0) — 2026-12-07

#### Features

- **home:** add 90m 4th package card and 7-locale commercial copy polish (#495) (5e4d0ca)

Deployment evidence: [GitHub Release](https://github.com/hatan4ik/simdream-website/releases/tag/v1.49.0).

### [v1.48.0](https://github.com/hatan4ik/simdream-website/releases/tag/v1.48.0) — 2026-12-07

#### Features

- **loyalty:** add 7-language /crew-club page, site placements, SEO, and /rules Clause 16 (#494) (41650ae)

Deployment evidence: [GitHub Release](https://github.com/hatan4ik/simdream-website/releases/tag/v1.48.0).

### [v1.47.0](https://github.com/hatan4ik/simdream-website/releases/tag/v1.47.0) — 2026-12-07

#### Features

- **seo:** optimize 7-language metadata, hreflang sitemap, JSON-LD and AI llms.txt (#490) (22e5c5b)

Deployment evidence: [GitHub Release](https://github.com/hatan4ik/simdream-website/releases/tag/v1.47.0).

### [v1.46.2](https://github.com/hatan4ik/simdream-website/releases/tag/v1.46.2) — 2026-12-06

#### Bug Fixes

- **security:** resolve Round-12 audit bugs, auth/refund hardening, Wix resilience, and regression tests (#488) (7428ca5)

Deployment evidence: [GitHub Release](https://github.com/hatan4ik/simdream-website/releases/tag/v1.46.2).

### [v1.46.1](https://github.com/hatan4ik/simdream-website/releases/tag/v1.46.1) — 2026-12-06

#### Bug Fixes

- **i18n:** apply 7-locale copy audit, hardware/deliverables fact-locks, SEO & footer hygiene (#486) (2b52d69)

Deployment evidence: [GitHub Release](https://github.com/hatan4ik/simdream-website/releases/tag/v1.46.1).

### [v1.46.0](https://github.com/hatan4ik/simdream-website/releases/tag/v1.46.0) — 2026-12-06

#### Features

- **i18n:** clarify 1:1 simulator copy and translate /rules clauses 1-12 into all 7 locales (#483) (ea04230)

Deployment evidence: [GitHub Release](https://github.com/hatan4ik/simdream-website/releases/tag/v1.46.0).

### [v1.45.1](https://github.com/hatan4ik/simdream-website/releases/tag/v1.45.1) — 2026-12-06

#### Bug Fixes

- **i18n:** polish 7-locale booking blueprint copy and fact-lock modal inclusions (#481) (02b3cbc)

Deployment evidence: [GitHub Release](https://github.com/hatan4ik/simdream-website/releases/tag/v1.45.1).

### [v1.45.0](https://github.com/hatan4ik/simdream-website/releases/tag/v1.45.0) — 2026-12-05

#### Features

- **home:** refine home art direction with split-stage hero and cleaner visual hierarchy (#479) (1f1c4d2)

Deployment evidence: [GitHub Release](https://github.com/hatan4ik/simdream-website/releases/tag/v1.45.0).

### [v1.44.0](https://github.com/hatan4ik/simdream-website/releases/tag/v1.44.0) — 2026-12-05

#### Features

- **copy:** polish 7-locale conversion copy across home, experiences, vouchers, and offers (#477) (f3575fb)

Deployment evidence: [GitHub Release](https://github.com/hatan4ik/simdream-website/releases/tag/v1.44.0).

### [v1.43.1](https://github.com/hatan4ik/simdream-website/releases/tag/v1.43.1) — 2026-12-05

#### Performance Improvements

- **ci:** slim private-repo CI/CD pipeline, optimize Vitest, and deduplicate Playwright suites (#475) (e3bf3de)

Deployment evidence: [GitHub Release](https://github.com/hatan4ik/simdream-website/releases/tag/v1.43.1).

### [v1.43.0](https://github.com/hatan4ik/simdream-website/releases/tag/v1.43.0) — 2026-12-05

#### Features

- **i18n:** evolve simdream-copy-i18n skills hub, dual-agent sync, and CI linguistic guards (#472) (b8ed58e)

#### Bug Fixes

- **audit:** sync all docs to v1.42.4 and resolve Round-11 findings #1-#20 (#471) (d30c8f3)

Deployment evidence: [GitHub Release](https://github.com/hatan4ik/simdream-website/releases/tag/v1.43.0).

### [v1.42.4](https://github.com/hatan4ik/simdream-website/releases/tag/v1.42.4) — 2026-12-05

#### Bug Fixes

- apply Round-10 ponytail-audit fixes (#1-#20), sync lockfile and docs (#461) (0011716)

Deployment evidence: [GitHub Release](https://github.com/hatan4ik/simdream-website/releases/tag/v1.42.4).

### [v1.42.3](https://github.com/hatan4ik/simdream-website/releases/tag/v1.42.3) — 2026-12-05

#### Bug Fixes

- **qa:** harden sweep.mjs CLI/JSON guards and deduplicate oracle date/time parsers (#459) (7e72c70)

Deployment evidence: [GitHub Release](https://github.com/hatan4ik/simdream-website/releases/tag/v1.42.3).

### [v1.42.2](https://github.com/hatan4ik/simdream-website/releases/tag/v1.42.2) — 2026-12-04

#### Bug Fixes

- **qa:** resolve all 10 CodeQL alerts in scripts/booking-qa (#457) (de25178)

Deployment evidence: [GitHub Release](https://github.com/hatan4ik/simdream-website/releases/tag/v1.42.2).

### [v1.42.1](https://github.com/hatan4ik/simdream-website/releases/tag/v1.42.1) — 2026-12-04

#### Bug Fixes

- **ci:** fix install-playwright browser input and add 429 hash-reload backoff for post-deploy staging checks (#454) (e2086f4)

Deployment evidence: [GitHub Release](https://github.com/hatan4ik/simdream-website/releases/tag/v1.42.1).

### [v1.42.0](https://github.com/hatan4ik/simdream-website/releases/tag/v1.42.0) — 2026-12-04

#### Features

- **ci:** add automated post-tag staging verification suite and fix WebKit E2E flakes (#452) (077dacb)

#### Bug Fixes

- resolve Round-9 Should/Nice & Lean audit findings (#9–#20) (#451) (cc3e65b)

Deployment evidence: [GitHub Release](https://github.com/hatan4ik/simdream-website/releases/tag/v1.42.0).

### [v1.41.5](https://github.com/hatan4ik/simdream-website/releases/tag/v1.41.5) — 2026-12-04

#### Bug Fixes

- resolve Round-9 Must Fix bugs (#1–#8) (#449) (1dbe010)

Deployment evidence: [GitHub Release](https://github.com/hatan4ik/simdream-website/releases/tag/v1.41.5).

### [v1.41.4](https://github.com/hatan4ik/simdream-website/releases/tag/v1.41.4) — 2026-12-04

#### Bug Fixes

- **wix:** show signed-in member bookings on /dashboard via Bookings Reader V2 (#447) (f921dca)

Deployment evidence: [GitHub Release](https://github.com/hatan4ik/simdream-website/releases/tag/v1.41.4).

### [v1.41.3](https://github.com/hatan4ik/simdream-website/releases/tag/v1.41.3) — 2026-12-04

#### Bug Fixes

- resolve Round-8 Should/Nice fixes (#12–#20) and prune 1.4k lines of dead code (#442) (868321f)
- resolve Wix member login regression and Round-8 Must Fix bugs (#0–#11) (#441) (8496094)

Deployment evidence: [GitHub Release](https://github.com/hatan4ik/simdream-website/releases/tag/v1.41.3).

### [v1.41.2](https://github.com/hatan4ik/simdream-website/releases/tag/v1.41.2) — 2026-12-03

#### Bug Fixes

- **wix:** resolve Round-7 checkout, calendar, bfcache, birthday and i18n bugs (#438) (6c88e25)

Deployment evidence: [GitHub Release](https://github.com/hatan4ik/simdream-website/releases/tag/v1.41.2).

### [v1.41.1](https://github.com/hatan4ik/simdream-website/releases/tag/v1.41.1) — 2026-12-02

#### Bug Fixes

- **checkout:** wire atomic card-hold RPC and drop stale Dependabot ignore (#430) (f8c8732)

Deployment evidence: [GitHub Release](https://github.com/hatan4ik/simdream-website/releases/tag/v1.41.1).

### [v1.41.0](https://github.com/hatan4ik/simdream-website/releases/tag/v1.41.0) — 2026-12-02

#### Features

- **booking:** fast-track World Trios (90m/₪850) & use mission names on /book (#423) (edd8420)

#### Bug Fixes

- resolve all 20 Round-6 audit findings (Wix, security, booking UX, DB, performance) (#427) (4dbaa0d)
- **security:** accept Wix immutable preview prefix of receiving wix-site-host origin (#424) (c0c313a)

Deployment evidence: [GitHub Release](https://github.com/hatan4ik/simdream-website/releases/tag/v1.41.0).

### [v1.40.17](https://github.com/hatan4ik/simdream-website/releases/tag/v1.40.17) — 2026-12-01

#### Bug Fixes

- harden Wix auth, adventure persistence, checkout UX & CI reliability (#421) (f7c860b)

Deployment evidence: [GitHub Release](https://github.com/hatan4ik/simdream-website/releases/tag/v1.40.17).

### [v1.40.16](https://github.com/hatan4ik/simdream-website/releases/tag/v1.40.16) — 2026-12-01

#### Bug Fixes

- unblock Wix TLS-proxied same-origin POSTs and link Flight Adventures to /book checkout (#418) (847ce8d)

Deployment evidence: [GitHub Release](https://github.com/hatan4ik/simdream-website/releases/tag/v1.40.16).

### [v1.40.15](https://github.com/hatan4ik/simdream-website/releases/tag/v1.40.15) — 2026-12-01

#### Bug Fixes

- polish API error hygiene, admin feedback, blog loader, and GENESIS contact access (#416) (5087704)

Deployment evidence: [GitHub Release](https://github.com/hatan4ik/simdream-website/releases/tag/v1.40.15).

### [v1.40.14](https://github.com/hatan4ik/simdream-website/releases/tag/v1.40.14) — 2026-12-01

#### Bug Fixes

- resolve round-3 audit findings 1-10 and sync docs (#413) (c6e3273)

Deployment evidence: [GitHub Release](https://github.com/hatan4ik/simdream-website/releases/tag/v1.40.14).

### [v1.40.13](https://github.com/hatan4ik/simdream-website/releases/tag/v1.40.13) — 2026-12-01

#### Bug Fixes

- resolve round-2 audit findings 2-13 and sync docs (#411) (ce4bb08)

Deployment evidence: [GitHub Release](https://github.com/hatan4ik/simdream-website/releases/tag/v1.40.13).

### [v1.40.12](https://github.com/hatan4ik/simdream-website/releases/tag/v1.40.12) — 2026-12-01

#### Bug Fixes

- resolve audit findings 1-20 across Wix, auth, security, DB, and bundles (#409) (cd84296)

Deployment evidence: [GitHub Release](https://github.com/hatan4ik/simdream-website/releases/tag/v1.40.12).

### [v1.40.11](https://github.com/hatan4ik/simdream-website/releases/tag/v1.40.11) — 2026-11-30

#### Bug Fixes

- harden Wix availability, checkout isolation, fan-out, public forms, and Worker/Stripe reliability (#406) (c207d3e)

Deployment evidence: [GitHub Release](https://github.com/hatan4ik/simdream-website/releases/tag/v1.40.11).

### [v1.40.10](https://github.com/hatan4ik/simdream-website/releases/tag/v1.40.10) — 2026-11-30

#### Bug Fixes

- **wix:** fail closed on missing reader cursor and replace voucher probe with read-only verify (#402) (423313b)

Deployment evidence: [GitHub Release](https://github.com/hatan4ik/simdream-website/releases/tag/v1.40.10).

### [v1.40.9](https://github.com/hatan4ik/simdream-website/releases/tag/v1.40.9) — 2026-11-30

#### Bug Fixes

- **reviews:** refresh Google rating to 5.0 (455 reviews) (#401) (ec24fb7)

Deployment evidence: [GitHub Release](https://github.com/hatan4ik/simdream-website/releases/tag/v1.40.9).

### [v1.40.8](https://github.com/hatan4ik/simdream-website/releases/tag/v1.40.8) — 2026-11-30

#### Bug Fixes

- **booking:** step Wix departures by service duration inside free windows (#398) (1f8b432)

Deployment evidence: [GitHub Release](https://github.com/hatan4ik/simdream-website/releases/tag/v1.40.8).

### [v1.40.7](https://github.com/hatan4ik/simdream-website/releases/tag/v1.40.7) — 2026-11-30

#### Bug Fixes

- **wix:** use valid $and Bookings Reader filter and managed-app OAuth2 token (#396) (17491a0)

Deployment evidence: [GitHub Release](https://github.com/hatan4ik/simdream-website/releases/tag/v1.40.7).

### [v1.40.6](https://github.com/hatan4ik/simdream-website/releases/tag/v1.40.6) — 2026-11-30

#### Bug Fixes

- **booking:** preserve Wix capacity across occupied slots (#394) (5289c99)

Deployment evidence: [GitHub Release](https://github.com/hatan4ik/simdream-website/releases/tag/v1.40.6).

### [v1.40.5](https://github.com/hatan4ik/simdream-website/releases/tag/v1.40.5) — 2026-11-29

#### Bug Fixes

- **booking:** align Wix birthday pricing for 120m upgrades and Extra Seat (#389) (5eac539)

Deployment evidence: [GitHub Release](https://github.com/hatan4ik/simdream-website/releases/tag/v1.40.5).

### [v1.40.4](https://github.com/hatan4ik/simdream-website/releases/tag/v1.40.4) — 2026-11-29

#### Bug Fixes

- **booking:** sell the 45-minute promotion from 10:00 to 18:00 inclusive (#391) (7d77dc2)

Deployment evidence: [GitHub Release](https://github.com/hatan4ik/simdream-website/releases/tag/v1.40.4).

### [v1.40.3](https://github.com/hatan4ik/simdream-website/releases/tag/v1.40.3) — 2026-11-29

#### Bug Fixes

- **wix:** offer and price re-anchored start times while the pricing provider is on (#388) (14564d7)

Deployment evidence: [GitHub Release](https://github.com/hatan4ik/simdream-website/releases/tag/v1.40.3).

### [v1.40.2](https://github.com/hatan4ik/simdream-website/releases/tag/v1.40.2) — 2026-11-29

#### Bug Fixes

- **home:** follow-ups from the verification of #383 (#385) (926c5e7)

Deployment evidence: [GitHub Release](https://github.com/hatan4ik/simdream-website/releases/tag/v1.40.2).

### [v1.40.1](https://github.com/hatan4ik/simdream-website/releases/tag/v1.40.1) — 2026-11-29

#### Bug Fixes

- **home:** translate the readouts, free the hero from the cookie notice, mark the featured card by day (#383) (8ed408e)

Deployment evidence: [GitHub Release](https://github.com/hatan4ik/simdream-website/releases/tag/v1.40.1).

### [v1.40.0](https://github.com/hatan4ik/simdream-website/releases/tag/v1.40.0) — 2026-11-28

#### Features

- **marketing:** wire authentic Tel Aviv 737 MAX cockpit photography and muted approach loop (#381) (e86f54a)

Deployment evidence: [GitHub Release](https://github.com/hatan4ik/simdream-website/releases/tag/v1.40.0).

### [v1.39.0](https://github.com/hatan4ik/simdream-website/releases/tag/v1.39.0) — 2026-11-28

#### Features

- **marketing:** add performance-safe cockpit media frame, route visual switcher, and external reel teasers (#377) (8eb7bff)

Deployment evidence: [GitHub Release](https://github.com/hatan4ik/simdream-website/releases/tag/v1.39.0).

### [v1.38.1](https://github.com/hatan4ik/simdream-website/releases/tag/v1.38.1) — 2026-11-28

#### Bug Fixes

- **home:** repair the elements release 1.37.0 shipped visibly broken (#376) (f01a719)

Deployment evidence: [GitHub Release](https://github.com/hatan4ik/simdream-website/releases/tag/v1.38.1).

### [v1.38.0](https://github.com/hatan4ik/simdream-website/releases/tag/v1.38.0) — 2026-11-28

#### Features

- **home:** group the route gate into two sets led by Experiences and PRO (#368) (4e0ee3d)

Deployment evidence: [GitHub Release](https://github.com/hatan4ik/simdream-website/releases/tag/v1.38.0).

### [v1.37.0](https://github.com/hatan4ik/simdream-website/releases/tag/v1.37.0) — 2026-11-27

#### Features

- **home:** upgrade visual hierarchy and telemetry aesthetics with art direction (#361) (2136265)

Deployment evidence: [GitHub Release](https://github.com/hatan4ik/simdream-website/releases/tag/v1.37.0).

### [v1.36.1](https://github.com/hatan4ik/simdream-website/releases/tag/v1.36.1) — 2026-11-27

#### Bug Fixes

- **release:** attest the Verify run without GitHub's status list filter (#362) (d290733)

Deployment evidence: [GitHub Release](https://github.com/hatan4ik/simdream-website/releases/tag/v1.36.1).

### [v1.36.0](https://github.com/hatan4ik/simdream-website/releases/tag/v1.36.0) — 2026-11-27

#### Features

- **security:** add a self-closing diagnostic for the client address header (#357) (70a8122)

#### Bug Fixes

- **security:** close the file-race code-scanning findings and record the triage (#359) (89cf93b)

Deployment evidence: [GitHub Release](https://github.com/hatan4ik/simdream-website/releases/tag/v1.36.0).

### [v1.35.2](https://github.com/hatan4ik/simdream-website/releases/tag/v1.35.2) — 2026-11-27

#### Performance Improvements

- **book:** server-render the first booking step instead of a placeholder (#356) (ed1b0d4)

Deployment evidence: [GitHub Release](https://github.com/hatan4ik/simdream-website/releases/tag/v1.35.2).

### [v1.35.1](https://github.com/hatan4ik/simdream-website/releases/tag/v1.35.1) — 2026-11-27

#### Performance Improvements

- **bundle:** load the Supabase SDK in the browser on first use (#351) (17dcab4)

Deployment evidence: [GitHub Release](https://github.com/hatan4ik/simdream-website/releases/tag/v1.35.1).

### [v1.35.0](https://github.com/hatan4ik/simdream-website/releases/tag/v1.35.0) — 2026-11-27

#### Features

- **security:** throttle the two Wix checkout starts per client address (#348) (5f38dce)

#### Bug Fixes

- **security:** refuse a locked-out address even with the correct admin password (#347) (7432a9c)

#### Performance Improvements

- **auth:** ask Supabase only for a token that can be a Supabase token (#350) (5af2e04)
- **db:** read one day's bookings for per-day questions (#345) (7202824)

Deployment evidence: [GitHub Release](https://github.com/hatan4ik/simdream-website/releases/tag/v1.35.0).

### [v1.34.2](https://github.com/hatan4ik/simdream-website/releases/tag/v1.34.2) — 2026-11-26

#### Performance Improvements

- **reliability:** deadlines on idempotent reads, overlapped checkout and slot reads (#341) (5da78dc)

Deployment evidence: [GitHub Release](https://github.com/hatan4ik/simdream-website/releases/tag/v1.34.2).

### [v1.34.1](https://github.com/hatan4ik/simdream-website/releases/tag/v1.34.1) — 2026-11-26

#### Performance Improvements

- **i18n:** paint the server HTML at once unless a language hand-over needs hiding (#339) (305a448)

Deployment evidence: [GitHub Release](https://github.com/hatan4ik/simdream-website/releases/tag/v1.34.1).

### [v1.34.0](https://github.com/hatan4ik/simdream-website/releases/tag/v1.34.0) — 2026-11-25

#### Features

- **checkout:** move birth date under contact fields, remove experience level, and display all scrollable Google reviews (#337) (4481468)
- **discounts:** implement Option A tiered birthday discounts (#336) (9712515)

Deployment evidence: [GitHub Release](https://github.com/hatan4ik/simdream-website/releases/tag/v1.34.0).

### [v1.33.0](https://github.com/hatan4ik/simdream-website/releases/tag/v1.33.0) — 2026-11-25

#### Features

- **home:** elevate route gate storytelling, visual hierarchy, and layout rhythm (#334) (51a18c0)
- **home:** modularize homepage into 6-funnel intent route gate (#333) (5c21da2)

Deployment evidence: [GitHub Release](https://github.com/hatan4ik/simdream-website/releases/tag/v1.33.0).

### [v1.32.6](https://github.com/hatan4ik/simdream-website/releases/tag/v1.32.6) — 2026-11-25

#### Bug Fixes

- **legal:** render the Hebrew rules and privacy text in the first HTML so no clause id is ever duplicated (#329) (25d06f8)

Deployment evidence: [GitHub Release](https://github.com/hatan4ik/simdream-website/releases/tag/v1.32.6).

### [v1.32.5](https://github.com/hatan4ik/simdream-website/releases/tag/v1.32.5) — 2026-11-24

#### Bug Fixes

- **wix:** never fall back to local blog articles silently, verify a translated article after a publish, document it (#326) (36eca72)

Deployment evidence: [GitHub Release](https://github.com/hatan4ik/simdream-website/releases/tag/v1.32.5).

### [v1.32.4](https://github.com/hatan4ik/simdream-website/releases/tag/v1.32.4) — 2026-11-24

#### Bug Fixes

- **wix:** query blog posts by slug with $eq so translated articles stop falling back to Hebrew (#324) (1e778fc)

Deployment evidence: [GitHub Release](https://github.com/hatan4ik/simdream-website/releases/tag/v1.32.4).

### [v1.32.3](https://github.com/hatan4ik/simdream-website/releases/tag/v1.32.3) — 2026-11-24

#### Bug Fixes

- **blog:** stop the article page bouncing between translations on a language mismatch (#322) (cb44986)
- **hooks:** judge the repository a commit targets, not the shell's start directory (#321) (b8a4fe5)

Deployment evidence: [GitHub Release](https://github.com/hatan4ik/simdream-website/releases/tag/v1.32.3).

### [v1.32.2](https://github.com/hatan4ik/simdream-website/releases/tag/v1.32.2) — 2026-11-24

#### Bug Fixes

- **deps:** override @node-minify/core glob to 14.0.6 to clear minimatch advisories (#318) (ef73198)

Deployment evidence: [GitHub Release](https://github.com/hatan4ik/simdream-website/releases/tag/v1.32.2).

### [v1.32.1](https://github.com/hatan4ik/simdream-website/releases/tag/v1.32.1) — 2026-11-24

#### Bug Fixes

- **wix:** pin @opennextjs/cloudflare to 1.20.16 and guard the cookie bundle (#310) (f014941)

Deployment evidence: [GitHub Release](https://github.com/hatan4ik/simdream-website/releases/tag/v1.32.1).

### [v1.32.0](https://github.com/hatan4ik/simdream-website/releases/tag/v1.32.0) — 2026-11-23

#### Features

- **wix:** add benefit pool duplicate guard, align documentation, and update slot study (#306) (b88939b)

Deployment evidence: [GitHub Release](https://github.com/hatan4ik/simdream-website/releases/tag/v1.32.0).

### [v1.31.2](https://github.com/hatan4ik/simdream-website/releases/tag/v1.31.2) — 2026-11-23

#### Bug Fixes

- **reviews:** refresh Google rating to 5.0 (446 reviews) (#301) (7f4dd72)

Deployment evidence: [GitHub Release](https://github.com/hatan4ik/simdream-website/releases/tag/v1.31.2).

### [v1.31.1](https://github.com/hatan4ik/simdream-website/releases/tag/v1.31.1) — 2026-11-19

#### Bug Fixes

- **booking:** sync audit drifts, judge upgraded 45m birthday in local checkout (#284) (49ec23f)

Deployment evidence: [GitHub Release](https://github.com/hatan4ik/simdream-website/releases/tag/v1.31.1).

### [v1.31.0](https://github.com/hatan4ik/simdream-website/releases/tag/v1.31.0) — 2026-11-18

#### Features

- **booking:** switch promo tier upgrades to upgraded duration grid (Option A) (#279) (dfdedc8)

Deployment evidence: [GitHub Release](https://github.com/hatan4ik/simdream-website/releases/tag/v1.31.0).

### [v1.30.2](https://github.com/hatan4ik/simdream-website/releases/tag/v1.30.2) — 2026-11-18

#### Bug Fixes

- **booking:** judge the birthday discount on the upgraded tier, highlight the bare Discounted Promotion (#281) (ca6cd14)
- **wix:** PRO plan env keys and valid pricing-plan create payload (#280) (1c51470)

Deployment evidence: [GitHub Release](https://github.com/hatan4ik/simdream-website/releases/tag/v1.30.2).

### [v1.30.1](https://github.com/hatan4ik/simdream-website/releases/tag/v1.30.1) — 2026-11-18

#### Bug Fixes

- **booking:** resolve promo-upgrade Wix 409s, Saturday pricing/grid parity, and closing-tail recovery (#276) (bb01503)

Deployment evidence: [GitHub Release](https://github.com/hatan4ik/simdream-website/releases/tag/v1.30.1).

### [v1.30.0](https://github.com/hatan4ik/simdream-website/releases/tag/v1.30.0) — 2026-11-18

#### Features

- **booking:** add smart promotional tier bump-up ladder, 120m ₪1,200 pack, flat ₪850 90m pricing, and friction-free 7-language copy (#271) (b5154c1)

Deployment evidence: [GitHub Release](https://github.com/hatan4ik/simdream-website/releases/tag/v1.30.0).

### [v1.29.17](https://github.com/hatan4ik/simdream-website/releases/tag/v1.29.17) — 2026-11-17

#### Bug Fixes

- **wix:** reserve add-on time in Wix and offer the next session 15 minutes after a booking (#269) (9998590)

Deployment evidence: [GitHub Release](https://github.com/hatan4ik/simdream-website/releases/tag/v1.29.17).

### [v1.29.16](https://github.com/hatan4ik/simdream-website/releases/tag/v1.29.16) — 2026-11-17

#### Bug Fixes

- **forms:** make browser autofill fill the voucher and refund forms, tidy inputs and viewport height (#266) (e1221cb)

Deployment evidence: [GitHub Release](https://github.com/hatan4ik/simdream-website/releases/tag/v1.29.16).

### [v1.29.15](https://github.com/hatan4ik/simdream-website/releases/tag/v1.29.15) — 2026-11-17

#### Bug Fixes

- **theme:** follow the active theme for native UI and the Clean Studio scrollbar (#262) (13e49ea)

Deployment evidence: [GitHub Release](https://github.com/hatan4ik/simdream-website/releases/tag/v1.29.15).

### [v1.29.14](https://github.com/hatan4ik/simdream-website/releases/tag/v1.29.14) — 2026-11-17

#### Bug Fixes

- **forms:** announce name, email and phone to browser autofill (#261) (905efec)

Deployment evidence: [GitHub Release](https://github.com/hatan4ik/simdream-website/releases/tag/v1.29.14).

### [v1.29.13](https://github.com/hatan4ik/simdream-website/releases/tag/v1.29.13) — 2026-11-17

#### Bug Fixes

- **vouchers,booking:** validate 100-OFF (100% off services) and 15-OFF (15% off) with active status and discount details (#258) (9d02c68)

Deployment evidence: [GitHub Release](https://github.com/hatan4ik/simdream-website/releases/tag/v1.29.13).

### [v1.29.12](https://github.com/hatan4ik/simdream-website/releases/tag/v1.29.12) — 2026-11-17

#### Bug Fixes

- **booking,vouchers:** allow combining Wix Coupon and Gift Card + add /vouchers Gift Card & Coupon verification + staging suite (#256) (23f4fc2)

Deployment evidence: [GitHub Release](https://github.com/hatan4ik/simdream-website/releases/tag/v1.29.12).

### [v1.29.11](https://github.com/hatan4ik/simdream-website/releases/tag/v1.29.11) — 2026-11-17

#### Bug Fixes

- **ui:** modernize autofill, scrollbars, switch attribute, and toSorted patterns (#254) (cc64fb4)

Deployment evidence: [GitHub Release](https://github.com/hatan4ik/simdream-website/releases/tag/v1.29.11).

### [v1.29.10](https://github.com/hatan4ik/simdream-website/releases/tag/v1.29.10) — 2026-11-16

#### Bug Fixes

- **booking:** keep Express Shop buy-box and consent controls clear of cookie banner (#252) (eaf2ce2)

Deployment evidence: [GitHub Release](https://github.com/hatan4ik/simdream-website/releases/tag/v1.29.10).

### [v1.29.9](https://github.com/hatan4ik/simdream-website/releases/tag/v1.29.9) — 2026-11-16

#### Bug Fixes

- **booking:** harden multi-addon scroll clearance, slot reconciliation, es translations, and CI guard (#250) (7a7d5cd)

Deployment evidence: [GitHub Release](https://github.com/hatan4ik/simdream-website/releases/tag/v1.29.9).

### [v1.29.8](https://github.com/hatan4ik/simdream-website/releases/tag/v1.29.8) — 2026-11-16

#### Bug Fixes

- **booking,a11y:** keep focused and scrolled controls clear of sticky bars (#245) (1d849fd)
- **booking,ci:** align chrome scroll offsets and eliminate release PR cancellation race (#248) (989a0f5)

Deployment evidence: [GitHub Release](https://github.com/hatan4ik/simdream-website/releases/tag/v1.29.8).

### [v1.29.7](https://github.com/hatan4ik/simdream-website/releases/tag/v1.29.7) — 2026-11-16

#### Bug Fixes

- **reviews:** refresh Google rating to 5.0 (433 reviews) (#244) (8d2c08b)

Deployment evidence: [GitHub Release](https://github.com/hatan4ik/simdream-website/releases/tag/v1.29.7).

### [v1.29.6](https://github.com/hatan4ik/simdream-website/releases/tag/v1.29.6) — 2026-11-16

#### Bug Fixes

- **wix,csp,auth:** allow edge.wixapis.com, recover stale session 403s, and keep error HTTP statuses (#242) (ce9000d)

Deployment evidence: [GitHub Release](https://github.com/hatan4ik/simdream-website/releases/tag/v1.29.6).

### [v1.29.5](https://github.com/hatan4ik/simdream-website/releases/tag/v1.29.5) — 2026-11-16

#### Bug Fixes

- **wix,booking:** surface checkout API errors, validate email format, and avoid false birthday coupon alert (#240) (d4a7790)

Deployment evidence: [GitHub Release](https://github.com/hatan4ik/simdream-website/releases/tag/v1.29.5).

### [v1.29.4](https://github.com/hatan4ik/simdream-website/releases/tag/v1.29.4) — 2026-11-15

#### Bug Fixes

- **security:** throttle checkout, bind Wix pricing and claims, and protect public forms (#238) (e126fb5)

Deployment evidence: [GitHub Release](https://github.com/hatan4ik/simdream-website/releases/tag/v1.29.4).

### [v1.29.3](https://github.com/hatan4ik/simdream-website/releases/tag/v1.29.3) — 2026-11-15

#### Bug Fixes

- **wix,booking,vouchers:** prefill customer info, birthDate, IL country, and inherit across pages (#228) (50fa5d7)

Deployment evidence: [GitHub Release](https://github.com/hatan4ik/simdream-website/releases/tag/v1.29.3).

### [v1.29.2](https://github.com/hatan4ik/simdream-website/releases/tag/v1.29.2) — 2026-11-15

#### Bug Fixes

- **booking:** validate add-on duration in Wix checkout and surface real Cart V2 violations (#226) (5bd19e5)

Deployment evidence: [GitHub Release](https://github.com/hatan4ik/simdream-website/releases/tag/v1.29.2).

### [v1.29.1](https://github.com/hatan4ik/simdream-website/releases/tag/v1.29.1) — 2026-11-15

#### Bug Fixes

- **booking:** price wix-pricing birthday preview on subtotalIls with Option B live (#224) (a5f931c)

Deployment evidence: [GitHub Release](https://github.com/hatan4ik/simdream-website/releases/tag/v1.29.1).

### [v1.29.0](https://github.com/hatan4ik/simdream-website/releases/tag/v1.29.0) — 2026-11-14

#### Features

- **theme:** orange primary buttons in the Cobalt and Squadron night tones (#222) (57e28df)

Deployment evidence: [GitHub Release](https://github.com/hatan4ik/simdream-website/releases/tag/v1.29.0).

### [v1.28.6](https://github.com/hatan4ik/simdream-website/releases/tag/v1.28.6) — 2026-11-14

#### Bug Fixes

- **booking:** price wix-pricing birthday preview on base package only (#220) (cc7a84c)

Deployment evidence: [GitHub Release](https://github.com/hatan4ik/simdream-website/releases/tag/v1.28.6).

### [v1.28.5](https://github.com/hatan4ik/simdream-website/releases/tag/v1.28.5) — 2026-11-14

#### Bug Fixes

- **wix:** ignore pre-checkout MISSING_DELIVERY_METHOD violation for addon carts (#218) (2e59b37)

Deployment evidence: [GitHub Release](https://github.com/hatan4ik/simdream-website/releases/tag/v1.28.5).

### [v1.28.4](https://github.com/hatan4ik/simdream-website/releases/tag/v1.28.4) — 2026-11-14

#### Bug Fixes

- **wix:** omit formSubmission when birthdayPricingClaim is present so additionalFields reaches pricing SPI (#215) (920446f)

Deployment evidence: [GitHub Release](https://github.com/hatan4ik/simdream-website/releases/tag/v1.28.4).

### [v1.28.3](https://github.com/hatan4ik/simdream-website/releases/tag/v1.28.3) — 2026-11-14

#### Bug Fixes

- **booking,wix:** add OrderSummary addon remove button and cap Wix slot maxAvailableMinutes (#212) (1e0e587)

Deployment evidence: [GitHub Release](https://github.com/hatan4ik/simdream-website/releases/tag/v1.28.3).

### [v1.28.2](https://github.com/hatan4ik/simdream-website/releases/tag/v1.28.2) — 2026-11-14

#### Bug Fixes

- **wix:** surface Cart V2 error code and message on cart creation failure (#210) (4a4e285)

Deployment evidence: [GitHub Release](https://github.com/hatan4ik/simdream-website/releases/tag/v1.28.2).

### [v1.28.1](https://github.com/hatan4ik/simdream-website/releases/tag/v1.28.1) — 2026-11-14

#### Bug Fixes

- **wix:** support add-ons and route requests natively in Wix checkout (#202) (fe4b4c7)

Deployment evidence: [GitHub Release](https://github.com/hatan4ik/simdream-website/releases/tag/v1.28.1).

### [v1.28.0](https://github.com/hatan4ik/simdream-website/releases/tag/v1.28.0) — 2026-11-13

#### Features

- **ux:** add a branded, localized 404 page (#200) (e7c5574)

Deployment evidence: [GitHub Release](https://github.com/hatan4ik/simdream-website/releases/tag/v1.28.0).

### [v1.27.0](https://github.com/hatan4ik/simdream-website/releases/tag/v1.27.0) — 2026-11-13

#### Features

- **loyalty:** generalize promotion claim contract and add 7-language checkout copy (#198) (f2336e9)

Deployment evidence: [GitHub Release](https://github.com/hatan4ik/simdream-website/releases/tag/v1.27.0).

### [v1.26.0](https://github.com/hatan4ik/simdream-website/releases/tag/v1.26.0) — 2026-11-13

#### Features

- **i18n,blog:** add full German (de) frontend & Wix Blog support (#195) (5eddc07)

Deployment evidence: [GitHub Release](https://github.com/hatan4ik/simdream-website/releases/tag/v1.26.0).

### [v1.25.0](https://github.com/hatan4ik/simdream-website/releases/tag/v1.25.0) — 2026-11-13

#### Features

- **release:** add audited Wix deployment ledger (#193) (e9d4dc8)

Deployment evidence: [GitHub Release](https://github.com/hatan4ik/simdream-website/releases/tag/v1.25.0).

### [v1.24.0](https://github.com/hatan4ik/simdream-website/releases/tag/v1.24.0) — 2026-11-13

#### Features

- **wix:** add birthday pricing provider (#191) (dc533fb)

Deployment evidence: [GitHub Release](https://github.com/hatan4ik/simdream-website/releases/tag/v1.24.0).

### [v1.23.0](https://github.com/hatan4ik/simdream-website/releases/tag/v1.23.0) — 2026-11-13

#### Features

- **i18n:** route Wix locales through public URLs (#187) (8bf10b3)

Deployment evidence: [GitHub Release](https://github.com/hatan4ik/simdream-website/releases/tag/v1.23.0).

### [v1.22.1](https://github.com/hatan4ik/simdream-website/releases/tag/v1.22.1) — 2026-11-13

#### Bug Fixes

- **blog,i18n:** localize blog hero and honor Wix path locale prefix (#188) (9e241e7)

Deployment evidence: [GitHub Release](https://github.com/hatan4ik/simdream-website/releases/tag/v1.22.1).

### [v1.22.0](https://github.com/hatan4ik/simdream-website/releases/tag/v1.22.0) — 2026-11-13

#### Features

- **seo:** short canonical blog URLs, 6-lang metadata, 301 redirects, llms.txt & sitemap (#183) (3881ede)

Deployment evidence: [GitHub Release](https://github.com/hatan4ik/simdream-website/releases/tag/v1.22.0).

### [v1.21.2](https://github.com/hatan4ik/simdream-website/releases/tag/v1.21.2) — 2026-11-13

#### Bug Fixes

- **reviews:** remove invalid route export MIN_REFRESH_TOKEN_LENGTH (#184) (f1cfb1e)

Deployment evidence: [GitHub Release](https://github.com/hatan4ik/simdream-website/releases/tag/v1.21.2).

### [v1.21.1](https://github.com/hatan4ik/simdream-website/releases/tag/v1.21.1) — 2026-11-12

#### Bug Fixes

- **contact:** deliver Dispatch inquiries through server route (#180) (3374bdd)
- **test:** scope the contact failure alert so the route announcer cannot match (#181) (3982da5)

Deployment evidence: [GitHub Release](https://github.com/hatan4ik/simdream-website/releases/tag/v1.21.1).

### [v1.21.0](https://github.com/hatan4ik/simdream-website/releases/tag/v1.21.0) — 2026-11-12

#### Features

- checkout consent and birthday discount, refund form, offers page, cookie consent, modular booking and navbar (#115) (26eb52a)

Deployment evidence: [GitHub Release](https://github.com/hatan4ik/simdream-website/releases/tag/v1.21.0).

### [v1.20.0](https://github.com/hatan4ik/simdream-website/releases/tag/v1.20.0) — 2026-11-12

#### Features

- **training:** add Ground School cohort requests (#114) (5ee217a)

Deployment evidence: [GitHub Release](https://github.com/hatan4ik/simdream-website/releases/tag/v1.20.0).

### [v1.19.1](https://github.com/hatan4ik/simdream-website/releases/tag/v1.19.1) — 2026-11-12

#### Bug Fixes

- **theme:** light phone menu panel in Brand Daylight and Clean Studio (#112) (588ffda)

Deployment evidence: [GitHub Release](https://github.com/hatan4ik/simdream-website/releases/tag/v1.19.1).

### [v1.19.0](https://github.com/hatan4ik/simdream-website/releases/tag/v1.19.0) — 2026-11-11

#### Features

- **theme,brand:** add navy Cockpit Night palettes and update horizontal brand logo (#109) (5fe4e27)

Deployment evidence: [GitHub Release](https://github.com/hatan4ik/simdream-website/releases/tag/v1.19.0).

### [v1.18.0](https://github.com/hatan4ik/simdream-website/releases/tag/v1.18.0) — 2026-11-11

#### Features

- **tracks:** consumer-only flight tracks, PRO tracks on /pro, PRO tier prices (#108) (0ad929c)

Deployment evidence: [GitHub Release](https://github.com/hatan4ik/simdream-website/releases/tag/v1.18.0).

### [v1.17.2](https://github.com/hatan4ik/simdream-website/releases/tag/v1.17.2) — 2026-11-11

#### Bug Fixes

- **ux:** streamline subscription purchase, clarify world trios, and bridge pro airline prep (#106) (0826822)

Deployment evidence: [GitHub Release](https://github.com/hatan4ik/simdream-website/releases/tag/v1.17.2).

### [v1.17.1](https://github.com/hatan4ik/simdream-website/releases/tag/v1.17.1) — 2026-11-11

#### Bug Fixes

- **header:** restore mobile navigation and compact WhatsApp (#103) (f516fbb)
- **i18n:** name the Russian flight-tracks menu item «Абонемент» (#104) (4452565)

Deployment evidence: [GitHub Release](https://github.com/hatan4ik/simdream-website/releases/tag/v1.17.1).

### [v1.17.0](https://github.com/hatan4ik/simdream-website/releases/tag/v1.17.0) — 2026-11-11

#### Features

- **reviews:** translate the newest Google reviews with Cloud Translation (#101) (c531e55)

Deployment evidence: [GitHub Release](https://github.com/hatan4ik/simdream-website/releases/tag/v1.17.0).

### [v1.16.1](https://github.com/hatan4ik/simdream-website/releases/tag/v1.16.1) — 2026-11-11

#### Bug Fixes

- **reviews:** send the page language as language, not Wix's reserved lang (#99) (6cffcdf)

Deployment evidence: [GitHub Release](https://github.com/hatan4ik/simdream-website/releases/tag/v1.16.1).

### [v1.16.0](https://github.com/hatan4ik/simdream-website/releases/tag/v1.16.0) — 2026-11-10

#### Features

- **blog:** wire multilingual blog mapping, routing and language synchronization (#97) (5a36f55)

Deployment evidence: [GitHub Release](https://github.com/hatan4ik/simdream-website/releases/tag/v1.16.0).

### [v1.15.0](https://github.com/hatan4ik/simdream-website/releases/tag/v1.15.0) — 2026-11-10

#### Features

- **blog:** complete multilingual translations and batch publisher engine (#95) (dca545d)

Deployment evidence: [GitHub Release](https://github.com/hatan4ik/simdream-website/releases/tag/v1.15.0).

### [v1.14.1](https://github.com/hatan4ik/simdream-website/releases/tag/v1.14.1) — 2026-11-09

#### Bug Fixes

- **blog:** ensure language he on import and use 3-step publish in translate cli (#93) (0027fa8)

Deployment evidence: [GitHub Release](https://github.com/hatan4ik/simdream-website/releases/tag/v1.14.1).

### [v1.14.0](https://github.com/hatan4ik/simdream-website/releases/tag/v1.14.0) — 2026-11-09

#### Features

- **blog:** add wix multilingual translation CLI for english and russian (#91) (daefe85)

Deployment evidence: [GitHub Release](https://github.com/hatan4ik/simdream-website/releases/tag/v1.14.0).

### [v1.13.1](https://github.com/hatan4ik/simdream-website/releases/tag/v1.13.1) — 2026-11-09

#### Bug Fixes

- **reviews:** keep live newest-first reviews in the header when no snapshot store exists (#88) (27ed239)

Deployment evidence: [GitHub Release](https://github.com/hatan4ik/simdream-website/releases/tag/v1.13.1).

### [v1.13.0](https://github.com/hatan4ik/simdream-website/releases/tag/v1.13.0) — 2026-11-09

#### Features

- **reviews:** header-only, newest-first Google reviews from a twice-daily snapshot (#86) (e4a36e8)
- **seo:** generate llms.txt from the registries, add blog Person author and breadcrumbs, test route coverage (#84) (ddc85b0)
- **subscriptions:** sell flight tracks by outcome, never by the 12-month term (#82) (ec1e1a7)

#### Bug Fixes

- **seo:** derive structured data from the registries; FAQPage only beside a visible FAQ (#85) (fbe9f6e)

Deployment evidence: [GitHub Release](https://github.com/hatan4ik/simdream-website/releases/tag/v1.13.0).

### [v1.12.0](https://github.com/hatan4ik/simdream-website/releases/tag/v1.12.0) — 2026-11-09

#### Features

- **wix-blog:** enhance migration script with batching and local CLI auth (#81) (b15e06c)

Deployment evidence: [GitHub Release](https://github.com/hatan4ik/simdream-website/releases/tag/v1.12.0).

### [v1.11.0](https://github.com/hatan4ik/simdream-website/releases/tag/v1.11.0) — 2026-11-09

#### Features

- **blog:** integrate 39 Wix blog articles with 1:1 SEO routes, static pre-rendering, and conversion CTAs (#76) (0b7621a)

#### Bug Fixes

- **wix:** keep the Worker under Wix's upload limit (UTF-8 output, single blog corpus, size budget) (#79) (c5673b2)

Deployment evidence: [GitHub Release](https://github.com/hatan4ik/simdream-website/releases/tag/v1.11.0).

### [v1.10.1](https://github.com/hatan4ik/simdream-website/releases/tag/v1.10.1) — 2026-11-09

#### Bug Fixes

- **vouchers:** show the live preview after the amount choice on phones (#74) (05144d4)

Deployment evidence: [GitHub Release](https://github.com/hatan4ik/simdream-website/releases/tag/v1.10.1).

### [v1.10.0](https://github.com/hatan4ik/simdream-website/releases/tag/v1.10.0) — 2026-11-09

#### Features

- **reviews:** newest first, publish date, author attribution and Google's translation with "show original" (#72) (6f38e49)

Deployment evidence: [GitHub Release](https://github.com/hatan4ik/simdream-website/releases/tag/v1.10.0).

### [v1.9.1](https://github.com/hatan4ik/simdream-website/releases/tag/v1.9.1) — 2026-11-09

#### Bug Fixes

- **reviews:** refresh Google rating to 5.0 (424 reviews) (#70) (88612dc)

Deployment evidence: [GitHub Release](https://github.com/hatan4ik/simdream-website/releases/tag/v1.9.1).

### [v1.9.0](https://github.com/hatan4ik/simdream-website/releases/tag/v1.9.0) — 2026-11-09

#### Features

- **vouchers:** sell gift cards and certificates only at fixed amounts, no custom sum (#67) (c6a696c)

Deployment evidence: [GitHub Release](https://github.com/hatan4ik/simdream-website/releases/tag/v1.9.0).

### [v1.8.0](https://github.com/hatan4ik/simdream-website/releases/tag/v1.8.0) — 2026-11-09

#### Features

- **wix:** add Wix-as-Code backend blueprint and multi-lock protected provisioner (#64) (8fd6516)

#### Bug Fixes

- **booking:** trust and recovery fixes from the source-based CX audit (#65) (45c57e3)

Deployment evidence: [GitHub Release](https://github.com/hatan4ik/simdream-website/releases/tag/v1.8.0).

### [v1.7.0](https://github.com/hatan4ik/simdream-website/releases/tag/v1.7.0) — 2026-11-08

#### Features

- **marketing:** emotion-first hero copy and a calm /fear-of-flying landing page (#62) (2b1787c)

Deployment evidence: [GitHub Release](https://github.com/hatan4ik/simdream-website/releases/tag/v1.7.0).

### [v1.6.0](https://github.com/hatan4ik/simdream-website/releases/tag/v1.6.0) — 2026-11-08

#### Features

- **booking:** dynamically switch checkout to Airline Interview Prep 60 PRO on ATPL selection (#56) (39f4500)
- **booking:** limit the calendar to one year ahead and add a Today button (#55) (4bab45b)

Deployment evidence: [GitHub Release](https://github.com/hatan4ik/simdream-website/releases/tag/v1.6.0).

### [v1.5.0](https://github.com/hatan4ik/simdream-website/releases/tag/v1.5.0) — 2026-11-08

#### Features

- **vouchers:** map 7 gift card designs to native Wix Gift Card variants and checkout (#53) (9dd909b)

Deployment evidence: [GitHub Release](https://github.com/hatan4ik/simdream-website/releases/tag/v1.5.0).

### [v1.4.0](https://github.com/hatan4ik/simdream-website/releases/tag/v1.4.0) — 2026-11-08

#### Features

- **vouchers:** link each Gift Card colour to one balance and lower the minimum to 50 (#51) (65514c9)

Deployment evidence: [GitHub Release](https://github.com/hatan4ik/simdream-website/releases/tag/v1.4.0).

### [v1.3.0](https://github.com/hatan4ik/simdream-website/releases/tag/v1.3.0) — 2026-11-08

#### Features

- **vouchers:** give Gift Cards a balance-first flow and the primary checkout button (#49) (e861b5f)

Deployment evidence: [GitHub Release](https://github.com/hatan4ik/simdream-website/releases/tag/v1.3.0).

### [v1.2.5](https://github.com/hatan4ik/simdream-website/releases/tag/v1.2.5) — 2026-11-08

#### Bug Fixes

- **reviews:** show the grade, five yellow stars and the count when Google has no data (#46) (874a16c)
- **vouchers:** fit gift-card art to one shared frame and stop sideways scroll (#45) (e6e3e14)

Deployment evidence: [GitHub Release](https://github.com/hatan4ik/simdream-website/releases/tag/v1.2.5).

### [v1.2.4](https://github.com/hatan4ik/simdream-website/releases/tag/v1.2.4) — 2026-11-08

#### Bug Fixes

- **vouchers:** fit digital gift card preview to whole frame (#42) (35b2b33)

Deployment evidence: [GitHub Release](https://github.com/hatan4ik/simdream-website/releases/tag/v1.2.4).

### [v1.2.3](https://github.com/hatan4ik/simdream-website/releases/tag/v1.2.3) — 2026-11-07

#### Bug Fixes

- **book:** preserve route addons in compatible slots (#40) (267bd7d)
- render gift-card designs and replace telemetry bar (#39) (2b63204)

Deployment evidence: [GitHub Release](https://github.com/hatan4ik/simdream-website/releases/tag/v1.2.3).

### [v1.2.2](https://github.com/hatan4ik/simdream-website/releases/tag/v1.2.2) — 2026-11-07

#### Bug Fixes

- **ci:** deduplicate release verification (#35) (6865ed5)
- **ci:** retain release check contexts (#38) (e50df48)
- **ci:** verify generated release candidates (#37) (4b3aef6)

Deployment evidence: [GitHub Release](https://github.com/hatan4ik/simdream-website/releases/tag/v1.2.2).

### [v1.2.1](https://github.com/hatan4ik/simdream-website/releases/tag/v1.2.1) — 2026-11-07

#### Bug Fixes

- **ci:** unblock verified Wix releases (#33) (a459c1b)

Deployment evidence: [GitHub Release](https://github.com/hatan4ik/simdream-website/releases/tag/v1.2.1).

### [v1.2.0](https://github.com/hatan4ik/simdream-website/releases/tag/v1.2.0) — 2026-11-07

#### Features

- extend multilingual booking and gift-card experience (#30) (6dcb8a2)

Deployment evidence: [GitHub Release](https://github.com/hatan4ik/simdream-website/releases/tag/v1.2.0).

### [v1.1.1](https://github.com/hatan4ik/simdream-website/releases/tag/v1.1.1) — 2026-11-07

#### Bug Fixes

- **legal:** unify company registration and calendar policy (#27) (b580a50)

Deployment evidence: [GitHub Release](https://github.com/hatan4ik/simdream-website/releases/tag/v1.1.1).

### [v1.1.0](https://github.com/hatan4ik/simdream-website/releases/tag/v1.1.0) — 2026-11-07

#### Features

- expand booking platform quality and operations (3df5671)
- harden booking platform and member experience (78bf965)

#### Bug Fixes

- **ci:** parse canonical Wix preview URL (#22) (f727b0b)
- **ci:** use supported Node runtime for Wix releases (#21) (2de9b36)
- **ci:** verify generated release candidates (#25) (f34b6b7)
- **ci:** wait for Wix route propagation (#23) (f6aebdc)
- stabilize semantic verification and mobile Safari gate (#20) (ed4e6c6)

Deployment evidence: [GitHub Release](https://github.com/hatan4ik/simdream-website/releases/tag/v1.1.0).
