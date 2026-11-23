// swipeui:date-range-picker@2.0.1
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { ComponentRef, ReactNode } from 'react';
import { AccessibilityInfo, Platform, ScrollView, View, useWindowDimensions } from 'react-native';
import type { StyleProp, ViewStyle } from 'react-native';
import Animated, {
  FadeIn,
  FadeInDown,
  FadeOut,
  LayoutAnimationConfig,
} from 'react-native-reanimated';
import { Button } from '@/components/swipeui/ui/button';
import { Calendar, CALENDAR_MESSAGES, calendarFormats } from '@/components/swipeui/ui/calendar';
import type { CalendarMessages, WeekStart } from '@/components/swipeui/ui/calendar';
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
import { SlotText } from '@/components/swipeui/ui/slot-text';
import { Text } from '@/components/swipeui/ui/text';
import { Sheet } from '@/components/swipeui/sheet/sheet';
import { Popover } from '@/components/swipeui/overlay/popover';
import { useControllableState } from '@/components/swipeui/hooks/use-controllable-state';
import { useHaptics } from '@/components/swipeui/hooks/use-haptics';
import { startOfDay } from '@/components/swipeui/lib/date-utils';
import type { DateRange } from '@/components/swipeui/lib/date-utils';
import { cn } from '@/components/swipeui/lib/cn';
import { useMotion } from '@/components/swipeui/lib/motion';
import type { MotionOverride } from '@/components/swipeui/lib/motion';
import { useDirection, useSelectionHaptics } from '@/components/swipeui/lib/selection-core';
import type { RollDirection, SelectionHaptics } from '@/components/swipeui/lib/selection-core';
import {
  checkLength,
  dayNumber,
  formatRangeText,
  isDateRangeAllowed,
  maxDays,
  rangeLength,
  sameRange,
  standardPresets,
} from '@/components/swipeui/ui/use-date-range-picker';
import type {
  DateRangePreset,
  DateRangePresetMessages,
  RangeLengthUnit,
} from '@/components/swipeui/ui/use-date-range-picker';

export {
  checkLength,
  formatRangeText,
  isDateRangeAllowed,
  rangeLength,
  standardPresets,
} from '@/components/swipeui/ui/use-date-range-picker';
export type {
  DateRangePreset,
  DateRangePresetMessages,
  RangeLengthUnit,
} from '@/components/swipeui/ui/use-date-range-picker';

/** Every built-in string, for translation. */
export type DateRangePickerMessages = {
  /** The field with nothing chosen. */
  placeholder: string;
  /** The button that keeps the draft. */
  apply: string;
  /** Apply's spoken name, given the field label. */
  applyLabel: (label: string) => string;
  /** The button that throws the draft away. */
  cancel: string;
  /** The field's clear button. */
  clear: string;
  /** Announced after clearing. */
  cleared: string;
  /** The line under the calendar for a finished range. */
  caption: (from: string, to: string) => string;
  /** The footer before any day is chosen. */
  pickStart: string;
  /** The footer once the first day is chosen. */
  pickEnd: string;
  /** A length: "5 nights", "1 day". */
  length: (count: number, unit: RangeLengthUnit) => string;
  /** The footer when a range is shorter than `minLength`. */
  tooShort: (min: string) => string;
  /** The footer hint once the first day is chosen and `maxLength` is set. */
  upTo: (max: string) => string;
  /** Spoken for a finished range. */
  rangeSpoken: (from: string, to: string, length: string) => string;
  /** The shortcuts list's spoken name. */
  presets: string;
  /** The built-in shortcut names (`presets="standard"`). */
  presetNames: DateRangePresetMessages;
  /** Strings for the calendar inside (buttons, day names, Hermes fallbacks). */
  calendar?: Partial<CalendarMessages>;
};

