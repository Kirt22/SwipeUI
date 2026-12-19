// swipeui:season@1.4.0
import { useId } from 'react';
import { I18nManager, View } from 'react-native';
import Animated, { useAnimatedStyle } from 'react-native-reanimated';
import type { SharedValue } from 'react-native-reanimated';
import Svg, { Circle, Defs, Ellipse, G, LinearGradient, Path, Rect, Stop } from 'react-native-svg';
import { useCSSVariable } from 'uniwind';
import { useAmbientMotion } from '@/components/swipeui/hooks/use-ambient-motion';
import type { MotionOverride } from '@/components/swipeui/lib/motion';
import { SEASON_PALETTE } from '@/components/swipeui/lib/season-palette';
import type { SeasonPalette } from '@/components/swipeui/lib/season-palette';

/** The measured box a part is drawn for, and the seed that makes its snow its own. */
export type SeasonArtFrame = {
  /** The component's width, in points. */
  width: number;
  /** The component's height, in points. */
  height: number;
  /** The component's corner radius, in points. */
  radius: number;
  /** Any integer; the same seed always draws the same shape. */
  seed: number;
};

type Point = readonly [number, number];

const TAU = Math.PI * 2;
const clamp = (value: number, low: number, high: number) => Math.min(high, Math.max(low, value));
const mix = (from: number, to: number, amount: number) => from + (to - from) * amount;
const fixed = (value: number) => String(Math.round(value * 100) / 100);
const at = ([x, y]: Point) => `${fixed(x)} ${fixed(y)}`;
const between = (a: Point, b: Point): Point => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];

/** A small seeded generator, so a shape is a pure function of its seed. */
function seeded(seed: number) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let mixed = Math.imul(state ^ (state >>> 15), 1 | state);
    mixed = (mixed + Math.imul(mixed ^ (mixed >>> 7), 61 | mixed)) ^ mixed;
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296;
  };
}

/** Turns any text, such as a React id, into a seed. */
export function seasonSeed(text: string): number {
  let hash = 2166136261;
  for (let index = 0; index < text.length; index += 1)
    hash = Math.imul(hash ^ text.charCodeAt(index), 16777619);
  return hash >>> 0;
}

/** A soft line from the first point to the last, curving through the midpoints between. */
function soften(points: readonly Point[]): string {
  const first = points[0];
  const last = points[points.length - 1];
  if (!first || !last) return '';
  let path = `L${at(first)}`;
  for (let index = 1; index < points.length - 1; index += 1) {
    const point = points[index] as Point;
    path += `Q${at(point)} ${at(between(point, points[index + 1] as Point))}`;
  }
  return `${path}L${at(last)}`;
}

/** A closed soft outline: every point pulls the curve, which passes through the midpoints. */
function softenClosed(points: readonly Point[]): string {
  const count = points.length;
  if (count < 3) return '';
  let path = `M${at(between(points[count - 1] as Point, points[0] as Point))}`;
  for (let index = 0; index < count; index += 1) {
    const point = points[index] as Point;
    path += `Q${at(point)} ${at(between(point, points[(index + 1) % count] as Point))}`;
  }
  return `${path}Z`;
}

/** How a snow cap meets its frame. */
export type SnowFit =
  /** Lies on the whole top edge and round both top corners; it stands above the frame and a little past its sides. */
  | 'wrap'
  /** Runs the full width, edge to edge, for a bar that spans the screen. */
  | 'bleed'
  /** Stays inside a frame that clips its content, filling the top edge and both top corners. */
  | 'inside';

/** The measures of a snow cap, in points. */
export type SnowCut = {
  /** How the cap meets the frame. */
  fit: SnowFit;
  /** How far the snow stands above the top edge. */
  rise: number;
  /** How thick the snow lies below the top edge. */
  depth: number;
  /** How much further the longest drip hangs. */
  drip: number;
  /** Extra snow piled into the top corners of an `inside` cap. */
  drift?: number;
  /** Widens or narrows the drips and mounds with the component's size. @default 1 */
  grain?: number;
  /** How far down a rounded corner the snow may come before it ends. @default 7 (13 for `inside`) */
  reach?: number;
};

/** A snow cap's outline, its shade (the same outline, lowered) and the box both fill. */
export type SnowShape = {
  body: string;
  shade: string;
  left: number;
  top: number;
  right: number;
  bottom: number;
};

/** How far the shade peeks out under the snow. */
const SNOW_SHADE_DROP = 1.3;
/** How far a `wrap` cap on a square frame stands past each side. */
const SNOW_OVERHANG = 1.6;
/** How far past each side a `wrap` cap's silhouette reaches on a rounded frame, at least. */
const SNOW_PAST = 0.8;

/**
 * The top of a frame as one run: up the start corner, along the top edge, down the end corner.
 * `point` gives the place on the outline and the outward normal there; `turn` is how far round a
 * corner that place is, from 0 on the top edge to 1 where the corner meets the side.
 */
function topRun(width: number, radius: number, angle: number, past: number) {
  const round = radius >= 0.5 && angle > 0;
  const arc = round ? radius * angle : 0;
  const flat = round ? width - radius * 2 : width + past * 2;
  const length = arc * 2 + flat;
  const point = (s: number): readonly [Point, Point] => {
    if (!round)
      return [
        [s - past, 0],
        [0, -1],
      ];
    if (s < arc) {
      const a = angle - s / radius;
      return [
        [radius - radius * Math.sin(a), radius - radius * Math.cos(a)],
        [-Math.sin(a), -Math.cos(a)],
      ];
    }
    if (s <= arc + flat)
      return [
        [radius + (s - arc), 0],
        [0, -1],
      ];
    const a = (s - arc - flat) / radius;
    return [
      [width - radius + radius * Math.sin(a), radius - radius * Math.cos(a)],
      [Math.sin(a), -Math.cos(a)],
    ];
  };
  const turn = (s: number) => {
    if (!round) return 0;
    const into = s < arc ? arc - s : s > arc + flat ? s - arc - flat : 0;
    return into / radius / (Math.PI / 2);
  };
  /** Places to sample: close together round the corners and at the ends, wider along the top. */
  const samples = (fine: number, coarse: number) => {
    const ends = Math.max(arc, 8);
    const list: number[] = [];
    for (let s = 0; s < length;) {
      list.push(s);
      s += s < ends || s > length - ends - coarse ? fine : coarse;
    }
    list.push(length);
    return list;
  };
  return { arc, flat, length, point, turn, samples };
}

