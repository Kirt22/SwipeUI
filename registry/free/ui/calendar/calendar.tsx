// swipeui:calendar@2.2.1
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { ComponentRef, ReactNode, RefObject } from 'react';
import { AccessibilityInfo, I18nManager, View, useWindowDimensions } from 'react-native';
import { textScale } from '@/components/swipeui/lib/tokens';
import type { StyleProp, ViewStyle } from 'react-native';
import Animated, {
  FadeIn,
  FadeInDown,
  FadeOut,
  LayoutAnimationConfig,
  useAnimatedStyle,
} from 'react-native-reanimated';
import type { SharedValue } from 'react-native-reanimated';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import { useCSSVariable } from 'uniwind';
import { scheduleOnRN } from 'react-native-worklets';
import { Button } from '@/components/swipeui/ui/button';
import { Pressable } from '@/components/swipeui/ui/pressable';
import type { PressableProps } from '@/components/swipeui/ui/pressable';
import { Text } from '@/components/swipeui/ui/text';
import { FieldGlyph, useControlRadius, useFieldProgress } from '@/components/swipeui/ui/field';
import {
  addDays,
  addMonths,
  dayKey,
  isDayAllowed,
  isSameDay,
  monthGrid,
  startOfDay,
} from '@/components/swipeui/lib/date-utils';
import type { DateRange } from '@/components/swipeui/lib/date-utils';
import { useControllableState } from '@/components/swipeui/hooks/use-controllable-state';
import { useMotion } from '@/components/swipeui/lib/motion';
import type { MotionOverride } from '@/components/swipeui/lib/motion';
import { cn } from '@/components/swipeui/lib/cn';
import { keyOf, useSelectionHaptics } from '@/components/swipeui/lib/selection-core';
import type {
  PressDragFrame,
  SelectionHaptics,
  SelectionKeyEvent,
} from '@/components/swipeui/lib/selection-core';
import {
  CALENDAR_MESSAGES,
  calendarFormats,
  daysInclusive,
  localeWeekStart,
  monthAt,
  monthIndex,
} from '@/components/swipeui/ui/calendar-format';
import type { CalendarMessages } from '@/components/swipeui/ui/calendar-format';
import { useMonthPager, usePageStyle } from '@/components/swipeui/ui/use-calendar-month';
import {
  EDGE_NEXT,
  EDGE_PREVIOUS,
  useDayDrag,
  useDayHighlight,
  useDayHighlightStyle,
  useToday,
} from '@/components/swipeui/ui/use-calendar';
import type { GridPoint } from '@/components/swipeui/ui/use-calendar';
import { useThemeSurface } from '@/components/swipeui/lib/theme';

export { CALENDAR_MESSAGES, calendarFormats, daysInclusive } from '@/components/swipeui/ui/calendar-format';
export type { CalendarMessages } from '@/components/swipeui/ui/calendar-format';

/** A marker dot's colour. */
export type CalendarMarkerTone = 'primary' | 'neutral' | 'success' | 'warning' | 'destructive';
/** First day of the week, Sunday = 0. */
export type WeekStart = 0 | 1 | 2 | 3 | 4 | 5 | 6;

const MARKER_CLASS: Record<CalendarMarkerTone, string> = {
  primary: 'bg-primary',
  neutral: 'bg-muted-foreground',
  success: 'bg-success',
  warning: 'bg-warning',
  destructive: 'bg-destructive',
};
/** The width of the strips along the card's sides that turn months during a hold. */
const EDGE_STRIP = 18;
/** How far past the card an edge strip still catches the finger. */
const EDGE_REACH = 64;
/** Rows in every month grid, so months never change height. */
const ROWS = 6;

export type CalendarProps = {
  /** `single` picks one day; `range` picks a first and last day. @default 'single' */
  mode?: 'single' | 'range';
  /** The chosen day (controlled, single mode). */
  value?: Date | null;
  /** The day it starts with (uncontrolled, single mode). @default null */
  defaultValue?: Date | null;
  /** Reports a chosen day. */
  onValueChange?: (value: Date | null) => void;
  /** The chosen range (controlled, range mode). In single mode, a range shown but not edited (1.x). */
  range?: DateRange;
  /** The range it starts with (uncontrolled, range mode). @default {} */
  defaultRange?: DateRange;
  /** Reports a range: the first day alone after one tap, then both. */
  onRangeChange?: (range: DateRange) => void;
  /** The visible month (controlled). */
  month?: Date;
  /** The month it opens on. @default the chosen day, else today */
  defaultMonth?: Date;
  /** Reports the visible month once a page settles. */
  onMonthChange?: (month: Date) => void;
  /** The earliest day that can be chosen. */
  minDate?: Date;
  /** The latest day that can be chosen. */
  maxDate?: Date;
  /** Your own rule for days that can't be chosen. */
  isDateDisabled?: (date: Date) => boolean;
  /** Range mode: the longest range in days, counting both ends. A drag or a second tap stops there, with a limit haptic. @default unlimited */
  maxLength?: number;
  /** First day of the week, Sunday = 0, or `locale` to follow the locale's week where the engine reports it (browsers do; Hermes doesn't, so it falls back to Monday). Monday by default, so the app and the web match. @default 1 */
  weekStartsOn?: WeekStart | 'locale';
  /** 1.x name for `weekStartsOn`. */
  firstDayOfWeek?: WeekStart;
  /** Locale for month and weekday names. @default the device's */
  locale?: string;
  /** Dots under days, up to three: return their tones for a day. */
  markers?: (date: Date) => readonly CalendarMarkerTone[] | undefined;
  /** Today's marker: a small neutral dot under its number, or none. @default 'dot' */
  todayIndicator?: 'dot' | 'none';
  /** A Today button in the header while another month is showing. @default true */
  showToday?: boolean;
  /** Days from the neighbouring months: dimmed (still pressable, without turning the month), hidden, or like the rest. @default 'dim' */
  outsideDays?: 'dim' | 'hidden' | 'normal';
  /** The selected day's shape: a circle, or the preset's control corners. @default 'circle' */
  selectedShape?: 'circle' | 'preset';
  /** An elevated card around the month, or no surface (inside a sheet or popover). @default 'card' */
  surface?: 'card' | 'plain';
  /** The chosen day (or range) written out under the card. @default true */
  caption?: boolean;
  /** Swipe sideways to turn months; the month follows the finger. @default true */
  swipeMonths?: boolean;
  /** ★ Hold a day and drag: the highlight follows the finger, and lifting picks (a range from the held day in range mode). @default true */
  paintSelect?: boolean;
  /** How long a finger rests on a day before dragging starts, in milliseconds (content timing). @default 350 */
  holdDelay?: number;
  /** ★ While holding, resting against the card's side edges turns the month. @default true */
  edgePaging?: boolean;
  /** The first turn comes as the finger reaches an edge; this is how long between further turns while it rests there, in milliseconds (content timing). @default 1000 */
  edgePageDelay?: number;
  /** ★ Swipe the card up to fold the month into the chosen week, and down to open it; a header button does the same. @default false */
  collapsible?: boolean;
  /** Start folded to one week (uncontrolled). @default false */
  defaultCollapsed?: boolean;
  /** No turning, choosing or dragging. @default false */
  disabled?: boolean;
  /** Haptics: a switch, or per part (`select` for picks, `detent` for each day dragged over and each month turned, `limit` at the first or last month). @default true */
  haptics?: boolean | SelectionHaptics;
  /** Highlight, page and caption motion. @default the app's feel */
  motion?: MotionOverride;
  /** Built-in strings and English name fallbacks. @default CALENDAR_MESSAGES */
  messages?: Partial<CalendarMessages>;
  /** Classes on the card. */
  className?: string;
  /** Card style. */
  style?: StyleProp<ViewStyle>;
  /** Root identifier; days append `-<year>-<month>-<day>`, plus `-caption`, `-title`, `-highlight`. */
  testID?: string;
};

