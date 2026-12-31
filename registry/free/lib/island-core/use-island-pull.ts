// swipeui:island-core@1.0.0
import { useMemo } from 'react';
import { Gesture } from 'react-native-gesture-handler';
import { useSharedValue, withSpring } from 'react-native-reanimated';
import type { SharedValue } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import type { IslandValues } from '@/components/swipeui/lib/island-context';
import { islandGive } from '@/components/swipeui/lib/island-motion';
import type { IslandMotion } from '@/components/swipeui/lib/island-motion';
import { clamp } from '@/components/swipeui/lib/island-shape';

/** The island under a finger. Distances are points, speeds points a second. */
export const ISLAND_PULL = {
  /** The finger moves this far before the island follows, and this far the other way it doesn't. */
  start: 8,
  across: 16,
  /** How far an open panel gives, up or down, and how far the closed island leans to a side. */
  give: 12,
  lean: 5,
  /** Let go this far up, or this fast, and it is a swipe. */
  upAt: 18,
  sideAt: 24,
  flick: 420,
  /** The fastest a flick may close a panel, in panels a second: faster, and the shape would buckle. */
  fastest: 14,
} as const;

export type IslandSwipe = 'up' | 'left' | 'right';

/** What a finger that lets go here meant, by how far it went and how fast it still was. */
export function islandSwipe(
  distance: { x: number; y: number },
  speed: { x: number; y: number },
): IslandSwipe | null {
  'worklet';
  const { upAt, sideAt, flick } = ISLAND_PULL;
  const across = Math.abs(distance.x);
  if (-distance.y > across) return -distance.y > upAt || -speed.y > flick ? 'up' : null;
  if (across <= Math.abs(distance.y)) return null;
  if (across <= sideAt && Math.abs(speed.x) <= flick) return null;
  return distance.x < 0 ? 'left' : 'right';
}

export type IslandPullOptions = {
  enabled: boolean;
  values: IslandValues;
  motion: IslandMotion;
  /** A swipe up closed the panel. The body is on its way already. */
  onClosed: () => void;
  /** A finger is on the panel, or has left it. */
  onTouch?: (touching: boolean) => void;
  testID: string | undefined;
};

/** A swipe up on the open panel closes it. The panel gives a little to the finger, both ways. */
export function useIslandPull({
  enabled,
  values,
  motion,
  onClosed,
  onTouch,
  testID,
}: IslandPullOptions) {
  return useMemo(() => {
    const { open, pull, panelHeight, aim } = values;
    const { shut, gulp: loose, reduced } = motion;
    const { start, across, give, fastest } = ISLAND_PULL;
    const pan = Gesture.Pan()
      .enabled(enabled)
      .activeOffsetY([-start, start])
      .failOffsetX([-across, across])
      .onBegin(() => {
        'worklet';
        if (onTouch) scheduleOnRN(onTouch, true);
      })
      .onUpdate((event) => {
        'worklet';
        if (!reduced) pull.set(islandGive(event.translationY, give));
      })
      .onEnd((event, success) => {
        'worklet';
        const way = islandSwipe(
          { x: event.translationX, y: event.translationY },
          { x: event.velocityX, y: event.velocityY },
        );
        if (!success || way !== 'up') return;
        if (!reduced) {
          // It goes with the finger's speed, before React has heard of it.
          const velocity = event.velocityY / Math.max(panelHeight.get(), 1);
          aim.set({ ...aim.get(), open: 0 });
          open.set(withSpring(0, { ...shut, velocity: clamp(velocity, -fastest, 0) }));
        }
        scheduleOnRN(onClosed);
      })
      .onFinalize(() => {
        'worklet';
        if (pull.get() !== 0) pull.set(withSpring(0, loose));
        if (onTouch) scheduleOnRN(onTouch, false);
      });
    return testID ? pan.withTestId(testID) : pan;
  }, [enabled, values, motion, onClosed, onTouch, testID]);
}

export type IslandLeanOptions = {
  enabled: boolean;
  values: IslandValues;
  motion: IslandMotion;
  /** What the island shows now, as the UI thread knows it. */
  subject: SharedValue<string | undefined>;
  /** Called with what the finger was put on, too. */
  onSwipe: (direction: IslandSwipe, subject: string | undefined) => void;
  /** Whether it leans after the finger. @default true */
  leans?: boolean;
  /** A finger is on it, or has left it. */
  onTouch?: (touching: boolean) => void;
  testID: string | undefined;
};

/** A swipe on the closed island. It leans after a finger that goes sideways, and swings back. */
export function useIslandLean({
  enabled,
  values,
  motion,
  subject,
  onSwipe,
  leans = true,
  onTouch,
  testID,
}: IslandLeanOptions) {
  const under = useSharedValue<string | undefined>(undefined);
  return useMemo(() => {
    const { lean } = values;
    const { gulp: loose, reduced } = motion;
    const { start, across, lean: most } = ISLAND_PULL;
    const pan = Gesture.Pan()
      .enabled(enabled)
      .activeOffsetX([-start, start])
      .activeOffsetY(-start)
      .failOffsetY(across)
      .onBegin(() => {
        'worklet';
        under.set(subject.get());
        if (onTouch) scheduleOnRN(onTouch, true);
      })
      .onUpdate((event) => {
        'worklet';
        if (leans && !reduced) lean.set(islandGive(event.translationX, most));
      })
      .onEnd((event, success) => {
        'worklet';
        const way = islandSwipe(
          { x: event.translationX, y: event.translationY },
          { x: event.velocityX, y: event.velocityY },
        );
        if (success && way) scheduleOnRN(onSwipe, way, under.get());
      })
      .onFinalize(() => {
        'worklet';
        if (lean.get() !== 0) lean.set(withSpring(0, loose));
        if (onTouch) scheduleOnRN(onTouch, false);
      });
    return testID ? pan.withTestId(testID) : pan;
  }, [enabled, values, motion, subject, under, onSwipe, leans, onTouch, testID]);
}
