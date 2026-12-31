// swipeui:icon-effect@1.0.0
/**
 * The numbers icon effects move by: progress, easing, keyframes, physics, colour and the matrix of
 * a moving part. Every function is a pure worklet: no clock, no state and no randomness but
 * `random(seed)`. Times are shares of a clip, 0 to 1. Lengths are icon units: the icon is 24 by 24.
 */
import { ICON_WHITE } from '@/components/swipeui/effects/icon-effect-palette';
import type { Hex } from '@/components/swipeui/effects/icon-effect-palette';

/** A place, `[x, y]`, in icon units. */
export type Point = readonly [x: number, y: number];

/** Takes and gives 0 to 1. */
export type Ease = (t: number) => number;

/** One keyframe. The ease belongs to the stretch that arrives at it: sine, in and out, by default. */
export type Key = readonly [at: number, value: number, ease?: Ease];

/** How a spring swings: `freq` swings per unit of t, and `damp`, how fast they die away. */
export type Swing = {
  /** Swings per unit of t. @default 3 */
  freq?: number;
  /** At t = 1 / damp the swing is a third of its size. @default 6 */
  damp?: number;
};

/** A part's transform: x becomes a·x + c·y + tx, and y becomes b·x + d·y + ty. */
export type IconMatrix = readonly [
  a: number,
  b: number,
  c: number,
  d: number,
  tx: number,
  ty: number,
];

// ---- Progress ------------------------------------------------------------------------------------

/** Keeps a number between two others. */
export function clamp(value: number, low = 0, high = 1): number {
  'worklet';
  return Math.max(low, Math.min(high, value));
}

/** The number `t` of the way from `a` to `b`. */
export function lerp(a: number, b: number, t: number): number {
  'worklet';
  return a + (b - a) * t;
}

/** How far t is through a window: 0 before `a`, 1 after `b`. */
export function seg(t: number, a: number, b: number): number {
  'worklet';
  if (b <= a) return t >= b ? 1 : 0;
  return clamp((t - a) / (b - a));
}

/** Easing curves. `inBack` and `outBack` make one from an amount; 1.7 is the usual one. */
export const ease = {
  linear: (t: number) => {
    'worklet';
    return t;
  },
  in: (t: number) => {
    'worklet';
    return t * t * t;
  },
  out: (t: number) => {
    'worklet';
    return 1 - (1 - t) ** 3;
  },
  inOut: (t: number) => {
    'worklet';
    return t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2;
  },
  inQuad: (t: number) => {
    'worklet';
    return t * t;
  },
  outQuad: (t: number) => {
    'worklet';
    return 1 - (1 - t) * (1 - t);
  },
  inOutQuad: (t: number) => {
    'worklet';
    return t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2;
  },
  inQuint: (t: number) => {
    'worklet';
    return t ** 5;
  },
  outQuint: (t: number) => {
    'worklet';
    return 1 - (1 - t) ** 5;
  },
  inOutQuint: (t: number) => {
    'worklet';
    return t < 0.5 ? 16 * t ** 5 : 1 - (-2 * t + 2) ** 5 / 2;
  },
  inExpo: (t: number) => {
    'worklet';
    return t <= 0 ? 0 : (2 ** (10 * t) - 1) / 1023;
  },
  outExpo: (t: number) => {
    'worklet';
    return t >= 1 ? 1 : (1 - 2 ** (-10 * t)) * (1024 / 1023);
  },
  sine: (t: number) => {
    'worklet';
    return 0.5 - Math.cos(Math.PI * t) / 2;
  },
  /** Stays, then switches at the very end: a hold in `keys`. */
  hold: (t: number) => {
    'worklet';
    return t >= 1 ? 1 : 0;
  },
  /** Pulls back first, then goes. */
  inBack: (amount = 1.7): Ease => {
    'worklet';
    return (t: number) => {
      'worklet';
      return (amount + 1) * t * t * t - amount * t * t;
    };
  },
  /** Goes past, then comes back. */
  outBack: (amount = 1.7): Ease => {
    'worklet';
    return (t: number) => {
      'worklet';
      return 1 + (amount + 1) * (t - 1) ** 3 + amount * (t - 1) ** 2;
    };
  },
} as const;

