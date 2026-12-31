// swipeui:quantity-button@1.2.1
import { useEffect } from 'react';
import type { ReactNode } from 'react';
import { I18nManager, View } from 'react-native';
import Animated, {
  cancelAnimation,
  LayoutAnimationConfig,
  LinearTransition,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { useCSSVariable } from 'uniwind';
import {
  Button,
  ButtonSpinner,
  BUTTON_ICON_SIZE,
  BUTTON_PALETTE,
  resolveButtonStyle,
  withAlpha,
  buttonColorVariables,
  buttonTextVariants,
  buttonVariants,
} from '@/components/swipeui/ui/button';
import type { ButtonIcon, ButtonProps } from '@/components/swipeui/ui/button';
import { Text } from '@/components/swipeui/ui/text';
import { SlotText } from '@/components/swipeui/ui/slot-text';
import { cn } from '@/components/swipeui/lib/cn';
import { useMotion } from '@/components/swipeui/lib/motion';
import type { MotionOverride } from '@/components/swipeui/lib/motion';
import { useQuantityButton } from '@/components/swipeui/ui/use-quantity-button';

export type QuantityButtonHaptics = {
  /** Impact for accepted taps. @default true */ press?: boolean;
  /** Selection tick for each held update. @default true */ repeat?: boolean;
  /** Warning when an accepted update reaches max. @default true */ limit?: boolean;
  /** Notification when work fails. @default true */ error?: boolean;
};
export type QuantityButtonProps = Pick<
  ButtonProps,
  | 'variant'
  | 'tone'
  | 'size'
  | 'shape'
  | 'highlight'
  | 'glow'
  | 'pressEffect'
  | 'disabledStyle'
  | 'disabled'
  | 'className'
  | 'style'
  | 'textClassName'
  | 'testID'
  | 'motion'
  | 'accessibilityLabel'
  | 'accessibilityHint'
> & {
  /** Controlled quantity; accept successful requests in the parent. @default undefined */ value?: number;
  /** Initial uncontrolled quantity, clamped to bounds. @default 0 */ defaultValue?: number;
  /** One persistence request per accepted user update. Return a promise for pending/rollback. Rollback never calls this again. @default undefined */ onValueChange?: (
    value: number,
  ) => void | Promise<void>;
  /** Inclusive nonnegative lower bound; zero is the Add state. @default 0 */ min?: number;
  /** Inclusive finite upper bound, at most MAX_SAFE_INTEGER. @default 99 */ max?: number;
  /** Finite increment of at least 1e-10, rounded to ten decimal places. @default 1 */ step?: number;
  /** Resting text. @default 'Add' */ addLabel?: string;
  /** Optional node or Button icon render function; centered with the current label. @default undefined */ addIcon?: ButtonIcon;
  /** Optional replacement for the decrement mark; caller can show a trash icon for the last item. @default undefined */ decrementIcon?: ButtonIcon;
  /** Spoken name for the real decrement control and its accessibility action. @default 'Decrease quantity' */ decrementLabel?: string;
  /** Compact 28pt visible surface within 44pt touch frames; text still follows size. @default false */ compact?: boolean;
  /** Enable repeating independently of press feedback. @default true */ repeatOnHold?: boolean;
  /** Milliseconds before the first held update; content timing. @default 400 */ repeatDelay?: number;
  /** Initial milliseconds between repeats; content timing. @default 180 */ repeatInterval?: number;
  /** Fastest interval in milliseconds; content timing. @default 60 */ repeatMinInterval?: number;
  /** Interval multiplier after each repeat, in (0, 1]; 1 disables acceleration. @default 0.8 */ repeatAcceleration?: number;
  /** Minimum visible asynchronous pending time in milliseconds. @default 450 */ minPending?: number;
  /** Failure feedback lifetime in milliseconds. @default 1800 */ failureDuration?: number;
  /** Text on the failed control; next minus/plus tap requests its own change. @default 'Try again' */ failureLabel?: string;
  /** Latest relevant failure; stale/unmounted work does not call it. @default undefined */ onError?: (
    error: unknown,
  ) => void;
  /** Warning haptic when an accepted update reaches max; increment remains disabled when off. @default true */ limitFeedback?: boolean;
  /** One failure shake; Reduce Motion suppresses travel. @default true */ shakeOnError?: boolean;
  /** Spring Add/stepper width on the morph role. @default true */ animateWidth?: boolean;
  /** Animate arriving side controls on the morph role. @default true */ controlsMotion?: boolean;
  /** Roll count changes with SlotText; false updates in place. @default true */ countMotion?: boolean;
  /** Global or independent press/repeat/limit/error feedback. @default true */ haptics?:
    boolean | QuantityButtonHaptics;
};

/** Leaf worklet captures primitives and one shared value, never Motion's CSS easing objects. */
function FeedbackFrame({
  failed,
  shake,
  motion,
  children,
  testID,
}: {
  failed: boolean;
  shake: boolean;
  motion?: MotionOverride;
  children: ReactNode;
  testID?: string;
}) {
  const { reduced, timing } = useMotion('press', motion);
  const progress = useSharedValue(1);
  useEffect(() => {
    cancelAnimation(progress);
    if (failed && shake && !reduced) {
      progress.set(0);
      progress.set(withTiming(1, timing));
    } else progress.set(1);
    return () => cancelAnimation(progress);
  }, [failed, shake, reduced, progress, timing]);
  const style = useAnimatedStyle(() => ({
    transform: [
      {
        translateX:
          shake && !reduced ? Math.sin(progress.get() * Math.PI * 6) * (1 - progress.get()) * 4 : 0,
      },
    ],
  }));
  return (
    <Animated.View
      style={[{ minWidth: 44, minHeight: 44, justifyContent: 'center' }, style]}
      testID={testID}
    >
      {children}
    </Animated.View>
  );
}
/** Side arrivals are leaf worklets, keeping animation frames away from the interaction owner. */
function ArrivingControl({
  direction,
  enabled,
  motion,
  children,
  compact,
}: {
  compact: boolean;
  direction: number;
  enabled: boolean;
  motion?: MotionOverride;
  children: ReactNode;
}) {
  const { reduced, spring, fade } = useMotion('morph', motion);
  const progress = useSharedValue(enabled ? 0 : 1);
  useEffect(() => {
    progress.set(enabled ? (reduced ? withTiming(1, fade) : withSpring(1, spring)) : 1);
    return () => cancelAnimation(progress);
  }, [progress, enabled, reduced, spring, fade]);
  const style = useAnimatedStyle(() => ({
    opacity: Math.max(0, Math.min(1, progress.get())),
    transform: [{ translateX: enabled && !reduced ? (1 - progress.get()) * direction * 8 : 0 }],
  }));
  return (
    <Animated.View
      style={[compact ? { minHeight: 44, justifyContent: 'center' } : undefined, style]}
    >
      {children}
    </Animated.View>
  );
}
/** Two simple stroke primitives, local to this control. */
function Sign({ plus, color, size }: { plus: boolean; color: string; size: number }) {
  return (
    <View
      accessible={false}
      style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}
    >
      <View style={{ width: size, height: 2, borderRadius: 1, backgroundColor: color }} />
      {plus ? (
        <View
          style={{
            position: 'absolute',
            width: 2,
            height: size,
            borderRadius: 1,
            backgroundColor: color,
          }}
        />
      ) : null}
    </View>
  );
}

