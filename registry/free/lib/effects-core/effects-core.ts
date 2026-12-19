// swipeui:effects-core@1.0.0
/**
 * Shared pieces for SwipeUI's effects: a seeded random source, so every render of a seed draws
 * the same picture, theme tones for particles, and the drag physics pieces fly by.
 */

/** A seeded stream of numbers in [0, 1). The same seed always gives the same stream. */
export type Random = {
  /** The next number in [0, 1). */
  next: () => number;
  /** A number in [min, max). */
  range: (min: number, max: number) => number;
  /** A whole number from min to max, both included. */
  int: (min: number, max: number) => number;
  /** One entry of a non-empty list. */
  pick: <T>(items: readonly T[]) => T;
  /** A number in [-1, 1] that gathers near 0, for spreads that thin out at their edges. */
  spread: () => number;
};

/** A small, fast seeded generator (mulberry32). Any finite seed works; fractions are floored. */
export function createRandom(seed: number): Random {
  let state = Math.floor(Number.isFinite(seed) ? seed : 0) >>> 0;
  const next = () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let value = state;
    value = Math.imul(value ^ (value >>> 15), value | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
  return {
    next,
    range: (min, max) => min + (max - min) * next(),
    int: (min, max) => min + Math.floor(next() * (max - min + 1)),
    pick: (items) => {
      if (items.length === 0) throw new RangeError('pick needs at least one item.');
      return items[Math.floor(next() * items.length)] as (typeof items)[number];
    },
    spread: () => (next() + next() + next() - 1.5) / 1.5,
  };
}

/** Builds `count` specs from one seeded stream: the same seed and count give the same list. */
export function seededSpecs<T>(
  count: number,
  seed: number,
  build: (random: Random, index: number) => T,
): T[] {
  const random = createRandom(seed);
  return Array.from({ length: Math.max(0, Math.floor(count)) }, (_, index) => build(random, index));
}

/** A theme colour an effect can draw with. Each one follows the active preset and scheme. */
export type EffectTone =
  | 'primary'
  | 'success'
  | 'info'
  | 'warning'
  | 'destructive'
  | 'foreground'
  | 'chart-1'
  | 'chart-2'
  | 'chart-3'
  | 'chart-4'
  | 'chart-5';

/** Every tone, in a stable order. */
export const EFFECT_TONES: readonly EffectTone[] = [
  'primary',
  'success',
  'info',
  'warning',
  'destructive',
  'foreground',
  'chart-1',
  'chart-2',
  'chart-3',
  'chart-4',
  'chart-5',
];

/**
 * The tones a celebration uses by default: the theme's five chart hues, which every preset tunes
 * to sit together on its own background.
 */
export const CELEBRATION_TONES: readonly EffectTone[] = [
  'chart-1',
  'chart-2',
  'chart-3',
  'chart-4',
  'chart-5',
];

/** Each tone's fill class, written out in full so the style compiler finds every one. */
export const EFFECT_TONE_CLASS: Record<EffectTone, string> = {
  primary: 'bg-primary',
  success: 'bg-success',
  info: 'bg-info',
  warning: 'bg-warning',
  destructive: 'bg-destructive',
  foreground: 'bg-foreground',
  'chart-1': 'bg-chart-1',
  'chart-2': 'bg-chart-2',
  'chart-3': 'bg-chart-3',
  'chart-4': 'bg-chart-4',
  'chart-5': 'bg-chart-5',
};

/** Each tone's CSS variable, for effects that paint SVG and read colours with `useCSSVariable`. */
export const EFFECT_TONE_VARIABLE: Record<EffectTone, string> = {
  primary: '--color-primary',
  success: '--color-success',
  info: '--color-info',
  warning: '--color-warning',
  destructive: '--color-destructive',
  foreground: '--color-foreground',
  'chart-1': '--color-chart-1',
  'chart-2': '--color-chart-2',
  'chart-3': '--color-chart-3',
  'chart-4': '--color-chart-4',
  'chart-5': '--color-chart-5',
};

/** Throws unless every tone is known; an empty list falls back to `fallback`. */
export function resolveTones(
  tones: readonly EffectTone[] | undefined,
  fallback: readonly EffectTone[],
): readonly EffectTone[] {
  if (!tones || tones.length === 0) return fallback;
  for (const tone of tones)
    if (!Object.hasOwn(EFFECT_TONE_CLASS, tone))
      throw new RangeError(`Unknown effect tone "${tone}".`);
  return tones;
}

/**
 * Distance travelled after `t` seconds by something launched at `launch` points a second that
 * drag pulls towards a steady `terminal` speed, `drag` being how quickly (per second). Paper
 * flies out fast, slows within a moment and then drifts at its terminal speed.
 */
export function draggedTravel(launch: number, terminal: number, drag: number, t: number) {
  'worklet';
  if (t <= 0) return 0;
  if (drag <= 0) return launch * t;
  return terminal * t + ((launch - terminal) * (1 - Math.exp(-drag * t))) / drag;
}

/** 0 before `start`, 1 after `end`, eased in between. */
export function smoothStep(start: number, end: number, value: number) {
  'worklet';
  if (end <= start) return value < start ? 0 : 1;
  const t = Math.min(1, Math.max(0, (value - start) / (end - start)));
  return t * t * (3 - 2 * t);
}
