// swipeui:time-picker@2.0.4
import { useCallback, useEffect, useMemo, useRef } from 'react';
import type { ComponentRef } from 'react';
import type { View } from 'react-native';
import { useControllableState } from '@/components/swipeui/hooks/use-controllable-state';
import type { TimePickerProps, TimeValue } from '@/components/swipeui/ui/time-picker';
/** Canonical wall-clock storage, without date or timezone conversion. */
export function timeMinutes(value: string | TimeValue) {
  if (typeof value === 'string') {
    if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(value))
      throw new RangeError('Use HH:mm wall-clock time.');
    const [h = '0', m = '0'] = value.split(':');
    return Number(h) * 60 + Number(m);
  }
  if (
    !Number.isInteger(value.hour) ||
    value.hour < 0 ||
    value.hour > 23 ||
    !Number.isInteger(value.minute) ||
    value.minute < 0 ||
    value.minute > 59
  )
    throw new RangeError('Invalid wall-clock time.');
  return value.hour * 60 + value.minute;
}
export function timeKey(minutes: number) {
  return `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`;
}
/** Locale cycle detection avoids formatToParts, missing in some Hermes builds. */
export function timeHour12(locale?: string) {
  try {
    return new Intl.DateTimeFormat(locale, { hour: 'numeric' }).resolvedOptions().hour12 ?? true;
  } catch {
    return true;
  }
}
export function formatTime(minutes: number, locale: string | undefined, h12: boolean) {
  try {
    return new Intl.DateTimeFormat(locale, {
      hour: 'numeric',
      minute: '2-digit',
      hour12: h12,
    }).format(new Date(2000, 0, 1, Math.floor(minutes / 60), minutes % 60));
  } catch {
    return `${h12 ? Math.floor(minutes / 60) % 12 || 12 : String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}${h12 ? (minutes < 720 ? ' AM' : ' PM') : ''}`;
  }
}
/** Picker state and accepted bounded minute detents. */
export function useTimePicker<T extends string | TimeValue>(props: TimePickerProps<T>) {
  const [value, setValue] = useControllableState<T | null>({
    value: props.value,
    defaultValue: props.defaultValue ?? null,
    onChange: props.onValueChange,
  });
  const [open, setOpen] = useControllableState({
    value: props.open,
    defaultValue: props.defaultOpen ?? false,
    onChange: props.onOpenChange,
  });
  const step = props.minuteStep ?? props.minuteInterval ?? 15;
  if (!Number.isInteger(step) || step <= 0 || 60 % step !== 0)
    throw new RangeError('minuteStep must divide 60.');
  const min = props.minTime ? timeMinutes(props.minTime) : 0,
    max = props.maxTime ? timeMinutes(props.maxTime) : 1439;
  if (min > max) throw new RangeError('minTime must be before maxTime.');
  const selected = value === null ? null : timeMinutes(value);
  const values = useMemo(
    () =>
      Array.from({ length: 1440 / step }, (_, i) => i * step).filter((n) => n >= min && n <= max),
    [max, min, step],
  );
  const hour12 =
    props.hourCycle === 'h12'
      ? true
      : props.hourCycle === 'h23'
        ? false
        : props.is24Hour !== undefined
          ? !props.is24Hour
          : timeHour12(props.locale);
  const triggerRef = useRef<ComponentRef<typeof View>>(null),
    previous = useRef(open);
  useEffect(() => {
    if (previous.current && !open) triggerRef.current?.focus();
    previous.current = open;
  }, [open]);
  const accept = useCallback(
    (minutes: number) => {
      if (props.disabled || minutes < min || minutes > max) return;
      const legacy = typeof (value ?? props.defaultValue) === 'object';
      setValue(
        (legacy ? { hour: Math.floor(minutes / 60), minute: minutes % 60 } : timeKey(minutes)) as T,
      );
      setOpen(false);
    },
    [max, min, props.defaultValue, props.disabled, setOpen, setValue, value],
  );
  return {
    value,
    selected,
    open,
    setOpen,
    step,
    min,
    max,
    values,
    hour12,
    triggerRef,
    accept,
    clear: () => setValue(null),
    format: (n: number) => formatTime(n, props.locale, hour12),
  };
}
