# SimDream Loyalty & Referral Program Specification ("SimDream Crew Club")

> **Status:** Approved Design Specification (**Rev 12**, 2026-12-12 — **Owner-Approved Option 1 Points Economy + Behavioral Psychology & Unit Economics Architecture**) — **Phases 1, 1.5, 2, Phase C (Staging QA & Readiness), P0/P1 Hardening, Option B Native Wix Loyalty/Referral Stack, Option 1 Flight Points Economy, Round-14/15/16 Hardening, `/offers` `BRAVO15` + `/crew-club` 6-Section IA (`PR #542`), `/dashboard` Flight Deck UX Redesign + Gift Card/Coupon Hardening (`PR #545` `v1.61.0`), Unlimited `₪200` Friend Gift Card + Wingman Wix Contacts V4 Upsert (`PR #547` `v1.62.0`), Wingman settlement coupon-ID filter (`PR #563`), pinned `₪850` gift-certificate preset (`PR #565`), paused built-in `Order a plan` earning rule (`ef147dbe-...`), `SimDream Birthday Pricing v5.0.0` CLI App + HMAC order webhook verification (`PR #568`, `v1.65.0`), and Audit Hardening (`PRs #577/#579/#581`, `v1.65.5`; `PRs #590/#591/#600/#602`, `v1.67.0–v1.67.2`: shared `requireVerifiedMember()` across 6 loyalty routes, Bookings Reader V2 hold-replay guard + `holdId` reversal dedup, code-only coupon dedup + fail-closed Contacts V4 phone/label check + `lib/wix/loyalty-referral-settlement-guard.ts`, Gift Card `4xx != 408` pre-dispatch rollback & net-delta retry, decoupled `WIX_BIRTHDAY_CLAIM_SECRET` / `WIX_BIRTHDAY_CLAIM_FIELD_ID`, and `pkg-promo-45` + Crew Club `LOYALTY` coupon validation)** (incl. privacy-safe `POST /api/loyalty/guest-benefits`, live `tier.points` resolution via `resolveLiveWixAccountRank()`, and official `POST /api/wix/ecom-validations/v1/get-violations` SPI + `wix-apps/sim-dream-birthday-pricing/`). `WIX_LOYALTY_ENABLED=true` is configured on `SimDream-Staging`:
> - **Option 1 Flight Points Economy (`1 ₪ Spent = 1 Flight Point`):** Decouples points from shekels so every full-price `₪1` flown or prepaid earns **`1` Flight Point** (`1×` flat on Flight Tracks; `1.0×` / `1.25×` / `1.5×` by Crew Rank or `2×` within 90 days on single flights), redeeming at **`10 pts = ₪1`** directly at `/book` (min `250 pts = ₪25`, max `₪300` / `3,000 pts` per single flight), with **all 4 tiered Flight Vouchers** (`600→₪50`, `1,000→₪100`, `1,400→₪150` Captain, `1,800→₪200` Fleet Captain), **all 4 bonus-value Flight Track Plan Vouchers** (`1,500→₪200`, `2,700→₪400`, `4,200→₪650` Captain, `5,200→₪800` Fleet Captain — up to **`+54%` higher value/pt**, exact `54.8%` on Captain), **Unlimited `₪200` Friend Gift Card** (`2,200 pts → ₪200`, `FRIEND_GIFTCARD_COOLDOWN_DAYS = 0`), **High-Value Cockpit Perks** (`450 / 900 / 1,100 pts`), and **Wix Engagement Bonuses** (`+50` signup, `+50×3` social follows, `+150` to `+600` birthday bonus by rank).
> - **Native Wix Loyalty Rewards V1 & Loyalty Coupons V1:** Provisioned tiered Flight Vouchers (`bookings`, min `₪450`) + tiered Flight Track Plan Vouchers (`pricingPlans`, min `₪2,500`) and wired tier-matched `resolveLoyaltyRewardId()` + `POST /loyalty-coupons/v1/coupons/redeem-my-coupon` + `GET /loyalty-coupons/v1/coupons/my-coupons` (with managed-app fallbacks) — Wix natively generates coupon codes, atomically deducts points, links `accountId`/`memberId`/`transactionId` to the Wix Contact, and tracks `ACTIVE` → `APPLIED` live in `/dashboard` **"My Vouchers & Gift Cards"** (`MemberVouchersTracker`) with 1-click redeem links.
> - **Option B Unlimited `₪200` Friend Gift Card (`POST /api/loyalty/convert-gift-card`):** Converts **`2,200 pts → ₪200`** into a native Wix Gift Cards V1 auto-generated card + optional `SendGiftCardEmail` (`POST /gift-cards/v1/gift-cards/{id}/send-email`, `readOnly: false`, clean `personalizedMessage` without internal `[gc-conv:*]` tags, `codeObfuscated` UI guard, and `senderEmail`/`senderName` tracking so `/dashboard` distinguishes received vs. sent cards), with **unlimited conversions** (`FRIEND_GIFTCARD_COOLDOWN_DAYS = 0`, no 30-day cooldown) protected by per-request `[gc-conv:<hex>]` idempotency and atomic point rollback on failure.
> - **Wix Loyalty Tiers V1 (Spend-Matched 24-Month Rolling Thresholds):** Activated on `SimDream-Staging` (24-month rolling window: Cadet `0` / First Officer `1,500` / Captain `3,500` / Fleet Captain `6,000` pts — locked 1:1 to `₪1,500 / ₪3,500 / ₪6,000` 24-month spend) so Wix Contacts & Automations see ranks natively with zero free-points rank inflation.
> - **Wix Referral Program V1 + P2P Invite Composer + Wix Contacts V4 CRM Upsert:** Activated `SimDream Wingman Referral` on `SimDream-Staging` (`SESSION_BOOKED` + `PLAN_ORDERED`, native `₪50` `WINGMAN-*` Friend Coupon `minimumSubtotal: 690` with **90-day TTL**, automated post-booking referral emails `encourageToReferFriends: ["BOOKINGS", "PRICING_PLANS"]`, native 12-char `referralCode` (`isWixNativeReferralCode`) via `referral-customers/v1` + `ReferredFriend` registration via `referral_friends/v1`, keeping SimDream's 24h post-flight `₪100` Gift Card for zero cancel-abuse risk), **WhatsApp & Email P2P Invite Composer** (`WingmanInviteComposer`, Israeli Spam Law §30A compliant), and best-effort **Wix Contacts V4 upsert & `"Wingman Referred"` labeling** (`lib/wix/loyalty-referral-contacts.ts`, optional `friendName` on `POST /api/loyalty/referral/claim`).
> - **ONLY Phase 4: Historical Customer Backfill & Launch Email** remains intentionally deferred until post-transition.
> **Authoritative backend target:** Wix Loyalty V1 (Programs, Accounts, Transactions, Rewards, Coupons, Tiers) + Wix Referral Program V1 + Wix Coupons V2 + Wix Gift Cards V1 + Wix Pricing Plans V2 List Orders (SimDream-Staging first; never writes to the live Editor site).
> **Wix Terminology Contract:** **Voucher / PromoCode** = **Wix Coupon** (discount code; enforces No Double Discounts, never expires). **Gift Card** = **Wix Gift Card** (stored NIS cash tender; immutable `initialValue`, stacks in Wix Cart V2, 5-year statutory minimum under Israeli law §14ח — configured with no expiry).
> **Supersedes:** Unimplemented passive 5%/7%/10% returning-customer discount draft in `docs/Checkout-Awareness.md` and the Rev 1–9 1:1 shekel Flight Credits model.

---

## 1. Locked Program Decisions (Owner-Approved — Option 1 Points Economy)

| Area | Locked Rule |
| :--- | :--- |
| **Discount Governance** | **Unified Loyalty + Strict Single-Winner ("No Double Discounts").** Replaces the passive 5%/7%/10% returning-customer draft. At checkout, only **one** promotion may apply per order: Birthday (10%/15%) **OR** PromoCode (Wix Coupon) **OR** Loyalty Redemption **OR** `pkg-promo-45` **OR** Flight Track (enforces `/rules` Terms clause 8.1). |
| **Currency & Earn Rate** | **Flight Points (`1 ₪ Spent = 1 Flight Point`)** — every eligible full-price single flight (recreational, Fear of Flying, or PRO) earns **`1` Flight Point per `₪1` paid** (multiplied by Crew Rank `1.0×`–`1.5×` or `2.0×` within 90 days), and every **full-price Flight Track Plan earns flat `1` Flight Point per `₪1` paid** (`1×`, never multiplied by `2×`, e.g., `₪2,750 → 2,750 pts`, `₪5,950 → 5,950 pts`, auto-revoked on refund via `settlePaidOrderLoyalty` / `reverseOrderLoyalty`). Plus **Wix Engagement Bonuses**: `+50 pts` account signup, `+50×3 pts` (`+150 pts`) social follows (Instagram, Facebook, TikTok), and `+150 / +250 / +400 / +600 pts` annual birthday bonus by Crew Rank. |
| **Redemption Paths** | **Four structured burn paths (strict No Double Discounts):** (1) **1-Click Checkout Offset at `/book` (`10 pts = ₪1`):** redeem in `10`-pt whole-shekel steps (min `250 pts = ₪25`), capped at **`Math.min(30% peak / 50% off-peak of subtotal, ₪300)`** (`3,000 pts` max per single flight); (2) **Tiered Native Wix Loyalty Coupons V1 (`POST /api/loyalty/convert-coupon`):** **Flight Vouchers** (`bookings`, min `₪450`, max 1/order: `600 pts → ₪50`, `1,000 pts → ₪100`, `1,400 pts → ₪150` Captain, `1,800 pts → ₪200` Fleet Captain) and **Bonus-Value Flight Track Plan Vouchers** (`pricingPlans`, min `₪2,500`, max 1/order, up to **`+54%` bonus value** (`54.8%` on Captain): `1,500 pts → ₪200`, `2,700 pts → ₪400`, `4,200 pts → ₪650` Captain, `5,200 pts → ₪800` Fleet Captain), tracked live `ACTIVE`→`APPLIED` in `/dashboard` **"My Vouchers & Gift Cards"**; (3) **Unlimited `₪200` Friend Gift Card (`POST /api/loyalty/convert-gift-card`):** **`2,200 pts → ₪200`** Bookings-only Wix Gift Cards V1 code + optional native `SendGiftCardEmail`, **unlimited conversions** (`FRIEND_GIFTCARD_COOLDOWN_DAYS = 0`, no 30-day cap) with `[gc-conv:<hex>]` per-request idempotency guard; (4) **High-Value Cockpit Perks:** Extra Jumpseat `450 pts` (`₪90`, any recreational slot), Off-Peak `+30m` `900 pts` (`₪160`, Sun–Tue `10:00–18:00`), Off-Peak Cold & Dark or X-Wind/IFR Module `1,100 pts` (`₪200–₪250`, Sun–Tue `10:00–18:00`). |
| **Expiration Policy** | **Never Expire (United MileagePlus / Delta SkyMiles model).** Earned Flight Points, converted Flight & Track Vouchers, Friend Gift Cards, and Wingman Referral Gift Cards **have zero expiration dates**. Issued **`WINGMAN-*` friend intro coupons** carry a **90-day TTL**; **Crew Rank tiers** (24-month rolling window) and the **90-Day Currency Bonus (`2×`)** use rolling activity windows. |
| **Repeat Accelerator** | **90-Day "Stay Current" `2×` Accelerator** (single flights only; replaces tier multiplier; hard ceiling `2.0×`). Standard repeat earn follows Crew Rank tiers (`1.0×` → `1.5×`). Full-price Flight Tracks always earn flat `1.0×`. |
| **Sign-Up vs. Wingman Referral** | **Verified Sign-Up:** `+50` Flight Points (plus up to `+150` pts for social follows = `200 pts` endowed start — safely below the `600 pt` first voucher floor and `1,500 pt` First Officer tier) + **1× Free Extra Jumpseat Guest (`₪90` retail, `₪0` marginal cost)** on 1st paid flight `≥₪690` (100% Israeli Anti-Spam Law §30A compliant). **Wix Referral Program V1 (`SimDream Wingman Referral`) + P2P Invite Composer:** Triggered on `SESSION_BOOKED` + `PLAN_ORDERED`, client-initiated WhatsApp/Email sharing (`WingmanInviteComposer`). Strictly-new friend gets a **`₪50` `WINGMAN-*` Wix Coupon** (`minimumSubtotal: 690`, 60m+ flight, **90-day TTL**) → **24 hours after Friend's flight completes (never cancelled/refunded)**, system **automatically mints & emails Referrer a real `₪100` Wix Gift Card** (max 10/yr, zero cancel-abuse risk). |
| **Earn on Discounted Orders** | **0 new Flight Points earned** on orders using Birthday (10%/15%), PromoCodes (Wix Coupons), Vouchers, `pkg-promo-45`, Corporate Workshops, Gift Card purchases, or Flight Points Redemption (strictest "No Double Discounts"). **Full-price, non-discounted Flight Track Plans** earn flat `1` Point per `₪1` paid (`1×`, no `2×`). |
| **Historical Backfill** | **Phase 4 (LAST):** Populate/reconcile past customer flights in Wix backend, generate historical rewards after owner audit sign-off, and send the launch email campaign **only after** live earn/burn/refund flows are proven end-to-end. |

---

## 2. Unit Economics & Single-Bay Gross Margin Table

SimDream operates a **single Boeing 737 MAX 8 simulator bay** (`900 reserved min/day`, `15m` turnaround between sessions). Direct variable cost is **~₪190 per flight hour** (`₪3.17/flight min` for active airline captain instructor + bay power/wear) plus **2.2% payment processing** (`Price × 0.022`); an extra observer jumpseat passenger costs **₪0** marginally.

Under Option 1 (`1 ₪ = 1 Flight Point`), the **Fundamental Loyalty Equation** guarantees predictable, bounded rebate costs across the entire catalog:
- **Base `10:1` direct redemption (`/book`):** `True Rebate = 1.0 pt/₪ × ₪0.10/pt = 10.0%` (`1×`), `20.0%` (`2×` 90-day return on single flights only).
- **Tiered Flight Vouchers (`600→₪50`, `1,000→₪100`, `1,400→₪150` Captain, `1,800→₪200` Fleet Captain):** `8.3%`–`11.1%` (`1×`).
- **Tiered Flight Track Vouchers (`1,500→₪200`, `2,700→₪400`, `4,200→₪650` Captain, `5,200→₪800` Fleet Captain):** `13.3%`–`15.5%` (`1×`; peak `5,200→₪800` at `15.4%` requires spending `₪5,200+` first and commits the customer to a `₪2,500+` prepaid Flight Track that earns `0` new points on redemption!).

### Complete Package & Flight Track Margin Protection Table (`41%–63%+` Post-Redemption Floor)

| Package / Flight Track | List Price | Flight / Res. Min (Hrs) | Est. Direct Cost (~₪190/hr + 2.2%) | Gross Profit | Gross Margin % | Profit / Res. Hr | Base `1×` Earn | `90-Day 2×` Earn | Rebate @ `1×` (`10:1` / Track `15.4%`) | Post-Redemption Margin Floor % |
| :--- | ---: | :---: | ---: | ---: | :---: | ---: | ---: | ---: | :---: | :---: |
| **Discovery 30m** (`pkg-discovery-30`) | ₪450 | 30m / 45m (`0.75h`) | ~₪105 | ₪345 | **76.7%** | ₪460/h | **450 pts** | 900 pts | 10.0% / 15.4% | **61.3%–66.7%** (`56.7%` @ 2×) |
| **Daytime Promo 45m** (`pkg-promo-45`) | ₪490 | 45m / 60m (`1.00h`) | ~₪153 | ₪337 | **68.8%** | ₪337/h | **0 pts** | 0 pts | 0.0% (Excluded) | **68.8%** (No double discounts) |
| **Captain's Command 60m** (`pkg-captain-60`) | ₪690 | 60m / 75m (`1.25h`) | ~₪205 | ₪485 | **70.3%** | ₪388/h | **690 pts** | 1,380 pts | 10.0% / 15.4% | **54.9%–60.3%** (`50.3%` @ 2×) |
| **Ultimate Aviator 90m** (`pkg-ultimate-90`) | ₪850 | 90m / 105m (`1.75h`) | ~₪304 | ₪546 | **64.2%** | ₪312/h | **850 pts** | 1,700 pts | 10.0% / 15.4% | **48.8%–54.2%** (`44.2%` @ 2×) |
| **Grand Odyssey 120m** (`pkg-grand-120`) | ₪1,200 | 120m / 150m (`2.50h`) | ~₪406 | ₪794 | **66.2%** | ₪318/h | **1,200 pts** | 2,400 pts | 10.0% / 15.4% | **50.8%–56.2%** (`46.2%` @ 2×) |
| **Fear of Flying 60m** (`pkg-fear-of-flying-90`) | ₪690 | 60m / 75m (`1.25h`) | ~₪205 | ₪485 | **70.3%** | ₪388/h | **690 pts** | 1,380 pts | 10.0% / 15.4% | **54.9%–60.3%** (`50.3%` @ 2×) |
| **PRO 60m** (`pkg-pro-60`) | ₪950 | 60m / 75m (`1.25h`) | ~₪211 | ₪739 | **77.8%** | ₪591/h | **950 pts** | 1,900 pts | 10.0% / 15.4% | **62.4%–67.8%** (`57.8%` @ 2×) |
| **PRO 90m** (`pkg-pro-90`) | ₪1,285 | 90m / 105m (`1.75h`) | ~₪313 | ₪972 | **75.6%** | ₪555/h | **1,285 pts** | 2,570 pts | 10.0% / 15.4% | **60.2%–65.6%** (`55.6%` @ 2×) |
| **PRO 120m** (`pkg-assessment-prep-120`) | ₪1,590 | 120m / 150m (`2.50h`) | ~₪415 | ₪1,175 | **73.9%** | ₪470/h | **1,590 pts** | 3,180 pts | 10.0% / 15.4% | **58.5%–63.9%** (`53.9%` @ 2×) |
| **Flight Foundations `5×60`** (`flight-foundations-5x60`) | ₪2,750 | 300m / 375m (`6.25h`) | ~₪1,011 | ₪1,739 | **63.2%** | ₪278/h | **2,750 pts** | Flat `1×` | 10.0% / 15.4% | **47.8%–53.2%** (`49.1%` w/ ₪800 voucher)* |
| **Advanced Captain `5×90`** (`advanced-captain-5x90`) | ₪3,390 | 450m / 525m (`8.75h`) | ~₪1,500 | ₪1,890 | **55.8%** | ₪216/h | **3,390 pts** | Flat `1×` | 10.0% / 15.4% | **40.4%–45.8%** (`42.8%` w/ ₪800 voucher)* |
| **Flight Deck Mastery `10×60`** (`atpl-concepts-10x60`) | ₪4,850 | 600m / 750m (`12.50h`) | ~₪2,007 | ₪2,843 | **58.6%** | ₪227/h | **4,850 pts** | Flat `1×` | 10.0% / 15.4% | **43.2%–48.6%** (`50.9%` w/ ₪800 voucher)* |
| **Captains' Course `10×90`** (`airline-readiness-10x90`) | ₪5,950 | 900m / 1,050m (`17.50h`) | ~₪2,981 | ₪2,969 | **49.9%** | ₪170/h | **5,950 pts** | Flat `1×` | 10.0% / ~9% blended† | **41.0%–42.0%** (`42.4%` w/ ₪800 voucher)* |
| **PRO Interview `3×90`** (`pro-interview-3x90`) | ₪2,565 | 270m / 315m (`5.25h`) | ~₪911 | ₪1,654 | **64.5%** | ₪315/h | **2,565 pts** | Flat `1×` | 10.0% / 15.4% | **49.1%–54.5%** (`49.0%` w/ ₪800 voucher)* |
| **PRO Interview `5×60`** (`pro-interview-5x60`) | ₪4,165 | 300m / 375m (`6.25h`) | ~₪1,042 | ₪3,123 | **75.0%** | ₪500/h | **4,165 pts** | Flat `1×` | 10.0% / 15.4% | **59.6%–65.0%** (`69.4%` w/ ₪800 voucher)* |
| **Gift Cards / Vouchers** | ₪50–₪1,590 | — | — | — | — | — | **0 pts** | 0 pts | 0.0% | Prevents circular ₪50 card farming |
| **Corporate Workshops** (`/workshops`) | ₪4,500 | 240m / 255m (`4.25h`) | ~₪859 | ₪3,641 | **80.9%** | ₪857/h | **0 pts** | 0 pts | 0.0% | B2B excluded |

*\*Flight Track orders purchased with a `₪800` Plan Voucher earn `0` new points (No Double Discounts), keeping realized net-cash gross margin at **42.4%–69.4%** (`10×90`: `₪5,150` cash − `~₪2,963` direct cost = `₪2,187` gross profit = **42.5%**).*
*†Even on SimDream's tightest-margin flagship (`10×90`, `49.9%` gross margin), accounting for realistic 10%–15% loyalty breakage and mix across `10:1` direct (`₪595`), `₪200` Friend Gift Card (`2,200 pts`), and `₪800` Track Vouchers (`5,200 pts`), post-redemption gross margin stays strictly inside the **41%–63%+** protection band — versus **−34% negative margin** under the retired Plan B `1:1` shekel credit model!*

- **Upgraded missions:** When recreational add-ons bump a booking up the promotional tier ladder (`lib/scheduler/mission-upgrade-promo.ts`, e.g., `60m + 1 add-on → 90m / ₪850`), earn is based on the **actual full price paid (`₪850 → 850 pts`)** only when no promo/birthday/loyalty discount was applied.
- **PRO alignment:** Unlike the old minute-based rule (where `PRO 120m` `₪1,590` earned only `120` credits = `7.5%`), `1 ₪ = 1 pt` rewards high-margin PRO customers fairly (`1,590 pts`, `10%–15.4%` value) while preserving **`58.5%–67.8%`** gross margin!

### Crew Rank Tiers (Rolling 24-Month Spend-Matched Qualification Window)

Leisure simulator pilots fly 1–4×/year; a 24-month rolling window avoids the 12-month churn cliff while keeping status aspirational. Both full-price single flights and prepaid Flight Tracks count toward **Qualifying Flights (QF)** and **Qualifying Spend / Points (Q-ILS)**:

| Crew Rank | Qualification (Rolling 24 Months) | Standard Earn Multiplier | Annual Birthday Bonus | Soft Perks (High Perceived Value, ~₪0 Cost) |
| :--- | :--- | :---: | :---: | :--- |
| **Cadet** | Free enrollment (`0–1` flights / `0 pts`) | **1.0×** (`1 ₪ = 1 pt`) | **+150 pts** | `+50 pts` signup + up to `+150 pts` social follows + Welcome Free Extra Jumpseat (`₪90` value, `₪0` cost) on 1st paid flight `≥₪690` |
| **First Officer** | **2 flights** OR **₪1,500** (`1,500 pts`) | **1.25×** *(2× in 90d)* | **+250 pts** | 1× Free Extra Jumpseat Guest on every flight (`₪0` cost) + Digital Flight Deck Logbook Summary |
| **Captain** | **4 flights** OR **₪3,500** (`3,500 pts`) *(or any 5-Pack Track)* | **1.50×** *(2× in 90d)* | **+400 pts** | Above + **1 Annual Off-Peak Upgrade Credit** (`60m→90m`, Sun–Tue `10:00–18:00`) + Priority Captain Request |
| **Fleet Captain** | **7 flights** OR **₪6,000** (`6,000 pts`) *(or any 10-Pack Track)* | **1.50×** *(2× in 90d)* | **+600 pts** | Above + **2 Annual Off-Peak Upgrade Credits** + 48h Early Access to Fri/Sat Peak Slots |

### The 90-Day "Stay Current" `2×` Accelerator
- Completing another eligible full-price single flight **within 90 days** of the previous completed flight earns **`2.0×` Flight Points** (replaces the Crew Rank multiplier; **hard cap `2.0×`** — never stacked to `3×`; Flight Tracks stay flat `1.0×`).
- Enables automated lifecycle reminders at Day 45 and Day 75: *"Your 737 Currency Window closes in 15 days — fly before [Date] to earn 2× Flight Points."*

---

## 3. Behavioral Psychology & Sales Architecture

Option 1 is not merely a math patch — every earn rate, bonus trigger, tier threshold, and redemption ratio is deliberately engineered around five validated behavioral-economics mechanisms tailored to a **single-bay, high-ticket experiential simulator**:

### 1. Medium Maximization ("Big-Number Points" Effect — Hsee, Yu, Zhang & Zhang)
- Customers evaluate loyalty rewards disproportionately by the **nominal magnitude of the medium** (points earned) before converting to cash. Seeing **`+690 Flight Points`** after a `60m` flight (`+1,380 pts` within 90 days) or **`+5,950 Flight Points`** after a `10×90` Captains' Course feels dramatically more generous and celebratory than seeing `₪60` — while the true financial rebate stays tightly controlled at **`8.3%–15.4%`** (vs. the catastrophic `72%–84%` Plan 1:1 cash-credit trap that destroyed margin under Plan B).
- Decoupling the currency unit (`1 ₪ = 1 pt`) from the cash exchange rate (`10 pts = ₪1` base) gives SimDream **airline-grade pricing power**: promotions and Wix automations can run "+100 Bonus Points" or "2× Points Weekends" without ever eroding headline shekel prices.

### 2. Endowed Progress Effect (Nunes & Drèze)
- Starting a brand-new visitor at **0** creates psychological friction; starting them with an artificial head start measurably lifts first-booking conversion and account completion.
- SimDream's Wix engagement triggers grant **`+50 pts`** on account sign-up and **`+50 pts × 3`** for following Instagram, Facebook, and TikTok = **`200 pts` on Day 0** (`33%` of the way toward the first `600-pt` `₪50` Flight Voucher and `44%` of the way toward a `450-pt` Extra Jumpseat).
- **Zero-Spend Exploit Guard:** Because the lowest redeemable voucher is **`600 pts`** (`₪50`), direct `/book` checkout requires **`250 pts`** on an eligible paid flight, and **First Officer** requires **`1,500 pts`**, a zero-spend account (`200 pts`) can **never** mint a free voucher or unlock free status — it can only feel endowed momentum that converts into their first paid booking!

### 3. Goal-Gradient Hypothesis (Hull / Kivetz, Urminsky & Zheng)
- Effort and purchase frequency accelerate sharply as a customer approaches a visible milestone. Option 1 places **three high-leverage goal gradients** directly on the customer's natural spend curve:
  1. **First-to-Second Flight Pull (`690 pts → 1,500 pts` + 90-Day `2×`):** A `60m` flight (`690 pts`) + `200` engagement pts puts a new pilot at `890 pts` — already past the `600-pt` voucher threshold and over halfway to **First Officer (`1,500 pts`)**. Returning within 90 days (`2× = 1,380 pts`) vaults them straight past `2,200 pts` and unlocks permanent Free Extra Jumpseat perks.
  2. **The `10×90` Fleet Captain Pull (`5,950 pts → 6,000 pts`):** A buyer of SimDream's flagship `10×90` Captains' Course (`₪5,950`) earns **`5,950 pts`** — landing deliberately **just 50 points shy of the `6,000-pt` Fleet Captain threshold** (and immediately qualifying via the 10-pack shortcut or a single `+50` signup/social action), creating an instant celebration moment and locking in 24-month loyalty.
  3. **Annual Birthday Escalator (`+150 → +250 → +400 → +600 pts`):** Escalating annual birthday points keep upper ranks emotionally tangible every year without costing cash until redeemed on a future paid session.

### 4. Asymmetric Redemption Valuation (Steering Burn Toward High-LTV & `₪0`-Cost Inventory)
Instead of a flat `1:1` burn where every redemption costs SimDream 100% hard cash, Option 1 creates a **deliberate value ladder** that rewards customers most when they choose behaviors that grow SimDream's LTV and fill empty capacity:

| Burn Path | Points Cost | Reward Value | Effective Value / Pt | Bonus vs `10:1` Base | Strategic Business Purpose |
| :--- | ---: | ---: | :---: | :---: | :--- |
| **Unlimited Friend Gift Card** | `2,200 pts` | `₪200` | **`9.1%`** (`₪0.091`) | `-9%` premium | Slight `-9%` premium (`2,200 pts → ₪200`) + `[gc-conv:<hex>]` idempotency allows genuine unlimited gifting (`FRIEND_GIFTCARD_COOLDOWN_DAYS = 0`) |
| **Flight Voucher — Entry (Cadet)** | `600 pts` | `₪50` | **`8.3%`** (`₪0.083`) | `-17%` | Accessible fast win after 1st flight + engagement; encourages saving for higher tiers |
| **Direct `/book` Offset & FO Voucher** | `250–3,000 pts` / `1,000 pts` | `₪25–₪300` / `₪100` | **`10.0%`** (`₪0.100`) | Baseline | Frictionless 1-click utility; eliminates orphaned points and Zeno's Paradox |
| **Flight Voucher — Captain / Fleet Captain** | `1,400` / `1,800 pts` | `₪150` / `₪200` | **`10.7%–11.1%`** | `+7%–11%` | Rewards holding points across 2–3 flights (Captain `1,400→₪150`, Fleet Captain `1,800→₪200`) |
| **Flight Track Plan Vouchers** (`₪2,500+`) | `1,500` / `2,700` / `4,200` / `5,200 pts` | `₪200` / `₪400` / `₪650` / `₪800` | **`13.3%–15.5%`** | **Up to `+54%`** | Steers repeat pilots into multi-session prepaid **Flight Tracks** (Cadet `1,500→₪200`, FO `2,700→₪400`, Captain `4,200→₪650`, Fleet Captain `5,200→₪800`; high cash flow & LTV, `0` earn on discounted track) |
| **Off-Peak Cockpit Upgrades** (Sun–Tue) | `900` / `1,100 pts` | `₪160` / `₪200–₪250` | **`17.8%–22.7%`** | **`+78%–127%`** | Fills zero-opportunity-cost Sun–Tue `10:00–18:00` bay hours at `~₪95` variable cost |
| **Extra Jumpseat Passenger** | **`450 pts`** | **`₪90`** | **`20.0%`** (`₪0.200`) | **`+100%`** | **`₪0` marginal cost** to SimDream — and brings a warm, excited friend physically inside the 737 MAX cockpit (the highest-converting organic referral channel!) |

### 5. The Fundamental Loyalty Equation & Staging Anti-Exploit Audit

Every loyalty economy obeys one iron law:

$$\text{True Rebate \%} = \left(\frac{\text{Points Earned}}{\text{₪ Spent}}\right) \times \left(\frac{\text{₪ Redemption Value}}{\text{Point}}\right)$$

Auditing the live `SimDream-Staging` configuration against this equation uncovered **three critical exploits** that Option 1 permanently closes:

1. **Exploit #1 — The `₪0`-Spent Captain (Free-Points Rank Inflation):**
   - *Before (Rev 9):* Wix Loyalty Tiers were set to `150 / 400 / 1,000` points while Wix's built-in engagement triggers awarded `+50` signup + `+150` social follows (`200 pts`) + birthday bonuses. A user who spent **`₪0`** instantly surpassed **First Officer (`150 pts`)** on Day 1 and could hit **Captain (`400 pts`)** or redeem a `₪200` voucher without ever paying for a flight.
   - *Option 1 Fix:* Rank thresholds are locked 1:1 to 24-month spend (`1,500 / 3,500 / 6,000 pts`) and the minimum voucher is `600 pts` (`₪50`). Free engagement (`200 pts`) creates endowed progress without ever granting free status or free vouchers.
2. **Exploit #2 — The `72%–84%` Flight Track `1:1` Rebate Trap:**
   - *Before (Plan B):* Full-price Flight Tracks earned `1 Credit per ₪1 paid` where `1 Credit = ₪1` cash (`1.0 × 1.0 = 100%` gross credit!). Buying a `₪5,950` `10×90` Track minted `₪5,950` in 1:1 credits — enough for seven `₪800` Plan Vouchers (`72%–84%` effective rebate), pushing `10×90` net gross margin down to **`−34%`**.
   - *Option 1 Fix:* With `1 ₪ = 1 pt` and `10 pts = ₪1` (`5,200 pts = ₪800` max on Tracks), `5,950 pts` represents **`₪595`** (`10.0%` direct) to **`₪800` + `750 pts` leftover** (`15.4%` peak Track), cutting liability by **~85%** and locking `10×90` gross margin solidly above **`41%`**.
3. **Exploit #3 — Inverted Fleet Captain & PRO High-Spender Earn Rate:**
   - *Before (Rev 9):* Single flights earned by *minutes* (`1m = ₪1`) while Flight Tracks earned by *shekels* (`1 ₪ = 1 Credit`). A premium **`PRO 120m` (`₪1,590`)** pilot earned only `120` credits (**`7.5%`**), whereas a recreational `90m` (`₪850`) pilot earned `90` (**`10.6%`**), and a Fleet Captain paying `₪1,590` earned a *lower* effective rate than a Cadet flying `90m` within 90 days!
   - *Option 1 Fix:* Universal **`1 ₪ Spent = 1 Flight Point`** rewards every single flight (recreational, Fear of Flying, and PRO `₪950` / `₪1,285` / `₪1,590`) strictly proportionally to revenue paid, while tiered birthday bonuses (`+150 / +250 / +400 / +600 pts`) and 2 annual upgrades + 48h priority access make **Fleet Captain** unambiguously the most rewarding tier.

---

## 4. Automated Wingman Referral & Sign-Up Rules (Anti-Abuse & Legal Compliance)

1. **Verified Sign-Up Welcome Perk (Zero Cash Fraud Surface & Israeli §30A Safe):**
   - Creating a verified Wix Member account grants **`+50` Flight Points** (plus up to `+150` pts for social follows — below the `600 pt` voucher threshold, preventing zero-spend cash farming) and **1× Free Extra Jumpseat Passenger (`₪90` retail, `₪0` marginal cost)** on their first paid `₪690+` flight. Zero bare-email cash vouchers and 100% compliant with Israeli Anti-Spam Law (`חוק הספאם` §30A).
2. **Automated Wingman Referral Engine (`₪50` Friend PromoCode → Auto-Minted `₪100` Referrer Wix Gift Card):**
   - **Unlocking a personal referral link:** Only members with **≥1 completed paid flight** receive a shareable referral link/code in `/dashboard` (friends opt in themselves via that link — 100% §30A compliant).
   - **Referred Friend (`₪50` `WINGMAN-*` Wix Coupon / PromoCode):** Must be strictly new across **normalized email HMAC**, **E.164 phone HMAC**, and **Wix `contactId`** (reusing `lib/wix/birthday-claim-identity.ts`). Receives a single-use **`₪50` `WINGMAN-*` Wix Coupon (PromoCode)** with a **90-day TTL** off their **first paid 60m+ flight** (`minimumSubtotal: 690`, strict **No Double Discounts**).
   - **Automatic Referrer Reward (Real `₪100` Wix Gift Card — Stored NIS Value):**
     - On `ORDER_PAID` of the referred friend's booking, the referral records **`PENDING (₪100)`** in the referrer's `/dashboard` — **never** issued at booking time (preventing book → grab Gift Card → cancel-for-refund abuse under `/rules` clause 13).
     - **24 hours after the friend's scheduled flight passes** with confirmed/completed status and zero cancellation or refund, an automated server workflow calls **Wix Gift Cards V1** (`createGiftCard` with `initialValue: 100 ILS`, Ivory `₪100` design, idempotent `idempotencyKey: referral-gc:<friendOrderId>`) and automatically emails the referrer their `₪100` SimDream Gift Card.
   - **Unit Economics:** Total acquisition cost = **`₪150`** (`₪50` Friend PromoCode + `₪100` Referrer Gift Card) on a `₪690+` new-customer booking (**21.7% CAC on `60m`**, **17.6% on `90m`**, **12.5% on `120m`** — squarely inside SimDream's profitable Tel Aviv Meta/Google ad CAC of `₪120–₪250`).
   - **Abuse Controls & Split `409` Claim UX:** One-time bounty per strictly-new friend (**first completed paid 60m+ flight only**); hard cap of **10 rewarded referrals per calendar year** (`₪1,000`/yr max) per referrer; self-referral blocked across email, phone, and `contactId`. `POST /api/loyalty/referral/claim` returns distinct HTTP `409` `data.code` values (`'self-referral'`, `'existing-customer'`, `'annual-cap'`) rendered as distinct 7-language messages in `WingmanFriendClaimCard` (`resolveReferralClaim409Message`).

---

## 5. Own-Flight Redemption Mechanics, Caps & Expiration

### Four Burn Paths for Self-Earned Flight Points (Zero Gift Card Stacking)

1. **Amazon-Style 1-Click Sum Off Flight at `/book` (`10 pts = ₪1`):**
   - Redeem in **`10`-point whole-shekel steps** (minimum **`250 pts = ₪25`**).
   - **Order-total & hard per-flight cap (eliminates Zeno's Paradox while preserving cash margin):** Redeem up to **`Math.min(30% peak / 50% off-peak of subtotal, ₪300)`** (`REDEEM_MAX_SINGLE_FLIGHT_ILS = 300`, i.e., `3,000 pts`; off-peak = Sun–Tue `10:00–18:00`). Because the percentage cap applies to the *order subtotal* rather than the *remaining balance*, pilots can drain balances cleanly down to `0` while large balances stay capped at `₪300` per single flight.
   - **Ineligible for direct checkout redemption:** `pkg-promo-45`, Flight Tracks (use the tiered Plan Vouchers below), Gift Card/Voucher purchases, Corporate Workshops, and any order already using Birthday 10%/15% or a PromoCode (Wix Coupon).
2. **Tiered Native Wix Loyalty Coupons (`POST /api/loyalty/convert-coupon`):**
   - Redeems settled points atomically via `POST /loyalty-coupons/v1/coupons/redeem-my-coupon` (managed fallback: `POST /loyalty-coupons/v1/coupons`) against active Wix Loyalty Rewards — Wix natively generates each single-use, transferable, non-stackable, never-expiring coupon code, atomically deducts points, links `accountId`/`memberId`/`transactionId` to the Wix Contact, enforces **"No Double Discounts"** (max 1/order, zero new points earned), and surfaces live `ACTIVE`→`APPLIED` status in `/dashboard` **"My Vouchers & Gift Cards"** via `GET /loyalty-coupons/v1/coupons/my-coupons`:
     - **Flight Vouchers** (`bookings`, eligible single flights `₪450+`): **`600 pts → ₪50`** (Cadet), **`1,000 pts → ₪100`** (First Officer), **`1,400 pts → ₪150`** (Captain), **`1,800 pts → ₪200`** (Fleet Captain).
     - **Flight Track Plan Vouchers** (`pricingPlans`, eligible Flight Tracks `₪2,500+`, up to **`+54%` bonus value**): **`1,500 pts → ₪200`** (Cadet), **`2,700 pts → ₪400`** (First Officer), **`4,200 pts → ₪650`** (Captain), **`5,200 pts → ₪800`** (Fleet Captain).
3. **Option B Unlimited `₪200` Friend Gift Card (`POST /api/loyalty/convert-gift-card`):**
   - Members with `>= 2,200` settled Flight Points may convert **`2,200 pts → ₪200`** into a Bookings-only, never-expiring Wix Gift Cards V1 code with optional native `SendGiftCardEmail` (`POST /gift-cards/v1/gift-cards/{id}/send-email`), **unlimited conversions** (`FRIEND_GIFTCARD_COOLDOWN_DAYS = 0`, no 30-day cooldown) protected by per-request `[gc-conv:<hex>]` idempotency and atomic point rollback if Gift Card creation fails.
4. **High-Value Cockpit Perks & Off-Peak Upgrades (Highest Value per Point, Lowest SimDream Cost):**
   - Enforced with strict selection binding (`isUpgradeEligibleForSelection()` in `lib/loyalty/loyalty-rules.ts`) in both `/book` and `POST /api/wix/loyalty/claim` (`selectedAddonIds` & `bookedAddOns`) so upgrades only discount a matching add-on (`addon-extra-seat` for `extra_jumpseat`; `addon-cold-dark` or `addon-xwind-ifr` for `offpeak_module`) or `pkg-ultimate-90` (`offpeak_plus_30m`), and on cancellation `reverseOrderLoyalty()` restores **only `pointsCost`** (`450 / 900 / 1,100 pts`) rather than retail value:

| Reward | Flight Points Cost | Retail Value | Perceived Value / Pt | Est. SimDream Cost | Eligibility |
| :--- | ---: | ---: | :---: | ---: | :--- |
| **Extra Jumpseat Passenger** *(fast 1st win)* | **450 pts** | ₪90 | **20.0%** (`+100%`) | **₪0** | Any recreational slot |
| **Off-Peak +30m Upgrade (`60m→90m`)** | **900 pts** | ₪160 | **17.8%** (`+78%`) | **~₪95** | Sun–Tue `10:00–18:00` (`105m` slot fit) |
| **Off-Peak Cold & Dark OR X-Wind/IFR Module** | **1,100 pts** | ₪200–₪250 | **18.2%–22.7%** (`+82%–127%`) | **~₪95** | Sun–Tue `10:00–18:00` (slot fit) |

### Expiration Policy — **Never Expire**
- **Flight Points never expire:** Stay in the pilot's Wix Loyalty V1 account indefinitely until redeemed (United MileagePlus / Delta SkyMiles model).
- **Converted Vouchers, Friend Gift Cards & Referral Gift Cards never expire** (issued `WINGMAN-*` friend intro coupons carry a **90-day TTL**).
- **Rolling windows apply only to status & acceleration:** **Crew Rank tiers** (24-month rolling qualification) and the **90-Day "Stay Current" `2×` Currency Bonus** incentivize timely returns without ever confiscating earned points.

---

## 6. Real-World Benchmarks & Rejected Alternatives (Decision Record)

### Real-World Case Studies Used to Shape This Spec
- **United MileagePlus & Delta SkyMiles:** Spend-aligned qualification (`PQP`), capacity-gated upgrades (`PlusPoints`), and **"Miles Never Expire"** informed our 24-month rolling Crew Ranks, spend-matched point thresholds (`1,500 / 3,500 / 6,000`), and zero-expiry balances.
- **Starbucks Rewards & Sephora Beauty Insider:** Proved **tiered asymmetric redemption ladders** steer members toward higher-margin / higher-LTV redemptions while **Medium Maximization** (earning hundreds/thousands of points) drives far higher perceived generosity than raw cash-back cents.
- **Barry's ("The Academy"):** Proved **`₪0`-marginal-cost status perks** (Extra Jumpseat, 48h Fri/Sat priority access) drive retention and warm referrals without eroding headline prices.
- **Amazon "Shop with Points":** Proved **1-click partial checkout offset** (`10 pts = ₪1`) eliminates orphaned points and mental-math friction.
- **Airbnb, Dropbox & Wolt:** Proved double-sided referrals thrive **only when gated to completed paid orders** (`24h` post-flight) and capped against self-referral / multi-account farming.

### Explicitly Rejected Alternatives (Do Not Reintroduce Without Owner Review)
1. **Plan B `1 ₪ = 1 Credit (1:1 cash)` on Flight Tracks:** Rejected — created a `72%–84%` effective rebate trap and `−34%` negative margin on `10×90`. Replaced by Option 1 (`1 ₪ = 1 pt`, `10 pts = ₪1` base, `5,200 pts → ₪800` max Track Voucher).
2. **Low Wix Tier thresholds (`150 / 400 / 1,000` pts):** Rejected — allowed `₪0`-spent accounts to reach First Officer/Captain via free signup/social/birthday triggers. Replaced by spend-matched `1,500 / 3,500 / 6,000` pts.
3. **Minute-based single-flight earn (`1m = ₪1`) alongside shekel-based Track earn:** Rejected — inverted Fleet Captain and PRO `₪1,590` earn rates. Replaced by universal `1 ₪ = 1 Flight Point`.
4. **Par-priced self-earned loyalty-to-Gift-Card conversion (replacing non-stackable Coupons):** Rejected — pricing Gift Cards at `10:1` par breaks No Double Discounts (Terms 8.1). Standard self-earned discount conversion uses non-stackable Wix Loyalty Coupons V1; the optional `₪200` Friend Gift Card carries a `9.1%` premium (`2,200 pts → ₪200`) and, per owner decision in `PR #547` (`v1.62.0`), supports **unlimited conversions** (`FRIEND_GIFTCARD_COOLDOWN_DAYS = 0`, no 30-day cooldown) with `[gc-conv:<hex>]` per-request idempotency.
5. **Paying `₪50` cash credit for bare contact submission / free sign-up:** Rejected — creates fake-email farming and §30A spam risk. Replaced by `+50` signup points (below the `600-pt` voucher floor) + Free Extra Jumpseat on first `₪690+` flight.
6. **Capping redemption at "50% of the *balance*":** Rejected — triggers Zeno's Paradox. Replaced with **30% peak / 50% off-peak of the *order subtotal*** up to `₪300` (`3,000 pts`).

---

## 7. Wix Loyalty V1 Technical Architecture (Hybrid Ledger + Unified Pricing Provider)

```mermaid
flowchart LR
    Pilot["Pilot on /book or /dashboard"] -->|GET /api/loyalty/account\n(24m Ranks + Auto Hold Check)| WixLoyalty["Wix Loyalty V1 REST\n(Programs + Accounts + Transactions + Tiers 1.5k/3.5k/6k)"]
    Pilot -->|GET /api/loyalty/referral\n(Native 12-char / HMAC CREW-REF-* + Cap)| ReferralAPI["Wingman Referral Engine\n(lib/wix/loyalty-referral.ts)"]
    Friend["New Pilot on /crew-club?ref="] -->|POST /api/loyalty/referral/claim\n(Anti-Fraud + code-only coupon dedup + Contacts V4 phone/label check + 90d ₪50 WINGMAN-* + Split 409 + Contacts V4 Upsert)| CouponAPI["Wix Loyalty Coupons V1 & Coupons V2\n(Flight 600/1k/1.4k/1.8k / Track 1.5k/2.7k/4.2k/5.2k / 90d WINGMAN-*)"]
    Pilot -->|POST /api/wix/loyalty/claim\n(10:1 Offset or 450/900/1.1k Upgrade Hold)| ClaimAPI["POST /api/wix/loyalty/claim\n(Fixed-Shekel / Upgrade promoKind: 'loyalty')"]
    Pilot -->|POST /api/loyalty/convert-coupon\n(Tiered Points + Atomic Rollback)| CouponAPI
    Pilot -->|POST /api/loyalty/convert-gift-card\n(2,200 pts -> ₪200, Unlimited + Pre-Dispatch Rollback & Net-Delta Retry)| WixGC["Wix Gift Cards V1 REST\n(₪200 Friend GC + ₪100 Referral GC)"]
    ClaimAPI -->|adjust-points -holdPts (revision + <=100c [hold:*])| WixLoyalty
    ClaimAPI -->|Compact HMAC Claim (c, h, u, i)| Cart["Wix Cart V2 + eCom Validations SPI\n(Non-Stacking Enforcement)"]
    Cart -->|Signed RS256 JWT| Provider["SimDream Unified Pricing Provider\n(/api/wix/birthday-pricing/v1/calculate-price)"]
    WixOrder["Wix Order Webhooks (HMAC CLI Forward / RS256 JWT)\nPOST /api/wix/loyalty/webhooks/order-paid\nPOST /api/wix/loyalty/webhooks/order-reversed"] -->|earn-points (1 ₪ = 1 pt, idempotencyKey earn:<orderId>)\nadjust-points ([restore:*] holdId dedup / [revoke:*])| WixLoyalty
    Reconcile["Self-Healing 20m Hold Reconciliation\nPOST /api/wix/loyalty/reconcile-holds\n+ resolveMemberCrewClubSnapshot()"] -->|adjust-points [hold-release:<holdId>]\n(vs Bookings Reader V2)| WixLoyalty
    PostFlight["6h Scheduled Maintenance (.github/workflows/loyalty-maintenance.yml)\nPOST /api/wix/loyalty/referrals/settle (24h Post-Flight, 10/yr Cap)\nGET /api/wix/loyalty/health (8-API Read-Only Scope & Program Probe)"] -->|createGiftCard 100 ILS\nreferral-gc:<orderId>\n+ SendGrid Email| WixGC
```

### Architectural Invariants
- **Verified Live Wix Loyalty V1 REST Endpoints:** Runtime adapters (`lib/wix/loyalty.ts`, `lib/wix/loyalty-health.ts`, `lib/wix/loyalty-settlement.ts`) target Wix's live split-service V1 Loyalty REST APIs: `GET /loyalty-programs/v1/program`, `POST /loyalty-accounts/v1/accounts/query`, `POST/GET /loyalty-accounts/v1/accounts`, `POST /loyalty-accounts/v1/accounts/{accountId}/adjust-points` (numeric `revision`, `<=100`-char `description`), `POST /loyalty-accounts/v1/accounts/{accountId}/earn-points` (`appId` + `idempotencyKey`), `POST /loyalty-transactions/v1/loyalty-transactions/query`, `GET /loyalty-rewards/v1/rewards`, `POST /loyalty-coupons/v1/coupons/redeem-my-coupon`, `GET /loyalty-coupons/v1/coupons/my-coupons`, and `POST /_api/bookings-reader/v2/extended-bookings/query`.
- **Authoritative Ledger in Wix Dashboard:** Wix Loyalty stores every pilot's Flight Points balance and transaction audit trail natively, with zero external database.
- **Worker Bundle Discipline (14 MiB Budget):** All Wix Loyalty V1, Rewards/Coupons V1, Referral V1, and Gift Cards V1 calls run over lightweight REST `fetch` via `lib/wix/managed-app-auth.ts` (plain-value per-isolate token cache, zero cross-request `inFlight*` Promise sharing for Cloudflare Workers `workerd` safety).
- **Unified Pricing Provider (`promoKind: 'birthday' | 'loyalty'`):** Both the RS256-verified Next.js callback (`/api/wix/birthday-pricing/v1/calculate-price`, `lib/wix/birthday-pricing-server.ts`) and the Wix CLI `birthday-pricing` extension (`wix-apps/sim-dream-birthday-pricing/`) enforce live schedule-grid validation (`offeredWixDepartureFor()` / `schedule-grid.ts`), `CONFIRMED`/`PENDING`-only Bookings Reader V2 hold-replay protection (`isLoyaltyHoldUsedByOtherBooking()` — never blocking retries on unpaid `CREATED` drafts), single-winner **No Double Discounts**, `10 pts = ₪1` fixed-shekel caps (`Math.min(30% peak / 50% off-peak, ₪300)`), and add-on-bound Cockpit Perks (`450 / 900 / 1,100 pts`).
- **HMAC CLI & RS256 Order Webhooks, Idempotent Settlement & Self-Healing 20m Holds:** `verifyWixLoyaltyWebhookRequest()` (`lib/wix/loyalty-webhooks.ts`) verifies both HMAC-SHA-256 CLI forwards from `wix-apps/sim-dream-birthday-pricing/` (`X-SimDream-Webhook-Signature` + `X-SimDream-Webhook-Timestamp` ±5m replay guard using `WIX_BIRTHDAY_CLAIM_SECRET` read independently of `WIX_BIRTHDAY_PRICING_PROVIDER_ENABLED`, strict `PAID` / `FULLY_REFUNDED` status checks, and decoupled `WIX_BIRTHDAY_CLAIM_FIELD_ID`) and RS256 Wix Webhooks V2 JWTs. `order-paid` earns `1` Flight Point per `₪1` paid on full-price single flights (with live 24m rank / 90d `2×` multiplier) and flat `1×` on full-price Flight Track Plans (with staging/live-plan fallback when `WIX_PLAN_ID_*` env vars are unset), and records a zero-delta `[hold-settled:<holdId>]` `balance` marker via `recordSettledLoyaltyHold()`; `order-reversed` revokes earned points and restores spent points with per-hold `holdId` deduplication (`restoreByHold.size === 0` blanket guard for safe multi-hold retries, restoring exact `pointsCost` on upgrades); abandoned holds older than `20m` auto-release via `reconcileExpiredLoyaltyHolds` (strict multi-page reads on `/api/wix/loyalty/reconcile-holds`, skipping full-price/non-loyalty/plan-paid bookings and requiring `createdDate` inside the hold window). Wingman phone prior-booking checks (`findWixReferralContactsByPhone`) and settlement contact lookups (`fetchWixReferralContact`) fail closed on Contacts V4 5xx/timeouts (404 remains null), and `queryUsedWingmanCouponIds` sorts newest-first with a `dateCreated` cutoff. All 6 member loyalty routes share `requireVerifiedMember()` (`lib/auth/request-auth.ts`), and `convert-gift-card` guards ambiguous timeouts with `4xx != 408` / pre-dispatch rollback + net-delta retry (`ensureWixLoyaltyAccountRevision()`).
- **7-Language & RTL Discipline:** All UI copy (`lib/loyalty/copy/*`, `lib/loyalty/load-member-copy.ts`, `lib/loyalty/member-copy/*`, `lib/loyalty/load-phase2-copy.ts`, `lib/loyalty/phase2-copy/*`, `lib/loyalty/points-guide-copy.ts`, `lib/loyalty/crew-club-promo-copy.ts`, `lib/loyalty/dashboard-vouchers-copy.ts`, `lib/loyalty/guest-benefits-copy.ts`) and `/rules#loyalty` Clause 16 ship simultaneously in `he`, `en`, `ru`, `fr`, `ar`, `es`, `de` with numeric/currency tokens wrapped in `<bdi dir="ltr">` (`AGENTS.md` §2).

---

## 8. Website Placement Map & Activation Gate

| Surface | Route / Slot | Scope & Constraints |
| :--- | :--- | :--- |
| **Dedicated Program Guide** | `/crew-club` | Streamlined 6-section 7-language public Crew Club page (`Hero` 3-stat strip + jump links → `#earn` with 6 triggers + 4 earn examples + `2×` bar → `#redeem` with embedded Cockpit Perks → `#ranks` unified 2×2 Rank & Rewards cards → `#wingman` → `#faq` → `#terms` → CTA). |
| **Navigation & Footer** | `Experiences` flyout + phone drawer + footer | Discoverable entry to `/crew-club` with **0 new top-level desktop header triggers** (preserves single-row header geometry across all 7 locales). |
| **Offers Hub** | `/offers` | Featured Crew Club banner positioning Flight Points (`1 ₪ = 1 pt`, up to `₪800` off Flight Tracks) under strict **No Double Discounts**. |
| **Home Page** | `/` (`HomeHero`, below Hero CTAs) | Compact above-the-fold Crew Club callout (`data-home-crew-club`) directly below the Hero CTAs linking to `/crew-club`. |
| **Member Flight Deck** | `/dashboard` | Tabbed Crew Club workspace (`Wallet & Rewards` \| `Wingman Referrals` \| `Points Activity`) positioned below Upcoming Sessions & compact Flight Tracks: Flight Points balance (`10 pts = ₪1` + direct checkout link), 24m Crew Rank progress + inline perks, 90-day `2×` status, live **"My Vouchers & Gift Cards"** tracker (`ACTIVE`→`APPLIED` with 1-click redeem links and received-vs-sent Gift Card distinction), side-by-side Voucher vs. unlimited `2,200 pts → ₪200` Friend Gift Card cards, Flight Points ledger, and Wingman referral link + WhatsApp/Email P2P Invite Composer. |
| **Checkout Flow** | `/book` | 1-click Flight Points redeem toggle (`10 pts = ₪1`, min `250 pts = ₪25`, `Math.min(30% peak / 50% off-peak, ₪300)`) or add-on-bound Cockpit Perks (`450 / 900 / 1,100 pts`), enforcing strict single-winner No Double Discounts; anonymous returning guests also receive a privacy-safe `GuestLoyaltyBenefitsBanner` nudge (`POST /api/loyalty/guest-benefits`) to sign in without exposing balances. |
| **Post-Booking Guest Prompt** | `/book/success` | Non-intrusive prompt inviting guest bookers to activate their Wix Site Member account to view and redeem earned Flight Points in `/dashboard`. |
| **Binding Legal Terms** | `/rules#loyalty` (**Clause 16**) | Binding 7-language Crew Club & Wingman Referral terms (`16.1`–`16.5`, preserved strictly after Clause 15 `#consent` without renumbering Clauses `1–15`). |

### Fail-Closed Backend Feature Flag (`WIX_LOYALTY_ENABLED=true`)
- Live Wix Loyalty V1 operations are **fail-closed** behind `WIX_LOYALTY_ENABLED=true` (`lib/wix/loyalty-config.ts`), configured on `SimDream-Staging`.
- **Phased Status:** **Phases 1, 1.5, 2, 3 / Phase C, P0/P1 Hardening, Option B Native Wix Stack, and Option 1 Points Economy** are implemented; **ONLY Phase 4 (Historical Customer Backfill & Launch Email)** remains intentionally deferred until post-transition owner CSV audit sign-off.

---

## 9. Security, Legal & Quality Gates (Before Any Phase Ships)

- **Zero Client Authority:** Browser never submits point earn amounts, multipliers, rank tiers, or discounted prices; all calculations run server-side and in Wix Loyalty V1.
- **Rate Limiting & Privacy:** Loyalty endpoints enforce isolated per-scope rate limits (`lib/security/rate-limit.ts`), same-origin checks, `Cache-Control: private, no-store`, and never leak another member's balance or referral status.
- **Brand Voice & Copy Registers (7 Languages):** Marketing and member copy use warm, plain-spoken aviation copy (`1 ₪ = 1 Flight Point`, `10 pts = ₪1`, `90-Day 2× Currency`, `Up to +54% value on Flight Tracks`, `Flight Points never expire`), keeping `<bdi dir="ltr">` isolation on numbers and zero forbidden/clinical claims.
- **Binding Terms Published (`/rules#loyalty`, Clause 16):** Dedicated Loyalty & Referral clause `16.1`–`16.5` across all 7 languages (`LEGAL_DOCUMENT_VERSION = '2026-12-10'`, `CONSENT_VERSION = '2026-12-10.1'`, including all 4 Flight & Flight Track voucher tiers and unlimited `₪200` Friend Gift Card conversions in Clause 16.3, 7-locale internal `"Wix"` debranding, and preserving Clauses `1–15` per `AGENTS.md` §2).
- **CI Gates:** `npm run lint`, `npm run test:quick`, `npm run build`, `npm run docs:verify`, `npm run wix:build` (`<14 MiB`), and staging Booking QA verification.