export const DATE_RANGE_PICKER_MESSAGES: DateRangePickerMessages = {
  placeholder: 'Choose dates',
  apply: 'Apply',
  applyLabel: (label) => `Apply ${label}`.trim(),
  cancel: 'Cancel',
  clear: 'Clear dates',
  cleared: 'Dates cleared',
  caption: (from, to) => `From ${from} to ${to}`,
  pickStart: 'Choose the first day',
  pickEnd: 'Now choose the last day',
  length: (count, unit) =>
    unit === 'nights'
      ? `${count} ${count === 1 ? 'night' : 'nights'}`
      : `${count} ${count === 1 ? 'day' : 'days'}`,
  tooShort: (min) => `At least ${min}`,
  upTo: (max) => `Choose the last day, up to ${max}`,
  rangeSpoken: (from, to, length) => `From ${from} to ${to}, ${length}`,
  presets: 'Shortcuts',
  presetNames: {
    today: 'Today',
    last7: 'Last 7 days',
    last30: 'Last 30 days',
    thisMonth: 'This month',
    yearToDate: 'Year to date',
  },
};

/** Panel widths: a side list of shortcuts from this wide, and two months from `TWO_MONTHS`. */
const SIDE_LIST = 560;
const SIDE_LIST_WIDTH = 168;
const TWO_MONTHS = 600;

export type DateRangePickerProps = {
  /** The visible and spoken name. An empty string hides it visually. */
  label: string;
  /** The chosen range (controlled). */
  value?: DateRange;
  /** The range it starts with (uncontrolled). @default {} */
  defaultValue?: DateRange;
  /** Reports a range once it's applied (or finished, with `commit="instant"`), or `{}` after clearing. */
  onValueChange?: (value: DateRange) => void;
  /** Shown, muted, when nothing is chosen. @default 'Choose dates' */
  placeholder?: string;
  /** Shortcuts above the calendar: your own, `standard` (Today, Last 7 days, Last 30 days, This month, Year to date) or `none`. @default 'none' */
  presets?: readonly DateRangePreset[] | 'standard' | 'none';
  /** Shortcuts as a scrolling row of chips, a side list, or `auto`: a row on phones and a list when the panel is wide. @default 'auto' */
  presetLayout?: 'auto' | 'row' | 'list';
  /** `apply` keeps a draft until Apply (Cancel, Escape or an outside tap discard it); `instant` commits as soon as a range is finished. @default 'apply' */
  commit?: 'apply' | 'instant';
  /** With `commit="instant"`, how long the finished range stays in view before the panel closes, in milliseconds (content timing). @default 400 */
  closeDelay?: number;
  /** Months side by side: one, two, or `auto` (two when the panel is wide enough). @default 'auto' */
  months?: 'auto' | 1 | 2;
  /** Where the calendar opens: a sheet, a popover under the field, or `auto` (a sheet on phones, a popover on wide screens). @default 'auto' */
  presentation?: 'auto' | 'sheet' | 'popover';
  /** The earliest day that can be chosen. */
  minDate?: Date;
  /** The latest day that can be chosen. */
  maxDate?: Date;
  /** Your own rule for days that can't be chosen; ranges never cross one. */
  isDateDisabled?: (date: Date) => boolean;
  /** The shortest range, in `lengthUnit`. Shorter ranges can't be applied. @default 1 */
  minLength?: number;
  /** The longest range, in `lengthUnit`. Drags and taps stop there. @default unlimited */
  maxLength?: number;
  /** How length is counted and shown: `days` (both ends) or `nights` (stays). @default 'days' */
  lengthUnit?: RangeLengthUnit;
  /** ★ The footer's rolling length ("5 nights"). @default true */
  showLength?: boolean;
  /** "From … to …" under the calendar once a range is finished. @default true */
  caption?: boolean;
  /** ★ Hold a day and drag to draw the range; the tint follows the finger. @default true */
  paintSelect?: boolean;
  /** ★ While holding, resting against the calendar's side edges turns the month. @default true */
  edgePaging?: boolean;
  /** First day of the week, Sunday = 0, or `locale`. Monday by default, so the app and the web match. @default 1 */
  weekStartsOn?: WeekStart | 'locale';
  /** 1.x name for `weekStartsOn`. */
  firstDayOfWeek?: WeekStart;
  /** Locale for month and weekday names and the field's dates. @default the device's */
  locale?: string;
  /** Your own field text for a range. @default "12 – 18 Nov" in the locale's order */
  formatValue?: (range: { start: Date; end: Date }) => string;
  /** The field's text rolls up for a later range and down for an earlier one. @default true */
  rollValue?: boolean;
  /** A clear button inside the field while a range is chosen. @default false */
  clearable?: boolean;
  /** Whether the calendar is open (controlled). */
  open?: boolean;
  /** Open on mount (uncontrolled). @default false */
  defaultOpen?: boolean;
  /** Reports opening and closing. */
  onOpenChange?: (open: boolean) => void;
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
  /** Prevents opening and clearing. @default false */
  disabled?: boolean;
  /** `muted` lightens the field without opacity; `dim` lowers it to 50%. @default 'muted' */
  disabledStyle?: FieldDisabledStyle;
  /** The field's surface. @default 'filled' */
  appearance?: FieldAppearance;
  /** `sm` 36pt, `md` 44pt, `lg` 52pt. @default 'md' */
  size?: FieldSize;
  /** `preset` follows the preset's corners; `pill` is a capsule. @default 'preset' */
  shape?: FieldShape;
  /** Where the label sits: above, inside at the top (`inset`), or spoken only. @default 'above' */
  labelPlacement?: FieldLabelPlacement;
  /** The ring and halo shown while open. @default 'halo' */
  focusRing?: FieldFocusRing;
  /** A leading icon in the field: a node, or a function given the state colour and size. */
  leadingIcon?: FieldIcon;
  /** Built-in strings, for translation. @default DATE_RANGE_PICKER_MESSAGES (English) */
  messages?: Partial<DateRangePickerMessages>;
  /** Haptics: a switch, or per part (`select` for days and shortcuts, `detent` for drags and turned months, `limit` at the longest range, `clear`). @default true */
  haptics?: boolean | SelectionHaptics;
  /** Field, panel, calendar and footer motion. @default the app's feel */
  motion?: MotionOverride;
  /** Classes on the field. */
  className?: string;
  /** Field style. */
  style?: StyleProp<ViewStyle>;
  /** The field's identifier. Parts append `-calendar` (days add `-<y>-<m>-<d>`), `-calendar-2`, `-preset-<n>`, `-caption`, `-length`, `-apply`, `-cancel`, `-clear`. */
  testID?: string;
};

