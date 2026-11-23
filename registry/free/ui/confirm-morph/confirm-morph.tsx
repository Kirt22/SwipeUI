// swipeui:confirm-morph@2.2.0
import { useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { AccessibilityInfo, I18nManager, View } from 'react-native';
import Svg, { Rect } from 'react-native-svg';
import Animated, {
  FadeIn,
  FadeInDown,
  FadeOut,
  LayoutAnimationConfig,
  LinearTransition,
  useAnimatedProps,
  useAnimatedStyle,
} from 'react-native-reanimated';
import type { SharedValue } from 'react-native-reanimated';
import { useCSSVariable } from 'uniwind';
import {
  Button,
  BUTTON_ICON_SIZE,
  buttonColorVariables,
  buttonTextVariants,
  buttonVariants,
} from '@/components/swipeui/ui/button';
import type { ButtonProps } from '@/components/swipeui/ui/button';
import { Text } from '@/components/swipeui/ui/text';
import { cn } from '@/components/swipeui/lib/cn';
import { useMotion } from '@/components/swipeui/lib/motion';
import type { MotionOverride } from '@/components/swipeui/lib/motion';
import { useConfirmMorph } from '@/components/swipeui/ui/use-confirm-morph';

export type ConfirmMorphState =
  'idle' | 'armed' | 'pending' | 'success' | 'error' | 'undo-pending' | 'undo-error' | 'undone';
export type ConfirmMorphHaptics = {
  /** Warning notification when armed. @default true */ arm?: boolean;
  /** Accelerating selection ticks during a hold. @default true */ hold?: boolean;
  /** Success/error notifications for confirmation and undo. @default true */ result?: boolean;
};
export type ConfirmMorphLabels = {
  /** Split confirmation label. @default 'Confirm' */ confirm?: string;
  /** Second-tap instruction. @default 'Tap again to <label>' */ tapAgain?: string;
  /** Hold instruction after arming. @default 'Hold to confirm' */ hold?: string;
  /** Cancellation label. @default 'Cancel' */ cancel?: string;
  /** Pending confirmation. @default 'Working' */ pending?: string;
  /** Confirmation success. @default 'Done' */ success?: string;
  /** Confirmation retry. @default 'Try again' */ error?: string;
  /** Undo action. @default 'Undo' */ undo?: string;
  /** Pending undo. @default 'Restoring' */ undoPending?: string;
  /** Failed undo retry. @default 'Retry undo' */ undoError?: string;
  /** Undo success. @default 'Restored' */ undone?: string;
};
export type ConfirmMorphProps = Pick<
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
  | 'leadingIcon'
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
  /** Resting action label. */ label: string;
  /** Work called only after confirmation or the direct accessibility action. */ onConfirm: () => void | Promise<void>;
  /** Optional asynchronous reversal. @default undefined */ onUndo?: () => void | Promise<void>;
  /** Latest confirmation or undo failure. @default undefined */ onError?: (error: unknown) => void;
  /** Confirmation interaction; hold first arms, then requires a continuous hold. @default 'split' */ confirmStyle?:
    'split' | 'tap-again' | 'hold';
  /** Controlled lifecycle; apply onStateChange to accept changes. External changes invalidate pending UI settlement, not underlying work. @default undefined */ state?: ConfirmMorphState;
  /** Initial uncontrolled lifecycle. @default 'idle' */ defaultState?: ConfirmMorphState;
  /** Lifecycle changes requested by user actions, work and clocks. @default undefined */ onStateChange?: (
    state: ConfirmMorphState,
  ) => void;
  /** Armed lifetime in milliseconds; expiry cancels an unfinished hold. @default 4000 */ confirmWindow?: number;
  /** Undo lifetime in milliseconds. A failed undo opens a fresh retry window. @default 5000 */ undoWindow?: number;
  /** Continuous hold threshold in milliseconds, independent of motion. @default 1200 */ holdDuration?: number;
  /** Minimum pending visibility for confirmation and undo, in milliseconds. @default 450 */ minPending?: number;
  /** Success without undo, restored and confirmation-error visibility in milliseconds. @default 1800 */ resetAfter?: number;
  /** Remaining-time outline for arming and undo; clocks still expire when hidden. @default true */ outlineTimer?: boolean;
  /** Countdown stroke color for confirmation and Undo. Accepts a resolved color; otherwise uses the primary theme token. @default primary token */ outlineTimerColor?: string;
  /** Show the meaningful hold fill; threshold and ticks remain independent. @default true */ holdFill?: boolean;
  /** Separate Cancel and Confirm from the centered resting action; Reduce Motion removes travel. @default true */ splitMotion?: boolean;
  /** Animate changing labels; reserved widths remain. @default true */ labelMorph?: boolean;
  /** Retry accepted confirmation or undo while failure is visible. @default true */ retryOnPress?: boolean;
  /** Independent text for every step. @default built-in labels */ labels?: ConfirmMorphLabels;
  /** Legacy split label, overridden by labels.confirm. @default 'Confirm' */ confirmLabel?: string;
  /** Legacy success label, overridden by labels.success. @default 'Done' */ successLabel?: string;
  /** Legacy error label, overridden by labels.error. @default 'Try again' */ errorLabel?: string;
  /** Global or independent arm, hold and result feedback. @default true */ haptics?:
    boolean | ConfirmMorphHaptics;
};
const AnimatedRect = Animated.createAnimatedComponent(Rect);