type Selection = {
  mode: 'single' | 'range';
  /** Single: the chosen day. */
  day: Date | null;
  /** Range: the first day and (maybe) the last day, already ordered. */
  start?: Date;
  end?: Date;
  /** A drag in progress: tinted, following the finger. */
  dragging: boolean;
};

/**
 * A month grid in an elevated card. Months turn with a sideways swipe that follows the finger
 * (the title slides with them) or the header buttons. The chosen day is a circle that pulls away
 * from the old day and lands on the new one; today has a small dot; days from neighbouring months
 * are dimmed and can be chosen without turning the month. The chosen day (or range) is written out
 * under the card. ★ Hold a day and drag to choose by sliding, or in range mode to draw a range,
 * turning months at the card's edges without lifting.
 */
export function Calendar({
  mode = 'single',
  value,
  defaultValue = null,
  onValueChange,
  range: rangeProp,
  defaultRange,
  onRangeChange,
  month,
  defaultMonth,
  onMonthChange,
  minDate,
  maxDate,
  isDateDisabled,
  maxLength,
  weekStartsOn,
  firstDayOfWeek,
  locale,
  markers,
  todayIndicator = 'dot',
  showToday = true,
  outsideDays = 'dim',
  selectedShape = 'circle',
  surface = 'card',
  caption = true,
  swipeMonths = true,
  paintSelect = true,
  holdDelay = 350,
  edgePaging = true,
  edgePageDelay = 1000,
  collapsible = false,
  defaultCollapsed = false,
  disabled = false,
  haptics,
  motion,
  messages: messagesProp,
  className,
  style,
  testID,
}: CalendarProps) {
  const messages = useMemo(() => ({ ...CALENDAR_MESSAGES, ...messagesProp }), [messagesProp]);
  const formats = useMemo(() => calendarFormats(locale, messages), [locale, messages]);
  const weekStart =
    weekStartsOn === 'locale' ? localeWeekStart(locale) : (weekStartsOn ?? firstDayOfWeek ?? 1);
  const feedback = useSelectionHaptics(haptics);
  const today = useToday();
  const rangeMode = mode === 'range';

  const [selected, setSelected] = useControllableState<Date | null>({
    value,
    defaultValue,
    onChange: onValueChange,
  });
  const [range, setRange] = useControllableState<DateRange>({
    value: rangeMode ? rangeProp : undefined,
    defaultValue: defaultRange ?? {},
    onChange: onRangeChange,
  });
  const shownRange = rangeMode ? range : rangeProp;
  const [visible, setVisible] = useControllableState<Date>({
    value: month,
    defaultValue:
      defaultMonth ?? (rangeMode ? range.start : selected) ?? shownRange?.start ?? new Date(),
    onChange: onMonthChange,
  });
  const index = monthIndex(visible);
  const allowed = useCallback(
    (date: Date) => !disabled && isDayAllowed(date, minDate, maxDate, isDateDisabled),
    [disabled, isDateDisabled, maxDate, minDate],
  );
  const canShow = useCallback(
    (i: number) => {
      const first = monthAt(i);
      const last = new Date(first.getFullYear(), first.getMonth() + 1, 0);
      return (
        (!minDate || last >= startOfDay(minDate)) && (!maxDate || first <= startOfDay(maxDate))
      );
    },
    [maxDate, minDate],
  );

  // Geometry: the pager's width and one row's height, measured from plain views.
  const [width, setWidth] = useState(0);
  const [rowHeight, setRowHeight] = useState(44);
  const fontScale = textScale(useWindowDimensions().fontScale);
  const large = fontScale > 1.6 || (width > 0 && width < 280);

  const announcedMonth = useRef(index);
  const pager = useMonthPager({
    index,
    onIndexChange: (next) => setVisible(monthAt(next)),
    canShow,
    width,
    swipe: swipeMonths,
    disabled,
    onTurn: () => feedback.detent.selection(),
    onLimit: () => feedback.limit.notification('warning'),
    motion,
    testID,
  });
  useEffect(() => {
    if (announcedMonth.current === index) return;
    announcedMonth.current = index;
    AccessibilityInfo.announceForAccessibility(formats.title(monthAt(index)));
  }, [formats, index]);

  // A drag in progress: where it started (range mode) and where the finger is.
  const [drag, setDrag] = useState<{ anchor: Date; end: Date } | null>(null);
  const dragRef = useRef<{ anchor: Date; end: Date } | null>(null);
  const indexRef = useRef(index);
  useEffect(() => {
    indexRef.current = index;
  }, [index]);
  const weekStartRef = useRef(weekStart);
  useEffect(() => {
    weekStartRef.current = weekStart;
  }, [weekStart]);
  const cellDate = useCallback(
    (cell: number) => monthGrid(monthAt(indexRef.current), weekStartRef.current)[cell],
    [],
  );

  const announceRange = useCallback(
    (next: DateRange) => {
      if (next.start && next.end)
        AccessibilityInfo.announceForAccessibility(
          messages.range(
            formats.short(next.start),
            formats.short(next.end),
            daysInclusive(next.start, next.end),
          ),
        );
      else if (next.start)
        AccessibilityInfo.announceForAccessibility(messages.rangeStarted(formats.full(next.start)));
    },
    [formats, messages],
  );

  /** A range's far end, pulled back so the range is at most `maxLength` days. */
  const withinLength = useCallback(
    (anchor: Date, date: Date) => {
      if (!rangeMode || !maxLength || maxLength < 1) return date;
      if (daysInclusive(anchor, date) <= maxLength) return date;
      return addDays(startOfDay(anchor), (date < anchor ? -1 : 1) * (Math.floor(maxLength) - 1));
    },
    [maxLength, rangeMode],
  );
  const limited = useRef(false);

  /** A tap: single mode picks; range mode starts a range, then finishes it. */
  const pick = useCallback(
    (date: Date) => {
      if (!allowed(date)) return;
      const day = startOfDay(date);
      feedback.select.selection();
      if (!rangeMode) {
        if (!isSameDay(day, selected)) setSelected(day);
        return;
      }
      const reached = range.start && !range.end ? reachable(range.start, day, allowed) : day;
      const last = range.start && !range.end ? withinLength(range.start, reached) : day;
      if (!isSameDay(last, reached)) feedback.limit.notification('warning');
      const next: DateRange =
        !range.start || range.end
          ? { start: day }
          : last < startOfDay(range.start)
            ? { start: last, end: range.start }
            : { start: range.start, end: last };
      setRange(next);
      announceRange(next);
    },
    [
      allowed,
      announceRange,
      feedback.limit,
      feedback.select,
      range,
      rangeMode,
      selected,
      setRange,
      setSelected,
      withinLength,
    ],
  );

  const dayDrag = useDayDrag({
    enabled: paintSelect && !disabled && !large,
    delay: holdDelay,
    edgePaging,
    edgeDelay: edgePageDelay,
    onStart: (cell) => {
      const date = cell >= 0 && cell < ROWS * 7 ? cellDate(cell) : undefined;
      if (!date || !allowed(date)) return;
      feedback.select.impact('medium');
      limited.current = false;
      const next = { anchor: startOfDay(date), end: startOfDay(date) };
      dragRef.current = next;
      setDrag(next);
    },
    onMove: (cell) => {
      const current = dragRef.current;
      const hovered = cellDate(cell);
      if (!current || !hovered) return;
      // A range never runs across a day that can't be chosen: it stops at the last free day.
      const reached = rangeMode ? reachable(current.anchor, hovered, allowed) : hovered;
      const date = withinLength(current.anchor, reached);
      // One limit haptic each time the finger goes past the longest range.
      const past = !isSameDay(date, reached);
      if (past && !limited.current) feedback.limit.notification('warning');
      limited.current = past;
      if (!allowed(date) || isSameDay(date, current.end)) return;
      feedback.detent.selection();
      const next = { anchor: current.anchor, end: startOfDay(date) };
      dragRef.current = next;
      setDrag(next);
    },
    onEnd: () => {
      const current = dragRef.current;
      dragRef.current = null;
      setDrag(null);
      if (!current) return;
      feedback.select.selection();
      if (!rangeMode) {
        setSelected(current.end);
        return;
      }
      const [start, end] =
        current.end < current.anchor
          ? [current.end, current.anchor]
          : [current.anchor, current.end];
      const next = { start, end };
      setRange(next);
      announceRange(next);
    },
    onPage: (delta) => {
      pager.go(delta);
    },
    testID,
  });
  const { setFrames } = dayDrag;
  useEffect(() => {
    if (width <= 0) return;
    const cell = width / 7;
    const rtl = I18nManager.isRTL;
    const frames: PressDragFrame[] = [
      // The edge strips come first, so they win over the outer columns they overlap.
      {
        index: rtl ? EDGE_NEXT : EDGE_PREVIOUS,
        x: -EDGE_REACH,
        y: -EDGE_REACH,
        width: EDGE_REACH + EDGE_STRIP / 2,
        height: rowHeight * ROWS + EDGE_REACH * 2,
      },
      {
        index: rtl ? EDGE_PREVIOUS : EDGE_NEXT,
        x: width - EDGE_STRIP / 2,
        y: -EDGE_REACH,
        width: EDGE_REACH + EDGE_STRIP / 2,
        height: rowHeight * ROWS + EDGE_REACH * 2,
      },
    ];
    for (let i = 0; i < ROWS * 7; i += 1) {
      const col = i % 7;
      frames.push({
        index: i,
        x: rtl ? width - (col + 1) * cell : col * cell,
        y: Math.floor(i / 7) * rowHeight,
        width: cell,
        height: rowHeight,
      });
    }
    setFrames(frames);
  }, [rowHeight, setFrames, width]);

  const selection: Selection = useMemo(() => {
    if (!rangeMode)
      return { mode: 'single', day: drag?.end ?? selected ?? null, dragging: Boolean(drag) };
    if (drag) {
      const [start, end] =
        drag.end < drag.anchor ? [drag.end, drag.anchor] : [drag.anchor, drag.end];
      return { mode: 'range', day: null, start, end, dragging: true };
    }
    return { mode: 'range', day: null, start: range.start, end: range.end, dragging: false };
  }, [drag, range.end, range.start, rangeMode, selected]);
  // In single mode a 1.x display range still draws (owned by DateRangePicker 1.x).
  const displayRange = rangeMode ? undefined : rangeProp;

  // Collapse to the chosen week.
  const [collapsed, setCollapsed] = useState(defaultCollapsed && collapsible);
  const fold = useFieldProgress(collapsed && collapsible ? 1 : 0, 'layout', motion);
  const collapsePan = useMemo(
    () =>
      Gesture.Pan()
        .enabled(collapsible && !disabled)
        .activeOffsetY([-14, 14])
        .failOffsetX([-12, 12])
        .withTestId(testID ? `${testID}-fold` : 'calendar-fold')
        .onEnd((event, success) => {
          if (!success) return;
          if (event.translationY < -30) scheduleOnRN(setCollapsed, true);
          else if (event.translationY > 30) scheduleOnRN(setCollapsed, false);
        }),
    [collapsible, disabled, testID],
  );
  const gesture = useMemo(
    () => Gesture.Race(pager.gesture, dayDrag.gesture, collapsePan),
    [collapsePan, dayDrag.gesture, pager.gesture],
  );

  // Keyboard (web): one focus stop; arrows move a day or a week, PageUp/PageDown a month.
  const [focusDay, setFocusDay] = useState<Date | null>(null);
  const cells = useRef(new Map<string, ComponentRef<typeof View>>());
  const keyTarget = focusDay ?? selection.day ?? selection.start ?? today;
  const moveFocus = useCallback(
    (from: Date, by: (date: Date) => Date) => {
      let next = by(from);
      for (let tries = 0; tries < 62 && !allowed(next); tries += 1) next = by(next);
      if (!allowed(next)) return;
      setFocusDay(next);
      const delta = monthIndex(next) - index;
      if (delta !== 0) pager.go(delta);
    },
    [allowed, index, pager],
  );
  useEffect(() => {
    if (!focusDay) return;
    cells.current.get(`${monthIndex(focusDay)}:${dayKey(focusDay)}`)?.focus?.();
  }, [focusDay, index]);
  const onKeyDown = useCallback(
    (event: SelectionKeyEvent) => {
      const key = keyOf(event);
      const rtl = I18nManager.isRTL;
      const from = keyTarget;
      const step: Record<string, (date: Date) => Date> = {
        ArrowLeft: (date) => addDays(date, rtl ? 1 : -1),
        ArrowRight: (date) => addDays(date, rtl ? -1 : 1),
        ArrowUp: (date) => addDays(date, -7),
        ArrowDown: (date) => addDays(date, 7),
        PageUp: (date) => addMonths(date, -1),
        PageDown: (date) => addMonths(date, 1),
        Home: (date) => addDays(date, -((date.getDay() - weekStart + 7) % 7)),
        End: (date) => addDays(date, 6 - ((date.getDay() - weekStart + 7) % 7)),
      };
      const by = step[key];
      if (by) {
        event.preventDefault?.();
        // Home and End stop at the week's edge instead of skipping on.
        if (key === 'Home' || key === 'End') {
          const target = by(from);
          if (allowed(target)) {
            setFocusDay(target);
            const delta = monthIndex(target) - index;
            if (delta !== 0) pager.go(delta);
          }
        } else moveFocus(from, by);
      } else if (key === 'Enter' || key === ' ') {
        event.preventDefault?.();
        pick(from);
      }
    },
    [allowed, index, keyTarget, moveFocus, pager, pick, weekStart],
  );

  const { wasConsumed } = dayDrag;
  /** A tap on a day, unless that touch already started a hold. */
  const tap = useCallback(
    (date: Date) => {
      if (!wasConsumed()) pick(date);
    },
    [pick, wasConsumed],
  );
  const pages = large ? [index] : [index - 1, index, index + 1];
  const goToday = () => {
    const delta = monthIndex(today) - index;
    if (Math.abs(delta) === 1) pager.go(delta);
    else if (delta !== 0) setVisible(today);
    if (!rangeMode && allowed(today)) pick(today);
  };
  const part = (suffix: string) => (testID ? `${testID}-${suffix}` : undefined);
  const [numeralWidth, setNumeralWidth] = useState(0);
  const card = surface === 'card';
  const glass = useThemeSurface('card', 'rounded-card', card);
  return (
    <View className={cn('gap-3', className)} style={style}>
      <View
        className={cn(
          'relative gap-2',
          card && 'rounded-card p-3 shadow-card',
          card && !glass && 'bg-card',
        )}
        testID={testID}
      >
        {glass}
        <View
          className="flex-row items-center gap-1"
          style={{ paddingStart: large ? 0 : Math.max(0, (width / 7 - numeralWidth) / 2) }}
        >
          <TitleTrack
            pages={pages}
            position={pager.position}
            format={formats.title}
            testID={part('title')}
            accessory={
              showToday && monthIndex(today) !== index ? (
                <Button
                  variant="ghost"
                  size="sm"
                  // One line, with less padding, so it fits beside a long month name at larger text.
                  singleLine
                  className="px-2"
                  disabled={disabled}
                  motion={motion}
                  haptics={false}
                  onPress={goToday}
                  testID={part('today')}
                >
                  {messages.today}
                </Button>
              ) : null
            }
          />
          <HeaderIcon
            accessibilityLabel={messages.previousMonth}
            disabled={disabled || !canShow(index - 1)}
            onPress={() => pager.go(-1)}
            rotate={I18nManager.isRTL ? '-90deg' : '90deg'}
            motion={motion}
            testID={part('previous')}
          />
          <HeaderIcon
            accessibilityLabel={messages.nextMonth}
            disabled={disabled || !canShow(index + 1)}
            onPress={() => pager.go(1)}
            rotate={I18nManager.isRTL ? '90deg' : '-90deg'}
            motion={motion}
            testID={part('next')}
          />
          {collapsible ? (
            <HeaderIcon
              accessibilityLabel={collapsed ? messages.showMonth : messages.showWeek}
              accessibilityState={{ expanded: !collapsed }}
              disabled={disabled}
              onPress={() => setCollapsed((old) => !old)}
              rotate={collapsed ? '0deg' : '180deg'}
              motion={motion}
              testID={part('fold')}
            />
          ) : null}
        </View>
        {large ? null : (
          <View
            className="flex-row"
            accessibilityElementsHidden
            importantForAccessibility="no-hide-descendants"
          >
            {Array.from({ length: 7 }, (_, i) => (
              <Text
                key={i}
                accessible={false}
                className="flex-1 text-center text-footnote font-medium text-muted-foreground"
              >
                {formats.weekdayNarrow(addDays(new Date(2026, 0, 4), (weekStart + i) % 7))}
              </Text>
            ))}
          </View>
        )}
        <GestureDetector gesture={gesture}>
          <View
            collapsable={false}
            onLayout={(event) => setWidth(event.nativeEvent.layout.width)}
            onKeyDown={onKeyDown as never}
            testID={part('grid')}
          >
            {large ? (
              <LargeList
                index={index}
                selection={selection}
                allowed={allowed}
                format={formats.full}
                onPick={pick}
                testID={testID}
              />
            ) : (
              <Pager
                pages={pages}
                index={index}
                position={pager.position}
                width={width}
                rowHeight={rowHeight}
                onRowHeight={setRowHeight}
                onNumeralWidth={setNumeralWidth}
                weekStart={weekStart}
                selection={selection}
                displayRange={displayRange}
                today={today}
                todayIndicator={todayIndicator}
                markers={markers}
                outsideDays={outsideDays}
                selectedShape={selectedShape}
                allowed={allowed}
                focusKey={dayKey(keyTarget)}
                fold={fold}
                messages={messages}
                fullDate={formats.full}
                motion={motion}
                cells={cells}
                onPressIn={dayDrag.resetPress}
                onPick={tap}
                testID={testID}
              />
            )}
          </View>
        </GestureDetector>
      </View>
      {caption ? (
        <Caption
          selection={selection}
          displayRange={displayRange}
          messages={messages}
          formats={formats}
          motion={motion}
          testID={part('caption')}
        />
      ) : null}
    </View>
  );
}