/** "Nov" in the locale, or the English fallback when `Intl` can't name months (Hermes). */
function monthShortFormat(locale: string | undefined, months: readonly string[]) {
  let intl: Intl.DateTimeFormat | undefined;
  try {
    intl = new Intl.DateTimeFormat(locale, { month: 'short' });
    if (!/\p{L}/u.test(intl.format(new Date(2026, 0, 4)))) intl = undefined;
  } catch {
    intl = undefined;
  }
  return (date: Date) => {
    try {
      return intl ? intl.format(date) : (months[date.getMonth()] ?? '').slice(0, 3);
    } catch {
      return (months[date.getMonth()] ?? '').slice(0, 3);
    }
  };
}

/**
 * A field that opens a calendar for a range of days. Tap the first and last day, or ★ hold a day
 * and drag: a tinted highlight follows the finger, and resting on the calendar's side edge turns
 * the month without lifting. The range stays a draft until Apply, with "From … to …" under the
 * calendar and a rolling length ("5 nights") in the footer. Shortcuts fill a range in one tap; on
 * wide screens they become a side list and two months show side by side.
 */
export function DateRangePicker({
  label,
  value,
  defaultValue = {},
  onValueChange,
  placeholder,
  presets = 'none',
  presetLayout = 'auto',
  commit = 'apply',
  closeDelay = 400,
  months = 'auto',
  presentation = 'auto',
  minDate,
  maxDate,
  isDateDisabled,
  minLength = 1,
  maxLength,
  lengthUnit = 'days',
  showLength = true,
  caption = true,
  paintSelect = true,
  edgePaging = true,
  weekStartsOn,
  firstDayOfWeek,
  locale,
  formatValue,
  rollValue = true,
  clearable = false,
  open: openProp,
  defaultOpen = false,
  onOpenChange,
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
}: DateRangePickerProps) {
  const messages = useMemo(
    () => ({ ...DATE_RANGE_PICKER_MESSAGES, ...messagesProp }),
    [messagesProp],
  );
  const calendarMessages = useMemo(
    () => ({ ...CALENDAR_MESSAGES, ...messages.calendar }),
    [messages.calendar],
  );
  const formats = useMemo(
    () => ({
      ...calendarFormats(locale, calendarMessages),
      month: monthShortFormat(locale, calendarMessages.months),
    }),
    [calendarMessages, locale],
  );
  const shownPlaceholder = placeholder ?? messages.placeholder;
  const feedback = useSelectionHaptics(haptics);
  const part = useCallback(
    (suffix: string) => (testID ? `${testID}-${suffix}` : undefined),
    [testID],
  );

  const [selected, setSelected] = useControllableState<DateRange>({
    value,
    defaultValue,
    onChange: onValueChange,
  });
  const [visible, setVisible] = useControllableState<boolean>({
    value: openProp,
    defaultValue: defaultOpen,
    onChange: onOpenChange,
  });
  const open = visible && !disabled;

  // The draft starts from the chosen range each time the calendar opens.
  const [draft, setDraft] = useState<DateRange>(selected);
  const [wasOpen, setWasOpen] = useState(open);
  const opening = open && !wasOpen;
  if (open !== wasOpen) {
    setWasOpen(open);
    if (open) setDraft(selected);
  }
  const [today, setToday] = useState(() => startOfDay(new Date()));
  if (opening && !sameDayTime(today, startOfDay(new Date()))) setToday(startOfDay(new Date()));
  const firstMonth = (range: DateRange) => {
    const from = range.start ?? today;
    if (minDate && from < startOfDay(minDate)) return startOfDay(minDate);
    if (maxDate && from > startOfDay(maxDate)) return startOfDay(maxDate);
    return from;
  };
  const [month, setMonth] = useState(() => firstMonth(selected));
  if (opening) setMonth(firstMonth(selected));

  const shortcuts = useMemo(
    () =>
      presets === 'none'
        ? []
        : presets === 'standard'
          ? standardPresets(today, messages.presetNames)
          : presets,
    [messages.presetNames, presets, today],
  );
  const longest = maxDays(maxLength, lengthUnit);
  const allowed = useCallback(
    (range: DateRange) => isDateRangeAllowed(range, minDate, maxDate, isDateDisabled),
    [isDateDisabled, maxDate, minDate],
  );
  const lengthOk = useCallback(
    (range: DateRange) => checkLength(range, lengthUnit, minLength, maxLength) === 'ok',
    [lengthUnit, maxLength, minLength],
  );
  const valid = useCallback(
    (range: DateRange) => allowed(range) && lengthOk(range),
    [allowed, lengthOk],
  );

  const triggerRef = useRef<ComponentRef<typeof View>>(null);
  const closeTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(
    () => () => {
      if (closeTimer.current) clearTimeout(closeTimer.current);
    },
    [],
  );
  const close = useCallback(() => {
    if (closeTimer.current) clearTimeout(closeTimer.current);
    closeTimer.current = null;
    setVisible(false);
    // Focus goes back to the field once the panel has gone (the sheet has no focus return).
    if (Platform.OS === 'web')
      requestAnimationFrame(() => (triggerRef.current as { focus?: () => void } | null)?.focus?.());
  }, [setVisible]);

  const spoken = useCallback(
    (range: DateRange) => {
      if (!range.start || !range.end) return '';
      // Spoken as the calendar speaks a drawn range: years only when they differ.
      const sameYear = range.start.getFullYear() === range.end.getFullYear();
      const day = sameYear ? formats.short : formats.shortYear;
      const length = rangeLength(range, lengthUnit) ?? 0;
      return messages.rangeSpoken(
        day(range.start),
        day(range.end),
        messages.length(length, lengthUnit),
      );
    },
    [formats, lengthUnit, messages],
  );
  const accept = useCallback(
    (range: DateRange) => {
      if (!valid(range)) return;
      setSelected({ start: range.start, end: range.end });
      close();
    },
    [close, setSelected, valid],
  );
  const changeDraft = useCallback(
    (range: DateRange) => {
      setDraft(range);
      if (commit !== 'instant' || !range.start || !range.end || !valid(range)) return;
      // Instant: the finished range shows for a moment, then the panel folds away.
      setSelected({ start: range.start, end: range.end });
      if (closeTimer.current) clearTimeout(closeTimer.current);
      closeTimer.current = setTimeout(close, Math.max(0, closeDelay));
    },
    [close, closeDelay, commit, setSelected, valid],
  );
  const choosePreset = useCallback(
    (preset: DateRangePreset) => {
      const range = { start: startOfDay(preset.value.start), end: startOfDay(preset.value.end) };
      if (!allowed(range)) return;
      feedback.select.selection();
      setMonth(range.start);
      AccessibilityInfo.announceForAccessibility(spoken(range));
      changeDraft(range);
    },
    [allowed, changeDraft, feedback.select, spoken],
  );

  // The field.
  const pulse = useErrorPulse(error);
  const errorFeedback = useHaptics(haptics !== false);
  useEffect(() => {
    if (pulse > 0) errorFeedback.notification('error');
  }, [errorFeedback, pulse]);
  const hasValue = Boolean(selected.start && selected.end);
  const text =
    selected.start && selected.end
      ? formatValue
        ? formatValue({ start: selected.start, end: selected.end })
        : formatRangeText(
            { start: selected.start, end: selected.end },
            formats,
            today.getFullYear(),
          )
      : shownPlaceholder;
  const direction = useDirection(hasValue ? dayNumber(selected.start) : -1);
  const inset = labelPlacement === 'inset' || labelPlacement === 'floating';
  const clearButton =
    clearable && hasValue && !disabled ? (
      <FieldAction
        icon={({ color, size: glyph }) => <FieldGlyph name="clear" color={color} size={glyph} />}
        accessibilityLabel={messages.clear}
        keepFocus={false}
        onPress={() => {
          feedback.clear.impact();
          setSelected({});
          AccessibilityInfo.announceForAccessibility(messages.cleared);
        }}
        testID={part('clear')}
      />
    ) : undefined;
  const trigger = (
    <FieldShake pulse={pulse} motion={motion}>
      <FieldTrigger
        // FieldTrigger spreads its remaining props onto its pressable, and React 19 passes `ref`
        // as a prop, so focus can return to the field. Its props type doesn't list `ref` yet.
        {...({ ref: triggerRef } as object)}
        value={
          <View className="min-w-0 justify-center">
            {inset ? <FieldLabel placement="inset" /> : null}
            <RollingText
              text={text}
              muted={!hasValue}
              direction={direction}
              roll={rollValue}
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
        accessibilityLabel={label ? `${label}: ${text}` : text}
        accessibilityHint={error ?? success ?? helper}
        onPress={() => {
          if (disabled) return;
          if (open) close();
          else setVisible(true);
        }}
        testID={testID}
      />
    </FieldShake>
  );

  const screen = useWindowDimensions();
  const asPopover = presentation === 'popover' || (presentation === 'auto' && screen.width >= 720);
  const panel = open ? (
    <RangePanel
      label={label}
      draft={draft}
      onDraft={changeDraft}
      month={month}
      onMonth={setMonth}
      shortcuts={shortcuts}
      onPreset={choosePreset}
      presetLayout={presetLayout}
      months={months}
      commit={commit}
      valid={valid}
      allowed={allowed}
      minLength={minLength}
      maxLength={maxLength}
      longest={longest}
      lengthUnit={lengthUnit}
      showLength={showLength}
      caption={caption}
      formats={formats}
      messages={messages}
      calendarMessages={calendarMessages}
      spoken={spoken}
      minDate={minDate}
      maxDate={maxDate}
      isDateDisabled={isDateDisabled}
      weekStartsOn={weekStartsOn ?? firstDayOfWeek}
      locale={locale}
      paintSelect={paintSelect}
      edgePaging={edgePaging}
      haptics={haptics}
      motion={motion}
      onApply={() => accept(draft)}
      onCancel={close}
      testID={testID}
    />
  ) : null;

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
      {asPopover ? (
        <Popover
          anchor={trigger}
          triggerLabel={label}
          title={label || shownPlaceholder}
          showTitle={false}
          closeButton="never"
          density="compact"
          side="auto"
          width={months === 1 ? 380 : Math.min(screen.width - 32, 760)}
          presentation="inline"
          open={open}
          onOpenChange={(next) => (next ? setVisible(true) : close())}
          returnFocusRef={triggerRef}
          disabled={disabled}
          haptics={false}
          motion={motion}
          testID={part('popover')}
        >
          {panel ?? <View />}
        </Popover>
      ) : (
        trigger
      )}
      {asPopover ? null : (
        <Sheet
          engine="gorhom"
          label={label || shownPlaceholder}
          closeButton
          testID={testID ? `${testID}-sheet` : undefined}
          open={open}
          onOpenChange={(next) => (next ? setVisible(true) : close())}
          motion={motion}
        >
          {panel}
        </Sheet>
      )}
    </Field>
  );
}

