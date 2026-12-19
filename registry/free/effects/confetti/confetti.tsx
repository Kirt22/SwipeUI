// swipeui:confetti@1.0.0
import { forwardRef, useCallback, useEffect, useImperativeHandle, useRef, useState } from 'react';
import { View } from 'react-native';
import type { StyleProp, ViewStyle } from 'react-native';
import Animated, { useAnimatedStyle } from 'react-native-reanimated';
import type { SharedValue } from 'react-native-reanimated';
import { cn } from '@/components/swipeui/lib/cn';
import {
  CELEBRATION_TONES,
  EFFECT_TONE_CLASS,
  resolveTones,
} from '@/components/swipeui/lib/effects-core';
import type { EffectTone } from '@/components/swipeui/lib/effects-core';
import { useEffectClock } from '@/components/swipeui/lib/use-effect-clock';
import { useEffectLayout } from '@/components/swipeui/lib/use-effect-layout';
import { useMotion } from '@/components/swipeui/lib/motion';
import type { MotionOverride } from '@/components/swipeui/lib/motion';
import { CONFETTI_MAX, CONFETTI_SECONDS, confettiFrame, confettiPieces } from '@/components/swipeui/effects/confetti-physics';
import type { ConfettiPiece, ConfettiShape, ConfettiVariant } from '@/components/swipeui/effects/confetti-physics';

export type { ConfettiShape, ConfettiVariant } from '@/components/swipeui/effects/confetti-physics';

/** What a ref to the confetti can do. */
export type ConfettiHandle = {
  /** Fires a burst. A burst still in the air keeps falling while there is room for both. */
  fire: () => void;
  /** Clears every burst at once. `onDone` is not called for them. */
  stop: () => void;
};

export type ConfettiProps = {
  /**
   * Where the burst comes from: `top` showers down across the width, `bottom` fountains up
   * from the bottom centre and rains back, `corners` fires two cannons inwards from the top
   * corners.
   * @default 'top'
   */
  variant?: ConfettiVariant;
  /** Pieces in one burst, at most 120. @default 60 */
  count?: number;
  /**
   * Fires a burst each time this changes to a new truthy value: `true` when a goal is met, or a
   * number you count up. A truthy value fires once when the confetti mounts.
   */
  trigger?: string | number | boolean | null;
  /** Theme colours the pieces are cut from. @default the five chart colours */
  tones?: readonly EffectTone[];
  /** The cuts to use: paper rectangles, round dots and long strips. @default all three */
  shapes?: readonly ConfettiShape[];
  /** Playback rate: 2 plays a burst twice as fast. Positive and finite. @default 1 */
  speed?: number;
  /** Seed for the pieces' sizes, colours and paths. Each burst after the first varies it. @default 1 */
  seed?: number;
  /**
   * Plays bursts. Set false while the screen is hidden or covered: a burst in flight rests and
   * plays from its start when the screen returns. Off screen it pauses by itself.
   * @default true
   */
  active?: boolean;
  /** Called when a burst has finished, or at once under Reduce Motion, which draws nothing. */
  onDone?: () => void;
  /** The feel a burst's pace comes from. @default the app's feel (`smooth` without a provider) */
  motion?: MotionOverride;
  /** Classes on the root, which fills its parent (`absolute inset-0`). */
  className?: string;
  /** Style escape hatch for the root. */
  style?: StyleProp<ViewStyle>;
  /** Test ID on the root. */
  testID?: string;
};

const ALL_SHAPES: readonly ConfettiShape[] = ['rect', 'strip', 'circle'];
/** The ambient role's 1.6 s cycle, slowed to one four-second burst. */
const PACE = 1.6 / CONFETTI_SECONDS;

type Burst = { id: number; count: number };

/** The number of pieces in a burst: a whole number from 0 to 120. */
export function confettiCount(count: number) {
  if (!Number.isFinite(count)) throw new RangeError('Confetti count must be finite.');
  return Math.min(CONFETTI_MAX, Math.max(0, Math.round(count)));
}

function Piece({ piece, phase }: { piece: ConfettiPiece; phase: SharedValue<number> }) {
  const flight = useAnimatedStyle(() => {
    const frame = confettiFrame(piece, phase.get() * CONFETTI_SECONDS);
    return {
      opacity: frame.opacity,
      transform: [
        { translateX: frame.x - piece.width / 2 },
        { translateY: frame.y - piece.height / 2 },
        { rotateZ: `${frame.spin}deg` },
        { rotateX: `${frame.flip}deg` },
        { rotateY: `${frame.twist}deg` },
      ],
    };
  });
  return (
    <Animated.View
      className={cn(
        'absolute left-0 top-0',
        EFFECT_TONE_CLASS[piece.tone],
        piece.shape === 'circle' ? 'rounded-full' : 'rounded-none',
      )}
      style={[{ width: piece.width, height: piece.height }, flight]}
      testID="confetti-piece"
    />
  );
}

