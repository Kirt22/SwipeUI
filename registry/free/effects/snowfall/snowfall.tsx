// swipeui:snowfall@1.0.0
import { useMemo } from 'react';
import type { StyleProp, ViewStyle } from 'react-native';
import Animated, { useAnimatedProps } from 'react-native-reanimated';
import type { SharedValue } from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';
import { cn } from '@/components/swipeui/lib/cn';
import { buildDashField, dashOffset } from '@/components/swipeui/lib/dash-field';
import type { DashBatch, DashLayer } from '@/components/swipeui/lib/dash-field';
import { useEffectClock } from '@/components/swipeui/lib/use-effect-clock';
import { useEffectLayout } from '@/components/swipeui/lib/use-effect-layout';
import type { MotionOverride } from '@/components/swipeui/lib/motion';
import { useTheme } from '@/components/swipeui/lib/theme';
import { SNOWFALL_PALETTES } from '@/components/swipeui/effects/snowfall-palette';
import type { SnowfallPalette } from '@/components/swipeui/effects/snowfall-palette';

export type { SnowfallPalette } from '@/components/swipeui/effects/snowfall-palette';

/** A named amount of snow. */
export type SnowfallIntensity = 'gentle' | 'steady' | 'heavy';

export type SnowfallProps = {
  /**
   * How much snow: `gentle` (about 60 flakes in view), `steady` (110), `heavy` (160), or a
   * flake count from 20 to 160.
   * @default 'steady'
   */
  intensity?: SnowfallIntensity | number;
  /**
   * Sideways wind, from -1 (blowing towards the left) to 1 (towards the right). Near flakes lean
   * more than far ones. 0 falls straight down, with each flake's own sway.
   * @default 0
   */
  wind?: number;
  /** Playback rate: 2 falls twice as fast. Positive and finite. @default 1 */
  speed?: number;
  /**
   * Runs the snow. Set false while the screen is hidden or covered; the flakes rest until it
   * returns. Off screen and in the background it pauses by itself.
   * @default true
   */
  active?: boolean;
  /** What Reduce Motion shows: no snow, or the flakes held still. @default 'hidden' */
  reducedMotion?: 'hidden' | 'still';
  /** Snow colours over the scheme's own (`SNOWFALL_PALETTES`). @default the light or dark set */
  palette?: Partial<SnowfallPalette>;
  /** The feel the fall's pace comes from. @default the app's feel (`smooth` without a provider) */
  motion?: MotionOverride;
  /** Classes on the root, which fills its parent (`absolute inset-0`). */
  className?: string;
  /** Style escape hatch for the root. */
  style?: StyleProp<ViewStyle>;
  /** Test ID on the root. */
  testID?: string;
};

/** Flakes in view for each named intensity. */
export const SNOWFALL_FLAKES: Record<SnowfallIntensity, number> = {
  gentle: 60,
  steady: 110,
  heavy: 160,
};

/**
 * Six batches, far to near: small, faint, slow flakes behind; large, bright, swaying ones in front.
 * Speeds are points a second in the smooth feel.
 */
const SNOW_LAYERS: readonly DashLayer[] = [
  { share: 0.22, size: 1.9, speed: 22, sway: 5, drift: 0.55, opacity: 0.5 },
  { share: 0.2, size: 2.5, speed: 28, sway: 7, drift: 0.65, opacity: 0.6 },
  { share: 0.18, size: 3.3, speed: 38, sway: 10, drift: 0.8, opacity: 0.74 },
  { share: 0.16, size: 4, speed: 46, sway: 12, drift: 0.85, opacity: 0.84 },
  { share: 0.13, size: 5.1, speed: 60, sway: 15, drift: 1, opacity: 0.92 },
  { share: 0.11, size: 6.3, speed: 72, sway: 18, drift: 1, opacity: 0.96 },
];
/** One loop of the field lasts 16 s in the smooth feel: the ambient role's 1.6 s cycle at a tenth. */
const CYCLE = 16;
const PACE = 0.1;
/** Flakes this small get no ring; it would only blur them. */
const RIM_MIN = 3;
const SEED = 1225;

