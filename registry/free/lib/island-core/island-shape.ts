// swipeui:island-core@1.0.0
import { islandJoint } from '@/components/swipeui/lib/island-neck';
import type { IslandNeck } from '@/components/swipeui/lib/island-neck';

/**
 * The shapes the island takes, as pure functions: the pill, the pill with room beside it, the open
 * panel, the card below a status bar that stays, the swell when something goes in, and the line that
 * runs round it. Units are points. Each function is a worklet, so a component calls them on the UI
 * thread every frame.
 */

/** Keeps `value` between `low` and `high`. */
export function clamp(value: number, low: number, high: number): number {
  'worklet';
  return value < low ? low : value > high ? high : value;
}

/** From `from` at 0 to `to` at 1. Not clamped, so a spring's overshoot shows. */
export function mix(from: number, to: number, t: number): number {
  'worklet';
  return from + (to - from) * t;
}

/** How far `value` is from `start` to `end`, as 0 to 1. */
export function ramp(start: number, end: number, value: number): number {
  'worklet';
  if (end === start) return value >= end ? 1 : 0;
  return clamp((value - start) / (end - start), 0, 1);
}

/** `ramp` with a soft start and a soft end. */
export function smoothstep(start: number, end: number, value: number): number {
  'worklet';
  const t = ramp(start, end, value);
  return t * t * (3 - 2 * t);
}

/**
 * A rounded shape in the window: its horizontal centre, its top edge, its size and its corners. With a
 * `neck` they are those of the card below the status bar, except that `top` and `height` have the neck
 * in them: `islandCard` gives the card alone.
 */
export type IslandShape = {
  centre: number;
  top: number;
  width: number;
  height: number;
  radius: number;
  neck?: IslandNeck;
};

/** How far the shape is into each of its forms. */
export type IslandShapeInput = {
  /** The resting island or pill: its centre, top edge and size. */
  rest: { centre: number; top: number; width: number; height: number };
  /**
   * The hidden shape it grows out of, behind an island that is really there. From its resting size on
   * the shape is then never smaller than that island. Leave it out to start at the resting size.
   */
  seed?: { width: number; height: number };
  /** 0 hidden behind the island, 1 at its resting size. @default 1 */
  presence?: number;
  /** Room beside the island for content, each side. @default 0 */
  side?: number;
  /** 0 the pill, 1 the open panel. A spring may take it past 1. @default 0 */
  open?: number;
  /** The open panel's size and corners. */
  panel?: { width: number; height: number; radius: number };
  /** The swell when something goes in: 0 none, 1 full. Below 0 the shape draws in. @default 0 */
  gulp?: number;
  /** Black round the whole shape, on every side, for a line to lie on. @default 0 */
  collar?: number;
  /** How far it is to one side, while it leans or shakes its head. @default 0 */
  aside?: number;
  /**
   * The status bar beside the iPhone's island. Leave it out where the shape has all the room there is.
   */
  bar?: {
    /** The room each side of the island that the clock and the signal bars leave. */
    clear: number;
    /** How much of their place is the shape's: 0 while they are there, and 1 a while after they have gone. */
    cleared: number;
  };
};

export const ISLAND_SHAPE = {
  /** The swell's share of the closed shape's width and height at a full gulp. */
  gulpWidth: 0.1,
  gulpHeight: 0.22,
  /** The open panel: its space to the screen's edges and its corners, as iOS draws its own. */
  panelMargin: 11,
  panelRadius: 44,
  /** The widest a panel gets by itself: on a tablet it stays a card. */
  panelMax: 420,
  /** The most room beside the island, each side: as wide as iOS draws its own compact state. */
  maxSide: 52,
} as const;

/** The shape while the status bar is there. */
export const ISLAND_BELOW = {
  /** The card begins this far below the island's top edge: under the strip where iOS keeps every touch. */
  edge: 44,
  /** The largest round corner between the neck and the card, and the smallest. */
  round: 25,
  least: 6,
  /** The share of the opening in which the card only drops, before it spreads: no less, and no more. */
  dropFrom: 0.18,
  dropTo: 0.5,
  /**
   * A card may be wider than the room between the clock and the signal bars while it is below them: from
   * here on, as a share of `edge`, and freely from here.
   */
  under: 0.65,
  clear: 0.7,
  /**
   * Or once they have gone: after this share of its way into their place, and freely after this. By then
   * a card that goes up comes near where the clock was.
   */
  passed: 0.2,
  past: 0.3,
  /** What the first row of a panel keeps to the card's top edge while the card goes up after the bar. */
  air: 6,
} as const;

