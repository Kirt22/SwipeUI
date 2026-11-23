// swipeui:date-picker@2.0.2
import { useCallback, useEffect, useRef } from 'react';
import type { ComponentRef } from 'react';
import type { View } from 'react-native';
import { useControllableState } from '@/components/swipeui/hooks/use-controllable-state';
import { isDayAllowed, startOfDay } from '@/components/swipeui/lib/date-utils';
import { calendarFormats, CALENDAR_MESSAGES } from '@/components/swipeui/ui/calendar-format';
import type { DatePickerProps } from '@/components/swipeui/ui/date-picker';
/** Date value, guarded formatting, cancellable close timer and focus return. */
export function useDatePicker(props: DatePickerProps) {
  const [selected, setSelected] = useControllableState<Date | null>({
    value: props.value,
    defaultValue: props.defaultValue ?? null,
    onChange: props.onValueChange,
  });
  const [visible, setVisible] = useControllableState({
    value: props.open,
    defaultValue: props.defaultOpen ?? false,
    onChange: props.onOpenChange,
  });
  const triggerRef = useRef<ComponentRef<typeof View>>(null),
    timer = useRef<ReturnType<typeof setTimeout> | null>(null),
    previous = useRef(visible);
  const cancelTimer = useCallback(() => {
    if (timer.current !== null) clearTimeout(timer.current);
    timer.current = null;
  }, []);
  const close = useCallback(
    (open: boolean) => {
      cancelTimer();
      setVisible(open);
    },
    [cancelTimer, setVisible],
  );
  useEffect(() => {
    if (previous.current && !visible) triggerRef.current?.focus();
    previous.current = visible;
    if (!visible) cancelTimer();
  }, [cancelTimer, visible]);
  useEffect(() => cancelTimer, [cancelTimer]);
  const allowed = (date: Date) =>
    !props.disabled && isDayAllowed(date, props.minDate, props.maxDate, props.isDateDisabled);
  const pick = (date: Date) => {
    if (!allowed(date)) return;
    setSelected(startOfDay(date));
    cancelTimer();
    timer.current = setTimeout(() => setVisible(false), Math.max(0, props.closeDelay ?? 250));
  };
  const format = (date: Date) => {
    try {
      if (typeof props.format === 'function') return props.format(date);
      if (props.format) return new Intl.DateTimeFormat(props.locale, props.format).format(date);
    } catch {
      /* Use the guarded calendar fallback. */
    }
    return calendarFormats(props.locale, CALENDAR_MESSAGES).shortYear(date);
  };
  let initial = selected ?? new Date();
  if (props.minDate && startOfDay(initial) < startOfDay(props.minDate)) initial = props.minDate;
  if (props.maxDate && startOfDay(initial) > startOfDay(props.maxDate)) initial = props.maxDate;
  return { selected, setSelected, visible, close, pick, allowed, initial, format, triggerRef };
}
