// swipeui:dropdown@3.1.3
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import type { ComponentRef, ReactNode, RefObject } from 'react';
import { AccessibilityInfo, FlatList, Platform, View, useWindowDimensions } from 'react-native';
import type { ScrollView, StyleProp, ViewStyle } from 'react-native';
import { GestureDetector, Gesture } from 'react-native-gesture-handler';
import Animated, {
  FadeIn,
  FadeInDown,
  FadeOut,
  LayoutAnimationConfig,
} from 'react-native-reanimated';
import { cn } from '@/components/swipeui/lib/cn';
import { useMotion } from '@/components/swipeui/lib/motion';
import type { MotionOverride } from '@/components/swipeui/lib/motion';
import {
  Field,
  FieldAction,
  FieldGlyph,
  FieldLabel,
  FieldShake,
  FieldTrigger,
  fieldTextVariants,
  useErrorPulse,
} from '@/components/swipeui/ui/field';
import type {
  FieldAppearance,
  FieldDisabledStyle,
  FieldFocusRing,
  FieldIcon,
  FieldLabelPlacement,
  FieldRequiredIndicator,
  FieldShape,
  FieldSize,
  FieldStatus,
} from '@/components/swipeui/ui/field';
import { Checkbox } from '@/components/swipeui/ui/checkbox';
import { MorphSelect } from '@/components/swipeui/ui/morph-select';
import { Text } from '@/components/swipeui/ui/text';
import { TextField } from '@/components/swipeui/ui/text-field';
import { Sheet, SheetScrollView } from '@/components/swipeui/sheet/sheet';
import { Popover } from '@/components/swipeui/overlay/popover';
import type { PopoverViewport } from '@/components/swipeui/overlay/popover';
import { useControllableState } from '@/components/swipeui/hooks/use-controllable-state';
import { useHaptics } from '@/components/swipeui/hooks/use-haptics';
import {
  OptionList,
  matchOptions,
  orderOptions,
  resolvePresentation,
  resolveSelectionMessages,
  useDirection,
  usePressDragRelease,
  useSelectionHaptics,
  useTypeahead,
  keyOf,
} from '@/components/swipeui/lib/selection-core';
import type {
  ItemFrame,
  PressDragFrame,
  RollDirection,
  SelectionGroup,
  SelectionHaptics,
  SelectionKeyEvent,
  SelectionMessages,
  SelectionOption,
  SelectionPresentation,
} from '@/components/swipeui/lib/selection-core';
import { useSwipeToCycle } from '@/components/swipeui/ui/use-dropdown';

export { swipeStep, useSwipeToCycle } from '@/components/swipeui/ui/use-dropdown';

/** A dropdown option: the shared `SelectionOption`. */
export type DropdownOption<T extends string = string> = SelectionOption<T>;
/** @deprecated Select's name for `DropdownOption`; the item was renamed Dropdown. */
export type SelectOption<T extends string = string> = DropdownOption<T>;

