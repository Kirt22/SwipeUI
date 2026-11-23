// swipeui:password-strength@2.3.0
import { useEffect, useRef } from 'react';
import { View } from 'react-native';
import type { StyleProp, ViewStyle } from 'react-native';
import type { SharedValue } from 'react-native-reanimated';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withTiming,
  cancelAnimation,
  interpolateColor,
} from 'react-native-reanimated';
import { useCSSVariable } from 'uniwind';
import { Text } from '@/components/swipeui/ui/text';
import { useMotionValue } from '@/components/swipeui/lib/use-motion-value';
import { useMotion } from '@/components/swipeui/lib/motion';
import type { MotionOverride } from '@/components/swipeui/lib/motion';
import { cn } from '@/components/swipeui/lib/cn';
import { useThemeSurface } from '@/components/swipeui/lib/theme';

export type PasswordStrengthResult = {
  /** Completion of the configured hints from zero to four. This is not an entropy estimate. */
  score: number;
  /** Remaining plain-language hints. */
  hints: readonly string[];
};
/** Local-only length/character hints; applications may supply their own estimator. */
export function passwordHints(value: string, minLength = 12): PasswordStrengthResult {
  const rules = [
    [value.length >= minLength, `Use at least ${minLength} characters`],
    [/[a-z]/.test(value) && /[A-Z]/.test(value), 'Mix uppercase and lowercase letters'],
    [/\d/.test(value), 'Add a number'],
    [/[^\p{L}\p{N}\s]/u.test(value), 'Add a symbol'],
  ] as const;
  return {
    score: value.length === 0 ? 0 : rules.filter(([pass]) => pass).length,
    hints: rules.filter(([pass]) => !pass).map(([, hint]) => hint),
  };
}
export type PasswordStrengthProps = {
  /** Password evaluated in memory; never sent or logged. */
  value: string;
  /** Minimum-length hint. @default 12 */
  minLength?: number;
  /** Optional application estimator, called locally. */
  evaluate?: (value: string) => PasswordStrengthResult;
  /** Number of hint segments. @default 4 */
  segments?: number;
  /**
   * One rainbow pulse across all the bars when every hint is met: the bars lift in turn and pass
   * red, amber, green and blue along the row before settling green. Reduce Motion keeps them still.
   * @default true
   */
  completionEffect?: boolean;
  /** Keep the hint checklist visible. @default true */
  showHints?: boolean;
  /** Pop each hint when met. @default true */
  hintAnimation?: boolean;
  /** Diagonal rainbow text sweep over the hints when every hint is met. Off by default, so the pulse stays on the bars. @default false */
  hintCompletionEffect?: boolean;
  /** Shared selection motion. @default the app feel */
  motion?: MotionOverride;
  /** Root classes. */
  className?: string;
  /** Native style escape hatch. */
  style?: StyleProp<ViewStyle>;
  /** Root test identifier. */
  testID?: string;
};
/** A meter of local password hints. It does not claim to measure password security. */
export function PasswordStrength({
  value,
  minLength,
  evaluate,
  motion,
  segments = 4,
  completionEffect = true,
  showHints = true,
  hintAnimation = true,
  hintCompletionEffect = false,
  className,
  style,
  testID,
}: PasswordStrengthProps) {
  const result = evaluate ? evaluate(value) : passwordHints(value, minLength);
  const count = Number.isFinite(segments) ? Math.max(1, Math.floor(segments)) : 4;
  const score = Number.isFinite(result.score)
    ? Math.max(0, Math.min(count, Math.floor(result.score)))
    : 0;
  const hints = (evaluate ? evaluate('') : passwordHints('', minLength)).hints;
  const hintsGlass = useThemeSurface('card', 'rounded-card', showHints);
  const tone = score <= 1 ? 'bg-destructive' : score === 2 ? 'bg-warning' : 'bg-success';
  const pulse = useCompletionPulse(score === count && completionEffect, motion);
  return (
    <View className={cn('gap-2', className)} style={style} testID={testID}>
      <View
        accessible
        accessibilityRole="progressbar"
        accessibilityLabel="Password hints"
        accessibilityValue={{
          min: 0,
          max: count,
          now: score,
          text: `${score} of ${count} hints met`,
        }}
        className="flex-row gap-1"
      >
        {Array.from({ length: count }, (_, index) => (
          <StrengthSegment
            key={index}
            active={index < score}
            tone={tone}
            pulse={pulse}
            index={index}
            count={count}
            testID={testID ? `${testID}-segment-${index}` : undefined}
          />
        ))}
      </View>
      <Text className="self-end text-right text-footnote text-muted-foreground">
        {score} of {count}
      </Text>
      {showHints ? (
        <View
          className={cn(
            'relative self-center max-w-full gap-2 rounded-card p-3 shadow-card',
            !hintsGlass && 'bg-card',
          )}
        >
          {hintsGlass}
          {hints.map((hint, row) => (
            <HintRow
              key={hint}
              text={hint}
              met={!result.hints.includes(hint)}
              row={row}
              rows={hints.length}
              complete={score === count && hintCompletionEffect}
              animate={hintAnimation}
              motion={motion}
            />
          ))}
        </View>
      ) : null}
    </View>
  );
}

/** How far apart the bars start their part of the pulse, as a share of the whole pulse. */
const PULSE_STAGGER = 0.4;

/**
 * One shared clock for the completion pulse: 0 to 1 once, each time every hint becomes met.
 * Never an ambient loop; Reduce Motion holds it at 0.
 */
