// swipeui:multi-select@2.0.3
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { AccessibilityInfo, View, useWindowDimensions } from 'react-native';
import type { StyleProp, ViewStyle } from 'react-native';
import Animated, {
  FadeIn,
  FadeOut,
  LinearTransition,
  useSharedValue,
} from 'react-native-reanimated';
import { GestureDetector } from 'react-native-gesture-handler';
import { Button } from '@/components/swipeui/ui/button';
import {
  Field,
  FieldAction,
  FieldGlyph,
  FieldLabel,
  FieldShake,
  FieldTrigger,
  fieldTextVariants,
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
import { SlotText } from '@/components/swipeui/ui/slot-text';
import { Text } from '@/components/swipeui/ui/text';
import { TextField } from '@/components/swipeui/ui/text-field';
import { Sheet, SheetScrollView } from '@/components/swipeui/sheet/sheet';
import { Popover } from '@/components/swipeui/overlay/popover';
import { useControllableState } from '@/components/swipeui/hooks/use-controllable-state';
import { useMotion } from '@/components/swipeui/lib/motion';
import type { MotionOverride } from '@/components/swipeui/lib/motion';
import { cn } from '@/components/swipeui/lib/cn';
import {
  OptionList,
  matchOptions,
  orderOptions,
  resolvePresentation,
  resolveSelectionMessages,
  usePaintSelect,
  useSelectionHaptics,
} from '@/components/swipeui/lib/selection-core';
import type {
  ItemFrame,
  SelectionGroup,
  SelectionHaptics,
  SelectionMessages,
  SelectionOption,
  SelectionPresentation,
} from '@/components/swipeui/lib/selection-core';
import {
  chosenFirst,
  clearAll,
  inOptionOrder,
  selectAll,
  summarize,
  toggleValue,
} from '@/components/swipeui/ui/use-multi-select';

export {
  chosenFirst,
  clearAll,
  inOptionOrder,
  selectAll,
  summarize,
  toggleValue,
} from '@/components/swipeui/ui/use-multi-select';

/** A multi-select option: the shared `SelectionOption`. */
export type MultiSelectOption<T extends string = string> = SelectionOption<T>;

/** Built-in strings: the shared selection strings plus the count summary. */
export type MultiSelectMessages = SelectionMessages & {
  /** The `count` summary: "3 selected". */
  selected: (count: number) => string;
  /** The default placeholder. */
  placeholder: string;
  /** The chip after the shown chips: "+3". */
  moreChips: (count: number) => string;
};

export const MULTI_SELECT_MESSAGES: Pick<
  MultiSelectMessages,
  'selected' | 'placeholder' | 'moreChips'
> = {
  selected: (count) => `${count} selected`,
  placeholder: 'Choose options',
  moreChips: (count) => `+${count}`,
};

export type MultiSelectProps<T extends string = string> = {
  /** The visible and spoken name. An empty string hides it visually. */
  label: string;
  /** The options, in order. */
  options: readonly MultiSelectOption<T>[];
  /** Group headings, in order. */
  groups?: readonly SelectionGroup[];
  /** The chosen values (controlled), in option order. */
  value?: readonly T[];
  /** The values chosen at first (uncontrolled). @default [] */
  defaultValue?: readonly T[];
  /** Reports the chosen values, in option order. */
  onValueChange?: (value: readonly T[]) => void;
  /** Shown, muted, with nothing chosen. @default 'Choose options' */
  placeholder?: string;
  /** How the field sums up the choice: `chips` (up to `maxChips`, then a rolling "+N"), `count` ("3 selected") or `labels` (comma-separated, 1.x). @default 'chips' */
  summary?: 'chips' | 'count' | 'labels';
  /** Chips shown before "+N". @default 2 */
  maxChips?: number;
  /** The most that can be chosen. An extra pick is refused with a strain, a limit haptic and one announcement. @default unlimited */
  max?: number;
  /** Chosen options open at the top of the list (they stay put while you tick). @default true */
  selectedFirst?: boolean;
  /** "Select all" and "Clear" above the list. @default true */
  showBulkActions?: boolean;
  /** `instant` keeps each tick at once; `apply` keeps a draft until "Done (n)", and Cancel or closing throws it away. @default 'instant' */
  commit?: 'instant' | 'apply';
  /** A search field above the list (accent-folded, ranked). Search needs the keyboard, so it implies a sheet. @default false */
  searchable?: boolean;
  /** ★ Hold a row, then drag down the list to tick (or untick) a run of rows, one tick each. @default true */
  paintSelect?: boolean;
  /** How long a finger rests on a row before painting starts, in milliseconds (content timing). @default 300 */
  holdDelay?: number;
  /** A clear button inside the field while something is chosen. @default true */
  clearable?: boolean;
  /** `auto`: a popover for 7 options or fewer without search, a sheet otherwise. @default 'auto' */
  presentation?: SelectionPresentation;
  /** The popover's tallest height before it scrolls, in points. @default 320 */
  maxListHeight?: number;
  /** Supporting text under the field. */
  helper?: string;
  /** Validation message. */
  error?: string;
  /** Confirmation text; replaces the helper. */
  success?: string;
  /** Validation state shown on the field. @default 'idle' */
  status?: FieldStatus;
  /** Marks the field required. @default false */
  required?: boolean;
  /** How a required field is marked. @default 'asterisk' */
  requiredIndicator?: FieldRequiredIndicator;
  /** Show "Optional" after the label. @default false */
  optionalIndicator?: boolean;
  /** No opening, ticking or clearing. @default false */
  disabled?: boolean;
  /** `muted` or `dim`. @default 'muted' */
  disabledStyle?: FieldDisabledStyle;
  /** The field's surface. @default 'filled' */
  appearance?: FieldAppearance;
  /** `sm` 36pt, `md` 44pt, `lg` 52pt. @default 'md' */
  size?: FieldSize;
  /** `preset` or `pill`. @default 'preset' */
  shape?: FieldShape;
  /** Where the label sits. @default 'above' */
  labelPlacement?: FieldLabelPlacement;
  /** The ring and halo while open. @default 'halo' */
  focusRing?: FieldFocusRing;
  /** A leading icon in the field. */
  leadingIcon?: FieldIcon;
  /** Built-in strings, for translation. @default English */
  messages?: Partial<MultiSelectMessages>;
  /** Haptics: a switch, or per part (`toggle` per tick and painted row, `select` to start a paint, `limit` at `max`, `clear`). @default true */
  haptics?: boolean | SelectionHaptics;
  /** Field, chip, list and check motion. @default the app's feel */
  motion?: MotionOverride;
  /** Classes on the field. */
  className?: string;
  /** Field style. */
  style?: StyleProp<ViewStyle>;
  /** The trigger's identifier. The list appends `-option` (rows `-option-<value>`), plus `-all`, `-none`, `-done`, `-cancel`, `-search`, `-clear`, `-paint`. */
  testID?: string;
};

/**
 * A field that opens a list for several choices. The field sums them up as chips (with a rolling
 * "+N"), a count or labels; chips grow in and their neighbours glide. The list ticks rows with
 * drawn checks, opens with the chosen ones first, and offers Select all and Clear. `max` refuses
 * an extra pick; `commit="apply"` keeps a draft until "Done (n)". ★ Hold a row and drag down to
 * tick a run of rows.
 */
export function MultiSelect<T extends string>({
  label,
  options: given,
  groups,
  value,
  defaultValue = [],
  onValueChange,
  placeholder,
  summary = 'chips',
  maxChips = 2,
  max,
  selectedFirst = true,
  showBulkActions = true,
  commit = 'instant',
  searchable = false,
  paintSelect = true,
  holdDelay = 300,
  clearable = true,
  presentation = 'auto',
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
}: MultiSelectProps<T>) {
  const messages = useMemo(
    () => ({ ...resolveSelectionMessages(undefined), ...MULTI_SELECT_MESSAGES, ...messagesProp }),
    [messagesProp],
  );
  const options = useMemo(() => orderOptions(given, groups), [given, groups]);
  const [selected, setSelected] = useControllableState<readonly T[]>({
    value,
    defaultValue,
    onChange: onValueChange,
  });
  const feedback = useSelectionHaptics(haptics);
  const part = useCallback(
    (suffix: string) => (testID ? `${testID}-${suffix}` : undefined),
    [testID],
  );
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const apply = commit === 'apply';
  const [draft, setDraft] = useState<readonly T[]>(selected);
  const working = apply ? draft : selected;
  const mode = resolvePresentation({
    presentation: searchable ? 'sheet' : presentation,
    count: options.length,
    searchable,
  });

  // The order the list opened in, so rows don't jump while ticking.
  const [openOrder, setOpenOrder] = useState<readonly SelectionOption<T>[]>(options);
  const show = () => {
    if (disabled) return;
    setDraft(selected);
    setOpenOrder(selectedFirst ? chosenFirst(options, selected) : options);
    setOpen(true);
  };
  const close = useCallback(() => {
    setOpen(false);
    setQuery('');
  }, []);

  // Paint runs and taps read and write through a ref, so several rows painted before a render land.
  const current = useRef(working);
  useEffect(() => {
    current.current = working;
  });
  const write = useCallback(
    (next: T[]) => {
      current.current = next;
      if (apply) setDraft(next);
      else setSelected(next);
    },
    [apply, setSelected],
  );
  const [strain, setStrain] = useState(0);
  const refusedRun = useRef(false);
  const refuse = useCallback(() => {
    feedback.limit.notification('warning');
    setStrain((old) => old + 1);
    if (!refusedRun.current && max !== undefined)
      AccessibilityInfo.announceForAccessibility(messages.limit(max));
    refusedRun.current = true;
  }, [feedback.limit, max, messages]);
  const set = useCallback(
    (item: T, on: boolean) => {
      const option = options.find((entry) => entry.value === item);
      if (!option || option.disabled || disabled) return;
      const { next, refused } = toggleValue(options, current.current, item, on, max);
      if (refused) {
        refuse();
        return;
      }
      if (next.length === current.current.length) return;
      feedback.toggle.selection();
      write(next);
    },
    [disabled, feedback.toggle, max, options, refuse, write],
  );

  const shown = useMemo(
    () => (searchable && query.trim() ? matchOptions(query, options) : openOrder),
    [openOrder, options, query, searchable],
  );
  const shownGroups = selectedFirst ? undefined : groups;

  // ★ Paint: the list reports its rows' frames; a held drag ticks a run.
  const framesSV = useSharedValue<readonly (ItemFrame | undefined)[]>([]);
  const onRowFrames = useCallback(
    (frames: readonly (ItemFrame | undefined)[]) => framesSV.set(frames),
    [framesSV],
  );
  const blocked = useMemo(() => shown.map((option) => Boolean(option.disabled)), [shown]);
  const painted = useRef(false);
  const paint = usePaintSelect({
    enabled: paintSelect && !disabled && open,
    frames: framesSV,
    blocked,
    delay: holdDelay,
    isSelected: (index) => {
      const option = shown[index];
      return option ? current.current.includes(option.value) : false;
    },
    onPaintStart: () => {
      painted.current = true;
      refusedRun.current = false;
      feedback.select.impact('medium');
    },
    onPaint: (index, paintMode) => {
      const option = shown[index];
      if (option) set(option.value, paintMode === 'select');
    },
    testID,
  });

  const clearButton =
    clearable && selected.length > 0 && !disabled ? (
      <FieldAction
        icon={({ color, size: glyph }) => <FieldGlyph name="clear" color={color} size={glyph} />}
        accessibilityLabel={messages.clear}
        keepFocus={false}
        onPress={() => {
          feedback.clear.impact();
          setSelected(clearAll(options, selected));
          AccessibilityInfo.announceForAccessibility(messages.cleared);
        }}
        testID={part('clear')}
      />
    ) : undefined;

  const chosenLabels = options
    .filter((option) => selected.includes(option.value))
    .map((option) => option.label);
  const spoken = chosenLabels.length
    ? chosenLabels.join(', ')
    : (placeholder ?? messages.placeholder);
  const inset = labelPlacement === 'inset' || labelPlacement === 'floating';
  const trigger = (
    <FieldShake pulse={0} motion={motion}>
      <FieldTrigger
        value={
          <View className="min-w-0 justify-center">
            {inset ? <FieldLabel placement="inset" /> : null}
            <Summary
              options={options}
              selected={selected}
              summary={summary}
              maxChips={maxChips}
              placeholder={placeholder ?? messages.placeholder}
              messages={messages}
              size={size}
              disabled={disabled}
              disabledStyle={disabledStyle}
              motion={motion}
              testID={part('value')}
            />
          </View>
        }
        open={open}
        leadingIcon={leadingIcon}
        trailing={clearButton}
        appearance={appearance}
        size={size}
        shape={shape}
        focusRing={focusRing}
        disabled={disabled}
        disabledStyle={disabledStyle}
        motion={motion}
        haptics={haptics !== false}
        accessibilityLabel={label ? `${label}: ${spoken}` : spoken}
        accessibilityHint={error ?? success ?? helper}
        onPress={() => (open ? close() : show())}
        testID={testID}
      />
    </FieldShake>
  );

  const bulk = showBulkActions ? (
    <View className="flex-row justify-between px-1">
      <Button
        variant="plain"
        size="sm"
        haptics={false}
        disabled={disabled}
        motion={motion}
        onPress={() => {
          const { next, limited } = selectAll(options, current.current, max);
          feedback.toggle.selection();
          write(next);
          if (limited) refuse();
          else AccessibilityInfo.announceForAccessibility(messages.selectAll);
        }}
        testID={part('all')}
      >
        {messages.selectAll}
      </Button>
      <Button
        variant="plain"
        tone="neutral"
        size="sm"
        haptics={false}
        disabled={disabled || working.length === 0}
        motion={motion}
        onPress={() => {
          feedback.clear.impact();
          write(clearAll(options, current.current));
          AccessibilityInfo.announceForAccessibility(messages.cleared);
        }}
        testID={part('none')}
      >
        {messages.clearAll}
      </Button>
    </View>
  ) : null;

  const list = (
    <FieldShake pulse={strain} motion={motion}>
      <GestureDetector gesture={paint.gesture}>
        <View collapsable={false}>
          <OptionList
            options={shown}
            groups={shownGroups}
            value={working}
            multiple
            onPick={(next) => {
              if (painted.current) {
                painted.current = false;
                return;
              }
              refusedRun.current = false;
              set(next, !current.current.includes(next));
            }}
            query={query.trim()}
            onRowFrames={onRowFrames}
            disabled={disabled}
            messages={messagesProp}
            motion={motion}
            testID={part('option')}
          />
        </View>
      </GestureDetector>
    </FieldShake>
  );

  const footer = (
    <View className="flex-row gap-2 pt-2">
      {apply ? (
        <Button
          variant="ghost"
          haptics={false}
          motion={motion}
          onPress={close}
          testID={part('cancel')}
        >
          {messages.cancel}
        </Button>
      ) : null}
      <Button
        className="flex-1"
        labelMorph="characters"
        motion={motion}
        onPress={() => {
          if (apply) setSelected(inOptionOrder(options, draft));
          close();
        }}
        testID={part('done')}
      >
        {messages.done(working.length)}
      </Button>
    </View>
  );

  const screen = useWindowDimensions();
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
          anchor={trigger}
          triggerLabel={label}
          title={label || messages.placeholder}
          showTitle={false}
          closeButton="screen-reader"
          density="compact"
          side="below"
          width="anchor"
          maxContentHeight={maxListHeight}
          presentation="inline"
          open={open && !disabled}
          onOpenChange={(next) => (next ? show() : close())}
          disabled={disabled}
          haptics={false}
          motion={motion}
          testID={part('popover')}
        >
          <View className="gap-1">
            {bulk}
            {list}
            {apply ? footer : null}
          </View>
        </Popover>
      ) : (
        trigger
      )}
      {mode === 'sheet' ? (
        <Sheet
          engine="gorhom"
          label={label || messages.placeholder}
          closeButton
          testID={testID ? `${testID}-sheet` : undefined}
          open={open && !disabled}
          onOpenChange={(next) => (next ? show() : close())}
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
          {bulk}
          <SheetScrollView showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
            style={{ height: Math.min(maxListHeight, screen.height * 0.4), flexGrow: 0 }}
            contentContainerStyle={{ paddingBottom: 16 }}
            bounces={false}
            overScrollMode="never"
          >
            {list}
          </SheetScrollView>
          {footer}
        </Sheet>
      ) : null}
    </Field>
  );
}