/** A 44pt icon control in the header: a chevron turned to point the right way. */
function HeaderIcon({
  rotate,
  motion,
  ...props
}: Omit<PressableProps, 'children'> & { rotate: string; motion?: MotionOverride }) {
  const [colour, muted] = useCSSVariable(['--color-foreground', '--color-muted-foreground']);
  return (
    <Pressable
      {...props}
      haptics={false}
      motion={motion}
      accessibilityRole="button"
      className="items-center justify-center rounded-full disabled:opacity-100"
    >
      <View style={{ transform: [{ rotate }] }}>
        <FieldGlyph name="chevron" color={String(props.disabled ? muted : colour)} size={18} />
      </View>
    </Pressable>
  );
}

/**
 * The furthest day from `anchor` toward `target` (inclusive) reachable without crossing a day that
 * can't be chosen, so a range never spans a booked or blocked day.
 */
export function reachable(anchor: Date, target: Date, allowed: (date: Date) => boolean): Date {
  const step = target < anchor ? -1 : 1;
  let day = startOfDay(anchor);
  const end = startOfDay(target);
  while (!isSameDay(day, end)) {
    const next = addDays(day, step);
    if (!allowed(next)) return day;
    day = next;
  }
  return day;
}

/** Month titles that slide with the pages. */
function TitleTrack({
  pages,
  position,
  format,
  testID,
  accessory,
}: {
  pages: readonly number[];
  position: SharedValue<number>;
  format: (date: Date) => string;
  testID?: string;
  /** Sits centred in the space after the current title (the Today button). */
  accessory?: ReactNode;
}) {
  const [width, setWidth] = useState(0);
  const [titleWidth, setTitleWidth] = useState(0);
  const rtl = I18nManager.isRTL;
  return (
    <View
      className="min-h-11 flex-1 justify-center overflow-hidden"
      onLayout={(event) => setWidth(event.nativeEvent.layout.width)}
    >
      <View style={{ direction: 'ltr' }} className="absolute inset-0">
        {pages.map((page) => (
          <TitleSlide
            key={page}
            index={page}
            position={position}
            width={width}
            text={format(monthAt(page))}
            current={page === pages[Math.floor(pages.length / 2)]}
            onTextWidth={page === pages[Math.floor(pages.length / 2)] ? setTitleWidth : undefined}
            testID={page === pages[Math.floor(pages.length / 2)] ? testID : undefined}
          />
        ))}
      </View>
      {accessory ? (
        <View
          pointerEvents="box-none"
          className="absolute inset-y-0 items-center justify-center"
          style={rtl ? { left: 0, right: titleWidth } : { left: titleWidth, right: 0 }}
        >
          {accessory}
        </View>
      ) : null}
    </View>
  );
}

