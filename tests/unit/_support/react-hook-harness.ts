import type React from 'react';

export interface ReactHookHarness {
  active: boolean;
  stateIndex: number;
  refIndex: number;
  callbackIndex: number;
  states: Map<number, unknown>;
  refs: Map<number, { current: unknown }>;
  callbacks: Map<number, { fn: unknown; deps?: readonly unknown[] }>;
  effects: Array<{ cb: () => void | (() => void); deps?: readonly unknown[] }>;
  prevDeps: Array<readonly unknown[] | undefined>;
  storeUnsubscribes: Array<() => void>;
  storeNotifications: number;
  beginRender: () => void;
  flushChangedEffects: () => void;
  reset: () => void;
}

const HARNESS_SYMBOL = Symbol.for('simdream.test.reactHookHarness');

export function getReactHookHarness(): ReactHookHarness {
  const store = globalThis as Record<symbol, ReactHookHarness | undefined>;
  if (!store[HARNESS_SYMBOL]) {
    const h: ReactHookHarness = {
      active: false,
      stateIndex: 0,
      refIndex: 0,
      callbackIndex: 0,
      states: new Map(),
      refs: new Map(),
      callbacks: new Map(),
      effects: [],
      prevDeps: [],
      storeUnsubscribes: [],
      storeNotifications: 0,
      beginRender() {
        h.stateIndex = 0;
        h.refIndex = 0;
        h.callbackIndex = 0;
        h.effects = [];
      },
      flushChangedEffects() {
        for (let i = 0; i < h.effects.length; i += 1) {
          const effect = h.effects[i]!;
          const prev = h.prevDeps[i];
          const changed =
            !prev ||
            !effect.deps ||
            prev.length !== effect.deps.length ||
            effect.deps.some((dep, idx) => !Object.is(dep, prev[idx]));
          if (changed) {
            h.prevDeps[i] = effect.deps ? [...effect.deps] : undefined;
            effect.cb();
          }
        }
      },
      reset() {
        for (const unsub of h.storeUnsubscribes.splice(0)) unsub();
        h.storeNotifications = 0;
        h.active = false;
        h.stateIndex = 0;
        h.refIndex = 0;
        h.callbackIndex = 0;
        h.states.clear();
        h.refs.clear();
        h.callbacks.clear();
        h.effects = [];
        h.prevDeps = [];
      },
    };
    store[HARNESS_SYMBOL] = h;
  }
  return store[HARNESS_SYMBOL]!;
}

export function wrapReactWithHookHarness(actual: typeof React) {
  const h = getReactHookHarness();
  const wrap = {
    ...actual,
    useState: (initial?: unknown) => {
      if (!h.active) return actual.useState(initial as never);
      const idx = h.stateIndex++;
      if (!h.states.has(idx)) {
        h.states.set(idx, typeof initial === 'function' ? (initial as () => unknown)() : initial);
      }
      const setState = (next: unknown) => {
        const prev = h.states.get(idx);
        h.states.set(idx, typeof next === 'function' ? (next as (p: unknown) => unknown)(prev) : next);
      };
      return [h.states.get(idx), setState];
    },
    useRef: (initial?: unknown) => {
      if (!h.active) return actual.useRef(initial);
      const idx = h.refIndex++;
      if (!h.refs.has(idx)) h.refs.set(idx, { current: initial });
      return h.refs.get(idx)!;
    },
    useMemo: (factory: () => unknown, deps: React.DependencyList) =>
      h.active ? factory() : actual.useMemo(factory, deps),
    useCallback: <T extends (...args: never[]) => unknown>(fn: T, deps?: React.DependencyList) => {
      if (!h.active) return actual.useCallback(fn, deps ?? []);
      const idx = h.callbackIndex++;
      const prev = h.callbacks.get(idx);
      if (
        prev &&
        deps &&
        prev.deps &&
        prev.deps.length === deps.length &&
        deps.every((dep, i) => Object.is(dep, prev.deps![i]))
      ) {
        return prev.fn as T;
      }
      h.callbacks.set(idx, { fn, deps: deps ? [...deps] : undefined });
      return fn;
    },
    useEffect: (cb: () => void | (() => void), deps?: readonly unknown[]) =>
      h.active ? void h.effects.push({ cb, deps }) : actual.useEffect(cb, deps),
    useSyncExternalStore: <T>(
      subscribe: (onStoreChange: () => void) => () => void,
      getSnapshot: () => T,
      getServerSnapshot?: () => T
    ) => {
      if (!h.active) return actual.useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
      if (h.storeUnsubscribes.length === 0) {
        h.storeUnsubscribes.push(
          subscribe(() => {
            h.storeNotifications += 1;
          })
        );
      }
      return getSnapshot();
    },
  };
  return { ...wrap, default: wrap };
}

