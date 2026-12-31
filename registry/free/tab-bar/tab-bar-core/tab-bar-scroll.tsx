// swipeui:tab-bar-core@1.8.0
import { useMotion } from '@/components/swipeui/lib/motion';
import type { MotionOverride } from '@/components/swipeui/lib/motion';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import type { ReactNode, RefObject } from 'react';
import { AccessibilityInfo } from 'react-native';
import {
  useAnimatedScrollHandler,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  useDerivedValue,
} from 'react-native-reanimated';
import type { SharedValue } from 'react-native-reanimated';
import { scheduleOnUI } from 'react-native-worklets';

/** How far, in points, the user scrolls one way before the bar changes. */
const DEFAULT_THRESHOLD = 24;

/** The scroll tracking a worklet keeps between events. */
export type MinimizeState = {
  /** Where the last scroll event left its screen, whichever screen that was. */
  lastY: number;
  /** Distance scrolled in the current direction: positive down, negative up. */
  travel: number;
  minimized: boolean;
};

/**
 * An offset held at `maxY`, the end of the content, so the bounce past it reads as the end. Content
 * that doesn't fill its screen has no end to hold.
 */
function heldOffset(rawY: number, maxY: number): number {
  'worklet';
  return maxY > 0 ? Math.min(rawY, maxY) : rawY;
}

/**
 * The next minimise state for a scroll offset. The bar minimises after
 * `threshold` points of scrolling down, expands after the same distance up,
 * and always expands at the top (including iOS overscroll). Past `maxY`, the
 * end of the content, the offset is held there, so the bounce back from the
 * bottom edge never reads as scrolling up.
 */
export function nextMinimizeState(
  state: MinimizeState,
  rawY: number,
  threshold: number,
  maxY = Number.POSITIVE_INFINITY,
): MinimizeState {
  'worklet';
  if (rawY <= 0) return { lastY: rawY, travel: 0, minimized: false };
  const y = heldOffset(rawY, maxY);
  const delta = y - state.lastY;
  const sameDirection = delta === 0 || Math.sign(delta) === Math.sign(state.travel);
  const travel = sameDirection ? state.travel + delta : delta;
  let minimized = state.minimized;
  if (travel > threshold) minimized = true;
  else if (travel < -threshold) minimized = false;
  return { lastY: y, travel, minimized };
}

/**
 * The next minimise state for a scroll event of one screen among several. Each screen measures from
 * its own `place`, where its last event or its finger left it, because the state is shared by all of
 * them. When the state was left by another screen its travel is dropped, so a return to a tab never
 * reads as a jump. A screen with no `place` yet only says where it is, as one that opens part of the
 * way down does. The top of the content opens the bar in every case.
 *
 * The screen's next place is the `lastY` of the result.
 */
export function nextScreenMinimizeState(
  state: MinimizeState,
  place: number | undefined,
  rawY: number,
  threshold: number,
  maxY = Number.POSITIVE_INFINITY,
): MinimizeState {
  'worklet';
  const from = place ?? heldOffset(rawY, maxY);
  const own = place === state.lastY ? state : { ...state, lastY: from, travel: 0 };
  return nextMinimizeState(own, rawY, threshold, maxY);
}

/**
 * The state when a finger starts to drag a screen, at `rawY`. The screen's place is now there, held
 * at the end of the content, and is the `lastY` of the result. Drags in one screen still add up: the
 * travel is kept unless the state was left by another screen.
 */
export function beginScreenDrag(
  state: MinimizeState,
  place: number | undefined,
  rawY: number,
  maxY = Number.POSITIVE_INFINITY,
): MinimizeState {
  'worklet';
  const y = heldOffset(rawY, maxY);
  return { ...state, lastY: y, travel: place === state.lastY ? state.travel : 0 };
}

type TabBarScrollValue = {
  /** 0 when the bar is expanded, 1 when minimised; animates between them on the UI thread. */
  progress: SharedValue<number>;
  tracking: SharedValue<MinimizeState>;
  threshold: number;
  motion?: MotionOverride;
  /** How many bars in the `'hide'` mode are mounted. */
  hiding: RefObject<number>;
  /** Counts one such bar in. Returns the function that counts it out. */
  countHiding: () => () => void;
};