/** How free black beside the clock and the signal bars is, 0 to 1, with so much of their place its own. */
export function islandPast(cleared: number): number {
  'worklet';
  return ramp(ISLAND_BELOW.passed, ISLAND_BELOW.past, cleared);
}

/**
 * How far something reaches that may go `most` far while the status bar is there: what is more comes as
 * the black gets `free`.
 */
export function islandHeld(reach: number, most: number, free: number): number {
  'worklet';
  return reach > most ? mix(most, reach, free) : reach;
}

/**
 * The island's shape for this frame. It grows down and sideways: only a collar moves the top edge.
 */
export function islandShape(input: IslandShapeInput): IslandShape {
  'worklet';
  const { rest, seed, panel, bar } = input;
  const presence = input.presence ?? 1;
  const collar = Math.max(input.collar ?? 0, 0);
  const open = input.open ?? 0;
  const gulp = input.gulp ?? 0;
  const aside = input.aside ?? 0;
  const closedWidth =
    mix(seed ? seed.width : rest.width, rest.width, presence) + 2 * (input.side ?? 0);
  const closedHeight = mix(seed ? seed.height : rest.height, rest.height, presence);
  let width = closedWidth;
  let height = closedHeight;
  if (panel) {
    width = mix(width, panel.width, open);
    height = mix(height, panel.height, open);
  }
  // A panel swells by as many points as the island, not by its own share: a tenth of its width more
  // would reach past the screen's edges.
  const swell = ISLAND_SHAPE.gulpWidth * gulp * mix(closedWidth, rest.width, clamp(open, 0, 1));
  // A spring swings past its end, and a shape a point shorter than the hardware would show a step
  // beside it.
  const hides = seed !== undefined && presence >= 1;
  const growth = ISLAND_SHAPE.gulpHeight * gulp * closedHeight;
  width = Math.max(width + swell, hides ? rest.width : 0);
  height = Math.max(height + growth, hides ? rest.height : 0);
  // The ends are half circles until they reach the panel's own corners. A panel with corners smaller
  // than that takes them on as it opens, so the closed shape is always a true pill.
  const ends = Math.max(closedHeight + growth, hides ? rest.height : 0) / 2;
  let round = height / 2;
  if (panel && open > 0)
    round = Math.min(round, Math.max(panel.radius, mix(ends, panel.radius, Math.min(open, 1))));

  // The hardware's own corners stay covered while each of these is no more than its corner and the
  // width gained beside it. A narrow panel gains height faster, and would let its shoulders show.
  const covering = (wide: number) => {
    'worklet';
    return hides ? (rest.height + wide - rest.width) / 2 : Infinity;
  };
  round = Math.min(round, covering(width));

  let neck: IslandNeck | undefined;
  const cleared = bar ? clamp(bar.cleared, 0, 1) : 1;
  if (bar && cleared < 1) {
    // The clock and the signal bars are still there. Between them no black goes past the free room,
    // whatever it does: it swings, swells, leans, shakes its head.
    const free = rest.width + 2 * bar.clear;
    const most = free - 2 * (collar + Math.abs(aside));
    const beyond = panel ? (panel.width + 2 * collar - free) / 2 : 0;
    if (panel && open > 0 && beyond > 0) {
      const { edge, round: roundest, dropFrom, dropTo } = ISLAND_BELOW;
      const least = Math.min(ISLAND_BELOW.least, beyond);
      const drop = clamp(edge / Math.max(panel.height - closedHeight, 1), dropFrom, dropTo);
      const formed = smoothstep(0, drop, open);
      const more = (open - drop) / (1 - drop);
      const spread = more <= 0 ? 0 : more < 1 ? more * more * (2 - more) : more;
      // The neck is as wide as the hardware. Over a card hardly wider than the free room it is wider, so
      // that one more point of card is a point of difference, and not another form.
      const slim = Math.max(rest.width, panel.width - 4 * beyond);
      const share = clamp(beyond / Math.max(bar.clear, 1), 0, 1);
      const bare = mix(closedWidth, slim, mix(clamp(open, 0, 1), formed, share)) + swell;
      const above = Math.max(Math.min(bare, most - 2 * least * formed), hides ? rest.width : 0);
      // The card falls: slowly at first, and it is below the clock by the time it is wider than the room
      // beside it.
      const ahead = Math.max(most - slim - swell, 0) / (panel.width - slim);
      const fallen = ramp(0, drop + (1 - drop) * Math.sqrt(ahead / 2), open);
      const below = fallen * fallen * (1 - cleared);
      const down = edge * below;
      const low = height - down;
      // Wider than the free room only as far as the bar has gone, or the card is below it. A panel hardly
      // wider than that is held to it by a swell or a lean, as a narrower one is.
      const held = mix(bare, Math.min(bare, most), (1 - share) * formed);
      const card = mix(held + (panel.width - slim) * spread, width, cleared);
      const under = ramp(ISLAND_BELOW.under, ISLAND_BELOW.clear, below);
      const wide = Math.max(islandHeld(card, most, Math.max(islandPast(cleared), under)), above);
      neck = {
        width: above + 2 * collar,
        radius: Math.min(Math.max(Math.min(round, covering(above)), ends), above / 2) + collar,
        edge: down,
        round: Math.max(clamp((most - above) / 2 + collar, least * formed, roundest) - collar, 0),
      };
      width = wide;
      round = clamp(mix(Math.min(low / 2, round), round, cleared), 0, Math.min(wide, low) / 2);
    } else {
      width = Math.max(islandHeld(width, most, islandPast(cleared)), hides ? rest.width : 0);
      round = Math.min(round, covering(width));
    }
  }
  const shape: IslandShape = {
    centre: rest.centre + aside,
    top: rest.top - collar,
    width: width + 2 * collar,
    height: height + 2 * collar,
    radius: clamp(round, 0, Math.min(width, height) / 2) + collar,
  };
  if (neck) shape.neck = neck;
  return shape;
}