/** One burst: its pieces are cut once, when it is fired, and play on one clock. */
function BurstLayer({
  burst,
  variant,
  width,
  height,
  tones,
  shapes,
  seed,
  active,
  motion,
  speed,
  onFinish,
}: {
  burst: Burst;
  variant: ConfettiVariant;
  width: number;
  height: number;
  tones: readonly EffectTone[];
  shapes: readonly ConfettiShape[];
  seed: number;
  active: boolean;
  motion?: MotionOverride;
  speed: number;
  onFinish: (id: number) => void;
}) {
  // A burst keeps the pieces it was fired with, even if the field resizes mid-flight.
  const [pieces] = useState(() =>
    confettiPieces({
      variant,
      count: burst.count,
      width,
      height,
      tones,
      shapes,
      seed: seed + (burst.id - 1) * 7919,
    }),
  );
  const { id } = burst;
  const onDone = useCallback(() => onFinish(id), [onFinish, id]);
  const { ref, phase } = useEffectClock({
    active,
    motion,
    speed: PACE * speed,
    loop: false,
    onDone,
  });
  return (
    <Animated.View ref={ref} pointerEvents="none" className="absolute inset-0">
      {pieces.map((piece, index) => (
        <Piece key={index} piece={piece} phase={phase} />
      ))}
    </Animated.View>
  );
}

/**
 * A burst of paper confetti over whatever it sits on, fired with `trigger` or a ref. It fills
 * its parent, takes no touches and is hidden from screen readers. Pieces are rectangles, dots
 * and strips in the theme's colours; each tumbles on two axes, drifts, flutters and fades, all
 * driven by one clock on the UI thread.
 */
export const Confetti = forwardRef<ConfettiHandle, ConfettiProps>(function Confetti(
  {
    variant = 'top',
    count = 60,
    trigger,
    tones,
    shapes,
    speed = 1,
    seed = 1,
    active = true,
    onDone,
    motion,
    className,
    style,
    testID,
  },
  ref,
) {
  const { reduced } = useMotion('ambient', motion);
  const { size, onLayout } = useEffectLayout();
  const [bursts, setBursts] = useState<Burst[]>([]);
  const pieces = confettiCount(count);
  const palette = resolveTones(tones, CELEBRATION_TONES);
  const cuts = shapes && shapes.length > 0 ? shapes : ALL_SHAPES;
  if (!Number.isFinite(speed) || speed <= 0)
    throw new RangeError('Confetti speed must be positive and finite.');
  for (const shape of cuts)
    if (!ALL_SHAPES.includes(shape)) throw new RangeError(`Unknown confetti shape "${shape}".`);

  // Every burst gets its own number, and so its own seed: no two bursts look alike.
  const fired = useRef(0);
  const fire = useCallback(() => {
    if (reduced || pieces === 0) {
      onDone?.();
      return;
    }
    fired.current += 1;
    const id = fired.current;
    setBursts((current) => {
      const next = [...current, { id, count: pieces }];
      // Older bursts make room: never more than 120 pieces in the air.
      while (next.length > 1 && next.reduce((sum, burst) => sum + burst.count, 0) > CONFETTI_MAX)
        next.shift();
      return next;
    });
  }, [reduced, pieces, onDone]);
  const stop = useCallback(() => setBursts([]), []);
  useImperativeHandle(ref, () => ({ fire, stop }), [fire, stop]);

  // Each new truthy trigger fires once; a truthy trigger at mount fires too.
  const seen = useRef<ConfettiProps['trigger']>(undefined);
  useEffect(() => {
    if (trigger === seen.current) return;
    seen.current = trigger;
    if (trigger) fire();
  }, [trigger, fire]);

  const finish = useCallback(
    (id: number) => {
      setBursts((current) => current.filter((burst) => burst.id !== id));
      onDone?.();
    },
    [onDone],
  );
  const { width, height } = size;
  const ready = width > 0 && height > 0 && !reduced;
  return (
    <View
      onLayout={onLayout}
      pointerEvents="none"
      accessible={false}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      className={cn('absolute inset-0', className)}
      style={style}
      testID={testID}
    >
      {ready
        ? bursts.map((burst) => (
            <BurstLayer
              key={burst.id}
              burst={burst}
              variant={variant}
              width={width}
              height={height}
              tones={palette}
              shapes={cuts}
              seed={seed}
              active={active}
              motion={motion}
              speed={speed}
              onFinish={finish}
            />
          ))
        : null}
    </View>
  );
});
