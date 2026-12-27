# Booking QA testbed (staging)

End-to-end checks of booking and ordering on **SimDream-Staging** (`https://headless-ciwstxzqhgf-hatan4ik-1408.wix-site-host.com`). They place real, zero-total orders, compare what the site offers with an independent oracle, and read the results back from Wix. The testbed is run by hand or by the [`booking-qa`](../../.claude/agents/booking-qa.md) agent. It is not part of `npm run test:all` or CI: it creates real bookings, and each one sends a Wix confirmation e-mail.

Code: [`scripts/booking-qa/`](../../scripts/booking-qa/) (shared Playwright launch & slot-retry helper in `scripts/booking-qa/browser.mjs`, `#935`). The hygiene and oracle self-checks are in `tests/unit/repo-and-qa-hygiene.test.ts`.

## Ground rules

- **Staging only.** Every script hard-codes the staging host. Never `simdream.co.il`, never the live Editor site (`AGENTS.md` §2). Wix use outside the orders themselves is read-only.
- **One real contact.** Every order uses the contact in `$QA_SECRETS/contact.json`. Never a made-up, aliased or plus-addressed e-mail, and never a new account. If a flow needs a member sign-in or an e-mail code, stop that item and report what is needed.
- **Secrets stay out.** Gift card codes and the contact live only in `$QA_SECRETS` (default `~/simdream-qa-secrets`), mounted read-only. Codes are never printed, written to a report or committed; cards are named by their file (`giftcard-30k.txt`, `giftcard-35k.txt`, `giftcard-35k-b.txt`). The round folder `$QA_OUT` stays outside the repo, because screenshots show the contact. `run.sh` refuses a round folder inside the repo.
- **Zero-total orders only.** The driver submits only when the hosted checkout total reads 0.00, after the test coupon or a gift card. It never enters card details.
- **Round limits.** At most 20 bookings (the driver stops itself), 4 birthday orders (the claim limit is 5 per hour per e-mail) and 4 subscription purchases per round.
- **Pacing.** Leave 25 seconds or more between orders and 6 seconds or more between `/api/slots` reads. `/api/slots` enforces both a **25 per 1 minute** per-address burst cap (**120 per 1 minute** for the shared `unknown-client` bucket, added in Round 10) and a **120 per 10 minutes** per-address cap (**600 per 10 minutes** shared). Wait 60 seconds after a booking before re-reading that date, because slots are cached. Stop after two failures or 429s in a row.
- **Human-check page.** Never interact with a "Just a moment" or "Verify you are human" page. Wait 3 minutes, retry once, then report it.
- **No cleanup unless asked.** Cancel bookings only on the owner's request, with notifications off.

## How a round runs

Setup: `$QA_SECRETS/contact.json` holds `{ "name", "email", "phone" }`, plus the gift card files. Docker must be running, and the repo needs `npm ci`, because the browser scripts use its Playwright, mounted read-only.

| Step | Command | Writes to `$QA_OUT` |
| :--- | :--- | :--- |
| 1. Gift card balances, before | `sh scripts/booking-qa/run.sh balance-check.mjs [30k,35k]` | `raw/balance-check-*.json` |
| 2. Wix state before | Read-only Wix queries (Bookings Reader `POST https://www.wixapis.com/_api/bookings-reader/v2/extended-bookings/query`, Time Slots V2), saved as `raw/base-empty.txt` (the bookings before the round) and, after the orders, `raw/wix-bookings-all.txt`, both one `date start end serviceIdPrefix id` per line; and `raw/wix-raw-slots.json` | `raw/` |
| 3. Orders | Copy a plan from `scripts/booking-qa/plans/`, set future dates, then `sh scripts/booking-qa/run.sh driver.mjs my-plan.json` (`--peek` stops before submit) | `ledger.json`, `shots/`, `snapshots/` |
| 4. Availability sweep | `QA_FROM=YYYY-MM-DD QA_TO=YYYY-MM-DD node scripts/booking-qa/sweep.mjs $QA_OUT/raw/slots.json all pkg-discovery-30,pkg-promo-45,pkg-captain-60,pkg-ultimate-90,pkg-grand-120,pkg-pro-60,pkg-pro-90,pkg-assessment-prep-120,pkg-fear-of-flying-90` | `raw/slots.json` |
| 5. Compare with the oracle | In `$QA_OUT`: `node <repo>/scripts/booking-qa/analyze.mjs` (sweep against oracle and raw Wix slots), `verify.mjs` (each post-booking snapshot) | stdout |
| 6. Report | In `$QA_OUT`, with the same `QA_FROM`/`QA_TO` as the sweep and `report-head.md` and `report-tail.md` written by hand: `node <repo>/scripts/booking-qa/build-report.mjs` (`--facts` prints the days with unusable minutes) | `report.md` |
| 7. Balances after, Wix read-back | Step 1 again, then Gift Cards query `POST https://www.wixapis.com/gift-cards/v1/gift-cards/query` (match by `codeSuffix`) and the bookings query | `raw/` |