/** A centered Add action that becomes an adjustable, serial cart stepper. */
export function QuantityButton({
  value,
  defaultValue,
  onValueChange,
  min = 0,
  max = 99,
  step = 1,
  addLabel = 'Add',
  addIcon,
  decrementIcon,
  decrementLabel = 'Decrease quantity',
  compact = false,
  repeatOnHold = true,
  repeatDelay = 400,
  repeatInterval = 180,
  repeatMinInterval = 60,
  repeatAcceleration = 0.8,
  minPending = 450,
  failureDuration = 1800,
  failureLabel = 'Try again',
  onError,
  limitFeedback = true,
  shakeOnError = true,
  animateWidth = true,
  controlsMotion = true,
  countMotion = true,
  haptics = true,
  variant = 'solid',
  tone,
  size = 'md',
  shape = 'preset',
  disabled = false,
  highlight = true,
  glow = false,
  pressEffect = 'both',
  disabledStyle = 'muted',
  className,
  textClassName,
  style,
  testID,
  motion,
  accessibilityLabel = 'Add to cart',
  accessibilityHint,
}: QuantityButtonProps) {
  const action = useQuantityButton({
    value,
    defaultValue,
    onValueChange,
    min,
    max,
    step,
    disabled,
    repeatOnHold,
    repeatDelay,
    repeatInterval,
    repeatMinInterval,
    repeatAcceleration,
    minPending,
    failureDuration,
    failureLabel,
    onError,
    limitFeedback,
    haptics,
  });
  const active = action.current > 0 || action.pending;
  const morph = useMotion('morph', motion);
  const options = {
    variant: action.failed ? ('tinted' as const) : variant,
    tone: action.failed ? ('destructive' as const) : tone,
    size,
    shape,
    disabled: Boolean(disabled),
    disabledStyle,
  };
  const variables = buttonColorVariables(options);
  const [color, fill] = useCSSVariable([variables.label, variables.fill]);
  const ink = typeof color === 'string' ? color : '';
  const solid = resolveButtonStyle(options.variant, options.tone).style === 'solid';
  const decimalPlaces = Math.max(
    ...[min, max, step].map(
      (number) => number.toFixed(10).split('.')[1]?.replace(/0+$/, '').length ?? 0,
    ),
  );
  const reservedCount =
    '8'.repeat(String(Math.trunc(max)).length) +
    (decimalPlaces ? `.${'8'.repeat(decimalPlaces)}` : '');
  const part = (suffix: string) => (testID ? `${testID}-${suffix}` : undefined);
  const layout =
    animateWidth && !morph.reduced
      ? LinearTransition.springify()
          .duration(morph.spring.duration)
          .dampingRatio(morph.spring.dampingRatio)
      : undefined;
  const common = {
    size,
    shape,
    motion,
    haptics: false,
    highlight,
    glow: false,
    pressEffect,
    disabledStyle,
    labelMorph: 'none' as const,
  };
  const change = (name: string) => {
    if (name === 'increment') action.adjust(1);
    if (name === 'decrement') action.adjust(-1);
  };
  return (
    <Animated.View
      layout={layout}
      role="group"
      accessible={false}
      className={cn(
        'max-w-full self-center overflow-hidden',
        shape === 'pill' ? 'rounded-full' : 'rounded-control',
        className,
      )}
      style={[
        glow && solid && !disabled
          ? { boxShadow: `0px 8px 20px -6px ${withAlpha(fill, 0.45)}` }
          : undefined,
        style,
      ]}
      testID={testID}
    >
      <FeedbackFrame
        failed={action.failed}
        shake={shakeOnError}
        motion={motion}
        testID={part('frame')}
      >
        <View
          testID={part('measure')}
          style={{
            alignSelf: 'center',
            minHeight: 44,
            justifyContent: 'center',
            maxWidth: active ? undefined : '100%',
          }}
        >
          {!active ? (
            <Button
              {...common}
              {...options}
              testID={part('add')}
              accessibilityLabel={action.failed ? failureLabel : accessibilityLabel}
              accessibilityHint={accessibilityHint}
              disabled={disabled || max === 0}
              textClassName={textClassName}
              className={compact ? 'min-h-0' : undefined}
              style={{ minWidth: 44, height: compact ? 28 : undefined }}
              hitSlop={compact ? { top: 8, bottom: 8 } : undefined}
              leadingIcon={action.failed ? undefined : addIcon}
              onPress={action.add}
            >
              <Text
                numberOfLines={1}
                ellipsizeMode="clip"
                style={{ textAlign: 'center' }}
                testID={part('add-label')}
              >
                {action.failed ? failureLabel : addLabel}
              </Text>
            </Button>
          ) : (
            <View
              className={cn(
                compact ? 'flex-row items-center justify-center' : buttonVariants(options),
                'px-0',
                I18nManager.isRTL && 'flex-row-reverse',
              )}
              testID={part('stepper')}
              style={{
                direction: 'ltr',
                flexDirection: I18nManager.isRTL ? 'row-reverse' : 'row',
                minWidth: 0,
                boxShadow:
                  glow && solid && !disabled
                    ? `0px 8px 20px -6px ${withAlpha(fill, 0.45)}`
                    : undefined,
              }}
            >
              {compact ? (
                <View
                  pointerEvents="none"
                  accessible={false}
                  testID={part('compact-surface')}
                  className={cn(buttonVariants(options), 'absolute inset-x-0 min-h-0 px-0')}
                  style={{ top: 8, bottom: 8 }}
                />
              ) : null}
              {highlight && solid && !disabled ? (
                <View
                  pointerEvents="none"
                  testID={part('highlight')}
                  className={cn(
                    compact ? 'absolute inset-x-0 top-2 bottom-2' : 'absolute inset-0',
                    shape === 'pill' ? 'rounded-full' : 'rounded-control',
                  )}
                  style={{
                    borderWidth: 1,
                    borderColor: 'transparent',
                    borderTopColor: BUTTON_PALETTE.highlight,
                  }}
                />
              ) : null}
              {([-1, 1] as const).map((direction) => {
                const plus = direction === 1;
                const bound = plus ? action.current >= max : action.current <= min;
                const control = (
                  <LayoutAnimationConfig skipEntering skipExiting key={direction}>
                    <ArrivingControl
                      direction={(I18nManager.isRTL ? -1 : 1) * direction}
                      enabled={controlsMotion}
                      compact={compact}
                      motion={motion}
                    >
                      <Button
                        {...common}
                        variant="ghost"
                        tone={options.tone}
                        disabled={disabled || action.pending || bound}
                        accessibilityLabel={plus ? 'Increase quantity' : decrementLabel}
                        accessibilityHint={
                          bound
                            ? plus
                              ? 'Maximum quantity reached'
                              : 'Minimum quantity reached'
                            : accessibilityHint
                        }
                        accessibilityState={{ busy: action.pending }}
                        testID={part(plus ? 'plus' : 'minus')}
                        className={cn('px-0', compact && 'min-h-0')}
                        style={{
                          width: compact ? 44 : size === 'lg' ? 52 : 48,
                          minHeight: compact ? 28 : 44,
                          height: compact ? 28 : undefined,
                        }}
                        hitSlop={compact ? { top: 8, bottom: 8 } : undefined}
                        onPressIn={() => action.startHold(direction)}
                        onPressOut={action.stopHold}
                        onTouchCancel={action.cancelHold}
                        onResponderTerminate={action.cancelHold}
                        onPress={() => action.press(direction)}
                      >
                        <View style={{ opacity: bound || disabled ? 0.4 : 1 }}>
                          {!plus && decrementIcon != null ? (
                            typeof decrementIcon === 'function' ? (
                              decrementIcon({ color: ink, size: BUTTON_ICON_SIZE[size] })
                            ) : (
                              decrementIcon
                            )
                          ) : (
                            <Sign plus={plus} color={ink} size={BUTTON_ICON_SIZE[size]} />
                          )}
                        </View>
                      </Button>
                    </ArrivingControl>
                  </LayoutAnimationConfig>
                );
                return plus ? (
                  <View
                    key={direction}
                    className={cn('flex-row items-center', I18nManager.isRTL && 'flex-row-reverse')}
                    style={{
                      direction: 'ltr',
                      flexDirection: I18nManager.isRTL ? 'row-reverse' : 'row',
                    }}
                  >
                    <View
                      accessible
                      accessibilityRole="adjustable"
                      accessibilityLabel="Quantity"
                      accessibilityHint={accessibilityHint}
                      accessibilityValue={{ min, max, now: action.current }}
                      accessibilityState={{
                        busy: action.pending,
                        disabled: disabled || action.pending || min === max,
                      }}
                      accessibilityActions={[
                        { name: 'increment', label: 'Increase quantity' },
                        { name: 'decrement', label: decrementLabel },
                      ]}
                      onAccessibilityAction={(event) => change(event.nativeEvent.actionName)}
                      testID={part('count')}
                      style={{
                        minWidth: compact ? 44 : 48,
                        minHeight: 44,
                        justifyContent: 'center',
                        alignItems: 'center',
                      }}
                    >
                      {/* Reserve only the count footprint. The live content centers independently. */}
                      <View
                        pointerEvents="none"
                        accessibilityElementsHidden
                        importantForAccessibility="no-hide-descendants"
                        style={{ opacity: 0, paddingHorizontal: 4 }}
                        testID={part('count-reserve')}
                      >
                        <Text
                          className={cn('font-mono', buttonTextVariants(options), textClassName)}
                          style={{ fontVariant: ['tabular-nums'] }}
                        >
                          {reservedCount}
                        </Text>
                        <Text
                          className={cn(buttonTextVariants(options), textClassName)}
                          style={{ height: 0 }}
                        >
                          {failureLabel}
                        </Text>
                      </View>
                      <View
                        pointerEvents="none"
                        accessibilityElementsHidden
                        importantForAccessibility="no-hide-descendants"
                        className="absolute inset-0 items-center justify-center"
                        testID={part('count-content')}
                        style={{ direction: I18nManager.isRTL ? 'rtl' : 'ltr' }}
                      >
                        {action.pending ? (
                          <ButtonSpinner
                            color={ink}
                            size={BUTTON_ICON_SIZE[size]}
                            motion={motion}
                            testID={part('spinner')}
                          />
                        ) : action.failed ? (
                          <Text
                            className={cn(buttonTextVariants(options), textClassName)}
                            testID={part('failure')}
                          >
                            {failureLabel}
                          </Text>
                        ) : (
                          <LayoutAnimationConfig skipEntering skipExiting>
                            <SlotText
                              text={String(action.current)}
                              motion={countMotion ? motion : 'none'}
                              textClassName={cn(buttonTextVariants(options), textClassName)}
                              testID={part('digits')}
                            />
                          </LayoutAnimationConfig>
                        )}
                      </View>
                    </View>
                    {control}
                  </View>
                ) : (
                  control
                );
              })}
            </View>
          )}
        </View>
      </FeedbackFrame>
    </Animated.View>
  );
}