/**
 * Rise and depth along a run of the top edge. The top heaves on two slow waves; the lower edge
 * is a row of round lobes, wide shallow mounds with a narrower, longer drip every two or three.
 * The snow keeps its thickness round the corners and closes in a round lip over the last few
 * points of each end; drips hang only where the edge is level enough to hold one.
 */
function snowProfile(
  run: ReturnType<typeof topRun>,
  lip: number,
  cut: SnowCut,
  seed: number,
  pile = 0,
) {
  const { length, arc } = run;
  const random = seeded(seed);
  const grain = cut.grain ?? 1;
  const wave = (span: number) => ({ span: span * grain, phase: random() * TAU });
  const under = [wave(mix(44, 62, random())), wave(mix(19, 27, random()))] as const;
  const over = [wave(mix(52, 78, random())), wave(mix(24, 34, random()))] as const;
  const sway = (waves: typeof under, s: number) =>
    0.62 * Math.sin((s / waves[0].span) * TAU + waves[0].phase) +
    0.38 * Math.sin((s / waves[1].span) * TAU + waves[1].phase);
  // The row of lobes lies along the level part, a little way in from where each corner starts.
  const margin = Math.min(length * 0.3, arc * 0.7 + lip * 0.6);
  const lobes: { from: number; span: number; hang: number; round: number }[] = [];
  let cursor = 0;
  let untilDrip = 1 + Math.floor(random() * 2);
  while (cursor < length - margin * 2 - 5 * grain) {
    const drip = untilDrip <= 0;
    const span = (drip ? mix(8, 12.5, random()) : mix(13, 34, random())) * grain;
    const hang = cut.drip * (drip ? mix(0.55, 1, random()) : mix(0.08, 0.36, random()));
    lobes.push({ from: cursor, span, hang, round: drip ? 2.4 : 2.1 });
    cursor += span;
    untilDrip = drip ? 1 + Math.floor(random() * 3) : untilDrip - 1;
  }
  // Stretch the row so its last lobe ends where the level part does.
  const fit = cursor > 0 ? (length - margin * 2) / cursor : 1;
  // A quarter circle, so the snow ends in a round lip rather than a point. Round a large corner
  // the lip is longer and the snow thins as the edge steepens, so it tapers down the side.
  const taper = lipSpan(lip, arc);
  const closing = (s: number) => {
    if (lip <= 0) return 1;
    const u = clamp(Math.min(s, length - s) / taper, 0, 1);
    return Math.sqrt(1 - (1 - u) * (1 - u));
  };
  const thinning = (s: number) => 1 - 0.3 * run.turn(s);
  // Snow drifts deepest in a corner and thins out along the top edge beside it.
  const reach = Math.max(16, arc * 1.4) * grain;
  const piled = (s: number) => {
    if (pile <= 0) return 0;
    const along = Math.max(0, Math.min(s, length - s) - arc);
    return pile * Math.exp(-((along / reach) ** 2));
  };
  return {
    rise: (s: number) => closing(s) * cut.rise * (1 + 0.32 * sway(over, s)),
    depth: (s: number) => {
      let hang = 0;
      for (const lobe of lobes) {
        const u = (s - margin - lobe.from * fit) / (lobe.span * fit);
        if (u > 0 && u < 1)
          hang = lobe.hang * (1 - Math.abs(u * 2 - 1) ** lobe.round) ** (1 / lobe.round);
      }
      const level = Math.cos((run.turn(s) * Math.PI) / 2) ** 2;
      return (
        closing(s) *
        thinning(s) *
        (cut.depth * (1 + 0.18 * sway(under, s)) + hang * level + piled(s))
      );
    },
  };
}

/** The length of the round lip that closes each end of a cap: longer round a large corner. */
const lipSpan = (lip: number, arc: number) => Math.max(lip, arc * 0.42);
/** The least the top's slow waves leave of a cap's rise. */
const SNOW_RISE_FLOOR = 0.68;

/**
 * How far round a top corner the snow comes, in radians from the top edge. A small corner is
 * covered whole. On a large one the snow comes down `reach` points, and further until a cap that
 * stands `stand` above the frame reaches the frame's side: past it on a tight corner, and to
 * within a point of it on a pill, where reaching past would bring the snow half way down.
 */
function cornerAngle(radius: number, reach: number, stand: number, lip: number) {
  if (radius < 0.5) return 0;
  const quarter = Math.PI / 2;
  let angle = Math.acos(clamp(1 - reach / radius, 0, 1));
  if (stand <= 0) return Math.min(quarter, angle);
  const past = mix(SNOW_PAST, -1, clamp((radius - 12) / 10, 0, 1));
  for (; angle < quarter; angle += 0.03) {
    const taper = lipSpan(lip, radius * angle);
    // The furthest the silhouette stands out is part way up the lip that closes the end.
    for (let u = 0.3; u <= 1; u += 0.1) {
      const at = angle - (u * taper) / radius;
      const rise = stand * SNOW_RISE_FLOOR * Math.sqrt(1 - (1 - u) * (1 - u));
      if (at > 0 && (radius + rise) * Math.sin(at) >= radius + past) return angle;
    }
  }
  return quarter;
}

/** Depth held to `hold` round a corner, easing in over the corner's first few degrees. */
function held(depth: number, hold: number, turn: number) {
  if (depth <= hold || turn <= 0) return depth;
  return mix(depth, hold, clamp(turn * 6, 0, 1));
}

/**
 * Snow resting on a component's top edge: a pure function of the frame, so it is drawn once. It
 * covers the whole edge and follows the frame's radius round both top corners; the lower edge is
 * uneven, with drips and mounds placed by the seed.
 */