function sameDayTime(a: Date, b: Date) {
  return a.getTime() === b.getTime();
}

type PanelProps = {
  label: string;
  draft: DateRange;
  onDraft: (range: DateRange) => void;
  month: Date;
  onMonth: (month: Date) => void;
  shortcuts: readonly DateRangePreset[];
  onPreset: (preset: DateRangePreset) => void;
  presetLayout: 'auto' | 'row' | 'list';
  months: 'auto' | 1 | 2;
  commit: 'apply' | 'instant';
  valid: (range: DateRange) => boolean;
  allowed: (range: DateRange) => boolean;
  minLength: number;
  maxLength?: number;
  longest?: number;
  lengthUnit: RangeLengthUnit;
  showLength: boolean;
  caption: boolean;
  formats: ReturnType<typeof calendarFormats> & { month: (date: Date) => string };
  messages: DateRangePickerMessages;
  calendarMessages: CalendarMessages;
  spoken: (range: DateRange) => string;
  minDate?: Date;
  maxDate?: Date;
  isDateDisabled?: (date: Date) => boolean;
  weekStartsOn?: WeekStart | 'locale';
  locale?: string;
  paintSelect: boolean;
  edgePaging: boolean;
  haptics?: boolean | SelectionHaptics;
  motion?: MotionOverride;
  onApply: () => void;
  onCancel: () => void;
  testID?: string;
};

