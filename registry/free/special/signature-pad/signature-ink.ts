// swipeui:signature-pad@1.0.0
/** One sample of a stroke: a position in the pad's own points, and milliseconds since the pen landed. */
export type SignaturePoint = { x: number; y: number; t: number };
/** One pen-down to pen-up line. */
export type SignatureStroke = { points: SignaturePoint[] };

/** How ink is drawn from points. */
export type InkOptions = {
  /** The thinnest the ink gets, at speed. In points. */
  minWidth: number;
  /** The thickest the ink gets, at rest. In points. */
  maxWidth: number;
  /** Thin the ink as the pen speeds up. Off draws a steady line halfway between the widths. */
  thinning: boolean;
};

/** The pen speed, in points per millisecond, at which ink is thinnest. */
export const INK_FAST = 2.2;
/** How far the width moves toward its target at each point, so it never jumps. */
export const INK_EASE = 0.35;
/** Points closer than this to the last one are skipped. In points. */
export const INK_GAP = 1.5;

function fix(value: number) {
  'worklet';
  return Math.round(value * 100) / 100;
}

/** The width a stroke starts at, and keeps with thinning off. */
export function inkRest(min: number, max: number) {
  'worklet';
  return (min + max) / 2;
}

/** The ink's width at a new point, eased from the width before it. */
export function inkWidth(
  previous: number,
  distance: number,
  elapsed: number,
  min: number,
  max: number,
  thinning: boolean,
) {
  'worklet';
  if (!thinning) return inkRest(min, max);
  const speed = elapsed > 0 ? distance / elapsed : 0;
  const target = max - (max - min) * Math.min(1, speed / INK_FAST);
  return previous + (target - previous) * INK_EASE;
}

/** A filled dot: where a stroke starts, and the round join at every point. */
export function inkDot(x: number, y: number, radius: number) {
  'worklet';
  const r = fix(radius);
  return `M${fix(x - radius)} ${fix(y)}a${r} ${r} 0 1 0 ${fix(radius * 2)} 0a${r} ${r} 0 1 0 ${fix(-radius * 2)} 0Z`;
}

/**
 * The filled outline of one segment: a four-sided shape from one width to the next, closed with a
 * dot at its far end. Every piece winds the same way, so overlapping pieces never cut holes.
 */
export function inkSegment(x0: number, y0: number, r0: number, x1: number, y1: number, r1: number) {
  'worklet';
  const length = Math.hypot(x1 - x0, y1 - y0);
  if (length === 0) return inkDot(x1, y1, r1);
  const nx = -(y1 - y0) / length;
  const ny = (x1 - x0) / length;
  return (
    `M${fix(x0 + nx * r0)} ${fix(y0 + ny * r0)}` +
    `L${fix(x1 + nx * r1)} ${fix(y1 + ny * r1)}` +
    `L${fix(x1 - nx * r1)} ${fix(y1 - ny * r1)}` +
    `L${fix(x0 - nx * r0)} ${fix(y0 - ny * r0)}Z` +
    inkDot(x1, y1, r1)
  );
}

/** The filled outline of a whole stroke, as SVG path data. */
export function strokePath(stroke: SignatureStroke, options: InkOptions) {
  const { minWidth, maxWidth, thinning } = options;
  const [first, ...rest] = stroke.points;
  if (!first) return '';
  let width = inkRest(minWidth, maxWidth);
  let path = inkDot(first.x, first.y, width / 2);
  let last = first;
  for (const point of rest) {
    const next = inkWidth(
      width,
      Math.hypot(point.x - last.x, point.y - last.y),
      point.t - last.t,
      minWidth,
      maxWidth,
      thinning,
    );
    path += inkSegment(last.x, last.y, width / 2, point.x, point.y, next / 2);
    width = next;
    last = point;
  }
  return path;
}

export const DEFAULT_INK: InkOptions = { minWidth: 1.5, maxWidth: 4.5, thinning: true };

/**
 * One SVG path for a whole signature: fill it, don't stroke it. Store it, or draw it anywhere with
 * `<Path d={toSvgPath(strokes)} fill="black" />` in a viewBox the size of the pad.
 */
export function toSvgPath(strokes: readonly SignatureStroke[], options: Partial<InkOptions> = {}) {
  const ink = { ...DEFAULT_INK, ...options };
  return strokes.map((stroke) => strokePath(stroke, ink)).join('');
}

/** Turns the flat `[x, y, t, …]` list the pen gathers into points. */
export function pointsFrom(flat: readonly number[]) {
  const points: SignaturePoint[] = [];
  for (let index = 0; index + 2 < flat.length; index += 3)
    points.push({ x: flat[index] ?? 0, y: flat[index + 1] ?? 0, t: flat[index + 2] ?? 0 });
  return points;
}
