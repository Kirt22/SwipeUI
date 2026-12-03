// swipeui:tab-bar-core@1.4.0
// The drag uses Gesture Handler's builder API, which versions 2 and 3 both support.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Gesture } from 'react-native-gesture-handler';
import { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import type { SharedValue } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import { useHaptics } from '@/components/swipeui/hooks/use-haptics';
import { useMotion } from '@/components/swipeui/lib/motion';
import type { MotionOverride } from '@/components/swipeui/lib/motion';

/** Where a tab sits in its row, from its `onLayout`, measured from the row's physical left edge. */
export type TabLayout = { x: number; width: number };

/** The tab whose centre is nearest to `x`, or -1 before any tab has laid out. */
export function tabIndexAt(x: number, layouts: readonly TabLayout[]): number {
  'worklet';
  let nearest = -1;
  let distance = Number.POSITIVE_INFINITY;
  for (let index = 0; index < layouts.length; index += 1) {
    const layout = layouts[index];
    if (!layout) continue;
    const gap = Math.abs(x - (layout.x + layout.width / 2));
    if (gap < distance) {
      distance = gap;
      nearest = index;
    }
  }
  return nearest;
}

/** The indicator's left edge while it follows a finger at `x`, kept inside the row. */
export function followX(x: number, width: number, layouts: readonly TabLayout[]): number {
  'worklet';
  const first = layouts[0];
  const last = layouts[layouts.length - 1];
  if (!first || !last) return 0;
  return Math.min(
    Math.max(x - width / 2, Math.min(first.x, last.x)),
    Math.max(first.x + first.width, last.x + last.width) - width,
  );
}

export type UseTabIndicatorOptions = {
  /** The tabs from `useTabBar`. A drag selects the tab it is released on with `onSelect`, once. */
  items: readonly { onSelect: () => void }[];
  /** The selected tab, from `useTabBar`. */
  activeIndex: number;
  /**
   * Lets a finger drag the indicator across the bar to the next tab. Taps always work.
   * @default true
   */
  scrub?: boolean;
  /**
   * Plays a selection tick for each tab a drag crosses.
   * @default true
   */
  haptics?: boolean;
  /**
   * Glides, instead of snapping, when a tab's measured box changes after the first measure. For bars whose tabs resize with the selection, such as a label that appears on the selected tab.
   * @default false
   */
  glideOnLayout?: boolean;
  /** Track the finger continuously and spring into place. Disable to step between tabs. @default true */
  smoothGlide?: boolean;
  /** Local motion feel or spring override. @default the app feel */
  motion?: MotionOverride;
  /** Called when the indicator lands on a new selection. Pass `useTabBar`'s `onSelectionSettled`. */
  onSettled?: () => void;
  /** The drag gesture's test ID, for Gesture Handler's `getByGestureTestId`. */
  testID?: string;
};

export type TabIndicator = {
  /** Give it to each tab's `onLayout`, as `onLayout={indicator.onTabLayout(item.index)}`. */
  onTabLayout: (index: number) => (x: number, width: number) => void;
  /** Wrap the tab row in `<GestureDetector gesture={indicator.gesture}>`. */
  gesture: ReturnType<typeof Gesture.Pan>;
  /** The indicator's left edge, from the row's physical left edge. */
  x: SharedValue<number>;
  /** The indicator's width. */
  width: SharedValue<number>;
  /** Where the indicator rests: the selected tab's left edge. The distance from `x` tells how far it is travelling. */
  restX: SharedValue<number>;
  /** 0 at rest; springs towards 1 while a finger drags the indicator, for a swell. Stays 0 under Reduce Motion. */
  lift: SharedValue<number>;
  /** True while a finger drags the indicator. */
  dragging: SharedValue<boolean>;
  /** `width` and `translateX`, for an indicator placed at `left: 0` in the row. */
  indicatorStyle: ReturnType<typeof useAnimatedStyle>;
  /** True once every tab is measured. Render the indicator only then, so it never slides in from a corner. */
  ready: boolean;
  /** The tab to draw as selected: the one under a dragging finger, otherwise the active tab. */
  litIndex: number;
};

/**
 * The selection indicator shared by SwipeUI tab bars. It glides to the
 * selected tab and snaps when the layout changes. A sideways drag picks it up:
 * it follows the finger on the UI thread, ticks for each tab it crosses and
 * selects the tab under the finger once, on release. A tap never starts a
 * drag. Reduce Motion removes the glide and the swell; the drag still follows.
 *
 * @example
 * const indicator = useTabIndicator({ items, activeIndex, onSettled: onSelectionSettled });
 * <GestureDetector gesture={indicator.gesture}>
 *   <View className="flex-row">
 *     {indicator.ready ? <Animated.View style={[{ position: 'absolute', left: 0 }, indicator.indicatorStyle]} /> : null}
 *     {items.map((item) => (
 *       <TabBarTab key={item.key} item={item} focused={item.index === indicator.litIndex} onLayout={indicator.onTabLayout(item.index)} />
 *     ))}
 *   </View>
 * </GestureDetector>
 */
export function useTabIndicator({
  items,
  activeIndex,
  scrub = true,
  haptics = true,
  glideOnLayout = false,
  smoothGlide = true,
  motion: override,
  onSettled,
  testID,
}: UseTabIndicatorOptions): TabIndicator {
  const { spring, reduced } = useMotion('select', override);
  const feedback = useHaptics(haptics);
  const count = items.length;
  const [measured, setMeasured] = useState<(TabLayout | undefined)[]>([]);
  const layouts = useMemo(
    () => Array.from({ length: count }, (_, index) => measured[index]),
    [count, measured],
  );
  const known = useMemo(
    () => layouts.filter((layout): layout is TabLayout => layout !== undefined),
    [layouts],
  );
  const ready = count > 0 && known.length === count;
  const x = useSharedValue(0);
  const width = useSharedValue(0);
  const restX = useSharedValue(0);
  const lift = useSharedValue(0);
  const dragging = useSharedValue(false);
  const hover = useSharedValue(activeIndex);
  // The release speed arrives with the release callback: a shared value written on the UI
  // thread can reach JS a frame late on a device.
  const velocity = useRef(0);
  const [hoverIndex, setHoverIndex] = useState<number | null>(null);
  // Bumped on every release, so a drag that lands on the active tab (or a prevented press) settles back.
  const [settle, setSettle] = useState(0);
  const placed = useRef<{ index: number; settle: number; x: number; width: number } | undefined>(
    undefined,
  );
  // Each glide gets a number, so only the latest one reports that it landed.
  const glideId = useRef(0);
  const latest = useRef({ items, activeIndex, feedback, onSettled });
  useEffect(() => {
    latest.current = { items, activeIndex, feedback, onSettled };
  });
  useEffect(
    () => () => {
      glideId.current = -1;
    },
    [],
  );

  const target = layouts[activeIndex];
  const targetX = target?.x;
  const targetWidth = target?.width;
  useEffect(() => {
    if (targetX === undefined || targetWidth === undefined) return;
    const previous = placed.current;
    if (
      previous?.index === activeIndex &&
      previous.settle === settle &&
      previous.x === targetX &&
      previous.width === targetWidth
    )
      return;
    placed.current = { index: activeIndex, settle, x: targetX, width: targetWidth };
    hover.set(activeIndex);
    restX.set(targetX);
    // Glide for a new selection or a release; a first measure or a resize is not movement to show.
    const glide =
      smoothGlide &&
      previous !== undefined &&
      (glideOnLayout || previous.index !== activeIndex || previous.settle !== settle) &&
      !reduced;
    glideId.current += 1;
    if (!glide) {
      x.set(targetX);
      width.set(targetWidth);
      velocity.current = 0;
      latest.current.onSettled?.();
      return;
    }
    const id = glideId.current;
    const finish = () => {
      if (glideId.current === id) latest.current.onSettled?.();
    };
    x.set(
      withSpring(targetX, { ...spring, velocity: velocity.current }, (finished) => {
        'worklet';
        if (finished) scheduleOnRN(finish);
      }),
    );
    width.set(withSpring(targetWidth, spring));
    velocity.current = 0;
  }, [
    targetX,
    targetWidth,
    activeIndex,
    settle,
    glideOnLayout,
    smoothGlide,
    reduced,
    spring,
    hover,
    restX,
    x,
    width,
  ]);

  const onHover = useCallback((index: number) => {
    latest.current.feedback.selection();
    setHoverIndex(index);
  }, []);
  const onCancel = useCallback(() => {
    velocity.current = 0;
    setHoverIndex(null);
    setSettle((value) => value + 1);
  }, []);
  const onRelease = useCallback((index: number, speed: number) => {
    velocity.current = speed;
    setHoverIndex(null);
    const { items: tabs, activeIndex: active } = latest.current;
    const settleBack = () => setSettle((value) => value + 1);
    if (index === active) {
      settleBack();
      return;
    }
    // The drag already ticked for this tab, so select without another.
    tabs[index]?.onSelect();
    // A new selection glides on its own; if a listener prevented it, glide back once it hasn't landed.
    requestAnimationFrame(() => {
      if (glideId.current >= 0 && latest.current.activeIndex !== index) settleBack();
    });
  }, []);

  /* eslint-disable react-hooks/refs -- onHover and onRelease read their refs only after the worklet schedules them on JS. */
  const gesture = useMemo(() => {
    const pan = Gesture.Pan();
    if (testID) pan.withTestId(testID);
    return pan
      .enabled(scrub && ready && known.length > 1)
      .activeOffsetX([-10, 10])
      .failOffsetY([-15, 15])
      .onStart(() => {
        'worklet';
        dragging.set(true);
        if (!reduced) lift.set(withSpring(1, spring));
      })
      .onUpdate((event) => {
        'worklet';
        const index = tabIndexAt(event.x, known);
        const tab = known[index];
        if (!tab) return;
        x.set(smoothGlide ? followX(event.x, tab.width, known) : tab.x);
        if (index !== hover.get()) {
          hover.set(index);
          width.set(reduced || !smoothGlide ? tab.width : withSpring(tab.width, spring));
          scheduleOnRN(onHover, index);
        }
      })
      .onEnd((event, success) => {
        'worklet';
        if (!success) {
          scheduleOnRN(onCancel);
          return;
        }
        const index = tabIndexAt(event.x, known);
        if (index < 0) return;
        scheduleOnRN(onRelease, index, reduced ? 0 : event.velocityX);
      })
      .onFinalize(() => {
        'worklet';
        dragging.set(false);
        lift.set(reduced ? 0 : withSpring(0, spring));
      });
  }, [
    scrub,
    smoothGlide,
    onCancel,
    ready,
    known,
    testID,
    reduced,
    spring,
    dragging,
    lift,
    x,
    width,
    hover,
    onHover,
    onRelease,
  ]);
  /* eslint-enable react-hooks/refs */

  const indicatorStyle = useAnimatedStyle(() => ({
    width: width.get(),
    transform: [{ translateX: x.get() }],
  }));

  const onTabLayout = useCallback(
    (index: number) => (nextX: number, nextWidth: number) =>
      setMeasured((previous) => {
        const current = previous[index];
        if (current?.x === nextX && current.width === nextWidth) return previous;
        const next = [...previous];
        next[index] = { x: nextX, width: nextWidth };
        return next;
      }),
    [],
  );

  return {
    onTabLayout,
    gesture,
    x,
    width,
    restX,
    lift,
    dragging,
    indicatorStyle,
    ready,
    litIndex: hoverIndex ?? activeIndex,
  };
}
