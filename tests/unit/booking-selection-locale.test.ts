import { afterEach, describe, expect, it, vi } from 'vitest';
import type { BookingUrlIntent } from '@/components/booking/hooks/use-booking-url-intent';
import { FLIGHT_ADDONS, SIMULATOR_PACKAGES } from '@/lib/catalog/flight-catalog';

const harness = vi.hoisted(() => ({
  stateIndex: 0,
  refIndex: 0,
  states: new Map<number, unknown>(),
  refs: new Map<number, { current: unknown }>(),
  effects: [] as Array<{ cb: () => void | (() => void); deps?: readonly unknown[] }>,
  prevDeps: [] as Array<readonly unknown[] | undefined>,
}));

vi.mock('react', async (importOriginal) => {
  const actual = await importOriginal<typeof import('react')>();
  const wrap = {
    ...actual,
    useState: (initial?: unknown) => {
      const idx = harness.stateIndex++;
      if (!harness.states.has(idx)) {
        harness.states.set(idx, typeof initial === 'function' ? (initial as () => unknown)() : initial);
      }
      const setState = (next: unknown) => {
        const prev = harness.states.get(idx);
        harness.states.set(idx, typeof next === 'function' ? (next as (p: unknown) => unknown)(prev) : next);
      };
      return [harness.states.get(idx), setState];
    },
    useRef: (initial?: unknown) => {
      const idx = harness.refIndex++;
      if (!harness.refs.has(idx)) harness.refs.set(idx, { current: initial });
      return harness.refs.get(idx)!;
    },
    useMemo: (factory: () => unknown) => factory(),
    useCallback: <T,>(fn: T) => fn,
    useEffect: (cb: () => void | (() => void), deps?: readonly unknown[]) => {
      harness.effects.push({ cb, deps });
    },
  };
  return { ...wrap, default: wrap };
});

import { useBookingSelection } from '@/components/booking/hooks/use-booking-selection';

const BASE_INTENT: BookingUrlIntent = {
  selectedRoute: undefined,
  requestedRoute: undefined,
  selectedAdventure: undefined,
  experiencesCopy: null,
  requestedAddonIds: [],
  defaultPackageSlug: 'captains-command-60',
  initialVoucherCode: '',
  wixSubscriptionRequested: false,
};

function flushChangedEffects() {
  for (let i = 0; i < harness.effects.length; i += 1) {
    const effect = harness.effects[i]!;
    const prev = harness.prevDeps[i];
    const changed =
      !prev ||
      !effect.deps ||
      prev.length !== effect.deps.length ||
      effect.deps.some((dep, idx) => !Object.is(dep, prev[idx]));
    if (changed) {
      harness.prevDeps[i] = effect.deps ? [...effect.deps] : undefined;
      effect.cb();
    }
  }
}

describe('useBookingSelection ?package= sync on language switch', () => {
  afterEach(() => {
    harness.stateIndex = 0;
    harness.refIndex = 0;
    harness.states.clear();
    harness.refs.clear();
    harness.effects = [];
    harness.prevDeps = [];
  });

  it('preserves a user-selected duration when searchParams identity changes with the same ?package= slug', () => {
    const run = (packageParam: string, packages = SIMULATOR_PACKAGES) => {
      harness.stateIndex = 0;
      harness.refIndex = 0;
      harness.effects = [];
      const result = useBookingSelection({
        searchParams: new URLSearchParams({ package: packageParam }),
        intent: BASE_INTENT,
        localizedPackages: packages,
        localizedAddons: FLIGHT_ADDONS,
      });
      flushChangedEffects();
      return result;
    };

    // 1. Initial load on /book?package=captains-command-60 -> 60m package selected.
    let selection = run('captains-command-60');
    expect(selection.selectedPackage.id).toBe('pkg-captain-60');

    // 2. User manually selects 90m duration.
    const pkg90 = SIMULATOR_PACKAGES.find((p) => p.id === 'pkg-ultimate-90')!;
    selection.handleSelectPackage(pkg90);
    selection = run('captains-command-60');
    expect(selection.selectedPackage.id).toBe('pkg-ultimate-90');

    // 3. Language switch creates a new searchParams object & new localizedPackages array with same ?package=.
    const relocalizedPackages = SIMULATOR_PACKAGES.map((p) => ({ ...p, title: `EN ${p.title}` }));
    selection = run('captains-command-60', relocalizedPackages);
    expect(selection.selectedPackage.id).toBe('pkg-ultimate-90');
    expect(selection.activePackage.title).toBe(`EN ${pkg90.title}`);

    // 4. Navigating to a genuinely different ?package= updates selection on next render.
    run('discovery-30', relocalizedPackages);
    selection = run('discovery-30', relocalizedPackages);
    expect(selection.selectedPackage.id).toBe('pkg-discovery-30');
  });
});
