// swipeui:tab-bar-core@1.8.0
// The drag uses Gesture Handler's builder API, which versions 2 and 3 both support.
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { I18nManager, StyleSheet, View } from 'react-native';
import type { LayoutChangeEvent, StyleProp, ViewStyle } from 'react-native';
import { Gesture, GestureDetector, GestureHandlerRootView } from 'react-native-gesture-handler';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import type { SharedValue, WithSpringConfig } from 'react-native-reanimated';
import { scheduleOnRN, scheduleOnUI } from 'react-native-worklets';
import { useHaptics } from '@/components/swipeui/hooks/use-haptics';
import { useMotion } from '@/components/swipeui/lib/motion';
import type { MotionOverride } from '@/components/swipeui/lib/motion';
import {
  TAB_BAR_SLIDE,
  equalCentres,
  scrubPosition,
  settleTarget,
  slideSpeed,
} from '@/components/swipeui/tab-bar/tab-bar-slide-geometry';
import type { TabBarSlideTrim } from '@/components/swipeui/tab-bar/tab-bar-slide-geometry';
import type { TabBarItem } from '@/components/swipeui/tab-bar/use-tab-bar';

export type { TabBarSlideTrim } from '@/components/swipeui/tab-bar/tab-bar-slide-geometry';

/**
 * How the marker keeps up with a finger: the selection's own spring at this share of its duration,
 * with no bounce. It never jumps to the finger, and it is never far behind it.
 */
const KEEP_UP = { pace: 0.4, ratio: 1 } as const;
/** How long a tab that was taken may be on its way before the bar goes home, in milliseconds. */
const ARRIVAL = 1000;
/** No tab is lit yet. */
const NO_TAB = -1;

export type UseTabBarSlideOptions = {
  /** The tabs from `useTabBar`. The one a slide ends on is selected with its `onSelect`, once. */
  items: TabBarItem[];
  /** The open tab, from `useTabBar`. */
  activeIndex: number;
  /**
   * Lets a finger slide along the bar. `false` renders no gesture and no extra view. For good only:
   * switching it remounts the tabs, so use `paused` for a while.
   * @default true
   */
  scrub?: boolean;
  /**
   * Stops the slide and keeps the area mounted: while a button of the bar works, or while the bar
   * is hidden and you render `gesture` yourself. A finger that is sliding lets go, and the bar goes
   * home.
   * @default false
   */
  paused?: boolean;
  /**
   * Each tab's centre in tab order, in points from the area's physical left edge, so they run down
   * in a right-to-left layout. Give the places the tabs rest in. A slide keeps the ones it started
   * with. Left out, the tabs measured with `onTabLayout` are used, else equal shares of the area's
   * width, mirrored for you.
   */
  centres?: readonly number[];
  /**
   * For a bar that narrows inside a box of a fixed size: how far inside that box it is drawn right
   * now, from each edge (`slideTrim` turns a frame into one). The area takes touches only there,
   * and the tabs keep their places in the full box.
   */
  trim?: SharedValue<TabBarSlideTrim>;
  /**
   * A worklet asked as the finger goes down, with its place from the area's left edge. `true`
   * leaves that touch to whatever is under it: a folded bar, or a button between the tabs. Keep it
   * stable with `useCallback`.
   */
  ignores?: (x: number) => boolean;
  /**
   * The bar's marker as a fractional tab. A slide moves it with the finger and springs it to the
   * tab it ends on.
   */
  position?: SharedValue<number>;
  /**
   * A worklet for a bar with more to move than `position`: the finger's place among the tabs, on
   * every move. Keep it stable with `useCallback`.
   */
  onMove?: (at: number) => void;
  /**
   * A worklet for the end of a slide: the tab the bar goes to and the finger's speed in tabs a
   * second (0 when it goes home). It runs after `position` was set, so it may give that a spring of
   * its own. A spring put over a running one keeps its speed; use `velocity` for a value that
   * wasn't moving with the finger. Keep it stable with `useCallback`.
   */
  onSettle?: (index: number, velocity: number) => void;
  /**
   * Plays a selection tick for each tab the finger crosses into.
   * @default true
   */
  haptics?: boolean;
  /** Local motion feel or spring override. @default the app feel */
  motion?: MotionOverride;
  /**
   * The gesture's test ID, for Gesture Handler's `getByGestureTestId`. The area's is
   * `<testID>-area`, and the part of it a `trim` leaves is `<testID>-drawn`.
   */
  testID?: string;
};