/** Shortcuts, one or two months, the "From … to …" line and the footer. */
function RangePanel(props: PanelProps) {
  const {
    draft,
    onDraft,
    month,
    onMonth,
    shortcuts,
    presetLayout,
    months,
    lengthUnit,
    messages,
    calendarMessages,
    spoken,
    motion,
    testID,
  } = props;
  const [width, setWidth] = useState(0);
  const sideList =
    shortcuts.length > 0 &&
    (presetLayout === 'list' || (presetLayout === 'auto' && width >= SIDE_LIST));
  const calendarWidth = width - (sideList ? SIDE_LIST_WIDTH + 16 : 0);
  const two = months === 2 || (months === 'auto' && calendarWidth >= TWO_MONTHS);
  // The calendar announces each finished range with its length in this picker's unit.
  const forCalendar = useMemo<Partial<CalendarMessages>>(
    () => ({
      ...calendarMessages,
      range: (from, to, days) =>
        messages.rangeSpoken(
          from,
          to,
          messages.length(lengthUnit === 'nights' ? days - 1 : days, lengthUnit),
        ),
    }),
    [calendarMessages, lengthUnit, messages],
  );
  const part = (suffix: string) => (testID ? `${testID}-${suffix}` : undefined);
  const nextMonth = new Date(month.getFullYear(), month.getMonth() + 1, 1);
  const calendar = (shown: Date, onShown: (date: Date) => void, id?: string) => (
    <Calendar
      mode="range"
      surface="plain"
      caption={false}
      showToday={!two}
      range={draft}
      onRangeChange={onDraft}
      month={shown}
      onMonthChange={onShown}
      minDate={props.minDate}
      maxDate={props.maxDate}
      isDateDisabled={props.isDateDisabled}
      maxLength={props.longest}
      weekStartsOn={props.weekStartsOn}
      locale={props.locale}
      paintSelect={props.paintSelect}
      edgePaging={props.edgePaging}
      haptics={props.haptics}
      motion={motion}
      messages={forCalendar}
      className="flex-1"
      testID={id}
    />
  );
  return (
    <View
      className="gap-3"
      onLayout={(event) => setWidth(event.nativeEvent.layout.width)}
      testID={part('panel')}
    >
      {shortcuts.length > 0 && !sideList ? <PresetRow {...props} layout="row" /> : null}
      <View className="flex-row gap-4">
        {sideList ? <PresetRow {...props} layout="list" /> : null}
        {width > 0 ? (
          <View className="min-w-0 flex-1 flex-row gap-4">
            {calendar(month, onMonth, part('calendar'))}
            {two
              ? calendar(
                  nextMonth,
                  (shown) => onMonth(new Date(shown.getFullYear(), shown.getMonth() - 1, 1)),
                  part('calendar-2'),
                )
              : null}
          </View>
        ) : null}
      </View>
      {props.caption ? (
        <RangeCaption
          draft={draft}
          formats={props.formats}
          messages={messages}
          motion={motion}
          testID={part('caption')}
        />
      ) : null}
      <View className="min-h-11 flex-row items-center gap-2">
        <View className="min-w-0 flex-1 flex-row" accessibilityLiveRegion="polite">
          {props.showLength ? <LengthNote {...props} /> : null}
        </View>
        {props.commit === 'apply' ? (
          <>
            <Button
              variant="ghost"
              motion={motion}
              haptics={false}
              onPress={props.onCancel}
              testID={part('cancel')}
            >
              {messages.cancel}
            </Button>
            <Button
              disabled={!props.valid(draft)}
              motion={motion}
              accessibilityLabel={messages.applyLabel(props.label)}
              accessibilityHint={draft.start && draft.end ? spoken(draft) : undefined}
              onPress={props.onApply}
              testID={part('apply')}
            >
              {messages.apply}
            </Button>
          </>
        ) : null}
      </View>
    </View>
  );
}