export function snowCap(frame: SeasonArtFrame, cut: SnowCut): SnowShape {
  const width = Math.max(0, frame.width);
  const radius = clamp(frame.radius, 0, Math.min(width, Math.max(0, frame.height)) / 2);
  const grain = cut.grain ?? 1;
  const outer: Point[] = [];
  const inner: Point[] = [];
  let body: string;
  let shade: string;
  const lowered = (points: readonly Point[]) =>
    points.map(([x, y]): Point => [x, y + SNOW_SHADE_DROP]);

  if (cut.fit === 'wrap') {
    // Follow the outline from down the start corner, across the top, to down the end corner.
    const lip = clamp((cut.rise + cut.depth) * 1.15, 3, 7);
    const run = topRun(
      width,
      radius,
      cornerAngle(radius, (cut.reach ?? 7) * grain, cut.rise, lip),
      SNOW_OVERHANG * grain,
    );
    const profile = snowProfile(run, lip, cut, frame.seed);
    // Round a corner the lower edge may not fold over itself.
    const hold = radius >= 0.5 ? radius * 0.72 : Infinity;
    for (const s of run.samples(1, 1.6)) {
      const [[x, y], [nx, ny]] = run.point(s);
      const depth = held(profile.depth(s), hold, run.turn(s));
      inner.push([x - nx * depth, y - ny * depth]);
    }
    // The top is smooth, so it needs far fewer points along the level part.
    for (const s of run.samples(1.2, 7)) {
      const [[x, y], [nx, ny]] = run.point(s);
      const rise = profile.rise(s);
      outer.push([x + nx * rise, y + ny * rise]);
    }
    const loop = [...outer, ...inner.slice(1, -1).reverse()];
    body = softenClosed(loop);
    shade = softenClosed(lowered(loop));
  } else if (cut.fit === 'bleed') {
    // A bar that spans the screen: run past both ends so the snow leaves the frame cleanly.
    const reach = 2;
    const run = topRun(width, 0, 0, reach);
    const profile = snowProfile(run, 0, cut, frame.seed);
    for (const s of run.samples(1.6, 1.6)) inner.push([s - reach, profile.depth(s)]);
    for (const s of run.samples(7, 7)) outer.push([s - reach, -profile.rise(s)]);
    const start = outer[0] as Point;
    const trace = (top: readonly Point[], bottom: readonly Point[]) =>
      `M${at(top[0] as Point)}${soften(top)}${soften([...bottom].reverse())}Z`;
    body = start ? trace(outer, inner) : '';
    shade = start ? trace(lowered(outer), lowered(inner)) : '';
  } else {
    // Inside a clipping frame: the frame's own outline is the snow's top, corners included, and
    // the lower edge wanders between two drifts piled into the corners.
    const run = topRun(width, radius, cornerAngle(radius, (cut.reach ?? 13) * grain, 0, 0), 0);
    const lip = radius >= 0.5 ? clamp(cut.depth * 1.3, 3, 7) : 0;
    const profile = snowProfile(run, lip, { ...cut, rise: 0 }, frame.seed, cut.drift ?? 0);
    const hold = radius >= 0.5 ? radius * 0.82 : Infinity;
    for (const s of run.samples(1, 1.6)) {
      const [[x, y], [nx, ny]] = run.point(s);
      const depth = held(profile.depth(s), hold, run.turn(s));
      inner.push([x - nx * depth, y - ny * depth]);
    }
    const from = run.point(0)[0];
    const to = run.point(run.length)[0];
    const round = `A${fixed(radius)} ${fixed(radius)} 0 0 1 `;
    const trace = (edge: readonly Point[]) =>
      (run.arc > 0
        ? `M${at(from)}${round}${fixed(radius)} 0L${fixed(width - radius)} 0${round}${at(to)}`
        : `M0 0L${fixed(width)} 0`) + `${soften([...edge].reverse())}Z`;
    body = trace(inner);
    shade = trace(lowered(inner));
  }

  const xs = [...outer, ...inner].map((point) => point[0]);
  const ys = [...outer, ...inner].map((point) => point[1]);
  return {
    body,
    shade,
    left: Math.min(0, ...xs),
    top: Math.min(0, ...ys),
    right: Math.max(width, ...xs),
    bottom: Math.max(0, ...ys) + SNOW_SHADE_DROP,
  };
}

/** A point on a rounded rectangle's outline and its outward normal, by distance clockwise from the top start corner. */
function outline(x: number, y: number, width: number, height: number, radius: number) {
  const across = width - radius * 2;
  const down = height - radius * 2;
  const quarter = (Math.PI / 2) * radius;
  const length = (across + down) * 2 + quarter * 4;
  const turn = (cx: number, cy: number, from: number, s: number): readonly [Point, Point] => {
    const a = from + (radius > 0 ? s / radius : 0);
    return [
      [cx + radius * Math.cos(a), cy + radius * Math.sin(a)],
      [Math.cos(a), Math.sin(a)],
    ];
  };
  const point = (distance: number): readonly [Point, Point] => {
    let s = ((distance % length) + length) % length;
    if (s < across)
      return [
        [x + radius + s, y],
        [0, -1],
      ];
    s -= across;
    if (s < quarter) return turn(x + width - radius, y + radius, -Math.PI / 2, s);
    s -= quarter;
    if (s < down)
      return [
        [x + width, y + radius + s],
        [1, 0],
      ];
    s -= down;
    if (s < quarter) return turn(x + width - radius, y + height - radius, 0, s);
    s -= quarter;
    if (s < across)
      return [
        [x + width - radius - s, y + height],
        [0, 1],
      ];
    s -= across;
    if (s < quarter) return turn(x + radius, y + height - radius, Math.PI / 2, s);
    s -= quarter;
    if (s < down)
      return [
        [x, y + height - radius - s],
        [-1, 0],
      ];
    return turn(x + radius, y + radius, Math.PI, s - down);
  };
  return { length, point };
}

/** A candy-cane ring: the band's centre line as a rounded rectangle, and its red stripes. */
export type CaneShape = {
  x: number;
  y: number;
  width: number;
  height: number;
  radius: number;
  band: number;
  stripes: string;
};

/**
 * A candy-cane border. Each stripe is cut from the band itself and leans the same way all round,
 * so the stripes keep one width on the straights and the curves and the count closes the loop.
 */
export function candyCane(
  frame: Omit<SeasonArtFrame, 'seed'>,
  band: number,
  outset = 1,
): CaneShape {
  const inset = band / 2 - outset;
  const width = Math.max(band, frame.width - inset * 2);
  const height = Math.max(band, frame.height - inset * 2);
  const radius = clamp(frame.radius - inset, band / 2 + 0.5, Math.min(width, height) / 2);
  const ring = outline(inset, inset, width, height, radius);
  const count = Math.max(6, Math.round(ring.length / (band * 3.6)));
  const period = ring.length / count;
  const red = period * 0.5;
  const lean = band * 0.95;
  const cuts = 4;
  let stripes = '';
  for (let index = 0; index < count; index += 1) {
    const start = index * period;
    const outerEdge: Point[] = [];
    const innerEdge: Point[] = [];
    for (let cut = 0; cut <= cuts; cut += 1) {
      const s = start + (red * cut) / cuts;
      const [[ox, oy], [onx, ony]] = ring.point(s + lean / 2);
      const [[ix, iy], [inx, iny]] = ring.point(s - lean / 2);
      outerEdge.push([ox + (onx * band) / 2, oy + (ony * band) / 2]);
      innerEdge.push([ix - (inx * band) / 2, iy - (iny * band) / 2]);
    }
    const loop = [...outerEdge, ...innerEdge.reverse()];
    stripes += `M${loop.map(at).join('L')}Z`;
  }
  return { x: inset, y: inset, width, height, radius, band, stripes };
}