function TitleSlide({
  index,
  position,
  width,
  text,
  current,
  onTextWidth,
  testID,
}: {
  index: number;
  position: SharedValue<number>;
  width: number;
  text: string;
  current: boolean;
  onTextWidth?: (width: number) => void;
  testID?: string;
}) {
  const style = usePageStyle(position, index, width);
  return (
    <Animated.View
      className="absolute inset-y-0 left-0 justify-center"
      // The title hugs its text (start edge) so the header can centre Today in the space after it.
      style={[
        { width: width || undefined, alignItems: I18nManager.isRTL ? 'flex-end' : 'flex-start' },
        style,
      ]}
      accessibilityElementsHidden={!current}
      importantForAccessibility={current ? 'auto' : 'no-hide-descendants'}
    >
      <Text
        accessibilityRole={current ? 'header' : undefined}
        numberOfLines={1}
        className="text-headline font-semibold"
        style={{ writingDirection: I18nManager.isRTL ? 'rtl' : 'ltr' }}
        onLayout={
          onTextWidth
            ? (event) => onTextWidth(Math.ceil(event.nativeEvent.layout.width))
            : undefined
        }
        testID={testID}
      >
        {text}
      </Text>
    </Animated.View>
  );
}

type PagerProps = {
  pages: readonly number[];
  index: number;
  position: SharedValue<number>;
  width: number;
  rowHeight: number;
  onRowHeight: (height: number) => void;
  onNumeralWidth: (width: number) => void;
  weekStart: WeekStart;
  selection: Selection;
  displayRange?: DateRange;
  today: Date;
  todayIndicator: 'dot' | 'none';
  markers?: (date: Date) => readonly CalendarMarkerTone[] | undefined;
  outsideDays: 'dim' | 'hidden' | 'normal';
  selectedShape: 'circle' | 'preset';
  allowed: (date: Date) => boolean;
  focusKey: string;
  fold: SharedValue<number>;
  messages: CalendarMessages;
  fullDate: (date: Date) => string;
  motion?: MotionOverride;
  cells: RefObject<Map<string, ComponentRef<typeof View>>>;
  onPressIn: () => void;
  onPick: (date: Date) => void;
  testID?: string;
};

