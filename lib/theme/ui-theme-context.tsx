'use client';

import React, { createContext, useContext, useEffect, useRef, useState } from 'react';

export type UiTheme = 'cockpit' | 'brand' | 'studio';
export type CockpitTone = 'cobalt' | 'squadron';

const THEME_ORDER: readonly UiTheme[] = ['cockpit', 'brand', 'studio'];
export const COCKPIT_TONE_ORDER: readonly CockpitTone[] = ['cobalt', 'squadron'];

interface UiThemeContextType {
  theme: UiTheme;
  setTheme: (theme: UiTheme) => void;
  /** Advances to the next interface in THEME_ORDER. */
  toggleTheme: () => void;
  cockpitTone: CockpitTone;
  setCockpitTone: (tone: CockpitTone) => void;
  /** Switches to cockpit (if currently in a light theme) and cycles cockpit tones. */
  cycleCockpitTone: () => void;
  /** Light interfaces (brand and studio). */
  isBrandTheme: boolean;
  isStudioTheme: boolean;
}

const UiThemeContext = createContext<UiThemeContextType | undefined>(undefined);

const THEME_STORAGE_KEY = 'simdream_ui_theme';
const COCKPIT_TONE_STORAGE_KEY = 'simdream_cockpit_tone';
const NIGHT_CHECK_INTERVAL_MS = 15 * 60 * 1000;

export const COCKPIT_TONE_COLORS: Record<
  CockpitTone,
  { chrome: string; canvas: string; card: string; well: string; border: string }
> = {
  cobalt: {
    chrome: '#091428',
    canvas: '#0C1A33',
    card: '#13264A',
    well: '#1B335E',
    border: '#28467A',
  },
  squadron: {
    chrome: '#0C1D38',
    canvas: '#102547',
    card: '#17325E',
    well: '#21437A',
    border: '#315896',
  },
};

/** Page backgrounds per theme (app/globals.css --background); also the browser-chrome tint. */
const THEME_COLORS: Record<UiTheme, string> = {
  cockpit: COCKPIT_TONE_COLORS.squadron.canvas,
  brand: '#f8fafc',
  studio: '#ffffff',
};

function isValidTheme(value: string | null): value is UiTheme {
  return value === 'cockpit' || value === 'brand' || value === 'studio';
}

function normalizeCockpitTone(value: string | null): CockpitTone {
  return value === 'cobalt' ? 'cobalt' : 'squadron';
}

function isNightScheduleActive(): boolean {
  let prefersDark = false;
  try {
    prefersDark = Boolean(window.matchMedia?.('(prefers-color-scheme: dark)').matches);
  } catch {
    prefersDark = false;
  }
  const hour = new Date().getHours();
  return prefersDark || hour >= 19 || hour < 6;
}

function resolveAutoPalette(): { theme: UiTheme; tone: CockpitTone } {
  return {
    theme: isNightScheduleActive() ? 'cockpit' : 'studio',
    tone: 'squadron',
  };
}

function applyThemeToDocument(theme: UiTheme, cockpitTone: CockpitTone): void {
  const root = document.documentElement;
  root.setAttribute('data-ui', theme === 'cockpit' ? 'cockpit' : 'brand');
  if (theme === 'studio') root.setAttribute('data-look', 'studio');
  else root.removeAttribute('data-look');

  if (theme === 'cockpit') root.setAttribute('data-cockpit-tone', cockpitTone);
  else root.removeAttribute('data-cockpit-tone');

  const metaColor =
    theme === 'cockpit' ? COCKPIT_TONE_COLORS[cockpitTone].canvas : THEME_COLORS[theme];
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', metaColor);
  document
    .querySelector('meta[name="color-scheme"]')
    ?.setAttribute('content', theme === 'cockpit' ? 'dark' : 'light');
}

/**
 * Provides active UI interface state, Cockpit Night palette tone, auto Night Shift
 * schedule (OS dark mode or 19:00-06:00 local time -> Squadron Mid-Navy; otherwise
 * Clean Studio), and DOM synchronization.
 */