function useCompletionPulse(complete: boolean, motion?: MotionOverride) {
  const ambient = useMotion('ambient', motion);
  const p = useSharedValue(0);
  const previous = useRef(false);
  useEffect(() => {
    if (!complete || ambient.reduced) {
      cancelAnimation(p);
      p.set(0);
    } else if (!previous.current) {
      p.set(0);
      p.set(withTiming(1, ambient.timing));
    }
    previous.current = complete;
  }, [complete, ambient.reduced, ambient.timing, p]);
  useEffect(() => () => cancelAnimation(p), [p]);
  return p;
}

/** Bar `index` of `count`'s own progress through the pulse, so the wave runs along the row. */
export function strengthPulseAt(p: number, index: number, count: number) {
  'worklet';
  const start = count > 1 ? (index / (count - 1)) * PULSE_STAGGER : 0;
  return Math.min(1, Math.max(0, (p - start) / (1 - PULSE_STAGGER)));
}

function StrengthSegment({
  active,
  tone,
  motion,
  pulse,
  index,
  count,
  testID,
}: {
  active: boolean;
  tone: string;
  motion?: MotionOverride;
  pulse: SharedValue<number>;
  index: number;
  count: number;
  testID?: string;
}) {
  const progress = useMotionValue(active ? 1 : 0, 'select', motion);
  const [red, amber, green, blue, violet] = useCSSVariable([
    '--color-destructive',
    '--color-warning',
    '--color-success',
    '--color-info',
    '--color-primary',
  ]);
  const hues = [red, amber, green, blue, violet].map((value) => String(value ?? ''));
  const style = useAnimatedStyle(() => ({
    opacity: progress.get(),
    transform: [{ scaleX: progress.get() }],
  }));
  // The bar lifts and glows with the rainbow while its part of the pulse passes, then settles.
  const lift = useAnimatedStyle(() => {
    const local = strengthPulseAt(pulse.get(), index, count);
    return { transform: [{ scaleY: 1 + 0.6 * Math.sin(local * Math.PI) }] };
  });
  const glow = useAnimatedStyle(() => {
    const local = strengthPulseAt(pulse.get(), index, count);
    return {
      opacity: Math.sin(local * Math.PI),
      backgroundColor: interpolateColor(local, [0, 0.25, 0.5, 0.75, 1], hues),
    };
  });
  return (
    <Animated.View className="flex-1" style={lift}>
      <View className="h-2 overflow-hidden rounded-full bg-muted" testID={testID}>
        <Animated.View
          testID={testID ? `${testID}-fill` : undefined}
          className={cn('h-full rounded-full', tone)}
          style={style}
        />
        <Animated.View
          pointerEvents="none"
          accessible={false}
          className="absolute inset-0 rounded-full"
          style={glow}
          testID={testID ? `${testID}-pulse` : undefined}
        />
      </View>
    </Animated.View>
  );
}

const AnimatedHintText = Animated.createAnimatedComponent(Text);
function HintRow({
  text,
  met,
  row,
  rows,
  complete,
  animate,
  motion,
}: {
  text: string;
  met: boolean;
  row: number;
  rows: number;
  complete: boolean;
  animate: boolean;
  motion?: MotionOverride;
}) {
  const p = useMotionValue(met ? 1 : 0, 'morph', motion);
  const config = useMotion('morph', motion);
  const style = useAnimatedStyle(() => {
    const bump = !animate || config.reduced ? 0 : Math.sin(Math.PI * p.get());
    return { transform: [{ scale: 1 + bump * 0.06 }, { translateY: -bump * 2 }] };
  });
  return (
    <Animated.View
      style={style}
      accessible
      accessibilityLabel={text}
      accessibilityState={{ checked: met }}
      accessibilityRole="checkbox"
    >
      <View
        className="flex-row flex-wrap"
        accessible={false}
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
      >
        {[...text].map((char, index) => (
          <RainbowHintGlyph
            key={index}
            char={char}
            offset={(row / Math.max(1, rows) + index / Math.max(1, text.length)) / 2}
            complete={complete}
            met={met}
            motion={motion}
          />
        ))}
      </View>
    </Animated.View>
  );
}
function RainbowHintGlyph({
  char,
  offset,
  complete,
  met,
  motion,
}: {
  char: string;
  offset: number;
  complete: boolean;
  met: boolean;
  motion?: MotionOverride;
}) {
  const phase = useMotionValue(complete ? 1 : 0, 'ambient', motion);
  const config = useMotion('ambient', motion);
  const colors = useCSSVariable([
    '--color-muted-foreground',
    '--color-success',
    '--color-destructive',
    '--color-warning',
    '--color-primary',
  ]);
  const base = String(colors[met ? 1 : 0]);
  const style = useAnimatedStyle(() => {
    if (!complete || config.reduced) return { color: base };
    const q = Math.max(0, Math.min(1, phase.get() * 2 - offset));
    const palette = [
      base,
      String(colors[2]),
      String(colors[3]),
      String(colors[1]),
      String(colors[4]),
      base,
    ];
    const band = Math.min(4, Math.floor(q * 5));
    return {
      color: interpolateColor(
        q * 5 - band,
        [0, 1],
        [palette[band] ?? base, palette[band + 1] ?? base],
      ),
    };
  });
  return (
    <AnimatedHintText className="text-footnote" style={style}>
      {char === ' ' ? '\u00a0' : char}
    </AnimatedHintText>
  );
}