export type DropdownProps<T extends string = string> = {
  /** The visible and spoken name. An empty string hides it visually. */
  label: string;
  /** The options, in order. Group them with `group` and `groups`. */
  options: readonly DropdownOption<T>[];
  /** Group headings, in order. Options name them through `group`. */
  groups?: readonly SelectionGroup[];
  /** The chosen value (controlled); `null` means nothing is chosen. */
  value?: T | null;
  /** The value it starts with (uncontrolled). @default null */
  defaultValue?: T | null;
  /** Reports a new value, or `null` after clearing. */
  onValueChange?: (value: T | null) => void;
  /** Shown, muted, when nothing is chosen. @default 'Choose an option' */
  placeholder?: string;
  /** `popover` anchors the list under the field; `sheet` slides it up; `auto` uses a popover for 7 options or fewer without search, and a sheet otherwise. @default 'auto' */
  presentation?: SelectionPresentation;
  /** 1.x look: `sheet` means `presentation="sheet"`; `morph` renders Morph select (a pill that grows into its list). @default undefined */
  variant?: 'sheet' | 'morph';
  /** A search field above the options. Search needs the keyboard, so it implies a sheet. @default false */
  searchable?: boolean;
  /** A clear button inside the field while a value is chosen. @default false */
  clearable?: boolean;
  /** ★ Hold the field to open the popover, drag over the rows (a tick each) and release to pick. Popover only. @default true */
  pressDragRelease?: boolean;
  /** How long the finger rests before the list opens, in milliseconds (content timing). @default 350 */
  holdDelay?: number;
  /** ★ Swipe the closed field sideways to step to the next or previous option. Screen readers get Next and Previous actions. @default false */
  swipeToCycle?: boolean;
  /** On the web, typing letters on the field or in the list jumps to the next matching option. @default true */
  typeahead?: boolean;
  /** The value rolls up for a later option and down for an earlier one. @default true */
  rollValue?: boolean;
  /** One highlight glides to the chosen row and follows a drag; `none` draws nothing. @default 'glide' */
  highlight?: 'glide' | 'none';
  /** The popover's tallest height before it scrolls, in points. @default 320 */
  maxListHeight?: number;
  /** Supporting text under the field. */
  helper?: string;
  /** Validation message. A new one shakes the field once and plays an error haptic. */
  error?: string;
  /** Confirmation text; replaces the helper. */
  success?: string;
  /** Validation state shown on the field. @default 'idle' */
  status?: FieldStatus;
  /** Marks the field required; "Required" is spoken. @default false */
  required?: boolean;
  /** How a required field is marked. @default 'asterisk' */
  requiredIndicator?: FieldRequiredIndicator;
  /** Show "Optional" after the label. @default false */
  optionalIndicator?: boolean;
  /** Prevents opening, picking, swiping and clearing. @default false */
  disabled?: boolean;
  /** `muted` lightens the field without opacity; `dim` lowers it to 50%. @default 'muted' */
  disabledStyle?: FieldDisabledStyle;
  /** The field's surface. @default 'filled' */
  appearance?: FieldAppearance;
  /** `sm` 36pt, `md` 44pt, `lg` 52pt. @default 'md' */
  size?: FieldSize;
  /** `preset` follows the preset's corners; `pill` is a capsule. @default 'preset' */
  shape?: FieldShape;
  /** Where the label sits: above, inside at the top (`inset`, best at `lg`), or spoken only. `floating` draws as `inset`. @default 'above' */
  labelPlacement?: FieldLabelPlacement;
  /** The ring and halo shown while the list is open. @default 'halo' */
  focusRing?: FieldFocusRing;
  /** A leading icon in the field: a node, or a function given the state colour and size. */
  leadingIcon?: FieldIcon;
  /** Built-in strings, for translation. @default SELECTION_MESSAGES (English) */
  messages?: Partial<SelectionMessages>;
  /** Haptics: a switch, or per part (`select` for picks and drag ticks, `limit` at the ends of a swipe, `clear`). @default true */
  haptics?: boolean | SelectionHaptics;
  /** Field, list, highlight and value motion. @default the app's feel */
  motion?: MotionOverride;
  /** Classes on the field. */
  className?: string;
  /** Field style. */
  style?: StyleProp<ViewStyle>;
  /** The trigger's identifier. The list appends `-option` and rows `-option-<value>`; the clear button `-clear`. */
  testID?: string;
};

/**
 * @deprecated Select 1.x's props, kept so Multi-select's own props don't change before its 2.0.
 */
export type SelectLegacyProps<T extends string = string> = {
  /** Visible field label. */
  label: string;
  /** Available options. */
  options: readonly DropdownOption<T>[];
  /** Controlled selection; null means empty. */
  value?: T | null;
  /** Initial selection. @default null */
  defaultValue?: T | null;
  /** Reports a chosen value. */
  onValueChange?: (value: T | null) => void;
  /** Empty trigger text. @default 'Choose an option' */
  placeholder?: string;
  /** Sheet or in-place morphing list. @default 'sheet' */
  variant?: 'sheet' | 'morph';
  /** Local search within the list. @default false */
  searchable?: boolean;
  /** Supporting instructions. */
  helper?: string;
  /** Validation message. */
  error?: string;
  /** Prevent opening and selection. @default false */
  disabled?: boolean;
  /** Interaction feedback. @default true */
  haptics?: boolean;
  /** Shared press/layout/overlay feel. @default the app feel */
  motion?: MotionOverride;
  /** Root classes. */
  className?: string;
  /** Native layout escape hatch. */
  style?: StyleProp<ViewStyle>;
  /** Root ID; trigger and options append identifiers. */
  testID?: string;
};

