// swipeui:tab-bar-core@1.8.0
import { createContext, useCallback, useContext, useEffect, useId, useMemo } from 'react';
import type { ReactNode } from 'react';
import { useDerivedValue, useSharedValue } from 'react-native-reanimated';
import type { DerivedValue, SharedValue } from 'react-native-reanimated';

/** Where a tab sits on screen, in window coordinates, as `measureInWindow` reports it. */
export type TabBarTargetFrame = { x: number; y: number; width: number; height: number };

/** One tab's frame as the UI thread reads it. */
type TargetEntry = { key: string; frame: TabBarTargetFrame };

type Listener = { owner: string; call: () => void };

type Registry = {
  /** Every reported frame, for worklets. Written from JavaScript, never read back there. */
  frames: SharedValue<readonly TargetEntry[]>;
  report: (owner: string, key: string, frame: TabBarTargetFrame | null) => void;
  onLand: (owner: string, key: string, listener: () => void) => () => void;
  /** Forgets every frame and listener one bar added. */
  release: (owner: string) => void;
  land: (key: string) => void;
};

function sameFrame(a: TabBarTargetFrame, b: TabBarTargetFrame): boolean {
  return a.x === b.x && a.y === b.y && a.width === b.width && a.height === b.height;
}

function createRegistry(frames: SharedValue<readonly TargetEntry[]>): Registry {
  // The JavaScript side keeps its own copy, so it never reads the shared value back.
  const entries = new Map<string, { owner: string; frame: TabBarTargetFrame }>();
  const listeners = new Map<string, Set<Listener>>();
  const publish = () => frames.set(Array.from(entries, ([key, { frame }]) => ({ key, frame })));
  return {
    frames,
    report(owner, key, frame) {
      const entry = entries.get(key);
      if (frame === null) {
        // Only the bar that reported a frame takes it away.
        if (entry?.owner !== owner) return;
        entries.delete(key);
      } else {
        if (entry?.owner === owner && sameFrame(entry.frame, frame)) return;
        const { x, y, width, height } = frame;
        entries.set(key, { owner, frame: { x, y, width, height } });
      }
      publish();
    },
    onLand(owner, key, call) {
      const listener: Listener = { owner, call };
      const set = listeners.get(key) ?? new Set<Listener>();
      set.add(listener);
      listeners.set(key, set);
      return () => {
        set.delete(listener);
      };
    },
    release(owner) {
      let changed = false;
      for (const [key, entry] of entries) {
        if (entry.owner !== owner) continue;
        entries.delete(key);
        changed = true;
      }
      for (const set of listeners.values())
        for (const listener of set) if (listener.owner === owner) set.delete(listener);
      if (changed) publish();
    },
    land(key) {
      // A copy, so a listener that unsubscribes while it runs doesn't skip the next one.
      for (const listener of [...(listeners.get(key) ?? [])]) listener.call();
    },
  };
}

const TabBarTargetContext = createContext<Registry | null>(null);

export type TabBarTargetProviderProps = { children: ReactNode };

/**
 * Lets a screen fly something into a tab, wherever the bar's tab is right now. Wrap the
 * navigator, as with `TabBarScrollProvider`, so both the screens and the `tabBar` sit inside it.
 * The bar reports its tabs' frames with `useTabBarTargets`; a screen aims at one with
 * `useTabBarTarget`.
 *
 * @example
 * <TabBarTargetProvider>
 *   <Tabs tabBar={(props) => <MyTabBar {...props} />} />
 * </TabBarTargetProvider>
 */
export function TabBarTargetProvider({ children }: TabBarTargetProviderProps) {
  const frames = useSharedValue<readonly TargetEntry[]>([]);
  const registry = useMemo(() => createRegistry(frames), [frames]);
  return <TabBarTargetContext.Provider value={registry}>{children}</TabBarTargetContext.Provider>;
}

/** The bar's side of fly-to-tab. */
export type TabBarTargets = {
  /**
   * Shares where the tab for `key` (its route name, such as `'bag'`) sits, in window coordinates,
   * or takes it away with `null`. Call it when the tab lays out and again when the bar's own
   * motion moves it, since a transform doesn't fire `onLayout`. An unchanged frame is skipped, so
   * calling it often is cheap. From a worklet, call it through `scheduleOnRN`.
   */
  report: (key: string, frame: TabBarTargetFrame | null) => void;
  /**
   * Calls `listener` each time something lands on the tab for `key`, so the bar can play its
   * catch. Returns the function that stops it.
   */
  onLand: (key: string, listener: () => void) => () => void;
};

