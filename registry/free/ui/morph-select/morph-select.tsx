// swipeui:morph-select@1.1.3
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { ComponentRef } from 'react';
import {
  AccessibilityInfo,
  I18nManager,
  Platform,
  Pressable as NativePressable,
  ScrollView,
  View,
  useWindowDimensions,
} from 'react-native';
import type { StyleProp, ViewStyle } from 'react-native';
import Animated, {
  FadeIn,
  FadeInDown,
  FadeOut,
  LayoutAnimationConfig,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { GestureDetector } from 'react-native-gesture-handler';
import { useCSSVariable } from 'uniwind';
import { FieldGlyph, useControlRadius } from '@/components/swipeui/ui/field';
import { Pressable } from '@/components/swipeui/ui/pressable';
import { Text } from '@/components/swipeui/ui/text';
import { TextField } from '@/components/swipeui/ui/text-field';
import { OverlayPortal } from '@/components/swipeui/lib/overlay-host';
import { useControllableState } from '@/components/swipeui/hooks/use-controllable-state';
import { useMotion } from '@/components/swipeui/lib/motion';
import type { MotionOverride } from '@/components/swipeui/lib/motion';
import { cn } from '@/components/swipeui/lib/cn';
import {
  OptionList,
  keyOf,
  matchOptions,
  orderOptions,
  resolveSelectionMessages,
  useDirection,
  usePressDragRelease,
  useSelectionHaptics,
  useTypeahead,
} from '@/components/swipeui/lib/selection-core';
import type {
  ItemFrame,
  RollDirection,
  SelectionGroup,
  SelectionHaptics,
  SelectionKeyEvent,
  SelectionMessages,
  SelectionOption,
} from '@/components/swipeui/lib/selection-core';
import { panelRect, rowWindowFrames, showsSearch, useSwipeToClose } from '@/components/swipeui/ui/use-morph-select';
import type { WindowRect } from '@/components/swipeui/ui/use-morph-select';

export {
  AUTO_SEARCH_LIMIT,
  panelRect,
  rowWindowFrames,
  showsSearch,
  useSwipeToClose,
} from '@/components/swipeui/ui/use-morph-select';
import { useThemeSurface } from '@/components/swipeui/lib/theme';
export type { WindowRect } from '@/components/swipeui/ui/use-morph-select';

/** A morph-select option: the shared `SelectionOption`. */
export type MorphSelectOption<T extends string = string> = SelectionOption<T>;

const PILL: Record<'sm' | 'md' | 'lg', string> = {
  sm: 'min-h-9 px-3 gap-1.5',
  md: 'min-h-11 px-4 gap-2',
  lg: 'min-h-13 px-5 gap-2',
};
const LABEL: Record<'sm' | 'md' | 'lg', string> = {
  sm: 'text-subheadline',
  md: 'text-body',
  lg: 'text-body',
};

export type MorphSelectProps<T extends string = string> = {
  /** The spoken name ("Sort by"); the pill shows the chosen label. */
  label: string;
  /** The options, in order. Group them with `group` and `groups`. */
  options: readonly MorphSelectOption<T>[];
  /** Group headings, in order. */
  groups?: readonly SelectionGroup[];
  /** The chosen value (controlled); `null` means nothing is chosen. */
  value?: T | null;
  /** The value it starts with (uncontrolled). @default null */
  defaultValue?: T | null;
  /** Reports a pick. */
  onValueChange?: (value: T | null) => void;
  /** Shown in the pill with nothing chosen. @default 'Choose' */
  placeholder?: string;
  /** Which edge of the pill the panel grows from: `start` (the reading direction's start) or `end`. @default 'start' */
  align?: 'start' | 'end';
  /** The pill's widest size before its label truncates, in points. @default 240 */
  maxTriggerWidth?: number;
  /** The open panel's width, in points; it's never narrower than the pill. @default 280 */
  panelWidth?: number;
  /** The open panel's tallest height before its list scrolls, in points. @default 360 */
  maxPanelHeight?: number;
  /** A search field at the top of the panel: `auto` above 8 options, `always` or `never`. @default 'auto' */
  search?: 'auto' | 'always' | 'never';
  /** ★ Hold the pill, drag over the rows (a tick each) and release to pick. @default true */
  pressDragRelease?: boolean;
  /** How long the finger rests before the panel opens, in milliseconds (content timing). @default 350 */
  holdDelay?: number;
  /** ★ Swipe the open panel's handle down to close it without picking. @default true */
  swipeToClose?: boolean;
  /** On the web, letters on the pill pick the next match. @default true */
  typeahead?: boolean;
  /** The pill's height: `sm` 36pt, `md` 44pt, `lg` 52pt. @default 'md' */
  size?: 'sm' | 'md' | 'lg';
  /** `pill` (a capsule) or `preset` (the preset's control corners). @default 'pill' */
  shape?: 'pill' | 'preset';
  /** No opening or picking. @default false */
  disabled?: boolean;
  /** Built-in strings, for translation. @default SELECTION_MESSAGES (English) */
  messages?: Partial<SelectionMessages> & { placeholder?: string };
  /** Haptics: a switch, or per part (`select` for picks and drag ticks). @default true */
  haptics?: boolean | SelectionHaptics;
  /** Morph, highlight and label motion (overlay, select, morph roles). @default the app's feel */
  motion?: MotionOverride;
  /** Classes on the pill. */
  className?: string;
  /** Pill style. */
  style?: StyleProp<ViewStyle>;
  /** The pill's identifier; the panel appends `-panel`, rows `-option-<value>`, the search `-search`. */
  testID?: string;
};

/**
 * A pill that grows into its own option list and folds back. The panel springs from the pill's
 * frame to its own (anchored by `align`), the rows fade in, one highlight glides between them, and
 * the picked label flies back into the pill as it shrinks to fit. Search appears above 8 options.
 * ★ Hold the pill and drag to a row to pick in one motion; ★ swipe the panel down to close.
 */
export function MorphSelect<T extends string>({
  label,
  options: given,
  groups,
  value,
  defaultValue = null,
  onValueChange,
  placeholder,
  align = 'start',
  maxTriggerWidth = 240,
  panelWidth = 280,
  maxPanelHeight = 360,
  search = 'auto',
  pressDragRelease = true,
  holdDelay = 350,
  swipeToClose = true,
  typeahead = true,
  size = 'md',
  shape = 'pill',
  disabled = false,
  messages: messagesProp,
  haptics,
  motion,
  className,
  style,
  testID,
}: MorphSelectProps<T>) {
  const messages = resolveSelectionMessages(messagesProp);
  const options = useMemo(() => orderOptions(given, groups), [given, groups]);
  const [selected, setSelected] = useControllableState<T | null>({
    value,
    defaultValue,
    onChange: onValueChange,
  });
  const index = options.findIndex((option) => option.value === selected);
  const current = index >= 0 ? options[index] : undefined;
  const direction = useDirection(index);
  const feedback = useSelectionHaptics(haptics);
  const overlay = useMotion('overlay', motion);
  const part = useCallback(
    (suffix: string) => (testID ? `${testID}-${suffix}` : undefined),
    [testID],
  );
  const searching = showsSearch(search, options.length);

  const [open, setOpen] = useState(false);
  const [mounted, setMounted] = useState(false);
  const [held, setHeld] = useState(false);
  const [query, setQuery] = useState('');
  const [flight, setFlight] = useState(0);
  const pillRef = useRef<ComponentRef<typeof View>>(null);
  const [pill, setPill] = useState<WindowRect | null>(null);
  // Where the panel's layer starts in the window: its corner, or further in when the overlay
  // provider does, as inside a sheet or below a header. Everything here is worked out in the
  // window, so the frame takes this off.
  const layerRef = useRef<ComponentRef<typeof View>>(null);
  const [layer, setLayer] = useState<{ x: number; y: number } | null>(null);
  const [panelSize, setPanelSize] = useState({ width: panelWidth, height: 0 });
  const screen = useWindowDimensions();
  const rtl = I18nManager.isRTL;
  const panelHeight = Math.min(maxPanelHeight, panelSize.height || maxPanelHeight);
  // Memoized: the hold gesture's frames and the overlay's content depend on it.
  const rect = useMemo(
    () =>
      pill
        ? panelRect(pill, { width: panelWidth, height: panelHeight }, align, rtl, {
            width: screen.width,
            height: screen.height,
          })
        : null,
    [align, panelHeight, panelWidth, pill, rtl, screen.height, screen.width],
  );

  // The morph: 0 is the pill's frame, 1 the panel's.
  const progress = useSharedValue(0);
  /** Runs the morph to the panel or back to the pill, and says how long that takes. */
  const morphTo = useCallback(
    (target: 0 | 1) => {
      const duration = overlay.reduced ? overlay.fade.duration : overlay.spring.duration;
      progress.set(
        overlay.reduced ? withTiming(target, { duration }) : withSpring(target, overlay.spring),
      );
      return duration;
    },
    [overlay, progress],
  );
  const finish = useCallback(() => {
    setMounted(false);
    setLayer(null);
    setQuery('');
  }, []);
  // The panel unmounts once the fold-back has run its course (the overlay role's own duration), so
  // it doesn't rely on an animation callback the web bridge may not deliver.
  const unmountTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(unmountTimer.current), []);
  // The pill's place in the window, and the layer's: measured as the panel opens, and once more
  // when a new layer is laid out.
  const measurePill = useCallback(() => {
    const node = pillRef.current as unknown as {
      measureInWindow?: (callback: (x: number, y: number, w: number, h: number) => void) => void;
    } | null;
    node?.measureInWindow?.((x, y, width, height) => setPill({ x, y, width, height }));
  }, []);
  const measureLayer = useCallback(() => {
    layerRef.current?.measureInWindow((x, y) =>
      setLayer((old) => (old?.x === x && old.y === y ? old : { x, y })),
    );
  }, []);
  const show = useCallback(
    (instant = false) => {
      if (disabled) return;
      // Reopened while it folds back, the panel stays.
      clearTimeout(unmountTimer.current);
      setMounted(true);
      setOpen(true);
      if (instant) progress.set(1);
      measurePill();
      measureLayer();
    },
    [disabled, measureLayer, measurePill, progress],
  );
  // The morph starts once both places are known, so it grows from the pill. Held open, the panel
  // is at its full size from the start.
  const placed = pill !== null && layer !== null;
  useEffect(() => {
    if (open && placed && !held) morphTo(1);
  }, [held, morphTo, open, placed]);
  const close = useCallback(() => {
    setOpen(false);
    setHeld(false);
    clearTimeout(unmountTimer.current);
    unmountTimer.current = setTimeout(finish, morphTo(0));
    // Focus goes back to the pill on the web.
    if (Platform.OS === 'web')
      requestAnimationFrame(() => (pillRef.current as { focus?: () => void } | null)?.focus?.());
  }, [finish, morphTo]);

  const filtered = useMemo(
    () => (searching && query.trim() ? matchOptions(query, options) : options),
    [options, query, searching],
  );
  // Row frames for the label flight and press-drag-release.
  const [rowFrames, setRowFrames] = useState<readonly (ItemFrame | undefined)[]>([]);
  const [listOffset, setListOffset] = useState({ x: 0, y: 0 });
  const scrollY = useRef(0);
  const pick = useCallback(
    (next: T, announce = false) => {
      const at = filtered.findIndex((option) => option.value === next);
      const option = filtered[at];
      if (!option || option.disabled || disabled) return;
      feedback.select.selection();
      // The label flies from its row up into the pill.
      const frame = rowFrames[at];
      if (frame && rect && pill)
        setFlight(Math.round(rect.y + listOffset.y + frame.y - scrollY.current - pill.y));
      else setFlight(0);
      setSelected(next);
      if (announce) AccessibilityInfo.announceForAccessibility(option.label);
      close();
    },
    [close, disabled, feedback.select, filtered, listOffset.y, pill, rect, rowFrames, setSelected],
  );

  // ★ Hold, drag, release.
  const crossed = useRef(false);
  const hold = usePressDragRelease({
    enabled: pressDragRelease && !disabled && options.some((option) => !option.disabled),
    delay: holdDelay,
    onOpen: () => {
      crossed.current = false;
      feedback.select.impact('medium');
      setHeld(true);
      show(true);
    },
    onHover: (row) => {
      if (row < 0) return;
      crossed.current = true;
      feedback.select.selection();
    },
    onPick: (row) => {
      const option = filtered[row];
      if (option) pick(option.value, true);
    },
    onCancel: () => {
      setHeld(false);
      if (crossed.current) close();
    },
    testID,
  });
  const { setFrames } = hold;
  useEffect(() => {
    if (!open || !rect) {
      setFrames([]);
      return;
    }
    setFrames(
      rowWindowFrames(
        rowFrames,
        filtered.map((option) => Boolean(option.disabled)),
        rect,
        listOffset,
        scrollY.current,
      ),
    );
  }, [filtered, listOffset, open, rect, rowFrames, setFrames]);

  // Web: letters on the closed pill pick the next match; arrows open.
  const labels = useMemo(() => options.map((option) => option.label), [options]);
  const isDisabled = useCallback((row: number) => Boolean(options[row]?.disabled), [options]);
  const typed = useTypeahead({
    labels,
    active: index,
    isDisabled,
    enabled: typeahead && !disabled,
    onMatch: (row) => {
      const option = options[row];
      if (option) {
        setFlight(0);
        setSelected(option.value);
        AccessibilityInfo.announceForAccessibility(option.label);
      }
    },
  });
  const onPillKey = (event: SelectionKeyEvent) => {
    const key = keyOf(event);
    if (disabled) return;
    if (key === 'ArrowDown' || key === 'ArrowUp') {
      event.preventDefault?.();
      show();
    } else if (typed.handleKey(key)) event.preventDefault?.();
  };

  const swipe = useSwipeToClose({ enabled: swipeToClose && open, onClose: close, testID });
  const [chevron] = useCSSVariable(['--color-muted-foreground']);
  const control = useControlRadius();
  const pillRadius = shape === 'pill' ? 999 : control;
  const text = current?.label ?? placeholder ?? messagesProp?.placeholder ?? 'Choose';

  // The morphing frame: pill → panel; the pill's face fades out as the panel's content fades in.
  const panelGlass = useThemeSurface('menu', 'rounded-none');
  const frameStyle = useAnimatedStyle(() => {
    const p = Math.min(1, Math.max(0, progress.get()));
    if (!pill || !rect || !layer) return { opacity: 0 };
    return {
      opacity: 1,
      left: pill.x + (rect.x - pill.x) * p - layer.x,
      top: pill.y - layer.y,
      width: pill.width + (rect.width - pill.width) * p,
      height: pill.height + (rect.height - pill.height) * p,
      borderRadius: Math.min(pillRadius, pill.height / 2) * (1 - p) + 16 * p,
    };
  });
  const faceStyle = useAnimatedStyle(() => ({
    opacity: 1 - Math.min(1, Math.max(0, progress.get() * 2)),
  }));
  const contentStyle = useAnimatedStyle(() => ({
    opacity: Math.min(1, Math.max(0, progress.get() * 1.6 - 0.4)),
  }));

  const pillFace = (
    <View className="flex-row items-center">
      <PillLabel
        text={text}
        muted={!current}
        direction={direction}
        flight={flight}
        size={size}
        motion={motion}
        testID={part('value')}
      />
      <FieldGlyph name="chevron" color={String(chevron)} size={size === 'sm' ? 14 : 16} />
    </View>
  );

  const list = (
    <OptionList
      options={filtered}
      groups={query.trim() ? undefined : groups}
      value={selected === null ? [] : [selected]}
      onPick={(next) => pick(next)}
      activeValue={held && hold.hovered >= 0 ? (filtered[hold.hovered]?.value ?? null) : null}
      query={query.trim()}
      typeahead={typeahead && !searching}
      onEscape={close}
      onRowFrames={setRowFrames}
      onLayout={(event) => {
        const { x, y } = event.nativeEvent.layout;
        setListOffset((old) => (old.x === x && old.y === y ? old : { x, y }));
      }}
      disabled={disabled}
      messages={messagesProp}
      motion={motion}
      testID={part('option')}
    />
  );

  const panel = (
    <View
      ref={layerRef}
      collapsable={false}
      className="absolute left-0 top-0 right-0 bottom-0"
      pointerEvents="box-none"
      onLayout={measureLayer}
      {...({
        onKeyDown: (event: SelectionKeyEvent) => {
          if (keyOf(event) === 'Escape') close();
        },
      } as object)}
    >
      {/* A tap outside closes. */}
      <NativePressable
        accessible={false}
        className="absolute inset-0"
        onPress={close}
        testID={part('backdrop')}
      />
      {/* The panel's surface and shadow grow with the frame; its content is clipped inside. */}
      <Animated.View
        pointerEvents="none"
        className={cn('absolute shadow-card', panelGlass ? 'overflow-hidden' : 'bg-card')}
        style={frameStyle}
      >
        {/* The frame's animated corners clip the glass as the panel grows from the trigger. */}
        {panelGlass}
      </Animated.View>
      <Animated.View
        className="absolute overflow-hidden"
        style={frameStyle}
        accessibilityViewIsModal={open}
        testID={part('panel')}
      >
        <Animated.View
          pointerEvents="none"
          className={cn('absolute inset-0 bg-foreground/8 px-4')}
          style={faceStyle}
        >
          <View className="h-full justify-center">{pillFace}</View>
        </Animated.View>
        <Animated.View
          pointerEvents={open ? 'auto' : 'none'}
          style={[{ width: rect?.width, height: rect?.height }, contentStyle]}
        >
          <GestureDetector gesture={swipe}>
            <View collapsable={false} className="items-center pb-1 pt-2" accessible={false}>
              <View className="h-1 w-9 rounded-full bg-foreground/20" />
            </View>
          </GestureDetector>
          {searching ? (
            <View className="px-2 pb-1">
              <TextField
                label={messages.search}
                labelPlacement="hidden"
                placeholder={messages.searchPlaceholder}
                value={query}
                onValueChange={setQuery}
                clearable
                size="sm"
                autoCapitalize="none"
                autoCorrect={false}
                spellCheck={false}
                testID={part('search')}
              />
            </View>
          ) : null}
          <ScrollView
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
            scrollEventThrottle={16}
            onScroll={(event) => {
              scrollY.current = event.nativeEvent.contentOffset.y;
            }}
            contentContainerClassName="p-1.5"
          >
            {list}
          </ScrollView>
        </Animated.View>
      </Animated.View>
    </View>
  );

  return (
    <View className="self-start" style={style}>
      <GestureDetector gesture={hold.gesture}>
        <View collapsable={false}>
          <Pressable
            {...({ ref: pillRef } as object)}
            haptics={false}
            motion={motion}
            disabled={disabled}
            accessibilityRole="button"
            accessibilityLabel={`${label}: ${text}`}
            accessibilityState={{ expanded: open, disabled }}
            onPressIn={hold.resetPress}
            onPress={() => {
              if (hold.wasConsumed()) return;
              if (open) close();
              else show();
            }}
            {...({ onKeyDown: onPillKey } as object)}
            className={cn(
              'flex-row items-center bg-foreground/8 disabled:opacity-50',
              PILL[size],
              className,
            )}
            style={{ borderRadius: pillRadius, maxWidth: maxTriggerWidth }}
            testID={testID}
          >
            {pillFace}
          </Pressable>
        </View>
      </GestureDetector>
      {/* The panel's natural height, measured from a copy laid out off-screen (field pitfall 31).
          It stands on the pill's bottom edge, so a web page never grows to hold it. */}
      {mounted ? (
        <View
          pointerEvents="none"
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
          className="absolute opacity-0"
          style={{ width: rect?.width ?? panelWidth, left: -10000, bottom: 0 }}
        >
          <View
            onLayout={(event) => {
              const height = Math.ceil(event.nativeEvent.layout.height);
              setPanelSize((old) => (old.height === height ? old : { ...old, height }));
            }}
          >
            <View className="h-5" />
            {searching ? <View className="h-11" /> : null}
            <View className="p-1.5">
              <OptionList
                options={filtered}
                groups={query.trim() ? undefined : groups}
                value={selected === null ? [] : [selected]}
                onPick={() => {}}
                highlight="none"
                keyboard={false}
                typeahead={false}
              />
            </View>
          </View>
        </View>
      ) : null}
      {/* Mounted only while needed: unmounting the portal removes its entry at once. */}
      {mounted ? (
        <OverlayPortal
          open
          modal={false}
          placement="free"
          presentation="inline"
          animateOpacity={false}
          onDismiss={close}
          motion={motion}
          testID={part('overlay')}
        >
          {panel}
        </OverlayPortal>
      ) : null}
    </View>
  );
}