Plan items (`plans/*.example.json`) hold the fields `n` (unique id; the ledger skips ids already booked), `date`, `slug`, `at` (`HH:MM` or `>=HH:MM`), `case`, `send` (false runs to the hosted checkout without submitting), `gap` (seconds), and any of these:

- `addons` (ids in the link), `click` (add-on labels picked in the add-ons step), `express` (Express Shop button labels);
- `adventure` or `expLink` (start from `/experiences`);
- `birth` (date of birth for birthday pricing);
- `gift` (`true` for the 30k card, `2` and `3` for the two 35k cards) and `coupon: false` (gift card alone);
- `hostedCoupon` (coupon typed on the Wix page);
- `stale` (poll `/api/slots` right after confirmation).

Probes that never submit: `addons.mjs <date> <Sun-Tue date>` (are time-adding add-ons selectable on an empty day; Express Shop counts), `coupon-observe.mjs <date>` (coupon on a birthday price, and a coupon under its minimum; its birthday case uses one of the 4 birthday claims of the round), `subs.mjs <passId> explore|promo [giftFile]` (subscription flow up to the hosted page).

`oracle.mjs` is written from the business rules and imports no app code:

- 15 minutes between flights, with 5 minutes only for a real 30 or 45 minute flight when 15 would leave nothing.
- Departures stepped by duration + 15 inside free windows.
- The 45-minute promotion only Sunday to Tuesday, 10:00 to 18:00.
- Wix per-service hours are the truth. Its `hours()` copies the hours read from Time Slots V2; update it when the Wix hours change.

## Per-case loop

1. Read the Wix state before the test.
2. Act in the browser.
3. Read back the booking: start, end, price, paid status, contact, and the order note.
4. Re-read the neighbouring times for 30, 45, 60, 90 and 120 minutes against the oracle.
5. Compare gift card balances on the site's balance drawer and in Wix.
6. Save the evidence and log pass or fail. Label each claim as observed, API-level or from code.

## Case matrix

| ID | Area | Cases | Pass when |
| :--- | :--- | :--- | :--- |
| A | Availability | Every date of the round × all packages against the oracle; empty days show the full grid; promotion only Sun–Tue 10:00–18:00; a date past one year or more than 2 time-adding add-ons gives 400 | 0 differences and 0 starts Wix refuses |
| B | Package orders | 30, 45 promo, 60, 90, 120; PRO 60/90/120 (2-step, no add-ons); Fear of Flying (2-step, optional native `+₪350` Licensed CBT Therapist Co-Lead add-on) | Wix start, length and price match the page |
| C | Neighbours | Back-to-back pair (15 min apart); late 23:00 booking; tight gap with the 5-minute exception; booking that ends at midnight | No rule break afterwards; turnaround kept |
| D | Add-ons and ladder | 30 + Cold & Dark → 60 at ₪690; 45/60 + 1 add-on → 90 at ₪890; 90 + 1 or any + 2 → 120 at ₪1,200; cap of 2; Extra Seat excluded; module named in the order note | Price, length and note match the registry |
| E | Entry paths | Direct `/book`, Express Shop, fast-track World Trio (90 min, ₪890), on-request trio, Flight Adventure, preselected links | The right package and add-ons arrive, with the adventure or trio in the order note |
| F | Payment | Coupon (100%, minimum ₪690); gift card alone on plain and birthday orders; Promo code tab disabled on birthday; coupon under the minimum | Total 0, order approved; the under-minimum message is correct |
| G | Birthday | 60 → 10%, 90/120 → 15%, 30/45 → none; flight month or 14 days before; claim limits; claim bound to e-mail and phone | Wix price equals page price |
| H | Manifest and consent | Required fields, date of birth, the single unchecked mandatory consent checkbox (`input[id$="-consent-rules"]`, covering `/rules`, `/rules#changes` [Chapter 4], and `/privacy-policy` [Chapter 21]; commercial filming consent under Clauses `15.3–15.6` is unbundled) blocks submit with an announced error when unchecked | No order without the mandatory consent checked |
| I | Gift card ordering | Balance drawer before and after each order; invalid and expired codes; throttles (20 per 10 min per IP and per `client:code`, `120/10m` shared) | Balance drops by exactly the order price |
| J | Failure and guards | Same-start race from two sessions; stale slot after another booking; double-submit; 429 and 504 rates; pricing-provider errors; human-check frequency | One winner, clear message, no duplicate order |
| K | Subscriptions | Consumer pass and PRO track, bought with a gift card | Blocked: needs a Wix member sign-in for the test contact |
| L | After the order | Wix order status and payment, order note, confirmation e-mail | E-mail arrives |

