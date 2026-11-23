// swipeui:time-of-day-card@1.1.0
import { useId } from 'react';
import Animated from 'react-native-reanimated';
import type { SharedValue } from 'react-native-reanimated';
import Svg, {
  Circle,
  Defs,
  LinearGradient,
  Path,
  RadialGradient,
  Rect,
  Stop,
} from 'react-native-svg';
import type { MotionOverride } from '@/components/swipeui/lib/motion';
import type { TimeOfDayPalette, TimeOfDayPeriod } from '@/components/swipeui/card/time-of-day-palette';
import { useTimeOfDaySky } from '@/components/swipeui/card/use-time-of-day';
const MovingCircle = Animated.createAnimatedComponent(Circle);
// A deterministic constellation: no per-render randomness or shared gradient IDs.
const STARS = Array.from({ length: 19 }, (_, i) => ({
  x: 18 + ((i * 73) % 364),
  y: 12 + ((i * 47) % 132),
  r: i % 3 === 0 ? 1.3 : 0.8,
}));

/** Decorative artwork layer; the parent exposes the spoken content. */
export function TimeOfDaySky({
  layer,
  period,
  palette,
  celestial,
  stars,
  hills,
  haze,
  glow,
  animated,
  crossFade,
  animateCelestial,
  drift,
  phase,
  motion,
  testID,
}: {
  /** Identity of this stable sky layer. */
  layer: TimeOfDayPeriod;
  /** Current resolved period. */
  period: TimeOfDayPeriod;
  /** Swatches for this layer. */
  palette: TimeOfDayPalette;
  /** Include the sun/moon disc. */
  celestial: boolean;
  /** Include night stars. */
  stars: boolean;
  /** Include both hill paths. */
  hills: boolean;
  /** Include haze after the parent applies Reduce Transparency. */
  haze: boolean;
  /** Include the radial glow after the parent applies Reduce Transparency. */
  glow: boolean;
  /** Master animation switch. */
  animated: boolean;
  /** Animate period opacity. */
  crossFade: boolean;
  /** Animate body position. */
  animateCelestial: boolean;
  /** Animate haze travel. */
  drift: boolean;
  /** Shared, lifecycle-aware ambient phase. */
  phase: SharedValue<number>;
  /** Shared app feel. @default the app's feel */
  motion?: MotionOverride;
  /** Prefix for artwork parts. @default undefined */
  testID?: string;
}) {
  const id = `sky${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
  const art = useTimeOfDaySky({
    layer,
    period,
    animated,
    crossFade,
    animateCelestial,
    drift,
    phase,
    motion,
  });
  return (
    <Animated.View
      testID={testID}
      className="absolute inset-0"
      pointerEvents="none"
      style={art.skyStyle}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      <Svg
        width="100%"
        height="100%"
        viewBox="0 0 400 250"
        preserveAspectRatio="xMidYMid slice"
        style={{ transform: [{ scaleX: art.mirror }] }}
        testID={`${testID}-art`}
      >
        <Defs>
          <LinearGradient id={`${id}sky`} x1="0%" y1="0%" x2="85%" y2="100%">
            <Stop offset="0" stopColor={palette.skyTop} />
            <Stop offset="1" stopColor={palette.skyBottom} />
          </LinearGradient>
          <RadialGradient id={`${id}halo`} cx="50%" cy="50%" r="50%">
            <Stop offset="0" stopColor={palette.glow} stopOpacity={0.36} />
            <Stop offset="1" stopColor={palette.glow} stopOpacity={0} />
          </RadialGradient>
        </Defs>
        <Rect width={400} height={250} fill={`url(#${id}sky)`} testID={`${testID}-gradient`} />
        {celestial && glow ? (
          <MovingCircle
            animatedProps={art.celestialProps}
            r={layer === 'night' ? 44 : 64}
            fill={`url(#${id}halo)`}
            testID={`${testID}-glow`}
          />
        ) : null}
        {celestial ? (
          <MovingCircle
            animatedProps={art.celestialProps}
            r={layer === 'night' ? 14 : 20}
            fill={palette.celestial}
            testID={`${testID}-celestial`}
          />
        ) : null}
        {stars && layer === 'night'
          ? STARS.map((star, i) => (
              <Circle
                key={i}
                cx={star.x}
                cy={star.y}
                r={star.r}
                fill={palette.star}
                opacity={0.7}
                testID={`${testID}-star-${i}`}
              />
            ))
          : null}
        {hills ? (
          <>
            <Path
              d="M0 204 Q100 174 210 202 T400 196 V250 H0Z"
              fill={palette.hillBack}
              testID={`${testID}-hill-back`}
            />
            <Path
              d="M0 224 Q122 202 238 226 T400 220 V250 H0Z"
              fill={palette.hillFront}
              testID={`${testID}-hill-front`}
            />
          </>
        ) : null}
      </Svg>
      {haze ? (
        <Animated.View className="absolute inset-0" style={art.hazeStyle} testID={`${testID}-haze`}>
          <Svg width="100%" height="100%" viewBox="0 0 400 250" preserveAspectRatio="none">
            <Defs>
              <LinearGradient id={`${id}mist`} x1="0%" y1="0%" x2="100%" y2="100%">
                <Stop offset="0" stopColor={palette.haze} stopOpacity={0} />
                <Stop offset="0.65" stopColor={palette.haze} stopOpacity={0.07} />
                <Stop offset="1" stopColor={palette.haze} stopOpacity={0} />
              </LinearGradient>
            </Defs>
            <Rect width={400} height={250} fill={`url(#${id}mist)`} />
          </Svg>
        </Animated.View>
      ) : null}
    </Animated.View>
  );
}
