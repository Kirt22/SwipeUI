// swipeui:week-strip@2.1.0
import { useMemo, useRef, useState } from 'react';
import { AccessibilityInfo } from 'react-native';
import type { AccessibilityActionEvent } from 'react-native';
import { useControllableState } from '@/components/swipeui/hooks/use-controllable-state';
import {
  addDays,
  dayKey,
  isDayAllowed,
  isSameDay,
  startOfDay,
} from '@/components/swipeui/lib/date-utils';
import {
  useItemFrames,
  useRovingKeys,
  useSelectionHighlight,
  useSelectionHaptics,
} from '@/components/swipeui/lib/selection-core';
import { CALENDAR_MESSAGES, calendarFormats, localeWeekStart } from '@/components/swipeui/ui/calendar-format';
import { useToday } from '@/components/swipeui/ui/use-calendar';
import { useWeekGesture } from '@/components/swipeui/ui/use-week-gesture';
import type { WeekStripProps } from '@/components/swipeui/ui/week-strip';
/** Local-day navigation shares the calendar's Monday-first and guarded formatting rules. */
export function useWeekStrip(props: WeekStripProps) {
  const [selected, setSelected] = useControllableState({
    value: props.value,
    defaultValue: props.defaultValue ?? new Date(),
    onChange: props.onValueChange,
  });
  const today = useToday(),
    first =
      props.weekStartsOn === 'locale'
        ? localeWeekStart(props.locale)
        : (props.weekStartsOn ?? props.firstDayOfWeek ?? 1);
  const weekOf = (date: Date) => addDays(date, -((date.getDay() - first + 7) % 7));
  // With `selectOnPage` off the strip browses: the week in view is its own state, and only a
  // new selected day in another week brings that week into view.
  const browse = props.selectOnPage === false;
  const [browsed, setBrowsed] = useState(() => weekOf(selected));
  const [shownFor, setShownFor] = useState(() => dayKey(selected));
  if (browse && dayKey(selected) !== shownFor) {
    setShownFor(dayKey(selected));
    if (!isSameDay(weekOf(selected), browsed)) setBrowsed(weekOf(selected));
  }
  const start = browse ? browsed : weekOf(selected);
  const days = Array.from({ length: 7 }, (_, i) => addDays(start, i));
  const messages = useMemo(() => ({ ...CALENDAR_MESSAGES, ...props.messages }), [props.messages]);
  const formats = useMemo(() => calendarFormats(props.locale, messages), [messages, props.locale]);
  const allowed = (date: Date) =>
    !props.disabled && isDayAllowed(date, props.minDate, props.maxDate, props.isDateDisabled);
  /** Whether the week `weeks` away can be shown: one of its days for a browsing strip. */
  const canPage = (weeks: number) =>
    browse
      ? Array.from({ length: 7 }, (_, i) => addDays(start, weeks * 7 + i)).some(allowed)
      : allowed(addDays(selected, weeks * 7));
  const feedback = useSelectionHaptics(props.haptics),
    refs = useRef(new Map<number, { focus: () => void }>());
  const pick = (date: Date) => {
    if (allowed(date) && !isSameDay(date, selected)) {
      setSelected(startOfDay(date));
      feedback.select.selection();
    }
  };
  const move = (delta: number) => {
    const next = addDays(selected, delta);
    if (!allowed(next)) return;
    pick(next);
    AccessibilityInfo.announceForAccessibility(formats.title(next));
  };
  const [width, setWidth] = useState(0);
  // UTC fields give a stable calendar-week index across DST and time-zone changes.
  const pageIndex = Math.floor(
    Date.UTC(start.getFullYear(), start.getMonth(), start.getDate()) / 604800000,
  );
  const browseTo = (weeks: number) => {
    const next = addDays(start, weeks * 7);
    setBrowsed(next);
    props.onWeekChange?.(next);
    AccessibilityInfo.announceForAccessibility(formats.title(next));
  };
  const pager = useWeekGesture({
    index: pageIndex,
    width,
    onIndexChange: (next) => (browse ? browseTo(next - pageIndex) : move((next - pageIndex) * 7)),
    canShow: (next) => canPage(next - pageIndex),
    disabled: props.disabled,
    motion: props.motion,
    testID: props.testID,
  });
  const frames = useItemFrames(7);
  const index = days.findIndex((date) => isSameDay(date, selected));
  const highlight = useSelectionHighlight({ frames: frames.frames, index, motion: props.motion });
  const focus = (i: number) => {
    const date = addDays(start, i);
    if (allowed(date)) setSelected(date);
    refs.current.get(i)?.focus();
  };
  const keys = useRovingKeys({
    count: 7,
    active: index,
    onActiveChange: focus,
    onSelect: (i) => pick(days[i] ?? selected),
    orientation: 'horizontal',
    isDisabled: (i) => !allowed(days[i] ?? selected),
  });
  return {
    selected,
    today,
    start,
    days,
    index,
    formats,
    messages,
    allowed,
    pick,
    move: (days: number) => pager.go(days / 7),
    canPage,
    browse,
    /** Each day's week paging for screen readers, when the header's buttons are hidden. */
    weekActions: {
      accessibilityActions: [
        { name: 'previousWeek', label: 'Previous week' },
        { name: 'nextWeek', label: 'Next week' },
      ],
      onAccessibilityAction: (event: AccessibilityActionEvent) => {
        if (event.nativeEvent.actionName === 'previousWeek') pager.go(-1);
        if (event.nativeEvent.actionName === 'nextWeek') pager.go(1);
      },
    },
    gesture: pager.gesture,
    pager,
    pageIndex,
    width,
    setWidth,
    frames,
    highlight,
    keys,
    refs,
    todayVisible: days.some((date) => isSameDay(date, today)),
  };
}