/** The visible month and its neighbours, side by side in a clipped window. */
function Pager(props: PagerProps) {
  const { pages, index, rowHeight, fold, selection } = props;
  // Folded, the window shows one row: the chosen day's week, else today's, else the first.
  const height = useAnimatedStyle(() => ({
    height: rowHeight * (ROWS - (ROWS - 1) * Math.min(1, Math.max(0, fold.get()))),
  }));
  return (
    <Animated.View className="overflow-hidden" style={[{ direction: 'ltr' }, height]}>
      {pages.map((page) => (
        <MonthPage
          key={page}
          {...props}
          page={page}
          current={page === index}
          focusRow={focusRow(
            page,
            props.weekStart,
            selection.day ?? selection.end ?? selection.start ?? props.today,
          )}
        />
      ))}
    </Animated.View>
  );
}

/** The row a date sits on in a month page, or the month's first row. */
function focusRow(page: number, weekStart: WeekStart, date: Date) {
  const at = monthGrid(monthAt(page), weekStart).findIndex((day) => isSameDay(day, date));
  return at >= 0 ? Math.floor(at / 7) : 0;
}

/** One month: highlight layers under six rows of days. */
function MonthPage({
  page,
  current,
  focusRow: row,
  position,
  width,
  rowHeight,
  onRowHeight,
  onNumeralWidth,
  weekStart,
  selection,
  displayRange,
  today,
  todayIndicator,
  markers,
  outsideDays,
  selectedShape,
  allowed,
  focusKey,
  fold,
  messages,
  fullDate,
  motion,
  cells,
  onPressIn,
  onPick,
  testID,
}: PagerProps & { page: number; current: boolean; focusRow: number }) {
  const days = useMemo(() => monthGrid(monthAt(page), weekStart), [page, weekStart]);
  const visibleMonth = monthAt(page).getMonth();
  const slide = usePageStyle(position, page, width);
  const shift = useAnimatedStyle(() => ({
    transform: [{ translateY: -row * rowHeight * Math.min(1, Math.max(0, fold.get())) }],
  }));
  const cell = width / 7;
  const diameter = Math.max(28, Math.min(40, Math.min(cell, rowHeight) - 4));
  const rtl = I18nManager.isRTL;
  const centre = useCallback(
    (at: number): GridPoint => {
      const col = at % 7;
      return {
        x: rtl ? width - (col + 0.5) * cell : (col + 0.5) * cell,
        y: Math.floor(at / 7) * rowHeight + rowHeight / 2,
      };
    },
    [cell, rowHeight, rtl, width],
  );
  const find = (date: Date | null | undefined) =>
    date ? days.findIndex((day) => isSameDay(day, date)) : -1;
  const hidden = (at: number) => outsideDays === 'hidden' && days[at]?.getMonth() !== visibleMonth;
  // The moving highlight: the chosen day, or a range's last day.
  const moving = selection.mode === 'single' ? selection.day : (selection.end ?? selection.start);
  const movingAt = find(moving);
  const target = width > 0 && movingAt >= 0 && !hidden(movingAt) ? centre(movingAt) : null;
  const [inked, setInked] = useState<string | null>(moving ? dayKey(moving) : null);
  const movingKey = moving ? dayKey(moving) : null;
  const values = useDayHighlight({
    target,
    motion,
    onLand: () => setInked(movingKey),
  });
  const range =
    selection.mode === 'range'
      ? { start: selection.start, end: selection.end }
      : (displayRange ?? undefined);
  const startAt = selection.mode === 'range' && selection.end ? find(selection.start) : -1;
  const radius = useControlRadius();
  const shapeRadius = selectedShape === 'circle' ? diameter / 2 : Math.min(radius, diameter / 2);
  return (
    <Animated.View
      className="absolute left-0 top-0"
      style={[{ width: width || '100%' }, slide]}
      accessibilityElementsHidden={!current}
      importantForAccessibility={current ? 'auto' : 'no-hide-descendants'}
      pointerEvents={current ? 'auto' : 'none'}
    >
      <Animated.View style={shift}>
        {/* Highlights use physical points, so they live in a left-to-right layer. */}
        <View pointerEvents="none" className="absolute inset-0" style={{ direction: 'ltr' }}>
          {width > 0 && range?.start && range.end ? (
            <RangeBars
              days={days}
              range={range}
              centre={centre}
              cell={cell}
              diameter={diameter}
              tinted={selection.dragging}
              radius={shapeRadius}
            />
          ) : null}
          {width > 0 && startAt >= 0 && !hidden(startAt) ? (
            <View
              pointerEvents="none"
              className="absolute bg-primary"
              style={{
                left: centre(startAt).x - diameter / 2,
                top: centre(startAt).y - diameter / 2,
                width: diameter,
                height: diameter,
                borderRadius: shapeRadius,
              }}
            />
          ) : null}
          <MovingHighlight
            values={values}
            diameter={diameter}
            radius={shapeRadius}
            tinted={selection.dragging}
            testID={current && testID ? `${testID}-highlight` : undefined}
          />
        </View>
        {/* The rows follow the layout direction, so right-to-left weeks run from the right. */}
        <View style={{ direction: rtl ? 'rtl' : 'ltr' }}>
          {Array.from({ length: ROWS }, (_, week) => (
            <View
              key={week}
              className="flex-row"
              onLayout={
                week === 0 && current
                  ? (event) => {
                      const h = event.nativeEvent.layout.height;
                      if (h > 0 && Math.abs(h - rowHeight) > 0.5) onRowHeight(h);
                    }
                  : undefined
              }
            >
              {days.slice(week * 7, week * 7 + 7).map((date, col) => {
                const at = week * 7 + col;
                const key = dayKey(date);
                const outside = date.getMonth() !== visibleMonth;
                if (hidden(at)) return <View key={key} className="min-h-11 flex-1" />;
                const ok = allowed(date);
                const isToday = isSameDay(date, today);
                const ink =
                  (inked === key && isSameDay(date, moving)) ||
                  (startAt === at && selection.mode === 'range');
                const inRange = Boolean(
                  range?.start &&
                  range.end &&
                  startOfDay(date) >= startOfDay(range.start) &&
                  startOfDay(date) <= startOfDay(range.end),
                );
                const tones = (markers?.(date) ?? []).slice(0, 3);
                const label = [
                  fullDate(date),
                  isToday ? messages.todaySuffix : undefined,
                  outside ? messages.outsideMonth : undefined,
                  ok ? undefined : messages.unavailable,
                ]
                  .filter(Boolean)
                  .join(', ');
                const chosen =
                  selection.mode === 'single'
                    ? isSameDay(date, selection.day)
                    : isSameDay(date, selection.start) || isSameDay(date, selection.end);
                return (
                  <Pressable
                    key={key}
                    ref={(node) => {
                      const id = `${page}:${key}`;
                      if (node) cells.current.set(id, node);
                      else cells.current.delete(id);
                    }}
                    disabled={!ok}
                    haptics={false}
                    motion={{ pressScale: 0.94 }}
                    focusable={current && key === focusKey}
                    accessibilityRole="button"
                    accessibilityLabel={label}
                    accessibilityState={{ selected: chosen, disabled: !ok }}
                    accessibilityHint={
                      selection.mode === 'range' || displayRange
                        ? isSameDay(date, range?.start)
                          ? messages.rangeStart
                          : isSameDay(date, range?.end)
                            ? messages.rangeEnd
                            : inRange
                              ? messages.inRange
                              : undefined
                        : undefined
                    }
                    onPressIn={onPressIn}
                    onPress={() => onPick(date)}
                    className="min-h-11 min-w-0 flex-1 items-center justify-center rounded-full disabled:opacity-100"
                    testID={current && testID ? `${testID}-${key}` : undefined}
                  >
                    <Text
                      onLayout={
                        current && week === 0 && col === 0
                          ? (event) => onNumeralWidth(event.nativeEvent.layout.width)
                          : undefined
                      }
                      className={cn(
                        'text-body',
                        ink
                          ? 'font-semibold text-primary-foreground'
                          : !ok
                            ? 'text-muted-foreground'
                            : outside && outsideDays === 'dim'
                              ? 'text-muted-foreground'
                              : isToday
                                ? 'font-semibold text-foreground'
                                : 'text-foreground',
                      )}
                      style={
                        !ink && (!ok || (outside && outsideDays === 'dim'))
                          ? { opacity: ok ? 0.55 : 0.35 }
                          : undefined
                      }
                    >
                      {date.getDate()}
                    </Text>
                    <View
                      pointerEvents="none"
                      className="absolute bottom-1 flex-row gap-0.5"
                      accessible={false}
                    >
                      {tones.length ? (
                        tones.map((tone, i) => (
                          <View
                            key={i}
                            testID={current && testID ? `${testID}-${key}-marker` : undefined}
                            className={cn(
                              'size-1 rounded-full',
                              ink ? 'bg-primary-foreground' : MARKER_CLASS[tone],
                            )}
                          />
                        ))
                      ) : isToday && todayIndicator === 'dot' ? (
                        <View
                          className={cn(
                            'size-1 rounded-full',
                            ink ? 'bg-primary-foreground' : 'bg-muted-foreground',
                          )}
                          testID={current && testID ? `${testID}-today-dot` : undefined}
                        />
                      ) : null}
                    </View>
                  </Pressable>
                );
              })}
            </View>
          ))}
        </View>
      </Animated.View>
    </Animated.View>
  );
}