const TabBarScrollContext = createContext<TabBarScrollValue | null>(null);

export type TabBarScrollProviderProps = {
  children: ReactNode;
  /**
   * Points scrolled in one direction before the bar minimises or expands.
   * @default 24
   */
  threshold?: number;
  /** Motion inherited by bars unless a bar supplies an override. @default the app feel */
  motion?: MotionOverride;
};

/**
 * Shares scroll position between screens and a minimise-on-scroll tab bar.
 * Wrap the navigator, so both the screens and the `tabBar` sit inside it.
 *
 * @example
 * <TabBarScrollProvider>
 *   <Tabs tabBar={(props) => <MinimizingTabBar {...props} />} />
 * </TabBarScrollProvider>
 */
export function TabBarScrollProvider({
  children,
  threshold = DEFAULT_THRESHOLD,
  motion,
}: TabBarScrollProviderProps) {
  const progress = useSharedValue(0);
  const tracking = useSharedValue<MinimizeState>({ lastY: 0, travel: 0, minimized: false });
  const hiding = useRef(0);
  const countHiding = useCallback(() => {
    hiding.current += 1;
    return () => {
      hiding.current -= 1;
    };
  }, []);
  return (
    <TabBarScrollContext.Provider
      value={{ progress, tracking, threshold, motion, hiding, countHiding }}
    >
      {children}
    </TabBarScrollContext.Provider>
  );
}

/** Falls back to a local, never-minimised value outside a provider, so bars still render. */
function useTabBarScrollValue(): Omit<TabBarScrollValue, 'hiding' | 'countHiding'> {
  const context = useContext(TabBarScrollContext);
  const progress = useSharedValue(0);
  const tracking = useSharedValue<MinimizeState>({ lastY: 0, travel: 0, minimized: false });
  return context ?? { progress, tracking, threshold: DEFAULT_THRESHOLD };
}

/**
 * The minimise progress for a bar to animate from: 0 expanded, 1 minimised.
 * Reduce Motion makes the change instant.
 */
export function useTabBarMinimizeProgress(override?: MotionOverride): SharedValue<number> {
  const { progress, motion } = useTabBarScrollValue();
  const { spring } = useMotion('layout', override ?? motion);
  return useDerivedValue(() => withSpring(progress.get(), spring));
}

/** What one screen's scroll handler remembers between events. */
type ScreenScroll = {
  /** Where the screen was at its last event, in points. */
  place?: number;
};

/** The parts of a scroll event the handler reads. */
type ScrollSizes = {
  contentSize?: { height: number };
  layoutMeasurement?: { height: number };
};

/** The offset at the end of the content. */
function endOfContent(event: ScrollSizes): number {
  'worklet';
  // Some list wrappers forward partial events; without sizes there is no bottom edge to hold.
  return event.contentSize && event.layoutMeasurement
    ? event.contentSize.height - event.layoutMeasurement.height
    : Number.POSITIVE_INFINITY;
}

/**
 * A scroll handler for a screen's `Animated.ScrollView` or `Animated.FlatList`
 * that drives the bar's minimise progress on the UI thread. Call it once in each
 * screen: every handler remembers where its own screen is, so opening a tab that
 * is already scrolled leaves the bar as it was.
 *
 * @example
 * const onScroll = useTabBarScrollHandler();
 * <Animated.ScrollView onScroll={onScroll} scrollEventThrottle={16} />
 */
export function useTabBarScrollHandler() {
  const { progress, tracking, threshold } = useTabBarScrollValue();
  return useAnimatedScrollHandler<ScreenScroll>({
    onBeginDrag: (event, screen) => {
      const next = beginScreenDrag(
        tracking.get(),
        screen.place,
        event.contentOffset.y,
        endOfContent(event),
      );
      screen.place = next.lastY;
      tracking.set(next);
    },
    onScroll: (event, screen?: ScreenScroll) => {
      // get() and set() rather than .value, so the React Compiler can reason about the hook.
      const previous = tracking.get();
      const maxY = endOfContent(event);
      const y = event.contentOffset.y;
      // A caller that passes no memory of its own measures from the last event of any screen.
      const next = screen
        ? nextScreenMinimizeState(previous, screen.place, y, threshold, maxY)
        : nextMinimizeState(previous, y, threshold, maxY);
      if (screen) screen.place = next.lastY;
      if (next.minimized !== previous.minimized) {
        progress.set(next.minimized ? 1 : 0);
      }
      tracking.set(next);
    },
  });
}

