// swipeui:island-core@1.0.0
import type { IslandFrame } from '@/components/swipeui/lib/island-frame';
import { clamp, mix, ramp, smoothstep } from '@/components/swipeui/lib/island-shape';
import type { IslandShape } from '@/components/swipeui/lib/island-shape';

/**
 * The way of something that is sent into the island, as pure functions: where its copy is, how large and
 * how round, for each share of the way. Units are points in the window, and every function is a worklet.
 *
 * It is one pull, not three steps. The lift and the pull both begin with the first frame and the shrinking
 * soon after, each on a curve of its own that starts from a standstill, and none waits for another to end.
 */

export const ISLAND_SEND = {
  /** It comes off the page first: this far up, and so much larger, by this share of the way. */
  lift: 9,
  grow: 0.07,
  lifted: 0.3,
  /** How late the pull comes: the larger the power, the slower the start. */
  pull: 2.6,
  /** The same for the shrinking, which begins at this share, or nobody would see that it was larger. */
  shrinkFrom: 0.1,
  shrink: 1.5,
  /** How far its path bends: it is over to the middle before it goes in. 1 is a straight line. */
  bend: 2.3,
  /** The largest it goes in, as shares of the closed island: small enough to be lost in the black. */
  widest: 0.3,
  tallest: 0.6,
  /** How much longer than wide the pull draws it by then. */
  stretch: 1.45,
  /** Its corners get round between these shares of the way. */
  roundFrom: 0.25,
  roundBy: 0.92,
  /**
   * By this share its copy covers it, and what stands in its place may go. Until then both are there, one
   * exactly over the other, so there is no frame with none of them.
   */
  covers: 0.05,
  /**
   * The box that casts its shadow, as shares of the shorter side: so far in, and with corners at least so
   * round. It stays under the copy when that is a pill, or its hollow would show there as a light edge.
   */
  tucked: 0.06,
  soft: 0.35,
  /** From this share on the island has it. */
  inside: 0.965,
  /** What it keeps to the island's lower edge while it is still beside the clock or the signal bars. */
  air: 2,
  /** How far before their place it begins to do so. */
  shy: 24,
  /** How long it takes, beside the island's own spring: from right under it, and from `reach` away. */
  near: 1.4,
  far: 1.8,
  reach: 700,
  /** The same for the way home, on the island's own spring. */
  back: 1.6,
} as const;

/** Where something stands: its middle and its size. */
export type IslandSendPlace = { x: number; y: number; width: number; height: number };

/** The place a copy left, and the one it goes back to. */
export type IslandSendWay = {
  from: IslandSendPlace;
  home: IslandSendPlace;
  /** The share of the way at which it turned round, and `from` gives way to `home`. 0 on the way out. */
  at: number;
};

/** One frame of a copy. */
export type IslandSendSpot = {
  /** Its middle. */
  x: number;
  y: number;
  scaleX: number;
  scaleY: number;
  opacity: number;
};

/** A size on the screen: of what is sent, or of the window. */
export type IslandSendSize = Pick<IslandSendPlace, 'width' | 'height'>;

/** What the way ends at, and what it has to keep clear of. */
export type IslandSendSpace = {
  frame: IslandFrame;
  /** The room each side of the island before the clock and the signal bars: `islandClearSide`. */
  clear: number;
};

/** Whether any of it can be seen, so that a copy may leave from there. Nothing that was never laid out can. */
export function islandSendSeen(
  { x, y, width, height }: IslandSendPlace,
  window: IslandSendSize,
): boolean {
  'worklet';
  if (!(width > 0 && height > 0)) return false;
  const across = Math.min(x + width / 2, window.width) - Math.max(x - width / 2, 0);
  const down = Math.min(y + height / 2, window.height) - Math.max(y - height / 2, 0);
  return across > 0 && down > 0;
}

/**
 * The place its way counts from. One that turned round goes to where its place is by then: the page may
 * have scrolled under it, and it must not jump there at the end.
 */
export function islandSendFrom({ from, home, at }: IslandSendWay, go: number): IslandSendPlace {
  'worklet';
  if (!(at > 0)) return from;
  const left = clamp(go / at, 0, 1);
  return {
    x: mix(home.x, from.x, left),
    y: mix(home.y, from.y, left),
    width: mix(home.width, from.width, left),
    height: mix(home.height, from.height, left),
  };
}