/** Rounded border geometry; the stroke stays inside the measured plain view. */
export function confirmOutlineGeometry(width: number, height: number, radius: number) {
  const w = Math.max(0, width - 2),
    h = Math.max(0, height - 2);
  const r = Math.max(0, Math.min(radius - 1, w / 2, h / 2));
  return { width: w, height: h, radius: r, perimeter: 2 * (w + h - 4 * r) + 2 * Math.PI * r };
}
function Outline({
  progress,
  width,
  height,
  radius,
  color,
  testID,
}: {
  progress: SharedValue<number>;
  width: number;
  height: number;
  radius: number;
  color: string;
  testID?: string;
}) {
  const geometry = confirmOutlineGeometry(width, height, radius);
  const perimeter = geometry.perimeter;
  const animatedProps = useAnimatedProps(() => ({
    strokeDashoffset: perimeter * (1 - Math.max(0, Math.min(1, progress.get()))),
  }));
  return (
    <View pointerEvents="none" accessible={false} className="absolute inset-0" testID={testID}>
      <Svg width="100%" height="100%" accessible={false}>
        <AnimatedRect
          x={1}
          y={1}
          width={geometry.width}
          height={geometry.height}
          rx={geometry.radius}
          fill="none"
          stroke={color}
          strokeWidth={2}
          strokeDasharray={[perimeter, perimeter]}
          animatedProps={animatedProps}
          testID={testID ? `${testID}-stroke` : undefined}
        />
      </Svg>
    </View>
  );
}
function HoldFill({
  progress,
  color,
  testID,
}: {
  progress: SharedValue<number>;
  color: string;
  testID?: string;
}) {
  const style = useAnimatedStyle(() => ({
    width: `${Math.max(0, Math.min(1, progress.get())) * 100}%`,
  }));
  return (
    <Animated.View
      pointerEvents="none"
      accessible={false}
      testID={testID}
      className="absolute bottom-0 top-0"
      style={[
        {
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
/** Layout motion lives on each slot; the measured border remains a plain inner view. */
function SplitSlot({
  open,
  side,
  split,
  animate,
  motion,
  children,
  testID,
}: {
  open: boolean;
  side: 'main' | 'cancel';
  split: boolean;
  animate: boolean;
  motion?: MotionOverride;
  children: ReactNode;
  testID?: string;
}) {
  const morph = useMotion('morph', motion);
  const cancel = side === 'cancel';
  const rtl = I18nManager.isRTL;
  const edge = cancel ? (rtl ? 'flex-end' : 'flex-start') : rtl ? 'flex-start' : 'flex-end';
  const layout =
    split && animate && !morph.reduced
      ? LinearTransition.springify()
          .duration(morph.spring.duration)
          .dampingRatio(morph.spring.dampingRatio)
      : undefined;
  return (
    <Animated.View
      layout={layout}
      testID={testID}
      style={{
        width: split ? '50%' : '100%',
        minWidth: 0,
        paddingHorizontal: split ? 4 : 0,
        alignSelf: split && open ? edge : 'center',
        position: cancel ? 'absolute' : 'relative',
        top: cancel ? 0 : undefined,
        opacity: cancel && !open ? 0 : 1,
      }}
      pointerEvents={cancel && !open ? 'none' : 'auto'}
      accessibilityElementsHidden={cancel && !open}
      importantForAccessibility={cancel && !open ? 'no-hide-descendants' : 'auto'}
    >
      {children}
    </Animated.View>
  );
}
function Label({
  text,
  animate,
  motion,
  testID,
}: {
  text: string;
  animate: boolean;
  motion?: MotionOverride;
  testID?: string;
}) {
  const morph = useMotion('morph', motion);
  const entering = morph.reduced
    ? FadeIn.duration(morph.fade.duration)
    : FadeInDown.springify()
        .duration(morph.spring.duration)
        .dampingRatio(morph.spring.dampingRatio)
        .withInitialValues({ opacity: 0, transform: [{ translateY: 8 }] });
  return (
    <View className="min-w-0 max-w-full shrink">
      <LayoutAnimationConfig skipEntering skipExiting>
        <Animated.View
          key={animate ? text : 'label'}
          entering={animate ? entering : undefined}
          exiting={animate ? FadeOut.duration(morph.exit.duration) : undefined}
        >
          <Text
            testID={testID}
            numberOfLines={1}
            ellipsizeMode="clip"
            style={{ textAlign: 'center' }}
          >
            {text}
          </Text>
        </Animated.View>
      </LayoutAnimationConfig>
    </View>
  );
}

/** Centered inline confirmation with safety clocks and a separate timed Undo pill. */
export function ConfirmMorph({
  label,
  confirmStyle = 'split',
  state,
  defaultState,
  onStateChange,
  onConfirm,
  onUndo,
  onError,
  confirmWindow = 4000,
  undoWindow = 5000,
  holdDuration = 1200,
  minPending = 450,
  resetAfter = 1800,
  outlineTimer = true,
  outlineTimerColor,
  holdFill = true,
  splitMotion = true,
  labelMorph = true,
  retryOnPress = true,
  labels,
  confirmLabel = 'Confirm',
  successLabel = 'Done',
  errorLabel = 'Try again',
  haptics = true,
  variant = 'solid',
  tone = 'destructive',
  size = 'md',
  shape = 'preset',
  block = false,
  disabled = false,
  motion,
  testID,
  className,
  style,
  accessibilityLabel,
  accessibilityHint,
  leadingIcon,
  ...props
}: ConfirmMorphProps) {
  const action = useConfirmMorph({
    state,
    defaultState,
    onStateChange,
    onConfirm,
    onUndo,
    onError,
    confirmWindow,
    undoWindow,
    holdDuration,
    confirmStyle,
    minPending,
    resetAfter,
    disabled,
    haptics,
  });
  const words = {
    confirm: confirmLabel,
    tapAgain: `Tap again to ${label.charAt(0).toLowerCase()}${label.slice(1)}`,
    hold: 'Hold to confirm',
    cancel: 'Cancel',
    pending: 'Working',
    success: successLabel,
    error: errorLabel,
    undo: 'Undo',
    undoPending: 'Restoring',
    undoError: 'Retry undo',
    undone: 'Restored',
    ...labels,
  };
  const armed = action.state === 'armed';
  const pending = action.state === 'pending' || action.state === 'undo-pending';
  const mainFailed = action.state === 'error';
  const failed = action.state === 'error' || action.state === 'undo-error';
  const undo = Boolean(onUndo) && ['success', 'undo-pending', 'undo-error'].includes(action.state);
  const mainLabel = armed
    ? words[confirmStyle === 'split' ? 'confirm' : confirmStyle === 'hold' ? 'hold' : 'tapAgain']
    : action.state === 'idle'
      ? label
      : action.state === 'error'
        ? words.error
        : action.state === 'undone'
          ? words.undone
          : action.state === 'pending'
            ? words.pending
            : words.success;
  const undoLabel =
    action.state === 'undo-pending'
      ? words.undoPending
      : action.state === 'undo-error'
        ? words.undoError
        : words.undo;
  const announcement = undo && (pending || failed) ? undoLabel : mainLabel;
  const previous = useRef(announcement);
  useEffect(() => {
    if (previous.current !== announcement) AccessibilityInfo.announceForAccessibility(announcement);
    previous.current = announcement;
  }, [announcement]);
  const feedback =
    !disabled &&
    (mainFailed
      ? 'destructive'
      : undo || action.state === 'success' || action.state === 'undone'
        ? 'success'
        : undefined);
  const controlVariant = mainFailed ? 'tinted' : variant;
  const controlTone =
    mainFailed || (armed && confirmStyle === 'tap-again')
      ? 'destructive'
      : undo || action.state === 'success' || action.state === 'undone'
        ? 'success'
        : tone;
  const variables = buttonColorVariables({ variant: controlVariant, tone: controlTone });
  const color = useCSSVariable(variables.label);
  const primary = useCSSVariable('--color-primary');
  const timerColor = outlineTimerColor ?? String(primary);
  const demoRadius = useCSSVariable('--radius-demo-action');
  const radii = useCSSVariable([
    '--radius-control',
    '--radius-sm',
    '--radius-md',
    '--radius-lg',
    '--radius-xl',
  ]);
  const names = ['--radius-control', '--radius-sm', '--radius-md', '--radius-lg', '--radius-xl'];
  const radiusValues = new Map(names.map((name, index) => [name, radii[index]]));
  let radiusToken: unknown = radii[0];
  for (let depth = 0; depth < names.length && typeof radiusToken === 'string'; depth++) {
    const reference = /^var\((--radius-[a-z]+)\)$/.exec(radiusToken.trim());
    if (!reference?.[1]) break;
    radiusToken = radiusValues.get(reference[1]);
  }
  const ink = typeof color === 'string' ? color : '';
  const [frame, setFrame] = useState({ width: 0, height: 0 });
  const [undoFrame, setUndoFrame] = useState({ width: 0, height: 0 });
  const radius =
    shape === 'pill' || (shape === 'demo' && demoRadius == null)
      ? frame.height / 2
      : parseFloat(String(shape === 'demo' ? demoRadius : radiusToken)) || 0;
  const part = (suffix: string) => (testID ? `${testID}-${suffix}` : undefined);
  const shared = {
    ...props,
    size,
    shape,
    motion,
    haptics: false,
    disabled,
    labelMorph: 'none' as const,
    // Slot destinations use physical coordinates; content keeps its reading direction.
    style: { direction: I18nManager.isRTL ? ('rtl' as const) : ('ltr' as const) },
  };
  const inactive =
    disabled ||
    pending ||
    action.state === 'success' ||
    action.state === 'undone' ||
    action.state === 'undo-error' ||
    (failed && !retryOnPress);
  return (
    <View
      className={cn('w-full max-w-full', className)}
      style={style}
      testID={part('root')}
      onAccessibilityEscape={armed ? action.cancel : undefined}
    >
      <View className="w-full" style={{ direction: 'ltr' }} testID={part('row')}>
        {confirmStyle === 'split' ? (
          <SplitSlot
            side="cancel"
            split
            open={armed}
            animate={splitMotion}
            motion={motion}
            testID={part('cancel-slot')}
          >
            <Button
              {...shared}
              block
              variant="outline"
              tone="neutral"
              testID={part('cancel')}
              onPress={action.cancel}
              onAccessibilityEscape={action.cancel}
            >
              {words.cancel}
            </Button>
          </SplitSlot>
        ) : null}
        <SplitSlot
          side="main"
          split={confirmStyle === 'split'}
          open={armed}
          animate={splitMotion}
          motion={motion}
          testID={part('main-slot')}
        >
          <View
            className={cn(
              'overflow-hidden',
              shape === 'demo'
                ? 'rounded-demo-action'
                : shape === 'pill'
                  ? 'rounded-full'
                  : 'rounded-control',
            )}
            style={{ minWidth: 0 }}
            onLayout={(e) =>
              setFrame({ width: e.nativeEvent.layout.width, height: e.nativeEvent.layout.height })
            }
            testID={part('measure')}
          >
            <Button
              {...shared}
              block={block}
              className={cn(
                'w-full overflow-hidden',
                !disabled && 'opacity-100 disabled:opacity-100',
              )}
              variant={controlVariant}
              tone={controlTone}
              glassStatus={feedback || undefined}
              disabled={inactive}
              disabledStyle={!disabled && inactive ? 'dim' : props.disabledStyle}
              loading={action.state === 'pending'}
              leadingIcon={
                leadingIcon == null
                  ? undefined
                  : (iconProps) => (
                      <View style={{ flexShrink: 0 }}>
                        {typeof leadingIcon === 'function' ? leadingIcon(iconProps) : leadingIcon}
                      </View>
                    )
              }
              testID={testID}
              accessibilityLabel={
                action.state === 'idle' ? (accessibilityLabel ?? label) : mainLabel
              }
              accessibilityHint={
                accessibilityHint ?? (armed && confirmStyle === 'hold' ? words.hold : undefined)
              }
              onAccessibilityEscape={armed ? action.cancel : undefined}
              accessibilityActions={
                !inactive
                  ? [
                      { name: 'confirm', label: `Confirm ${label}` },
                      ...(armed ? [{ name: 'escape', label: words.cancel }] : []),
                    ]
                  : []
              }
              onAccessibilityAction={(e) => {
                if (e.nativeEvent.actionName === 'confirm') action.run();
                if (e.nativeEvent.actionName === 'escape') action.cancel();
              }}
              onPressIn={armed && confirmStyle === 'hold' ? action.startHold : undefined}
              onPressOut={confirmStyle === 'hold' ? action.stopHold : undefined}
              onPress={() => {
                if (action.state === 'idle') action.arm();
                else if (action.state === 'error' || (armed && confirmStyle !== 'hold'))
                  action.run();
              }}
            >
              <Label text={mainLabel} animate={labelMorph} motion={motion} testID={part('label')} />
            </Button>
            {armed && confirmStyle === 'hold' && holdFill ? (
              <HoldFill progress={action.hold} color={ink} testID={part('hold-fill')} />
            ) : null}
            {armed && outlineTimer ? (
              <Outline
                progress={action.outline}
                {...frame}
                radius={radius}
                color={timerColor}
                testID={part('outline')}
              />
            ) : null}
          </View>
        </SplitSlot>
      </View>
      {undo ? (
        <View className="mt-2 self-center">
          <View
            className={cn(
              buttonVariants({ variant: 'ghost', size, shape: 'pill' }),
              'h-0 min-h-0 opacity-0',
            )}
            accessibilityElementsHidden
            importantForAccessibility="no-hide-descendants"
            pointerEvents="none"
            testID={part('undo-reserve')}
          >
            <View style={{ width: BUTTON_ICON_SIZE[size] + 8, height: 0 }} />
            <View>
              {[words.undo, words.undoPending, words.undoError].map((text, index) => (
                <Text
                  key={index}
                  className={cn(buttonTextVariants({ size }), props.textClassName)}
                  numberOfLines={1}
                  style={{ height: 0 }}
                >
                  {text}
                </Text>
              ))}
            </View>
          </View>
          <View
            className="overflow-hidden rounded-full"
            testID={part('undo-measure')}
            onLayout={(e) =>
              setUndoFrame({
                width: e.nativeEvent.layout.width,
                height: e.nativeEvent.layout.height,
              })
            }
          >
            <Button
              {...shared}
              shape="pill"
              variant={action.state === 'undo-error' ? 'tinted' : 'outline'}
              tone={action.state === 'undo-error' ? 'destructive' : 'neutral'}
              glassStatus={!disabled && action.state === 'undo-error' ? 'destructive' : undefined}
              loading={action.state === 'undo-pending'}
              disabled={disabled || (failed && !retryOnPress)}
              disabledStyle={!disabled ? 'dim' : props.disabledStyle}
              className={cn('w-full', !disabled && 'opacity-100 disabled:opacity-100')}
              accessibilityLabel={undoLabel}
              testID={part('undo')}
              onPress={() => action.run(true)}
            >
              <Label
                text={undoLabel}
                animate={labelMorph}
                motion={motion}
                testID={part('undo-label')}
              />
            </Button>
            {outlineTimer && action.timed ? (
              <Outline
                progress={action.outline}
                {...undoFrame}
                radius={undoFrame.height / 2}
                color={timerColor}
                testID={part('undo-outline')}
              />
            ) : null}
          </View>
        </View>
      ) : null}
    </View>
  );
}
