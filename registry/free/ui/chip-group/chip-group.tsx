// swipeui:chip-group@2.0.1
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { ComponentRef } from 'react';
import { AccessibilityInfo, I18nManager, Platform, ScrollView, View } from 'react-native';
import type { StyleProp, ViewStyle } from 'react-native';
import Animated, { FadeIn, LinearTransition } from 'react-native-reanimated';
import { Chip } from '@/components/swipeui/ui/chip';
import type { ChipIcon, ChipShape, ChipSize, ChipTone, ChipVariant } from '@/components/swipeui/ui/chip';
import { FieldShake } from '@/components/swipeui/ui/field';
import { useControllableState } from '@/components/swipeui/hooks/use-controllable-state';
import { useMotion } from '@/components/swipeui/lib/motion';
import type { MotionOverride } from '@/components/swipeui/lib/motion';
import { cn } from '@/components/swipeui/lib/cn';
import {
  resolveSelectionMessages,
  useSelectionHaptics,
} from '@/components/swipeui/lib/selection-core';
import type {
  SelectionHaptics,
  SelectionMessages,
  SelectionOption,
} from '@/components/swipeui/lib/selection-core';
import {
  edgeState,
  nextValue,
  physicalOffset,
  scrollOffset,
  scrollTarget,
  visibleOptions,
} from '@/components/swipeui/ui/use-chip-group';

export {
  edgeState,
  nextValue,
  physicalOffset,
  scrollOffset,
  scrollTarget,
  visibleOptions,
} from '@/components/swipeui/ui/use-chip-group';

/** A chip option: the shared `SelectionOption` (`icon` takes a node or `({ color, size }) => node`). */
export type ChipOption<T extends string = string> = Omit<SelectionOption<T>, 'icon'> & {
  icon?: ChipIcon;
};

/** Built-in strings, for translation. */
export type ChipGroupMessages = Pick<SelectionMessages, 'more' | 'limit' | 'unavailable'> & {
  /** The chip that folds the extra chips away again. */
  less: string;
  /** Announced after a long press keeps only one chip. */
  only: (label: string) => string;
};

const OWN_MESSAGES = {
  less: 'Show less',
  only: (label: string) => `Only ${label}`,
};

/** Fade strips from an edge inward: a soft edge without a gradient dependency. */
const FADE = [0.9, 0.62, 0.36, 0.14] as const;

export type ChipGroupProps<T extends string = string> = {
  /** The chips, in order. */
  options: readonly ChipOption<T>[];
  /** The chosen values (controlled), in option order. */
  value?: readonly T[];
  /** The values chosen at first (uncontrolled). @default [] */
  defaultValue?: readonly T[];
  /** Reports the chosen values, in option order. */
  onValueChange?: (value: readonly T[]) => void;
  /** One chip at a time, or several. @default 'multiple' */
  type?: 'single' | 'multiple';
  /** 1.x name for `type` (single also lets a second tap clear it). */
  selectionMode?: 'single' | 'multiple';
  /** Single: a second tap on the chosen chip clears it. @default false (true with 1.x `selectionMode`) */
  clearable?: boolean;
  /** Multiple: the most that can be chosen. An extra tap shakes, plays a limit haptic and is announced once. @default unlimited */
  max?: number;
  /** `wrap` onto lines, or ★ `scroll` in one row with soft edges that follows the chosen chip. @default 'wrap' */
  layout?: 'wrap' | 'scroll';
  /** Wrap: fold chips past this many behind a "+N more" chip. Chosen chips always stay visible. @default all */
  maxVisible?: number;
  /** ★ Multiple: long-press a chip to choose it alone, with an impact haptic. @default true */
  soloOnLongPress?: boolean;
  /** Chips at rest. @default 'tinted' */
  variant?: ChipVariant;
  /** Chips' colour at rest. @default 'neutral' */
  tone?: ChipTone;
  /** Chosen chips' look. @default 'solid' */
  selectedVariant?: ChipVariant;
  /** Chosen chips' colour. @default 'primary' */
  selectedTone?: ChipTone;
  /** Chip size. @default 'md' */
  size?: ChipSize;
  /** Chip shape. @default 'preset' */
  shape?: ChipShape;
  /** Chosen chips draw a check on. @default true */
  check?: boolean;
  /** Scroll: the colour class of the soft edges; match the surface behind the row. @default 'bg-background' */
  fadeClassName?: string;
  /** No choosing. @default false */
  disabled?: boolean;
  /** Haptics: a switch, or per part (`toggle`, `select` for a long press, `limit` at `max`). @default true */
  haptics?: boolean | SelectionHaptics;
  /** Built-in strings. @default English */
  messages?: Partial<ChipGroupMessages>;
  /** Chip, layout and reveal motion. @default the app's feel */
  motion?: MotionOverride;
  /** Spoken group name. */
  accessibilityLabel?: string;
  /** Root classes. */
  className?: string;
  /** Root style. */
  style?: StyleProp<ViewStyle>;
  /** Root identifier; chips append `-<value>`, the more chip `-more`. */
  testID?: string;
};