/**
 * How high it lifts, as a share. One that turned round comes down onto its place in one go: on the way
 * out it hangs above that for a moment, and coming home it would seem to stop there.
 */
export function islandSendHigh({ at }: IslandSendWay, go: number): number {
  'worklet';
  return at > 0 ? clamp(go / at, 0, 1) : 1;
}

/**
 * The copy after a share `go` of its way, from 0 in its place to 1 behind the island's black. `high` is
 * how much of the lift it makes.
 */
export function islandSendAt(
  go: number,
  from: IslandSendPlace,
  shape: IslandShape,
  { frame, clear }: IslandSendSpace,
  high: number,
): IslandSendSpot {
  'worklet';
  const k = ISLAND_SEND;
  const t = clamp(go, 0, 1);
  const width = Math.max(from.width, 1);
  const height = Math.max(from.height, 1);
  const lift = high * smoothstep(0, k.lifted, t);
  const small = Math.pow(ramp(k.shrinkFrom, 1, t), k.shrink);
  const left = 1 - Math.pow(t, k.pull);

  // The same share smaller with each step: half of the way is half of the shrinking, as something looks
  // that goes away from you.
  const last = Math.min((k.widest * frame.width) / width, (k.tallest * frame.height) / height, 1);
  const scale = Math.pow(1 + k.grow * lift, 1 - small) * Math.pow(last, small);
  const long = Math.pow(k.stretch, small / 2);
  const scaleX = scale / long;
  const scaleY = scale * long;

  // It ends behind the lower edge of whatever the island shows: a closed one, or an open panel.
  const goalY = shape.top + shape.height - Math.min(shape.height, frame.height) / 2;
  const x = shape.centre + (from.x - shape.centre) * Math.pow(left, k.bend);
  let y = goalY + (from.y - k.lift * lift - goalY) * left;
  if (frame.kind === 'island') {
    // The clock stays while the island only swallows something, so the copy goes round it: under the
    // island first, and up only once it is no wider than the room between the clock and the signal bars.
    const past = Math.abs(x - shape.centre) + (width * scaleX) / 2 - (frame.width / 2 + clear);
    const under = frame.y + frame.height + k.air + (height * scaleY) / 2;
    const lowest = Math.min(under, from.y);
    if (y < lowest) y = mix(y, lowest, smoothstep(-k.shy, 0, past));
  }
  return { x, y, scaleX, scaleY, opacity: t < 1 ? ramp(0, k.covers, t) : 0 };
}

/** Its corners on the way: from its own to those of a pill. The scale makes them smaller with it. */
export function islandSendRadius(
  go: number,
  radius: number,
  { width, height }: IslandSendSize,
): number {
  'worklet';
  const pill = Math.min(width, height) / 2;
  const { roundFrom, roundBy } = ISLAND_SEND;
  return mix(Math.min(radius, pill), pill, smoothstep(roundFrom, roundBy, go));
}

/** How clear its shadow is: it comes as the copy lifts off, and stays with it. */
export function islandSendShadow(go: number, high: number): number {
  'worklet';
  return high * smoothstep(0, ISLAND_SEND.lifted, go);
}

/**
 * How much of it shows in its own place: all of it until the copy covers it, and `ghost` from then on.
 * `here` is for one that fades where it stands: 1 is all of it.
 */
export function islandSendLeft(go: number, here: number, ghost: number): number {
  'worklet';
  const least = clamp(ghost, 0, 1);
  return go > ISLAND_SEND.covers ? least : mix(least, 1, clamp(here, 0, 1));
}

/**
 * How long the way takes, as a share of the island's own spring: what is further off takes longer. One
 * that has a share `go` of it behind it already takes only the rest.
 */
export function islandSendTime(from: IslandSendPlace, frame: IslandFrame, go: number): number {
  'worklet';
  const { near, far, reach } = ISLAND_SEND;
  const away = Math.hypot(from.x - frame.x - frame.width / 2, from.y - frame.y - frame.height / 2);
  return mix(near, far, ramp(0, reach, away)) * (1 - go);
}
