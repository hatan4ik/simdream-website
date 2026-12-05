---
name: simdream-marketing-art-direction
description: Use when an explicitly approved marketing or editorial section on SimDream's home, experiences, pro, about, or offers pages needs visual refinement without changing product behavior, routes, data, themes, or shared UI contracts.
---

# SimDream Marketing Art Direction

Make an approved existing public marketing section clearer and more distinctive without turning it into a new product flow. `AGENTS.md` is the contract; this skill only narrows visual work beneath it.

## Establish the target first

Before editing, read `AGENTS.md`, `app/globals.css`, `components/ui/Button.tsx`, `TESTING.md`, the target component, and its tests.

The user must identify an existing section in `/`, `/experiences`, `/pro`, `/about`, or `/offers` and approve visual scope. If the named section or path does not exist, report that evidence and stop. Do not invent a comparison, campaign, new copy, or a component merely to make a page feel more vivid.

## Preserve the contract

Work on presentation only. Keep data sources, localized copy, package eligibility, derived prices, routes, query parameters, CTA behavior, loading/error states, server/client boundaries, and DOM reading order unchanged. A CTA that enters booking or checkout may be restyled only; payment, capacity, scheduler, account, dashboard, admin, global chrome, and `/book` are out of scope.

Use the existing logo, cerulean/orange palette, mapped Tailwind utilities, theme overrides, `Button`, or `buttonClassName()` controls. Do not add fonts, colour tokens, raw colour values, global CSS, CTA systems, animation libraries, or un-mapped slate/gradient utilities. Never add a nested interactive control.

Use a varied editorial composition only when it makes an existing hierarchy easier to scan. Prefer source-ordered layouts, crisp existing borders and surfaces, real approved imagery, and truthful registry-derived facts over decorative bento treatment, urgency, or fabricated comparisons.

For touched layout code, use logical direction-aware properties where available; do not turn a scoped change into a repository-wide RTL migration. Preserve all seven locales, Brand Daylight, Clean Studio, and Cockpit Night (Classic, Cobalt, Squadron).

## Multimedia, video reels, and kinetic visuals (performance-safe)

Make approved marketing sections tactile and alive using authentic, rights-cleared SimDream aviation media—not heavy GIFs, stock illustrations, or fabricated flight data.

### A. Format & asset rules

- **No GIF files:** Never create or embed `.gif` files. Use a responsive static image for stills, or a short HTML5 `<video>` for approved decorative motion.
- **Video is intentional:** Decorative loops may use `muted`, `playsInline`, and `loop`; use `autoPlay` only when the static poster remains immediately useful and measurement proves no material LCP/TBT regression. Never autoplay audio.
- **Poster first:** Every video needs a correctly sized, responsive static `poster`, explicit dimensions/aspect ratio, and an equivalent still fallback. The poster—not the video stream—is the expected hero LCP candidate.
- **Formats:** Prefer an optimized H.264 MP4. Add WebM only when measurement shows a meaningful mobile-byte saving; do not duplicate formats by default.
- **Vertical clips:** Use `aspect-[9/16]` or `aspect-[4/5]` with existing mapped structural borders (`border-slate-800` or `border-slate-700`, which remap across Brand Daylight, Clean Studio, and all Cockpit Night tones) for brief cockpit clips.
- **Asset provenance:** Use only verified `public/...` assets or approved Wix Media URLs. Never invent URLs, scrape imagery, use unlicensed stock, or assume a customer appearance can be used in marketing without confirmed permission.

### B. Core Web Vitals, battery & motion protection

- **Hero media:** Keep HTML headline and CTA visible immediately. Prioritize the static hero poster where measurement supports it; do not preload the video by default.
- **Below-the-fold clips:** Use `preload="none"` or `"metadata"`, pause clips outside the viewport, and use an `IntersectionObserver` fallback. Treat `loading="lazy"` as progressive enhancement, not the sole lazy-load mechanism.
- **Reduced motion:** Under `prefers-reduced-motion: reduce`, render the static poster and never start a loop. Offer a clearly labelled manual play control if motion adds meaningful information.
- **Motion budget:** One concurrent decorative loop per viewport; no motion framework, parallax, or repeated animated-card effects.

### C. Authentic aviation patterns

- **Interactive visual switchers:** Pair approved airport, route, or flight-step content with real cockpit photographs or short clips. Keep the text/CTA fully usable without hover, video, or JavaScript.
- **Scenario metadata:** Use restrained `tabular-nums` (`dir="ltr"` for ICAO/runway readouts) HUD framing with existing theme tokens only. Metadata must be factual and localized—e.g. historic Kai Tak uses `VHHX • RWY 13`; never present decorative values as live telemetry.
- **Reels:** Do not embed Instagram, TikTok, or YouTube iframes without explicit consent/privacy and CSP approval. Prefer an approved poster teaser that opens the Reel externally.

## Motion and verification

Motion is optional and non-essential: prefer CSS-only `transform`/`opacity` or a performance-safe, poster-first HTML5 `<video>` (following the multimedia rules above), visible without JavaScript, and guarded by `motion-safe:` or `prefers-reduced-motion`. Never delay, hide, or reorder content, headings, imagery, or CTAs.

For an approved change, add contract-focused regression coverage and run `npm run test:quick` and `npm run docs:verify`. For visual work, run the relevant accessibility, usability, and visual suites; check 320px through 1920px, LTR and RTL, all themes and Cockpit tones. Run `npm run test:all` before calling feature work complete. Update visual baselines only after intentional review.
