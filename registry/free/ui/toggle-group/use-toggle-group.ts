// swipeui:toggle-group@1.0.1
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { ComponentRef } from 'react';
import type { View } from 'react-native';
import { useControllableState } from '@/components/swipeui/hooks/use-controllable-state';
import {
  keyOf,
  useItemFrames,
  usePaintSelect,
  useRovingKeys,
  useSelectionHighlight,
  useSelectionHaptics,
  useTypeahead,
} from '@/components/swipeui/lib/selection-core';
import type { ToggleGroupProps } from '@/components/swipeui/ui/toggle-group';
/** Measured choices and one-toggle-per-item held painting. */
export function useToggleGroup<T extends string>(props: ToggleGroupProps<T>) {
  const { options, type = 'single', allowEmpty = false, disabled = false } = props;
  const [value, setValue] = useControllableState<T | readonly T[] | undefined>({
    value: props.value,
    defaultValue:
      props.defaultValue ?? (type === 'multiple' ? [] : options.find((o) => !o.disabled)?.value),
    onChange: props.onValueChange,
  });
  const selected = useMemo(
    () =>
      Array.isArray(value) ? (value as readonly T[]) : value === undefined ? [] : [value as T],
    [value],
  );
  const accepted = useRef(selected);
  useEffect(() => {
    accepted.current = selected;
  }, [selected]);
  const [active, setActive] = useState(
    Math.max(
      0,
      options.findIndex((o) => selected.includes(o.value)),
    ),
  );
  const [hint, setHint] = useState<number | null>(null);
  const refs = useRef(new Map<number, ComponentRef<typeof View>>()),
    consumed = useRef(false);
  const feedback = useSelectionHaptics(props.haptics);
  const frames = useItemFrames(options.length);
  const index = options.findIndex((o) => selected.includes(o.value));
  const highlight = useSelectionHighlight({
    frames: frames.frames,
    index,
    mode: type === 'single' ? 'glide' : 'none',
    motion: props.motion,
  });
  const choose = useCallback(
    (i: number, mode?: 'select' | 'clear') => {
      const option = options[i];
      if (disabled || !option || option.disabled) return;
      const current = accepted.current;
      const on = current.includes(option.value);
      const next = mode ? mode === 'select' : !on;
      if (type === 'single') {
        if (!next && !allowEmpty) return;
        if (next && on) return;
        accepted.current = next ? [option.value] : [];
        setValue(next ? option.value : undefined);
      } else {
        if (next === on) return;
        const result = next
          ? [...current, option.value]
          : current.filter((v) => v !== option.value);
        accepted.current = result;
        setValue(result);
      }
      setActive(i);
      feedback.select.selection();
    },
    [allowEmpty, disabled, feedback, options, setValue, type],
  );
  const blocked = useMemo(() => options.map((o) => Boolean(o.disabled)), [options]);
  const paint = usePaintSelect({
    enabled: props.paintSelect !== false && !disabled,
    frames: frames.framesSV,
    blocked,
    isSelected: (i) => selected.includes(options[i]?.value as T),
    onPaint: (i, mode) => choose(i, type === 'single' ? 'select' : mode),
    onPaintStart: () => {
      consumed.current = true;
    },
    testID: props.testID,
  });
  const focus = useCallback(
    (i: number) => {
      setActive(i);
      refs.current.get(i)?.focus();
      if (type === 'single') choose(i, 'select');
    },
    [choose, type],
  );
  const keys = useRovingKeys({
    count: options.length,
    active,
    onActiveChange: focus,
    onSelect: (i) => choose(i),
    orientation: props.wrap ? 'both' : 'horizontal',
    isDisabled: (i) => disabled || Boolean(options[i]?.disabled),
  });
  const letters = useTypeahead({
    labels: options.map((o) => o.label),
    active,
    onMatch: focus,
    isDisabled: (i) => disabled || Boolean(options[i]?.disabled),
  });
  return {
    selected,
    frames,
    highlight,
    paint,
    keys,
    refs,
    hint,
    setHint,
    choose,
    reset: () => {
      consumed.current = false;
    },
    press: (i: number) => {
      if (!consumed.current) choose(i);
    },
    onKeyDown: (event: Parameters<typeof keys.onKeyDown>[0]) => {
      if (keys.handleKey(keyOf(event))) event.preventDefault?.();
      else letters.onKeyDown(event);
    },
  };
}
