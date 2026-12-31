// swipeui:island-core@1.0.0
import { useLayoutEffect } from 'react';
import {
  interpolateColor,
  useDerivedValue,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import type { DerivedValue, SharedValue } from 'react-native-reanimated';
import { scheduleOnUI } from 'react-native-worklets';
import type { IslandMotion } from '@/components/swipeui/lib/island-motion';

type Tint = { from: SharedValue<string>; to: SharedValue<string>; share: SharedValue<number> };

/** Heads for another colour from the one on the screen now, so a change half way never jumps. */
function turnTint({ from, to, share }: Tint, color: string, fade: IslandMotion['fade']) {
  'worklet';
  if (to.get() === color) return;
  const now = share.get();
  from.set(now >= 1 ? to.get() : interpolateColor(now, [0, 1], [from.get(), to.get()]));
  to.set(color);
  share.set(0);
  share.set(withTiming(1, fade));
}

/**
 * A colour for a worklet, that fades when it changes: a line that turns red, a ring that turns green.
 * It fades with Reduce Motion too, because nothing travels.
 */
export function useIslandTint(color: string, { fade }: IslandMotion): DerivedValue<string> {
  const from = useSharedValue(color);
  const to = useSharedValue(color);
  const share = useSharedValue(1);
  useLayoutEffect(() => {
    scheduleOnUI(turnTint, { from, to, share }, color, fade);
  }, [from, to, share, color, fade]);
  return useDerivedValue(() => {
    const t = share.get();
    return t >= 1 ? to.get() : interpolateColor(t, [0, 1], [from.get(), to.get()]);
  });
}
