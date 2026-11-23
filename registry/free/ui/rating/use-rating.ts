// swipeui:rating@2.0.1
/* eslint-disable react-hooks/refs -- Stable gesture dispatchers read current only when events fire. */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { I18nManager } from 'react-native';
import { Gesture } from 'react-native-gesture-handler';
import { scheduleOnRN } from 'react-native-worklets';
import { useControllableState } from '@/components/swipeui/hooks/use-controllable-state';
import { useSelectionHaptics } from '@/components/swipeui/lib/selection-core';
import { useMotionValue } from '@/components/swipeui/lib/use-motion-value';
import type { RatingProps } from '@/components/swipeui/ui/rating';
/** Rating detents, settled feedback and final scrub commits. */
export function useRating(props: RatingProps) {
  const { max = 5, step = 1, readOnly = false, disabled = false, onValueCommit } = props;
  const [raw, setValue] = useControllableState({
    value: props.value,
    defaultValue: props.defaultValue ?? 0,
    onChange: props.onValueChange,
  });
  const selected = Math.max(0, Math.min(max, Number.isFinite(raw) ? raw : 0));
  const [width, setWidth] = useState(0);
  const consumed = useRef(false),
    latest = useRef(selected),
    pending = useRef(false);
  const feedback = useSelectionHaptics(props.haptics);
  const settled = useCallback(() => {
    if (pending.current) feedback.select.selection();
    pending.current = false;
  }, [feedback]);
  const progress = useMotionValue(selected, 'select', props.motion, settled);
  const choose = useCallback(
    (next: number, commit = true) => {
      if (disabled || readOnly) return;
      const n = Math.max(0, Math.min(max, Math.round(next / step) * step));
      latest.current = n;
      if (n !== selected) {
        pending.current = commit;
        if (!commit) feedback.detent.selection();
        setValue(n);
      }
      if (commit) onValueCommit?.(n);
    },
    [disabled, readOnly, max, step, selected, setValue, feedback, onValueCommit],
  );
  const scrub = useCallback(
    (x: number) => {
      consumed.current = true;
      const fraction = Math.max(0, Math.min(1, x / Math.max(1, width)));
      choose(Math.ceil(((I18nManager.isRTL ? 1 - fraction : fraction) * max) / step) * step, false);
    },
    [choose, max, step, width],
  );
  const finish = useCallback(() => {
    onValueCommit?.(latest.current);
  }, [onValueCommit]);
  const callbacks = useRef({ scrub, finish });
  useEffect(() => {
    callbacks.current = { scrub, finish };
  }, [scrub, finish]);
  const move = useCallback((x: number) => callbacks.current.scrub(x), []),
    end = useCallback(() => callbacks.current.finish(), []);
  const gesture = useMemo(
    () =>
      Gesture.Pan()
        .enabled(props.scrub !== false && !readOnly && !disabled)
        .minDistance(6)
        .failOffsetY([-16, 16])
        .withTestId(props.testID ? `${props.testID}-scrub` : 'rating-scrub')
        .onStart((e) => scheduleOnRN(move, e.x))
        .onUpdate((e) => scheduleOnRN(move, e.x))
        .onEnd((_e, success) => {
          if (success) scheduleOnRN(end);
        }),
    [disabled, end, move, props.scrub, props.testID, readOnly],
  );
  return {
    selected,
    progress,
    setWidth,
    gesture,
    choose,
    reset: () => {
      consumed.current = false;
    },
    press: (next: number) => {
      if (!consumed.current)
        choose((props.allowClear ?? props.clearable ?? true) && next === selected ? 0 : next);
    },
    key: (key: string) => {
      if (key === 'ArrowRight' || key === 'ArrowUp') choose(selected + step);
      else if (key === 'ArrowLeft' || key === 'ArrowDown') choose(selected - step);
      else if (key === 'Home' || key === 'Delete' || key === 'Backspace') choose(0);
      else if (key === 'End') choose(max);
      else if (/^[0-9]$/.test(key)) choose(Number(key));
      else return false;
      return true;
    },
  };
}