/** Leaning red stripes across a bar, for a meter's fill. */
export function candyStripes(width: number, height: number, stripe: number): string {
  const lean = height * 0.9;
  let path = '';
  for (let x = -lean - stripe; x < width + stripe; x += stripe * 2)
    path += `M${fixed(x + lean)} 0L${fixed(x + lean + stripe)} 0L${fixed(x + stripe)} ${fixed(height)}L${fixed(x)} ${fixed(height)}Z`;
  return path;
}

/** A closed outline that passes through every point: authored silhouettes keep their shape. */
function through(points: readonly Point[], pull = 1): string {
  const count = points.length;
  const get = (index: number) => points[((index % count) + count) % count] as Point;
  let path = `M${at(get(0))}`;
  for (let index = 0; index < count; index += 1) {
    const [before, from, to, after] = [get(index - 1), get(index), get(index + 1), get(index + 2)];
    const first: Point = [
      from[0] + ((to[0] - before[0]) / 6) * pull,
      from[1] + ((to[1] - before[1]) / 6) * pull,
    ];
    const second: Point = [
      to[0] - ((after[0] - from[0]) / 6) * pull,
      to[1] - ((after[1] - from[1]) / 6) * pull,
    ];
    path += `C${at(first)} ${at(second)} ${at(to)}`;
  }
  return `${path}Z`;
}

/**
 * The box of a drawing, in whole points, and the shift that puts the drawing's own points in it.
 * A drawing is never fitted to its box with a `viewBox`: a view's edges are rounded to the
 * screen's pixels, and fitting a wide, shallow drawing to a box that came out a fraction of a
 * point short would shrink the whole of it away from the component's corners.
 */
function artBox(left: number, top: number, right: number, bottom: number) {
  const x = Math.floor(left);
  const y = Math.floor(top);
  return {
    width: Math.max(1, Math.ceil(right) - x),
    height: Math.max(1, Math.ceil(bottom) - y),
    style: { position: 'absolute', left: x, top: y } as const,
    shift: `translate(${-x}, ${-y})`,
  };
}

type ArtProps = {
  /** The season's colours. */
  palette: SeasonPalette;
  /** Flat, opaque drawing with no shade, gradients or gloss (Reduce Transparency). @default false */
  flat?: boolean;
  /** Identifier for tests. */
  testID?: string;
};

export type SnowCapProps = ArtProps & SeasonArtFrame & { cut: SnowCut };

/**
 * Snow on a component's top edge, placed over its frame. The drips and mounds are mirrored in
 * right-to-left layouts, like the rest of the component.
 */
export function SnowCap({ palette, flat = false, testID, cut, ...frame }: SnowCapProps) {
  const id = useId();
  const shape = snowCap(frame, cut);
  const rtl = I18nManager.isRTL;
  // Room for the edge line; an `inside` cap never leaves its frame.
  const room = cut.fit === 'inside' ? 0 : 1;
  const box = artBox(
    (rtl ? frame.width - shape.right : shape.left) - room,
    shape.top - room,
    (rtl ? frame.width - shape.left : shape.right) + room,
    shape.bottom + room,
  );
  return (
    <Svg
      pointerEvents="none"
      testID={testID}
      width={box.width}
      height={box.height}
      style={box.style}
    >
      <G
        transform={
          rtl ? `${box.shift} translate(${fixed(frame.width)}, 0) scale(-1, 1)` : box.shift
        }
      >
        {flat ? null : (
          <Defs>
            <LinearGradient
              id={`${id}-snow`}
              gradientUnits="userSpaceOnUse"
              x1={0}
              y1={-cut.rise}
              x2={0}
              y2={cut.depth + cut.drip}
            >
              <Stop offset={0.18} stopColor={palette.snowShade} stopOpacity={0} />
              <Stop offset={1} stopColor={palette.snowShade} stopOpacity={0.62} />
            </LinearGradient>
          </Defs>
        )}
        {flat ? null : <Path d={shape.shade} fill={palette.snowShade} fillOpacity={0.55} />}
        {/* Flat snow keeps one opaque edge line, so it still shows on a white surface. */}
        <Path
          d={shape.body}
          fill={palette.snow}
          stroke={flat ? palette.snowShade : undefined}
          strokeWidth={flat ? 0.6 : undefined}
          strokeLinejoin="round"
        />
        {flat ? null : (
          <Path
            d={shape.body}
            fill={`url(#${id}-snow)`}
            stroke={palette.snowShade}
            strokeOpacity={0.72}
            strokeWidth={0.75}
            strokeLinejoin="round"
          />
        )}
      </G>
    </Svg>
  );
}

export type CandyCaneRingProps = ArtProps &
  Omit<SeasonArtFrame, 'seed'> & {
    /** The band's width, in points. */
    band: number;
  };

/** A candy-cane border around a pill-shaped control, over its edge and never over its label. */
export function CandyCaneRing({
  palette,
  flat = false,
  testID,
  band,
  ...frame
}: CandyCaneRingProps) {
  const cane = candyCane(frame, band);
  const box = artBox(-2, -2, frame.width + 2, frame.height + 2);
  const line = (grow: number, width: number, color: string, opacity: number) => (
    <Rect
      x={cane.x - grow}
      y={cane.y - grow}
      width={cane.width + grow * 2}
      height={cane.height + grow * 2}
      rx={cane.radius + grow}
      fill="none"
      stroke={color}
      strokeOpacity={opacity}
      strokeWidth={width}
    />
  );
  return (
    <Svg
      pointerEvents="none"
      testID={testID}
      width={box.width}
      height={box.height}
      style={box.style}
    >
      <G transform={box.shift}>
        {line(0, band, palette.caneWhite, 1)}
        <Path d={cane.stripes} fill={palette.caneRed} />
        {flat ? null : line(band * 0.2, band * 0.24, palette.caneWhite, 0.42)}
        {/* Hairlines on both edges keep the white stripes visible on a white page. */}
        {flat ? null : line(band / 2, 0.5, palette.caneRed, 0.42)}
        {flat ? null : line(-band / 2, 0.5, palette.caneRed, 0.3)}
      </G>
    </Svg>
  );
}