/** Everything the trigger draws, kept in context so the gesture detector above it never re-renders. */
type TriggerState = {
  label: string;
  text: string;
  hasValue: boolean;
  placeholder: string;
  open: boolean;
  direction: RollDirection;
  roll: boolean;
  inset: boolean;
  size: FieldSize;
  disabled: boolean;
  disabledStyle: FieldDisabledStyle;
  appearance?: FieldAppearance;
  shape?: FieldShape;
  focusRing?: FieldFocusRing;
  leadingIcon?: FieldIcon;
  clear?: ReactNode;
  hint?: string;
  actions?: { name: string; label: string }[];
  onAction?: (name: string) => void;
  onPressIn: () => void;
  onPress: () => void;
  onKeyDown: (event: SelectionKeyEvent) => void;
  triggerRef: RefObject<ComponentRef<typeof View> | null>;
  motion?: MotionOverride;
  testID?: string;
};

const TriggerContext = createContext<TriggerState | null>(null);

/**
 * A field that opens a list of options. Short lists open in a popover anchored under the field,
 * long or searchable ones in a sheet. The list glides one highlight to the chosen row and draws its
 * check on; the field's value rolls in the direction of travel. On a phone, hold the field and
 * drag over the rows to pick in one motion, or turn on `swipeToCycle` to step through options
 * with a sideways swipe.
 */
export function Dropdown<T extends string>(props: DropdownProps<T>) {
  if (props.variant !== 'morph') return <DropdownField {...props} />;
  // 1.x `variant="morph"` renders Morph select: a pill that grows into its list.
  const {
    label,
    options,
    groups,
    value,
    defaultValue,
    onValueChange,
    placeholder,
    disabled,
    pressDragRelease,
    holdDelay,
    typeahead,
    size,
    messages,
    haptics,
    motion,
    className,
    style,
    testID,
  } = props;
  return (
    <MorphSelect
      label={label}
      options={options}
      groups={groups}
      value={value}
      defaultValue={defaultValue}
      onValueChange={onValueChange}
      placeholder={placeholder}
      disabled={disabled}
      pressDragRelease={pressDragRelease}
      holdDelay={holdDelay}
      typeahead={typeahead}
      size={size}
      messages={messages}
      haptics={haptics}
      motion={motion}
      className={className}
      style={style}
      testID={testID}
    />
  );
}

