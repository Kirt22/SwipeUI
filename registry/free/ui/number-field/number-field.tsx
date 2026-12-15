// swipeui:number-field@2.2.1
import { forwardRef, useCallback, useEffect, useRef, useState } from 'react';
import { AppState, I18nManager, TextInput, View } from 'react-native';
import { MAX_FONT_SIZE_MULTIPLIER } from '@/components/swipeui/lib/tokens';
import { useCSSVariable, withUniwind } from 'uniwind';
import Animated, { useAnimatedProps, useAnimatedStyle, useSharedValue } from 'react-native-reanimated';
import type { SharedValue } from 'react-native-reanimated';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import { scheduleOnRN } from 'react-native-worklets';
import { SlotText } from '@/components/swipeui/ui/slot-text';
import { TextField } from '@/components/swipeui/ui/text-field';
import type { TextFieldProps, TextFieldRef } from '@/components/swipeui/ui/text-field';
import {
  Field,
  FieldAction,
  FieldGlyph,
  FieldSurface,
  useField,
  useFieldProgress,
} from '@/components/swipeui/ui/field';
import { cn } from '@/components/swipeui/lib/cn';
import { useMotion } from '@/components/swipeui/lib/motion';
import { useControllableState } from '@/components/swipeui/hooks/use-controllable-state';
import { useHaptics } from '@/components/swipeui/hooks/use-haptics';
import { useThemeSurface } from '@/components/swipeui/lib/theme';
const AnimatedInput = withUniwind(Animated.createAnimatedComponent(TextInput));

/** Points of finger travel per step while scrubbing; the slider's ticks use the same spacing. */
const SCRUB_STEP = 12;
/**
 * A scrub field with a ruler always sits one layer up, so the ruler draws over the rows that
 * follow. It must stay fixed: changing `zIndex` mid-gesture re-orders the native view on iOS,
 * which cancels the hold and hides the ruler as soon as it shows.
 */
const RAISED = { zIndex: 1 } as const;
/** Every fifth tick on the slider is taller. */
const MAJOR_EVERY = 5;
/** Ticks drawn on each side of the slider's centre (a multiple of MAJOR_EVERY, so a tall tick sits in the middle). */
const SIDE_TICKS = 20;

/** Where a compact field sits in its row. */
export type NumberFieldAlign = 'start' | 'center' | 'end';
/** Which side of the field the scrub ruler appears on. */
export type NumberFieldScrubPlacement = 'above' | 'below';

const ALIGN: Record<NumberFieldAlign, string> = {
  start: 'self-start',
  center: 'self-center',
  end: 'self-end',
};

export type NumberFieldProps = Omit<
  TextFieldProps,
  'value' | 'defaultValue' | 'onValueChange' | 'onChangeText' | 'prefix' | 'suffix' | 'clearable'
