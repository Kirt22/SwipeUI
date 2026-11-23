// swipeui:button-group@2.2.2
import { useCallback, useEffect, useMemo, useRef } from 'react';
import { Gesture } from 'react-native-gesture-handler';
import { useAnimatedStyle, useSharedValue, withSpring, withTiming } from 'react-native-reanimated';
import type { SharedValue } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import { useMotion } from '@/components/swipeui/lib/motion';
import type { MotionOverride } from '@/components/swipeui/lib/motion';

/** A segment's frame inside the group, in points, from its layout. */
export type SegmentFrame = { x: number; y: number; width: number; height: number };

/** The highlight's resting strength; pressing deepens it to full. */
const REST_DEPTH = 0.65;
/** The scale a highlight grows from when it first appears, so it lands in place. */
const APPEAR_SCALE = 0.94;

export type ButtonGroupMotionOptions = {
  /** Segment frames, in order. */
  frames: readonly SegmentFrame[];
  /** Segments that can't be chosen (disabled or display-only). */
  blocked: readonly boolean[];
  /** The selected segment in a selection group, or -1. */
  selected: number;
  /** Whether segments stay selected (a tab list) rather than run as actions. */
  selectionMode: boolean;
  /** Stack direction. */
  vertical: boolean;
  /** Slide a finger across to choose. */
  slide: boolean;
  /** Draw the shared highlight at all. */
  highlight: boolean;
  /** Called when a slide ends over a segment. */
  onCommit: (index: number) => void;
  /** Called when a slide moves onto another segment. */
  onCross: (index: number) => void;
  /** Called when a slide ends, committed or not. */
  onSlideEnd: () => void;
  /** Local motion override. */
  motion?: MotionOverride;
  /** Gesture test identifier. */
  testID?: string;
};

/** The animated values the highlight view reads. */
export type ButtonGroupHighlightValues = {
  x: SharedValue<number>;
  y: SharedValue<number>;
  width: SharedValue<number>;
  height: SharedValue<number>;
  visible: SharedValue<number>;
  grow: SharedValue<number>;
  depth: SharedValue<number>;
};

/**
 * The shared highlight and slide-to-choose gesture. One highlight glides between segment frames
 * on the select spring (frames are physical, so it lives in a left-to-right overlay); it appears
 * in place (growing from 94%) instead of sliding in, deepens while pressed, and in an action group
 * fades out once the finger lifts. A tap never moves it back: only a real slide finishing reaches
 * the slide's end handling. Reduce Motion moves it without travel.
 */
