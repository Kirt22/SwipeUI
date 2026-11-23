// swipeui:listing-card@1.0.3
import { useEffect } from 'react';
import type { ComponentRef, RefObject } from 'react';
import type { NativeScrollEvent, NativeSyntheticEvent, ScrollView } from 'react-native';
import { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import { useHaptics } from '@/components/swipeui/hooks/use-haptics';
import { useMotion } from '@/components/swipeui/lib/motion';
import type { MotionOverride } from '@/components/swipeui/lib/motion';
import { useMotionValue } from '@/components/swipeui/lib/use-motion-value';

/** The photo a horizontal offset settles on, kept within the photos. */
export function pageAt(offset: number, width: number, count: number): number {
  if (width <= 0 || count <= 0) return 0;
  return Math.min(count - 1, Math.max(0, Math.round(offset / width)));
}

/**
 * Photo paging for the listing card. The pager follows `page`: when it changes from outside (a
 * dot, a screen-reader action or your own state) the photos scroll to it, smoothly unless Reduce
 * Motion is on. A swipe that settles on a new photo reports it through `onPage`.
 */
export function useListingPager({
  scroller,
  page,
  width,
  count,
  onPage,
  motion: override,
}: {
  /** The photos' scroll view, created by the card. */
  scroller: RefObject<ComponentRef<typeof ScrollView> | null>;
  page: number;
  width: number;
  count: number;
  onPage: (page: number) => void;
  motion?: MotionOverride;
}) {
  const { reduced } = useMotion('select', override);
  useEffect(() => {
    if (width <= 0) return;
    scroller.current?.scrollTo({ x: page * width, animated: !reduced });
  }, [scroller, page, width, reduced]);
  const onMomentumScrollEnd = (event: NativeSyntheticEvent<NativeScrollEvent>) => {
    const next = pageAt(event.nativeEvent.contentOffset.x, width, count);
    if (next !== page) onPage(next);
  };
  return onMomentumScrollEnd;
}

/** The heart's fill: it grows in on the toggle role when saved and fades out when unsaved. */
export function useHeartFill(saved: boolean, motion?: MotionOverride) {
  const progress = useMotionValue(saved ? 1 : 0, 'toggle', motion);
  return useAnimatedStyle(() => ({
    opacity: progress.get(),
    transform: [{ scale: 0.6 + progress.get() * 0.4 }],
  }));
}

/** One page dot: the current photo's dot is full strength and a touch larger, on the select role. */
export function useDotStyle(selected: boolean, idleOpacity: number, motion?: MotionOverride) {
  const progress = useMotionValue(selected ? 1 : 0, 'select', motion);
  return useAnimatedStyle(() => ({
    opacity: idleOpacity + (1 - idleOpacity) * progress.get(),
    transform: [{ scale: 0.84 + progress.get() * 0.16 }],
  }));
}

/**
 * The card's press: every tap target inside it (each photo page and the details) shares one
 * scale on the press role, so the whole card presses in together, with one haptic per press.
 * The targets sit inside the photo pager rather than around it, so a swipe always pages the
 * photos and cancels the press.
 */
export function useCardPress({
  onPress,
  disabled,
  haptics,
  motion: override,
}: {
  onPress?: () => void;
  disabled: boolean;
  haptics: boolean;
  motion?: MotionOverride;
}) {
  const motion = useMotion('press', override);
  const feedback = useHaptics(haptics);
  const scale = useSharedValue(1);
  const style = useAnimatedStyle(() => ({ transform: [{ scale: scale.get() }] }));
  const active = Boolean(onPress) && !disabled;
  const handlers = {
    disabled: !active,
    onPressIn: () => {
      if (active) scale.set(withSpring(motion.pressScale, motion.spring));
    },
    onPressOut: () => {
      scale.set(withSpring(1, motion.spring));
    },
    onPress: () => {
      if (!active) return;
      feedback.impact();
      onPress?.();
    },
  };
  return { style, handlers };
}