export type TabBarSlide = {
  /** The tab to draw as chosen: the one under the finger, then the one it let go on, else the open one. */
  index: number;
  /**
   * The items to draw from: `isFocused` follows `index`, and `accessibility` still tells the open
   * tab. It is the very array you gave when nothing differs.
   */
  items: TabBarItem[];
  /**
   * The tab the bar rests on. It keeps still while a finger slides, whatever opens meanwhile, and
   * moves once when the finger lets go on another tab or a tab is pressed. Send the marker home to
   * it, and play a landing tap or a flourish in an effect on it.
   */
  landed: number;
  /** True while a finger slides. */
  sliding: boolean;
  /**
   * The gesture itself, for a bar that already renders a `GestureDetector` round its tabs: use it
   * there and leave the area out. Give `centres` or use `onTabLayout`, as nothing measures the bar.
   */
  gesture: ReturnType<typeof Gesture.Pan>;
  /**
   * For tabs whose places you don't know. Give it to each tab's `onLayout`, measured from the
   * area's left edge: `onLayout={slide.onTabLayout(item.index)}` on a `TabBarTab`.
   */
  onTabLayout: (index: number) => (x: number, width: number) => void;
  /** What `TabBarSlideArea` needs. Not for a bar to read. */
  area: {
    on: boolean;
    trim: SharedValue<TabBarSlideTrim> | undefined;
    testID: string | undefined;
    onMeasure: (event: LayoutChangeEvent) => void;
    letGo: () => void;
  };
};

/** What the finger, or the last release, says over the navigator's selection. */
type Held = {
  /** The tab under a sliding finger, and the one the bar rested on when the slide began. */
  under: { tab: number; from: number } | null;
  /** The tab a finger let go on, until it is the open one, and the tab that was open then. */
  picked: { index: number; from: number } | null;
  /** Counts the slides that opened nothing, so the marker goes home after each one. */
  returns: number;
};
const NOTHING_HELD: Held = { under: null, picked: null, returns: 0 };

/** Everything that moves with the finger, and how. */
type Marker = Pick<UseTabBarSlideOptions, 'position' | 'onMove' | 'onSettle'> & {
  /** Home, or on to the tab the finger let go on. */
  spring: WithSpringConfig;
  /** After the finger. */
  follow: WithSpringConfig;
  /** Reduce Motion: straight there. */
  reduced: boolean;
};

/** Sends everything that moves with the finger to a tab. */
function settle(index: number, velocity: number, marker: Marker) {
  'worklet';
  // The new spring takes over the speed the marker has, which is the finger's.
  marker.position?.set(marker.reduced ? index : withSpring(index, marker.spring));
  marker.onSettle?.(index, velocity);
}

/** The items with only the tab at `index` focused: unchanged ones, and an unchanged list, as they were. */
function focusOn(items: TabBarItem[], index: number): TabBarItem[] {
  if (items.every((item, at) => item.isFocused === (at === index))) return items;
  return items.map((item, at) =>
    item.isFocused === (at === index) ? item : { ...item, isFocused: at === index },
  );
}

