/** Automatic rotation cadence for the Flight Deck Spotlight Carousel (4.5 seconds). */
export const SPOTLIGHT_INTERVAL_MS = 4500;

interface SpotlightState {
  readonly activeIndex: number;
  readonly isUserPaused: boolean;
  readonly isHovered: boolean;
  readonly isFocusWithin: boolean;
  readonly reducedMotion: boolean;
  readonly isAutoRotating: boolean;
  readonly lastChangeManual: boolean;
  readonly cycle: number;
}

interface SpotlightController {
  getSnapshot: () => SpotlightState;
  subscribe: (listener: () => void) => () => void;
  start: () => void;
  stop: () => void;
  next: () => void;
  prev: () => void;
  goTo: (index: number) => void;
  togglePause: () => void;
  setHovered: (hovered: boolean) => void;
  setFocusWithin: (focusWithin: boolean) => void;
  setReducedMotion: (reducedMotion: boolean) => void;
}

interface SpotlightControllerOptions {
  slideCount: number;
  initialIndex?: number;
  intervalMs?: number;
  reducedMotion?: boolean;
}

function computeAutoRotating(
  slideCount: number,
  isUserPaused: boolean,
  isHovered: boolean,
  isFocusWithin: boolean,
  reducedMotion: boolean
): boolean {
  return slideCount > 1 && !isUserPaused && !isHovered && !isFocusWithin && !reducedMotion;
}

/**
 * Pure timer & state controller shared by `HomeHeroSpotlight` and unit tests.
 * Resets the countdown on every manual navigation and pauses automatically on
 * hover, keyboard focus, explicit Pause toggle, or `prefers-reduced-motion: reduce`.
 */
export function createSpotlightController(options: SpotlightControllerOptions): SpotlightController {
  const slideCount = Math.max(1, options.slideCount);
  const initialIndex = (((options.initialIndex ?? 0) % slideCount) + slideCount) % slideCount;
  const intervalMs = options.intervalMs ?? SPOTLIGHT_INTERVAL_MS;
  const initialReduced = Boolean(options.reducedMotion);

  let state: SpotlightState = {
    activeIndex: initialIndex,
    isUserPaused: false,
    isHovered: false,
    isFocusWithin: false,
    reducedMotion: initialReduced,
    isAutoRotating: computeAutoRotating(slideCount, false, false, false, initialReduced),
    lastChangeManual: false,
    cycle: 0,
  };

  const listeners = new Set<() => void>();
  let running = false;
  let timer: ReturnType<typeof setTimeout> | null = null;

  const notify = () => {
    for (const listener of listeners) listener();
  };

  const clearTimer = () => {
    if (timer !== null) {
      clearTimeout(timer);
      timer = null;
    }
  };

  const scheduleTimer = () => {
    clearTimer();
    if (!running || !state.isAutoRotating) return;
    timer = setTimeout(() => {
      timer = null;
      if (!running || !state.isAutoRotating) return;
      state = {
        ...state,
        activeIndex: (state.activeIndex + 1) % slideCount,
        lastChangeManual: false,
        cycle: state.cycle + 1,
      };
      notify();
      scheduleTimer();
    }, intervalMs);
  };

  const updateFlags = (
    patch: Partial<Pick<SpotlightState, 'isUserPaused' | 'isHovered' | 'isFocusWithin' | 'reducedMotion'>>
  ) => {
    const isUserPaused = patch.isUserPaused ?? state.isUserPaused;
    const isHovered = patch.isHovered ?? state.isHovered;
    const isFocusWithin = patch.isFocusWithin ?? state.isFocusWithin;
    const reducedMotion = patch.reducedMotion ?? state.reducedMotion;
    if (
      isUserPaused === state.isUserPaused &&
      isHovered === state.isHovered &&
      isFocusWithin === state.isFocusWithin &&
      reducedMotion === state.reducedMotion
    ) {
      return;
    }
    const isAutoRotating = computeAutoRotating(
      slideCount,
      isUserPaused,
      isHovered,
      isFocusWithin,
      reducedMotion
    );
    const shouldBumpCycle = isAutoRotating !== state.isAutoRotating;
    state = {
      ...state,
      isUserPaused,
      isHovered,
      isFocusWithin,
      reducedMotion,
      isAutoRotating,
      cycle: shouldBumpCycle ? state.cycle + 1 : state.cycle,
    };
    scheduleTimer();
    notify();
  };

  const goTo = (index: number) => {
    const normalized = ((index % slideCount) + slideCount) % slideCount;
    state = {
      ...state,
      activeIndex: normalized,
      lastChangeManual: true,
      cycle: state.cycle + 1,
    };
    scheduleTimer();
    notify();
  };

  return {
    getSnapshot: () => state,
    subscribe: (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    start: () => {
      running = true;
      scheduleTimer();
    },
    stop: () => {
      running = false;
      clearTimer();
    },
    next: () => goTo(state.activeIndex + 1),
    prev: () => goTo(state.activeIndex - 1),
    goTo,
    togglePause: () => updateFlags({ isUserPaused: !state.isUserPaused }),
    setHovered: (hovered) => updateFlags({ isHovered: hovered }),
    setFocusWithin: (focusWithin) => updateFlags({ isFocusWithin: focusWithin }),
    setReducedMotion: (reducedMotion) => updateFlags({ reducedMotion }),
  };
}
