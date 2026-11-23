// swipeui:time-of-day-card@1.1.0
import type { ReactElement, ReactNode } from 'react';
import { View } from 'react-native';
import type { StyleProp, ViewStyle } from 'react-native';
import Animated from 'react-native-reanimated';
import { cva } from 'class-variance-authority';
import { cn } from '@/components/swipeui/lib/cn';
import type { MotionOverride } from '@/components/swipeui/lib/motion';
import { useAmbientMotion } from '@/components/swipeui/hooks/use-ambient-motion';
import { useReduceTransparency } from '@/components/swipeui/hooks/use-reduce-transparency';
import { Text } from '@/components/swipeui/ui/text';
import { TIME_OF_DAY_PALETTES } from '@/components/swipeui/card/time-of-day-palette';
import type { TimeOfDayPaletteOverrides, TimeOfDayPeriod } from '@/components/swipeui/card/time-of-day-palette';
import { TimeOfDaySky } from '@/components/swipeui/card/time-of-day-sky';
import { useTimeOfDay } from '@/components/swipeui/card/use-time-of-day';
export { TIME_OF_DAY_PALETTES } from '@/components/swipeui/card/time-of-day-palette';
export type {
  TimeOfDayPalette,
  TimeOfDayPalettes,
  TimeOfDayPaletteOverrides,
  TimeOfDayPeriod,
} from '@/components/swipeui/card/time-of-day-palette';
export { getTimeOfDayPeriod } from '@/components/swipeui/card/use-time-of-day';

export type TimeOfDayStat = {
  /** Short stat name. */
  label: string;
  /** Formatted value with its units. */
  value: string;
};
export type TimeOfDayCardProps = {
  /** The main formatted value, for example "0m". */
  value: string;
  /** Local-clock sky, or an explicit caller-controlled period. @default 'auto' */
  period?: TimeOfDayPeriod | 'auto';
  /** Fixed clock input for auto mode; omitted follows the device each minute and on resume. @default undefined */
  now?: Date;
  /** Greeting text, or text per resolved period. @default Good morning / Good afternoon / Good evening */
  greeting?: string | Record<TimeOfDayPeriod, string>;
  /** Supporting text below the value. @default undefined */
  caption?: string;
  /** Supporting label/value pairs, wrapping as space allows. @default [] */
  stats?: readonly TimeOfDayStat[];
  /** Optional material behind the stats; text follows the app theme. @default undefined */
  statsBackground?: ReactElement;
  /** Fraction clamped to 0–1; omitted hides the track. NaN is treated as zero. @default undefined */
  progress?: number;
  /** Optional material for the track, below the theme-colored fill. @default undefined */
  progressBackground?: ReactElement;
  /** Spoken name for the progress fraction. @default 'Progress' */
  progressLabel?: string;
  /** Override individual artwork and text swatches per period. @default TIME_OF_DAY_PALETTES */
  palette?: TimeOfDayPaletteOverrides;
  /** Draw the sun or moon. @default true */
  celestial?: boolean;
  /** Draw deterministic stars during night. @default true */
  stars?: boolean;
  /** Draw both hill silhouettes. @default true */
  hills?: boolean;
  /** Draw the faint drifting haze; always hidden under Reduce Transparency. @default true */
  haze?: boolean;
  /** Draw the radial halo; always hidden under Reduce Transparency. @default true */
  glow?: boolean;
  /** Master motion switch. Each motion can also be switched independently. @default true */
  animated?: boolean;
  /** Fade sky layers when the period changes. @default true */
  crossFade?: boolean;
  /** Ease the sun/moon to its new position; reduced motion places it immediately. @default true */
  animateCelestial?: boolean;
  /** Slowly drift the haze while visible and foregrounded. @default true */
  drift?: boolean;
  /** Shared morph, layout and ambient character. @default the app's feel */
  motion?: MotionOverride;
  /** Replace the entire content block. Supply accessibilityLabel for custom content. @default undefined */
  children?: ReactNode;
  /** Spoken summary. @default greeting, value, caption, stats and labelled progress */
  accessibilityLabel?: string;
  /** Classes merged over the surface. @default undefined */
  className?: string;
  /** Native surface style. @default undefined */
  style?: StyleProp<ViewStyle>;
  /** Root identifier; parts append their names. @default undefined */
  testID?: string;
};
export const timeOfDayCardVariants = cva(
  'min-w-0 w-full overflow-hidden rounded-sheet shadow-raised',
);
const PERIODS: readonly TimeOfDayPeriod[] = ['morning', 'afternoon', 'night'];
const GREETINGS: Record<TimeOfDayPeriod, string> = {
  morning: 'Good morning',
  afternoon: 'Good afternoon',
  night: 'Good evening',
};

