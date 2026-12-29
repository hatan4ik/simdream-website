# SimDream Multi-Pass Copy Editing Sweeps

Distilled from `coreyhaines31/marketingskills` (Seven Sweeps) and `gencharitaci/humanize-skills` (`structural-pass` + `fact-lock`), adapted for SimDream's 7-language website.

Run these **7 focused passes** before committing any new headline, hero block, package description, email, or landing-page section:

## Pass 1 — Fact-Lock & Registry Verification
- Check every price, duration, jumpseat count, age rule, discount percentage, and window (`Sun–Tue 10:00–18:00`) against `references/brand-context.md` and the live TS registries.
- Confirm zero forbidden claims (no license hours, no logbook stamps, no guaranteed photos/videos, no clinical cure claims, no PRO jargon in consumer tracks).
- Confirm every `{placeholder}` variable is intact across all 7 locales.

## Pass 2 — Clarity & Structural Pass (Beat AI Cadence)
- Replace vague praise ("an extraordinary experience") with concrete 737 MAX reality ("70 tons on final into Kai Tak, licensed pilot instructor in the right seat").
- Break repetitive AI cadence: avoid three-beat symmetry on every card, avoid consecutive identical sentence starters, and avoid breathless one-line dramatic closers.
- Cut throat-clearing intros ("In today's fast-paced world…", "Whether you're a beginner or…"). Start with what the visitor actually gets or does.

## Pass 3 — Route & Persona Voice Fit
- **Consumer / Gift (`/`, `/experiences`, `/gifts`, `/subscriptions`):** Does it read like a sharp human Tel Aviv/London/Moscow copywriter talking to a real buyer?
- **Fear of Flying (`/fear-of-flying`):** Is the pace calm, grounded, and free of guaranteed-cure promises, with clinical CBT wording scoped strictly to the optional Licensed CBT Therapist Co-Lead or BYOT pathways per Chapter 9 (`9.2–9.3`)? Would an anxious passenger feel respected rather than sold to?
- **PRO / Booking / Legal (`/pro`, `/book`, `/rules`, errors):** Is every sentence active, unambiguous, and free of tourist fluff? (For Hebrew, apply `hebrew-operational-ste.md`.)
- **Offers (`/offers`, loyalty):** Is the rule transparent in one read (`One offer per booking`, `Sun–Tue 10:00–18:00`)?

## Pass 4 — Locale-Native Idiom & Bidi Check
- Load the matching `references/hebrew-*.md` or `references/locales/{en,ru,fr,ar,es,de}.md` sheet.
- Read the non-English locales independently — do they sound written natively in that language, not word-for-word translated from English?
- Check RTL/LTR `<bdi dir="ltr">` wrappers on `he` and `ar`, Hebrew prefix hyphens (`ב-737 MAX`), and Arabic Western Latin digits (`0–9`).

## Pass 5 — Action & Microcopy Precision
- CTAs describe the exact action ("Book a 60-minute flight", "Gift a Flight"), not vague slogans ("Begin your journey").
- Error states tell the visitor **what happened** and **what to do next** in plain words — never leak raw stack traces or generic blame.

## Pass 6 — Cross-Locale Parity Matrix
Audit every edited section side-by-side across all 7 locales (`he`, `en`, `ru`, `fr`, `ar`, `es`, `de`) for exact factual and structural parity:
- **Prices & Discounts:** every `₪` amount and `%` matches the live registries identically in every locale.
- **Guest Seats:** jumpseat counts match `SIMULATOR_PACKAGES` (`2` free on all recreational, PRO, and Fear of Flying sessions; `4–12` participants on corporate workshops).
- **Briefing Inclusion (`/rules` Clause 1.4):** never claim "pure / net / נטו / чистого flight time"; session duration includes the pre-flight cockpit briefing.
- **Minimum Age & Supervision:** `10+` pilots (`10–15` with accompanying adult; `18+` booking/cardholder).
- **Arrival Window (`/rules` Clause 3.5):** arrive `5` minutes before the scheduled session (`>10` minutes late shortens the flight or incurs reschedule fee).
- **Opening Hours:** one crisp weekly schedule (`Sun–Thu 10:00–22:00 · Fri 09:00–17:00 · Sat 19:00–23:00`), never 3 repeated identical lines.
- **Entity Name & Registration:** customer-facing copy uses **SimDream** / **סימדרים** (or **SimDream Israel** / **סימדרים ישראל** — one word; never `Sim Dream`, `סים דרים`, or `סים-דרים`); legal footer & `/rules` use `Simulation Systems (Israel) Sim Dream LTD` (`מערכות הדמיה סימולטורים (ישראל) סיםדרים בע״מ`) · `516651031` with a localized registration label and **zero Hebrew `ח.פ.` on non-Hebrew pages**.
- **Singular / Plural Grammar:** verify natural plural forms in every locale (especially Russian 1/2–4/5+ declensions, Arabic dual/plural, Hebrew gender/number agreement, and German/French/Spanish agreement).
- **SEO `<title>` & `<meta description>` Script Purity:** keep English `<title>` and `<meta description>` tags 100% pure English with zero mixed-script Hebrew parentheticals (e.g. no `(סימולטור טיסה)` or `(תקנון)`).

## Pass 7 — Anti-Bargain-Bin Prestige Check
SimDream is a full-scale Boeing 737 MAX flight deck beside a licensed pilot instructor — never cheapen the experience with discount-warehouse or awkward calque phrasing:
- Never write **"Discounted Promotion"** — use **"Daytime Special"** (and natural high-trust equivalents per locale).
- Never use bureaucratic **"tariff"** in consumer copy — use "price", "rate", or "package".
- Never use translation calques like **"Named flight vouchers"** — use SimDream's canonical gift taxonomy across all 7 locales: Hub **Gifts & Gift Cards** (`/gifts`), CTA **Gift a Flight**, Product 1 **Flight Gift Certificate**, Product 2 **Digital Gift Card**, and Checkout **Gift Code or Promo Code** (keeping Crew Club loyalty vouchers and `/rules` legal definitions distinct).
- Never drop raw **`+` signs** into customer prose or bullet copy (e.g., avoid `Briefing + flight + debrief` — write natural conjunctions). Reserve `+` strictly for age floors (`10+`, `18+`), airport counts (`24,000+`), and additive add-on durations (`+30 min`).