export type TestReactElement = { type: unknown; props?: Record<string, unknown> };

export function findEl(node: unknown, pred: (el: TestReactElement) => boolean): TestReactElement | null {
  if (!node || typeof node !== 'object') return null;
  if (Array.isArray(node)) {
    for (const child of node) {
      const found = findEl(child, pred);
      if (found) return found;
    }
    return null;
  }
  const el = node as TestReactElement;
  return pred(el) ? el : el.props?.children ? findEl(el.props.children, pred) : null;
}

type EventListener<E> = undefined extends E ? (event?: E) => void : (event: E) => void;

export interface FakeEventTarget<E = Event> {
  listeners: Map<string, Set<EventListener<E>>>;
  addEventListener: (type: string, cb: EventListener<E>) => void;
  removeEventListener: (type: string, cb: EventListener<E>) => void;
  dispatch: (type: string, event: E) => void;
}

/** Lightweight listener registry for mocked `window`, `document`, and `dialog` targets. */
export function createFakeEventTarget<E = Event>(): FakeEventTarget<E> {
  const listeners = new Map<string, Set<EventListener<E>>>();
  return {
    listeners,
    addEventListener(type, cb) {
      let set = listeners.get(type);
      if (!set) {
        set = new Set();
        listeners.set(type, set);
      }
      set.add(cb);
    },
    removeEventListener(type, cb) {
      listeners.get(type)?.delete(cb);
    },
    dispatch(type, event) {
      for (const cb of listeners.get(type) ?? []) (cb as (event: E) => void)(event);
    },
  };
}

export interface MockedReactContext {
  harness: ReactHookHarness;
  mountEffects: () => Array<() => void>;
}

/**
 * Runs a test callback with `react` mocked through `wrapReactWithHookHarness`,
 * resetting modules and hook state cleanly before and after.
 */
export async function withMockedReact<T>(
  fn: (ctx: MockedReactContext) => Promise<T>,
  options: {
    extraReact?: (actual: typeof React, wrapped: ReturnType<typeof wrapReactWithHookHarness>) => Record<string, unknown>;
    unmock?: readonly string[];
  } = {}
): Promise<T> {
  const { vi } = await import('vitest');
  const harness = getReactHookHarness();
  harness.reset();
  harness.active = true;
  vi.resetModules();
  vi.doMock('react', async () => {
    const actual = await vi.importActual<typeof React>('react');
    const wrapped = wrapReactWithHookHarness(actual);
    if (!options.extraReact) return wrapped;
    const merged = { ...wrapped, ...options.extraReact(actual, wrapped) };
    return { ...merged, default: merged };
  });
  const mountEffects = () => {
    const cleanups: Array<() => void> = [];
    for (const effect of harness.effects) {
      const cleanup = effect.cb();
      if (typeof cleanup === 'function') cleanups.push(cleanup);
    }
    return cleanups;
  };
  try {
    return await fn({ harness, mountEffects });
  } finally {
    harness.reset();
    vi.doUnmock('react');
    for (const id of options.unmock ?? []) vi.doUnmock(id);
    vi.resetModules();
  }
}