/** The shape without its neck: all of a plain one, and of the other the card below the status bar. */
export function islandCard({ centre, top, width, height, radius, neck }: IslandShape): IslandShape {
  'worklet';
  const edge = neck ? neck.edge : 0;
  return { centre, top: top + edge, width, height: height - edge, radius };
}

/**
 * How far below its own place the content of a panel stands, while the card's top edge is still on its
 * way up after the status bar: far enough that the edge never cuts the first row, and less and less, so
 * that both come to rest together. `edge` is the neck's, and `inset` the room that the content leaves at
 * the top. In a card that stays below the bar it is 0.
 */
export function islandRide(edge: number, inset: number): number {
  'worklet';
  const most = Math.max(ISLAND_BELOW.edge + ISLAND_BELOW.air - inset, 0);
  const share = clamp(edge / ISLAND_BELOW.edge, 0, 1);
  return most * share * share;
}

/**
 * How much of its resting size a shape has while it is `presence` out from behind the hardware. One
 * that already grows past the hardware has all of it, or a step would show where the two meet.
 */
export function islandFill(presence: number, side: number, open: number, collar: number): number {
  'worklet';
  return Math.max(presence, ramp(0, 2, side), ramp(0, 0.02, open), ramp(0, 1, collar));
}

/** How far the island is to one side at `t`, 0 to 1, while it shakes its head `times` times. */
export function islandShake(t: number, points: number, times: number): number {
  'worklet';
  if (!(t > 0 && t < 1)) return 0;
  return points * Math.sin(t * times * 2 * Math.PI) * (1 - 0.55 * t);
}

/** Two decimals are a hundredth of a point: finer than any screen, and a short string. */
export function round2(value: number): number {
  'worklet';
  return Math.round(value * 100) / 100;
}

