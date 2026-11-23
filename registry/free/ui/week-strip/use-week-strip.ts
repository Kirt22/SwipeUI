// swipeui:week-strip@2.0.1
import { useMemo, useRef, useState } from 'react';
import { AccessibilityInfo } from 'react-native';
import { useControllableState } from '@/components/swipeui/hooks/use-controllable-state';
import { addDays, isDayAllowed, isSameDay, startOfDay } from '@/components/swipeui/lib/date-utils';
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
  const start = addDays(selected, -((selected.getDay() - first + 7) % 7));
  const days = Array.from({ length: 7 }, (_, i) => addDays(start, i));
  const messages = useMemo(() => ({ ...CALENDAR_MESSAGES, ...props.messages }), [props.messages]);
  const formats = useMemo(() => calendarFormats(props.locale, messages), [messages, props.locale]);
  const allowed = (date: Date) =>
    !props.disabled && isDayAllowed(date, props.minDate, props.maxDate, props.isDateDisabled);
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
  const pager = useWeekGesture({
    index: pageIndex,
    width,
    onIndexChange: (next) => move((next - pageIndex) * 7),
    canShow: (next) => allowed(addDays(selected, (next - pageIndex) * 7)),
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
