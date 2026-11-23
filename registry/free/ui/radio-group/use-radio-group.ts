// swipeui:radio-group@2.0.0
import { useCallback, useEffect, useRef } from 'react';
import type { ComponentRef } from 'react';
import type { View } from 'react-native';
import { useControllableState } from '@/components/swipeui/hooks/use-controllable-state';
import {
  useItemFrames,
  useSelectionHighlight,
  useSelectionHaptics,
  useRovingKeys,
  useTypeahead,
  usePressDragRelease,
  keyOf,
} from '@/components/swipeui/lib/selection-core';
import type { RadioGroupProps } from '@/components/swipeui/ui/radio-group';

/** Measured radio selection; native holds resolve through selection-core's native recognizer. */
export function useRadioGroup<T extends string>({
  options,
  value,
  defaultValue = null,
  onValueChange,
  disabled = false,
  haptics,
  motion,
  highlight = 'glide',
  slideToPick = true,
  holdDelay = 350,
  typeahead = true,
  orientation = 'vertical',
  testID,
}: RadioGroupProps<T>) {
  const [selected, setSelected] = useControllableState<T | null>({
    value,
    defaultValue,
    onChange: onValueChange,
  });
  const feedback = useSelectionHaptics(haptics);
  const index = options.findIndex((option) => option.value === selected);
  const { frames, onItemLayout } = useItemFrames(options.length);
  const { values, setDragging } = useSelectionHighlight({ frames, index, mode: highlight, motion });
  const rows = useRef(new Map<number, ComponentRef<typeof View>>());
  const isDisabled = useCallback(
    (i: number) => disabled || !options[i] || Boolean(options[i]?.disabled),
    [disabled, options],
  );
  const pick = useCallback(
    (i: number) => {
      const option = options[i];
      if (!option || isDisabled(i) || option.value === selected) return;
      setSelected(option.value);
      feedback.select.selection();
    },
    [feedback, isDisabled, options, selected, setSelected],
  );
  const focus = useCallback(
    (i: number) => {
      pick(i);
      rows.current.get(i)?.focus();
    },
    [pick],
  );
  const keys = useRovingKeys({
    count: options.length,
    active: isDisabled(index) ? options.findIndex((_, i) => !isDisabled(i)) : index,
    onActiveChange: focus,
    onSelect: pick,
    isDisabled,
    orientation: orientation === 'horizontal' ? 'both' : 'vertical',
  });
  const letters = useTypeahead({
    labels: options.map((option) => option.label),
    active: index,
    onMatch: focus,
    isDisabled,
    enabled: typeahead,
  });
  const hold = usePressDragRelease({
    enabled: slideToPick && !disabled,
    delay: holdDelay,
    coordinates: 'local',
    onOpen: (i) => {
      setDragging(true);
      pick(i);
    },
    onHover: pick,
    onPick: (i) => {
      pick(i);
      setDragging(false);
    },
    onCancel: () => setDragging(false),
    testID,
  });
  const { setFrames } = hold;
  useEffect(() => {
    setFrames(
      frames.flatMap((frame, i) =>
        frame ? [{ ...frame, index: i, disabled: isDisabled(i) }] : [],
      ),
    );
  }, [frames, isDisabled, setFrames]);
  return {
    selected,
    values,
    onItemLayout,
    rows,
    keys,
    hold,
    pick,
    onKeyDown: (event: Parameters<typeof keys.onKeyDown>[0]) => {
      if (!keys.handleKey(keyOf(event))) letters.onKeyDown(event);
      else event.preventDefault?.();
    },
  };
}
