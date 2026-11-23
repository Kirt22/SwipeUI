// swipeui:multi-select@2.0.3
import type { SelectionOption } from '@/components/swipeui/lib/selection-core';

/** Values in option order, whatever order they were picked in. */
export function inOptionOrder<T extends string>(
  options: readonly SelectionOption<T>[],
  values: readonly T[],
): T[] {
  return options.filter((option) => values.includes(option.value)).map((option) => option.value);
}

/**
 * Turns one value on or off. Returns the next values in option order, or `refused` when `max`
 * would be passed.
 */
export function toggleValue<T extends string>(
  options: readonly SelectionOption<T>[],
  values: readonly T[],
  value: T,
  on: boolean,
  max?: number,
): { next: T[]; refused: boolean } {
  if (on === values.includes(value)) return { next: [...values], refused: false };
  if (on && max !== undefined && values.length >= max) return { next: [...values], refused: true };
  const next = on ? [...values, value] : values.filter((entry) => entry !== value);
  return { next: inOptionOrder(options, next), refused: false };
}

/** Select all: every enabled option, up to `max`, keeping disabled ones as they were. */
export function selectAll<T extends string>(
  options: readonly SelectionOption<T>[],
  values: readonly T[],
  max?: number,
): { next: T[]; limited: boolean } {
  const next = [...values];
  let limited = false;
  for (const option of options) {
    if (option.disabled || next.includes(option.value)) continue;
    if (max !== undefined && next.length >= max) {
      limited = true;
      break;
    }
    next.push(option.value);
  }
  return { next: inOptionOrder(options, next), limited };
}

/** Clear: every enabled option off; disabled ones keep their state. */
export function clearAll<T extends string>(
  options: readonly SelectionOption<T>[],
  values: readonly T[],
): T[] {
  return values.filter((value) => options.find((option) => option.value === value)?.disabled);
}

/** Chosen options first (in option order), then the rest: the order a list opens in with `selectedFirst`. */
export function chosenFirst<T extends string>(
  options: readonly SelectionOption<T>[],
  values: readonly T[],
): SelectionOption<T>[] {
  return [
    ...options.filter((option) => values.includes(option.value)),
    ...options.filter((option) => !values.includes(option.value)),
  ];
}

/** How the field sums up the chosen options: chips (and "+N"), or how many are hidden past `maxChips`. */
export function summarize<T extends string>(
  options: readonly SelectionOption<T>[],
  values: readonly T[],
  maxChips: number,
): { shown: SelectionOption<T>[]; more: number } {
  const chosen = options.filter((option) => values.includes(option.value));
  const limit = Math.max(0, maxChips);
  return { shown: chosen.slice(0, limit), more: Math.max(0, chosen.length - limit) };
}
