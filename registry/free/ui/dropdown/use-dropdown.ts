// swipeui:dropdown@3.1.2
import { useCallback, useEffect, useMemo, useRef } from 'react';
import { I18nManager } from 'react-native';
import { Gesture } from 'react-native-gesture-handler';
import { scheduleOnRN } from 'react-native-worklets';

/** How far (points) a swipe must travel, or how fast (points a second) it must fling, to step. */
export const SWIPE_DISTANCE = 24;
export const SWIPE_VELOCITY = 500;

/**
 * Which way a finished horizontal swipe steps: toward the start edge (left in left-to-right
 * layouts) is the next option, like paging a carousel; toward the end edge is the previous one.
 * Returns 0 when the swipe was too short and too slow.
 */
export function swipeStep(translationX: number, velocityX: number, rtl: boolean): 1 | -1 | 0 {
  'worklet';
  const far = Math.abs(translationX) >= SWIPE_DISTANCE;
  const fast = Math.abs(velocityX) >= SWIPE_VELOCITY;
  if (!far && !fast) return 0;
  const movement = far ? translationX : velocityX;
  const towardStart = rtl ? movement > 0 : movement < 0;
  return towardStart ? 1 : -1;
}

export type SwipeToCycleOptions = {
  /** Whether swiping steps the value. */
  enabled: boolean;
  /** Step to the next (1) or previous (-1) enabled option. */
  onStep: (direction: 1 | -1) => void;
  /** Gesture test identifier. */
  testID?: string;
};

/**
 * A horizontal swipe on the closed trigger. It activates after 12pt sideways and fails after 10pt
 * up or down, so vertical swipes still scroll the screen. The callback reaches the latest props
 * through a ref, so the gesture object (and the native recognizer) never changes mid-touch.
 */
export function useSwipeToCycle({ enabled, onStep, testID }: SwipeToCycleOptions) {
  const latest = useRef(onStep);
  useEffect(() => {
    latest.current = onStep;
  }, [onStep]);
  const step = useCallback((direction: 1 | -1) => latest.current(direction), []);
  const rtl = I18nManager.isRTL;
  /* eslint-disable react-hooks/refs -- the gesture only registers `step`; it reads the latest callback when a swipe ends, never during render (split-button's pattern). */
  return useMemo(
    () =>
      Gesture.Pan()
        .enabled(enabled)
        .activeOffsetX([-12, 12])
        .failOffsetY([-10, 10])
        .withTestId(testID ? `${testID}-swipe` : 'dropdown-swipe')
        .onEnd((event, success) => {
          if (!success) return;
          const direction = swipeStep(event.translationX, event.velocityX, rtl);
          if (direction !== 0) scheduleOnRN(step, direction);
        }),
    [enabled, rtl, step, testID],
  );
  /* eslint-enable react-hooks/refs */
}
