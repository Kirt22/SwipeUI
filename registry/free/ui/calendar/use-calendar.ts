// swipeui:calendar@2.2.0
import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';
import {
  cancelAnimation,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import type { SharedValue } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import { useMotion } from '@/components/swipeui/lib/motion';
import type { MotionOverride } from '@/components/swipeui/lib/motion';
import { startOfDay } from '@/components/swipeui/lib/date-utils';
import { usePressDragRelease } from '@/components/swipeui/lib/selection-core';
import type { PressDragFrame } from '@/components/swipeui/lib/selection-core';
import { nextMidnight } from '@/components/swipeui/ui/calendar-format';

/**
 * Today's local date, refreshed at midnight and whenever the app comes back to the foreground,
 * so a calendar left open overnight or in the background never shows a stale "today".
 */
export function useToday(): Date {
  const [today, setToday] = useState(() => startOfDay(new Date()));
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const refresh = () => {
      const now = new Date();
      setToday((old) => (old.getTime() === startOfDay(now).getTime() ? old : startOfDay(now)));
      clearTimeout(timer);
      timer = setTimeout(refresh, Math.max(1, nextMidnight(now).getTime() - now.getTime()));
    };
    refresh();
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') refresh();
    });
    return () => {
      clearTimeout(timer);
      subscription.remove();
    };
  }, []);
  return today;
}

/** A point in the grid's own coordinates, in points. */
export type GridPoint = { x: number; y: number };

/** The animated values the pulled highlight reads. */
export type DayHighlightValues = {
  headX: SharedValue<number>;
  headY: SharedValue<number>;
  tailX: SharedValue<number>;
  tailY: SharedValue<number>;
  opacity: SharedValue<number>;
};

/**
 * The selected day's highlight. When the selection moves, its leading edge springs to the new
 * day on the toggle spring while its trailing edge follows on the slower overlay spring, so the
 * circle stretches into a capsule, pulls away from the old day and lands on the new one.
 * `onLand` runs when the leading edge arrives (the caller inks the new number then). It appears
 * and disappears in place. Reduce Motion moves it at once.
 */
export function useDayHighlight({
  target,
  motion: override,
  onLand,
}: {
  /** The centre of the highlighted day, or null for none. */
  target: GridPoint | null;
  /** Local motion override. */
  motion?: MotionOverride;
  /** The highlight reached its new day. */
  onLand?: () => void;
}) {
  // The leading edge lands on the quick toggle spring; the trailing edge follows on the slower
  // overlay spring, so the circle visibly stretches from the old day before it lands.
  const lead = useMotion('toggle', override);
  const trail = useMotion('overlay', override);
  const headX = useSharedValue(target?.x ?? 0);
  const headY = useSharedValue(target?.y ?? 0);
  const tailX = useSharedValue(target?.x ?? 0);
  const tailY = useSharedValue(target?.y ?? 0);
  const opacity = useSharedValue(target ? 1 : 0);
  const shown = useRef(Boolean(target));
  const landRef = useRef(onLand);
  useEffect(() => {
    landRef.current = onLand;
  }, [onLand]);
  const land = useCallback(() => landRef.current?.(), []);
  const x = target?.x;
  const y = target?.y;
  useEffect(() => {
    if (x === undefined || y === undefined) {
      if (shown.current) opacity.set(withTiming(0, lead.exit));
      shown.current = false;
      return;
    }
    const values = [headX, headY, tailX, tailY];
    if (!shown.current || lead.reduced) {
      values.forEach((value) => cancelAnimation(value));
      headX.set(x);
      headY.set(y);
      tailX.set(x);
      tailY.set(y);
      opacity.set(withTiming(1, lead.fade));
      shown.current = true;
      land();
      return;
    }
    headX.set(withSpring(x, lead.spring));
    headY.set(
      withSpring(y, lead.spring, (finished) => {
        if (finished) scheduleOnRN(land);
      }),
    );
    tailX.set(withSpring(x, trail.spring));
    tailY.set(withSpring(y, trail.spring));
  }, [headX, headY, land, lead, opacity, tailX, tailY, trail, x, y]);
  return { headX, headY, tailX, tailY, opacity } satisfies DayHighlightValues;
}