/**
 * Lets a finger slide along a tab bar: the bar answers under it, with a tick for each tab it
 * crosses, and the tab it lets go on is selected, once. Render the tabs in `TabBarSlideArea`.
 *
 * - A bar whose marker is a fractional tab gives its `position`, and the marker goes with the
 *   finger on the UI thread. A bar that draws one chosen tab draws `index` or `items`.
 * - A slide starts after a few points sideways and gives way to anything vertical, so taps, scrolls
 *   and the system's home swipe stay as they are. A quick flick carries a little further, and past
 *   either end the marker gives like a rubber band.
 * - Let go on the open tab, or cancelled by the system, it selects nothing and the bar goes home.
 *   So it does at once when a listener prevents the press, and after a second when a tab that was
 *   taken never opens.
 * - Screen readers hear the open tab all along, and press tabs as before. Reduce Motion moves the
 *   marker straight to the finger and settles it at once.
 *
 * @example
 * // A marker that is a fractional tab.
 * const position = useSharedValue(activeIndex);
 * const slide = useTabBarSlide({ items, activeIndex, scrub, position, motion });
 * useEffect(() => {
 *   position.set(withSpring(slide.landed, spring));
 * }, [slide.landed, position, spring]);
 * return (
 *   <TabBarSlideArea slide={slide}>
 *     <View className="flex-row">{slide.items.map(renderTab)}</View>
 *   </TabBarSlideArea>
 * );
 *
 * @example
 * // A button between the tabs, and a bar that opens on a press while it is folded.
 * const ignores = useCallback(
 *   (x: number) => {
 *     'worklet';
 *     return progress.get() > 0.5 || Math.abs(x - middle) < BUTTON / 2;
 *   },
 *   [progress, middle],
 * );
 */
