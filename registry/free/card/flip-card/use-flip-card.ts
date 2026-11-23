// swipeui:flip-card@2.0.1
import { useEffect } from 'react';
import { I18nManager } from 'react-native';
import {
  ReduceMotion,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { useMotion } from '@/components/swipeui/lib/motion';
import type { MotionOverride } from '@/components/swipeui/lib/motion';

/** Distance from the viewer for the 3D turn, in points: larger is flatter. */
export const FLIP_PERSPECTIVE = 1200;
/** How far the card sinks away at the middle of the turn, as a share of its size. */
const SINK = 0.04;

/**
 * The flip's motion: one progress value from 0 (front) to 1 (back) drives both faces. Each face
 * turns about its vertical axis with `perspective` and hides its back side, so only the face
 * toward the viewer shows; the faces also swap opacity at the halfway point, where both are edge
 * on, for platforms that ignore `backfaceVisibility`. The turn springs on the morph role and
 * can be reversed mid-turn. Under Reduce Motion, or with the none feel, the faces cross-fade
 * instead of turning (the morph role's reduced form). In right-to-left layouts the card turns the
 * other way, so it always moves toward the reading direction.
 */
export function useFlipCard({
  flipped,
  motion: override,
}: {
  flipped: boolean;
  motion?: MotionOverride;
}) {
  const motion = useMotion('morph', override);
  const progress = useSharedValue(flipped ? 1 : 0);
  const { reduced, spring, fade } = motion;
  useEffect(() => {
    const target = flipped ? 1 : 0;
    progress.set(
      reduced
        ? // A cross-fade carries no travel, so it runs even when the system asks to reduce motion.
          withTiming(target, { ...fade, reduceMotion: ReduceMotion.Never })
        : withSpring(target, spring),
    );
  }, [flipped, reduced, spring, fade, progress]);
  const turn = I18nManager.isRTL ? -180 : 180;
  const frontStyle = useAnimatedStyle(() => {
    const value = progress.get();
    if (reduced) return { opacity: 1 - Math.min(1, Math.max(0, value)), transform: [] };
    return {
      opacity: value < 0.5 ? 1 : 0,
      transform: [
        { perspective: FLIP_PERSPECTIVE },
        { rotateY: `${value * turn}deg` },
        { scale: 1 - Math.sin(value * Math.PI) * SINK },
      ],
    };
  });
  const backStyle = useAnimatedStyle(() => {
    const value = progress.get();
    if (reduced) return { opacity: Math.min(1, Math.max(0, value)), transform: [] };
    return {
      opacity: value < 0.5 ? 0 : 1,
      transform: [
        { perspective: FLIP_PERSPECTIVE },
        { rotateY: `${(value - 1) * turn}deg` },
        { scale: 1 - Math.sin(value * Math.PI) * SINK },
      ],
    };
  });
  return { frontStyle, backStyle, reduced };
}