/** A display-only daily summary over a local-clock sky; put period controls outside the card. */
export function TimeOfDayCard({
  value,
  period = 'auto',
  now,
  greeting = GREETINGS,
  caption,
  stats = [],
  statsBackground,
  progress,
  progressBackground,
  progressLabel = 'Progress',
  palette,
  celestial = true,
  stars = true,
  hills = true,
  haze = true,
  glow = true,
  animated = true,
  crossFade = true,
  animateCelestial = true,
  drift = true,
  motion,
  children,
  accessibilityLabel,
  className,
  style,
  testID,
}: TimeOfDayCardProps) {
  const resolved = useTimeOfDay(period, now);
  const reducedTransparency = useReduceTransparency();
  const { ref, phase } = useAmbientMotion(
    animated && drift && haze && !reducedTransparency,
    motion,
  );
  const colors = { ...TIME_OF_DAY_PALETTES[resolved], ...palette?.[resolved] };
  const heading = typeof greeting === 'string' ? greeting : greeting[resolved];
  const fraction =
    progress === undefined
      ? undefined
      : Number.isNaN(progress)
        ? 0
        : Math.max(0, Math.min(1, progress));
  const summary =
    accessibilityLabel ??
    [
      heading,
      [value, caption].filter(Boolean).join(' '),
      ...stats.map((stat) => `${stat.label} ${stat.value}`),
      fraction === undefined ? undefined : `${progressLabel} ${Math.round(fraction * 100)}%`,
    ]
      .filter(Boolean)
      .join('. ');
  return (
    <Animated.View
      ref={ref}
      className={cn(timeOfDayCardVariants(), className)}
      style={[{ backgroundColor: colors.skyTop }, style]}
      testID={testID}
      accessible
      accessibilityRole="summary"
      accessibilityLabel={summary}
      accessibilityLiveRegion="polite"
    >
      {PERIODS.map((layer) => (
        <TimeOfDaySky
          key={layer}
          layer={layer}
          period={resolved}
          palette={{ ...TIME_OF_DAY_PALETTES[layer], ...palette?.[layer] }}
          celestial={celestial}
          stars={stars}
          hills={hills}
          haze={haze && !reducedTransparency}
          glow={glow && !reducedTransparency}
          animated={animated}
          crossFade={crossFade}
          animateCelestial={animateCelestial}
          drift={drift}
          phase={phase}
          motion={motion}
          testID={testID ? `${testID}-${layer}` : undefined}
        />
      ))}
      <View
        className="min-h-56 p-6"
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
        testID={testID ? `${testID}-content` : undefined}
      >
        {children !== undefined ? (
          children
        ) : (
          <>
            <Text
              variant="footnote"
              className="font-semibold uppercase tracking-widest"
              style={{ color: colors.textMuted }}
            >
              {heading}
            </Text>
            <Text variant="large-title" className="mt-1 font-bold" style={{ color: colors.text }}>
              {value}
            </Text>
            {caption !== undefined ? (
              <Text variant="callout" style={{ color: colors.textMuted }}>
                {caption}
              </Text>
            ) : null}
            {stats.length ? (
              <View
                className={cn(
                  'mt-4 flex-row flex-wrap gap-x-6 gap-y-3',
                  statsBackground && 'px-3 py-2',
                )}
              >
                {statsBackground ? (
                  <View pointerEvents="none" className="absolute inset-0 overflow-hidden rounded-card">
                    {statsBackground}
                  </View>
                ) : null}
                {stats.map((stat, index) => (
                  <View key={index} className="min-w-0 shrink gap-1">
                    <Text
                      variant="footnote"
                      className={statsBackground ? 'text-muted-foreground' : undefined}
                      style={statsBackground ? undefined : { color: colors.textMuted }}
                    >
                      {stat.label}
                    </Text>
                    <Text
                      variant="title-3"
                      className="font-semibold"
                      style={statsBackground ? undefined : { color: colors.text }}
                    >
                      {stat.value}
                    </Text>
                  </View>
                ))}
              </View>
            ) : null}
            {fraction === undefined ? null : (
              <View
                testID={testID ? `${testID}-progress` : undefined}
                className="mt-4 h-2 w-full overflow-hidden rounded-full"
                style={progressBackground ? undefined : { backgroundColor: colors.track }}
              >
                {progressBackground ? (
                  <View pointerEvents="none" className="absolute inset-0 overflow-hidden rounded-full">
                    {progressBackground}
                  </View>
                ) : null}
                <View
                  testID={testID ? `${testID}-progress-fill` : undefined}
                  className={cn('h-full rounded-full', progressBackground && 'bg-primary')}
                  style={{
                    width: `${fraction * 100}%`,
                    ...(progressBackground ? {} : { backgroundColor: colors.progress }),
                  }}
                />
              </View>
            )}
          </>
        )}
      </View>
    </Animated.View>
  );
}
