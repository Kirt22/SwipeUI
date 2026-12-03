// swipeui:screen-core@1.1.0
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
