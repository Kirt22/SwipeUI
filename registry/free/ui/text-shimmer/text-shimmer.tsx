// swipeui:text-shimmer@1.1.1
import { I18nManager, View } from 'react-native';
import { MAX_FONT_SIZE_MULTIPLIER } from '@/components/swipeui/lib/tokens';
import type { StyleProp, ViewStyle } from 'react-native';
import Animated, { interpolateColor, useAnimatedStyle } from 'react-native-reanimated';
import type { SharedValue } from 'react-native-reanimated';
import { useCSSVariable, withUniwind } from 'uniwind';
import { Text as NativeText } from 'react-native';
import { useAmbientMotion } from '@/components/swipeui/hooks/use-ambient-motion';
import { segmentMotionText, requiresWholeText } from '@/components/swipeui/lib/text-segments';
import type { MotionOverride } from '@/components/swipeui/lib/motion';
const AnimatedText = withUniwind(Animated.createAnimatedComponent(NativeText));
export type TextShimmerProps = {
  /** Complete visible and spoken status. */
  text: string;
  /** Pause explicitly for hidden/occluded routes. @default true */
  active?: boolean;
  /** Positive finite playback rate. @default 1 */ speed?: number;
  /** Sweep from the start or the end. @default 'forward' */ direction?: 'forward' | 'reverse';
  /** Positive whole sweep count, or -1 to loop. Ends on the base colour. @default -1 */ cycles?: number;
  /** Resting ink. @default muted foreground token */ baseColor?: string;
  /** Sweep ink. @default foreground token */ highlightColor?: string;
  /** Positive finite half-width of the sweep in glyphs. @default 2 */ spread?: number;
  /** Shared ambient feel. */
  motion?: MotionOverride;
  /** Root classes. */
  className?: string;
  /** Text role classes. @default 'text-body' */
  textClassName?: string;
  /** Native layout escape hatch. */
  style?: StyleProp<ViewStyle>;
  /** Root ID. */
  testID?: string;
};
function Glyph({
  text,
  index,
  count,
  phase,
  base,
  highlight,
  reduced,
  direction,
  spread,
  className,
}: {
  text: string;
  index: number;
  count: number;
  phase: SharedValue<number>;
  base: string;
  highlight: string;
  reduced: boolean;
  direction: 'forward' | 'reverse';
  spread: number;
  className?: string;
}) {
  const sweep = useAnimatedStyle(() => {
    const position = direction === 'reverse' ? 1 - phase.get() : phase.get();
    const center = position * (count + spread * 2) - spread;
    const glow = reduced ? 0 : Math.max(0, 1 - Math.abs(center - index) / spread);
    return { color: interpolateColor(glow, [0, 1], [base, highlight]) };
  });
  return (
    <AnimatedText
      maxFontSizeMultiplier={MAX_FONT_SIZE_MULTIPLIER.text}
      className={`font-sans min-w-0 max-w-full ${className ?? ''}`}
      style={sweep}
    >
      {text}
    </AnimatedText>
  );
}
/** A token-colour light sweep; whole shaped runs pulse gently instead of splitting contextual glyphs. */
export function TextShimmer({
  text,
  active = true,
  speed = 1,
  direction = 'forward',
  cycles = -1,
  baseColor,
  highlightColor,
  spread = 2,
  motion,
  className,
  textClassName = 'text-body',
  style,
  testID,
}: TextShimmerProps) {
  const { ref, phase, reduced } = useAmbientMotion(active, motion, { speed, cycles });
  const colors = useCSSVariable(['--color-muted-foreground', '--color-foreground']);
  if (!Number.isFinite(speed) || speed <= 0)
    throw new RangeError('TextShimmer speed must be positive and finite.');
  if (!Number.isFinite(spread) || spread <= 0)
    throw new RangeError('TextShimmer spread must be positive and finite.');
  if (!Number.isInteger(cycles) || (cycles !== -1 && cycles < 1))
    throw new RangeError('TextShimmer cycles must be -1 or a positive whole number.');
  const parts = segmentMotionText(text, 'character', I18nManager.isRTL);
  const whole = requiresWholeText(text, I18nManager.isRTL);
  return (
    <Animated.View
      ref={ref}
      accessible
      accessibilityLabel={text}
      className={className}
      style={style}
      testID={testID}
    >
      <View
        pointerEvents="none"
        importantForAccessibility="no-hide-descendants"
        accessibilityElementsHidden
        className="flex-row flex-wrap"
        style={{ direction: whole ? undefined : 'ltr' }}
      >
        {parts.map((part, index) => (
          <Glyph
            key={`${index}:${part}`}
            text={part}
            index={index}
            count={parts.length}
            phase={phase}
            base={baseColor ?? String(colors[0])}
            highlight={highlightColor ?? String(colors[1])}
            reduced={reduced}
            direction={direction}
            spread={spread}
            className={textClassName}
          />
        ))}
      </View>
    </Animated.View>
  );
}