export function useTabBarSlide({
  items,
  activeIndex,
  scrub = true,
  paused = false,
  centres,
  trim,
  ignores,
  position,
  onMove,
  onSettle,
  haptics = true,
  motion: override,
  testID,
}: UseTabBarSlideOptions): TabBarSlide {
  const { spring, reduced } = useMotion('select', override);
  const feedback = useHaptics(haptics);
  const count = items.length;
  const live = scrub && !paused && count > 1;

  const [held, setHeld] = useState(NOTHING_HELD);
  // A pick stands in for the selection only until the selection moves, wherever it moves to, and
  // never again after that. A finger counts only while the bar can be slid.
  const picked = held.picked?.from === activeIndex ? held.picked : null;
  const under = live ? held.under : null;
  if (picked !== held.picked || under !== held.under) setHeld({ ...held, under, picked });
  const inBar = (index: number) => Math.max(0, Math.min(index, count - 1));
  /** The tab the bar rests on, or would without the finger. */
  const home = inBar(picked ? picked.index : activeIndex);
  const index = under ? inBar(under.tab) : home;
  // A tab that opens by itself during a slide is told when the finger lifts, so no bar glides away
  // from under it.
  const landed = under ? inBar(under.from) : home;

  /** A finger is sliding. */
  const down = useSharedValue(false);
  /** The tab under it, so each crossing is told once. */
  const zone = useSharedValue(NO_TAB);
  /** Its place among the tabs, rubber band included. */
  const finger = useSharedValue(home);
  /** The tab the marker was last sent to: where the bar rests, or where the last slide ended. */
  const rest = useSharedValue(home);
  /** The tabs' centres, and the ones the slide under way started with. */
  const centresNow = useSharedValue<readonly number[]>([]);
  const centresHeld = useSharedValue<readonly number[]>([]);

  const marker = useMemo<Marker>(
    () => ({
      position,
      onMove,
      onSettle,
      reduced,
      spring,
      follow: {
        ...spring,
        duration: spring.duration * KEEP_UP.pace,
        dampingRatio: KEEP_UP.ratio,
      },
    }),
    [position, onMove, onSettle, reduced, spring],
  );

  // Written in the commit, so a callback or a timer that runs before the effects never reads the
  // selection of the render before.
  const latest = useRef({ items, activeIndex, picked, home, centres, feedback, marker });
  useLayoutEffect(() => {
    latest.current = { items, activeIndex, picked, home, centres, feedback, marker };
  });
  // The bar rests on another tab, or the tab a slide ended on didn't open. A bar glides to a new tab
  // in its own way, so only the second moves the marker here. The render decides it, not the release
  // or the timer: a tab that opens in that same moment is where the marker stays.
  const returned = useRef(0);
  useLayoutEffect(() => {
    const nothingOpened = held.returns !== returned.current;
    returned.current = held.returns;
    const { marker: now } = latest.current;
    scheduleOnUI(() => {
      'worklet';
      rest.set(home);
      if (nothingOpened && !down.get()) settle(home, 0, now);
    });
  }, [home, held.returns, down, rest]);

  // ---- The tabs' centres ----------------------------------------------------------------------
  const areaWidth = useRef(0);
  const measured = useRef<(number | undefined)[]>([]);
  const known = useRef<readonly number[]>([]);
  const place = useCallback(() => {
    const { items: tabs, centres: given } = latest.current;
    const own = tabs.map((_, tab) => measured.current[tab]);
    const shared =
      areaWidth.current > 0 ? equalCentres(areaWidth.current, tabs.length, I18nManager.isRTL) : [];
    const next = given ?? (own.every((centre) => centre !== undefined) ? own : shared);
    const same =
      next.length === known.current.length && next.every((x, tab) => x === known.current[tab]);
    if (same) return;
    known.current = [...next];
    centresNow.set([...next]);
  }, [centresNow]);
  useLayoutEffect(place);
  const onMeasure = useCallback(
    (event: LayoutChangeEvent) => {
      areaWidth.current = event.nativeEvent.layout.width;
      place();
    },
    [place],
  );
  const onTabLayout = useCallback(
    (tab: number) => (x: number, width: number) => {
      measured.current[tab] = x + width / 2;
      place();
    },
    [place],
  );

  // ---- What the gesture tells JavaScript --------------------------------------------------------
  const arrival = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  // The selection moved, or the bar is gone: nothing is on its way any more.
  useLayoutEffect(() => () => clearTimeout(arrival.current), [activeIndex]);

  const onZone = useCallback((tab: number, tick: boolean) => {
    const { feedback: haptic, home: from } = latest.current;
    if (tick) haptic.selection();
    setHeld((now) => ({ ...now, under: { tab, from: now.under?.from ?? from } }));
  }, []);
  const onCancel = useCallback(() => {
    setHeld((now) => (now.under ? { ...now, under: null } : now));
  }, []);
  const onRelease = useCallback((tab: number, ticked: boolean) => {
    const { items: tabs, activeIndex: from, picked: earlier, feedback: haptic } = latest.current;
    const item = tabs[tab];
    // The open tab, and one that is on its way already, are never selected again.
    const taken = item && !item.isFocused && tab !== earlier?.index && item.onSelect();
    if (!taken) {
      setHeld((now) => ({ ...now, under: null, returns: now.returns + 1 }));
      return;
    }
    if (!ticked) haptic.selection();
    setHeld((now) => ({ ...now, under: null, picked: { index: tab, from } }));
    clearTimeout(arrival.current);
    arrival.current = setTimeout(() => {
      setHeld((now) => ({ ...now, picked: null, returns: now.returns + 1 }));
    }, ARRIVAL);
  }, []);
  /** Ends a slide the gesture may never end: the bar was paused, or its area is gone. */
  const letGo = useCallback(() => {
    const { marker: now } = latest.current;
    scheduleOnUI(() => {
      'worklet';
      if (!down.get()) return;
      down.set(false);
      settle(rest.get(), 0, now);
      scheduleOnRN(onCancel);
    });
  }, [down, rest, onCancel]);
  useEffect(() => {
    if (!live) letGo();
  }, [live, letGo]);

  // ---- The gesture ------------------------------------------------------------------------------
  /* eslint-disable react-hooks/refs -- onZone, onRelease and onCancel read their refs only after a worklet schedules them on JS. */
  const gesture = useMemo(() => {
    /** The finger's place along the bar, from its place in the part that is drawn. */
    const alongBar = (x: number) => {
      'worklet';
      return trim ? x + trim.get().left : x;
    };
    const track = (x: number) => {
      'worklet';
      const tabs = centresHeld.get();
      const { band, give } = TAB_BAR_SLIDE;
      const at = scrubPosition(alongBar(x), tabs, band, give).position;
      finger.set(at);
      marker.position?.set(marker.reduced ? at : withSpring(at, marker.follow));
      marker.onMove?.(at);
      const now = Math.max(0, Math.min(tabs.length - 1, Math.round(at)));
      const before = zone.get();
      if (now === before) return;
      zone.set(now);
      // Each tab the finger crosses into ticks. The one the bar already rests on doesn't, when the
      // slide starts there.
      scheduleOnRN(onZone, now, before !== NO_TAB || now !== rest.get());
    };
    const pan = Gesture.Pan()
      .enabled(live)
      // Two fingers are read as the point between them on iOS and as the last one on Android.
      .maxPointers(1)
      .activeOffsetX([-TAB_BAR_SLIDE.slop, TAB_BAR_SLIDE.slop])
      .failOffsetY([-TAB_BAR_SLIDE.fail, TAB_BAR_SLIDE.fail])
      .onStart((event) => {
        'worklet';
        // Before the first layout there is nowhere to slide to.
        if (centresNow.get().length < 2) return;
        // Kept for the whole slide: a tab that grows as it is chosen never moves the others' places
        // under a finger that rests between two.
        centresHeld.set(centresNow.get());
        down.set(true);
        zone.set(NO_TAB);
        track(event.x);
      })
      .onUpdate((event) => {
        'worklet';
        if (down.get()) track(event.x);
      })
      .onEnd((event, success) => {
        'worklet';
        if (!down.get()) return;
        down.set(false);
        // The system took the drag away: nothing is selected.
        if (!success) {
          settle(rest.get(), 0, marker);
          scheduleOnRN(onCancel);
          return;
        }
        const tabs = centresHeld.get();
        const at = finger.get();
        const speed = marker.reduced ? 0 : slideSpeed(event.velocityX, at, tabs);
        const { project, reach } = TAB_BAR_SLIDE;
        const target = settleTarget(at, speed, tabs.length, project, reach);
        rest.set(target);
        settle(target, speed, marker);
        scheduleOnRN(onRelease, target, target === zone.get());
      });
    if (testID) pan.withTestId(testID);
    if (ignores)
      pan.onTouchesDown((event, manager) => {
        'worklet';
        // Only the first finger is asked about: failing a slide under way would cancel it.
        const touch = event.allTouches[0];
        if (event.numberOfTouches === 1 && touch && ignores(alongBar(touch.x))) manager.fail();
      });
    return pan;
  }, [
    live,
    marker,
    trim,
    ignores,
    testID,
    down,
    zone,
    finger,
    rest,
    centresNow,
    centresHeld,
    onZone,
    onRelease,
    onCancel,
  ]);
  /* eslint-enable react-hooks/refs */

  return {
    index,
    items: under || picked ? focusOn(items, index) : items,
    landed,
    sliding: !!under,
    gesture,
    onTabLayout,
    area: { on: scrub, trim, testID, onMeasure, letGo },
  };
}

