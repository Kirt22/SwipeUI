// swipeui:spinner@3.0.0
import { useId } from 'react';
import { ActivityIndicator } from 'react-native';
import type { StyleProp, ViewStyle } from 'react-native';
import { useCSSVariable } from 'uniwind';
import { useMotion } from '@/components/swipeui/lib/motion';
import type { MotionOverride } from '@/components/swipeui/lib/motion';
import { Text } from '@/components/swipeui/ui/text';
import Animated, { useAnimatedStyle } from 'react-native-reanimated';
import Svg, { Circle, Defs, LinearGradient, Mask, Path, Rect, Stop } from 'react-native-svg';
import { useAmbientMotion } from '@/components/swipeui/hooks/use-ambient-motion';
export type SpinnerProps = {
  /** Continuous fading comet, or explicit platform activity. `arc` is a compatibility alias. @default 'comet' */
  variant?: 'native' | 'comet' | 'arc';
  /** Rotation speed multiplier. @default 1 */
  speed?: 0.5 | 1 | 2;
  /** Comet diameter override in points. @default 20, 24 or 36, from size */
  diameter?: number;
  /** Theme colour override. @default primary token */
  color?: string;
  /** Named operation. @default 'Loading' */
  label?: string;
  /** Comet size; native maps medium to its small activity indicator. @default 'small' */
  size?: 'small' | 'medium' | 'large';
  /** Show the activity state. @default true */
  active?: boolean;
  /** Reduce Motion displays a static status instead of continuous rotation. */
  motion?: MotionOverride;
  /** Root classes. */
  className?: string;
  /** Native layout escape hatch. */
  style?: StyleProp<ViewStyle>;
  /** Root ID. */
  testID?: string;
};
/** A continuous token-coloured comet with constant angular velocity and a static reduced-motion alternative. */
export function Spinner({
  label = 'Loading',
  variant = 'comet',
  speed = 1,
  diameter,
  color: customColor,
  size = 'small',
  active = true,
  motion,
  className,
  style,
  testID,
}: SpinnerProps) {
  const gradientId = `spinner-${useId().replace(/:/g, '')}`;
  if (![0.5, 1, 2].includes(speed)) throw new RangeError('Spinner speed must be 0.5, 1 or 2.');
  const { reduced } = useMotion('ambient', motion);
  const color = useCSSVariable('--color-primary');
  const { ref: ambientRef, phase } = useAmbientMotion(active && variant !== 'native', motion, {
    linear: true,
    speed,
  });
  const rotation = useAnimatedStyle(() => ({
    transform: [{ rotate: `${phase.get() * 360}deg` }],
  }));
  const dimension = diameter ?? (size === 'small' ? 20 : size === 'medium' ? 24 : 36);
  if (!Number.isFinite(dimension) || dimension <= 0)
    throw new RangeError('Spinner diameter must be positive and finite.');
  if (!active) return null;
  return (
    <Animated.View
      ref={ambientRef}
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={label}
      accessibilityState={{ busy: true }}
      className={className}
      style={style}
      testID={testID}
    >
      {reduced ? (
        <Text accessible={false} className="text-footnote text-muted-foreground">
          {label}…
        </Text>
      ) : variant !== 'native' ? (
        <Animated.View style={[{ width: dimension, height: dimension }, rotation]}>
          <Svg width={dimension} height={dimension} viewBox="0 0 32 32" accessible={false}>
            <Defs>
              <LinearGradient
                id={`${gradientId}-tail`}
                gradientUnits="userSpaceOnUse"
                x1={0}
                y1={3}
                x2={0}
                y2={29}
              >
                <Stop offset="0" stopColor={customColor ?? String(color)} stopOpacity={0} />
                <Stop offset="1" stopColor={customColor ?? String(color)} stopOpacity={0.65} />
              </LinearGradient>
              <LinearGradient
                id={`${gradientId}-head`}
                gradientUnits="userSpaceOnUse"
                x1={0}
                y1={29}
                x2={0}
                y2={16}
              >
                <Stop offset="0" stopColor={customColor ?? String(color)} stopOpacity={0.65} />
                <Stop offset="1" stopColor={customColor ?? String(color)} stopOpacity={1} />
              </LinearGradient>
              <Mask
                id={gradientId}
                maskUnits="userSpaceOnUse"
                x={0}
                y={0}
                width={32}
                height={32}
                maskType="alpha"
              >
                <Rect x={16} y={0} width={16} height={32} fill={`url(#${gradientId}-tail)`} />
                <Rect x={0} y={16} width={16} height={16} fill={`url(#${gradientId}-head)`} />
              </Mask>
            </Defs>
            <Path
              d="M16 3a13 13 0 1 1-13 13"
              stroke={customColor ?? String(color)}
              strokeWidth={3.5}
              strokeLinecap="butt"
              fill="none"
              mask={`url(#${gradientId})`}
            />
            <Circle cx={3} cy={16} r={1.75} fill={customColor ?? String(color)} />
          </Svg>
        </Animated.View>
      ) : (
        <ActivityIndicator
          accessible={false}
          color={customColor ?? String(color)}
          size={size === 'medium' ? 'small' : size}
        />
      )}
    </Animated.View>
  );
}
