# German Copy & Humanization (`de`)

Distilled from `gencharitaci/humanize-skills` (`de.md`) + authentic German aviation terminology for SimDream.

> **Pipeline note:** The main German dictionary lives in `lib/i18n/de.ts` (imported into `translations.ts`), plus scoped `de:` entries in feature copy modules.

## 1. Voice & Register
- Use polite, crisp **`Sie`** (or clean imperative/infinitive UI labels like `Flug buchen`, `Datum wählen`) consistently across consumer, Fear of Flying, and PRO pages.
- **Consumer / Gift:** Grounded, authentic German — concrete 737 MAX cockpit engineering and captain guidance over flashy advertising hype.
- **Fear of Flying:** Calm, factual, reassuring German — demystifying aerodynamics, cockpit sounds, and backup systems with zero cure promises; scope clinical CBT/Exposure Therapy strictly to the optional Licensed CBT Therapist Co-Lead (`+₪350`) or BYOT jumpseat per Chapter 9 (`9.2–9.3`).
- **PRO / Legal:** Exact German aviation & operational language + uppercase Latin ICAO codes (`737 MAX`, `ILS`, `RNAV`, `Raw Data`, `V1 Cut`, `QRH`, `SOP`, `CRM`).

## 2. German AI-Slop Tells to Strip
- **Canned LLM phrases:** *"Es ist nicht nur ein Simulator, sondern..."*, *"Tauchen Sie ein in ein unvergessliches Erlebnis"*, *"Begeben Sie sich auf eine Reise"*, *"In einer Welt, in der..."*, *"Auf das nächste Level heben"*, *"Egal ob Anfänger oder Profi..."*.
- **Nominalstil bloat:** Replace stiff *"Durchführung einer Buchung"* → `buchen`; *"nahtloses Erlebnis"* (`seamless`) → state what actually works smoothly.

## 3. German Aviation Glossary Guard
- `Kapitänssitz` / `linker Sitz` (Captain's seat — never `Fahrersitz`).
- `lizenzierter Pilot` / `Fluglehrer` / `Erster Offizier` (right seat — never claim `aktiver Flugkapitän / Linienflugkapitän`).
- `Cockpit-Jumpseat` / `Beobachtersitz im Cockpit` (2 free on 30m–120m).
- `Cold & Dark-Start`, `Manueller Flug (Raw Data)`, `motorisierte Schubhebel`, `Briefing` / `Debriefing`.
- Watch button/card width: German compounds run 20–30% longer than English/Hebrew — keep CTA labels concise so mobile cards never overflow.
