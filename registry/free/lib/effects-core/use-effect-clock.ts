// swipeui:effects-core@1.0.0
import { useAnimatedReaction } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import { useAmbientMotion } from '@/components/swipeui/hooks/use-ambient-motion';
import type { MotionOverride } from '@/components/swipeui/lib/motion';

export type EffectClockOptions = {
  /** Runs the clock. False rests it at the start. @default true */
  active?: boolean;
  /** The feel the clock's pace comes from. @default the app's feel */
  motion?: MotionOverride;
  /**
   * Playback rate against the ambient role's cycle (1.6 s in the smooth feel); 0.25 makes one
   * cycle last four ambient cycles. @default 1
   */
  speed?: number;
  /** Loops for ever, or runs once from 0 to 1. @default true */
  loop?: boolean;
  /** Called once when a single run reaches its end. Loops never end. */
  onDone?: () => void;
};

/**
 * One linear clock for a whole effect, from 0 to 1, on the UI thread. It runs on the shared
 * ambient lifecycle, so it pauses off screen and in the background and rests under Reduce
 * Motion (`reduced`). Attach `ref` to the effect's root view.
 */
export function useEffectClock({
  active = true,
  motion,
  speed = 1,
  loop = true,
  onDone,
}: EffectClockOptions = {}) {
  const clock = useAmbientMotion(active, motion, {
    linear: true,
    speed,
    cycles: loop ? -1 : 1,
  });
  const { phase } = clock;
  useAnimatedReaction(
    () => !loop && phase.get() >= 1,
    (done, previous) => {
      if (done && previous === false && onDone) scheduleOnRN(onDone);
    },
  );
  if (!Number.isFinite(speed) || speed <= 0)
    throw new RangeError('Effect speed must be positive and finite.');
  return clock;
}