export type TabBarSlideAreaProps = {
  /** What `useTabBarSlide` returned. */
  slide: TabBarSlide;
  /**
   * The area's size and place, as a plain style: for a bar that changes size, fill the animated
   * view round it. Padding and the row belong to a view inside. With a `trim` it is the full box,
   * which fills its parent unless you say otherwise.
   * @default as wide as its parent and as tall as its content
   */
  style?: StyleProp<ViewStyle>;
  /** The bar's surface, its tabs and everything else in the bar that takes a touch. */
  children?: ReactNode;
};

/**
 * The part of a tab bar a finger can slide along. It brings its own gesture root, so an app needs to
 * set nothing up.
 *
 * - **It must never be larger than what the bar draws at that moment.** On Android a gesture root
 *   ignores `pointerEvents` and takes every touch in its box, also where nothing is drawn, so the
 *   screen behind would get none. Put it inside a bar's clip, or give the hook a `trim` when the
 *   bar narrows inside a box of a fixed size.
 * - For the same reason nothing behind it gets a touch. Put everything in the bar that takes one
 *   inside it, or after it: the surface, the tabs, and what opens the bar when it is folded.
 * - Its tabs sit in a column as tall as they are. A row that should fill a taller area takes
 *   `flexGrow: 1`; `flex: 1` has no height of its own there.
 * - With a `trim` it lays its children out left to right, as bars that place their own tabs do.
 * - With `scrub` off it renders its children alone, with no view of its own.
 */
