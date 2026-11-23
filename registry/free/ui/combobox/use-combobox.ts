// swipeui:combobox@2.0.0
import { useEffect, useRef, useState } from 'react';
import { Keyboard } from 'react-native';
import type { SelectionOption } from '@/components/swipeui/lib/selection-core';

/** The group key recent picks are shown under on an empty query. */
export const RECENT_GROUP = '__recent__';
/** The value of the "Create “…”" row. Never a real option's value. */
export const CREATE_VALUE = '__create__';

/** A filter: the options that match a query, best first. `false` shows them as given (server results). */
export type ComboboxFilter<T extends string> =
  | ((query: string, options: readonly SelectionOption<T>[]) => readonly SelectionOption<T>[])
  | false;

/**
 * The rows to show: on an empty query, recent picks first (under "Recent") and then everything
 * else; otherwise the filtered matches, plus a "Create “query”" row when `create` is on and nothing
 * matches the query exactly.
 */
export function comboboxRows<T extends string>({
  options,
  query,
  filter,
  recent,
  createLabel,
}: {
  options: readonly SelectionOption<T>[];
  query: string;
  filter: ComboboxFilter<T>;
  recent: readonly T[];
  createLabel?: (query: string) => string;
}): SelectionOption<T>[] {
  const trimmed = query.trim();
  if (!trimmed) {
    const recents = recent
      .map((value) => options.find((option) => option.value === value))
      .filter((option): option is SelectionOption<T> => Boolean(option))
      .map((option) => ({ ...option, group: RECENT_GROUP }));
    const rest = options.filter((option) => !recent.includes(option.value));
    return [...recents, ...rest];
  }
  const matched = filter ? [...filter(trimmed, options)] : [...options];
  const exact = options.some(
    (option) => option.label.toLocaleLowerCase() === trimmed.toLocaleLowerCase(),
  );
  if (createLabel && !exact)
    matched.push({ value: CREATE_VALUE as T, label: createLabel(trimmed), keywords: [trimmed] });
  return matched;
}

/** Adds a pick to the front of a recent list, without repeats, keeping `limit`. */
export function rememberPick<T>(recent: readonly T[], value: T, limit: number): T[] {
  return [value, ...recent.filter((entry) => entry !== value)].slice(0, Math.max(0, limit));
}

/** The latest value, `delay` milliseconds after it stops changing (content timing). */
export function useDebounced<V>(value: V, delay: number): V {
  const [settled, setSettled] = useState(value);
  useEffect(() => {
    if (delay <= 0) return;
    const timer = setTimeout(() => setSettled(value), delay);
    return () => clearTimeout(timer);
  }, [delay, value]);
  return delay <= 0 ? value : settled;
}

/** Calls `onSettle` with the debounced query, once per settled change (not on mount). */
export function useSettledQuery(
  query: string,
  delay: number,
  onSettle: ((query: string) => void) | undefined,
) {
  const settled = useDebounced(query, delay);
  const latest = useRef(onSettle);
  useEffect(() => {
    latest.current = onSettle;
  }, [onSettle]);
  const first = useRef(true);
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    latest.current?.(settled);
  }, [settled]);
  return settled;
}

/**
 * ★ Where the keyboard's top edge is in the window (from `keyboardDidShow`), or null while it's
 * hidden, so the results can stop above it.
 */
export function useKeyboardTop(): number | null {
  const [top, setTop] = useState<number | null>(null);
  useEffect(() => {
    const show = Keyboard.addListener('keyboardDidShow', (event) =>
      setTop(event.endCoordinates.screenY),
    );
    const hide = Keyboard.addListener('keyboardDidHide', () => setTop(null));
    return () => {
      show.remove();
      hide.remove();
    };
  }, []);
  return top;
}

/** The tallest the results may be: the room on the roomier side of the field, within `max`. */
export function resultsHeight(
  field: { y: number; height: number } | null,
  windowHeight: number,
  keyboardTop: number | null,
  max: number,
  min = 132,
): number {
  if (!field) return max;
  const bottom = (keyboardTop ?? windowHeight) - (field.y + field.height) - 16;
  const top = field.y - 56;
  return Math.max(min, Math.min(max, Math.max(bottom, top)));
}