function DropdownField<T extends string>({
  label,
  options: given,
  groups,
  value,
  defaultValue = null,
  onValueChange,
  placeholder,
  presentation = 'auto',
  variant,
  searchable = false,
  clearable = false,
  pressDragRelease = true,
  holdDelay = 350,
  swipeToCycle = false,
  typeahead = true,
  rollValue = true,
  highlight = 'glide',
  maxListHeight = 320,
  helper,
  error,
  success,
  status,
  required,
  requiredIndicator,
  optionalIndicator,
  disabled = false,
  disabledStyle = 'muted',
  appearance,
  size = 'md',
  shape,
  labelPlacement = 'above',
  focusRing,
  leadingIcon,
  messages: messagesProp,
  haptics,
  motion,
  className,
  style,
  testID,
}: DropdownProps<T>) {
  const messages = resolveSelectionMessages(messagesProp);
  const shownPlaceholder = placeholder ?? 'Choose an option';
  const options = useMemo(() => orderOptions(given, groups), [given, groups]);
  const [selected, setSelected] = useControllableState<T | null>({
    value,
    defaultValue,
    onChange: onValueChange,
  });
  const [open, setOpen] = useState(false);
  const [heldOpen, setHeldOpen] = useState(false);
  const [query, setQuery] = useState('');
  const feedback = useSelectionHaptics(haptics);
  const index = options.findIndex((option) => option.value === selected);
  const current = index >= 0 ? options[index] : undefined;
  const direction = useDirection(index);
  const mode = resolvePresentation({
    // Search needs the keyboard and room to scroll, so on Select it always means a sheet.
    presentation: variant === 'sheet' || searchable ? 'sheet' : presentation,
    count: options.length,
    searchable,
  });
  const triggerRef = useRef<ComponentRef<typeof View>>(null);
  const rowFocus = useRef<ComponentRef<typeof View>>(null);
  const scrollRef = useRef<ComponentRef<typeof ScrollView>>(null);
  const part = useCallback(
    (suffix: string) => (testID ? `${testID}-${suffix}` : undefined),
    [testID],
  );

  const commit = useCallback(
    (next: T | null, announce: boolean) => {
      if (disabled) return;
      setSelected(next);
      if (announce) {
        const text =
          next === null ? messages.cleared : options.find((o) => o.value === next)?.label;
        if (text) AccessibilityInfo.announceForAccessibility(text);
      }
    },
    [disabled, messages.cleared, options, setSelected],
  );
  const close = useCallback(() => {
    setOpen(false);
    setHeldOpen(false);
    setQuery('');
  }, []);
  const pick = useCallback(
    (next: T, announce = false) => {
      const option = options.find((entry) => entry.value === next);
      if (!option || option.disabled || disabled) return;
      feedback.select.selection();
      commit(next, announce);
      close();
    },
    [close, commit, disabled, feedback.select, options],
  );

  // ★ Hold, drag over the rows, release to pick (popover only).
  const [viewport, setViewport] = useState<PopoverViewport | null>(null);
  const [rowFrames, setRowFrames] = useState<readonly (ItemFrame | undefined)[]>([]);
  const [listFrame, setListFrame] = useState({ x: 0, y: 0 });
  const crossed = useRef(false);
  const hold = usePressDragRelease({
    enabled:
      pressDragRelease && mode === 'popover' && !disabled && options.some((o) => !o.disabled),
    delay: holdDelay,
    onOpen: () => {
      crossed.current = false;
      feedback.select.impact('medium');
      setHeldOpen(true);
      setOpen(true);
    },
    onHover: (row) => {
      if (row < 0) return;
      crossed.current = true;
      feedback.select.selection();
    },
    onPick: (row) => {
      const option = options[row];
      if (option) pick(option.value, true);
    },
    onCancel: () => {
      // Lifting without ever reaching a row leaves the list open for taps; dragging away cancels.
      setHeldOpen(false);
      if (crossed.current) close();
    },
    testID,
  });
  const { setFrames } = hold;
  useEffect(() => {
    if (!open || !viewport || mode !== 'popover') {
      setFrames([]);
      return;
    }
    const top = viewport.y;
    const bottom = viewport.y + viewport.height;
    const frames: PressDragFrame[] = [];
    rowFrames.forEach((frame, row) => {
      if (!frame || options[row]?.disabled) return;
      const y = viewport.y + listFrame.y + frame.y - viewport.scrollY;
      const clippedTop = Math.max(top, y);
      const clippedBottom = Math.min(bottom, y + frame.height);
      if (clippedBottom > clippedTop)
        frames.push({
          index: row,
          x: viewport.x + listFrame.x + frame.x,
          y: clippedTop,
          width: frame.width,
          height: clippedBottom - clippedTop,
        });
    });
    setFrames(frames);
  }, [listFrame, mode, open, options, rowFrames, setFrames, viewport]);

  // ★ Swipe to cycle, and the screen reader's Next / Previous actions.
  const step = useCallback(
    (by: 1 | -1) => {
      if (disabled) return;
      let at = index;
      for (;;) {
        at += by;
        if (at < 0 || at >= options.length) {
          feedback.limit.notification('warning');
          return;
        }
        if (!options[at]?.disabled) break;
      }
      const option = options[at];
      if (!option) return;
      feedback.select.selection();
      commit(option.value, true);
    },
    [commit, disabled, feedback.limit, feedback.select, index, options],
  );
  const swipe = useSwipeToCycle({
    enabled: swipeToCycle && !disabled && !open,
    onStep: step,
    testID,
  });
  const gesture = useMemo(() => Gesture.Race(swipe, hold.gesture), [hold.gesture, swipe]);

  // Web: letters on the closed field jump to the next match; arrows open the list.
  const labels = useMemo(() => options.map((option) => option.label), [options]);
  const isDisabled = useCallback((row: number) => Boolean(options[row]?.disabled), [options]);
  const typed = useTypeahead({
    labels,
    active: index,
    isDisabled,
    enabled: typeahead && !disabled,
    onMatch: (row) => {
      const option = options[row];
      if (option) commit(option.value, true);
    },
  });
  const onTriggerKey = useCallback(
    (event: SelectionKeyEvent) => {
      const key = keyOf(event);
      if (disabled) return;
      if (key === 'ArrowDown' || key === 'ArrowUp') {
        event.preventDefault?.();
        setOpen(true);
      } else if (typed.handleKey(key)) event.preventDefault?.();
    },
    [disabled, typed],
  );

  const pulse = useErrorPulse(error);
  const errorFeedback = useHaptics(haptics !== false);
  useEffect(() => {
    if (pulse > 0) errorFeedback.notification('error');
  }, [errorFeedback, pulse]);

  const clearButton =
    clearable && current && !disabled ? (
      <FieldAction
        icon={({ color, size: glyph }) => <FieldGlyph name="clear" color={color} size={glyph} />}
        accessibilityLabel={messages.clear}
        keepFocus={false}
        onPress={() => {
          feedback.clear.impact();
          commit(null, true);
        }}
        testID={part('clear')}
      />
    ) : undefined;
  const inset = labelPlacement === 'inset' || labelPlacement === 'floating';
  const trigger: TriggerState = {
    label,
    text: current?.label ?? shownPlaceholder,
    hasValue: Boolean(current),
    placeholder: shownPlaceholder,
    open,
    direction,
    roll: rollValue,
    inset,
    size,
    disabled,
    disabledStyle,
    appearance,
    shape,
    focusRing,
    leadingIcon: current?.icon ?? leadingIcon,
    clear: clearButton,
    hint:
      [error ?? success ?? helper, swipeToCycle ? messages.cycleHint : undefined]
        .filter(Boolean)
        .join('. ') || undefined,
    actions: swipeToCycle
      ? [
          { name: 'next', label: messages.nextOption },
          { name: 'previous', label: messages.previousOption },
        ]
      : undefined,
    onAction: (name) => {
      if (name === 'next') step(1);
      else if (name === 'previous') step(-1);
    },
    onPressIn: hold.resetPress,
    onPress: () => {
      if (hold.wasConsumed() || disabled) return;
      if (open) close();
      else setOpen(true);
    },
    onKeyDown: onTriggerKey,
    triggerRef,
    motion,
    testID,
  };
  // The detector and its child never re-render while a finger is down: the trigger reads its
  // state from context instead (a re-rendered detector reconfigures the native recognizer).
  const detector = useMemo(
    () => (
      <GestureDetector gesture={gesture}>
        <View collapsable={false}>
          <DropdownTrigger />
        </View>
      </GestureDetector>
    ),
    [gesture],
  );
  const anchor = (
    <TriggerContext.Provider value={trigger}>
      <FieldShake pulse={pulse} motion={motion}>
        {detector}
      </FieldShake>
    </TriggerContext.Provider>
  );

  const filtered = useMemo(
    () => (searchable ? matchOptions(query, options) : options),
    [options, query, searchable],
  );
  const screen = useWindowDimensions();
  const list = (
    <OptionList
      options={filtered}
      value={selected === null ? [] : [selected]}
      onPick={(next) => pick(next)}
      groups={groups}
      highlight={highlight}
      activeValue={
        hold.holding && hold.hovered >= 0 ? (options[hold.hovered]?.value ?? null) : null
      }
      query={query}
      typeahead={typeahead && !searchable}
      onEscape={close}
      focusRef={rowFocus}
      scrollRef={scrollRef}
      onRowFrames={setRowFrames}
      onLayout={(event) => {
        const { x, y } = event.nativeEvent.layout;
        setListFrame((old) => (old.x === x && old.y === y ? old : { x, y }));
      }}
      disabled={disabled}
      messages={messagesProp}
      motion={motion}
      testID={part('option')}
    />
  );
  return (
    <Field
      label={label}
      helper={helper}
      error={error}
      success={success}
      status={status}
      required={required}
      requiredIndicator={requiredIndicator}
      optionalIndicator={optionalIndicator}
      disabled={disabled}
      disabledStyle={disabledStyle}
      appearance={appearance}
      size={size}
      shape={shape}
      labelPlacement={labelPlacement}
      focusRing={focusRing}
      motion={motion}
      className={className}
      style={style}
    >
      {mode === 'popover' ? (
        <Popover
          anchor={anchor}
          triggerLabel={label}
          title={label || shownPlaceholder}
          showTitle={false}
          closeButton="never"
          density="compact"
          side="below"
          width="anchor"
          maxContentHeight={maxListHeight}
          presentation="inline"
          // Held open: no backdrop or focus trap while the finger is down, and no entrance, so the
          // rows sit still under it. Native focus moves in once the hold ends.
          modal={Platform.OS === 'web' || !heldOpen}
          motion={heldOpen ? 'none' : motion}
          open={open && !disabled}
          onOpenChange={(next) => (next ? setOpen(true) : close())}
          onViewportChange={setViewport}
          returnFocusRef={triggerRef}
          initialFocusRef={rowFocus}
          scrollRef={scrollRef}
          disabled={disabled}
          haptics={false}
          testID={part('popover')}
        >
          {list}
        </Popover>
      ) : (
        anchor
      )}
      {mode === 'sheet' ? (
        <Sheet
          engine="gorhom"
          label={label || shownPlaceholder}
          closeButton
          testID={testID ? `${testID}-sheet` : undefined}
          open={open && !disabled}
          onOpenChange={(next) => (next ? setOpen(true) : close())}
          motion={motion}
        >
          {searchable ? (
            <TextField
              label={messages.search}
              placeholder={messages.searchPlaceholder}
              value={query}
              onValueChange={setQuery}
              clearable
              autoCapitalize="none"
              autoCorrect={false}
              spellCheck={false}
              disabled={disabled}
              testID={part('search')}
            />
          ) : null}
          <SheetScrollView
            showsVerticalScrollIndicator={false}
            {...({ ref: scrollRef } as object)}
            keyboardShouldPersistTaps="handled"
            style={{ maxHeight: Math.max(maxListHeight, screen.height * 0.6) }}
          >
            {list}
          </SheetScrollView>
        </Sheet>
      ) : null}
    </Field>
  );
}

