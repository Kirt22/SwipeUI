// swipeui:calendar@2.2.0
import { useCallback, useEffect, useMemo, useRef } from 'react';
import { I18nManager } from 'react-native';
import { Gesture } from 'react-native-gesture-handler';
import { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import type { SharedValue } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import { useMotion } from '@/components/swipeui/lib/motion';
import type { MotionOverride } from '@/components/swipeui/lib/motion';

/** How far past the first or last allowed month a drag can stretch, as a share of a page. */
const STRETCH = 0.18;
/** A release past this share of a page (or a fling) turns the page. */
const TURN = 0.22;
/** How much a fling's speed (pages a second) adds to where the release lands. */
const FLING = 0.18;

export type MonthPagerOptions = {
  /** The visible month index (year × 12 + month). */
  index: number;
  /** Report a new visible month index once a page has settled. */
  onIndexChange: (index: number) => void;
  /** Whether a month index can be shown (inside min and max). */
  canShow: (index: number) => boolean;
  /** The page width, in points. */
  width: number;
  /** Swipe between months. @default true */
  swipe?: boolean;
  /** Turn off every gesture and transition. */
  disabled?: boolean;
  /** A page turned by a gesture, a button or an edge hold (one tick each). */
  onTurn?: (delta: number) => void;
  /** A swipe ran into the first or last allowed month. */
  onLimit?: () => void;
  /** Local motion override (select role). */
  motion?: MotionOverride;
  /** Gesture test identifier. */
  testID?: string;
};

/**
 * Months as pages. `position` is a fractional month index on the UI thread, and each page and
 * title is placed from its own month and `position`, so settling on a new month never moves a
 * view (no flash on commit). A sideways drag follows the finger (vertical
 * swipes still scroll), a release turns the page with the select spring, and the ends stretch.
 * Reduce Motion turns pages at once.
 */
export function useMonthPager({
  index,
  onIndexChange,
  canShow,
  width,
  swipe = true,
  disabled = false,
  onTurn,
  onLimit,
  motion: override,
  testID,
}: MonthPagerOptions) {
  const select = useMotion('select', override);
  const position = useSharedValue(index);
  const current = useSharedValue(index);
  const canPrev = useSharedValue(canShow(index - 1));
  const canNext = useSharedValue(canShow(index + 1));
  const pageWidth = useSharedValue(width);
  // JavaScript's own copy of where the pager is heading, so quick taps chain without reading
  // a shared value back (button pitfall 4).
  const heading = useRef(index);
  const committed = useRef(index);
  const latest = useRef({ onIndexChange, onTurn, onLimit, canShow });
  useEffect(() => {
    latest.current = { onIndexChange, onTurn, onLimit, canShow };
  }, [canShow, onIndexChange, onLimit, onTurn]);
  useEffect(() => {
    pageWidth.set(width);
  }, [pageWidth, width]);
  useEffect(() => {
    current.set(index);
    canPrev.set(canShow(index - 1));
    canNext.set(canShow(index + 1));
    if (index !== committed.current) {
      // Changed from outside (a controlled month, Today): glide to a neighbour, jump further.
      const from = committed.current;
      committed.current = index;
      heading.current = index;
      position.set(
        Math.abs(index - from) <= 1 && !select.reduced ? withSpring(index, select.spring) : index,
      );
    }
  }, [canNext, canPrev, canShow, current, index, position, select]);

  const settle = useCallback((target: number) => {
    committed.current = target;
    latest.current.onIndexChange(target);
  }, []);
  const turned = useCallback((delta: number) => latest.current.onTurn?.(delta), []);
  const limited = useCallback(() => latest.current.onLimit?.(), []);

  /** Turn by `delta` pages from wherever the pager is heading (buttons, keys, edge holds). */
  const go = useCallback(
    (delta: number) => {
      if (disabled || delta === 0) return false;
      const target = heading.current + delta;
      if (!latest.current.canShow(target)) {
        latest.current.onLimit?.();
        return false;
      }
      heading.current = target;
      latest.current.onTurn?.(delta);
      if (select.reduced) {
        position.set(target);
        settle(target);
      } else
        position.set(
          withSpring(target, select.spring, (finished) => {
            if (finished) scheduleOnRN(settle, target);
          }),
        );
      return true;
    },
    [disabled, position, select, settle],
  );

  const rtl = I18nManager.isRTL;
  /* eslint-disable react-hooks/refs -- the gesture registers callbacks that read the latest props when a swipe ends, never during render (split-button's pattern). */
  const gesture = useMemo(
    () =>
      Gesture.Pan()
        .enabled(swipe && !disabled && width > 0)
        .activeOffsetX([-12, 12])
        .failOffsetY([-10, 10])
        .withTestId(testID ? `${testID}-pan` : 'calendar-pan')
        .onUpdate((event) => {
          const w = pageWidth.get();
          if (w <= 0) return;
          const base = current.get();
          // In right-to-left layouts the next month comes from the left.
          let offset = ((rtl ? 1 : -1) * event.translationX) / w;
          if ((offset > 0 && !canNext.get()) || (offset < 0 && !canPrev.get())) {
            // Rubber band: resistance grows toward STRETCH (playbook section 5).
            const d = Math.abs(offset);
            offset = Math.sign(offset) * STRETCH * (1 - 1 / (d / STRETCH + 1));
          }
          position.set(base + offset);
        })
        .onEnd((event, success) => {
          const w = pageWidth.get();
          const base = current.get();
          // From the release itself, so a quick fling counts even if no update carried its distance.
          const moved = w > 0 ? ((rtl ? 1 : -1) * event.translationX) / w : 0;
          const fling = w > 0 ? (((rtl ? 1 : -1) * event.velocityX) / w) * FLING : 0;
          const reach = moved + fling;
          let delta = !success ? 0 : reach > TURN ? 1 : reach < -TURN ? -1 : 0;
          if ((delta > 0 && !canNext.get()) || (delta < 0 && !canPrev.get())) {
            delta = 0;
            scheduleOnRN(limited);
          }
          const target = base + delta;
          if (delta !== 0) scheduleOnRN(turned, delta);
          position.set(
            withSpring(target, select.spring, (finished) => {
              if (finished && delta !== 0) scheduleOnRN(settle, target);
            }),
          );
        }),
    [
      canNext,
      canPrev,
      current,
      disabled,
      limited,
      pageWidth,
      position,
      rtl,
      select,
      settle,
      swipe,
      testID,
      turned,
      width,
    ],
  );
  /* eslint-enable react-hooks/refs */
  // The swipe changes `heading` on the UI thread; JavaScript catches up when it settles.
  useEffect(() => {
    heading.current = index;
  }, [index]);
  return { gesture, go, position };
}

/**
 * Places the page (or the title) for month `index`: it sits one width per month away from the
 * pager's `position`, so a page that becomes the visible month is already in place and nothing
 * moves when React catches up. Physical, so the caller renders it in a left-to-right layer.
 */
export function usePageStyle(position: SharedValue<number>, index: number, width: number) {
  const rtl = I18nManager.isRTL;
  return useAnimatedStyle(() => {
    const sign = rtl ? -1 : 1;
    return { transform: [{ translateX: sign * (index - position.get()) * width }] };
  });
}