/** The value of a list of keyframes at t. It holds before the first key and after the last. */
export function keys(t: number, list: readonly Key[]): number {
  'worklet';
  let from = list[0];
  if (!from) return 0;
  for (const to of list) {
    if (t <= to[0]) {
      const curve = to[2] ?? ease.sine;
      return to === from ? to[1] : lerp(from[1], to[1], curve(seg(t, from[0], to[0])));
    }
    from = to;
  }
  return from[1];
}

/** `t` in n steps: 0, 1/n, … 1. */
export function steps(t: number, n: number): number {
  'worklet';
  return Math.min(1, Math.floor(t * n + 1e-9) / n);
}

// ---- Physics -------------------------------------------------------------------------------------

/** An underdamped step from 0 to 1, starting at rest. */
export function spring(t: number, { freq = 3, damp = 6 }: Swing = {}): number {
  'worklet';
  if (t <= 0) return 0;
  const w = 2 * Math.PI * freq;
  return 1 - Math.exp(-damp * t) * (Math.cos(w * t) + (damp / w) * Math.sin(w * t));
}

/** A swing that dies away from 1 to 0. Multiply it by the size of the knock. */
export function ringDown(t: number, { freq = 3, damp = 6 }: Swing = {}): number {
  'worklet';
  if (t <= 0) return 1;
  return Math.exp(-damp * t) * Math.cos(2 * Math.PI * freq * t);
}

/** The same swing starting from 0 and knocked upward: what follows a hit. */
export function knock(t: number, { freq = 3, damp = 6 }: Swing = {}): number {
  'worklet';
  if (t <= 0) return 0;
  return Math.exp(-damp * t) * Math.sin(2 * Math.PI * freq * t);
}

/** A smooth bump: 0 at `a`, 1 halfway, 0 at `b`. */
export function bump(t: number, a: number, b: number): number {
  'worklet';
  return Math.sin(Math.PI * seg(t, a, b)) ** 2;
}

/** A bell curve of `width` round 0. */
export function bell(distance: number, width: number): number {
  'worklet';
  return Math.exp(-(distance * distance) / (2 * width * width));
}

/** 1 at 0, falling to exactly 0 at 1. A ring-down multiplied by it really ends at rest. */
export function fade(t: number): number {
  'worklet';
  return 1 - ease.inOutQuad(clamp(t));
}

/** A thrown arc from one place to another, `height` above the straight line at its middle. */
export function fly(from: Point, to: Point, height: number, t: number): [number, number] {
  'worklet';
  return [lerp(from[0], to[0], t), lerp(from[1], to[1], t) - 4 * height * t * (1 - t)];
}

/** Seeded chance: `const next = random(7)`, then every `next()` gives 0 to 1, always the same run. */
export function random(seed: number): () => number {
  'worklet';
  let state = (Math.floor(seed) * 2654435761 + 1831565813) >>> 0;
  // Not a worklet of its own: a worklet can't keep a changing `state` between calls.
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let z = state;
    z = Math.imul(z ^ (z >>> 15), z | 1);
    z ^= z + Math.imul(z ^ (z >>> 7), z | 61);
    return ((z ^ (z >>> 14)) >>> 0) / 4294967296;
  };
}

/** A number for path data: two decimals, no trailing zeros, never "-0". */
export function num(value: number): string {
  'worklet';
  const rounded = Math.round(value * 100) / 100;
  return String(rounded === 0 ? 0 : rounded);
}

// ---- Colour --------------------------------------------------------------------------------------

function channels(colour: Hex): [number, number, number] {
  'worklet';
  const n = parseInt(colour.slice(1), 16);
  return [n >> 16, (n >> 8) & 255, n & 255];
}

function toHex(r: number, g: number, b: number): Hex {
  'worklet';
  const pair = (v: number) =>
    Math.round(clamp(v, 0, 255))
      .toString(16)
      .padStart(2, '0');
  return `#${pair(r)}${pair(g)}${pair(b)}`;
}

/** Mixes two colours: 0 gives `a`, 1 gives `b`. */
export function mix(a: Hex, b: Hex, t: number): Hex {
  'worklet';
  const p = clamp(t);
  if (p === 0) return a;
  if (p === 1) return b;
  const from = channels(a);
  const to = channels(b);
  return toHex(lerp(from[0], to[0], p), lerp(from[1], to[1], p), lerp(from[2], to[2], p));
}