export type CandyStripesProps = ArtProps & { width: number; height: number };

/** Candy-cane stripes filling a bar; the caller clips them to the meter's fill. */
export function CandyStripes({ palette, flat = false, testID, width, height }: CandyStripesProps) {
  const stripe = clamp(height * 0.8, 4, 9);
  return (
    <Svg
      pointerEvents="none"
      testID={testID}
      width={Math.ceil(width)}
      height={Math.ceil(height)}
      style={{ position: 'absolute', left: 0, top: 0 }}
    >
      <Rect x={0} y={0} width={width} height={height} fill={palette.caneWhite} />
      <Path d={candyStripes(width, height, stripe)} fill={palette.caneRed} />
      {flat ? null : (
        <Rect
          x={0}
          y={height * 0.14}
          width={width}
          height={height * 0.24}
          fill={palette.caneWhite}
          fillOpacity={0.38}
        />
      )}
    </Svg>
  );
}

/** One holly leaf from its stem at the origin to its tip: three spines a side, scooped between. */
function hollyLeaf(length: number, half: number): { whole: string; upper: string } {
  // Each step: the scoop's control point, then the spine (or the tip) it reaches.
  const steps: readonly (readonly [number, number, number, number])[] = [
    [0.04, 0.7, 0.21, 0.84],
    [0.36, 0.36, 0.5, 1],
    [0.64, 0.36, 0.78, 0.76],
    [0.9, 0.16, 1, 0],
  ];
  const curve = (cx: number, cy: number, x: number, y: number) =>
    `Q${fixed(cx * length)} ${fixed(cy * half)} ${fixed(x * length)} ${fixed(y * half)}`;
  const upper = steps.map(([cx, cy, x, y]) => curve(cx, -cy, x, -y)).join('');
  const lower = steps
    .map(([cx, cy], index) => {
      const before = steps[index - 1];
      return curve(cx, cy, before?.[2] ?? 0, before?.[3] ?? 0);
    })
    .reverse()
    .join('');
  return { whole: `M0 0${upper}${lower}Z`, upper: `M0 0${upper}Z` };
}

/** Turn, length and half-width of each leaf, fanned round the berries. */
const HOLLY_LEAVES: readonly (readonly [number, number, number])[] = [
  [186, 21, 5.4],
  [82, 16.5, 5],
  [-30, 10, 4],
];
const HOLLY_BERRIES: readonly Point[] = [
  [-2, -2.3],
  [2.5, 0.4],
  [-1.5, 2.7],
];

export type HollySprigProps = ArtProps & {
  /** The frame's width, to place the sprig at its end. */
  width: number;
  /** Where the berries sit, measured from the frame's top end corner. @default { x: 17, y: 11.5 } */
  inset?: { x: number; y: number };
  /** The sprig's size; 1 suits a card with 16pt padding. @default 1 */
  scale?: number;
};

/** Three holly leaves and three berries for a frame's top end corner; it mirrors in right-to-left. */
export function HollySprig({
  palette,
  flat = false,
  testID,
  width,
  inset = { x: 17, y: 11.5 },
  scale = 1,
}: HollySprigProps) {
  const rtl = I18nManager.isRTL;
  // The box holds the longest leaf on the inner side and the short one towards the corner.
  const inner = 24 * scale;
  const outer = 15 * scale;
  const anchor = rtl ? inset.x : width - inset.x;
  const left = rtl ? anchor - outer : anchor - inner;
  const top = inset.y - 15 * scale;
  const size = inner + outer;
  const box = artBox(left, top, left + size, top + size);
  return (
    <Svg
      pointerEvents="none"
      testID={testID}
      width={box.width}
      height={box.height}
      style={box.style}
    >
      <G
        transform={`${box.shift} translate(${fixed(anchor)}, ${fixed(inset.y)}) scale(${rtl ? -scale : scale}, ${scale})`}
      >
        {HOLLY_LEAVES.map(([turn, length, half]) => {
          const leaf = hollyLeaf(length, half);
          return (
            <G key={turn} transform={`rotate(${turn})`}>
              <Path d={leaf.whole} fill={palette.holly} />
              {flat ? null : <Path d={leaf.upper} fill={palette.snow} fillOpacity={0.16} />}
              <Path
                d={`M2 0L${fixed(length * 0.88)} 0`}
                stroke={palette.snow}
                strokeOpacity={flat ? 1 : 0.4}
                strokeWidth={0.6}
                strokeLinecap="round"
              />
            </G>
          );
        })}
        {HOLLY_BERRIES.map(([x, y]) => (
          <G key={`${x}:${y}`}>
            <Circle cx={x} cy={y} r={2.9} fill={palette.berry} />
            {flat ? null : (
              <Circle cx={x - 0.9} cy={y - 1} r={0.85} fill={palette.snow} fillOpacity={0.8} />
            )}
          </G>
        ))}
      </G>
    </Svg>
  );
}

export type SeasonBellProps = ArtProps & {
  /** The frame's width, to hang the bell at its end. */
  width: number;
  /** Where the bell hangs from, measured from the frame's top end corner. @default { x: 56, y: 1 } */
  inset?: { x: number; y: number };
  /** The bell's height, in points. @default 19 */
  size?: number;
};