const NO_TARGETS: TabBarTargets = { report: () => {}, onLand: () => () => {} };

/**
 * The bar's side of fly-to-tab: report where each tab is, and hear when something lands on one.
 * When the bar unmounts, every frame it reported is taken away and its listeners stop, so a
 * screen never aims at a tab that's gone. Outside a `TabBarTargetProvider` both functions do
 * nothing.
 *
 * Landing doesn't open a collapsed bar by itself; a bar that should open calls
 * `useTabBarMinimizeControl().expand()` in its listener.
 *
 * Report each tab on layout, and again whenever the bar's own motion has moved it. A bar that
 * hides or folds by transform doesn't fire `onLayout`, so without the second report a flight
 * aims at where the tab used to be: report again once the collapse settles (its progress back
 * at 0 or 1).
 *
 * @example
 * const targets = useTabBarTargets();
 * const { expand } = useTabBarMinimizeControl();
 * const { progress } = useTabBarMinimize(minimizeOnScroll, motion);
 * const bag = useRef<ComponentRef<typeof View>>(null);
 * useEffect(() => targets.onLand('bag', () => { expand(); playCatch(); }), [targets, expand]);
 * const measure = () =>
 *   bag.current?.measureInWindow((x, y, width, height) =>
 *     targets.report('bag', { x, y, width, height }),
 *   );
 * // On layout, and again when the collapse settles.
 * useAnimatedReaction(
 *   () => (progress.get() === 0 || progress.get() === 1 ? progress.get() : -1),
 *   (settled, before) => {
 *     if (settled !== -1 && settled !== before) scheduleOnRN(measure);
 *   },
 * );
 * <View ref={bag} collapsable={false} onLayout={measure}>{bagTab}</View>
 */
export function useTabBarTargets(): TabBarTargets {
  const registry = useContext(TabBarTargetContext);
  const owner = useId();
  useEffect(() => {
    if (!registry) return;
    return () => registry.release(owner);
  }, [registry, owner]);
  return useMemo(
    () =>
      registry
        ? {
            report: (key, frame) => registry.report(owner, key, frame),
            onLand: (key, listener) => registry.onLand(owner, key, listener),
          }
        : NO_TARGETS,
    [registry, owner],
  );
}

/** A screen's side of fly-to-tab. */
export type TabBarTarget = {
  /**
   * Where the tab sits, in window coordinates, or `null` while no bar shows it. Read it in a
   * worklet with `frame.get()`, so a flying view follows the tab if the bar moves mid-flight.
   */
  frame: DerivedValue<TabBarTargetFrame | null>;
  /** Tells the bar that something just landed on the tab. From a worklet, use `scheduleOnRN`. */
  land: () => void;
};

/** The frame reported for `key`, on either thread. */
function frameOf(entries: readonly TargetEntry[], key: string): TabBarTargetFrame | null {
  'worklet';
  for (const entry of entries) if (entry.key === key) return entry.frame;
  return null;
}

/**
 * A screen's side of fly-to-tab: where the tab for `key` (its route name) is right now, and a
 * way to tell the bar something landed there. Outside a `TabBarTargetProvider`, `frame` holds
 * `null` and `land` does nothing. With Reduce Motion on, skip the flight and call `land()`.
 *
 * @example
 * const { frame, land } = useTabBarTarget('bag');
 * const flight = useSharedValue(0);
 * const { spring } = useMotion('layout');
 * const photo = useAnimatedStyle(() => {
 *   const to = frame.get();
 *   const t = flight.get();
 *   if (!to) return { opacity: 0 };
 *   return {
 *     transform: [
 *       { translateX: start.x + (to.x - start.x) * t },
 *       { translateY: start.y + (to.y - start.y) * t },
 *       { scale: 1 - 0.8 * t },
 *     ],
 *   };
 * });
 * const fly = () => {
 *   flight.set(0);
 *   flight.set(withSpring(1, spring, (finished) => { if (finished) scheduleOnRN(land); }));
 * };
 */
export function useTabBarTarget(key: string): TabBarTarget {
  const registry = useContext(TabBarTargetContext);
  const none = useSharedValue<readonly TargetEntry[]>([]);
  const frames = registry?.frames ?? none;
  const frame = useDerivedValue(() => frameOf(frames.get(), key));
  const land = useCallback(() => registry?.land(key), [registry, key]);
  return useMemo(() => ({ frame, land }), [frame, land]);
}