/** A colour's hue in degrees, and its saturation and lightness from 0 to 1. */
export function hsl(colour: Hex): [h: number, s: number, l: number] {
  'worklet';
  const [red, green, blue] = channels(colour);
  const r = red / 255;
  const g = green / 255;
  const b = blue / 255;
  const high = Math.max(r, g, b);
  const low = Math.min(r, g, b);
  const d = high - low;
  const l = (high + low) / 2;
  if (!d) return [0, 0, l];
  const h = high === r ? ((g - b) / d + 6) % 6 : high === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [h * 60, d / (1 - Math.abs(2 * l - 1)), l];
}

/** The colour of a hue in degrees, a saturation and a lightness. */
export function fromHsl(h: number, s: number, l: number): Hex {
  'worklet';
  const channel = (n: number) => {
    const k = (n + (((h % 360) + 360) % 360) / 30) % 12;
    return 255 * (l - s * Math.min(l, 1 - l) * Math.max(-1, Math.min(k - 3, 9 - k, 1)));
  };
  return toHex(channel(0), channel(8), channel(4));
}

/** Turns a hue towards another by at most `by` degrees, the short way round. */
function leanHue(h: number, to: number, by: number): number {
  'worklet';
  const d = ((((to - h) % 360) + 540) % 360) - 180;
  return h + clamp(d, -by, by);
}

/** The shades of one colour. */
export type Shades = {
  /** The lit side: brighter and a little warmer. */
  light: Hex;
  /** A faint tint, for details drawn inside a solid. */
  pale: Hex;
  /** The shaded side: darker and a little towards violet, so gold goes to amber and not to mud. */
  deep: Hex;
};

/** The lit side, the tint and the shaded side of a colour. */
export function shades(colour: Hex): Shades {
  'worklet';
  const [h, s, l] = hsl(colour);
  return {
    light: fromHsl(leanHue(h, 45, 7), Math.min(1, s * 1.04), l + (1 - l) * 0.34),
    pale: mix(colour, ICON_WHITE, 0.8),
    deep: fromHsl(leanHue(h, 265, 13), s, l * 0.76),
  };
}

// ---- Transforms ----------------------------------------------------------------------------------

/** How a part is turned and stretched about the art's own point (`px`, `py`). */
export type Placement = {
  /** Degrees, clockwise. @default 0 */
  rotate?: number;
  /** Width. @default 1 */
  sx?: number;
  /** Height. @default 1 */
  sy?: number;
  /** Degrees of lean: positive pushes the top to the right. @default 0 */
  skew?: number;
  /** Across, in the art: the point that is put at (x, y), and that it turns about. @default 0 */
  px?: number;
  /** Down, in the art: the point that is put at (x, y), and that it turns about. @default 0 */
  py?: number;
};

/** The matrix that puts the art's point (`px`, `py`) at (x, y), turned and stretched about it. */
export function place(
  x: number,
  y: number,
  { rotate = 0, sx = 1, sy = 1, skew = 0, px = 0, py = 0 }: Placement = {},
): IconMatrix {
  'worklet';
  const angle = (rotate * Math.PI) / 180;
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  const slant = -Math.tan((skew * Math.PI) / 180);
  const a = cos * sx;
  const b = sin * sx;
  const c = (cos * slant - sin) * sy;
  const d = (sin * slant + cos) * sy;
  return [a, b, c, d, x - a * px - c * py, y - b * px - d * py];
}

/** One transform inside another: the art is moved by `inner` first and then by `outer`. */
export function compose(outer: IconMatrix, inner: IconMatrix): IconMatrix {
  'worklet';
  const [a, b, c, d, tx, ty] = outer;
  return [
    a * inner[0] + c * inner[1],
    b * inner[0] + d * inner[1],
    a * inner[2] + c * inner[3],
    b * inner[2] + d * inner[3],
    a * inner[4] + c * inner[5] + tx,
    b * inner[4] + d * inner[5] + ty,
  ];
}

/** The width that keeps the volume at a height: `squash(0.8)` is 1.118. */
export function squash(sy: number): number {
  'worklet';
  return 1 / Math.sqrt(Math.max(0.05, sy));
}
