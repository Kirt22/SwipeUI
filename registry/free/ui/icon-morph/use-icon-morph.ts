// swipeui:icon-morph@3.0.0
import { useEffect, useRef } from 'react';
import {
  cancelAnimation,
  ReduceMotion,
  useAnimatedProps,
  useAnimatedStyle,
  useAnimatedReaction,
  useSharedValue,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import type { SharedValue } from 'react-native-reanimated';
import { useMotion } from '@/components/swipeui/lib/motion';
import type { MotionOverride } from '@/components/swipeui/lib/motion';
import { iconMorphGeometry, iconMorphPath, iconMorphState } from '@/components/swipeui/ui/icon-morph-geometry';
import type { IconMorphDefinition } from '@/components/swipeui/ui/icon-morph-geometry';

export type IconMorphEffect = 'land' | 'ring' | 'draw' | undefined;

/** How flat the landing presses a filled icon, and how tall it springs back, as heights. */
const LAND = { flat: 0.84, tall: 1.06 };
/** The shares of the morph's time that the press and the spring back up take. */
const LAND_TIME = { flat: 0.3, tall: 0.35 };
/** How far under the middle the filled icons stand, in 24ths of the size. */
const FOOT = 8;

/** UI-thread geometry, fill and one-shots. JavaScript never reads a shared value it just wrote. */
export function useIconMorph({
  definition,
  state,
  progress,
  effect,
  effects,
  size,
  motion,
}: {
  definition: IconMorphDefinition;
  state: boolean | number;
  progress?: SharedValue<number>;
  effect: IconMorphEffect;
  effects: boolean;
  size: number;
  motion?: MotionOverride;
}) {
  const morph = useMotion('morph', motion);
  const toggle = useMotion('toggle', motion);
  // The reaction below takes plain values only: the motion object's CSS easing can't be copied
  // to the UI thread.
  const { reduced, fade } = morph;
  const count = definition.frames.length;
  const target = iconMorphState(state, count);
  const position = useSharedValue(target);
  const fill = useSharedValue(target / (count - 1));
  const shot = useSharedValue(1);
  const height = useSharedValue(1);
  const blend = useSharedValue(1);
  const previousFrame = useSharedValue(target);
  const last = useRef({ target, definition });
  useEffect(() => {
    const changed = last.current.target !== target && last.current.definition === definition;
    last.current = { target, definition };
    position.set(morph.reduced ? target : withSpring(target, morph.spring));
    fill.set(
      morph.reduced ? target / (count - 1) : withTiming(target / (count - 1), toggle.timing),
    );
    const plays = changed && effects && !morph.reduced && !progress;
    const { timing, spring } = morph;
    cancelAnimation(shot);
    if (
      plays &&
      (effect === 'ring' ? target === 0 : effect === 'draw' ? target === count - 1 : false)
    ) {
      shot.set(0);
      shot.set(withTiming(1, timing));
    } else shot.set(1);
    // Both ways start from the height it has, so a tap in the middle of a landing never jumps.
    if (plays && effect === 'land') {
      const settle = withSpring(1, spring);
      height.set(
        target === count - 1
          ? withSequence(
              withTiming(LAND.flat, { ...timing, duration: timing.duration * LAND_TIME.flat }),
              withTiming(LAND.tall, { ...timing, duration: timing.duration * LAND_TIME.tall }),
              settle,
            )
          : settle,
      );
    } else if (!effects || morph.reduced || progress) {
      cancelAnimation(height);
      height.set(1);
    }
  }, [
    count,
    definition,
    effect,
    effects,
    fill,
    height,
    morph,
    position,
    progress,
    shot,
    target,
    toggle,
  ]);

  // Quantize external scrubbing too under Reduce Motion. Only opacity changes between endpoints.
  // The explicit Never applies to the short fade only; geometry/effects still respect reduction.
  useAnimatedReaction(
    () =>
      Math.round(iconMorphState(progress ? progress.get() * (count - 1) : position.get(), count)),
    (next, previous) => {
      if (!reduced || previous === null || next === previous) return;
      previousFrame.set(previous);
      blend.set(0);
      blend.set(withTiming(1, { ...fade, reduceMotion: ReduceMotion.Never }));
    },
  );
  useEffect(
    () => () => {
      cancelAnimation(position);
      cancelAnimation(fill);
      cancelAnimation(shot);
      cancelAnimation(height);
      cancelAnimation(blend);
    },
    [blend, fill, height, position, shot],
  );

  const path = useAnimatedProps(() => {
    const value = iconMorphState(progress ? progress.get() * (count - 1) : position.get(), count);
    const frame = reduced ? Math.round(value) : value;
    const time = shot.get();
    const geometry = iconMorphGeometry(definition, frame);
    const length = Math.max(1, geometry.length);
    return {
      d: geometry.d,
      opacity: reduced ? blend.get() : 1,
      strokeDasharray: [length, length],
      strokeDashoffset: effects && !reduced && effect === 'draw' ? (1 - time) * length : 0,
    };
  });
  const frameStyle = useAnimatedStyle(() => {
    const time = shot.get();
    const tall = height.get();
    const angle =
      effect === 'ring' && effects && !reduced ? Math.sin(time * Math.PI * 6) * (1 - time) * 16 : 0;
    const rotate = { rotate: `${angle}deg` };
    if (tall === 1) return { transform: [rotate] };
    // It is pressed onto its foot, and as much wider as it is lower.
    return {
      transform: [
        rotate,
        { translateY: (FOOT / 24) * size * (1 - tall) },
        { scaleX: 1 / tall },
        { scaleY: tall },
      ],
    };
  });
  const outgoing = useAnimatedProps(() => ({
    d: iconMorphPath(definition, previousFrame.get()),
    opacity: reduced ? 1 - blend.get() : 0,
    fillOpacity: definition.fill ? previousFrame.get() / (count - 1) : 0,
  }));
  const filled = useAnimatedProps(() => {
    const value = progress
      ? iconMorphState(progress.get() * (count - 1), count) / (count - 1)
      : fill.get();
    return {
      d: iconMorphPath(
        definition,
        reduced
          ? Math.round(value * (count - 1))
          : iconMorphState(progress ? progress.get() * (count - 1) : position.get(), count),
      ),
      opacity: definition.fill ? (reduced ? Math.round(value) * blend.get() : value) : 0,
    };
  });
  return { path, outgoing, filled, frameStyle, reduced };
}