/** The pill's label: rolls by direction, or flies in from the picked row; fades under Reduce Motion. */
function PillLabel({
  text,
  muted,
  direction,
  flight,
  size,
  motion: override,
  testID,
}: {
  text: string;
  muted: boolean;
  direction: RollDirection;
  flight: number;
  size: 'sm' | 'md' | 'lg';
  motion?: MotionOverride;
  testID?: string;
}) {
  const morph = useMotion('morph', override);
  const from = flight !== 0 ? Math.max(-240, Math.min(240, flight)) : direction * 8;
  const entering =
    morph.reduced || from === 0
      ? FadeIn.duration(morph.fade.duration)
      : FadeInDown.springify()
          .duration(morph.spring.duration)
          .dampingRatio(morph.spring.dampingRatio)
          .withInitialValues({ opacity: 0, transform: [{ translateY: from }] });
  return (
    <LayoutAnimationConfig skipEntering skipExiting>
      <Animated.View
        key={text}
        entering={entering}
        exiting={FadeOut.duration(morph.exit.duration)}
        className="min-w-0 flex-initial flex-row"
      >
        <Text
          numberOfLines={1}
          className={cn(LABEL[size], 'font-medium', muted && 'text-muted-foreground')}
          testID={testID}
        >
          {text}
        </Text>
      </Animated.View>
    </LayoutAnimationConfig>
  );
}