/**
 * The state after the bar is opened or closed from code. The offset stays where it is and the
 * travel starts again, so the next scroll measures from here: the bar changes again only after
 * another `threshold` of scrolling one way, and it still opens at the top of the content.
 */
export function forceMinimizeState(state: MinimizeState, minimized: boolean): MinimizeState {
  'worklet';
  return { lastY: state.lastY, travel: 0, minimized };
}

/** Opens or closes a collapsing bar from code. */
export type TabBarMinimizeControl = {
  /** Opens the bar, as scrolling up does. */
  expand: () => void;
  /** Collapses the bar, as scrolling down does. */
  minimize: () => void;
};

const NO_CONTROL: TabBarMinimizeControl = { expand: () => {}, minimize: () => {} };

/**
 * Opens or closes the bar from the JavaScript thread, for example to bring it back when something
 * lands in a tab. The change runs on the UI thread in step with scrolling, with the bar's own
 * spring, and the next scroll measures from it, so the bar doesn't snap back. Outside a
 * `TabBarScrollProvider` both functions do nothing.
 *
 * @example
 * const { expand } = useTabBarMinimizeControl();
 * <Button onPress={() => { addToBag(product); expand(); }}>Add to bag</Button>
 */
export function useTabBarMinimizeControl(): TabBarMinimizeControl {
  const context = useContext(TabBarScrollContext);
  const progress = context?.progress;
  const tracking = context?.tracking;
  return useMemo(() => {
    if (!progress || !tracking) return NO_CONTROL;
    const force = (minimized: boolean) =>
      // On the UI thread, so a scroll event can't land between the read and the write.
      scheduleOnUI(() => {
        'worklet';
        tracking.set(forceMinimizeState(tracking.get(), minimized));
        const target = minimized ? 1 : 0;
        if (progress.get() !== target) progress.set(target);
      });
    return { expand: () => force(false), minimize: () => force(true) };
  }, [progress, tracking]);
}

/**
 * Opens a bar that hid on scroll when another tab opens, however it opened: a press, code, a link
 * or Android's back button. The new screen may be too short to scroll, and then nothing else would
 * bring the bar back. `useTabBar` and `TabTransition` call it with the open tab's route name.
 *
 * It does nothing on the first render, while no bar is in the `'hide'` mode, when the bar is open
 * already, and outside a `TabBarScrollProvider`.
 */
export function useOpenHiddenTabBar(tab: string | undefined): void {
  const context = useContext(TabBarScrollContext);
  const last = useRef(tab);
  useEffect(() => {
    if (last.current === tab) return;
    last.current = tab;
    if (!context || context.hiding.current === 0) return;
    const { progress, tracking } = context;
    scheduleOnUI(() => {
      'worklet';
      const state = tracking.get();
      if (!state.minimized) return;
      tracking.set(forceMinimizeState(state, false));
      progress.set(0);
    });
  }, [tab, context]);
}

/**
 * How a bar answers scrolling: `false` ignores it, `'hide'` slides the whole bar down out of view,
 * and `'fold'` changes the bar into its own collapsed form.
 *
 * A hidden bar comes back when the user scrolls up, at the top of the content and when another tab
 * opens. A screen pushed inside the same tab leaves it as it was, so give `false` in an app whose
 * pushed screens can be too short to scroll. A folded bar can still be tapped, so opening another
 * tab leaves it folded.
 */
export type TabBarMinimizeMode = false | 'hide' | 'fold';

/** What `useTabBarMinimize` returns. */
export type TabBarMinimize = {
  /**
   * The mode in effect. Every mode reads as `false` while a screen reader is running: a bar moved
   * off screen can't be reached by swiping, and a folded bar clips tabs the reader still focuses
   * and opens on a double tap instead of selecting, so the bar stays in place, open, with every
   * tab where the reader expects it.
   */
  mode: TabBarMinimizeMode;
  /** 0 open, 1 collapsed, sprung on the UI thread. Stays 0 while `mode` is `false`. */
  progress: SharedValue<number>;
};