export function UiThemeProvider({ children }: { children: React.ReactNode }) {
  const [theme, setThemeState] = useState<UiTheme>('studio');
  const [cockpitTone, setCockpitToneState] = useState<CockpitTone>('squadron');
  const themeRef = useRef<UiTheme>('studio');
  const toneRef = useRef<CockpitTone>('squadron');
  const manualRef = useRef(false);

  useEffect(() => {
    let savedTheme: string | null = null;
    let savedTone: string | null = null;
    try {
      savedTheme = localStorage.getItem(THEME_STORAGE_KEY);
      savedTone = localStorage.getItem(COCKPIT_TONE_STORAGE_KEY);
    } catch {
      // Storage unavailable (private browsing / restricted context)
    }

    let initialTheme: UiTheme;
    let initialTone: CockpitTone;
    if (isValidTheme(savedTheme)) {
      manualRef.current = true;
      initialTheme = savedTheme;
      initialTone = normalizeCockpitTone(savedTone);
    } else {
      manualRef.current = false;
      const auto = resolveAutoPalette();
      initialTheme = auto.theme;
      initialTone = auto.tone;
    }

    themeRef.current = initialTheme;
    toneRef.current = initialTone;
    if (initialTheme !== 'studio') setThemeState(initialTheme);
    if (initialTone !== 'squadron') setCockpitToneState(initialTone);
    applyThemeToDocument(initialTheme, initialTone);

    const syncAuto = () => {
      if (manualRef.current) return;
      const auto = resolveAutoPalette();
      if (auto.theme !== themeRef.current || auto.tone !== toneRef.current) {
        themeRef.current = auto.theme;
        toneRef.current = auto.tone;
        setThemeState(auto.theme);
        setCockpitToneState(auto.tone);
        applyThemeToDocument(auto.theme, auto.tone);
      }
    };

    const mediaQuery =
      typeof window.matchMedia === 'function'
        ? window.matchMedia('(prefers-color-scheme: dark)')
        : null;
    mediaQuery?.addEventListener?.('change', syncAuto);
    const intervalId = window.setInterval(() => {
      if (document.visibilityState === 'visible') syncAuto();
    }, NIGHT_CHECK_INTERVAL_MS);
    const onVisibility = () => {
      if (document.visibilityState === 'visible') syncAuto();
    };
    document.addEventListener('visibilitychange', onVisibility);

    return () => {
      mediaQuery?.removeEventListener?.('change', syncAuto);
      window.clearInterval(intervalId);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, []);

  const setTheme = (newTheme: UiTheme) => {
    manualRef.current = true;
    themeRef.current = newTheme;
    setThemeState(newTheme);
    try {
      localStorage.setItem(THEME_STORAGE_KEY, newTheme);
    } catch {
      // Storage unavailable
    }
    applyThemeToDocument(newTheme, toneRef.current);
  };

  const toggleTheme = () => {
    const nextIndex = (THEME_ORDER.indexOf(themeRef.current) + 1) % THEME_ORDER.length;
    setTheme(THEME_ORDER[nextIndex]);
  };

  const setCockpitTone = (newTone: CockpitTone) => {
    manualRef.current = true;
    toneRef.current = newTone;
    themeRef.current = 'cockpit';
    setCockpitToneState(newTone);
    setThemeState('cockpit');
    try {
      localStorage.setItem(COCKPIT_TONE_STORAGE_KEY, newTone);
      localStorage.setItem(THEME_STORAGE_KEY, 'cockpit');
    } catch {
      // Storage unavailable
    }
    applyThemeToDocument('cockpit', newTone);
  };

  const cycleCockpitTone = () => {
    if (themeRef.current !== 'cockpit') {
      setCockpitTone(toneRef.current);
      return;
    }
    const nextIndex = (COCKPIT_TONE_ORDER.indexOf(toneRef.current) + 1) % COCKPIT_TONE_ORDER.length;
    setCockpitTone(COCKPIT_TONE_ORDER[nextIndex]);
  };

  const isBrandTheme = theme !== 'cockpit';
  const isStudioTheme = theme === 'studio';

  return (
    <UiThemeContext.Provider
      value={{
        theme,
        setTheme,
        toggleTheme,
        cockpitTone,
        setCockpitTone,
        cycleCockpitTone,
        isBrandTheme,
        isStudioTheme,
      }}
    >
      {children}
    </UiThemeContext.Provider>
  );
}

/**
 * Reads and updates the active UI interface theme and Cockpit Night palette tone.
 */
export function useUiTheme() {
  const context = useContext(UiThemeContext);
  if (!context) {
    throw new Error('useUiTheme must be used within UiThemeProvider');
  }
  return context;
}