> & {
  /** Controlled numeric value. */
  value?: number;
  /** Initial value. @default 0 */
  defaultValue?: number;
  /** Reports accepted finite values. */
  onValueChange?: (value: number) => void;
  /** Optional lower bound. */
  min?: number;
  /** Optional upper bound. */
  max?: number;
  /** Increment per button/detent. @default 1 */
  step?: number;
  /** Buttons and keyboard entry, or horizontal scrubbing. @default 'stepper' */
  variant?: 'stepper' | 'scrub';
  /** Milliseconds between repeats after a long press; functional timing. @default 100 */
  repeatInterval?: number;
  /** `fit` keeps the field compact (160pt) with the value centred; `full` fills the row. @default 'fit' */
  width?: 'fit' | 'full';
  /** Where a `fit` field sits in its row; its label and message follow. @default 'center' */
  align?: NumberFieldAlign;
  /** Scrub: hold the value to bring up a ruler, drag along it, and let go to hide it. Off scrubs straight away with a sideways drag. @default true */
  scrubSlider?: boolean;
  /** Scrub: whether the ruler rises above the field or drops below it. @default 'above' */
  scrubPlacement?: NumberFieldScrubPlacement;
  /** Scrub: how long to hold before the ruler appears, in milliseconds (gesture timing). @default 250 */
  scrubDelay?: number;
  /** Scrub: show small arrows either side of the value, so it reads as draggable. @default true */
  scrubHint?: boolean;
};
/** Bounded numeric editing with cancellable hold-repeat or UI-thread scrub display. */
export const NumberField = forwardRef<TextFieldRef, NumberFieldProps>(function NumberField(
  {
    value,
    defaultValue = 0,
    onValueChange,
    min,
    max,
    step = 1,
    variant = 'stepper',
    repeatInterval = 100,
    width = 'fit',
    align = 'center',
    scrubSlider = true,
    scrubPlacement = 'above',
    scrubDelay = 250,
    scrubHint = true,
    label,
    helper,
    error,
    required,
    className,
    style,
    ...props
  },
  ref,
) {
  const inherited = useField();
  const disabled = Boolean(props.disabled || inherited?.disabled || props.editable === false);
  const low = min ?? -Number.MAX_SAFE_INTEGER,
    high = max ?? Number.MAX_SAFE_INTEGER;
  const [raw, setCurrent] = useControllableState({
    value,
    defaultValue: Math.min(high, Math.max(low, defaultValue)),
    onChange: onValueChange,
  });
  const current = Math.min(high, Math.max(low, raw));
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState('');
  const latest = useSharedValue(current);
  const feedback = useHaptics(props.haptics !== false);
  const scrub = useSharedValue(current);
  const origin = useSharedValue(current);
  const travel = useSharedValue(0);
  const [scrubbing, setScrubbing] = useState(false);
  useEffect(() => {
    latest.set(current);
    scrub.set(current);
  }, [current, scrub, latest]);
  const decimals = Math.min(
    12,
    Math.max(
      0,
      (step.toString().split('.')[1]?.split('e')[0]?.length ?? 0) -
        Number(step.toString().split('e')[1] ?? 0),
    ),
  );
  const apply = useCallback(
    (next: number) => {
      if (disabled || !Number.isFinite(next)) return;
      const bounded = Math.min(high, Math.max(low, Number(next.toFixed(decimals))));
      if (bounded !== latest.get()) {
        latest.set(bounded);
        setCurrent(bounded);
        feedback.selection();
      }
      latest.set(value === undefined ? bounded : current);
      scrub.set(value === undefined ? bounded : current);
    },
    [disabled, decimals, high, low, setCurrent, feedback, latest, scrub, value, current],
  );
  const animatedProps = useAnimatedProps(() => ({
    text: String(scrub.get()),
    defaultValue: String(current),
  }));
  const sign = I18nManager.isRTL ? -1 : 1;
  const tick = useCallback(() => feedback.selection(), [feedback]);
  const grab = useCallback(() => {
    setScrubbing(true);
    feedback.impact('light');
  }, [feedback]);
  const release = useCallback(() => setScrubbing(false), []);
  const pan = Gesture.Pan()
    .enabled(variant === 'scrub' && !disabled)
    .withTestId(props.testID ? `${props.testID}-pan` : 'number-field-pan');
  // With the slider, a short hold brings it up and the drag starts from there; without it, a
  // sideways drag scrubs straight away and a vertical one scrolls the page.
  const configured = scrubSlider
    ? pan.activateAfterLongPress(scrubDelay).minDistance(0)
    : pan.activeOffsetX([-8, 8]).failOffsetY([-8, 8]);
  const gesture = configured
    .onStart(() => {
      origin.set(scrub.get());
      travel.set(0);
      scheduleOnRN(grab);
    })
    .onUpdate((event) => {
      const next = Math.min(
        high,
        Math.max(
          low,
          Number(
            (
              origin.get() +
              Math.round((event.translationX * sign) / SCRUB_STEP) * step
            ).toFixed(decimals),
          ),
        ),
      );
      // The ruler follows the finger only as far as the value can go.
      travel.set(((next - origin.get()) / step) * SCRUB_STEP * sign);
      if (next !== scrub.get()) {
        scrub.set(next);
        scheduleOnRN(tick);
      }
    })
    .onEnd((_event, success) => {
      if (!success) return;
      scheduleOnRN(apply, scrub.get());
    })
    .onFinalize((_event, success) => {
      if (!success) scrub.set(current);
      scheduleOnRN(release);
    });
  if (
    !Number.isFinite(current) ||
    !Number.isFinite(repeatInterval) ||
    repeatInterval <= 0 ||
    !Number.isFinite(step) ||
    step <= 0 ||
    !Number.isFinite(low) ||
    !Number.isFinite(high) ||
    low > high
  )
    throw new RangeError('NumberField requires a positive finite step and ordered finite bounds.');

  const compact = width === 'fit' ? cn('w-40', ALIGN[align]) : undefined;
  const layered = variant === 'scrub' && scrubSlider;
  const input =
    variant === 'scrub' ? (
      <View className={cn('relative', compact)}>
        {scrubSlider ? (
          <ScrubRuler
            shown={scrubbing}
            placement={scrubPlacement}
            travel={travel}
            motion={props.motion}
            testID={props.testID ? `${props.testID}-ruler` : undefined}
          />
        ) : null}
        <GestureDetector gesture={gesture}>
          <View
            accessible
            accessibilityRole="adjustable"
            accessibilityLabel={props.accessibilityLabel ?? label ?? inherited?.label ?? 'Value'}
            accessibilityHint={
              scrubSlider
                ? 'Touch and hold, then drag sideways, or use increment and decrement actions'
                : 'Swipe horizontally or use increment and decrement actions'
            }
            accessibilityState={{ disabled }}
            accessibilityValue={{ min, max, now: current }}
            accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
            onAccessibilityAction={(event) =>
              apply(current + (event.nativeEvent.actionName === 'increment' ? step : -step))
            }
            testID={props.testID}
          >
            <FieldSurface
              focused={scrubbing}
              disabled={disabled}
              motion={props.motion}
              className={props.controlClassName}
              testID={props.testID ? `${props.testID}-surface` : undefined}
            >
              {scrubHint ? <ScrubArrow edge="start" disabled={disabled} /> : null}
              <AnimatedInput
                maxFontSizeMultiplier={MAX_FONT_SIZE_MULTIPLIER.text}
                className={cn('min-w-0 flex-1 font-sans text-body text-foreground', props.inputClassName)}
                editable={false}
                accessible={false}
                pointerEvents="none"
                defaultValue={String(current)}
                animatedProps={animatedProps}
                style={[
                  {
                    fontVariant: ['tabular-nums'],
                    textAlign: 'center',
                    includeFontPadding: false,
                    paddingVertical: 0,
                  },
                  props.inputStyle,
                ]}
              />
              {scrubHint ? <ScrubArrow edge="end" disabled={disabled} /> : null}
            </FieldSurface>
          </View>
        </GestureDetector>
      </View>
    ) : (
      <View className={compact}>
      <TextField
        {...props}
        ref={ref}
        displayValue={
          !editing ? (
            <View className="w-full items-center">
              <SlotText
                text={String(current)}
                textClassName={props.inputClassName ?? 'font-sans text-body'}
                motion={props.motion}
              />
            </View>
          ) : undefined
        }
        inputStyle={[{ textAlign: 'center' }, props.inputStyle]}
        value={editing ? draft : String(current)}
        disabled={disabled}
        keyboardType={props.keyboardType ?? 'decimal-pad'}
        prefix={
          <NumberStepButton
            direction={-1}
            disabled={disabled || current <= low}
            repeatInterval={repeatInterval}
            motion={props.motion}
            testID={props.testID ? `${props.testID}-decrease` : undefined}
            onStep={() => {
              setEditing(false);
              apply(latest.get() - step);
            }}
          />
        }
        suffix={
          <NumberStepButton
            direction={1}
            disabled={disabled || current >= high}
            repeatInterval={repeatInterval}
            motion={props.motion}
            testID={props.testID ? `${props.testID}-increase` : undefined}
            onStep={() => {
              setEditing(false);
              apply(latest.get() + step);
            }}
          />
        }
        onValueChange={(text) => {
          setDraft(text);
          if (/^-?(?:\d+\.?\d*|\.\d+)$/.test(text)) apply(Number(text));
        }}
        onFocus={(event) => {
          setDraft(String(current));
          setEditing(true);
          props.onFocus?.(event);
        }}
        onBlur={(event) => {
          setEditing(false);
          props.onBlur?.(event);
        }}
      />
      </View>
    );
  return label !== undefined ? (
    <Field
      label={label}
      // A compact field's label and message line up with it.
      align={width === 'fit' ? align : 'start'}
      helper={helper}
      error={error}
      required={required}
      disabled={disabled}
      className={className}
      style={[style, layered && RAISED]}
    >
      {input}
    </Field>
  ) : (
    <View className={className} style={[style, layered && RAISED]}>
      {input}
    </View>
  );
});