/** Whether a screen reader is running, kept current as it starts and stops. */
export function useScreenReaderRunning(): boolean {
  const [running, setRunning] = useState(false);
  useEffect(() => {
    let alive = true;
    void AccessibilityInfo.isScreenReaderEnabled()
      .then((value) => {
        if (alive) setRunning(value);
      })
      .catch(() => {
        // Unknown: assume one runs, so the bar never hides from it.
        if (alive) setRunning(true);
      });
    const subscription = AccessibilityInfo.addEventListener('screenReaderChanged', setRunning);
    return () => {
      alive = false;
      subscription.remove();
    };
  }, []);
  return running;
}

/**
 * The collapse a bar draws for its `minimizeOnScroll` mode, so a bar writes one code path: it
 * reads `progress` (0 open, 1 collapsed) whatever the mode, and the value stays 0 when the mode
 * is `false`. The spring is `useTabBarMinimizeProgress`'s, and Reduce Motion makes the change
 * instant. Every tab stays mounted and in the accessibility tree in every mode.
 *
 * @example
 * const { mode, progress } = useTabBarMinimize(minimizeOnScroll, motion);
 * const capsule = useAnimatedStyle(() => ({
 *   width: mode === 'fold' ? interpolate(progress.get(), [0, 1], [OPEN_WIDTH, FOLDED_WIDTH]) : OPEN_WIDTH,
 * }));
 */
export function useTabBarMinimize(
  mode: TabBarMinimizeMode,
  override?: MotionOverride,
): TabBarMinimize {
  const sprung = useTabBarMinimizeProgress(override);
  const still = useSharedValue(0);
  const screenReader = useScreenReaderRunning();
  const countHiding = useContext(TabBarScrollContext)?.countHiding;
  // In a layout effect, so a bar that starts to hide as a tab opens is counted before
  // `useOpenHiddenTabBar` looks.
  useLayoutEffect(() => (mode === 'hide' ? countHiding?.() : undefined), [mode, countHiding]);
  // No bar collapses under a screen reader, folded or hidden (see `TabBarMinimize.mode`).
  const effective = mode !== false && screenReader ? false : mode;
  return useMemo(
    () => ({ mode: effective, progress: effective === false ? still : sprung }),
    [effective, still, sprung],
  );
}

/**
 * How far down a hiding bar sits for a collapse progress: `progress` times `distance`. The
 * progress is held between 0 and 1, so a spring that overshoots never lifts the bar above its
 * place or carries it past `distance`.
 */
export function tabBarHideOffset(progress: number, distance: number): number {
  'worklet';
  if (!(distance > 0)) return 0;
  const held = progress > 1 ? 1 : progress > 0 ? progress : 0;
  return held * distance;
}

/**
 * The animated style a bar spreads on its root for the `'hide'` mode: a downward translation and
 * nothing else, 0 in every other mode. The bar stays mounted and its tabs stay in the
 * accessibility tree. Scrolling up, the top of the content, opening another tab or
 * `useTabBarMinimizeControl().expand()` brings it back; a screen pushed inside the same tab doesn't.
 * While a screen reader runs it doesn't collapse at all (see `TabBarMinimize.mode`).
 *
 * @param minimize What `useTabBarMinimize` returned.
 * @param distance Points the bar travels to leave the screen: for a floating bar,
 * `floatingTabBarHeight(insets.bottom, barHeight)` plus any shadow below it.
 * @example
 * const minimize = useTabBarMinimize(minimizeOnScroll, motion);
 * const hideStyle = useTabBarHideStyle(minimize, floatingTabBarHeight(insets.bottom, BAR_HEIGHT));
 * return <Animated.View style={hideStyle}>{tabs}</Animated.View>;
 */
export function useTabBarHideStyle(
  minimize: TabBarMinimize,
  distance: number,
): ReturnType<typeof useAnimatedStyle> {
  const { mode, progress } = minimize;
  const hiding = mode === 'hide';
  return useAnimatedStyle(() => ({
    transform: [{ translateY: hiding ? tabBarHideOffset(progress.get(), distance) : 0 }],
  }));
}
