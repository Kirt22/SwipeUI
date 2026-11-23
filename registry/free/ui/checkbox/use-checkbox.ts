// swipeui:checkbox@2.0.1
import { useCallback, useEffect, useRef, useState } from 'react';
import { AccessibilityInfo } from 'react-native';
import type { SelectionHapticsApi } from '@/components/swipeui/lib/selection-core';

/** A group parent's state: every enabled child on, some, or none. */
export type ParentState = 'checked' | 'mixed' | 'unchecked';

/** The parent row's state from the chosen values among the enabled options. */
export function parentState<T>(enabled: readonly T[], value: readonly T[]): ParentState {
  const on = enabled.filter((item) => value.includes(item)).length;
  if (enabled.length > 0 && on === enabled.length) return 'checked';
  return on > 0 ? 'mixed' : 'unchecked';
}

/**
 * What pressing the parent does: when every enabled child is on, it turns them all off; otherwise
 * it turns them on, up to `max` (disabled children keep their state). `limited` says whether
 * `max` held some back.
 */
export function toggleAll<T>(
  enabled: readonly T[],
  value: readonly T[],
  max?: number,
): { next: T[]; limited: boolean } {
  const kept = value.filter((item) => !enabled.includes(item));
  if (parentState(enabled, value) === 'checked') return { next: kept, limited: false };
  const next = [...value];
  let limited = false;
  for (const item of enabled) {
    if (next.includes(item)) continue;
    if (max !== undefined && next.length >= max) {
      limited = true;
      break;
    }
    next.push(item);
  }
  return { next, limited };
}

/**
 * The group's toggling rules, shared by taps, the parent row and ★ paint: one call per change,
 * `max` refusing extra picks with a limit haptic and one announcement per refusal run. Paint runs
 * read and write a ref, so several items painted before React renders all land.
 */
export function useCheckboxGroupValue<T>({
  value,
  setValue,
  max,
  feedback,
  limitMessage,
}: {
  value: readonly T[];
  setValue: (next: T[]) => void;
  max?: number;
  feedback: SelectionHapticsApi;
  limitMessage: string;
}) {
  const current = useRef<readonly T[]>(value);
  // Every render: a controlled parent that rejected a change has the last word.
  useEffect(() => {
    current.current = value;
  });
  const [refused, setRefused] = useState<{ item: T; count: number } | null>(null);
  const refusedOnce = useRef(false);
  const refuse = useCallback(
    (item: T) => {
      feedback.limit.notification('warning');
      setRefused((old) => ({ item, count: (old?.count ?? 0) + 1 }));
      if (!refusedOnce.current) AccessibilityInfo.announceForAccessibility(limitMessage);
      refusedOnce.current = true;
    },
    [feedback.limit, limitMessage],
  );
  const write = useCallback(
    (next: T[]) => {
      current.current = next;
      setValue(next);
    },
    [setValue],
  );
  /** Turn one item on or off; returns false when `max` refused it. */
  const set = useCallback(
    (item: T, on: boolean) => {
      const now = current.current;
      if (on === now.includes(item)) return true;
      if (on && max !== undefined && now.length >= max) {
        refuse(item);
        return false;
      }
      feedback.toggle.selection();
      write(on ? [...now, item] : now.filter((entry) => entry !== item));
      return true;
    },
    [feedback.toggle, max, refuse, write],
  );
  /** A tap: a fresh refusal can be announced again. */
  const toggle = useCallback(
    (item: T) => {
      refusedOnce.current = false;
      return set(item, !current.current.includes(item));
    },
    [set],
  );
  const startRun = useCallback(() => {
    refusedOnce.current = false;
  }, []);
  return { set, toggle, write, startRun, refused, current };
}
