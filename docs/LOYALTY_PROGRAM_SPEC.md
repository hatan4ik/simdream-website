# SimDream Loyalty & Referral Program Specification ("SimDream Crew Club")

> **Status:** Approved Design Specification (Rev 5, 2026-12-07) — **Phase 1 + Phase 1.5 Implemented (PR #494 + Phase 1 PR B + Phase 1.5 Settlement, Hold Reconciliation & 24m Ranks)** — public `/crew-club`, site-wide placements, and `/rules#loyalty` (Clause 16) are live; live Wix Loyalty V2 backend, 1:1 coupon conversion, `/book` & `/dashboard` redemption flows, RS256-verified Wix order settlement/reversal webhooks, 20-minute self-healing hold reconciliation, and full 24-month dual-metric Crew Rank qualification are implemented and gated **fail-closed behind `WIX_LOYALTY_ENABLED=true`** (already set on `SimDream-Staging` via Wix CLI; live on next release).
> **Authoritative backend target:** Wix Loyalty V2 + Wix Coupons V2 + Wix Gift Cards V1 (SimDream-Staging first; never writes to the live Editor site).
> **Wix Terminology Contract:** **Voucher / PromoCode** = **Wix Coupon** (discount code; enforces No Double Discounts, never expires). **Gift Card** = **Wix Gift Card** (stored NIS cash tender; immutable `initialValue`, stacks in Wix Cart V2, 5-year statutory minimum under Israeli law §14ח — configured with no expiry).
> **Supersedes:** Unimplemented passive 5%/7%/10% returning-customer discount draft in `docs/Checkout-Awareness.md`.

---

## 1. Locked Program Decisions (Owner-Approved)

| Area | Locked Rule |
| :--- | :--- |
| **Discount Governance** | **Option A — Unified Loyalty + Strict Single-Winner ("No Double Discounts").** Replaces the passive 5%/7%/10% returning-customer draft. At checkout, only **one** promotion may apply per order: Birthday (10%/15%) **OR** PromoCode (Wix Coupon) **OR** Loyalty Redemption **OR** `pkg-promo-45` **OR** Flight Track (enforces `/rules` Terms clause 8.1). |
| **Currency & Labeling** | **Flight Credits (`1 Flight Minute = ₪1`)** — e.g., flying a 60-minute session earns **₪60 in Flight Credits**. Displayed unambiguously as `Flight Credits (1 Min Flown = ₪1)` across all 7 locales so no visitor mistakes a `60` balance for a free 60-minute (₪690) session. |
| **Own-Flight Redemption** | **Three burn paths (1:1 cash value, strict No Double Discounts):** (1) **1-click Sum Off Flight** at `/book` checkout (capped at 30% peak / 50% off-peak of order total); (2) **Convert settled points 1:1 into a transferable single-use Wix Coupon / PromoCode** (`₪100` / `₪200` / `₪300` tiers, min spend `₪450+`, **never expires**); (3) **Off-Peak Cockpit Upgrades & Perks**. Self-earned points never convert into Wix Gift Cards. |
| **Expiration Policy** | **Never Expire (United MileagePlus / Delta SkyMiles model).** Earned Flight Credits, converted PromoCodes, and issued Referral Gift Cards **have zero expiration dates** — they stay in the pilot's account until redeemed. Only **Crew Rank tiers** (24-month rolling window) and the **90-Day Currency Bonus (`2×`)** use rolling activity windows. |
| **Repeat Accelerator** | **90-Day "Stay Current" `2×` Accelerator** (replaces tier multiplier; hard ceiling `2.0×`). Standard repeat earn follows Crew Rank tiers (`1.0×` → `1.5×`), preventing perpetual `2×` from cannibalizing the 20.2% discount on prepaid 5-pack Flight Tracks. |
| **Sign-Up vs. Wingman Referral** | **Verified Sign-Up:** Free Extra Jumpseat Guest (`₪90` retail value, `₪0` marginal cost) on 1st paid flight ≥₪690 (zero bare-email cash credit; 100% compliant with Israeli Anti-Spam Law §30A). **Automated Wingman Referral:** Friend (via referral link) gets a **`₪50` Wix Coupon / PromoCode** on their 1st paid 60m+ flight → **24 hours after Friend's flight completes (never cancelled/refunded)**, system **automatically mints & emails Referrer a real `₪100` Wix Gift Card (stored NIS value)** (1st completed paid 60m+ flight per strictly-new friend; max 10/yr). |
| **Earn on Discounted Orders** | **0 new Flight Credits earned** on orders using Birthday (10%/15%), PromoCodes (Wix Coupons), `pkg-promo-45`, Flight Tracks, Corporate Workshops, Gift Card purchases, or Loyalty Redemption (strictest "No Double Discounts"). |
| **Historical Backfill** | **Phase 4 (LAST):** Populate/reconcile past customer flights in Wix backend, generate historical rewards after owner audit sign-off, and send the launch email campaign **only after** live earn/burn/refund flows are proven end-to-end. |

---

## 2. Currency, Earn Matrix & Single-Bay Unit Economics

SimDream operates a single Boeing 737 MAX 8 simulator bay (`900 reserved min/day`, `15m` turnaround). Direct variable cost (active airline captain instructor + power + ~2.2% payment processing) is ~₪190/flight hour (~₪3.17/min); an extra observer jumpseat passenger costs **₪0** marginally.

### Package Earn & Margin Table (`1 Flight Minute = ₪1 Flight Credit`)

| Package / Product | Price | Flight / Res. Min | Est. Direct Cost | Gross Margin | Base 1× Earn | Eff. Rebate @ 1× | 90-Day 2× Earn | Eff. Rebate @ 2× | Notes |
| :--- | ---: | :---: | ---: | :---: | ---: | :---: | ---: | :---: | :--- |
| **Discovery 30m** (`pkg-discovery-30`) | ₪450 | 30m / 45m | ~₪105 | 76.7% | **₪30** (30m) | 6.7% | ₪60 | 13.3% | Eligible |
| **Daytime Promo 45m** (`pkg-promo-45`) | ₪490 | 45m / 60m | ~₪153 | 68.8% | **₪0** | 0.0% | **₪0** | 0.0% | Already discounted (No double discounts) |
| **Captain's Command 60m** (`pkg-captain-60`) | ₪690 | 60m / 75m | ~₪205 | 70.3% | **₪60** (60m) | 8.7% | ₪120 | 17.4% | Safe vs. 20.3% 5×60 Track |
| **Ultimate Aviator 90m** (`pkg-ultimate-90`) | ₪850 | 90m / 105m | ~₪304 | 64.2% | **₪90** (90m) | 10.6% | ₪180* | 21.2%* | *Gated to 90-day currency window only |
| **Grand Odyssey 120m** (`pkg-grand-120`) | ₪1,200 | 120m / 150m | ~₪406 | 66.2% | **₪120** (120m) | 10.0% | ₪240* | 20.0%* | *Gated to 90-day currency window only |
| **Fear of Flying 60m** (`pkg-fear-of-flying-90`) | ₪690 | 60m / 75m | ~₪205 | 70.3% | **₪60** (60m) | 8.7% | ₪120 | 17.4% | Cash-offset burn only (keeps 2-step flow clean) |
| **PRO 60m / 90m / 120m** (`pkg-pro-60`, `pkg-pro-90`, `pkg-assessment-prep-120`) | ₪950–₪1,590 | 60–120m | ~₪231–₪440 | 72%–76% | **₪60 / ₪90 / ₪120** | 6.3%–7.5% | ₪120–₪240 | 12.6%–15.1% | Cash-offset burn only (keeps 2-step flow clean) |
| **Flight Tracks (3× / 5× / 10×)** | ₪2,565–₪5,950 | 270–900m | ~₪912–₪2,980 | 50%–65% | **₪0** | 0.0% | **₪0** | 0.0% | 4 consumer + 2 PRO tracks; already discounted, counts toward Crew Rank status |
| **Gift Cards / Vouchers** | ₪50–₪1,590 | — | — | — | **₪0** | 0.0% | **₪0** | 0.0% | Prevents circular ₪50 card farming |
| **Corporate Workshops** (`/workshops`) | B2B | 240m | — | — | **₪0** | 0.0% | **₪0** | 0.0% | B2B excluded |

- **Upgraded missions:** When recreational add-ons bump a booking up the promotional tier ladder (`lib/scheduler/mission-upgrade-promo.ts`, e.g., `60m + 1 add-on → 90m / ₪850`), earn is based on the **paid upgraded flight duration** (`90m → ₪90`) only if no promo/birthday/loyalty discount was applied.
- **Add-on exclusion:** Extra Jumpseat (`+0m / +₪90`) adds 0 flight minutes and earns ₪0.

### Crew Rank Tiers (Rolling 24-Month Qualification Window)

Leisure simulator pilots fly 1–4×/year; a 24-month rolling window avoids the 12-month churn cliff while keeping status aspirational. Both full-price single flights and prepaid Flight Tracks count toward **Qualifying Flights (QF)** and **Qualifying Spend (Q-ILS)**:

| Crew Rank | Qualification (Rolling 24 Months) | Standard Earn Multiplier | Soft Perks (High Perceived Value, ~₪0 Cost) |
| :--- | :--- | :---: | :--- |
| **Cadet** | Free enrollment (0–1 flights) | **1.0×** (`1m = ₪1`) | Welcome Perk: 1× Free Extra Jumpseat Guest (`₪90` value, `₪0` cost) on 1st paid flight ≥₪690 |
| **First Officer** | **2 flights** OR **₪1,500** | **1.25×** | 1× Free Extra Jumpseat Guest per flight (`₪0` cost) + Digital Flight Deck Logbook Summary |
| **Captain** | **4 flights** OR **₪3,500** *(or any 5-Pack Track)* | **1.50×** | Above + **1 Annual Off-Peak Upgrade Credit** (60m→90m Sun–Tue 10:00–18:00) + Priority Captain Request |
| **Fleet Captain** | **7 flights** OR **₪6,000** *(or any 10-Pack Track)* | **1.50×** *(2.0× on 90-day currency)* | Above + **2 Annual Off-Peak Upgrade Credits** + 48h Early Access to Fri/Sat Peak Slots |

### The 90-Day "Stay Current" `2×` Accelerator
- Completing another eligible full-price flight **within 90 days** of the previous completed flight earns **`2.0×` Flight Credits** (replaces the Crew Rank multiplier; **hard cap `2.0×`** — never stacked to `3×`).
- Enables automated lifecycle reminders at Day 45 and Day 75: *"Your 737 Currency Window closes in 15 days — fly before [Date] to earn 2× Flight Credits."*

---

## 3. Automated Wingman Referral & Sign-Up Rules (Anti-Abuse & Legal Compliance)

1. **Verified Sign-Up Welcome Perk (Zero Cash Fraud Surface & Israeli §30A Safe):**
   - Creating a Wix Member account or submitting a contact never grants instant cash credit (blocking fake-email farming and avoiding Israeli Anti-Spam Law `חוק הספאם` §30A statutory damages of ₪1,000/message for unsolicited invites).
   - Instead, verified new members receive **1× Free Extra Jumpseat Passenger (`₪90` retail, `₪0` marginal cost)** redeemable on their first paid 60m+ flight.
2. **Automated Wingman Referral Engine (`₪50` Friend PromoCode → Auto-Minted `₪100` Referrer Wix Gift Card):**
   - **Unlocking a personal referral link:** Only members with **≥1 completed paid flight** receive a shareable referral link/code in `/dashboard` (friends opt in themselves via that link — 100% §30A compliant).
   - **Referred Friend (`₪50` Wix Coupon / PromoCode):** Must be strictly new across **normalized email HMAC**, **E.164 phone HMAC**, and **Wix `contactId`** (reusing `lib/wix/birthday-claim-identity.ts`). Receives a **`₪50` Wix Coupon (PromoCode)** off their **first paid 60m+ flight** (strict **No Double Discounts** — cannot stack with Birthday 10%/15%, other PromoCodes, or `pkg-promo-45`).
   - **Automatic Referrer Reward (Real `₪100` Wix Gift Card — Stored NIS Value):**
     - On `ORDER_PAID` of the referred friend's booking, the referral records **`PENDING (₪100)`** in the referrer's `/dashboard` — **never** issued at booking time (preventing book → grab Gift Card → cancel-for-refund abuse under `/rules` clause 13).
     - **24 hours after the friend's scheduled flight passes** with confirmed/completed status and zero cancellation or refund, an automated server workflow calls **Wix Gift Cards V1** (`createGiftCard` with `initialValue: 100 ILS`, Ivory `₪100` design, idempotent `idempotencyKey: referral-gc:<friendOrderId>`) and automatically emails the referrer their `₪100` SimDream Gift Card!
   - **Unit Economics:** Total acquisition cost = **`₪150`** (`₪50` Friend PromoCode + `₪100` Referrer Gift Card) on a `₪690+` new-customer booking (**21.7% CAC on `60m`**, **17.6% on `90m`**, **12.5% on `120m`** — squarely inside SimDream's profitable Tel Aviv Meta/Google ad CAC of ₪120–₪250).
   - **Explicitly Accepted Trade-Offs (Owner-Approved):** Because the referral bounty is a real **Wix Gift Card** (stored NIS tender), Wix Cart V2 permits spending that `₪100` Gift Card alongside Birthday/PromoCodes (with no expiration date, exceeding Israeli Consumer Protection Law `§14ח`'s 5-year floor). Regular flight-earned Flight Credits and converted PromoCodes stay strictly non-stacking and also never expire.
   - **Abuse Controls:** One-time bounty per strictly-new friend (**first completed paid 60m+ flight only** — repeat flights by the same friend earn normal loyalty credits for the friend, not recurring `₪100` royalties); hard cap of **10 rewarded referrals per calendar year** (`₪1,000`/yr max) per referrer; self-referral blocked across email, phone, and `contactId`.

---

## 4. Own-Flight Redemption Mechanics, Caps & Expiration

### Three Clean Burn Paths for Self-Earned Flight Credits (Zero Gift Card Stacking)

1. **Amazon-Style 1-Click Sum Off Flight (Any Eligible Slot — `1:1` Value):**
   - Redeem in whole-shekel increments (minimum **₪25**).
   - **Order-total cap (eliminates Zeno's Paradox):** Redeem up to **30% of order subtotal anytime**, or **up to 50% of order subtotal Off-Peak (Sun–Tue 10:00–18:00)**. Because the cap applies to the *order total* rather than the *remaining balance*, a pilot with ₪120 credit can spend **100% of their ₪120** on a single ₪690 flight!
   - **Ineligible for redemption:** `pkg-promo-45`, Flight Tracks, Gift Card/Voucher purchases, Corporate Workshops, and any order already using Birthday 10%/15% or a PromoCode (Wix Coupon).
2. **Convert Settled Flight Credits into a Transferable Single-Use PromoCode / Voucher (Wix Coupon — `1:1` Value):**
   - Members with **settled credits from completed flights** (never pending/unflown bookings) can click **"Convert to Shareable Flight Voucher"** in `/dashboard` at fixed tiers: **`₪100`**, **`₪200`**, or **`₪300`** (`1:1`).
   - Backend atomically deducts the Flight Credits in Wix Loyalty V2 (`idempotencyKey: convert-coupon:<memberId>:<requestId>`) and creates a **single-use, transferable Wix Coupon (PromoCode)** via Wix Coupons V2 (minimum order **`₪450`**, **no expiration date**, transferable to a friend or family member).
   - Because it is a **Wix Coupon (PromoCode)** rather than a Wix Gift Card, it **100% enforces "No Double Discounts"** (cannot stack with Birthday 10%/15%, other PromoCodes, or `pkg-promo-45`) and avoids cash-tender stacking loopholes.
3. **Off-Peak Cockpit Upgrades & Perks (Higher Value per ₪, Lower SimDream Cost):**
   - Gated to **Off-Peak slots (Sun–Tue 10:00–18:00)** where bay opportunity cost is ₪0 and the selected slot passes Wix capacity checks (`getWixCapacityPreservingSlots()`):

| Reward | Flight Credits Cost | Retail Value | Perceived Bonus | Est. SimDream Cost | Eligibility |
| :--- | ---: | ---: | :---: | ---: | :--- |
| **Extra Jumpseat Passenger** *(fast 1st win)* | **₪60** | ₪90 | +50% | **₪0** | Any recreational slot |
| **Off-Peak +30m Upgrade (60m→90m)** | **₪110** | ₪160 | +45% | **~₪95** | Sun–Tue 10:00–18:00 (105m slot fit) |
| **Off-Peak Cold & Dark OR X-Wind/IFR Module** | **₪140** | ₪200–₪250 | +43%–79% | **~₪95** | Sun–Tue 10:00–18:00 (slot fit) |

### Expiration Policy — **Never Expire**
- **Flight Credits never expire:** Earned Flight Credits stay in the pilot's Wix Loyalty V2 account indefinitely until redeemed — no time limits, no inactivity clawbacks, and no expiry-warning nagging (matching **United MileagePlus** and **Delta SkyMiles**).
- **Converted PromoCodes & Referral Gift Cards never expire:** Single-use PromoCodes converted from settled Flight Credits and auto-issued `₪100` Referral Gift Cards carry no expiration date.
- **Rolling windows apply only to status & acceleration:** **Crew Rank tiers** (24-month rolling qualification) and the **90-Day "Stay Current" `2×` Currency Bonus** still incentivize timely return visits without ever taking away earned value.

---

## 5. Real-World Benchmarks & Rejected Alternatives (Decision Record)

### Real-World Case Studies Used to Shape This Spec
- **United MileagePlus & Delta SkyMiles:** Dual-metric status (PQF + PQP, shifting to spend-focused PQP in 2027), capacity-gated upgrades (PlusPoints), and **"Miles Never Expire"** showed why balances should stay forever while upgrades target empty off-peak inventory and tiers use a **24-month rolling window** for 1–4×/yr leisure flyers.
- **Topgolf:** Peer-to-peer referral (`$15/$15`, capped at 14/yr) proved group-activity referrals work well, while its manual bay-redemption friction proved checkout redemption must be **1-click digital**.
- **Barry's ("The Academy"):** Proved **₪0-marginal-cost status perks** (early booking access, guest passes) drive retention without discounting headline prices — directly inspiring SimDream's **Free Extra Jumpseat** and **48h Fri/Sat priority access**.
- **Amazon "Shop with Points":** Proved **1-click partial checkout offset** with transparent 1:1 cash value eliminates orphaned points and mental-math friction.
- **Sephora Beauty Insider:** Proved emotional tiers + birthday moments build loyalty, while its margin pressure underscored the need for **zero discount stacking** (No Double Discounts).
- **Airbnb, Dropbox & Wolt:** Proved double-sided referrals thrive **only when gated to completed paid orders** and capped against coupon-aggregator / multi-account farming.

### Explicitly Rejected Alternatives (Do Not Reintroduce Without Owner Review)
1. **Converting self-earned loyalty balance into Wix Gift Cards / persistent top-up Gift Card:** Rejected because (a) **Wix Gift Cards V1 has no top-up API** (`initialValue` is immutable), (b) converting self-earned points 1:1 into Wix Gift Cards lets members **stack them over Birthday 15% and PromoCodes** (breaking No Double Discounts & Terms 8.1), and (c) creates 5-year statutory cash-voucher liability (`§14ח`). Self-earned conversion uses **single-use Wix Coupons (PromoCodes)** instead; real **Wix Gift Cards (`₪100`)** are reserved strictly for the automated **completed-referral bounty** where a brand-new `₪690+` paying customer has already flown.
2. **Paying `₪50` cash credit for bare contact submission / free sign-up:** Rejected — creates infinite fake-email farming and violates Israeli Anti-Spam Law (`§30A`) if unsolicited messages are sent. Replaced with a `₪50` PromoCode for the self-opted-in referred friend on their first paid 60m+ flight.
3. **Option B (Dual-Track: passive 5%/7%/10% returning `%` alongside Loyalty):** Rejected — splits customer engagement, duplicates `/offers` copy across 7 languages, and doubles backend maintenance.
4. **Option C (Combined "Up to 20% All-Included" stacking cap):** Rejected — directly contradicts **No Double Discounts**, violates Terms 8.1, and cannibalizes 5-pack Flight Tracks (20.2%–20.3% off).
5. **Capping redemption at "50% of the *balance*":** Rejected — triggers Zeno's Paradox (remaining balance halves infinitely and can never reach ₪0). Replaced with **30% peak / 50% off-peak of the *order subtotal***.
6. **Literal 1-minute-of-flight per ₪1 spent:** Rejected — `pkg-captain-60` retails at ₪11.50/min, so literal flight-time redemption would be a **1,150% rebate**.

---

## 6. Wix Loyalty V2 Technical Architecture (Hybrid Ledger + Unified Pricing Provider)

```mermaid
flowchart LR
    Pilot["Pilot on /book or /dashboard"] -->|GET /api/loyalty/account\n(24m Ranks + Auto Hold Check)| WixLoyalty["Wix Loyalty V2 REST\n(Accounts + Transactions)"]
    Pilot -->|POST /api/wix/loyalty/claim\n(Single-Winner + Atomic Hold)| ClaimAPI["POST /api/wix/loyalty/claim\n(Fixed-Shekel promoKind: 'loyalty')"]
    Pilot -->|POST /api/loyalty/convert-coupon\n(1:1 + Atomic Rollback)| CouponAPI["Wix Coupons V2 REST\n(Single-Use CREW-XXXXXXXX)"]
    ClaimAPI -->|adjustPoints -hold + idempotencyKey| WixLoyalty
    ClaimAPI -->|Compact HMAC Claim (c, h, i)| Cart["Wix Cart V2 + eCom Validations SPI\n(Non-Stacking Enforcement)"]
    Cart -->|Signed RS256 JWT| Provider["SimDream Unified Pricing Provider\n(/api/wix/birthday-pricing/v1/calculate-price)"]
    WixOrder["Wix Order Webhooks (RS256 JWT)\nPOST /api/wix/loyalty/webhooks/order-paid\nPOST /api/wix/loyalty/webhooks/order-reversed"] -->|earn:<orderId> / restore:<orderId> / revoke:<orderId>| WixLoyalty
    Reconcile["Self-Healing 20m Hold Reconciliation\nPOST /api/wix/loyalty/reconcile-holds\n+ resolveMemberCrewClubSnapshot()"] -->|hold-release:<holdId>\n(vs Bookings Reader V2)| WixLoyalty
    PostFlight["24h Post-Flight Completion Job\n(Phase 2: Friend flight CONFIRMED)"] -->|createGiftCard 100 ILS\n+ automated email| WixGC["Wix Gift Cards V1 REST\n(₪100 Referral Gift Card)"]
```

### Architectural Invariants
- **Authoritative Ledger in Wix Dashboard:** Wix Loyalty V2 stores every pilot's Flight Credit balance and transaction audit trail natively, so operations staff can inspect and adjust accounts directly in **Wix Dashboard** with zero external database.
- **Worker Bundle Discipline (14 MiB Budget):** Call Wix Loyalty V2 over lightweight REST `fetch` (~3–5 KiB) via `lib/wix/managed-app-auth.ts` (plain-value per-isolate token cache, zero cross-request `inFlight*` Promise sharing for Cloudflare Workers `workerd` safety). Do **not** install heavy new Wix SDK packages unless required.
- **Unified Pricing Provider (`lib/wix/birthday-pricing-*` → `promoKind: 'birthday' | 'loyalty'`):**
  - Reuses our existing HMAC claim + RS256-verified Wix Bookings Pricing Provider callback (`/api/wix/birthday-pricing/v1/calculate-price`).
  - Zero network I/O inside `calculate-price` (instant pricing + guaranteed grid enforcement via `offeredWixDepartureFor()`).
  - Enforces single-winner **No Double Discounts**: a cart carries at most one claim (`birthday` OR `loyalty` OR `referral`), and `lockCouponCode: true` prevents coupon stacking where supported.
  - Supports **Off-Peak 60m→90m Upgrades** cleanly by booking the real 90m (`105m` block) Wix slot at the 60m price (`₪690`) once the `₪110` Flight Credit hold is verified.
- **RS256 Order Webhooks, Idempotent Settlement & Self-Healing 20m Holds (Phase 1.5):**
  - Applying Flight Credits at checkout places a negative `adjust-points` hold (`Crew Club checkout hold (<packageId> <flightDate>) [hold:<holdId>]`, `idempotencyKey: loyalty-claim:<memberId>:<holdId>`).
  - **Self-healing abandoned-hold reconciliation (`lib/wix/loyalty-hold-reconcile.ts`):** Unresolved holds older than `LOYALTY_HOLD_TTL_MS` (20 minutes) are checked against Wix Bookings Reader V2 `CONFIRMED` bookings (`packageId|flightDate`); unmatched holds are automatically released with `idempotencyKey: hold-release:<holdId>` (making zero upstream calls when no expired holds exist). Runs automatically (best-effort) during `resolveMemberCrewClubSnapshot()` and on demand via `POST /api/wix/loyalty/reconcile-holds` (accepting either a `WIX_LOYALTY_CRON_SECRET` Bearer token + `{ contactId }` or a same-origin verified member Bearer token).
  - **Idempotent order earn & reversal (`lib/wix/loyalty-webhooks.ts`, `lib/wix/loyalty-settlement.ts`):** `POST /api/wix/loyalty/webhooks/order-paid` and `POST /api/wix/loyalty/webhooks/order-reversed` verify Wix Webhooks V2 RS256 compact JWTs (`WIX_LOYALTY_WEBHOOK_PUBLIC_KEY` / `WIX_LOYALTY_WEBHOOK_APP_ID`, falling back to `WIX_BIRTHDAY_PRICING_PROVIDER_PUBLIC_KEY` / `_APP_ID`), inspect line-item claims beyond the 10-minute checkout TTL via `verifyPromotionClaimForSettlement()`, recognize settled loyalty holds (0 earn), enforce strict No Double Discounts (0 earn on birthday claims, coupons, or any discount), auto-create missing loyalty accounts (`getOrCreateWixLoyaltyAccountByContactId`), credit full-price eligible flights using live 24m Crew Rank & 90-day `2×` window (`idempotencyKey: earn:<orderId>`), and on cancel/refund restore spent credits (`idempotencyKey: restore:<orderId>`) and revoke previously earned credits up to current balance (`idempotencyKey: revoke:<orderId>`).
- **Full 24-Month Dual-Metric Crew Rank Qualification (`lib/wix/loyalty-rank-history.ts`):** `fetchMember24mRankHistory()` aggregates rolling 24-month completed non-corporate bookings (Wix Bookings Reader V2 `CONFIRMED`, `endDate <= now`) and `ACTIVE`/`ENDED` Flight Track orders (Wix Pricing Plans V2 `orders/query`) to compute `qualifyingFlights24m`, `qualifyingSpendIls24m`, `hasFivePackTrack`, and `hasTenPackTrack` shared by `/dashboard` (`resolveMemberCrewClubSnapshot()`) and order settlement (`settlePaidOrderLoyalty()`).
- **Guest Checkout Continuity:** Guest checkout stays 100% frictionless. Guests still accumulate eligible Flight Credits on their Wix `contactId` and see a post-booking prompt on `/book/success` to activate their Wix Site Member account to view and redeem them in `/dashboard`.
- **7-Language & RTL Discipline:** All UI labels, `/offers` documentation, `/dashboard` rank cards, and `/book` toggle copy must ship simultaneously in `he`, `en`, `ru`, `fr`, `ar`, `es`, `de` with numeric amounts (`₪60`, `90d`, `2×`) wrapped in `<bdi dir="ltr">` (`AGENTS.md` §5).

---

## 7. Website Placement Map & Activation Gate

### Owner-Approved Website Placement Map

| Surface | Route / Slot | Scope & Constraints |
| :--- | :--- | :--- |
| **Dedicated Program Guide** | `/crew-club` | Full 7-language (`he`, `en`, `ru`, `fr`, `ar`, `es`, `de`) public Crew Club page covering Flight Credits (`1 Flight Minute = ₪1`), Crew Rank tiers, 90-Day `2×` Currency Bonus, 3 burn paths, Wingman Referral flow, and FAQ. |
| **Navigation & Footer** | `Experiences` flyout + phone drawer + footer | Discoverable entry to `/crew-club` with **0 new top-level desktop header triggers** (preserves single-row header geometry across all 7 locales). |
| **Offers Hub** | `/offers` | Featured Crew Club banner positioning Flight Credits under the strict **No Double Discounts** ("One offer per booking") rule. |
| **Home Page** | `/` (below `HomeFeaturedPackages`) | Compact single-row Crew Club callout strip linking to `/crew-club` (no clutter, preserves home route gate hierarchy). |
| **Member Flight Deck** | `/dashboard` | Authenticated Crew Club balance, Crew Rank progress, referral link/status, and 1:1 settled-credit-to-PromoCode conversion panel (active when backend flag is enabled). |
| **Checkout Flow** | `/book` | 1-click Flight Credit redeem toggle at checkout respecting 30% peak / 50% off-peak caps and strict single-winner No Double Discounts (active when backend flag is enabled). |
| **Post-Booking Guest Prompt** | `/book/success` | Non-intrusive prompt inviting guest bookers to activate their Wix Site Member account to view and redeem earned Flight Credits in `/dashboard`. |
| **Binding Legal Terms** | `/rules#loyalty` (**Clause 16**) | Binding 7-language Crew Club & Wingman Referral terms (`16.1`–`16.5`, added strictly after Clause 15 `#consent` without renumbering Clauses `1–15`). |

### Fail-Closed Backend Feature Flag (`WIX_LOYALTY_ENABLED=true`) & Phase 1 + 1.5 Implemented Surface
- Live Wix Loyalty V2 backend operations (account lookups, checkout point holds, 1:1 Wix Coupon conversion, fixed-shekel checkout claims, RS256 order webhooks, and hold reconciliation) are **fail-closed** behind `WIX_LOYALTY_ENABLED=true` (`lib/wix/loyalty-config.ts`). **`WIX_LOYALTY_ENABLED=true` is set on `SimDream-Staging` via Wix CLI and goes live on the next release.**
- **Environment variables (all server-only, documented in `.env.example`):**
  - `WIX_LOYALTY_ENABLED`: literal `'true'` to activate live Wix Loyalty V2 routes (default `'false'`).
  - `WIX_LOYALTY_PROGRAM_ID`: optional metadata for multi-program setups.
  - `WIX_LOYALTY_WEBHOOK_PUBLIC_KEY` / `WIX_LOYALTY_WEBHOOK_APP_ID`: optional dedicated PEM public key and Custom App UUID for RS256 verification of Wix Loyalty order webhooks; when unset, fall back to `WIX_BIRTHDAY_PRICING_PROVIDER_PUBLIC_KEY` and `WIX_BIRTHDAY_PRICING_PROVIDER_APP_ID` (`getWixLoyaltyWebhookConfig()`).
  - `WIX_LOYALTY_CRON_SECRET`: optional shared Bearer secret (minimum 32 UTF-8 bytes, constant-time SHA-256 verified) authenticating scheduled maintenance jobs (`POST /api/wix/loyalty/reconcile-holds` and upcoming referral settlement).
- When `WIX_LOYALTY_ENABLED` is unset or any value other than `'true'`, the public `/crew-club` guide, placement surfaces, and `/rules#loyalty` remain live, `GET /api/offers/capabilities` returns `wixLoyaltyEnabled: false`, `GET /api/loyalty/account` returns `{ enabled: false }`, and mutating/webhook/reconcile loyalty endpoints return HTTP `503` with zero impact on existing checkout or booking flows.
- **Implemented Phase 1 + Phase 1.5 modules & routes (PR #494 + Phase 1 PR B + Phase 1.5 PR 1):**
  - **Core rules & 7-language copy:** `lib/loyalty/loyalty-rules.ts` (incl. `isCrewClubOffPeakDeparture()` for Sun–Tue `10:00–17:59` Israel time), `lib/loyalty/copy/*`, and `lib/loyalty/member-copy/*` (`he`, `en`, `ru`, `fr`, `ar`, `es`, `de`).
  - **Wix Loyalty V2, Coupons V2 & Rank History REST adapters:** `lib/wix/loyalty-config.ts`, `lib/wix/loyalty.ts` (`getWixLoyaltyAccountByContactId`, `createWixLoyaltyAccount`, `getOrCreateWixLoyaltyAccountByContactId`, `adjustWixLoyaltyPoints`, `computeCrewClubRankState`, `resolveMemberCrewClubSnapshot` via `lib/wix/managed-app-auth.ts` plain-value OAuth token cache, `UPSTREAM_READ_TIMEOUT_MS` on reads only and zero client abort timeout on mutating writes), `lib/wix/loyalty-coupon-convert.ts` (1:1 `₪100`/`₪200`/`₪300` single-use `CREW-XXXXXXXX` Bookings coupon minting with automatic point rollback on failure), and `lib/wix/loyalty-rank-history.ts` (`fetchMember24mRankHistory` aggregating rolling 24-month completed non-corporate bookings + `ACTIVE`/`ENDED` Pricing Plans V2 Flight Track orders + 5-/10-pack rank shortcuts).
  - **Order settlement webhooks & 20-minute hold reconciliation (Phase 1.5):** `lib/wix/loyalty-webhooks.ts` (`verifyWixLoyaltyWebhookEvent` RS256 compact JWT verification & order payload normalization), `lib/wix/loyalty-settlement.ts` (`settlePaidOrderLoyalty` with `earn:<orderId>` and `reverseOrderLoyalty` with `restore:<orderId>` / `revoke:<orderId>`), `lib/wix/loyalty-hold-reconcile.ts` (`LOYALTY_HOLD_TTL_MS = 20m`, `formatLoyaltyHoldDescription`, `parseLoyaltyHoldTransaction`, `extractResolvedHoldIds`, `reconcileExpiredLoyaltyHolds` with `hold-release:<holdId>`), and `verifyPromotionClaimForSettlement()` in `lib/wix/birthday-pricing-claim.ts` (verifies post-payment claim schema & HMAC signature beyond the 10-minute checkout TTL).
  - **Unified fixed-shekel pricing claim & non-stacking:** `lib/wix/birthday-pricing-claim.ts` and `lib/wix/birthday-pricing-server.ts` extend the HMAC pricing claim with fixed-shekel `promoKind: 'loyalty'` (`c` shekel offset, `h` hold id, mandatory `i` contact identity keys), re-enforcing `isEligibleLoyaltyPackage()` and `50%` off-peak / `30%` peak caps on `/api/wix/birthday-pricing/v1/calculate-price`; the shared `WIX_BIRTHDAY_CLAIM_FIELD_ID` field automatically triggers non-stacking enforcement against promo coupons in `/api/wix/ecom-validations/v1/get-validation-violations` (`lib/wix/birthday-coupon-validation.ts`).
  - **API endpoints:** `GET /api/loyalty/account` (throttled `wix-loyalty-account-ip`, `30/10m`, verified member Bearer; auto-reconciles expired holds & computes 24m dual-metric ranks), `POST /api/loyalty/convert-coupon` (`wix-loyalty-convert-ip`, `10/10m`, same-origin + verified member Bearer), `POST /api/wix/loyalty/claim` (`wix-loyalty-claim-ip`, `10/10m`, same-origin + verified member Bearer, atomic point hold + rollback on claim mint failure), `POST /api/wix/loyalty/webhooks/order-paid` (RS256 Wix JWT, 64 KiB `readTextBody()`), `POST /api/wix/loyalty/webhooks/order-reversed` (RS256 Wix JWT, 64 KiB `readTextBody()`), `POST /api/wix/loyalty/reconcile-holds` (`wix-loyalty-reconcile-ip`, `15/10m`, `WIX_LOYALTY_CRON_SECRET` Bearer OR same-origin verified member Bearer), and `GET /api/offers/capabilities` (`wixLoyaltyEnabled`).
  - **Member & booking UI:** `/dashboard` `MemberCrewClubPanel` + `MemberVoucherConverter` (`components/crew-club/`), `/book` `LoyaltyRedeemToggle` (and `LoyaltyDiscountLine`) + `useBookingLoyalty` (`components/booking/`) + `lib/booking/client/wix-loyalty-claim.ts` (fed `loyaltyEnabled` synchronously from `app/(public)/book/layout.tsx` via `ServerIsraelTodayProvider`), and `/book/success` `GuestCrewClubPrompt`.
- **Remaining Wix Dashboard operator steps for Staging QA (Phase C):** Confirm **Wix Loyalty** is installed/active on `SimDream-Staging`, register the `SimDream Birthday Pricing` Custom App webhooks (`ORDER_PAID` → `/api/wix/loyalty/webhooks/order-paid`, `ORDER_CANCELED` / `ORDER_REFUNDED` → `/api/wix/loyalty/webhooks/order-reversed`) and eCommerce Validations extension, release the updated bundle so `WIX_LOYALTY_ENABLED=true` takes effect, and run Phase C staging QA.

---

## 8. Phased Implementation Plan

| Phase | Scope | Exit Gate |
| :--- | :--- | :--- |
| **Phase 1: Core Ledger, 1-Click Burn & Voucher Conversion** *(Implemented — `WIX_LOYALTY_ENABLED=true` set on `SimDream-Staging`, live on next release)* | Public 7-language `/crew-club`, site placements & `/rules#loyalty` Clause 16 (PR #494); lightweight REST adapters (`lib/wix/loyalty-config.ts`, `lib/wix/loyalty.ts`, `lib/wix/loyalty-coupon-convert.ts` with atomic rollback); fixed-shekel `promoKind: 'loyalty'` Pricing Provider claim & eCom non-stacking; `GET /api/loyalty/account`, `POST /api/loyalty/convert-coupon`, `POST /api/wix/loyalty/claim`, `GET /api/offers/capabilities` (`wixLoyaltyEnabled`); `/dashboard` `MemberCrewClubPanel` + `MemberVoucherConverter`, `/book` `LoyaltyRedeemToggle` + `useBookingLoyalty`, `/book/success` `GuestCrewClubPrompt`. | Unit & integration tests green (`tests/unit/wix-loyalty.test.ts`, `tests/integration/loyalty-api.test.ts`). |
| **Phase 1.5: Order Settlement Webhooks, Hold Reconciliation & 24m Crew Ranks** *(Implemented — `devel/crew-club-phase1-5-settlement-and-ranks`)* | RS256-verified Wix order webhooks (`POST /api/wix/loyalty/webhooks/order-paid`, `POST /api/wix/loyalty/webhooks/order-reversed`, `lib/wix/loyalty-webhooks.ts`, `lib/wix/loyalty-settlement.ts`, `verifyPromotionClaimForSettlement()`, `getOrCreateWixLoyaltyAccountByContactId()`) for idempotent earn (`earn:<orderId>`) and cancel/refund reversal (`restore:<orderId>` / `revoke:<orderId>`); 20-minute abandoned-hold self-healing (`lib/wix/loyalty-hold-reconcile.ts`, `POST /api/wix/loyalty/reconcile-holds` + best-effort check in `resolveMemberCrewClubSnapshot()`, zero external DB); rolling 24-month dual-metric Crew Rank qualification (`lib/wix/loyalty-rank-history.ts`, completed bookings + Pricing Plans V2 Flight Track orders + 5-/10-pack shortcuts); optional `WIX_LOYALTY_WEBHOOK_PUBLIC_KEY`, `WIX_LOYALTY_WEBHOOK_APP_ID`, and `WIX_LOYALTY_CRON_SECRET`. | Unit & integration suites green; release to `SimDream-Staging` (where `WIX_LOYALTY_ENABLED=true` is configured), wire Wix webhook subscriptions, and complete Phase C Staging QA verifying live earn, 1-click burn, 20m hold release, 1:1 PromoCode conversion, cancel/refund restore/revoke, 24m rank progression, and zero double-discount stacking. |
| **Phase 2: Automated Wingman Referrals & Off-Peak Upgrades** | Personal referral link + `₪50` Friend PromoCode (`contactId` + email/phone HMAC dedupe, 10/yr cap); automated **24h post-flight completion** check (never cancelled/refunded) that mints & emails Referrer a real **`₪100` Wix Gift Card** (`createGiftCard` with `idempotencyKey`); Welcome Free Jumpseat perk; Off-Peak Sun–Tue 10:00–18:00 60m→90m upgrade & add-on burn chart; Day 45/75 currency reminders. | Anti-fraud test suite (self-referral, duplicate phone, cancelled friend booking never triggers Gift Card, duplicate 24h job idempotency, peak-slot upgrade rejection) green on Staging. |
| **Phase 3: Production Cutover Verification** | Configure Wix Loyalty V2 + webhooks + Pricing Provider on production; verify live zero-stacking, live balance sync in Wix Dashboard, and `npm run wix:build` within 14 MiB worker budget. | Verified live purchase + refund + earn/burn audit on production. |
| **Phase 4 (LAST): Historical Customer Backfill & Launch Email** | **Only after Phases 1–3 are live & verified:** (1) Export & reconcile past completed/paid Wix Bookings & Orders (deduplicated by email + E.164 phone, excluding cancelled/refunded/test orders); (2) Generate read-only owner audit CSV outside repo showing total pilots, per-pilot Flight Credits, Crew Ranks, and total ILS liability for explicit sign-off; (3) Run idempotent Wix Loyalty V2 batch backfill script (`idempotencyKey: backfill:v1:<contactId>`) dry-run on Staging first, then live; (4) Launch segmented 7-language Wix Email Marketing campaign (*"Your past Boeing 737 flights earned ₪[X] in Flight Credits — ready in your Flight Deck"*). | Owner CSV sign-off + 100% reconciled Wix Dashboard balances + launch campaign delivered. |

---

## 9. Security, Legal & Quality Gates (Before Any Phase Ships)

- **Zero Client Authority:** Browser never submits point earn amounts, multipliers, rank tiers, or discounted prices; all calculations run server-side and in Wix Loyalty V2.
- **Rate Limiting & Privacy:** Loyalty balance/claim/referral endpoints enforce isolated per-scope rate limits (`lib/security/rate-limit.ts`), same-origin checks, `Cache-Control: private, no-store`, and never leak another member's balance or referral status.
- **Brand Voice & Copy Registers (7 Languages):** Marketing copy (`/crew-club`, `/offers`, `/dashboard`) and the Phase 4 launch email use warm, plain-spoken, 5-step aviation copy (`60 min → ₪60`, `90-Day Currency Bonus (2×)`, `48-Hour Priority Access`, `One offer per booking`, `Flight Credits never expire`) — avoiding toy/arcade metaphors and untranslatable idioms while keeping `<bdi dir="ltr">` isolation on all numbers.
- **Binding Terms Published (`/rules#loyalty`, Clause 16):** Dedicated Loyalty & Referral clause `16.1`–`16.5` in `/rules#loyalty` across all 7 languages (preserving existing clause numbers `1–15` per `AGENTS.md` §10) covers non-cash status of Flight Credits, **no expiration dates**, No Double Discounts (cross-referencing clause 8.1), direct redemption caps & 1:1 Wix Coupon conversion vs. Referral Gift Card rules, cancellations/refunds, and referral anti-abuse revocation.
- **CI Gates:** `npm run lint`, `npm run test:quick`, `npm run build`, `npm run docs:verify`, `npm run wix:build` (<14 MiB), and staging Booking QA verification.