/** @deprecated Select's name for `DropdownProps`; the item was renamed Dropdown. */
export type SelectProps<T extends string = string> = DropdownProps<T>;
/** @deprecated Select's name for `Dropdown`; the item was renamed Dropdown. Renders the same component. */
export const Select = Dropdown;

/** The field trigger, drawn from context. */
function DropdownTrigger() {
  const state = useContext(TriggerContext);
  if (!state) return null;
  const value = (
    <View className="min-w-0 justify-center">
      {state.inset ? <FieldLabel placement="inset" /> : null}
      <RollingValue
        text={state.text}
        muted={!state.hasValue}
        direction={state.direction}
        roll={state.roll}
        size={state.size}
        disabled={state.disabled}
        disabledStyle={state.disabledStyle}
        motion={state.motion}
        testID={state.testID ? `${state.testID}-value` : undefined}
      />
    </View>
  );
  return (
    <View
      {...({ onKeyDown: state.onKeyDown } as object)}
      testID={state.testID ? `${state.testID}-keys` : undefined}
    >
      <FieldTrigger
        // FieldTrigger spreads its remaining props onto its pressable, and React 19 passes `ref`
        // as a prop, so focus can return to the trigger. Its props type doesn't list `ref` yet.
        {...({ ref: state.triggerRef } as object)}
        value={value}
        open={state.open}
        leadingIcon={state.leadingIcon}
        trailing={state.clear}
        appearance={state.appearance}
        size={state.size}
        shape={state.shape}
        focusRing={state.focusRing}
        disabled={state.disabled}
        disabledStyle={state.disabledStyle}
        motion={state.motion}
        haptics={false}
        accessibilityLabel={state.label ? `${state.label}: ${state.text}` : state.text}
        accessibilityHint={state.hint}
        accessibilityActions={state.actions}
        onAccessibilityAction={(event) => state.onAction?.(event.nativeEvent.actionName)}
        onPressIn={state.onPressIn}
        onPress={state.onPress}
        testID={state.testID}
      />
    </View>
  );
}