/** The circle (or capsule, mid-flight) on the chosen day: solid, or tinted while dragging. */
function MovingHighlight({
  values,
  diameter,
  radius,
  tinted,
  testID,
}: {
  values: ReturnType<typeof useDayHighlight>;
  diameter: number;
  radius: number;
  tinted: boolean;
  testID?: string;
}) {
  const style = useDayHighlightStyle(values, diameter);
  return (
    <Animated.View
      pointerEvents="none"
      className={cn('absolute left-0 top-0', tinted ? 'bg-primary/40' : 'bg-primary')}
      style={[style, radius < diameter / 2 ? { borderRadius: radius } : undefined]}
      testID={testID}
    />
  );
}

/** One tinted bar per week row of a range, with rounded ends where the range starts and stops. */
function RangeBars({
  days,
  range,
  centre,
  cell,
  diameter,
  tinted,
  radius,
}: {
  days: readonly Date[];
  range: DateRange;
  centre: (at: number) => GridPoint;
  cell: number;
  diameter: number;
  tinted: boolean;
  radius: number;
}) {
  const start = range.start ? startOfDay(range.start) : undefined;
  const end = range.end ? startOfDay(range.end) : undefined;
  if (!start || !end) return null;
  const bars = [];
  for (let week = 0; week < ROWS; week += 1) {
    const cols = [];
    for (let col = 0; col < 7; col += 1) {
      const day = days[week * 7 + col];
      if (day && startOfDay(day) >= start && startOfDay(day) <= end) cols.push(col);
    }
    if (!cols.length) continue;
    const first = week * 7 + (cols[0] ?? 0);
    const last = week * 7 + (cols[cols.length - 1] ?? 0);
    const a = centre(first);
    const b = centre(last);
    const opensHere = isSameDay(days[first], start);
    const closesHere = isSameDay(days[last], end);
    const left = Math.min(a.x, b.x);
    const right = Math.max(a.x, b.x);
    // A bar running on into the next or previous row reaches the grid's edge.
    const rtl = I18nManager.isRTL;
    const startEdge = opensHere ? diameter / 2 : cell / 2;
    const endEdge = closesHere ? diameter / 2 : cell / 2;
    const leftPad = rtl ? endEdge : startEdge;
    const rightPad = rtl ? startEdge : endEdge;
    const roundLeft = rtl ? closesHere : opensHere;
    const roundRight = rtl ? opensHere : closesHere;
    bars.push(
      <View
        key={week}
        pointerEvents="none"
        className={tinted ? 'absolute bg-primary/15' : 'absolute bg-primary/20'}
        style={{
          left: left - leftPad,
          top: a.y - diameter / 2,
          width: right - left + leftPad + rightPad,
          height: diameter,
          borderTopLeftRadius: roundLeft ? radius : 0,
          borderBottomLeftRadius: roundLeft ? radius : 0,
          borderTopRightRadius: roundRight ? radius : 0,
          borderBottomRightRadius: roundRight ? radius : 0,
        }}
      />,
    );
  }
  return <>{bars}</>;
}

