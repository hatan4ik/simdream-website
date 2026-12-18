/**
 * Pure helpers behind tests/unit/daylight-slate-overrides.test.ts.
 *
 * Brand Daylight (and Clean Studio, which is layered on it) re-colours the cockpit's slate fills
 * with hand-written overrides under `html[data-ui="brand"]` in app/globals.css. Tailwind generates
 * one class per shade AND per opacity (`bg-slate-950/95` and `bg-slate-950/98` are unrelated
 * classes), so a fill whose exact class has no override stays near-black in daylight while its text
 * is re-coloured to dark ink. That is how the phone menu panel (`bg-slate-950/98`) became unreadable.
 */

export type SlateFillKind = 'bg' | 'from' | 'via' | 'to';

/**
 * A slate fill as written in source: optional variants (`hover:`, `md:`, `focus-visible:` ...),
 * the utility kind, the shade, and an optional integer opacity. Arbitrary opacities such as
 * `bg-slate-950/[0.98]` are not matched on purpose; the project does not use them.
 */
const SLATE_FILL =
  /(?<![^\s"'`])((?:[^\s"'`:]+:)*!?)(bg|from|via|to)-slate-(\d{2,3})(?:\/(\d{1,3}))?(?![\w/-])/g;

/** Every distinct slate fill class in `text` (a string literal, template chunk or JSX text). */
export function slateFillClasses(text: string): string[] {
  return [...text.matchAll(SLATE_FILL)].map((match) => match[0]);
}

/**
 * Dark tinted red panels (`bg-red-950/*`) and pale tinted inks (`text-(amber|emerald|red)-(100|200)*`)
 * that become unreadable on Brand Daylight's light surfaces unless explicitly overridden.
 */
const TINTED_DAYLIGHT_CLASS =
  /(?<![^\s"'`])((?:[^\s"'`:]+:)*!?)(?:bg-red-950(?:\/\d{1,3})?|text-(?:amber|emerald|red)-(?:100|200)(?:\/\d{1,3})?)(?![\w/-])/g;

/** Every dark red fill or light tinted text utility class in `text`. */
export function tintedDaylightClasses(text: string): string[] {
  return [...text.matchAll(TINTED_DAYLIGHT_CLASS)].map((match) => match[0]);
}

/** Shade of a slate fill class: `hover:bg-slate-900/40` -> `900`. */
export function slateShade(className: string): string {
  const match = /-slate-(\d{2,3})/.exec(className);
  if (!match) throw new Error(`Not a slate fill class: ${className}`);
  return match[1]!;
}

const BRAND_ATTR = '[data-ui="brand"]';
const BRAND_SCOPE = `html${BRAND_ATTR}`;
const UNIFIED_SCOPE_PREFIX = /^html:(?:is|where)\(/;

function stripComments(css: string): string {
  return css.replace(/\/\*[\s\S]*?\*\//g, '');
}

/** Splits at `separator(s)` that are not inside (), [] or an escape sequence. */
function splitTopLevel(text: string, isSeparator: (char: string) => boolean): string[] {
  const parts: string[] = [];
  let depth = 0;
  let current = '';
  for (let index = 0; index < text.length; index += 1) {
    const char = text[index]!;
    if (char === '\\') {
      current += char + (text[index + 1] ?? '');
      index += 1;
      continue;
    }
    if (char === '(' || char === '[') depth += 1;
    if (char === ')' || char === ']') depth -= 1;
    if (depth === 0 && isSeparator(char)) {
      parts.push(current);
      current = '';
    } else {
      current += char;
    }
  }
  parts.push(current);
  return parts.map((part) => part.trim()).filter(Boolean);
}

function unescapeCss(identifier: string): string {
  return identifier.replace(/\\(.)/g, '$1');
}

/**
 * Returns the inner argument list if `text` is a single pure `:is(...)` or `:where(...)`
 * wrapper (no classes, tags or pseudo-classes attached outside the parentheses).
 */
function unwrapPureSelectorList(text: string): string | null {
  const match = /^:(?:is|where)\(/.exec(text);
  if (!match || !text.endsWith(')')) return null;
  let depth = 0;
  for (let index = match[0].length - 1; index < text.length; index += 1) {
    const char = text[index]!;
    if (char === '\\') {
      index += 1;
      continue;
    }
    if (char === '(') depth += 1;
    else if (char === ')') {
      depth -= 1;
      if (depth === 0) {
        return index === text.length - 1 ? text.slice(match[0].length, index) : null;
      }
    }
  }
  return null;
}

/**
 * The utility class(es) a selector re-colours: the subject (last compound selector, after the
 * final combinator) must be either a single class (optionally with pseudo-classes like `:hover`,
 * `:focus-visible`) or a pure `:is(...)` / `:where(...)` list of such single-class selectors.
 * Compound scrims (`.fixed.inset-0.bg-slate-950\/80` or `:is(.fixed.inset-0, dialog).bg-slate-950\/80`)
 * target specific elements, not the general utility class, so they return no coverage.
 */
function subjectUtilityClasses(selector: string): string[] {
  const compounds = splitTopLevel(selector, (char) => /[\s>+~]/.test(char));
  const subject = compounds[compounds.length - 1];
  if (!subject) return [];

  const innerList = unwrapPureSelectorList(subject);
  if (innerList !== null) {
    return splitTopLevel(innerList, (char) => char === ',').flatMap(subjectUtilityClasses);
  }

  // Compound selectors combining :is(...)/:where(...) with another class (e.g., dialog scrims)
  // narrow the utility class rather than overriding it globally.
  if (/:(?:is|where)\(/.test(subject)) return [];

  // Pseudo-class arguments (:not(...)) do not select the subject's own classes.
  let bare = subject;
  for (let previous = ''; previous !== bare; ) {
    previous = bare;
    bare = bare.replace(/:[\w-]+\([^()]*\)/g, '');
  }
  const classes = [...bare.matchAll(/\.((?:\\.|[\w-])+)/g)].map((match) => unescapeCss(match[1]!));
  return classes.length === 1 ? [classes[0]!] : [];
}

/**
 * Strips a leading Brand Daylight html scope (`html[data-ui="brand"] ...` or a unified
 * `html:is([data-ui="brand"], ...) ...` / `html:where([data-ui="brand"], ...) ...` bridge),
 * returning the descendant selector. Returns null for other themes or Studio-only rules.
 */
function stripBrandScope(selector: string): string | null {
  if (selector.startsWith(BRAND_SCOPE)) {
    const rest = selector.slice(BRAND_SCOPE.length);
    return /^[\s>+~]/.test(rest) ? rest : null;
  }

  const match = UNIFIED_SCOPE_PREFIX.exec(selector);
  if (!match) return null;

  let depth = 0;
  let closeIndex = -1;
  for (let index = match[0].length - 1; index < selector.length; index += 1) {
    const char = selector[index]!;
    if (char === '(') depth += 1;
    else if (char === ')') {
      depth -= 1;
      if (depth === 0) {
        closeIndex = index;
        break;
      }
    }
  }
  if (closeIndex === -1) return null;

  const args = splitTopLevel(selector.slice(match[0].length, closeIndex), (char) => char === ',');
  if (!args.includes(BRAND_ATTR)) return null;

  const rest = selector.slice(closeIndex + 1);
  return /^[\s>+~]/.test(rest) ? rest : null;
}

/**
 * Slate fill classes that app/globals.css re-colours for Brand Daylight: every comma-separated
 * selector scoped to Brand Daylight (`html[data-ui="brand"]` or a unified `html:is(...)` /
 * `html:where(...)` bridge containing `[data-ui="brand"]`) whose subject is exactly one slate
 * fill utility class.
 */
export function daylightSlateOverrides(css: string): Set<string> {
  const covered = new Set<string>();
  for (const [, prelude] of stripComments(css).matchAll(/([^{};]+)\{/g)) {
    for (const selector of splitTopLevel(prelude!, (char) => char === ',')) {
      const scoped = stripBrandScope(selector);
      if (!scoped) continue;
      for (const className of subjectUtilityClasses(scoped)) {
        if (slateFillClasses(className)[0] === className) covered.add(className);
      }
    }
  }
  return covered;
}

/**
 * Dark red fills (`bg-red-950/*`) and light tinted text classes (`text-amber-100*`,
 * `text-amber-200*`, `text-emerald-200*`, `text-red-100*`, `text-red-200*`) explicitly overridden
 * under Brand Daylight (`html[data-ui="brand"]`) in app/globals.css.
 */
export function daylightTintedOverrides(css: string): Set<string> {
  const covered = new Set<string>();
  for (const [, prelude] of stripComments(css).matchAll(/([^{};]+)\{/g)) {
    for (const selector of splitTopLevel(prelude!, (char) => char === ',')) {
      const scoped = stripBrandScope(selector);
      if (!scoped) continue;
      for (const className of subjectUtilityClasses(scoped)) {
        if (tintedDaylightClasses(className)[0] === className) covered.add(className);
      }
    }
  }
  return covered;
}

/**
 * The classes in `used` that Brand Daylight leaves untouched even though it re-colours the same
 * slate shade elsewhere (a shade with no daylight override at all, such as `bg-slate-500`, is a
 * deliberate choice and is not this guard's business). `allowed` lists accepted exceptions.
 */
export function uncoveredSlateFills(used: Iterable<string>, overrides: ReadonlySet<string>, allowed: ReadonlySet<string>): string[] {
  const overriddenShades = new Set([...overrides].map(slateShade));
  return [...new Set(used)]
    .filter((className) => overriddenShades.has(slateShade(className)) && !overrides.has(className) && !allowed.has(className))
    .sort();
}