## Findings still open (rounds of 2026-12-01 to 2026-12-05, staging v1.40.12 to v1.42.2)

- **Case J stale-slot guard (fixed in `v1.42.2`, 2026-12-05):** Stale-slot checkout preflight guard verified fixed; concurrent two-session race and double-submit still to be covered in a dedicated round.
- **Coupon on a birthday price (active on SimDream-Staging via `SimDream Birthday Pricing v5.8.0`, `wix-apps/sim-dream-birthday-pricing/`, released 2026-12-25, shipping `#911` `coupon-validation.ts` claim extraction atop `v5.7.0`):** Plan-safe `extensions.ecomValidations` (`birthday-coupon-validation`, `validateInCart: true`) blocks Birthday/Loyalty/Gift Card/Flight Gift Certificate (`#747`) + promo coupon stacking, duplicate multi-booking loyalty `holdId` reuse (`#804`), `BRAVO15` on non-90m packages, recreational promo coupons on PRO/Corporate sessions (with `pkg-assessment-prep-120 = ₪1,710` SPI parity, Crew Club `LOYALTY` exemption on PRO + nameless-coupon fail-closed guard `#826`), while keeping Pricing Plan benefits and Gift Cards as tender allowed. Ready for confirmation in the next QA round.
- **Add-on minutes aligned on SimDream-Staging (fixed 2026-12-11):** Cold & Dark (`20 → 30` min, rev `2`) and Crosswind/IFR (`15 → 30` min, rev `2`) now match `lib/catalog/flight-catalog.ts` (`+30` min).
- **Coupon under its minimum shows the wrong message (N6).**
- **Published hours aligned to weekly schedule (updated from 2026-12-19 `#822`):** Canonical `FACILITY_INFO` hours are `Sun–Thu 10:00–22:00 · Fri 09:00–17:00 · Sat 19:00–23:00` (previously set to a flat Sun–Sat schedule on Staging in `#822`; re-verify Staging Calendar Events V3 `WORKING_HOURS` matches `FACILITY_INFO`).
- **Subscriptions are blocked.** Wix asks for a member sign-in before any payment field appears.
- **Flight Adventure order not completed.** The text reaches the cart note, but no order was placed to check the stored note.
- **Human-check page.** It appeared on about 5 of 18 checkout loads; it is the main brake on a round.
- **Not yet covered:** J (race, double-submit) and L (confirmation e-mail).

## Booking-fit simulator

`scripts/booking-qa/booking-fit-sim.ts` asks how many sessions a day fit, and what they earn, under different offer policies. It uses the real staging policy (`filterCapacityPreservingStarts` in `lib/wix/capacity-preserving-availability.ts`) to decide which departures a visitor is offered.

- **Demand:** gamma-Poisson with k = 2.85, fitted to the owner's six-month weekday-by-service export. The CSV stays out of the repo and is passed as an argument.
- **Visitor behaviour:** the time-of-day taste and the 90-minute tolerance (`TOL`) are assumptions, so compare policies with each other rather than trusting the absolute numbers.
- **Policies:**
  - `raster`: a fixed grid.
  - `today`: the staging policy.
  - `today+guard`: keeps the prime hours for longer flights once the day is half full.
  - `today+upsell`: offers the next tier up.
  - `today+yield`: steers the lowest-yield products to 60 minutes on busy days.
  - `bench`: the best of four orderings, computed offline.

```sh
TOL=90 SCALES=1,2,3,5 POLICIES=today,today+guard,bench npx tsx scripts/booking-qa/booking-fit-sim.ts <bookings_weekday_by_service.csv> 30 > result.json
```

Related study: [`docs/specs/slot-utilization-study.md`](../specs/slot-utilization-study.md).