/** Rolls up from below for a later option and down from above for an earlier one; fades under Reduce Motion. */
function RollingValue({
  text,
  muted,
  direction,
  roll,
  size,
  disabled,
  disabledStyle,
  motion: override,
  testID,
}: {
  text: string;
  muted: boolean;
  direction: RollDirection;
  roll: boolean;
  size: FieldSize;
  disabled: boolean;
  disabledStyle: FieldDisabledStyle;
  motion?: MotionOverride;
  testID?: string;
}) {
  const morph = useMotion('morph', override);
  const entering = !roll
    ? undefined
    : morph.reduced || direction === 0
      ? FadeIn.duration(morph.fade.duration)
      : FadeInDown.springify()
          .duration(morph.spring.duration)
          .dampingRatio(morph.spring.dampingRatio)
          .withInitialValues({ opacity: 0, transform: [{ translateY: direction * 8 }] });
  return (
    <LayoutAnimationConfig skipEntering skipExiting>
      <Animated.View
        key={roll ? text : 'value'}
        entering={entering}
        exiting={roll ? FadeOut.duration(morph.exit.duration) : undefined}
        // A row, so the value sits at the start edge in right-to-left layouts too.
        className="min-w-0 flex-row"
      >
        <Text
          numberOfLines={1}
          className={cn(
            fieldTextVariants({ size, disabled, disabledStyle }),
            // Its own size (no grow, as field pitfall 30), shrinking so long values truncate.
            'flex-initial self-auto',
            muted && 'text-muted-foreground',
          )}
          testID={testID}
        >
          {text}
        </Text>
      </Animated.View>
    </LayoutAnimationConfig>
  );
}