/** A small bell with a highlight, hung from a frame's top end corner; it mirrors in right-to-left. */
export function SeasonBell({
  palette,
  flat = false,
  testID,
  width,
  inset = { x: 56, y: 1 },
  size = 19,
}: SeasonBellProps) {
  const rtl = I18nManager.isRTL;
  const unit = size / 22;
  const box = size * 1.3;
  const anchor = rtl ? inset.x : width - inset.x;
  const left = anchor - box / 2;
  const top = inset.y - 1;
  const frame = artBox(left, top, left + box, top + box);
  return (
    <Svg
      pointerEvents="none"
      testID={testID}
      width={frame.width}
      height={frame.height}
      style={frame.style}
    >
      <G
        transform={`${frame.shift} translate(${fixed(anchor)}, ${fixed(inset.y)}) scale(${rtl ? -unit : unit}, ${unit}) rotate(-13)`}
      >
        <Circle cx={0} cy={2.1} r={1.9} fill="none" stroke={palette.bellShade} strokeWidth={1.3} />
        <Circle cx={0} cy={20.1} r={2.1} fill={palette.bellShade} />
        <Path
          d="M0 3.4C-4.3 3.4-6.2 7-6.2 10.8C-6.2 13.9-6.9 15.7-8.9 17.4C-9.6 18-9.2 19-8.3 19L8.3 19C9.2 19 9.6 18 8.9 17.4C6.9 15.7 6.2 13.9 6.2 10.8C6.2 7 4.3 3.4 0 3.4Z"
          fill={palette.bell}
        />
        {flat ? null : (
          <Path
            d="M1.6 3.6C4.9 4.4 6.2 7.6 6.2 10.8C6.2 13.9 6.9 15.7 8.9 17.4C9.6 18 9.2 19 8.3 19L3.4 19C4.2 14 3.9 8.4 1.6 3.6Z"
            fill={palette.bellShade}
            fillOpacity={0.5}
          />
        )}
        <Path
          d="M-8.6 16.9L8.6 16.9"
          stroke={palette.bellShade}
          strokeWidth={1.1}
          strokeLinecap="round"
        />
        {flat ? null : (
          <Path
            d="M-3.4 6.6C-4.1 8-4.3 9.6-4.3 11.4"
            fill="none"
            stroke={palette.snow}
            strokeOpacity={0.8}
            strokeWidth={1.3}
            strokeLinecap="round"
          />
        )}
      </G>
    </Svg>
  );
}

export type SeasonStar = {
  /** The star's centre, in points. */
  x: number;
  y: number;
  /** Half the star's long axis, in points. */
  size: number;
  /** The short axis as a share of the long one. @default 0.6 */
  squat?: number;
  /** Degrees the star leans. @default 0 */
  turn?: number;
  /** How strongly the star shows, from 0 to 1. @default 1 */
  glow?: number;
  /** Draw the whole star in the centre's pale colour: a white star among the gold. @default false */
  pale?: boolean;
};

/**
 * A four-point sparkle star round the origin: a long axis and a shorter one, with sides drawn in
 * towards the centre so each point is a fine spike.
 */
export function sparkleStar(size: number, squat = 0.6): string {
  const long = Math.max(0, size);
  const short = long * squat;
  const waist = long * 0.15;
  const tips: readonly Point[] = [
    [0, -long],
    [short, 0],
    [0, long],
    [-short, 0],
  ];
  return (
    tips
      .map((tip, index) => {
        const next = tips[(index + 1) % 4] as Point;
        const pinch: Point = [
          Math.sign(tip[0] + next[0]) * waist,
          Math.sign(tip[1] + next[1]) * waist,
        ];
        return `${index === 0 ? `M${at(tip)}` : ''}Q${at(pinch)} ${at(next)}`;
      })
      .join('') + 'Z'
  );
}

export type SeasonStarsProps = {
  /** The stars to draw, each placed in the box's own points. */
  stars: readonly SeasonStar[];
  /** The box the stars are placed in, in points. */
  width: number;
  height: number;
  /** The colour of the points, such as a warm gold. */
  color: string;
  /** The colour of the soft centre. @default white from the season's snow */
  core?: string;
  /**
   * A deeper colour drawn round each star as a fine line, so a pale star still shows on a light
   * screen. @default no line
   */
  edge?: string;
  /** Identifier for tests. */
  testID?: string;
};

/**
 * A still handful of four-point sparkle stars in one drawing: a glint of gold with a soft pale
 * centre. Nothing here moves; a parent fades or scales the whole batch.
 */
export function SeasonStars({ stars, width, height, color, core, edge, testID }: SeasonStarsProps) {
  const centre = core ?? SEASON_PALETTE.light.snow;
  return (
    <Svg
      pointerEvents="none"
      testID={testID}
      width={Math.max(1, Math.ceil(width))}
      height={Math.max(1, Math.ceil(height))}
    >
      {stars.map((star, index) => (
        <G
          key={index}
          opacity={star.glow ?? 1}
          transform={`translate(${fixed(star.x)}, ${fixed(star.y)}) rotate(${fixed(star.turn ?? 0)})`}
        >
          <Path
            d={sparkleStar(star.size, star.squat)}
            fill={star.pale ? centre : color}
            stroke={edge}
            strokeWidth={edge ? 0.6 : undefined}
            strokeLinejoin="round"
          />
          <Circle cx={0} cy={0} r={star.size * 0.14} fill={centre} fillOpacity={0.92} />
        </G>
      ))}
    </Svg>
  );
}

/** One reindeer's head, neck and body in full flight, facing right; its legs are drawn apart. */
const REINDEER = through(
  [
    [-15.6, -8.2],
    [-12.4, -5.8],
    [-6, -5],
    [0.5, -4.4],
    [5.4, -6],
    [8.4, -11],
    [10.4, -15.8],
    [9, -20],
    [12.4, -18.2],
    [15.4, -17.8],
    [19.4, -15.8],
    [21.4, -14],
    [20, -12.2],
    [16.2, -12],
    [14.4, -8.4],
    [13.6, -3.4],
    [14, 0.6],
    [12.4, 3.6],
    [7.6, 5.4],
    [0, 5.9],
    [-6, 5],
    [-11.6, 5.2],
    [-15.4, 3],
    [-16.4, -0.8],
    [-14.4, -3.4],
  ],
  0.9,
);

/**
 * A tapering limb as one filled outline: a centre line with a half-width at each point, rounded
 * at the tip. Antlers and legs are built from these, so they stay solid shapes at any size.
 */
function tapered(centre: readonly Point[], widths: readonly number[]): string {
  const last = centre.length - 1;
  const sides = centre.map((point, index) => {
    const before = centre[Math.max(0, index - 1)] as Point;
    const after = centre[Math.min(last, index + 1)] as Point;
    const length = Math.hypot(after[0] - before[0], after[1] - before[1]) || 1;
    const normal: Point = [-(after[1] - before[1]) / length, (after[0] - before[0]) / length];
    const half = widths[index] ?? 0;
    return {
      left: [point[0] + normal[0] * half, point[1] + normal[1] * half] as Point,
      right: [point[0] - normal[0] * half, point[1] - normal[1] * half] as Point,
    };
  });
  return through(
    [...sides.map((side) => side.left), ...sides.map((side) => side.right).reverse()],
    0.8,
  );
}

/**
 * The legs at mid stride, each pair as its own drawing so it can swing: the fore legs reach
 * ahead from the shoulder and the hind legs trail from the hip. Both hang from one line under
 * the body, `LEG_LINE` below the reindeer's own centre.
 */
