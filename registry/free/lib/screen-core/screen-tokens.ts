// swipeui:screen-core@1.2.0
import { useCSSVariable } from 'uniwind';

/** A colour token as a usable colour: `useColorToken('--color-primary')`, or transparent when unset. */
export function useColorToken(variable: string) {
  const value = useCSSVariable(variable);
  return typeof value === 'string' ? value : 'transparent';
}

/**
 * A radius role as a number, capped: `useRoleRadius('--radius-card', 14)` is 14 in a round preset
 * and the preset's own smaller radius in a square one, so fixed-size parts still follow the preset.
 */
export function useRoleRadius(variable: string, max: number) {
  const value = Number.parseFloat(String(useCSSVariable(variable) ?? ''));
  return Number.isFinite(value) ? Math.min(max, value) : max;
}

/**
 * The same colour with its alpha at zero, so a fade into it never turns grey (iOS blends towards
 * transparent black). Works for `#rgb` and `#rrggbb`; anything else fades to `transparent`.
 */
export function transparentOf(colour: string): string {
  const match = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(colour.trim());
  if (!match?.[1]) return 'transparent';
  const body =
    match[1].length === 3 ? [...match[1]].map((digit) => digit + digit).join('') : match[1];
  return `#${body}00`;
}
