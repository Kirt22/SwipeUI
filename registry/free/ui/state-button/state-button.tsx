// swipeui:state-button@1.1.2
import { useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { AccessibilityInfo, I18nManager, View } from 'react-native';
import Animated, {
  cancelAnimation,
  FadeIn,
  FadeInDown,
  FadeOut,
  LayoutAnimationConfig,
  LinearTransition,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { useCSSVariable } from 'uniwind';
import {
  BUTTON_ICON_SIZE,
  BUTTON_PALETTE,
  ButtonSpinner,
  buttonColorVariables,
  buttonTextVariants,
  buttonVariants,
  buttonWash,
  resolveButtonStyle,
  withAlpha,
} from '@/components/swipeui/ui/button';
import type { ButtonIcon, ButtonProps, ButtonTone, ButtonVariant } from '@/components/swipeui/ui/button';
import { BUTTON_GAP, buttonRadiusClass, useButtonGlass } from '@/components/swipeui/ui/button-styles';
import { useButtonPress } from '@/components/swipeui/ui/use-button-press';
import { IconMorph, ICON_MORPHS } from '@/components/swipeui/ui/icon-morph';
import type { IconMorphFrame, IconMorphName } from '@/components/swipeui/ui/icon-morph';
import { Pressable } from '@/components/swipeui/ui/pressable';
import { Text, TextClassContext } from '@/components/swipeui/ui/text';
import { useHaptics } from '@/components/swipeui/hooks/use-haptics';
import { cn } from '@/components/swipeui/lib/cn';
import { useMotion } from '@/components/swipeui/lib/motion';
import type { MotionOverride } from '@/components/swipeui/lib/motion';
import { useStateButton } from '@/components/swipeui/ui/use-state-button';

export type StateButtonState = {
  /** Unique graph identity. */ value: string;
  /** Visible resting label. */ label: string;
  /** Explicit destination; omit for a terminal state. @default undefined */ next?: string;
  /** Morph name, explicit morph frame, node or Button icon render function. Names use the state's graph index as a boolean endpoint. @default undefined */ icon?:
    ButtonIcon | IconMorphName | { name: IconMorphName; state: boolean | number };
  /** Override the shared surface for this state. @default inherited */ variant?: ButtonVariant;
  /** Override the shared tone for this state. @default inherited */ tone?: ButtonTone;
  /** Pending text for transitions leaving this state. @default inherited */ pendingLabel?: string;
  /** Failure text for transitions leaving this state. @default inherited */ failureLabel?: string;
  /** Require a second press before leaving; confirmation has its own label and tone. @default undefined */ confirm?: {
    /** Question shown and announced while armed. */ label: string;
    /** Tone while armed. @default 'destructive' */ tone?: ButtonTone;
  };
  /** Advance to next without running work or confirmation after this many milliseconds; paused while busy, failed, armed or disabled. @default undefined */ after?: number;
  /** Resting spoken name. @default label */ accessibilityLabel?: string;
};
export type StateButtonHaptics = {
  /** Light impact on an accepted press. @default true */ press?: boolean;
  /** Warning notification when confirmation arms. @default true */ confirm?: boolean;
  /** Success notification when work settles. @default true */ success?: boolean;
  /** Error notification on failure. @default true */ error?: boolean;
};
export type StateButtonProps = Pick<
  ButtonProps,
  | 'variant'
  | 'tone'
  | 'size'
  | 'shape'
  | 'block'
  | 'highlight'
  | 'glow'
  | 'pressEffect'
  | 'disabledStyle'
  | 'textClassName'
  | 'className'
  | 'style'
  | 'testID'
  | 'motion'
  | 'disabled'
  | 'accessibilityLabel'
  | 'accessibilityHint'
  | 'hitSlop'
> & {
  /** Nonempty graph with unique values and valid next destinations. */ states: readonly StateButtonState[];
  /** Controlled graph value. Parent must apply onValueChange, including optimistic rollback. @default undefined */ value?: string;
  /** Initial uncontrolled value. @default first state's value */ defaultValue?: string;
  /** Reports committed, optimistic, rollback and automatic changes. @default undefined */ onValueChange?: (
    value: string,
  ) => void;
  /** Work for a press transition. Automatic after transitions do not run it. @default undefined */ onTransition?: (
    next: string,
    previous: string,
  ) => void | Promise<void>;
  /** Called once when the latest transition fails. @default undefined */ onError?: (
    error: unknown,
  ) => void;
  /** Change value immediately, then restore the source on failure. @default false */ optimistic?: boolean;
  /** Pending presentation, independent of optimistic state. @default 'inline' */ pendingStyle?:
    'fold' | 'inline' | 'progress';
  /** Determinate fraction; nonfinite values become zero, finite values clamp to 0–1. @default 0 */ progress?: number;
  /** Minimum visible pending time in milliseconds. @default 450 */ minPending?: number;
  /** Pending text, overridden per state. Optimistic inline transitions retain their destination label. @default 'Working' */ pendingLabel?: string;
  /** Error text, overridden per source state. @default 'Try again' */ failureLabel?: string;
  /** Error visibility in milliseconds. @default 1800 */ failureDuration?: number;
  /** Tone during failure feedback. @default 'destructive' */ failureTone?: ButtonTone;
  /** Shake once on failure; suppressed with Reduce Motion. @default true */ shakeOnError?: boolean;
  /** Press while failed retries the original transition, bypassing its already accepted confirmation. @default true */ retryOnPress?: boolean;
  /** Second-press confirmation window in milliseconds. @default 3000 */ confirmWindow?: number;
  /** Animate icon geometry; false swaps endpoints. @default true */ iconMorph?: boolean;
  /** IconMorph one-shot effects. @default true */ effects?: boolean;
  /** Animate label arrival; false updates in place. @default true */ labelMorph?: boolean;
  /** Spring label-driven width and fold changes. Reduce Motion holds width during folds. @default true */ animateWidth?: boolean;
  /** Reserve every label's width instead of fitting the current label. @default false */ reserveLabelWidth?: boolean;
  /** Global or per-feature feedback. @default true */ haptics?: boolean | StateButtonHaptics;
};

const MIN_HEIGHT = { sm: 36, md: 44, lg: 52 } as const;
/** One decorative error mark, drawn with the existing icon engine. */
const FAILURE_FRAME: IconMorphFrame = [
  ['arc', 12, 12, 9, 0, 360],
  ['line', 8.5, 8.5, 15.5, 15.5],
  ['line', 15.5, 8.5, 8.5, 15.5],
];
const FAILURE_ICON = { frames: [FAILURE_FRAME, FAILURE_FRAME] };

// Leaf styles capture only primitives/shared values. Motion's CSS LinearEasing objects never
// enter a UI closure, and JavaScript never reads back a newly written shared value.
function Shake({
  failed,
  enabled,
  motion,
  children,
  testID,
}: {
  failed: boolean;
  enabled: boolean;
  motion?: MotionOverride;
  children: ReactNode;
  testID?: string;
}) {
  const { reduced, timing } = useMotion('press', motion);
  const time = useSharedValue(1);
  useEffect(() => {
    cancelAnimation(time);
    if (failed && enabled && !reduced) {
      time.set(0);
      time.set(withTiming(1, timing));
    } else time.set(1);
    return () => cancelAnimation(time);
  }, [enabled, failed, reduced, time, timing]);
  const style = useAnimatedStyle(() => ({
    transform: [
      {
        translateX:
          enabled && !reduced ? Math.sin(time.get() * Math.PI * 6) * (1 - time.get()) * 4 : 0,
      },
    ],
  }));
  return (
    <Animated.View style={style} testID={testID}>
      {children}
    </Animated.View>
  );
}
function ProgressFill({
  progress,
  color,
  motion,
  testID,
}: {
  progress: number;
  color: string;
  motion?: MotionOverride;
  testID?: string;
}) {
  const { reduced, timing } = useMotion('number', motion);
  const fraction = useSharedValue(progress);
  useEffect(() => {
    fraction.set(reduced ? progress : withTiming(progress, timing));
    return () => cancelAnimation(fraction);
  }, [fraction, progress, reduced, timing]);
  const style = useAnimatedStyle(() => ({ width: `${fraction.get() * 100}%` }));
  return (
    <Animated.View
      pointerEvents="none"
      accessible={false}
      testID={testID}
      className="absolute bottom-0 top-0"
      style={[
        {
          // Physical anchoring avoids native logical-edge swapping twice in RTL.
          left: I18nManager.isRTL ? undefined : 0,
          right: I18nManager.isRTL ? 0 : undefined,
          backgroundColor: color,
          opacity: 0.2,
        },
        style,
      ]}
    />
  );
}

/** A graph-driven action with optimistic rollback, confirmation and feedback on the control. */
export function StateButton({
  states,
  value,
  defaultValue,
  onValueChange,
  onTransition,
  onError,
  optimistic = false,
  pendingStyle = 'inline',
  progress = 0,
  minPending = 450,
  pendingLabel = 'Working',
  failureLabel = 'Try again',
  failureDuration = 1800,
  failureTone = 'destructive',
  shakeOnError = true,
  retryOnPress = true,
  confirmWindow = 3000,
  iconMorph = true,
  effects = true,
  labelMorph = true,
  animateWidth = true,
  reserveLabelWidth = false,
  haptics = true,
  variant = 'solid',
  tone,
  size = 'md',
  shape = 'preset',
  block = false,
  highlight = true,
  glow = false,
  pressEffect = 'both',
  disabledStyle = 'muted',
  textClassName,
  className,
  style,
  testID,
  motion,
  disabled = false,
  accessibilityLabel,
  accessibilityHint,
  hitSlop,
}: StateButtonProps) {
  const action = useStateButton({
    states,
    value,
    defaultValue,
    onValueChange,
    onTransition,
    onError,
    optimistic,
    minPending,
    failureDuration,
    retryOnPress,
    confirmWindow,
    disabled,
  });
  const pending = action.status === 'pending',
    failed = action.status === 'error';
  const source = action.transition?.from ?? action.state;
  const label = failed
    ? (source.failureLabel ?? failureLabel)
    : action.confirming
      ? (action.state.confirm?.label ?? action.state.label)
      : pending && (!optimistic || pendingStyle === 'progress')
        ? (source.pendingLabel ?? pendingLabel)
        : action.state.label;
  const name =
    pending || failed || action.confirming
      ? label
      : (action.state.accessibilityLabel ?? accessibilityLabel ?? label);
  const previousName = useRef(name);
  useEffect(() => {
    if (previousName.current !== name) AccessibilityInfo.announceForAccessibility(name);
    previousName.current = name;
  }, [name]);
  const fraction = Number.isFinite(progress) ? Math.max(0, Math.min(1, progress)) : 0;
  const quarter = useRef(0);
  useEffect(() => {
    if (!pending || pendingStyle !== 'progress') {
      quarter.current = 0;
      return;
    }
    const next = Math.floor(fraction * 4);
    if (next > quarter.current && next > 0)
      AccessibilityInfo.announceForAccessibility(`${next * 25}%`);
    quarter.current = Math.max(quarter.current, next);
  }, [fraction, pending, pendingStyle]);
  const pressFeedback = useHaptics(
    typeof haptics === 'boolean' ? haptics : (haptics.press ?? true),
  );
  const confirmFeedback = useHaptics(
    typeof haptics === 'boolean' ? haptics : (haptics.confirm ?? true),
  );
  const successFeedback = useHaptics(
    typeof haptics === 'boolean' ? haptics : (haptics.success ?? true),
  );
  const errorFeedback = useHaptics(
    typeof haptics === 'boolean' ? haptics : (haptics.error ?? true),
  );
  const previousStatus = useRef(action.status),
    previousConfirm = useRef(action.confirming);
  useEffect(() => {
    if (previousStatus.current !== action.status) {
      if (action.status === 'success') successFeedback.notification('success');
      if (action.status === 'error') errorFeedback.notification('error');
    }
    if (action.confirming && !previousConfirm.current) confirmFeedback.notification('warning');
    previousStatus.current = action.status;
    previousConfirm.current = action.confirming;
  }, [action.status, action.confirming, successFeedback, errorFeedback, confirmFeedback]);
  const morph = useMotion('morph', motion);
  // Match the red-label Unfollow confirmation even when the source is solid.
  const controlVariant = failed ? 'tinted' : (action.state.variant ?? variant);
  const controlTone = failed
    ? failureTone
    : action.confirming
      ? (action.state.confirm?.tone ?? 'destructive')
      : (action.state.tone ?? tone);
  const options = {
    variant: controlVariant,
    tone: controlTone,
    size,
    shape,
    block,
    disabled: Boolean(disabled),
    disabledStyle,
  };
  const folded = pending && pendingStyle === 'fold' && !morph.reduced;
  const { surface, ink } = useButtonGlass(
    { ...options, shape: folded ? 'pill' : shape },
    !disabled,
  );
  const variables = buttonColorVariables(ink);
  const [color, fill] = useCSSVariable([variables.label, variables.fill]);
  const iconColor = typeof color === 'string' ? color : '';
  const solid = resolveButtonStyle(controlVariant, controlTone).style === 'solid';
  const wash = buttonWash(controlVariant, controlTone);
  const press = useButtonPress({
    wash: !action.disabled && (pressEffect === 'both' || pressEffect === 'wash'),
    washOpacity: wash.opacity,
    plain: controlVariant === 'plain',
    nudge: false,
    motion,
  });
  const scales = pressEffect === 'both' || pressEffect === 'scale';
  const noScale: MotionOverride =
    typeof motion === 'string' ? { feel: motion, pressScale: 1 } : { ...motion, pressScale: 1 };
  const hiddenLabel = pending && pendingStyle === 'fold';
  const displayLabel = hiddenLabel ? source.label : label;
  const [labelHeight, setLabelHeight] = useState(0);
  const icon = action.state.icon;
  const morphIcon =
    typeof icon === 'string' && icon in ICON_MORPHS
      ? { name: icon as IconMorphName, state: states.indexOf(action.state) > 0 }
      : icon && typeof icon === 'object' && 'name' in icon && 'state' in icon
        ? icon
        : undefined;
  const node = morphIcon ? (
    <IconMorph
      {...morphIcon}
      size={BUTTON_ICON_SIZE[size]}
      color={iconColor}
      effects={effects}
      motion={iconMorph ? motion : 'none'}
      testID={testID ? `${testID}-icon` : undefined}
    />
  ) : typeof icon === 'function' ? (
    icon({ color: iconColor, size: BUTTON_ICON_SIZE[size] })
  ) : (
    (icon as ReactNode)
  );
  const layout = animateWidth
    ? LinearTransition.springify()
        .duration(morph.spring.duration)
        .dampingRatio(morph.spring.dampingRatio)
    : undefined;
  const enter = morph.reduced
    ? FadeIn.duration(morph.fade.duration)
    : FadeInDown.springify()
        .duration(morph.spring.duration)
        .dampingRatio(morph.spring.dampingRatio)
        .withInitialValues({ opacity: 0, transform: [{ translateY: 8 }] });
  const radius = buttonRadiusClass(folded ? 'pill' : shape);
  const part = (suffix: string) => (testID ? `${testID}-${suffix}` : undefined);
  return (
    <View className={cn('max-w-full', block ? 'self-stretch' : 'self-start')}>
      <Shake failed={failed} enabled={shakeOnError} motion={motion} testID={part('frame')}>
        <TextClassContext.Provider value={cn(buttonTextVariants(ink), textClassName)}>
          <Pressable
            layout={layout}
            haptics={false}
            motion={scales ? motion : noScale}
            testID={testID}
            accessibilityRole={states.length === 2 ? 'togglebutton' : 'button'}
            accessibilityLabel={name}
            accessibilityHint={accessibilityHint}
            accessibilityState={{
              checked: states.length === 2 ? action.current !== states[0]?.value : undefined,
              busy: pending,
              disabled: action.disabled,
            }}
            accessibilityValue={
              pending && pendingStyle === 'progress'
                ? { min: 0, max: 100, now: Math.round(fraction * 100) }
                : undefined
            }
            disabled={action.disabled}
            hitSlop={hitSlop ?? (size === 'sm' ? { top: 4, bottom: 4 } : undefined)}
            onPressIn={press.onPressIn}
            onPressOut={press.onPressOut}
            onPress={() => {
              pressFeedback.impact();
              action.press();
            }}
            className={cn(
              buttonVariants({ ...options, block: block && !folded }),
              'overflow-hidden',
              radius,
              surface && 'relative',
              !disabled && 'disabled:opacity-100',
              folded && 'min-w-0 px-0',
              className,
            )}
            style={[
              folded
                ? { width: Math.max(MIN_HEIGHT[size], labelHeight), alignSelf: 'center' }
                : undefined,
              glow && solid && !disabled
                ? { boxShadow: `0px 8px 20px -6px ${withAlpha(fill, 0.45)}` }
                : undefined,
              style,
            ]}
          >
            {surface}
            {pending && pendingStyle === 'progress' ? (
              <ProgressFill
                progress={fraction}
                color={iconColor}
                motion={motion}
                testID={part('progress')}
              />
            ) : null}
            {pressEffect === 'wash' || pressEffect === 'both' ? (
              <Animated.View
                pointerEvents="none"
                className={cn('absolute inset-0', radius, wash.className)}
                style={press.washStyle}
                testID={part('wash')}
              />
            ) : null}
            {highlight && solid && !disabled && !surface ? (
              <View
                pointerEvents="none"
                testID={part('highlight')}
                className={cn('absolute inset-0', radius)}
                style={{
                  borderWidth: 1,
                  borderColor: 'transparent',
                  borderTopColor: BUTTON_PALETTE.highlight,
                }}
              />
            ) : null}
            <Animated.View
              pointerEvents="none"
              className={cn(
                'min-w-0 max-w-full shrink flex-row items-center justify-center',
                BUTTON_GAP[size],
              )}
              style={[
                press.contentStyle,
                hiddenLabel ? { opacity: 0, width: folded ? 0 : undefined } : undefined,
              ]}
            >
              {node != null ? (
                <LayoutAnimationConfig skipEntering skipExiting>
                  <Animated.View
                    key={morphIcon?.name ?? action.state.value}
                    entering={iconMorph ? FadeIn.duration(morph.fade.duration) : undefined}
                    exiting={iconMorph ? FadeOut.duration(morph.exit.duration) : undefined}
                    style={pending || failed ? { position: 'absolute', opacity: 0 } : undefined}
                  >
                    {node}
                  </Animated.View>
                </LayoutAnimationConfig>
              ) : null}
              {failed ? (
                <LayoutAnimationConfig skipEntering skipExiting>
                  <Animated.View
                    entering={iconMorph ? FadeIn.duration(morph.fade.duration) : undefined}
                    exiting={iconMorph ? FadeOut.duration(morph.exit.duration) : undefined}
                  >
                    <IconMorph
                      name={FAILURE_ICON}
                      size={BUTTON_ICON_SIZE[size]}
                      color={iconColor}
                      effects={false}
                      motion={iconMorph ? motion : 'none'}
                      testID={part('failure-icon')}
                    />
                  </Animated.View>
                </LayoutAnimationConfig>
              ) : null}
              {pending && pendingStyle === 'inline' ? (
                <ButtonSpinner
                  color={iconColor}
                  size={BUTTON_ICON_SIZE[size]}
                  motion={motion}
                  testID={part('spinner')}
                />
              ) : null}
              <View
                testID={part('measure')}
                onLayout={(event) => setLabelHeight(event.nativeEvent.layout.height)}
                style={{ minWidth: 0, flexShrink: 1 }}
              >
                {reserveLabelWidth ? (
                  <View
                    pointerEvents="none"
                    accessibilityElementsHidden
                    importantForAccessibility="no-hide-descendants"
                    style={{ height: 0, opacity: 0 }}
                  >
                    {[
                      pendingLabel,
                      failureLabel,
                      ...states.flatMap((entry) => [
                        entry.label,
                        entry.pendingLabel,
                        entry.failureLabel,
                        entry.confirm?.label,
                      ]),
                    ]
                      .filter((text): text is string => text !== undefined)
                      .map((text, index) => (
                        <Text key={index} numberOfLines={1} style={{ height: 0 }}>
                          {text}
                        </Text>
                      ))}
                  </View>
                ) : null}
                <LayoutAnimationConfig skipEntering skipExiting>
                  <Animated.View
                    key={labelMorph ? displayLabel : 'label'}
                    entering={labelMorph ? enter : undefined}
                    exiting={labelMorph ? FadeOut.duration(morph.exit.duration) : undefined}
                  >
                    <Text numberOfLines={1} ellipsizeMode="clip" testID={part('label')}>
                      {displayLabel}
                    </Text>
                  </Animated.View>
                </LayoutAnimationConfig>
              </View>
            </Animated.View>
            {hiddenLabel ? (
              <View pointerEvents="none" className="absolute inset-0 items-center justify-center">
                <ButtonSpinner
                  color={iconColor}
                  size={BUTTON_ICON_SIZE[size]}
                  motion={motion}
                  testID={part('spinner')}
                />
              </View>
            ) : null}
          </Pressable>
        </TextClassContext.Provider>
      </Shake>
    </View>
  );
}
