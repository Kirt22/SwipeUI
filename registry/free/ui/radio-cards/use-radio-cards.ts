// swipeui:radio-cards@2.2.0
import { useCallback, useRef, useState } from 'react';
import type { ComponentRef } from 'react';
import { I18nManager } from 'react-native';
import type { View } from 'react-native';
import { useControllableState } from '@/components/swipeui/hooks/use-controllable-state';
import {
  keyOf,
  useItemFrames,
  useRovingKeys,
  useSelectionHaptics,
  useSelectionHighlight,
  useTypeahead,
} from '@/components/swipeui/lib/selection-core';
import type { RadioCardsProps } from '@/components/swipeui/ui/radio-cards';
/** Responsive card columns without squeezing their labels. */
export const radioCardColumns = (width: number, minimum: number) =>
  Math.max(1, Math.floor((width + 12) / (Math.max(44, minimum) + 12)));
/** Pick only the card whose centre is nearest after momentum ends. */
export function settledCard(
  offset: number,
  viewport: number,
  frames: readonly ({ x: number; width: number } | undefined)[],
) {
  let index = -1;
  let distance = Infinity;
  frames.forEach((frame, i) => {
    if (!frame) return;
    const delta = Math.abs(frame.x + frame.width / 2 - (offset + viewport / 2));
    if (delta < distance) {
      index = i;
      distance = delta;
    }
  });
  return index;
}
/** Card state, measured ring, keyboard navigation and settle-only carousel selection. */
export function useRadioCards<T extends string>(props: RadioCardsProps<T>) {
  const {
    options,
    value,
    defaultValue = null,
    onValueChange,
    disabled = false,
    haptics,
    motion,
    highlight = 'glide',
  } = props;
  const [selected, setSelected] = useControllableState<T | null>({
    value,
    defaultValue,
    onChange: onValueChange,
  });
  const [width, setWidth] = useState(0);
  const index = options.findIndex((option) => option.value === selected);
  const { frames, onItemLayout } = useItemFrames(options.length);
  const { values } = useSelectionHighlight({ frames, index, mode: highlight, motion });
  const feedback = useSelectionHaptics(haptics);
  const refs = useRef(new Map<number, ComponentRef<typeof View>>());
  const isDisabled = useCallback(
    (i: number) => disabled || !options[i] || Boolean(options[i]?.disabled),
    [disabled, options],
  );
  const pick = useCallback(
    (i: number, settle = false) => {
      const option = options[i];
      if (!option || isDisabled(i) || option.value === selected) return;
      setSelected(option.value);
      (settle ? feedback.detent : feedback.select).selection();
    },
    [feedback, isDisabled, options, selected, setSelected],
  );
  const focus = useCallback(
    (i: number) => {
      pick(i);
      refs.current.get(i)?.focus();
    },
    [pick],
  );
  const keys = useRovingKeys({
    count: options.length,
    active: isDisabled(index) ? options.findIndex((_, i) => !isDisabled(i)) : index,
    onActiveChange: focus,
    onSelect: pick,
    orientation: 'both',
    isDisabled,
  });
  const letters = useTypeahead({
    labels: options.map((option) => option.label),
    active: index,
    onMatch: focus,
    isDisabled,
    enabled: props.typeahead ?? true,
  });
  return {
    selected,
    width,
    setWidth,
    frames,
    onItemLayout,
    values,
    refs,
    keys,
    pick,
    onKeyDown: (event: Parameters<typeof keys.onKeyDown>[0]) => {
      if (keys.handleKey(keyOf(event))) event.preventDefault?.();
      else letters.onKeyDown(event);
    },
    settle: (x: number) => {
      const measured = frames.filter((frame): frame is NonNullable<typeof frame> => Boolean(frame));
      const gutter = measured.length ? Math.min(...measured.map((frame) => frame.x)) : 0;
      const extent = measured.length
        ? Math.max(...measured.map((frame) => frame.x + frame.width)) + gutter
        : width;
      pick(
        settledCard(I18nManager.isRTL ? Math.max(0, extent - width - x) : x, width, frames),
        true,
      );
    },
  };
}