/** Shortcuts: a scrolling row of chips, or a list at the start side when there's room. */
function PresetRow({
  shortcuts,
  onPreset,
  draft,
  allowed,
  messages,
  motion,
  testID,
  layout,
}: PanelProps & { layout: 'row' | 'list' }) {
  const items = shortcuts.map((preset, index) => {
    const chosen = sameRange(draft, preset.value);
    return (
      <Button
        key={`${preset.label}-${index}`}
        size="sm"
        shape="pill"
        variant={chosen ? 'solid' : 'tinted'}
        tone={chosen ? 'primary' : 'neutral'}
        singleLine
        disabled={!allowed(preset.value)}
        motion={motion}
        haptics={false}
        accessibilityState={{ selected: chosen }}
        className={layout === 'list' ? 'justify-start' : undefined}
        onPress={() => onPreset(preset)}
        testID={testID ? `${testID}-preset-${index}` : undefined}
      >
        {preset.label}
      </Button>
    );
  });
  if (layout === 'list')
    return (
      <View
        className="gap-1.5"
        style={{ width: SIDE_LIST_WIDTH }}
        accessibilityLabel={messages.presets}
        testID={testID ? `${testID}-presets` : undefined}
      >
        {items}
      </View>
    );
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      keyboardShouldPersistTaps="handled"
      accessibilityLabel={messages.presets}
      contentContainerClassName="gap-2"
      testID={testID ? `${testID}-presets` : undefined}
    >
      {items}
    </ScrollView>
  );
}