/**
 * The highlight's style: a capsule from the trailing to the leading point, `diameter` thick,
 * which is a circle once both points meet. Place it absolutely at the grid's top-left, in a
 * left-to-right layer (the points are physical).
 */
export function useDayHighlightStyle(values: DayHighlightValues, diameter: number) {
  const { headX, headY, tailX, tailY, opacity } = values;
  return useAnimatedStyle(() => {
    const dx = headX.get() - tailX.get();
    const dy = headY.get() - tailY.get();
    const length = Math.sqrt(dx * dx + dy * dy);
    const width = length + diameter;
    const cx = (headX.get() + tailX.get()) / 2;
    const cy = (headY.get() + tailY.get()) / 2;
    return {
      opacity: opacity.get(),
      width,
      height: diameter,
      borderRadius: diameter / 2,
      transform: [
        { translateX: cx - width / 2 },
        { translateY: cy - diameter / 2 },
        { rotate: `${length > 0.5 ? Math.atan2(dy, dx) : 0}rad` },
      ],
    };
  });
}

/** Frame index for the strip along the edge that turns to the previous month. */
export const EDGE_PREVIOUS = 100;
/** Frame index for the strip along the edge that turns to the next month. */
export const EDGE_NEXT = 101;

export type DayDragOptions = {
  /** Whether holding and dragging is on. */
  enabled: boolean;
  /** How long the finger rests on a day before dragging starts, in milliseconds (content timing). */
  delay: number;
  /** Turn months while the finger rests against the card's side edges. */
  edgePaging: boolean;
  /** How long between month turns while the finger rests on an edge, in milliseconds (content timing). */
  edgeDelay: number;
  /** The hold started on cell `index` (0–41), or off the grid (-1). */
  onStart: (index: number) => void;
  /** The finger moved onto cell `index`. */
  onMove: (index: number) => void;
  /** The finger lifted (or the touch was cancelled). */
  onEnd: () => void;
  /** Turn the visible month by `delta` (an edge hold). */
  onPage: (delta: number) => void;
  /** Gesture test identifier. */
  testID?: string;
};

/**
 * Hold a day, then drag across the grid: each day under the finger is reported once, and resting
 * against the side edges turns the month (repeatedly, every `edgeDelay`) without lifting, so a
 * range can run into the next month. Built on selection-core's press-drag-release in the grid's
 * own coordinates; the frames are the 42 cells plus two edge strips (`setFrames`).
 */
export function useDayDrag({
  enabled,
  delay,
  edgePaging,
  edgeDelay,
  onStart,
  onMove,
  onEnd,
  onPage,
  testID,
}: DayDragOptions) {
  const latest = useRef({ onStart, onMove, onEnd, onPage, edgePaging, edgeDelay });
  useEffect(() => {
    latest.current = { onStart, onMove, onEnd, onPage, edgePaging, edgeDelay };
  }, [edgeDelay, edgePaging, onEnd, onMove, onPage, onStart]);
  const timer = useRef<ReturnType<typeof setInterval> | undefined>(undefined);
  const stopEdge = useCallback(() => {
    clearInterval(timer.current);
    timer.current = undefined;
  }, []);
  useEffect(() => stopEdge, [stopEdge]);
  const hover = useCallback(
    (index: number) => {
      stopEdge();
      if (index === EDGE_PREVIOUS || index === EDGE_NEXT) {
        if (!latest.current.edgePaging) return;
        const delta = index === EDGE_NEXT ? 1 : -1;
        latest.current.onPage(delta);
        timer.current = setInterval(() => latest.current.onPage(delta), latest.current.edgeDelay);
        return;
      }
      if (index >= 0) latest.current.onMove(index);
    },
    [stopEdge],
  );
  const finish = useCallback(() => {
    stopEdge();
    latest.current.onEnd();
  }, [stopEdge]);
  const hold = usePressDragRelease({
    enabled,
    delay,
    coordinates: 'local',
    onOpen: (index) => latest.current.onStart(index),
    onHover: hover,
    onPick: finish,
    onCancel: finish,
    testID: testID ? `${testID}-day` : undefined,
  });
  return {
    gesture: hold.gesture,
    holding: hold.holding,
    setFrames: hold.setFrames as (frames: readonly PressDragFrame[]) => void,
    resetPress: hold.resetPress,
    wasConsumed: hold.wasConsumed,
  };
}