const LEG_LINE = 2.4;
const FORE_LEGS = [
  tapered(
    [
      [11.6, 0.4],
      [14.6, 5],
      [17.2, 9.6],
      [18.4, 14.2],
      [19.6, 15.6],
    ],
    [2.9, 2, 1.25, 1.05, 0.8],
  ),
  tapered(
    [
      [9, 1.6],
      [10.4, 6.4],
      [11.6, 10.4],
      [10.4, 14.6],
      [10.8, 16.2],
    ],
    [2.5, 1.8, 1.2, 1, 0.75],
  ),
].join('');
const HIND_LEGS = [
  tapered(
    [
      [-12.2, 0.2],
      [-13.4, 5.2],
      [-17.4, 8.6],
      [-19.6, 12.8],
      [-21.4, 13.8],
    ],
    [3.4, 2.4, 1.4, 1.05, 0.8],
  ),
  tapered(
    [
      [-9.6, 1.8],
      [-9.4, 6.6],
      [-12.2, 10],
      [-12.6, 14.4],
      [-13.8, 15.8],
    ],
    [2.9, 2, 1.3, 1, 0.75],
  ),
].join('');

/** One antler: a beam that sweeps back over the neck, with a brow tine and two upright tines. */
const ANTLER = [
  tapered(
    [
      [12.6, -17],
      [12.2, -20.6],
      [10.6, -24],
      [7.6, -26.6],
      [3.6, -27.8],
      [0.4, -27.2],
    ],
    [1.5, 1.4, 1.25, 1.1, 0.9, 0.55],
  ),
  tapered(
    [
      [12.4, -19.4],
      [14.8, -21.6],
      [16.6, -24.6],
    ],
    [1.15, 0.95, 0.5],
  ),
  tapered(
    [
      [10.8, -23.4],
      [12, -27],
      [12.2, -30.4],
    ],
    [1.1, 0.9, 0.5],
  ),
  tapered(
    [
      [6.8, -26.6],
      [6.6, -30],
      [5.4, -32.8],
    ],
    [1.05, 0.85, 0.5],
  ),
].join('');

/** The sleigh's car: a high back that rolls over, a low dash that rolls forward. */
const SLEIGH_CAR =
  'M-20 8C-24 1-25-8-20.5-13.5C-19-15.2-16.4-14.4-16.8-12.2C-17.6-7.5-15-3.2-9-3L8-3C13-3 16.5-6 17.5-10.5C18-13 21.6-13 21.8-10.2C22.4-2 18 8 10 8Z';
/** The runner, ending in a scroll at the front. */
const SLEIGH_RUNNER =
  'M-24 11.5C-26 13.5-24.5 15.5-22 15.5L14 15.5C22 15.5 27.5 10.5 26 5C25 1.6 20.4 2 21 5.4C21.3 7 23 7.2 23.4 6';

/** The drawing's own box; every measure of the sleigh is in these units. */
const SLEIGH_BOX = { width: 240, height: 80 } as const;
/** Degrees the whole team climbs. */
const SLEIGH_CLIMB = 9;
const SLEIGH_SLOPE = Math.tan((SLEIGH_CLIMB * Math.PI) / 180);
/** How large a reindeer is drawn against its own outline. */
const REINDEER_SCALE = 0.86;
/** Where each reindeer stands, on one line that climbs with the team. */
const TEAM: readonly Point[] = [0, 48, 96].map((ahead): Point => [
  104 + ahead,
  47 - ahead * SLEIGH_SLOPE,
]);
const reindeerAt = ([x, y]: Point) =>
  `translate(${fixed(x)}, ${fixed(y)}) rotate(${-SLEIGH_CLIMB}) scale(${REINDEER_SCALE})`;
/**
 * How far the line the legs hang from lies below the middle of the box, half way along it. A leg
 * layer is moved down by this much, so the line runs through the layer's own centre and a shear
 * along it swings every reindeer's legs from the body at once.
 */
const LEG_DROP = (() => {
  const climb = (SLEIGH_CLIMB * Math.PI) / 180;
  const [x, y] = TEAM[1] as Point;
  const onLine: Point = [
    x + LEG_LINE * REINDEER_SCALE * Math.sin(climb),
    y + LEG_LINE * REINDEER_SCALE * Math.cos(climb),
  ];
  return onLine[1] + (onLine[0] - SLEIGH_BOX.width / 2) * SLEIGH_SLOPE - SLEIGH_BOX.height / 2;
})();
/** Degrees the legs swing each way from mid stride. */
const GALLOP_SWING = 17;
/** How far the hind legs trail the fore legs, as a share of one stride. */
const GALLOP_LAG = 0.14;
/** Strides to one ambient cycle on the sleigh's own clock: about two and a half a second. */
const GALLOP_PACE = 4;

export type SeasonSleighProps = {
  /** The drawing's width, in points; its height is a third of that. @default 120 */
  width?: number;
  /** The silhouette's colour. @default the theme's foreground */
  color?: string;
  /**
   * A second colour for the sleigh's car and the driver's coat and hat, such as a festive red.
   * Without it the whole drawing is one silhouette.
   * @default the silhouette's colour
   */
  accent?: string;
  /** Fly towards the start edge instead of the end. @default the layout direction */
  mirrored?: boolean;
  /**
   * Swing the reindeer's legs in a small gallop: the fore legs and the hind legs each move as one
   * layer, out of step. Nothing moves under Reduce Motion.
   * @default false
   */
  galloping?: boolean;
  /**
   * A clock for the gallop to follow instead of its own: a shared value that counts strides, one
   * for each whole number. A parent that already animates the flight passes its own, so the legs
   * start no second clock. It is read only while `galloping` is on.
   * @default the sleigh's own clock
   */
  stride?: SharedValue<number>;
  /**
   * Strides to each whole number of `stride`: a parent whose clock runs once from 0 to 1 sets how
   * many strides that run holds. It has no effect on the sleigh's own clock.
   * @default 1
   */
  strides?: number;
  /** The feel the gallop's own clock takes its pace from. @default the app's feel */
  motion?: MotionOverride;
  /** Identifier for tests. */
  testID?: string;
};

type LegsProps = { fill: string; legs: string };

/** One pair of legs for every reindeer of the team. */
function TeamLegs({ fill, legs }: LegsProps) {
  return TEAM.map((place) => (
    <G key={place[0]} transform={reindeerAt(place)}>
      <Path d={legs} fill={fill} />
    </G>
  ));
}