/** "From 9 Nov to 14 Nov 2026", rising in as the range changes. */
function RangeCaption({
  draft,
  formats,
  messages,
  motion: override,
  testID,
}: {
  draft: DateRange;
  formats: PanelProps['formats'];
  messages: DateRangePickerMessages;
  motion?: MotionOverride;
  testID?: string;
}) {
  const morph = useMotion('morph', override);
  let text = '';
  if (draft.start && draft.end) {
    const sameYear = draft.start.getFullYear() === draft.end.getFullYear();
    text = messages.caption(
      sameYear ? formats.short(draft.start) : formats.shortYear(draft.start),
      formats.shortYear(draft.end),
    );
  }
  return (
    <View className="min-h-6 items-center">
      <LayoutAnimationConfig skipEntering skipExiting>
        {text ? (
          <Animated.View
            key={text}
            entering={
              morph.reduced
                ? FadeIn.duration(morph.fade.duration)
                : FadeInDown.springify()
                    .duration(morph.spring.duration)
                    .dampingRatio(morph.spring.dampingRatio)
                    .withInitialValues({ opacity: 0, transform: [{ translateY: 6 }] })
            }
            exiting={FadeOut.duration(morph.exit.duration)}
          >
            <Text className="text-center text-subheadline font-medium" testID={testID}>
              {text}
            </Text>
          </Animated.View>
        ) : null}
      </LayoutAnimationConfig>
    </View>
  );
}