export function TabBarSlideArea({ slide, style, children }: TabBarSlideAreaProps) {
  const { on, trim, testID, onMeasure } = slide.area;
  if (!on) return children;
  const measured = { testID: testID ? `${testID}-area` : undefined, onLayout: onMeasure };
  if (!trim)
    return (
      <SlideTouch slide={slide} style={style} {...measured}>
        {children}
      </SlideTouch>
    );
  return (
    <TrimmedArea slide={slide} trim={trim} style={style} {...measured}>
      {children}
    </TrimmedArea>
  );
}

type SlideViewProps = TabBarSlideAreaProps & {
  testID?: string;
  onLayout?: (event: LayoutChangeEvent) => void;
};

/** The gesture under a root of its own, on a view as large as the root. */
function SlideTouch({ slide, style, testID, onLayout, children }: SlideViewProps) {
  const { letGo } = slide.area;
  // A bar that hides under a sliding finger takes the gesture with it, and its end never comes.
  useEffect(() => letGo, [letGo]);
  return (
    // An array, so the root never falls back to its own `flex: 1`.
    <GestureHandlerRootView style={[style]}>
      <GestureDetector gesture={slide.gesture}>
        <View testID={testID} onLayout={onLayout} style={styles.fill}>
          {children}
        </View>
      </GestureDetector>
    </GestureHandlerRootView>
  );
}

/**
 * The area of a bar that narrows inside a box of a fixed size. A frame takes the box, a view inside
 * it shrinks to what is drawn and holds the gesture, and the children are moved back out by as much,
 * so they stay where they are and only the part that takes touches moves. Both moves are transforms,
 * which the screen never rounds to whole pixels, so they cancel out exactly.
 */
function TrimmedArea({
  slide,
  trim,
  style,
  testID,
  onLayout,
  children,
}: SlideViewProps & { trim: SharedValue<TabBarSlideTrim> }) {
  const drawn = useAnimatedStyle(() => {
    const { left, top, right, bottom } = trim.get();
    return {
      right: left + right,
      bottom: top + bottom,
      transform: [{ translateX: left }, { translateY: top }],
    };
  });
  const box = useAnimatedStyle(() => {
    const { left, top, right, bottom } = trim.get();
    return {
      right: -(left + right),
      bottom: -(top + bottom),
      transform: [{ translateX: -left }, { translateY: -top }],
    };
  });
  return (
    <View
      pointerEvents="box-none"
      testID={testID}
      onLayout={onLayout}
      style={[StyleSheet.absoluteFill, LEFT_TO_RIGHT, style]}
    >
      <Animated.View
        pointerEvents="box-none"
        testID={slide.area.testID ? `${slide.area.testID}-drawn` : undefined}
        style={[styles.at, drawn]}
      >
        <SlideTouch slide={slide} style={StyleSheet.absoluteFill}>
          <Animated.View pointerEvents="box-none" style={[styles.at, box]}>
            {children}
          </Animated.View>
        </SlideTouch>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flexGrow: 1 },
  at: { position: 'absolute', left: 0, top: 0 },
});
/** Outside the sheet, as the browser demos' StyleSheet doesn't know `direction` and says so. */
const LEFT_TO_RIGHT = { direction: 'ltr' } as const;
