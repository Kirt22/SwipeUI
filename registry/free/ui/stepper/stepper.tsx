// swipeui:stepper@4.1.0
import { View } from 'react-native';
import type { StyleProp, ViewStyle } from 'react-native';
import Animated, { useAnimatedProps, useAnimatedStyle } from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';
import { useCSSVariable } from 'uniwind';
import { Pressable } from '@/components/swipeui/ui/pressable';
import { Text } from '@/components/swipeui/ui/text';
import { Progress } from '@/components/swipeui/ui/progress';
import { useMotionValue } from '@/components/swipeui/lib/use-motion-value';
import type { MotionOverride } from '@/components/swipeui/lib/motion';
import { cn } from '@/components/swipeui/lib/cn';
import { useThemeSurface } from '@/components/swipeui/lib/theme';
const AnimatedPath = Animated.createAnimatedComponent(Path);
export type StepperStep = {
  /** Stable step identifier. */ id: string;
  /** Visible step name. */ label: string;
  /** Optional caption above the step, such as Day 1. */ caption?: string;
  /** Optional explanation. */ description?: string;
  /** Application-owned completion state. */ completed?: boolean;
  /** Prevent navigating to this step. */ disabled?: boolean;
};
export type StepperProps = {
  /** Card or transparent surface. @default 'transparent' */ appearance?:
    'elevated' | 'transparent';
  /** Optional quantitative track. @default false */ showProgress?: boolean;
  /** Join stages with a rail, separated from the circles. @default true */ connectors?: boolean;
  /** Flow steps in reading order. */ steps: readonly StepperStep[];
  /** Current step index, zero based. @default 0 */ current?: number;
  /** Enables step navigation; omit for read-only flow status. */ onStepPress?: (
    index: number,
  ) => void;
  /** Layout direction. @default 'vertical' */ orientation?: 'vertical' | 'horizontal';
  /** Spoken statuses, independent of colour. */ messages?: {
    current: string;
    completed: string;
    upcoming: string;
  };
  /** Shared selection and press feel. */ motion?: MotionOverride;
  /** Action haptics. @default true */ haptics?: boolean;
  /** Root classes. */ className?: string;
  /** Native layout escape hatch. */ style?: StyleProp<ViewStyle>;
  /** Root ID. */ testID?: string;
};
function Indicator({
  filled,
  motion,
  testID,
}: {
  filled: boolean;
  motion?: MotionOverride;
  testID?: string;
}) {
  const color = String(useCSSVariable('--color-success-foreground'));
  const progress = useMotionValue(filled ? 1 : 0, 'select', motion);
  const drawn = useAnimatedProps(() => ({ strokeDashoffset: (1 - progress.get()) * 20 }));
  return (
    <View
      className={cn(
        'size-8 items-center justify-center rounded-full',
        filled ? 'bg-success' : 'border-2 border-border',
      )}
      testID={testID}
    >
      <Svg width={24} height={24} viewBox="0 0 24 24" accessible={false}>
        <AnimatedPath
          d="M6.5 12l3.5 3.5L17.5 8"
          stroke={color}
          strokeWidth={2.5}
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeDasharray={20}
          fill="none"
          animatedProps={drawn}
        />
      </Svg>
    </View>
  );
}
function Rail({
  filled,
  horizontal,
  motion,
  testID,
}: {
  filled: boolean;
  horizontal: boolean;
  motion?: MotionOverride;
  testID?: string;
}) {
  const progress = useMotionValue(filled ? 1 : 0, 'select', motion);
  const fill = useAnimatedStyle(() =>
    horizontal
      ? { width: `${progress.get() * 100}%`, height: '100%' }
      : { height: `${progress.get() * 100}%`, width: '100%' },
  );
  return (
    <View
      className={horizontal ? 'absolute h-0.5 bg-border' : 'absolute w-0.5 bg-border'}
      style={
        horizontal
          ? { top: 15, start: '50%', marginStart: 24, end: '-50%', marginEnd: 24 }
          : { top: 48, bottom: 0, start: 15 }
      }
      testID={testID}
    >
      <Animated.View className="bg-success" style={fill} />
    </View>
  );
}
/** Plain checked stages and empty future circles. Rails occupy only the gaps between indicators. */
export function Stepper({
  steps,
  appearance = 'transparent',
  showProgress = false,
  connectors = true,
  current = 0,
  onStepPress,
  orientation = 'vertical',
  messages = { current: 'Current step', completed: 'Completed', upcoming: 'Upcoming' },
  motion,
  haptics = true,
  className,
  style,
  testID,
}: StepperProps) {
  const glass = useThemeSurface('card', 'rounded-card', appearance === 'elevated');
  if (!Number.isInteger(current) || current < 0 || current >= steps.length)
    throw new RangeError('Stepper current must identify a step.');
  const horizontal = orientation === 'horizontal';
  return (
    <View
      className={cn(
        'relative gap-4',
        appearance === 'elevated' && 'rounded-card p-4 shadow-card',
        appearance === 'elevated' && !glass && 'bg-card',
        className,
      )}
      style={style}
      testID={testID}
    >
      {glass}
      {showProgress ? (
        <Progress
          value={steps.length < 2 ? 1 : current / (steps.length - 1)}
          label={`Step ${current + 1} of ${steps.length}`}
          motion={motion}
        />
      ) : null}
      <View className={horizontal ? 'flex-row' : undefined}>
        {steps.map((step, index) => {
          const filled = index <= current || Boolean(step.completed);
          const status =
            index === current ? messages.current : filled ? messages.completed : messages.upcoming;
          const content = (
            <>
              {connectors && index < steps.length - 1 ? (
                <Rail
                  filled={index < current}
                  horizontal={horizontal}
                  motion={motion}
                  testID={testID ? `${testID}-${step.id}-rail` : undefined}
                />
              ) : null}
              <View
                className={horizontal ? 'w-full items-center gap-3' : 'flex-row items-start gap-4'}
              >
                <View className={horizontal ? undefined : 'pt-2'}>
                  <Indicator
                    filled={filled}
                    motion={motion}
                    testID={testID ? `${testID}-${step.id}-indicator` : undefined}
                  />
                </View>
                <View
                  className={cn('min-w-0 gap-2', horizontal ? 'w-full items-center' : 'flex-1')}
                >
                  {step.caption ? (
                    <Text className="text-caption-1 font-semibold uppercase text-muted-foreground">
                      {step.caption}
                    </Text>
                  ) : null}
                  <Text className={cn('font-semibold', horizontal && 'text-footnote text-center')}>
                    {step.label}
                  </Text>
                  {step.description ? (
                    <Text className="text-subheadline text-muted-foreground">
                      {step.description}
                    </Text>
                  ) : null}
                </View>
              </View>
            </>
          );
          const classes = cn(
            'min-h-11',
            horizontal ? 'min-w-0 flex-1' : index < steps.length - 1 ? 'pb-8' : 'pb-2',
          );
          return onStepPress ? (
            <Pressable
              key={step.id}
              disabled={step.disabled}
              accessibilityLabel={`${step.label}, ${status}`}
              accessibilityState={{ selected: index === current }}
              motion={motion}
              haptics={haptics}
              className={classes}
              onPress={() => onStepPress(index)}
              testID={testID ? `${testID}-${step.id}` : undefined}
            >
              {content}
            </Pressable>
          ) : (
            <View
              key={step.id}
              accessible
              accessibilityLabel={`${step.label}, ${status}${step.description ? `. ${step.description}` : ''}`}
              className={classes}
              testID={testID ? `${testID}-${step.id}` : undefined}
            >
              {content}
            </View>
          );
        })}
      </View>
    </View>
  );
}