/** The same line for a shape with a neck: down its side, along the card's top edge and round the card. */
function neckOutline(shape: IslandShape, neck: IslandNeck, gap: number) {
  'worklet';
  const { centre, top } = shape;
  const joint = islandJoint(shape, neck, gap);
  const { neckX, neckY, cardX, cardY, round, neckRound, cardRound, leaves, lands } = joint;
  const half = cardX + cardRound;
  const bottom = shape.height + gap;
  // Where the neck's corner ends, where the next one does, and where the card's begins.
  const outX = neckX + neckRound * Math.cos(leaves);
  const outY = neckY + neckRound * Math.sin(leaves);
  const inX = joint.x - round * Math.cos(lands);
  const inY = joint.y - round * Math.sin(lands);
  const onX = cardX + cardRound * Math.cos(lands);
  const side = leaves === 0 ? joint.y - neckY : 0;

  const a = `A${round2(neckRound)} ${round2(neckRound)} 0 0 1 `;
  const b = `A${round2(round)} ${round2(round)} 0 0 0 `;
  const c = `A${round2(cardRound)} ${round2(cardRound)} 0 0 1 `;
  const x = (points: number) => {
    'worklet';
    return round2(centre + points);
  };
  const y = (points: number) => {
    'worklet';
    return round2(top + points);
  };
  return {
    path:
      `M${x(0)} ${y(-gap)}H${x(neckX)}${a}${x(outX)} ${y(outY)}V${y(outY + side)}` +
      `${b}${x(inX)} ${y(inY)}H${x(onX)}${c}${x(half)} ${y(cardY)}V${y(bottom - cardRound)}` +
      `${c}${x(cardX)} ${y(bottom)}H${x(-cardX)}${c}${x(-half)} ${y(bottom - cardRound)}` +
      `V${y(cardY)}${c}${x(-onX)} ${y(inY)}H${x(-inX)}${b}${x(-outX)} ${y(outY + side)}` +
      `V${y(outY)}${a}${x(-neckX)} ${y(-gap)}Z`,
    length:
      2 * (neckX + side + (onX - inX) + (bottom - cardRound - cardY) + cardX) +
      2 * neckRound * (leaves + Math.PI / 2) +
      2 * round * (leaves - lands) +
      2 * cardRound * (Math.PI / 2 - lands),
  };
}

/** How far the neck reaches into the card it stands on, so the two are drawn without a seam. */
const INTO = 3;

/**
 * The neck alone, `gap` outside its edge, to be drawn behind the card: down to the card and a little way
 * into it. With `thin` it ends where the card begins, because black that is only half there would be
 * darker where the two lie over each other. Nothing for a shape without one.
 */
export function islandNeckPath(shape: IslandShape, gap: number, thin?: boolean): string {
  'worklet';
  const neck = shape.neck;
  if (!neck) return '';
  const joint = islandJoint(shape, neck, gap);
  const { neckX, neckY, round, neckRound, cardRound, leaves, lands } = joint;
  const outX = neckX + neckRound * Math.cos(leaves);
  const outY = neckY + neckRound * Math.sin(leaves);
  const inX = joint.x - round * Math.cos(lands);
  const inY = joint.y - round * Math.sin(lands);
  // Straight in from the card's edge.
  const into = thin ? 0 : Math.min(INTO, cardRound);
  const endX = inX - into * Math.cos(lands);
  const endY = inY - into * Math.sin(lands);
  const down = leaves === 0 ? joint.y : outY;
  const a = `A${round2(neckRound)} ${round2(neckRound)} 0 0 1 `;
  const b = `A${round2(round)} ${round2(round)} 0 0 0 `;
  const x = (points: number) => {
    'worklet';
    return round2(shape.centre + points);
  };
  const y = (points: number) => {
    'worklet';
    return round2(shape.top + points);
  };
  return (
    `M${x(-neckX)} ${y(-gap)}H${x(neckX)}${a}${x(outX)} ${y(outY)}V${y(down)}` +
    `${b}${x(inX)} ${y(inY)}L${x(endX)} ${y(endY)}H${x(-endX)}L${x(-inX)} ${y(inY)}` +
    `${b}${x(-outX)} ${y(down)}V${y(outY)}${a}${x(-neckX)} ${y(-gap)}Z`
  );
}