/** The flake count for an intensity: a name, or a number kept between 20 and 160. */
export function snowfallFlakes(intensity: SnowfallIntensity | number) {
  if (typeof intensity === 'number') {
    if (!Number.isFinite(intensity)) throw new RangeError('Snowfall intensity must be finite.');
    return Math.min(160, Math.max(20, Math.round(intensity)));
  }
  const flakes = SNOWFALL_FLAKES[intensity];
  if (flakes === undefined) throw new RangeError(`Unknown snowfall intensity "${intensity}".`);
  return flakes;
}

const AnimatedPath = Animated.createAnimatedComponent(Path);

function SnowBatch({
  batch,
  phase,
  colors,
  index,
}: {
  batch: DashBatch;
  phase: SharedValue<number>;
  colors: SnowfallPalette;
  index: number;
}) {
  const { travel } = batch;
  const opacity = 1 - (1 - batch.opacity) * colors.depthFade;
  // One animated value moves the whole batch; the ring and the flake share it.
  const falling = useAnimatedProps(() => ({ strokeDashoffset: dashOffset(phase.get(), travel) }));
  const dashes = [...batch.dashes];
  return (
    <>
      {colors.rimOpacity > 0 && batch.size >= RIM_MIN ? (
        <AnimatedPath
          d={batch.d}
          fill="none"
          stroke={colors.rim}
          strokeOpacity={opacity * colors.rimOpacity}
          strokeWidth={batch.size * (1 + colors.rimSpread)}
          strokeLinecap="round"
          strokeDasharray={dashes}
          animatedProps={falling}
          testID={`snowfall-rim-${index}`}
        />
      ) : null}
      <AnimatedPath
        d={batch.d}
        fill="none"
        stroke={colors.flake}
        strokeOpacity={opacity}
        strokeWidth={batch.size}
        strokeLinecap="round"
        strokeDasharray={dashes}
        animatedProps={falling}
        testID={`snowfall-batch-${index}`}
      />
    </>
  );
}

/**
 * Snow falling over whatever it sits on. It fills its parent, takes no touches and is hidden
 * from screen readers. Six batches of flakes, far to near, drift and sway; each batch is one SVG
 * path moved by one animated value on the UI thread, so a full screen of snow costs six.
 */
export function Snowfall({
  intensity = 'steady',
  wind = 0,
  speed = 1,
  active = true,
  reducedMotion = 'hidden',
  palette,
  motion,
  className,
  style,
  testID,
}: SnowfallProps) {
  const { resolvedScheme } = useTheme();
  const { size, onLayout } = useEffectLayout();
  const { ref, phase, reduced } = useEffectClock({ active, motion, speed: PACE * speed });
  const flakes = snowfallFlakes(intensity);
  const { width, height } = size;
  const field = useMemo(
    () =>
      buildDashField({
        width,
        height,
        count: flakes,
        seed: SEED,
        layers: SNOW_LAYERS,
        cycle: CYCLE,
        wind: Math.min(1, Math.max(-1, wind)),
      }),
    [width, height, flakes, wind],
  );
  if (!Number.isFinite(wind)) throw new RangeError('Snowfall wind must be finite.');
  const colors = { ...SNOWFALL_PALETTES[resolvedScheme], ...palette };
  if (reduced && reducedMotion === 'hidden') return null;
  return (
    <Animated.View
      ref={ref}
      onLayout={onLayout}
      pointerEvents="none"
      accessible={false}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      className={cn('absolute inset-0', className)}
      style={style}
      testID={testID}
    >
      {field.length > 0 ? (
        <Svg width={width} height={height} accessible={false}>
          {field.map((batch, index) => (
            <SnowBatch key={index} batch={batch} phase={phase} colors={colors} index={index} />
          ))}
        </Svg>
      ) : null}
    </Animated.View>
  );
}
