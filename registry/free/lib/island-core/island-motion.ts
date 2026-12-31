// swipeui:island-core@1.0.0
import { useMemo } from 'react';
import { ReduceMotion, withSequence, withSpring, withTiming } from 'react-native-reanimated';
import type { SharedValue, WithTimingConfig } from 'react-native-reanimated';
import { useMotion } from '@/components/swipeui/lib/motion';
import type { MotionFeel, MotionOverride, MotionSpring } from '@/components/swipeui/lib/motion';

/**
 * How the island moves. Everything comes from the motion system's `morph` role, so the app's feel and
 * a `motion` prop reach it. The default feel stops dead at its goal, and an island swings a little past
 * it, as iOS's own does: a role that can't is loosened here until it does.
 */

/** What the island's springs are made of. */
export const ISLAND_SPRINGS = {
  /** The body: the most damping it may have, and how much longer a role takes that is loosened to it. */
  loose: 0.82,
  longer: 1.1,
  /** The way shut is quicker than the way open. */
  shut: 0.86,
  /** The gulp: its duration beside the body's, its damping, and how far that follows the body's. */
  gulpLonger: 1.1,
  gulpDamping: 0.6,
  gulpFollow: 0.75,
  /**
   * What turns a duration in milliseconds and a damping ratio into a spring's own speed in radians a
   * second, as Reanimated does: it lets a spring settle in one and a half times its duration.
   */
  settle: 8120,
  weight: 4,
  /** The share of the gulp's energy at which it stops. By then it moves a hundredth of a point. */
  rest: 1e-6,
  /** How long the island shakes its head, beside the body's duration: once, and for each time more. */
  shake: 0.5,
  shakeMore: 0.13,
  /** The shortest a spring may be, in milliseconds. */
  floor: 1,
} as const;

/** The island's springs for a role's. */
export function islandSprings(role: MotionSpring) {
  const k = ISLAND_SPRINGS;
  const stiff = role.dampingRatio > k.loose;
  const duration = Math.max(stiff ? role.duration * k.longer : role.duration, k.floor);
  const dampingRatio = stiff ? k.loose : role.dampingRatio;
  const ratio = k.gulpDamping * Math.pow(dampingRatio / k.loose, k.gulpFollow);
  const speed = k.settle / (ratio * duration * k.gulpLonger);
  // The damping at which a spring stops without swinging.
  const still = k.weight * speed + k.weight * speed;
  return {
    /** For what the body does: growing, opening, changing hands. */
    body: { duration, dampingRatio },
    /** For the way shut. */
    shut: { duration: duration * k.shut, dampingRatio },
    /** For the way back from a gulp, and from under a finger. */
    gulp: {
      mass: k.weight,
      stiffness: k.weight * speed * speed,
      damping: still * ratio,
      energyThreshold: k.rest,
    },
    /** How long a push takes to bring the gulp from rest to its peak, and how, in milliseconds. */
    gulpRise: (1000 * Math.acos(ratio)) / (speed * Math.sqrt(1 - ratio * ratio)),
    gulpEasing: pushed(ratio),
    /** How long until a gulp can no longer be seen. */
    gulpRest: 4000 / (ratio * speed),
  };
}

/**
 * The path of a spring at rest that is given a push, up to its peak, as an easing from 0 to 1. From
 * the peak the spring falls back by itself, so the two together are one push. Reanimated can't be
 * given the push itself: it takes no spring whose goal is the value it already has.
 */
function pushed(ratio: number) {
  const spread = Math.sqrt(1 - ratio * ratio);
  const turn = Math.acos(ratio);
  const fall = (ratio * turn) / spread;
  return (t: number) => {
    'worklet';
    return (Math.exp(fall * (1 - t)) * Math.sin(turn * t)) / spread;
  };
}

/** The island's motion for one claim. Plain values and worklets, so any worklet may capture it. */
export type IslandMotion = ReturnType<typeof islandSprings> & {
  /** The feel the springs came from, for what is drawn on the island. */
  feel: MotionFeel;
  /** Reduce Motion, or the `none` feel: everything fades in place. */
  reduced: boolean;
  /** For opacity only. It also runs with Reduce Motion, because nothing travels. */
  fade: { duration: number; easing: WithTimingConfig['easing']; reduceMotion: ReduceMotion };
};

/** Resolves the island's motion where it is called, so a scoped feel reaches it. */
export function useIslandMotion(override?: MotionOverride): IslandMotion {
  const { spring, fade, reduced, feel } = useMotion('morph', override);
  const { duration, dampingRatio } = spring;
  const { duration: fadeFor, easing } = fade;
  return useMemo(
    () => ({
      ...islandSprings({ duration, dampingRatio }),
      feel,
      reduced,
      fade: { duration: fadeFor, easing, reduceMotion: ReduceMotion.Never },
    }),
    [duration, dampingRatio, feel, reduced, fadeFor, easing],
  );
}

/**
 * Makes the island swell to `strength` and settle, as when it swallows something. A swell that is
 * still on its way rises from where it is; one that is larger already is left alone. Runs on either
 * thread.
 */
export function gulpIsland(gulp: SharedValue<number>, strength: number, motion: IslandMotion) {
  'worklet';
  if (motion.reduced || strength === 0) return;
  const now = gulp.get();
  if (strength > 0 ? now >= strength : now <= strength) return;
  const { gulpRise, gulpEasing } = motion;
  const settle = motion.gulp;
  gulp.set(
    withSequence(
      withTiming(strength, { duration: gulpRise, easing: gulpEasing }),
      withSpring(0, settle),
    ),
  );
}

/**
 * How far something soft follows a finger that has gone `distance`: a third of the way at first, then
 * less and less, and never `most`.
 */
export function islandGive(distance: number, most: number): number {
  'worklet';
  if (!(most > 0)) return 0;
  const give = most * (1 - Math.exp(-Math.abs(distance) / (3 * most)));
  return distance < 0 ? -give : give;
}
