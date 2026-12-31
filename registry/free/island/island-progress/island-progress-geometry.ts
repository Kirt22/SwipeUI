// swipeui:island-progress@1.0.0
import {
  clamp,
  islandDash,
  mix,
  ramp,
  round2,
  smoothstep,
} from '@/components/swipeui/lib/island-shape';

/**
 * What Island progress looks like at every moment, as pure functions. Units are points, or the units of
 * the 24 by 24 box an icon is drawn in. Each one that a frame needs is a worklet.
 */

export const ISLAND_PROGRESS = {
  /** The room beside the island, each side. */
  side: 48,
  /** The icon and the ring, and both where the status bar stays. */
  icon: 19,
  ring: 22,
  ringWidth: 2.8,
  slim: { icon: 14, ring: 15, ringWidth: 2.4, air: 0.5 },
  /** How much of the line is drawn while nobody knows how far the work is. */
  arc: 0.25,
  /** The room a word keeps free of its side's ends, both together. */
  air: 4,
  /** The swell when it is done, and the shake when it fails: how far, and how many times. */
  gulp: 0.7,
  shake: { points: 4, times: 2 },
  /** How much further the work has to be before the icon nods again. */
  nudgeEvery: 0.04,
  /** The most parts of a line in steps: more, and the spaces are longer than the parts. */
  maxSteps: 12,
} as const;

/** How long each part takes, as shares of the `number` role: 600 milliseconds in the default feel. */
export const PROGRESS_TIMES = {
  /** The line glides to a new share. */
  glide: 1.07,
  /** The last bit of it, once the work is done. */
  close: 0.5,
  /** The second colour runs over the closed line, and the check draws itself meanwhile. */
  sweep: 0.87,
  check: 0.5,
  /** One turn of the arc. */
  turn: 1.7,
  /** The icon's nod: up, and down again. */
  nudge: 0.15,
  settle: 0.63,
} as const;

/** How much its springs swing: the line stops where it is sent, the nod bounces once. */
export const PROGRESS_DAMPING = { line: 1, nod: 0.55 } as const;

/** The check, in the icon's 24 by 24 box: down to the corner, and up. */
const CHECK = [
  [5.5, 12.7],
  [10, 17.2],
  [18.7, 7.2],
] as const;

/** How far the work is, as a number from 0 to 1, or `undefined` when nobody knows. */
export function progressShare(value: number | undefined): number | undefined {
  'worklet';
  return value === undefined || !Number.isFinite(value) ? undefined : clamp(value, 0, 1);
}

/** The icon of the work. `lift` nods it upwards, and as `done` goes to 1 it leaves that way. */
export function progressIcon(lift: number, done: number): { y: number; alpha: number } {
  'worklet';
  return { y: -2.6 * lift - 15 * smoothstep(0, 0.6, done), alpha: 1 - ramp(0.15, 0.5, done) };
}

/** How much of the check is drawn. It starts once the icon is on its way out. */
export function progressCheck(done: number): number {
  'worklet';
  return smoothstep(0.3, 1, done);
}

/** What stands for a failure takes the icon's place, with a quarter turn as it comes. */
export function progressFailed(failed: number): { icon: number; mark: number; turn: number } {
  'worklet';
  const share = clamp(failed, 0, 1);
  return {
    icon: 1 - ramp(0, 0.45, share),
    mark: ramp(0.35, 0.9, share),
    turn: mix(-110, 0, failed),
  };
}

/** How the words beside the island are put. */
export type ProgressFormat = {
  percent: (percent: number) => string;
  step: (done: number, steps: number) => string;
};
export const PROGRESS_FORMAT: ProgressFormat = {
  percent: (percent) => `${percent}%`,
  step: (done, steps) => `${done}/${steps}`,
};

/** A whole number of `parts` that are done. It never says that all are before they are. */
export function wholeParts(share: number, parts: number): number {
  'worklet';
  return Math.floor(clamp(share, 0, 1) * parts + 1e-6);
}

/**
 * What the number says: a share of 100, or how many of the `steps` are done; 0 steps for a share. Where
 * the status bar stays only two figures fit, and a closed line needs no 100.
 */
export function progressWords(
  share: number,
  steps: number,
  slim: boolean,
  { percent, step }: ProgressFormat = PROGRESS_FORMAT,
): string {
  if (steps > 0) {
    const done = wholeParts(share, steps);
    return slim ? String(done) : step(done, steps);
  }
  const whole = wholeParts(share, 100);
  if (!slim) return percent(whole);
  return whole < 100 ? String(whole) : '';
}

/** The ring as a path, clockwise from its top, in a square of `size`. */
export function ringPath(size: number, width: number): string {
  const c = round2(size / 2);
  const r = round2((size - width) / 2);
  const top = round2(c - r);
  return `M${c} ${top}A${r} ${r} 0 0 1 ${c} ${round2(c + r)}A${r} ${r} 0 0 1 ${c} ${top}`;
}

/** The dash that draws a share of that ring, `from` a share of the way round. */
export function ringDash(
  size: number,
  width: number,
  share: number,
  from: number,
): { dash: number[]; offset: number; alpha: number } {
  'worklet';
  const { dash, offset } = islandDash(Math.PI * (size - width), share, 1, 0, from);
  // Round ends draw a dot for a line of no length.
  return { dash, offset, alpha: ramp(0, 0.004, share) };
}

/** The check as a path in a square of `size`, and how long it is. */
export function checkPath(size: number): { path: string; length: number } {
  const points = CHECK.map(([x, y]) => [(x * size) / 24, (y * size) / 24] as const);
  let length = 0;
  points.forEach(([x, y], i) => {
    const before = points[i - 1];
    if (before) length += Math.hypot(x - before[0], y - before[1]);
  });
  return { path: `M${points.map(([x, y]) => `${round2(x)} ${round2(y)}`).join('L')}`, length };
}