function NumberStepButton({
  direction,
  disabled,
  repeatInterval,
  onStep,
  motion,
  testID,
}: {
  direction: -1 | 1;
  disabled: boolean;
  repeatInterval: number;
  onStep: () => void;
  motion: TextFieldProps['motion'];
  testID?: string;
}) {
  const timer = useRef<ReturnType<typeof setInterval> | undefined>(undefined);
  const suppressTap = useRef(false);
  useEffect(() => {
    const listener = AppState.addEventListener('change', (state) => {
      if (state !== 'active') clearInterval(timer.current);
    });
    return () => {
      listener.remove();
      clearInterval(timer.current);
    };
  }, []);
  useEffect(() => {
    if (disabled) clearInterval(timer.current);
  }, [disabled]);
  return (
    <FieldAction
      accessibilityLabel={direction < 0 ? 'Decrease' : 'Increase'}
      edge={direction < 0 ? 'start' : 'end'}
      tone="focus"
      icon={({ color, size }) => <StepGlyph plus={direction > 0} color={color} size={size} />}
      disabled={disabled}
      motion={motion}
      testID={testID}
      onPressIn={() => {
        suppressTap.current = false;
      }}
      onLongPress={() => {
        suppressTap.current = true;
        onStep();
        clearInterval(timer.current);
        timer.current = setInterval(onStep, Math.max(1, repeatInterval));
      }}
      onPressOut={() => clearInterval(timer.current)}
      onPress={() => {
        if (!suppressTap.current) onStep();
      }}
    />
  );
}