export type SelectListProps<T extends string = string> = {
  /** Offered options. */
  options: readonly DropdownOption<T>[];
  /** Currently selected values. */
  selected: readonly T[];
  /** Reports a chosen option. */
  onSelect: (value: T) => void;
  /** Checkbox semantics rather than radio semantics. @default false */
  multiple?: boolean;
  /** Enable local option filtering. @default false */
  searchable?: boolean;
  /** Disable choices. @default false */
  disabled?: boolean;
  /** Selection feedback. @default true */
  haptics?: boolean;
  /** Local motion override. @default the app feel */
  motion?: MotionOverride;
  /** Option IDs append their value. */
  testID?: string;
};

/**
 * @deprecated The 1.x sheet list, kept for Multi-select until its 2.0. New code uses `OptionList`
 * from selection-core.
 */
export function SelectList<T extends string>({
  options,
  selected,
  onSelect,
  multiple,
  searchable,
  disabled,
  haptics,
  motion,
  testID,
}: SelectListProps<T>) {
  const [query, setQuery] = useState('');
  const filtered = useMemo(
    () =>
      options.filter((option) =>
        `${option.label} ${option.description ?? ''}`
          .toLocaleLowerCase()
          .includes(query.toLocaleLowerCase()),
      ),
    [options, query],
  );
  const feedback = useHaptics(haptics);
  return (
    <View className="gap-3">
      {searchable ? (
        <TextField
          label="Find an option"
          value={query}
          onValueChange={setQuery}
          clearable
          disabled={disabled}
          autoCapitalize="none"
        />
      ) : null}
      <FlatList
        showsVerticalScrollIndicator={false}
        data={filtered}
        keyExtractor={(option) => option.value}
        style={{ maxHeight: 360 }}
        keyboardShouldPersistTaps="handled"
        renderScrollComponent={(props) => <SheetScrollView {...props} children={props.children} />}
        ListEmptyComponent={<Text className="p-4 text-muted-foreground">No matching options</Text>}
        renderItem={({ item }) => (
          <Checkbox
            label={item.label}
            accessibilityHint={item.description}
            accessibilityRole={multiple ? 'checkbox' : 'radio'}
            value={selected.includes(item.value)}
            disabled={disabled || item.disabled}
            motion={motion}
            haptics={false}
            className="px-3 py-2"
            testID={testID ? `${testID}-${item.value}` : undefined}
            onValueChange={() => {
              if (!disabled && !item.disabled) {
                feedback.selection();
                onSelect(item.value);
              }
            }}
          >
            {item.description ? (
              <View className="flex-shrink gap-1">
                <Text>{item.label}</Text>
                <Text className="text-footnote text-muted-foreground">{item.description}</Text>
              </View>
            ) : undefined}
          </Checkbox>
        )}
      />
    </View>
  );
}