export function useButtonGroupMotion({
  frames,
  blocked,
  selected,
  selectionMode,
  vertical,
  slide,
  highlight,
  onCommit,
  onCross,
  onSlideEnd,
  motion: override,
  testID,
}: ButtonGroupMotionOptions) {
  const select = useMotion('select', override);
  // Two copies of the frames. On a device a shared value written from JavaScript only reaches the
  // UI thread later, so reading it back right away returns the old frames (no highlight on first
  // layout; an icon-only width after a label expands). JavaScript callers use the React copy;
  // the slide gesture, which runs on the UI thread, uses the shared copy.
  const latest = useRef(frames);
  const shared = useSharedValue<readonly SegmentFrame[]>(frames);
  const locked = useSharedValue<readonly boolean[]>(blocked);
  useEffect(() => {
    latest.current = frames;
    shared.set(frames);
    locked.set(blocked);
  }, [blocked, frames, locked, shared]);
  const x = useSharedValue(0);
  const y = useSharedValue(0);
  const width = useSharedValue(0);
  const height = useSharedValue(0);
  const visible = useSharedValue(0);
  const grow = useSharedValue(1);
  const depth = useSharedValue(0);
  const active = useSharedValue(-1);
  const dragging = useSharedValue(false);
  const committed = useSharedValue(-1);

  /** Puts the highlight on a frame: in place (growing) when hidden, gliding when shown. */
  const place = useCallback(
    (frame: SegmentFrame | undefined, index: number) => {
      'worklet';
      if (!frame || !highlight) return;
      if (visible.get() < 0.05 || select.reduced) {
        x.set(frame.x);
        y.set(frame.y);
        width.set(frame.width);
        height.set(frame.height);
        grow.set(select.reduced ? 1 : APPEAR_SCALE);
        grow.set(withSpring(1, select.spring));
      } else {
        x.set(withSpring(frame.x, select.spring));
        y.set(withSpring(frame.y, select.spring));
        width.set(withSpring(frame.width, select.spring));
        height.set(withSpring(frame.height, select.spring));
      }
      visible.set(withTiming(1, select.fade));
      active.set(index);
    },
    [active, grow, height, highlight, select, visible, width, x, y],
  );

  /** Settles on a segment's frame, or fades out when there is no selection (an action group). */
  const settle = useCallback(
    (frame: SegmentFrame | undefined, index: number) => {
      'worklet';
      depth.set(withTiming(0, select.exit));
      if (index >= 0) place(frame, index);
      else {
        visible.set(withTiming(0, select.exit));
        active.set(-1);
      }
    },
    [active, depth, place, select, visible],
  );

  /** JavaScript: settles on the selected segment, from the frames React just laid out. */
  const rest = useCallback((index: number) => settle(latest.current[index], index), [settle]);

  /** JavaScript: lights the touched segment. */
  const pressIn = useCallback(
    (index: number) => {
      place(latest.current[index], index);
      depth.set(withTiming(1, select.fade));
    },
    [depth, place, select],
  );

  /** JavaScript: re-aims the highlight at the segment it is on after frames change. */
  const follow = useCallback(() => {
    const index = active.get();
    if (index >= 0) place(latest.current[index], index);
  }, [active, place]);

  const indexAt = useCallback(
    (px: number, py: number) => {
      'worklet';
      const list = shared.get();
      for (let i = 0; i < list.length; i += 1) {
        const frame = list[i];
        if (!frame) continue;
        const hit = vertical
          ? py >= frame.y && py < frame.y + frame.height
          : px >= frame.x && px < frame.x + frame.width;
        if (hit) return locked.get()[i] ? -1 : i;
      }
      return -1;
    },
    [locked, shared, vertical],
  );

  const gesture = useMemo(() => {
    const pan = Gesture.Pan()
      .enabled(slide && frames.length > 1)
      .withTestId(testID ? `${testID}-pan` : 'button-group-pan')
      .onStart(() => {
        dragging.set(true);
        committed.set(-1);
      })
      .onUpdate((event) => {
        const index = indexAt(event.x, event.y);
        if (index < 0 || index === active.get()) return;
        place(shared.get()[index], index);
        depth.set(withTiming(1, select.fade));
        scheduleOnRN(onCross, index);
      })
      .onEnd((event, success) => {
        const index = indexAt(event.x, event.y);
        if (!success || index < 0) return;
        committed.set(index);
        scheduleOnRN(onCommit, index);
      })
      .onFinalize(() => {
        // A tap also finalizes the pan without activating it; the press handlers own that case.
        if (!dragging.get()) return;
        dragging.set(false);
        scheduleOnRN(onSlideEnd);
        const landed = committed.get();
        if (selectionMode && landed >= 0) {
          // Stay on the new choice; the selection catches up on the next render.
          depth.set(withTiming(0, select.exit));
          place(shared.get()[landed], landed);
        } else settle(shared.get()[selected], selected);
      });
    return vertical
      ? pan.activeOffsetY([-6, 6]).failOffsetX([-12, 12])
      : pan.activeOffsetX([-6, 6]).failOffsetY([-12, 12]);
  }, [
    active,
    committed,
    depth,
    dragging,
    frames.length,
    indexAt,
    onCommit,
    onCross,
    onSlideEnd,
    place,
    select,
    settle,
    shared,
    selected,
    selectionMode,
    slide,
    testID,
    vertical,
  ]);

  const values: ButtonGroupHighlightValues = { x, y, width, height, visible, grow, depth };
  return { gesture, values, rest, pressIn, follow, active, visible, dragging };
}

/** The highlight's animated style. Call it from the highlight view, so only that view re-renders. */
export function useHighlightStyle({
  x,
  y,
  width,
  height,
  visible,
  grow,
  depth,
}: ButtonGroupHighlightValues) {
  return useAnimatedStyle(() => ({
    opacity: visible.get() * (REST_DEPTH + (1 - REST_DEPTH) * depth.get()),
    width: width.get(),
    height: height.get(),
    transform: [{ translateX: x.get() }, { translateY: y.get() }, { scale: grow.get() }],
  }));
}

/** Fades the hairline between segments `index` and `index + 1` while the highlight touches it. */
export function useDividerStyle(
  index: number,
  active: { get: () => number },
  visible: { get: () => number },
) {
  return useAnimatedStyle(() => {
    const current = active.get();
    const touching = current === index || current === index + 1;
    return { opacity: touching ? 1 - visible.get() : 1 };
  });
}