/** A drawn minus or plus: two rounded bars, so it matches the icon weight of the field glyphs. */
function StepGlyph({ plus, color, size }: { plus: boolean; color: string; size: number }) {
  const bar = Math.round(size * 0.75);
  return (
    <View
      accessible={false}
      style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}
    >
      <View style={{ width: bar, height: 2, borderRadius: 1, backgroundColor: color }} />
      {plus ? (
        <View
          style={{
            position: 'absolute',
            width: 2,
            height: bar,
            borderRadius: 1,
            backgroundColor: color,
          }}
        />
      ) : null}
    </View>
  );
}

/** A small arrow beside the scrub value, pointing the way it can be dragged. */
function ScrubArrow({ edge, disabled }: { edge: 'start' | 'end'; disabled: boolean }) {
  const muted = useCSSVariable('--color-muted-foreground');
  const towardStart = (edge === 'start') !== I18nManager.isRTL;
  return (
    <View
      accessible={false}
      pointerEvents="none"
      style={{ transform: [{ rotate: towardStart ? '90deg' : '-90deg' }], opacity: disabled ? 0.5 : 1 }}
    >
      <FieldGlyph name="chevron" color={String(muted)} size={14} />
    </View>
  );
}

/**
 * The scrub ruler: a capsule of ticks that comes out of the field (rising above it, or dropping
 * below it) while the value is held, slides with the finger, and goes back on release. A fixed
 * centre line marks the current value.
 */
function ScrubRuler({
  shown,
  placement,
  travel,
  motion,
  testID,
}: {
  shown: boolean;
  placement: NumberFieldScrubPlacement;
  travel: SharedValue<number>;
  motion: TextFieldProps['motion'];
  testID?: string;
}) {
  const reduced = useMotion('toggle', motion).reduced;
  const glass = useThemeSurface('menu', 'rounded-full');
  const progress = useFieldProgress(shown ? 1 : 0, 'toggle', motion);
  // It travels out of the field: up when above, down when below.
  const from = placement === 'above' ? 8 : -8;
  const box = useAnimatedStyle(() => ({
    opacity: progress.get(),
    transform: [
      { translateY: reduced ? 0 : (1 - progress.get()) * from },
      { scale: reduced ? 1 : 0.96 + 0.04 * progress.get() },
    ],
  }));
  const strip = useAnimatedStyle(() => {
    // Wrap within one major interval so a short strip reads as an endless ruler.
    const span = SCRUB_STEP * MAJOR_EVERY;
    const offset = ((travel.get() % span) + span) % span;
    return { transform: [{ translateX: offset - span }] };
  });
  return (
    <Animated.View
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      className={cn('absolute inset-x-0 rounded-full shadow-floating', !glass && 'bg-card')}
      style={[
        // Above whatever follows the field (its message, the next row) while it's out.
        placement === 'above'
          ? { bottom: '100%', marginBottom: 8, zIndex: 10 }
          : { top: '100%', marginTop: 8, zIndex: 10 },
        box,
      ]}
      testID={testID}
    >
      {glass}
      <View className="h-11 items-center justify-center overflow-hidden rounded-full">
        <Animated.View className="flex-row items-center" style={strip}>
          {Array.from({ length: SIDE_TICKS * 2 + 1 }, (_, index) => (
            <View key={index} className="items-center" style={{ width: SCRUB_STEP }}>
              <View
                className={cn(
                  'w-px rounded-full bg-muted-foreground',
                  index % MAJOR_EVERY === 0 ? 'h-4' : 'h-2 opacity-60',
                )}
              />
            </View>
          ))}
        </Animated.View>
        <View className="absolute h-6 w-0.5 rounded-full bg-primary" />
      </View>
    </Animated.View>
  );
}