/** The shape as a closed SVG path, clockwise: from its left end, or with a neck from its top. */
export function islandPath(shape: IslandShape): string {
  'worklet';
  const { centre, top, width, height } = shape;
  if (!(width > 0) || !(height > 0)) return '';
  if (shape.neck) return neckOutline(shape, shape.neck, 0).path;
  const r = clamp(shape.radius, 0, Math.min(width, height) / 2);
  const left = round2(centre - width / 2);
  const right = round2(centre + width / 2);
  const bottom = round2(top + height);
  const y = round2(top);
  const c = round2(r);
  return (
    `M${left} ${round2(top + r)}A${c} ${c} 0 0 1 ${round2(left + r)} ${y}` +
    `H${round2(right - r)}A${c} ${c} 0 0 1 ${right} ${round2(top + r)}` +
    `V${round2(bottom - r)}A${c} ${c} 0 0 1 ${round2(right - r)} ${bottom}` +
    `H${round2(left + r)}A${c} ${c} 0 0 1 ${left} ${round2(bottom - r)}Z`
  );
}

/**
 * The line that runs round the shape, `gap` outside its edge: from the top centre, clockwise, back to
 * the top centre. Draw a share of it with a dash the length of the line.
 */
export function islandOutline(shape: IslandShape, gap: number): { path: string; length: number } {
  'worklet';
  if (shape.neck) return neckOutline(shape, shape.neck, gap);
  const width = Math.max(shape.width + 2 * gap, 0);
  const height = Math.max(shape.height + 2 * gap, 0);
  const r = clamp(shape.radius + gap, 0, Math.min(width, height) / 2);
  const left = round2(shape.centre - width / 2);
  const right = round2(shape.centre + width / 2);
  const top = round2(shape.top - gap);
  const bottom = round2(shape.top - gap + height);
  const c = round2(r);
  return {
    path:
      `M${round2(shape.centre)} ${top}H${round2(right - r)}` +
      `A${c} ${c} 0 0 1 ${right} ${round2(top + r)}V${round2(bottom - r)}` +
      `A${c} ${c} 0 0 1 ${round2(right - r)} ${bottom}H${round2(left + r)}` +
      `A${c} ${c} 0 0 1 ${left} ${round2(bottom - r)}V${round2(top + r)}` +
      `A${c} ${c} 0 0 1 ${round2(left + r)} ${top}Z`,
    length: 2 * (width - 2 * r) + 2 * (height - 2 * r) + 2 * Math.PI * r,
  };
}

/**
 * The dash that draws `progress` of a line this long, `from` a share of the way round. In `segments`
 * the line is that many equal parts with `space` between them, half of it before the first, and they
 * fill one by one from the start.
 */
export function islandDash(
  length: number,
  progress: number,
  segments: number,
  space: number,
  from: number,
): { dash: number[]; offset: number } {
  'worklet';
  const whole = Math.max(length, 0);
  const share = clamp(progress, 0, 1);
  const parts = Math.max(Math.round(segments), 1);
  if (parts === 1) {
    const start = from - Math.floor(from);
    const drawn = whole * share;
    // A line that starts part way round runs on over the end of the path, so its pattern is exactly
    // as long as the path. One that starts at the top never does, and the space after it is longer.
    return start > 0
      ? { dash: [round2(drawn), round2(whole - drawn)], offset: round2(whole * (1 - start)) }
      : { dash: [round2(drawn), round2(whole + 1)], offset: 0 };
  }
  const part = whole / parts;
  const line = Math.max(part - space, 0);
  const between = part - line;
  const dash: number[] = [];
  const filled = share * parts;
  for (let i = 0; i < parts && i < filled; i += 1) {
    const drawn = line * Math.min(filled - i, 1);
    dash.push(round2(drawn), round2(part - drawn));
  }
  if (dash.length === 0) return { dash: [0, round2(whole + 1)], offset: 0 };
  // What is left of the line belongs to the last space, so the pattern is as long as the line.
  const left = part * (parts - dash.length / 2);
  dash[dash.length - 1] = round2((dash[dash.length - 1] ?? 0) + left);
  return { dash, offset: round2(whole - between / 2) };
}
