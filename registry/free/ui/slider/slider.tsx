// swipeui:slider@2.1.2
import { useCallback, useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import { AccessibilityInfo, I18nManager, Platform, View } from 'react-native';
import type { StyleProp, ViewStyle } from 'react-native';
import Animated, {
  useAnimatedReaction,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
} from 'react-native-reanimated';
import type { SharedValue } from 'react-native-reanimated';
import { GestureDetector } from 'react-native-gesture-handler';
import { useCSSVariable } from 'uniwind';
import { useControllableState } from '@/components/swipeui/hooks/use-controllable-state';
import { useMotion } from '@/components/swipeui/lib/motion';
import type { MotionOverride } from '@/components/swipeui/lib/motion';
import { cn } from '@/components/swipeui/lib/cn';
import { useThemeSurface } from '@/components/swipeui/lib/theme';
import { keyOf, useSelectionHaptics } from '@/components/swipeui/lib/selection-core';
import type { SelectionHaptics, SelectionKeyEvent } from '@/components/swipeui/lib/selection-core';
import { Pressable } from '@/components/swipeui/ui/pressable';
import { SlotText } from '@/components/swipeui/ui/slot-text';
import { Text } from '@/components/swipeui/ui/text';
import { holdGap, snapSlider, useSliderGesture } from '@/components/swipeui/ui/use-slider-gesture';

export {
  MOMENTUM_TIME,
  SCRUB_BAND,
  holdGap,
  projectMomentum,
  rubberBand,
  scrubBand,
  scrubRate,
  snapSlider,
  useSliderGesture,
} from '@/components/swipeui/ui/use-slider-gesture';

export type SliderValue = number | readonly [number, number];
/** A mark on the track: a value, or a value with a pressable label. */
export type SliderMark = number | { value: number; label: string };
/** An end icon: a node, or a function given the icon colour and size. */
export type SliderAdornment = ReactNode | ((props: { color: string; size: number }) => ReactNode);

/** Built-in strings, for translation. */
export type SliderMessages = {
  /** A range's lower thumb, after the label. */
  lower: string;
  /** A range's upper thumb, after the label. */
  upper: string;
  /** Announced as fine scrubbing changes speed. */
  scrub: (rate: number) => string;
};

export const SLIDER_MESSAGES: SliderMessages = {
  lower: 'lower value',
  upper: 'upper value',
  scrub: (rate) =>
    rate === 1
      ? 'Full speed'
      : rate === 0.5
        ? 'Half speed'
        : rate === 0.25
          ? 'Quarter speed'
          : 'Eighth speed',
};

const THUMB: Record<'sm' | 'md' | 'lg', number> = { sm: 20, md: 24, lg: 28 };
const TRACK: Record<'sm' | 'md' | 'lg', number> = { sm: 4, md: 6, lg: 8 };
/** The bubble sits higher above a finger than above a pointer, so the finger doesn't cover it. */
const BUBBLE_LIFT = Platform.OS === 'web' ? 26 : 38;

export type SliderProps = {
  /** The value (controlled): a number, or `[low, high]` for a range. */
  value?: SliderValue;
  /** The value it starts with (uncontrolled). @default 0 */
  defaultValue?: SliderValue;
  /** Reports each new step while dragging, tapping or adjusting. */
  onValueChange?: (value: SliderValue) => void;
  /** Reports once when a drag, fling, tap or adjustment settles. */
  onValueCommit?: (value: SliderValue) => void;
  /** Lowest value. @default 0 */
  min?: number;
  /** Highest value; must exceed `min`. @default 100 */
  max?: number;
  /** The step values snap to. @default 1 */
  step?: number;
  /** A range with two thumbs. @default the shape of `value`/`defaultValue` */
  range?: boolean;
  /** The visible and spoken name. @default 'Value' */
  label?: string;
  /** Writes a value for the readout, the bubble and screen readers. @default String */
  formatValue?: (value: number) => string;
  /** A fling carries the value on and snaps to a step. @default true */
  momentum?: boolean;
  /** A bubble with the value over the thumb: while dragging, always, or never. @default 'drag' */
  bubble?: 'drag' | 'always' | 'never';
  /** The value beside the label, rolling its digits. @default true */
  showValue?: boolean;
  /** Marks on the track; labelled marks can be pressed to set the value. */
  marks?: readonly SliderMark[];
  /** Past an end, the thumb strains toward the finger and springs back, with a limit haptic. @default true */
  limitStrain?: boolean;
  /** A range's thumbs stay at least this far apart. @default 0 */
  minGap?: number;
  /** A press on the track jumps there, takes one step toward it, or does nothing. @default 'jump' */
  trackPress?: 'jump' | 'step' | 'none';
  /** ★ Drag away from the track to slow the rate to ½, ¼ and ⅛, with a tick and an announcement per band. @default true */
  fineScrub?: boolean;
  /** The thumb grows while held. @default true */
  grow?: boolean;
  /** An icon before the track. */
  startAdornment?: SliderAdornment;
  /** An icon after the track. */
  endAdornment?: SliderAdornment;
  /** Track and thumb size. @default 'md' */
  size?: 'sm' | 'md' | 'lg';
  /** 1.x: rubber-band past the ends, as Elastic slider does. @default false */
  elastic?: boolean;
  /** Content drawn above the track, such as a histogram. */
  children?: ReactNode;
  /** No changes. @default false */
  disabled?: boolean;
  /** Haptics: a switch, or per part (`detent` per step and scrub band, `limit` at the ends). @default true */
  haptics?: boolean | SelectionHaptics;
  /** Thumb, bubble and fling motion (select, drag and number roles). @default the app's feel */
  motion?: MotionOverride;
  /** Built-in strings. @default English */
  messages?: Partial<SliderMessages>;
  /** Root classes. */
  className?: string;
  /** Root style. */
  style?: StyleProp<ViewStyle>;
  /** Root identifier; parts append `-track`, `-lower`, `-upper`, `-bubble-<n>`, `-pan`, `-mark-<value>`. */
  testID?: string;
};

/** Options Elastic slider adds on top of Slider's. */
export type SliderEngineProps = SliderProps & {
  /** Rubber-band past the ends, up to this many points. 0 is off. */
  overscroll?: number;
  /** Values the thumb holds on for a few points, with a pop and a tick. */
  detents?: readonly number[];
  /** How sticky a detent is, in points. */
  detentHold?: number;
  /** The bubble follows on a softer spring and tilts with speed. */
  tagTilt?: boolean;
  /** The end icon swells with the overscroll. */
  adornmentStretch?: boolean;
};

/**
 * A slider: one thumb, or two for a range. The thumb follows the finger on the UI thread, grows
 * while held and flings on with momentum before snapping to a step; a bubble rides above it and
 * the readout rolls its digits. Past an end the thumb strains toward the finger. ★ Drag away from
 * the track to scrub finely at ½, ¼ and ⅛ speed.
 */
export function Slider(props: SliderProps) {
  return <SliderEngine {...props} overscroll={props.elastic ? 24 : 0} />;
}

/** The engine behind Slider, Elastic slider and Range histogram slider. */
export function SliderEngine({
  value,
  defaultValue = 0,
  onValueChange,
  onValueCommit,
  min = 0,
  max = 100,
  step = 1,
  range: rangeProp,
  label = 'Value',
  formatValue = String,
  momentum = true,
  bubble = 'drag',
  showValue = true,
  marks,
  limitStrain = true,
  minGap = 0,
  trackPress = 'jump',
  fineScrub = true,
  grow = true,
  startAdornment,
  endAdornment,
  size = 'md',
  children,
  disabled = false,
  haptics,
  motion,
  messages: messagesProp,
  overscroll = 0,
  detents,
  detentHold = 6,
  tagTilt = false,
  adornmentStretch = false,
  className,
  style,
  testID,
}: SliderEngineProps) {
  const messages = useMemo(() => ({ ...SLIDER_MESSAGES, ...messagesProp }), [messagesProp]);
  if (![min, max, step].every(Number.isFinite) || max <= min || step <= 0)
    throw new RangeError('Slider requires finite min < max and step > 0.');
  const [selected, setSelected] = useControllableState<SliderValue>({
    value,
    defaultValue,
    onChange: onValueChange,
  });
  const range = rangeProp ?? typeof selected !== 'number';
  const raw = typeof selected === 'number' ? [selected] : [...selected];
  if (!raw.every(Number.isFinite)) throw new RangeError('Slider values must be finite.');
  const values = (range && raw.length < 2 ? [raw[0] ?? min, max] : raw)
    .slice(0, range ? 2 : 1)
    .map((entry) => snapSlider(entry, min, max, step))
    .sort((a, b) => a - b);
  const [width, setWidth] = useState(0);
  // Content above the track (a histogram) is measured so the header never sits under it.
  const [aboveHeight, setAboveHeight] = useState(0);
  const feedback = useSelectionHaptics(haptics);
  const shape = useCallback(
    (next: readonly number[]): SliderValue =>
      range ? [next[0] ?? min, next[1] ?? max] : (next[0] ?? min),
    [max, min, range],
  );
  const change = (next: number[]) => {
    if (disabled) return;
    if (next.length === values.length && next.every((entry, index) => entry === values[index]))
      return;
    feedback.detent.selection();
    setSelected(shape(next));
  };
  const engine = useSliderGesture({
    values,
    min,
    max,
    step,
    width,
    disabled,
    momentum,
    minGap,
    trackPress,
    fineScrub,
    limitStrain,
    overscroll,
    detents: detents ?? [],
    detentHold,
    onChange: change,
    onEnd: (next) => {
      if (!disabled) onValueCommit?.(shape(next));
    },
    onLimit: () => feedback.limit.notification('warning'),
    onBand: (band) => {
      feedback.detent.selection();
      AccessibilityInfo.announceForAccessibility(messages.scrub(1 / 2 ** band));
    },
    onDetent: () => {
      feedback.detent.impact('light');
      if (toggle.reduced) return;
      pop.set(1);
      pop.set(withSpring(0, toggle.spring));
    },
    motion,
    testID,
  });
  const { gesture, low, high, stretch, pressed, velocity, active } = engine;
  // A detent pops the thumb (toggle role); Reduce Motion keeps it still.
  const toggle = useMotion('toggle', motion);
  const pop = useSharedValue(0);
  const span = max - min;
  const rtl = I18nManager.isRTL;
  const fill = useAnimatedStyle(() => {
    const start = range ? (low.get() - min) / span : 0;
    const end = ((range ? high.get() : low.get()) - min) / span;
    const left = Math.max(0, Math.min(1, start)) * width;
    const extent = Math.max(0, Math.min(1, end) - Math.max(0, Math.min(1, start))) * width;
    // The rubber band stretches the fill past the end it's pulled from.
    const pulled = overscroll > 0 ? Math.abs(stretch.get()) : 0;
    const grown = extent + pulled;
    const shifted = overscroll > 0 && stretch.get() * (rtl ? -1 : 1) < 0 ? left - pulled : left;
    return rtl ? { width: grown, right: shifted } : { width: grown, left: shifted };
  });
  const adjust = (index: number, direction: number) => {
    if (disabled) return;
    const next = [...values];
    const moved = snapSlider((next[index] ?? min) + direction * step, min, max, step);
    next[index] = range
      ? holdGap(index as 0 | 1, moved, next[0] ?? min, next[1] ?? max, minGap, min, max)
      : moved;
    change(next);
    onValueCommit?.(shape(next));
  };
  const setTo = (target: number) => {
    if (disabled) return;
    const next = [...values];
    const index =
      range && Math.abs((next[1] ?? max) - target) < Math.abs((next[0] ?? min) - target) ? 1 : 0;
    const snapped = snapSlider(target, min, max, step);
    next[index] = range
      ? holdGap(index as 0 | 1, snapped, next[0] ?? min, next[1] ?? max, minGap, min, max)
      : snapped;
    change(next);
    onValueCommit?.(shape(next));
  };
  const [iconColour] = useCSSVariable(['--color-muted-foreground']);
  const part = (suffix: string) => (testID ? `${testID}-${suffix}` : undefined);
  const thumbSize = THUMB[size];
  const markList = (marks ?? []).map((mark) =>
    typeof mark === 'number' ? { value: mark, label: undefined } : mark,
  );
  const readout = values.map(formatValue).join(' – ');
  const icon = (adornment: SliderAdornment | undefined, side: 'start' | 'end') =>
    adornment ? (
      <Adornment
        side={side}
        stretch={stretch}
        swell={adornmentStretch}
        testID={part(`${side}-icon`)}
      >
        {typeof adornment === 'function'
          ? adornment({ color: String(iconColour), size: 20 })
          : adornment}
      </Adornment>
    ) : null;
  return (
    <View
      className={cn('gap-2', disabled && 'opacity-50', className)}
      style={style}
      testID={testID}
    >
      {label || showValue ? (
        <View className="flex-row flex-wrap items-center justify-between gap-2">
          {label ? <Text className="text-subheadline font-medium">{label}</Text> : <View />}
          {showValue ? (
            <SlotText
              text={readout}
              wrap={false}
              motion={motion}
              textClassName="font-sans text-subheadline font-semibold text-muted-foreground"
              testID={part('readout')}
            />
          ) : null}
        </View>
      ) : null}
      <View
        className="flex-row items-center gap-3"
        style={{ marginTop: Math.max(bubble === 'always' ? 30 : 0, aboveHeight - 14) }}
      >
        {icon(startAdornment, 'start')}
        <View className="min-w-0 flex-1 px-3">
          <GestureDetector gesture={gesture}>
            <View
              onLayout={(event) => setWidth(event.nativeEvent.layout.width)}
              testID={part('track')}
              style={{ height: 44 }}
            >
              {children ? (
                <View
                  pointerEvents="none"
                  className="absolute inset-x-0"
                  style={{ bottom: 30 }}
                  onLayout={(event) => setAboveHeight(event.nativeEvent.layout.height)}
                >
                  {children}
                </View>
              ) : null}
              <View
                pointerEvents="none"
                className="absolute inset-x-0 rounded-full bg-foreground/10"
                style={{ top: 22 - TRACK[size] / 2, height: TRACK[size] }}
              />
              <Animated.View
                pointerEvents="none"
                className="absolute rounded-full bg-primary"
                style={[{ top: 22 - TRACK[size] / 2, height: TRACK[size] }, fill]}
                testID={part('fill')}
              />
              {width > 0
                ? markList.map((mark) => {
                    const at = ((mark.value - min) / span) * width;
                    return (
                      <View
                        key={mark.value}
                        pointerEvents="none"
                        className="absolute size-1 rounded-full bg-foreground/40"
                        style={{ top: 20, left: (rtl ? width - at : at) - 2 }}
                      />
                    );
                  })
                : null}
              {values.map((entry, index) => (
                <Thumb
                  key={index}
                  index={index as 0 | 1}
                  position={index === 0 ? low : high}
                  stretch={stretch}
                  pressed={pressed}
                  velocity={velocity}
                  pop={pop}
                  motion={motion}
                  active={active}
                  grow={grow}
                  min={min}
                  max={max}
                  width={width}
                  size={thumbSize}
                  label={
                    range ? `${label}, ${index === 0 ? messages.lower : messages.upper}` : label
                  }
                  value={entry}
                  text={formatValue(entry)}
                  bubble={bubble}
                  tilt={tagTilt}
                  disabled={disabled}
                  adjust={(direction) => adjust(index, direction)}
                  jump={(edge) => setTo(edge === 'start' ? min : max)}
                  page={(direction) =>
                    adjust(index, direction * Math.max(1, Math.round(span / step / 10)))
                  }
                  testID={part(range ? (index === 0 ? 'lower' : 'upper') : 'lower')}
                  bubbleTestID={part(`bubble-${index}`)}
                />
              ))}
            </View>
          </GestureDetector>
          {markList.some((mark) => mark.label) && width > 0 ? (
            <View className="h-8">
              {markList.map((mark) =>
                mark.label ? (
                  <Pressable
                    key={mark.value}
                    haptics={false}
                    motion={motion}
                    disabled={disabled}
                    accessibilityRole="button"
                    accessibilityLabel={mark.label}
                    onPress={() => setTo(mark.value)}
                    className="absolute items-center justify-center"
                    hitSlop={{ top: 8, bottom: 8 }}
                    style={{
                      width: 64,
                      height: 32,
                      left:
                        (rtl
                          ? width - ((mark.value - min) / span) * width
                          : ((mark.value - min) / span) * width) - 32,
                    }}
                    testID={part(`mark-${mark.value}`)}
                  >
                    <Text numberOfLines={1} className="text-caption-1 text-muted-foreground">
                      {mark.label}
                    </Text>
                  </Pressable>
                ) : null,
              )}
            </View>
          ) : null}
        </View>
        {icon(endAdornment, 'end')}
      </View>
    </View>
  );
}

const THUMB_BOX = { position: 'absolute', left: -22, top: 0, width: 44, height: 44 } as const;
const THUMB_HIT = {
  width: 44,
  height: 44,
  alignItems: 'center',
  justifyContent: 'center',
} as const;
const THUMB_ACTIONS = [{ name: 'increment' }, { name: 'decrement' }];
const BUBBLE_BOX = { left: 0, minWidth: 40 } as const;

/** An end icon; with `swell`, it grows with the rubber band on its side. */
function Adornment({
  side,
  stretch,
  swell,
  children,
  testID,
}: {
  side: 'start' | 'end';
  stretch: SharedValue<number>;
  swell: boolean;
  children: ReactNode;
  testID?: string;
}) {
  const style = useAnimatedStyle(() => {
    const pull = side === 'end' ? Math.max(0, stretch.get()) : Math.max(0, -stretch.get());
    return { transform: [{ scale: swell ? 1 + Math.min(0.35, pull / 60) : 1 }] };
  });
  return (
    <Animated.View
      accessible={false}
      importantForAccessibility="no-hide-descendants"
      style={style}
      testID={testID}
    >
      {children}
    </Animated.View>
  );
}

function Thumb({
  index,
  position,
  stretch,
  pressed,
  velocity,
  pop,
  motion,
  active,
  grow,
  min,
  max,
  width,
  size,
  label,
  value,
  text,
  bubble,
  tilt,
  disabled,
  adjust,
  jump,
  page,
  testID,
  bubbleTestID,
}: {
  index: 0 | 1;
  position: SharedValue<number>;
  stretch: SharedValue<number>;
  pressed: SharedValue<number>;
  velocity: SharedValue<number>;
  pop: SharedValue<number>;
  motion?: MotionOverride;
  active: SharedValue<0 | 1>;
  grow: boolean;
  min: number;
  max: number;
  width: number;
  size: number;
  label: string;
  value: number;
  text: string;
  bubble: 'drag' | 'always' | 'never';
  tilt: boolean;
  disabled: boolean;
  adjust: (direction: number) => void;
  jump: (edge: 'start' | 'end') => void;
  page: (direction: number) => void;
  testID?: string;
  bubbleTestID?: string;
}) {
  const rtl = I18nManager.isRTL;
  // Each worklet below reads its shared values directly: Reanimated subscribes a style or reaction
  // only to values in its own closure, so a value read inside a helper never redraws on a device.
  const x = (at: number) => {
    'worklet';
    const ratio = Math.max(0, Math.min(1, (at - min) / (max - min)));
    return (rtl ? 1 - ratio : ratio) * width;
  };
  const animated = useAnimatedStyle(() => {
    const mine = active.get() === index ? 1 : 0;
    const strain = stretch.get() * mine;
    return {
      transform: [
        { translateX: x(position.get()) + strain },
        { scale: (grow ? 1 + 0.18 * pressed.get() * mine : 1) * (1 + 0.25 * pop.get() * mine) },
        { scaleX: 1 + Math.min(0.25, Math.abs(strain) / 30) },
      ],
    };
  });
  // With the Glass material the thumb is a drop of glass over the track (a solid fallback elsewhere).
  const glass = useThemeSurface('action', 'rounded-full');
  // The bubble fits its text; the measured width keeps it centred and inside the track.
  const [bubbleWidth, setBubbleWidth] = useState(56);
  // With `tilt` (Elastic slider's tag), the bubble trails the thumb on a softer spring and leans
  // with the finger's speed (±8°); Reduce Motion keeps it upright and on the thumb.
  const soft = useMotion('layout', motion);
  const trail = useSharedValue(0);
  useAnimatedReaction(
    () => x(position.get()),
    (next) => {
      trail.set(tilt && !soft.reduced ? withSpring(next, soft.spring) : next);
    },
  );
  const bubbleStyle = useAnimatedStyle(() => {
    const mine = active.get() === index ? 1 : 0;
    const shown = bubble === 'always' ? 1 : pressed.get() * mine;
    const anchor = tilt ? trail.get() : x(position.get());
    const left = Math.max(-12, Math.min(width - bubbleWidth + 12, anchor - bubbleWidth / 2));
    const lean = tilt && !soft.reduced ? Math.max(-8, Math.min(8, velocity.get() / 120)) : 0;
    return {
      opacity: shown,
      transform: [
        { translateX: left },
        { translateY: -BUBBLE_LIFT * (bubble === 'always' ? 1 : 0.6 + 0.4 * shown) },
        { rotate: `${lean * mine}deg` },
      ],
    };
  });
  return (
    <>
      {bubble !== 'never' ? (
        <Animated.View
          pointerEvents="none"
          accessible={false}
          importantForAccessibility="no-hide-descendants"
          className="absolute top-0 items-center rounded-full bg-foreground px-2.5 py-1"
          style={[BUBBLE_BOX, bubbleStyle]}
          onLayout={(event) => {
            const measured = Math.ceil(event.nativeEvent.layout.width);
            setBubbleWidth((old) => (old === measured ? old : measured));
          }}
          testID={bubbleTestID}
        >
          <Text numberOfLines={1} className="text-caption-1 font-semibold text-background">
            {text}
          </Text>
        </Animated.View>
      ) : null}
      {/* Keys bubble here from the focused thumb (the animated view doesn't take key props on the web). */}
      <View
        pointerEvents="box-none"
        className="absolute left-0 top-0"
        {...({
          onKeyDown: (event: SelectionKeyEvent) => {
            const key = keyOf(event);
            if (key === 'Home' || key === 'End') {
              event.preventDefault?.();
              jump(key === 'Home' ? 'start' : 'end');
            } else if (key === 'PageUp' || key === 'PageDown') {
              event.preventDefault?.();
              page(key === 'PageUp' ? 1 : -1);
            }
          },
        } as object)}
      >
        {/* The moving view keeps fixed props; the per-value accessibility lives inside it. */}
        <Animated.View pointerEvents="box-none" style={[THUMB_BOX, animated]}>
          <View
            accessible
            accessibilityRole="adjustable"
            accessibilityLabel={label}
            accessibilityState={{ disabled }}
            accessibilityValue={{ min, max, now: value, text }}
            accessibilityActions={THUMB_ACTIONS}
            onAccessibilityAction={(event) => {
              if (event.nativeEvent.actionName === 'increment') adjust(1);
              if (event.nativeEvent.actionName === 'decrement') adjust(-1);
            }}
            testID={testID}
            style={THUMB_HIT}
          >
            <View
              className={cn(
                'relative rounded-full shadow-card',
                glass ? 'bg-transparent' : 'border border-input bg-card',
              )}
              style={{ width: size, height: size }}
            >
              {glass}
            </View>
          </View>
        </Animated.View>
      </View>
    </>
  );
}