/**
 * A group of chips. Chosen chips draw a check on and neighbours glide aside, even across lines.
 * Past `maxVisible`, the rest fold behind "+N more" (chosen chips never hide) and stagger back in.
 * ★ `layout="scroll"` keeps one row with soft edges that scrolls the chosen chip into view, and a
 * long press chooses one chip alone.
 */
export function ChipGroup<T extends string>({
  options,
  value,
  defaultValue = [],
  onValueChange,
  type: typeProp,
  selectionMode,
  clearable: clearableProp,
  max,
  layout: arrangement = 'wrap',
  maxVisible,
  soloOnLongPress = true,
  variant,
  tone,
  selectedVariant,
  selectedTone,
  size,
  shape,
  check,
  fadeClassName = 'bg-background',
  disabled = false,
  haptics,
  messages: messagesProp,
  motion: override,
  accessibilityLabel,
  className,
  style,
  testID,
}: ChipGroupProps<T>) {
  const type = typeProp ?? selectionMode ?? 'multiple';
  const clearable = clearableProp ?? selectionMode === 'single';
  const messages = useMemo(
    () => ({ ...resolveSelectionMessages(undefined), ...OWN_MESSAGES, ...messagesProp }),
    [messagesProp],
  );
  const [selected, setSelected] = useControllableState<readonly T[]>({
    value,
    defaultValue,
    onChange: onValueChange,
  });
  const feedback = useSelectionHaptics(haptics);
  const layoutMotion = useMotion('layout', override);
  const list = useMotion('list', override);
  const glide = layoutMotion.reduced
    ? undefined
    : LinearTransition.springify()
        .duration(layoutMotion.spring.duration)
        .dampingRatio(layoutMotion.spring.dampingRatio);
  const [expanded, setExpanded] = useState(false);
  const [revealed, setRevealed] = useState(false);
  const [refused, setRefused] = useState<{ value: T; count: number } | null>(null);
  const part = (suffix: string) => (testID ? `${testID}-${suffix}` : undefined);
  const scroll = arrangement === 'scroll';

  // ★ Scroll row: soft edges where there's more, and the chosen chip kept in view.
  const scrollRef = useRef<ComponentRef<typeof ScrollView>>(null);
  const [frames, setFrames] = useState<Record<string, { x: number; width: number }>>({});
  const setFrame = useCallback((key: string, frame: { x: number; width: number }) => {
    setFrames((old) =>
      old[key]?.x === frame.x && old[key]?.width === frame.width
        ? old
        : { ...old, [key]: { x: frame.x, width: frame.width } },
    );
  }, []);
  const [metrics, setMetrics] = useState({ offset: 0, content: 0, viewport: 0 });
  const rtl = I18nManager.isRTL;
  const web = Platform.OS === 'web';
  const edges = edgeState(
    physicalOffset(metrics.offset, metrics.content, metrics.viewport, rtl, web),
    metrics.content,
    metrics.viewport,
    rtl,
  );
  const focus = selected[selected.length - 1];
  const focusFrame = focus ? frames[focus] : undefined;
  // Scrolling itself never re-runs this: the offset is read from a ref.
  const offsetRef = useRef(0);
  const reduced = layoutMotion.reduced;
  const content = metrics.content;
  useEffect(() => {
    if (!scroll || !focusFrame || metrics.viewport <= 0) return;
    const now = physicalOffset(offsetRef.current, content, metrics.viewport, rtl, web);
    const x = scrollTarget(focusFrame, now, metrics.viewport, 24);
    if (x !== null)
      scrollRef.current?.scrollTo({
        x: scrollOffset(x, content, metrics.viewport, rtl, web),
        animated: !reduced,
      });
  }, [content, focusFrame, metrics.viewport, reduced, rtl, scroll, web]);

  const choose = (option: ChipOption<T>, on: boolean) => {
    if (disabled || option.disabled) return;
    if (type === 'multiple' && on && max !== undefined && selected.length >= max) {
      feedback.limit.notification('warning');
      setRefused((old) => ({ value: option.value, count: (old?.count ?? 0) + 1 }));
      AccessibilityInfo.announceForAccessibility(messages.limit(max));
      return;
    }
    setSelected(nextValue(options, selected, option.value, on, type, clearable));
  };
  const solo = (option: ChipOption<T>) => {
    if (disabled || option.disabled) return;
    feedback.select.impact('medium');
    setSelected([option.value]);
    AccessibilityInfo.announceForAccessibility(messages.only(option.label));
  };

  const { shown, hidden } = visibleOptions(
    options,
    selected,
    scroll ? undefined : maxVisible,
    expanded,
  );
  const chips = shown.map((option, index) => {
    const on = selected.includes(option.value);
    const late = revealed && maxVisible !== undefined && options.indexOf(option) >= maxVisible;
    return (
      <Animated.View
        key={option.value}
        layout={glide}
        entering={
          late
            ? FadeIn.duration(list.fade.duration).delay(
                Math.min((index - (maxVisible ?? 0)) * list.stagger, list.maxStagger),
              )
            : undefined
        }
        onLayout={scroll ? (event) => setFrame(option.value, event.nativeEvent.layout) : undefined}
        testID={part(`item-${option.value}`)}
      >
        <FieldShake pulse={refused?.value === option.value ? refused.count : 0} motion={override}>
          <Chip
            selected={on}
            onSelectedChange={(next) => choose(option, next)}
            onLongPress={
              soloOnLongPress && type === 'multiple' && !disabled && !option.disabled
                ? () => solo(option)
                : undefined
            }
            icon={option.icon}
            accessibilityLabel={option.label}
            accessibilityHint={
              option.disabled ? (option.disabledReason ?? messages.unavailable) : undefined
            }
            disabled={disabled || option.disabled}
            variant={variant}
            tone={tone}
            selectedVariant={selectedVariant}
            selectedTone={selectedTone}
            size={size}
            shape={shape}
            check={check}
            haptics={haptics}
            motion={override}
            testID={part(option.value)}
          >
            {option.label}
          </Chip>
        </FieldShake>
      </Animated.View>
    );
  });

  if (scroll)
    return (
      <View
        accessibilityLabel={accessibilityLabel}
        className={cn('relative', className)}
        style={style}
        testID={testID}
      >
        <ScrollView
          ref={scrollRef}
          horizontal
          // iOS answers a tap on the status bar only while one scroll view on screen takes it: the
          // page's own.
          scrollsToTop={false}
          showsHorizontalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          scrollEventThrottle={16}
          onLayout={(event) => {
            const viewport = event.nativeEvent.layout.width;
            setMetrics((old) => (old.viewport === viewport ? old : { ...old, viewport }));
          }}
          onContentSizeChange={(content) =>
            setMetrics((old) => (old.content === content ? old : { ...old, content }))
          }
          onScroll={(event) => {
            const offset = event.nativeEvent.contentOffset.x;
            offsetRef.current = offset;
            setMetrics((old) => (old.offset === offset ? old : { ...old, offset }));
          }}
          contentContainerClassName="flex-row items-center gap-2 py-1.5"
          testID={part('scroll')}
        >
          {chips}
        </ScrollView>
        {edges.start ? (
          <Fade side="start" className={fadeClassName} testID={part('fade-start')} />
        ) : null}
        {edges.end ? <Fade side="end" className={fadeClassName} testID={part('fade-end')} /> : null}
      </View>
    );

  return (
    <Animated.View
      accessibilityLabel={accessibilityLabel}
      className={cn('flex-row flex-wrap gap-2', className)}
      style={style}
      layout={glide}
      testID={testID}
    >
      {chips}
      {hidden > 0 || (expanded && maxVisible !== undefined && maxVisible < options.length) ? (
        <Animated.View layout={glide}>
          <Chip
            variant="ghost"
            tone="primary"
            size={size}
            shape={shape}
            haptics={haptics}
            motion={override}
            disabled={disabled}
            onPress={() => {
              setRevealed(!expanded);
              setExpanded(!expanded);
            }}
            testID={part('more')}
          >
            {expanded ? messages.less : messages.more(hidden)}
          </Chip>
        </Animated.View>
      ) : null}
    </Animated.View>
  );
}

/** A soft edge: a few strips of the surface colour, strongest at the edge. */
function Fade({
  side,
  className,
  testID,
}: {
  side: 'start' | 'end';
  className: string;
  testID?: string;
}) {
  return (
    <View
      pointerEvents="none"
      accessible={false}
      className={cn(
        'absolute inset-y-0 w-6 flex-row',
        side === 'start' ? 'start-0' : 'end-0 flex-row-reverse',
      )}
      testID={testID}
    >
      {FADE.map((opacity) => (
        <View key={opacity} className={cn('flex-1', className)} style={{ opacity }} />
      ))}
    </View>
  );
}