/** Chips that grow in and glide aside (measured leaves, never the field), a rolling "+N", a count or labels. */
function Summary<T extends string>({
  options,
  selected,
  summary,
  maxChips,
  placeholder,
  messages,
  size,
  disabled,
  disabledStyle,
  motion: override,
  testID,
}: {
  options: readonly SelectionOption<T>[];
  selected: readonly T[];
  summary: 'chips' | 'count' | 'labels';
  maxChips: number;
  placeholder: string;
  messages: MultiSelectMessages;
  size: FieldSize;
  disabled: boolean;
  disabledStyle: FieldDisabledStyle;
  motion?: MotionOverride;
  testID?: string;
}): ReactNode {
  const layout = useMotion('layout', override);
  const list = useMotion('list', override);
  const glide = layout.reduced
    ? undefined
    : LinearTransition.springify()
        .duration(layout.spring.duration)
        .dampingRatio(layout.spring.dampingRatio);
  const textClass = cn(
    fieldTextVariants({ size, disabled, disabledStyle }),
    'flex-initial self-auto',
  );
  if (selected.length === 0)
    return (
      <Text numberOfLines={1} className={cn(textClass, 'text-muted-foreground')} testID={testID}>
        {placeholder}
      </Text>
    );
  if (summary === 'labels')
    return (
      <Text numberOfLines={1} className={textClass} testID={testID}>
        {options
          .filter((option) => selected.includes(option.value))
          .map((option) => option.label)
          .join(', ')}
      </Text>
    );
  if (summary === 'count')
    return (
      <SlotText
        text={messages.selected(selected.length)}
        wrap={false}
        motion={override}
        textClassName={cn(textClass, 'font-sans')}
        testID={testID}
      />
    );
  const { shown, more } = summarize(options, selected, maxChips);
  return (
    <View className="min-w-0 flex-row items-center gap-1.5 overflow-hidden" testID={testID}>
      {shown.map((option) => (
        <Animated.View
          key={option.value}
          layout={glide}
          entering={FadeIn.duration(list.fade.duration)}
          exiting={FadeOut.duration(list.fade.duration)}
          className="min-w-0 flex-initial rounded-full bg-foreground/10 px-2.5 py-0.5"
        >
          <Text numberOfLines={1} className="text-subheadline font-medium">
            {option.label}
          </Text>
        </Animated.View>
      ))}
      {more > 0 ? (
        <Animated.View layout={glide} className="rounded-full bg-primary/15 px-2 py-0.5">
          <SlotText
            text={messages.moreChips(more)}
            wrap={false}
            motion={override}
            textClassName="font-sans text-subheadline font-semibold text-primary"
            testID={testID ? `${testID}-more` : undefined}
          />
        </Animated.View>
      ) : null}
    </View>
  );
}
