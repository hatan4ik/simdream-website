export type TextScale = 'md' | 'lg' | 'xl';
type ContrastMode = 'default' | 'high';

export interface AccessibilityPrefs {
  textScale: TextScale;
  contrast: ContrastMode;
  reduceMotion: boolean;
  underlineLinks: boolean;
  readableSpacing: boolean;
  focusHighlight: boolean;
}

const PREFS_STORAGE_NAME = 'simdream_a11y_prefs';
export const A11Y_MENU_OPEN_EVENT = 'simdream:a11y-open';

export const DEFAULT_A11Y_PREFS: Readonly<AccessibilityPrefs> = {
  textScale: 'md',
  contrast: 'default',
  reduceMotion: false,
  underlineLinks: false,
  readableSpacing: false,
  focusHighlight: false,
};

export function openAccessibilityMenu(): void {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new Event(A11Y_MENU_OPEN_EVENT));
  }
}

export function isDefaultA11yPrefs(prefs: AccessibilityPrefs): boolean {
  return (
    prefs.textScale === 'md' &&
    prefs.contrast === 'default' &&
    !prefs.reduceMotion &&
    !prefs.underlineLinks &&
    !prefs.readableSpacing &&
    !prefs.focusHighlight
  );
}

export function countActiveA11yPrefs(prefs: AccessibilityPrefs): number {
  let count = 0;
  if (prefs.textScale !== 'md') count += 1;
  if (prefs.contrast === 'high') count += 1;
  if (prefs.reduceMotion) count += 1;
  if (prefs.underlineLinks) count += 1;
  if (prefs.readableSpacing) count += 1;
  if (prefs.focusHighlight) count += 1;
  return count;
}

export function parseA11yPrefs(raw: string | null): AccessibilityPrefs {
  if (!raw) return { ...DEFAULT_A11Y_PREFS };
  try {
    const data = JSON.parse(raw) as Record<string, unknown> | null;
    if (!data || typeof data !== 'object') return { ...DEFAULT_A11Y_PREFS };
    return {
      textScale: data.textScale === 'lg' || data.textScale === 'xl' ? data.textScale : 'md',
      contrast: data.contrast === 'high' ? 'high' : 'default',
      reduceMotion: data.reduceMotion === true,
      underlineLinks: data.underlineLinks === true,
      readableSpacing: data.readableSpacing === true,
      focusHighlight: data.focusHighlight === true,
    };
  } catch {
    return { ...DEFAULT_A11Y_PREFS };
  }
}

export function loadA11yPrefs(): AccessibilityPrefs {
  try {
    return parseA11yPrefs(window.localStorage.getItem(PREFS_STORAGE_NAME));
  } catch {
    return { ...DEFAULT_A11Y_PREFS };
  }
}

export function saveA11yPrefs(prefs: AccessibilityPrefs): void {
  try {
    if (isDefaultA11yPrefs(prefs)) {
      window.localStorage.removeItem(PREFS_STORAGE_NAME);
    } else {
      window.localStorage.setItem(PREFS_STORAGE_NAME, JSON.stringify(prefs));
    }
  } catch {
    // Storage unavailable (private browsing / restricted context)
  }
}

export function applyA11yPrefsToDocument(
  prefs: AccessibilityPrefs,
  root: HTMLElement = document.documentElement
): void {
  const toggleAttr = (name: string, value: string | null) => {
    if (value) root.setAttribute(name, value);
    else root.removeAttribute(name);
  };
  toggleAttr('data-a11y-text', prefs.textScale === 'md' ? null : prefs.textScale);
  toggleAttr('data-a11y-contrast', prefs.contrast === 'high' ? 'high' : null);
  toggleAttr('data-a11y-motion', prefs.reduceMotion ? 'reduce' : null);
  toggleAttr('data-a11y-links', prefs.underlineLinks ? 'underline' : null);
  toggleAttr('data-a11y-spacing', prefs.readableSpacing ? 'wide' : null);
  toggleAttr('data-a11y-focus', prefs.focusHighlight ? 'strong' : null);
}
