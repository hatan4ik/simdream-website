import type React from 'react';

export interface ReactHookHarness {
  active: boolean;
  stateIndex: number;
  refIndex: number;
  states: Map<number, unknown>;
  refs: Map<number, { current: unknown }>;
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
      states: new Map(),
      refs: new Map(),
      effects: [],
      prevDeps: [],
      storeUnsubscribes: [],
      storeNotifications: 0,
      beginRender() {
        h.stateIndex = 0;
        h.refIndex = 0;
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
        h.states.clear();
        h.refs.clear();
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
    useCallback: <T extends (...args: never[]) => unknown>(fn: T, deps: React.DependencyList) =>
      h.active ? fn : actual.useCallback(fn, deps),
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