/** Accessibility text sizes: the month as a list of full-width day rows. */
function LargeList({
  index,
  selection,
  allowed,
  format,
  onPick,
  testID,
}: {
  index: number;
  selection: Selection;
  allowed: (date: Date) => boolean;
  format: (date: Date) => string;
  onPick: (date: Date) => void;
  testID?: string;
}) {
  const first = monthAt(index);
  const count = new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate();
  return (
    <View className="gap-1">
      {Array.from({ length: count }, (_, i) => {
        const date = new Date(first.getFullYear(), first.getMonth(), i + 1);
        const chosen =
          selection.mode === 'single'
            ? isSameDay(date, selection.day)
            : isSameDay(date, selection.start) || isSameDay(date, selection.end);
        return (
          <Pressable
            key={i}
            disabled={!allowed(date)}
            haptics={false}
            accessibilityRole="button"
            accessibilityState={{ selected: chosen, disabled: !allowed(date) }}
            onPress={() => onPick(date)}
            className={cn('min-h-11 items-start justify-center px-3', chosen && 'bg-primary')}
            testID={testID ? `${testID}-${dayKey(date)}` : undefined}
          >
            <Text className={chosen ? 'text-primary-foreground' : 'text-foreground'}>
              {format(date)}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

/** The chosen day or range, written out under the card; it rises in when it changes. */
function Caption({
  selection,
  displayRange,
  messages,
  formats,
  motion: override,
  testID,
}: {
  selection: Selection;
  displayRange?: DateRange;
  messages: CalendarMessages;
  formats: ReturnType<typeof calendarFormats>;
  motion?: MotionOverride;
  testID?: string;
}) {
  const morph = useMotion('morph', override);
  const range = selection.mode === 'range' ? selection : displayRange;
  let text = messages.noDate;
  let empty = true;
  if (selection.mode === 'single' && selection.day) {
    const full = formats.full(selection.day);
    text = messages.date ? messages.date(selection.day, full) : full;
    empty = false;
  } else if (range?.start && range.end) {
    const sameYear = range.start.getFullYear() === range.end.getFullYear();
    const from = sameYear ? formats.short(range.start) : formats.shortYear(range.start);
    text = messages.range(
      from,
      formats.shortYear(range.end),
      daysInclusive(range.start, range.end),
    );
    empty = false;
  } else if (range?.start) {
    text = messages.rangeStarted(formats.full(range.start));
    empty = false;
  }
  return (
    <View className="min-h-6 items-center" accessibilityLiveRegion="polite">
      <LayoutAnimationConfig skipEntering skipExiting>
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
          <Text
            className={cn(
              'text-center text-subheadline',
              empty ? 'text-muted-foreground' : 'font-medium text-foreground',
            )}
            testID={testID}
          >
            {text}
          </Text>
        </Animated.View>
      </LayoutAnimationConfig>
    </View>
  );
}
