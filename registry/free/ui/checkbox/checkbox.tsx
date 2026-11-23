// swipeui:checkbox@2.0.1
import { useMemo, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { AccessibilityInfo, View } from 'react-native';
import type { StyleProp, ViewStyle } from 'react-native';
import Animated, { useAnimatedStyle } from 'react-native-reanimated';
import { GestureDetector } from 'react-native-gesture-handler';
import { useCSSVariable } from 'uniwind';
import { Pressable } from '@/components/swipeui/ui/pressable';
import type { PressableProps } from '@/components/swipeui/ui/pressable';
import { Text } from '@/components/swipeui/ui/text';
import { FieldShake, useControlRadius, useField, useFieldProgress } from '@/components/swipeui/ui/field';
import { useControllableState } from '@/components/swipeui/hooks/use-controllable-state';
import { cn } from '@/components/swipeui/lib/cn';
import type { MotionOverride } from '@/components/swipeui/lib/motion';
import {
  SelectionGlyph,
  keyOf,
  resolveSelectionMessages,
  useItemFrames,
  usePaintSelect,
  useSelectionHaptics,
} from '@/components/swipeui/lib/selection-core';
import type {
  SelectionHaptics,
  SelectionKeyEvent,
  SelectionMessages,
  SelectionOption,
} from '@/components/swipeui/lib/selection-core';
import { parentState, toggleAll, useCheckboxGroupValue } from '@/components/swipeui/ui/use-checkbox';

export { parentState, toggleAll } from '@/components/swipeui/ui/use-checkbox';
export type { ParentState } from '@/components/swipeui/ui/use-checkbox';

/** `square` follows the preset's corners, kept small so the box stays a box; `circle` is round. */
export type CheckboxShape = 'square' | 'circle';
/** The box: `sm` 18pt, `md` 20pt, `lg` 24pt. The pressable is always at least 44pt tall. */
export type CheckboxSize = 'sm' | 'md' | 'lg';

const BOX: Record<CheckboxSize, number> = { sm: 18, md: 20, lg: 24 };
const LABEL: Record<CheckboxSize, string> = {
  sm: 'text-subheadline',
  md: 'text-body',
  lg: 'text-body',
};
/** Presses don't scale the row; the box answers instead. */
const STILL: MotionOverride = { pressScale: 1 };

export type CheckboxProps = Omit<
  PressableProps,
  'children' | 'onPress' | 'accessibilityRole' | 'haptics' | 'style'
> & {
  /** Whether it's ticked (controlled). */
  checked?: boolean;
  /** Whether it starts ticked (uncontrolled). @default false */
  defaultChecked?: boolean;
  /** Reports a tap's new state; from the mixed state a tap asks for `true`. */
  onCheckedChange?: (checked: boolean) => void;
  /** 1.x name for `checked`. */
  value?: boolean;
  /** 1.x name for `defaultChecked`. */
  defaultValue?: boolean;
  /** 1.x name for `onCheckedChange`. */
  onValueChange?: (checked: boolean) => void;
  /** The mixed state: a dash instead of a check, spoken as mixed. @default false */
  indeterminate?: boolean;
  /** Visible label, and the spoken name. */
  label?: string;
  /** A second line under the label, also the spoken hint. */
  description?: string;
  /** Rich label content in place of `label` (pass `accessibilityLabel` for the name). */
  children?: ReactNode;
  /** `square` (small preset corners) or `circle`. @default 'square' */
  shape?: CheckboxShape;
  /** Box size: `sm` 18pt, `md` 20pt, `lg` 24pt. @default 'md' */
  size?: CheckboxSize;
  /** Strike the label through and mute it while ticked, for to-dos. @default false */
  strikeOnCheck?: boolean;
  /** Draws the box in the error colour (a required consent, say). @default false */
  invalid?: boolean;
  /** Radio look and semantics, for 1.x lists built on Checkbox. @default 'checkbox' */
  accessibilityRole?: 'checkbox' | 'radio';
  /** Haptics: a switch, or per part (`toggle` for a tick). @default true */
  haptics?: boolean | SelectionHaptics;
  /** Check, fill and press motion (toggle and press roles). @default the app's feel */
  motion?: MotionOverride;
  /** Row style. */
  style?: StyleProp<ViewStyle>;
  /** Classes on the label text. */
  labelClassName?: string;
};

/**
 * A box and its label in one 44pt target. Ticking fills the box and draws the check on; the mixed
 * state morphs the check into a dash. The box sits on the label's first line however long the
 * label wraps, and presses squeeze the box, not the row.
 */
export function Checkbox({
  checked: checkedProp,
  defaultChecked,
  onCheckedChange,
  value,
  defaultValue,
  onValueChange,
  indeterminate = false,
  label,
  description,
  children,
  shape = 'square',
  size = 'md',
  strikeOnCheck = false,
  invalid = false,
  disabled,
  haptics,
  motion,
  className,
  style,
  labelClassName,
  accessibilityRole = 'checkbox',
  onPressIn,
  onPressOut,
  ...props
}: CheckboxProps) {
  const field = useField();
  const inactive = Boolean(disabled || field?.disabled);
  const [checked, setChecked] = useControllableState({
    value: checkedProp ?? value,
    defaultValue: defaultChecked ?? defaultValue ?? false,
    onChange: (next: boolean) => {
      onCheckedChange?.(next);
      onValueChange?.(next);
    },
  });
  const feedback = useSelectionHaptics(haptics);
  const [pressed, setPressed] = useState(false);
  const radio = accessibilityRole === 'radio';
  const on = checked || indeterminate;
  const text = label ?? field?.label;
  const toggle = () => {
    feedback.toggle.selection();
    setChecked(indeterminate ? true : !checked);
  };
  return (
    <Pressable
      {...props}
      disabled={inactive}
      haptics={false}
      motion={STILL}
      accessibilityRole={accessibilityRole}
      accessibilityLabel={props.accessibilityLabel ?? text}
      accessibilityHint={props.accessibilityHint ?? description}
      accessibilityState={{
        ...props.accessibilityState,
        checked: indeterminate ? 'mixed' : checked,
        disabled: inactive,
      }}
      className={cn(
        'min-h-11 flex-row gap-3 disabled:opacity-100',
        text || children ? 'items-start py-2.5' : 'min-w-11 items-center justify-center',
        className,
      )}
      style={style}
      onPressIn={(event) => {
        setPressed(true);
        onPressIn?.(event);
      }}
      onPressOut={(event) => {
        setPressed(false);
        onPressOut?.(event);
      }}
      onPress={toggle}
      // On the web, Space ticks a checkbox (Enter already presses it).
      {...({
        onKeyDown: (event: SelectionKeyEvent) => {
          if (inactive || keyOf(event) !== ' ') return;
          event.preventDefault?.();
          toggle();
        },
      } as object)}
    >
      <FirstLine size={size} lined={Boolean(text || children)}>
        <CheckboxBox
          on={on}
          mark={radio ? 'dot' : indeterminate ? 'dash' : 'check'}
          shape={radio ? 'circle' : shape}
          size={size}
          pressed={pressed}
          invalid={invalid || field?.status === 'invalid'}
          disabled={inactive}
          motion={motion}
          testID={props.testID ? `${props.testID}-box` : undefined}
        />
      </FirstLine>
      {children ??
        (text ? (
          <View className="min-w-0 flex-1 gap-0.5">
            <Text
              className={cn(
                LABEL[size],
                inactive ? 'text-muted-foreground' : 'text-foreground',
                strikeOnCheck && checked && 'text-muted-foreground line-through',
                labelClassName,
              )}
            >
              {text}
            </Text>
            {description ? (
              <Text className="text-footnote text-muted-foreground">{description}</Text>
            ) : null}
          </View>
        ) : null)}
    </Pressable>
  );
}

/**
 * Holds the box at the height of the label's first line (an invisible character in the same text
 * style), so it lines up with that line at every text size, however far the label wraps.
 */
function FirstLine({
  size,
  lined,
  children,
}: {
  size: CheckboxSize;
  lined: boolean;
  children: ReactNode;
}) {
  if (!lined) return <>{children}</>;
  return (
    <View
      className="items-center justify-center"
      style={{ minWidth: BOX[size], minHeight: BOX[size] }}
    >
      <Text accessible={false} className={cn(LABEL[size], 'opacity-0')}>
        {'​'}
      </Text>
      <View className="absolute inset-0 items-center justify-center">{children}</View>
    </View>
  );
}

/** The box: a filled square or circle that grows in, with the drawn mark on top. */
function CheckboxBox({
  on,
  mark,
  shape,
  size,
  pressed,
  invalid,
  disabled,
  motion,
  testID,
}: {
  on: boolean;
  mark: 'check' | 'dash' | 'dot';
  shape: CheckboxShape;
  size: CheckboxSize;
  pressed: boolean;
  invalid: boolean;
  disabled: boolean;
  motion?: MotionOverride;
  testID?: string;
}) {
  const box = BOX[size];
  const control = useControlRadius();
  // Small corners: a share of the preset's, so cinema stays crisp and pill presets stay a box.
  const radius = shape === 'circle' ? box / 2 : Math.max(2, Math.min(box * 0.25, control * 0.4));
  const fill = useFieldProgress(on ? 1 : 0, 'toggle', motion);
  const press = useFieldProgress(pressed && !disabled ? 1 : 0, 'press', motion);
  const [onFill] = useCSSVariable([
    disabled ? '--color-muted-foreground' : '--color-primary-foreground',
  ]);
  const squeeze = useAnimatedStyle(() => ({
    transform: [{ scale: 1 - 0.1 * Math.min(1, Math.max(0, press.get())) }],
  }));
  const grow = useAnimatedStyle(() => {
    const p = Math.min(1, Math.max(0, fill.get()));
    return { opacity: p, transform: [{ scale: 0.55 + 0.45 * p }] };
  });
  // The outline is its own layer and fades as the fill grows, so a ticked box is one solid shape
  // whose corners match the outline's (iOS draws a view's own border above its children).
  const outline = useAnimatedStyle(() => ({
    opacity: 1 - Math.min(1, Math.max(0, fill.get())),
  }));
  return (
    <Animated.View
      pointerEvents="none"
      accessible={false}
      className={cn(
        'items-center justify-center overflow-hidden',
        disabled ? 'bg-muted' : invalid ? 'bg-destructive/10' : 'bg-foreground/8',
      )}
      style={[{ width: box, height: box, borderRadius: radius }, squeeze]}
      testID={testID}
    >
      <Animated.View
        className={cn(
          'absolute inset-0 border',
          disabled ? 'border-input' : invalid ? 'border-destructive' : 'border-input',
        )}
        style={[{ borderRadius: radius }, outline]}
        testID={testID ? `${testID}-outline` : undefined}
      />
      <Animated.View
        className={cn('absolute inset-0', disabled ? 'bg-muted-foreground/40' : 'bg-primary')}
        style={[{ borderRadius: radius }, grow]}
        testID={testID ? `${testID}-fill` : undefined}
      />
      <SelectionGlyph
        name={mark}
        active={on}
        color={String(onFill)}
        size={mark === 'dot' ? box * 0.8 : Math.round(box * 0.72)}
        strokeWidth={3}
        motion={motion}
        testID={testID ? `${testID}-mark` : undefined}
      />
    </Animated.View>
  );
}

/** Built-in strings for CheckboxGroup, for translation. */
export type CheckboxGroupMessages = Pick<SelectionMessages, 'selectAll' | 'limit' | 'unavailable'>;

export type CheckboxGroupProps<T extends string = string> = {
  /** The options, in order. `description` and `disabledReason` show under the label. */
  options: readonly SelectionOption<T>[];
  /** The ticked values (controlled). */
  value?: readonly T[];
  /** The values ticked at first (uncontrolled). @default [] */
  defaultValue?: readonly T[];
  /** Reports the new list of ticked values. */
  onValueChange?: (value: T[]) => void;
  /** The group's name, spoken and shown as a heading. */
  label?: string;
  /** A tri-state parent row above the options ("Select all"): ticked when all are, mixed when some are. Pass `true` for the built-in text. */
  parentLabel?: string | true;
  /** Indent the options under the parent row. @default true */
  indent?: boolean;
  /** The most that can be ticked. An extra tap is refused with a shake, a limit haptic and one announcement. @default unlimited */
  max?: number;
  /** ★ Hold a row, then drag down the column to tick (or untick) a run of rows, one tick each. @default true */
  paintSelect?: boolean;
  /** How long a finger rests on a row before painting starts, in milliseconds (content timing). @default 300 */
  holdDelay?: number;
  /** Box shape for every row. @default 'square' */
  shape?: CheckboxShape;
  /** Box size for every row. @default 'md' */
  size?: CheckboxSize;
  /** Strike ticked labels through, for to-dos. @default false */
  strikeOnCheck?: boolean;
  /** No ticking or painting. @default false */
  disabled?: boolean;
  /** Haptics: a switch, or per part (`toggle` per tick and painted row, `limit` at `max`). @default true */
  haptics?: boolean | SelectionHaptics;
  /** Built-in strings. @default English */
  messages?: Partial<CheckboxGroupMessages>;
  /** Check and press motion. @default the app's feel */
  motion?: MotionOverride;
  /** Classes on the group. */
  className?: string;
  /** Group style. */
  style?: StyleProp<ViewStyle>;
  /** Group identifier; rows append `-<value>` (their wrappers `-row-<value>`), the parent `-all`, the paint gesture `-paint`. */
  testID?: string;
};

/**
 * A column of checkboxes with an optional tri-state parent ("Select all"), a `max`, and ★ paint:
 * hold a row, then drag down the column to tick or untick a run, one tick per row. The first row
 * painted decides whether the run ticks or unticks. Every row can still be tapped.
 */
export function CheckboxGroup<T extends string>({
  options,
  value,
  defaultValue,
  onValueChange,
  label,
  parentLabel,
  indent = true,
  max,
  paintSelect = true,
  holdDelay = 300,
  shape,
  size,
  strikeOnCheck,
  disabled = false,
  haptics,
  messages: messagesProp,
  motion,
  className,
  style,
  testID,
}: CheckboxGroupProps<T>) {
  const messages = resolveSelectionMessages(messagesProp);
  const [selected, setSelected] = useControllableState<readonly T[]>({
    value,
    defaultValue: defaultValue ?? [],
    onChange: (next) => onValueChange?.([...next]),
  });
  const feedback = useSelectionHaptics(haptics);
  const group = useCheckboxGroupValue<T>({
    value: selected,
    setValue: setSelected,
    max,
    feedback,
    limitMessage: max === undefined ? '' : messages.limit(max),
  });
  const enabled = useMemo(
    () => options.filter((option) => !option.disabled).map((option) => option.value),
    [options],
  );
  const parent = parentState(enabled, selected);
  const { framesSV, onItemLayout } = useItemFrames(options.length);
  // A press that started a paint run ends without toggling that row a second time.
  const painted = useRef(false);
  const blocked = useMemo(() => options.map((option) => Boolean(option.disabled)), [options]);
  const paint = usePaintSelect({
    enabled: paintSelect && !disabled,
    frames: framesSV,
    blocked,
    delay: holdDelay,
    isSelected: (index) => {
      const option = options[index];
      return option ? group.current.current.includes(option.value) : false;
    },
    onPaintStart: () => {
      painted.current = true;
      group.startRun();
      feedback.select.impact('medium');
    },
    onPaint: (index, mode) => {
      const option = options[index];
      if (option) group.set(option.value, mode === 'select');
    },
    testID,
  });
  const part = (suffix: string) => (testID ? `${testID}-${suffix}` : undefined);
  return (
    <View
      className={cn('gap-1', className)}
      style={style}
      accessibilityLabel={label}
      testID={testID}
    >
      {label ? (
        <Text
          accessibilityRole="header"
          className="text-footnote font-semibold text-muted-foreground"
        >
          {label}
        </Text>
      ) : null}
      {parentLabel ? (
        <Checkbox
          label={parentLabel === true ? messages.selectAll : parentLabel}
          checked={parent === 'checked'}
          indeterminate={parent === 'mixed'}
          disabled={disabled || enabled.length === 0}
          shape={shape}
          size={size}
          haptics={false}
          motion={motion}
          labelClassName="font-semibold"
          onCheckedChange={() => {
            const { next, limited } = toggleAll(enabled, group.current.current, max);
            feedback.toggle.selection();
            group.write(next);
            if (limited) {
              feedback.limit.notification('warning');
              if (max !== undefined)
                AccessibilityInfo.announceForAccessibility(messages.limit(max));
            }
          }}
          testID={part('all')}
        />
      ) : null}
      <GestureDetector gesture={paint.gesture}>
        <View collapsable={false} className={cn(parentLabel && indent && 'ps-8')}>
          {options.map((option, index) => (
            <View
              key={option.value}
              onLayout={onItemLayout(index)}
              testID={part(`row-${option.value}`)}
            >
              <FieldShake
                pulse={group.refused?.item === option.value ? group.refused.count : 0}
                motion={motion}
              >
                <Checkbox
                  label={option.label}
                  description={
                    option.disabled
                      ? (option.disabledReason ?? option.description)
                      : option.description
                  }
                  accessibilityHint={
                    option.disabled ? (option.disabledReason ?? messages.unavailable) : undefined
                  }
                  checked={selected.includes(option.value)}
                  disabled={disabled || option.disabled}
                  shape={shape}
                  size={size}
                  strikeOnCheck={strikeOnCheck}
                  haptics={false}
                  motion={motion}
                  onPressIn={() => {
                    painted.current = false;
                  }}
                  onCheckedChange={() => {
                    if (painted.current) painted.current = false;
                    else group.toggle(option.value);
                  }}
                  testID={part(option.value)}
                />
              </FieldShake>
            </View>
          ))}
        </View>
      </GestureDetector>
    </View>
  );
}