/** ★ The footer note: what to do next, the rolling length, or why it can't be applied. */
function LengthNote({
  draft,
  lengthUnit,
  minLength,
  maxLength,
  messages,
  motion,
  testID,
}: PanelProps) {
  const id = testID ? `${testID}-length` : undefined;
  if (!draft.start)
    return (
      <Text className="text-subheadline text-muted-foreground" testID={id}>
        {messages.pickStart}
      </Text>
    );
  if (!draft.end)
    return (
      <Text className="shrink text-subheadline text-muted-foreground" testID={id}>
        {maxLength !== undefined
          ? messages.upTo(messages.length(maxLength, lengthUnit))
          : messages.pickEnd}
      </Text>
    );
  const length = rangeLength(draft, lengthUnit) ?? 0;
  if (length < minLength)
    return (
      <Text className="shrink text-subheadline font-medium text-destructive" testID={id}>
        {messages.tooShort(messages.length(minLength, lengthUnit))}
      </Text>
    );
  return (
    <SlotText
      text={messages.length(length, lengthUnit)}
      wrap={false}
      motion={motion}
      textClassName="font-sans text-headline font-semibold text-foreground"
      testID={id}
    />
  );
}

/** The field's text: rolls up for a later range and down for an earlier one; fades under Reduce Motion. */
function RollingText({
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
}): ReactNode {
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
        // A row, so the value sits at the start edge in right-to-left layouts too (pitfall 26).
        className="min-w-0 flex-row"
      >
        <Text
          numberOfLines={1}
          className={cn(
            fieldTextVariants({ size, disabled, disabledStyle }),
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