type GallopProps = Pick<SeasonSleighProps, 'stride' | 'strides' | 'motion' | 'testID'> & {
  fill: string;
  width: number;
};

/** The two leg layers of a galloping team: two animated transforms, whatever the team's size. */
function SleighGallop({ fill, width, stride, strides = 1, motion, testID }: GallopProps) {
  const height = width / 3;
  const own = stride === undefined;
  const { ref, phase, reduced } = useAmbientMotion(own, motion, {
    linear: true,
    speed: GALLOP_PACE,
  });
  // A shear along the line the team climbs: each hoof swings ahead or back and the hip stays put.
  const swing = (lag: number, way: number) => {
    'worklet';
    const turn = reduced ? 0 : ((stride ? stride.get() * strides : phase.get()) - lag) * TAU;
    return {
      transform: [
        { rotate: `${-SLEIGH_CLIMB}deg` },
        { skewX: `${way * GALLOP_SWING * Math.sin(turn)}deg` },
        { rotate: `${SLEIGH_CLIMB}deg` },
      ],
    };
  };
  const fore = useAnimatedStyle(() => swing(0, 1));
  const hind = useAnimatedStyle(() => swing(GALLOP_LAG, -1));
  const drop = (LEG_DROP * width) / SLEIGH_BOX.width;
  const layer = { position: 'absolute', left: 0, top: drop, width, height } as const;
  const view = `0 ${fixed(LEG_DROP)} ${SLEIGH_BOX.width} ${SLEIGH_BOX.height}`;
  return (
    <View
      ref={ref}
      pointerEvents="none"
      style={{ position: 'absolute', left: 0, top: 0, width, height }}
    >
      <Animated.View testID={testID ? `${testID}-hind` : undefined} style={[layer, hind]}>
        <Svg width={width} height={height} viewBox={view}>
          <TeamLegs fill={fill} legs={HIND_LEGS} />
        </Svg>
      </Animated.View>
      <Animated.View testID={testID ? `${testID}-fore` : undefined} style={[layer, fore]}>
        <Svg width={width} height={height} viewBox={view}>
          <TeamLegs fill={fill} legs={FORE_LEGS} />
        </Svg>
      </Animated.View>
    </View>
  );
}

/**
 * A sleigh with its driver and three reindeer in full flight, as one flat silhouette. It keeps
 * a 3:1 box, so `width` alone sizes it. Still by default; `galloping` swings the legs.
 */
export function SeasonSleigh({
  width = 120,
  color,
  accent,
  mirrored,
  galloping = false,
  stride,
  strides,
  motion,
  testID,
}: SeasonSleighProps) {
  const foreground = useCSSVariable('--color-foreground');
  const fill = color ?? (typeof foreground === 'string' ? foreground : 'currentColor');
  const bright = accent ?? fill;
  const flip = mirrored ?? I18nManager.isRTL;
  const height = width / 3;
  const line = {
    fill: 'none',
    stroke: fill,
    strokeLinecap: 'round',
    strokeLinejoin: 'round',
  } as const;
  const [, middle, lead] = TEAM as readonly [Point, Point, Point];
  return (
    <View
      pointerEvents="none"
      testID={testID}
      style={{ width, height, transform: flip ? [{ scaleX: -1 }] : undefined }}
    >
      <Svg width={width} height={height} viewBox={`0 0 ${SLEIGH_BOX.width} ${SLEIGH_BOX.height}`}>
        <Path
          d={`M50 45.5C74 47 96 43.5 112 37M50 45.5C92 43 136 37 ${fixed(middle[0] + 10)} ${fixed(middle[1] - 10)}M50 45.5C104 40 170 30 ${fixed(lead[0] + 12)} ${fixed(lead[1] - 10)}`}
          {...line}
          strokeWidth={1.1}
        />
        <G transform={`translate(38, 58) rotate(${-SLEIGH_CLIMB})`}>
          <Path d={SLEIGH_RUNNER} {...line} strokeWidth={1.8} />
          <Path d="M-13 15.5L-12 8M6 15.5L5 8" {...line} strokeWidth={1.6} />
          <Path d={SLEIGH_CAR} fill={bright} />
          <G transform="translate(-12.4, -9.6) rotate(-14)">
            <Ellipse cx={0} cy={0} rx={6.4} ry={7.6} fill={fill} />
          </G>
          <Path d="M-16.8 -15.4L-17.2 -20.4L-12.8 -20.2L-12 -15.6Z" fill={fill} />
          <Ellipse cx={0.2} cy={-8.2} rx={6.4} ry={7.4} fill={bright} />
          <Circle cx={3.4} cy={-18.4} r={3.9} fill={fill} />
          <Path d="M0.6 -16.6L9.6 -16.2C9.2 -11.8 5 -10.2 1.4 -12.2Z" fill={fill} />
          <Path
            d="M7.7 -21C7 -25.4 2.4 -28-2.4 -27C-4.6 -26.6-6.4 -26.2-8 -25.4L-7.4 -23.6C-5 -24.4-2.4 -24-0.8 -19.6Z"
            fill={bright}
          />
          <Circle cx={-8.6} cy={-24.4} r={2.2} fill={fill} />
          <Path d="M3 -11.6L12.4 -9.6" {...line} stroke={bright} strokeWidth={2.7} />
        </G>
        {TEAM.map((place, index) => (
          <G key={place[0]} transform={reindeerAt(place)}>
            <Path d={REINDEER} fill={fill} />
            <Path d={ANTLER} fill={fill} />
            {/* The far antler leans forward of the near one, a little smaller, so the pair reads as a V. */}
            <G transform="translate(13.4, -16.6)">
              <G transform={index === 1 ? 'rotate(19) scale(0.86)' : 'rotate(16) scale(0.88)'}>
                <G transform="translate(-12.6, 17)">
                  <Path d={ANTLER} fill={fill} />
                </G>
              </G>
            </G>
          </G>
        ))}
        {/* A still team keeps its legs in the one drawing; a galloping one moves them to two layers. */}
        {galloping ? null : (
          <>
            <TeamLegs fill={fill} legs={HIND_LEGS} />
            <TeamLegs fill={fill} legs={FORE_LEGS} />
          </>
        )}
      </Svg>
      {galloping ? (
        <SleighGallop
          fill={fill}
          width={width}
          stride={stride}
          strides={strides}
          motion={motion}
          testID={testID}
        />
      ) : null}
    </View>
  );
}
