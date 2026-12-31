// swipeui:icon-effect@1.0.0
/**
 * The outlines icon effects bend, cut and draw. Every function is a pure worklet but `shape`, which
 * measures an icon once on the JS thread. Points run clockwise on a screen, where y goes down.
 */
import { clamp, lerp, num, seg } from '@/components/swipeui/effects/icon-effect-math';
import type { Point } from '@/components/swipeui/effects/icon-effect-math';

/** One cubic curve from the place before it: its two handles, then where it ends. */
export type IconSegment = readonly [
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  x: number,
  y: number,
];

/** One stroke of a path, as cubic curves. */
export type IconRun = {
  /** Where the pen comes down. */
  start: Point;
  /** The curves after it. */
  segs: readonly IconSegment[];
  /** Whether it ends where it began. */
  closed: boolean;
};

/** The box round some points. */
export type IconBox = {
  left: number;
  top: number;
  right: number;
  bottom: number;
  width: number;
  height: number;
  /** The middle, across. */
  cx: number;
  /** The middle, down. */
  cy: number;
};

/** A closed icon, measured. */
export type IconShape = {
  /** Its path, as it was given. */
  d: string;
  /** The same path as cubic curves, cut fine enough for `warp` to bend. */
  runs: readonly IconRun[];
  /** 64 even points round it, clockwise from the top middle. */
  points: readonly Point[];
  /** The box it fills, without the stroke. */
  box: IconBox;
  /** Where a line down its middle first meets it: a heart's notch, a star's point. */
  top: Point;
  /** Its lowest place. */
  tip: Point;
};

/** A place on an outline, and the way the outline runs there. */
export type IconSpot = {
  x: number;
  y: number;
  /** Degrees: 0 runs to the right, 90 down. */
  angle: number;
};

// ---- Points --------------------------------------------------------------------------------------

/** The point at an index, or `[0, 0]` where the list has none. */
export function pointAt(points: readonly Point[], index: number): Point {
  'worklet';
  return points[index] ?? [0, 0];
}

/** The box round some points. */
export function bounds(points: readonly Point[]): IconBox {
  'worklet';
  let left = Infinity;
  let top = Infinity;
  let right = -Infinity;
  let bottom = -Infinity;
  for (const [x, y] of points) {
    left = Math.min(left, x);
    right = Math.max(right, x);
    top = Math.min(top, y);
    bottom = Math.max(bottom, y);
  }
  return {
    left,
    top,
    right,
    bottom,
    width: right - left,
    height: bottom - top,
    cx: (left + right) / 2,
    cy: (top + bottom) / 2,
  };
}

/** The place `s` along closed points. One lap is 0 to 1, and it goes round again past either end. */
export function at(points: readonly Point[], s: number): IconSpot {
  'worklet';
  const n = points.length;
  const along = (((s % 1) + 1) % 1) * n;
  const i = Math.floor(along) % n;
  const p = along - Math.floor(along);
  const a = pointAt(points, i);
  const b = pointAt(points, (i + 1) % n);
  return {
    x: lerp(a[0], b[0], p),
    y: lerp(a[1], b[1], p),
    angle: (Math.atan2(b[1] - a[1], b[0] - a[0]) * 180) / Math.PI,
  };
}

/** Whether (x, y) is inside the closed points. */
export function inside(points: readonly Point[], x: number, y: number): boolean {
  'worklet';
  let hit = false;
  for (let i = 0; i < points.length; i++) {
    const [ax, ay] = pointAt(points, i);
    const [bx, by] = pointAt(points, (i + points.length - 1) % points.length);
    if (ay > y !== by > y && x < ((bx - ax) * (y - ay)) / (by - ay) + ax) hit = !hit;
  }
  return hit;
}

/** Closed clockwise points pushed outward by `by`, or inward if it is negative. */
export function offset(points: readonly Point[], by: number): Point[] {
  'worklet';
  const n = points.length;
  return points.map((p, i) => {
    const a = pointAt(points, (i - 1 + n) % n);
    const b = pointAt(points, (i + 1) % n);
    const long = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    return [p[0] + ((b[1] - a[1]) / long) * by, p[1] - ((b[0] - a[0]) / long) * by];
  });
}

/** Two lists of as many points, blended. */
export function mixPoints(a: readonly Point[], b: readonly Point[], t: number): Point[] {
  'worklet';
  return a.map((p, i) => {
    const q = b[i] ?? p;
    return [lerp(p[0], q[0], t), lerp(p[1], q[1], t)];
  });
}

/** How long a line of points is. `closed` counts the way back to the first. */
export function length(points: readonly Point[], closed = false): number {
  'worklet';
  let sum = 0;
  for (let i = 1; i < points.length + (closed ? 1 : 0); i++) {
    const a = pointAt(points, i - 1);
    const b = pointAt(points, i % points.length);
    sum += Math.hypot(b[0] - a[0], b[1] - a[1]);
  }
  return sum;
}

/** The length of a line up to each of its points. */
function reaches(line: readonly Point[]): number[] {
  'worklet';
  const sums = [0];
  let sum = 0;
  for (let i = 1; i < line.length; i++) {
    const a = pointAt(line, i - 1);
    const b = pointAt(line, i);
    sum += Math.hypot(b[0] - a[0], b[1] - a[1]);
    sums.push(sum);
  }
  return sums;
}

/** `n` points along a line, evenly spaced by length. A closed one doesn't repeat its first. */
export function resample(points: readonly Point[], n: number, closed = false): Point[] {
  'worklet';
  const line = closed ? points.concat([pointAt(points, 0)]) : points;
  const sums = reaches(line);
  const total = sums[sums.length - 1] ?? 0;
  const out: Point[] = [];
  let j = 1;
  for (let i = 0; i < n; i++) {
    const want = (total * i) / (closed ? n : n - 1);
    while (j < sums.length - 1 && (sums[j] ?? 0) < want) j++;
    const p = seg(want, sums[j - 1] ?? 0, sums[j] ?? 0);
    const a = pointAt(line, j - 1);
    const b = pointAt(line, j);
    out.push([lerp(a[0], b[0], p), lerp(a[1], b[1], p)]);
  }
  return out;
}

/**
 * The part of a line between two shares of its length, as an open line that keeps the corners in
 * between. On a closed one `a` and `b` may run past 0 and 1: `trim(points, 0.8, 1.3, true)` crosses
 * the start. Nothing between them gives the one place twice, which a round cap draws as a dot.
 */
export function trim(points: readonly Point[], a: number, b: number, closed = false): Point[] {
  'worklet';
  const line = closed ? points.concat([pointAt(points, 0)]) : points;
  const last = line.length - 1;
  const sums = reaches(line);
  const total = sums[last] ?? 0;
  const spot = (s: number): Point => {
    const want = (closed ? s - Math.floor(s) : s) * total;
    let j = 1;
    while (j < last && (sums[j] ?? 0) < want) j++;
    const p = seg(want, sums[j - 1] ?? 0, sums[j] ?? 0);
    const from = pointAt(line, j - 1);
    const to = pointAt(line, j);
    return [lerp(from[0], to[0], p), lerp(from[1], to[1], p)];
  };
  const from = closed ? a : clamp(a);
  const to = Math.max(from, closed ? b : clamp(b));
  const near = 1e-6;
  const out = [spot(from)];
  if (total > 0) {
    const lastLap = closed ? Math.floor(to) : 0;
    for (let lap = closed ? Math.floor(from) : 0; lap <= lastLap; lap++) {
      for (let i = closed ? 0 : 1; i < last; i++) {
        const s = lap + (sums[i] ?? 0) / total;
        if (s > from + near && s < to - near) out.push(pointAt(line, i));
      }
    }
  }
  out.push(spot(to));
  return out;
}

/**
 * A closed shape cut at share `s`: an open line that starts and ends there, ready to be pulled out
 * straight. It has one point more than the shape (the cut is in it twice), or `n` even points. A
 * shape runs clockwise, so cut at the top it leaves to the right: open it into a line written from
 * right to left, or it crosses itself on the way.
 */
export function open(points: readonly Point[], s = 0, n?: number): Point[] {
  'worklet';
  return resample(trim(points, s, s + 1, true), n ?? points.length + 1);
}

/** Twice the area inside closed points: positive when they run clockwise. */
function turning(points: readonly Point[]): number {
  'worklet';
  let sum = 0;
  points.forEach((a, i) => {
    const b = pointAt(points, (i + 1) % points.length);
    sum += a[0] * b[1] - b[0] * a[1];
  });
  return sum;
}

/**
 * `b`'s points in the order that suits `a`: turned round, reversed if they run the other way, and as
 * many as `a` has. `mixPoints(a, match(a, b), t)` then travels least. It is slow: call it in `make`.
 */
export function match(a: readonly Point[], b: readonly Point[]): Point[] {
  'worklet';
  const n = a.length;
  const list = b.length === n ? b.slice() : resample(b, n, true);
  if (turning(a) * turning(list) < 0) list.reverse();
  let best = 0;
  let least = Infinity;
  for (let shift = 0; shift < n; shift++) {
    let sum = 0;
    for (let i = 0; i < n; i++) {
      const p = pointAt(a, i);
      const q = pointAt(list, (i + shift) % n);
      sum += (p[0] - q[0]) ** 2 + (p[1] - q[1]) ** 2;
    }
    if (sum < least - 1e-9) {
      least = sum;
      best = shift;
    }
  }
  return list.map((_, i) => pointAt(list, (i + best) % n));
}

// ---- Reading a path ------------------------------------------------------------------------------

/** A pair of numbers for path data. */
function pair(x: number, y: number): string {
  'worklet';
  return `${num(x)} ${num(y)}`;
}

/** One SVG arc as cubic curves. */
function arc(
  from: Point,
  radii: Point,
  turn: number,
  large: boolean,
  sweep: boolean,
  to: Point,
): IconSegment[] {
  'worklet';
  const [x0, y0] = from;
  const [x, y] = to;
  let rx = Math.abs(radii[0]);
  let ry = Math.abs(radii[1]);
  if (!rx || !ry || (x0 === x && y0 === y)) return [[x0, y0, x, y, x, y]];
  const phi = (turn * Math.PI) / 180;
  const c = Math.cos(phi);
  const s = Math.sin(phi);
  const dx = (x0 - x) / 2;
  const dy = (y0 - y) / 2;
  const px = c * dx + s * dy;
  const py = -s * dx + c * dy;
  const over = (px * px) / (rx * rx) + (py * py) / (ry * ry);
  if (over > 1) {
    rx *= Math.sqrt(over);
    ry *= Math.sqrt(over);
  }
  const under = rx * rx * py * py + ry * ry * px * px;
  const k = (large === sweep ? -1 : 1) * Math.sqrt(Math.max(0, rx * rx * ry * ry - under) / under);
  const ux = (k * rx * py) / ry;
  const uy = (-k * ry * px) / rx;
  const mx = c * ux - s * uy + (x0 + x) / 2;
  const my = s * ux + c * uy + (y0 + y) / 2;
  const first = Math.atan2((py - uy) / ry, (px - ux) / rx);
  let swept = Math.atan2((-py - uy) / ry, (-px - ux) / rx) - first;
  if (sweep && swept < 0) swept += 2 * Math.PI;
  if (!sweep && swept > 0) swept -= 2 * Math.PI;
  const n = Math.max(1, Math.ceil(Math.abs(swept) / (Math.PI / 2) - 1e-6));
  const step = swept / n;
  const pull = (4 / 3) * Math.tan(step / 4);
  const put = (u: number, v: number): Point => [
    c * rx * u - s * ry * v + mx,
    s * rx * u + c * ry * v + my,
  ];
  const out: IconSegment[] = [];
  for (let i = 0; i < n; i++) {
    const a = first + i * step;
    const b = a + step;
    const one = put(Math.cos(a) - pull * Math.sin(a), Math.sin(a) + pull * Math.cos(a));
    const two = put(Math.cos(b) + pull * Math.sin(b), Math.sin(b) - pull * Math.cos(b));
    const end = put(Math.cos(b), Math.sin(b));
    out.push([one[0], one[1], two[0], two[1], end[0], end[1]]);
  }
  return out;
}

/** Any path as cubic curves, one run for each time the pen comes down. */
export function cubics(d: string): IconRun[] {
  'worklet';
  const tokens = d.match(/[a-zA-Z]|[-+]?(?:\d*\.\d+|\d+\.?)(?:e[-+]?\d+)?/gi) ?? [];
  const runs: { start: Point; segs: IconSegment[]; closed: boolean }[] = [];
  let segs: IconSegment[] = [];
  let i = 0;
  let command = '';
  let last = '';
  let x = 0;
  let y = 0;
  // Where the run began, and the last handle, for the commands that mirror it.
  let startX = 0;
  let startY = 0;
  let handleX = 0;
  let handleY = 0;
  const take = () => Number(tokens[i++]);
  // An arc's flags may be written together, as in "a1 1 0 01.5.5".
  const flag = () => {
    const token = tokens[i] ?? '';
    if (token.length > 1 && /^[01]/.test(token)) {
      tokens[i] = token.slice(1);
      return token.startsWith('1');
    }
    i++;
    return token === '1';
  };
  const curveTo = (x1: number, y1: number, x2: number, y2: number, nx: number, ny: number) => {
    segs.push([x1, y1, x2, y2, nx, ny]);
    x = nx;
    y = ny;
  };
  const lineTo = (nx: number, ny: number) =>
    curveTo(lerp(x, nx, 1 / 3), lerp(y, ny, 1 / 3), lerp(x, nx, 2 / 3), lerp(y, ny, 2 / 3), nx, ny);
  const quadTo = (qx: number, qy: number, nx: number, ny: number) => {
    handleX = qx;
    handleY = qy;
    curveTo(
      lerp(x, qx, 2 / 3),
      lerp(y, qy, 2 / 3),
      lerp(nx, qx, 2 / 3),
      lerp(ny, qy, 2 / 3),
      nx,
      ny,
    );
  };
  while (i < tokens.length) {
    if (/[a-zA-Z]/.test(tokens[i] ?? '')) command = tokens[i++] ?? '';
    const relative = command === command.toLowerCase();
    const kind = command.toUpperCase();
    const bx = relative ? x : 0;
    const by = relative ? y : 0;
    if (kind === 'M') {
      x = bx + take();
      y = by + take();
      startX = x;
      startY = y;
      segs = [];
      runs.push({ start: [x, y], segs, closed: false });
      command = relative ? 'l' : 'L';
    } else if (kind === 'Z') {
      if (Math.hypot(x - startX, y - startY) > 1e-6) lineTo(startX, startY);
      const run = runs[runs.length - 1];
      if (run) run.closed = true;
      x = startX;
      y = startY;
    } else if (kind === 'L') lineTo(bx + take(), by + take());
    else if (kind === 'H') lineTo(bx + take(), y);
    else if (kind === 'V') lineTo(x, by + take());
    else if (kind === 'C' || kind === 'S') {
      const mirrors = last === 'C' || last === 'S';
      const x1 = kind === 'C' ? bx + take() : mirrors ? 2 * x - handleX : x;
      const y1 = kind === 'C' ? by + take() : mirrors ? 2 * y - handleY : y;
      handleX = bx + take();
      handleY = by + take();
      curveTo(x1, y1, handleX, handleY, bx + take(), by + take());
    } else if (kind === 'Q') quadTo(bx + take(), by + take(), bx + take(), by + take());
    else if (kind === 'T') {
      const mirrors = last === 'Q' || last === 'T';
      const qx = mirrors ? 2 * x - handleX : x;
      const qy = mirrors ? 2 * y - handleY : y;
      quadTo(qx, qy, bx + take(), by + take());
    } else if (kind === 'A') {
      const radii: Point = [take(), take()];
      const turn = take();
      const large = flag();
      const sweep = flag();
      const to: Point = [bx + take(), by + take()];
      for (const part of arc([x, y], radii, turn, large, sweep, to)) segs.push(part);
      x = to[0];
      y = to[1];
    } else throw new Error(`Icon effects can't read "${command}" in this path: ${d.slice(0, 40)}`);
    last = kind;
  }
  return runs;
}

/** Cuts every curve longer than `longest` in half until none is: more places for `warp` to bend. */
export function split(runs: readonly IconRun[], longest = 9): IconRun[] {
  'worklet';
  const mid = (a: number, b: number) => (a + b) / 2;
  return runs.map((run) => {
    const segs: IconSegment[] = [];
    let [x, y] = run.start;
    const add = (part: IconSegment) => {
      const [x1, y1, x2, y2, x3, y3] = part;
      const long =
        Math.hypot(x1 - x, y1 - y) + Math.hypot(x2 - x1, y2 - y1) + Math.hypot(x3 - x2, y3 - y2);
      if (long <= longest) {
        segs.push(part);
        x = x3;
        y = y3;
        return;
      }
      const bx = mid(x1, x2);
      const by = mid(y1, y2);
      const ax = mid(x, x1);
      const ay = mid(y, y1);
      const cx = mid(x2, x3);
      const cy = mid(y2, y3);
      const dx = mid(ax, bx);
      const dy = mid(ay, by);
      const ex = mid(bx, cx);
      const ey = mid(by, cy);
      add([ax, ay, dx, dy, mid(dx, ex), mid(dy, ey)]);
      add([ex, ey, cx, cy, x3, y3]);
    };
    run.segs.forEach(add);
    return { start: run.start, segs, closed: run.closed };
  });
}

/** Every place along a run, 24 to a curve, starting with its first. */
function walk(run: IconRun): Point[] {
  'worklet';
  const line: Point[] = [run.start];
  let [x, y] = run.start;
  for (const [x1, y1, x2, y2, x3, y3] of run.segs) {
    for (let k = 1; k <= 24; k++) {
      const t = k / 24;
      const u = 1 - t;
      const a = u * u * u;
      const b = 3 * u * u * t;
      const c = 3 * u * t * t;
      const d = t * t * t;
      line.push([a * x + b * x1 + c * x2 + d * x3, a * y + b * y1 + c * y2 + d * y3]);
    }
    x = x3;
    y = y3;
  }
  return line;
}

/** The first run of a path, or an error that says there is none. */
function firstRun(d: string): IconRun {
  'worklet';
  const run = cubics(d)[0];
  if (!run?.segs.length) throw new Error(`Icon effects need a path that draws something: "${d}"`);
  return run;
}

/** `n` even points along the first run of an open path, from its start to its end. */
export function trace(d: string, n = 32): Point[] {
  'worklet';
  return resample(walk(firstRun(d)), n);
}

/** The first run of a closed path as `n` even points, clockwise from the top middle. */
export function flatten(d: string, n = 64): Point[] {
  'worklet';
  const line = walk(firstRun(d));
  const first = pointAt(line, 0);
  const end = pointAt(line, line.length - 1);
  if (Math.hypot(first[0] - end[0], first[1] - end[1]) < 1e-6) line.pop();
  if (turning(line) < 0) line.reverse();
  // The highest place where the outline crosses its own middle is where it starts.
  const middle = bounds(line).cx;
  let after = 0;
  let start: Point | null = null;
  for (let i = 0; i < line.length; i++) {
    const a = pointAt(line, i);
    const b = pointAt(line, (i + 1) % line.length);
    if ((a[0] - middle) * (b[0] - middle) > 0 || a[0] === b[0]) continue;
    const y = lerp(a[1], b[1], (middle - a[0]) / (b[0] - a[0]));
    if (!start || y < start[1] - 1e-9) {
      start = [middle, y];
      after = i + 1;
    }
  }
  const from = start ?? first;
  const rest = line
    .slice(after)
    .concat(line.slice(0, after))
    .filter((p) => Math.hypot(p[0] - from[0], p[1] - from[1]) > 1e-6);
  return resample([from].concat(rest), n, true);
}

const measured = new Map<string, IconShape>();

/**
 * Measures a closed icon path, once: ask again and the same object comes back. It runs on the JS
 * thread only. A worklet gets the shape it plays on as `stage.shape`.
 */
export function shape(d: string): IconShape {
  const known = measured.get(d);
  if (known) return known;
  const points = flatten(d, 64);
  const fine = flatten(d, 480);
  let tip = pointAt(fine, 0);
  for (const p of fine) if (p[1] > tip[1] + 0.02) tip = p;
  const made: IconShape = {
    d,
    runs: split(cubics(d)),
    points,
    box: bounds(fine),
    top: pointAt(points, 0),
    tip,
  };
  measured.set(d, made);
  return made;
}

// ---- Writing a path ------------------------------------------------------------------------------

/**
 * Bends a path: `bend(x, y)` gives the new place of any point. A corner goes where it is put, and
 * each handle turns and stretches as `bend` does at its own corner, so a smooth join stays smooth.
 * With nothing bending it, it is exactly the icon again.
 */
export function warp(runs: readonly IconRun[], bend: (x: number, y: number) => Point): string {
  'worklet';
  const step = 0.02;
  // The handle at (hx, hy) of the corner (x, y), once that corner has gone to `corner`.
  const handle = (corner: Point, x: number, y: number, hx: number, hy: number) => {
    const near = bend(x + (hx - x) * step, y + (hy - y) * step);
    return pair(corner[0] + (near[0] - corner[0]) / step, corner[1] + (near[1] - corner[1]) / step);
  };
  let out = '';
  for (const run of runs) {
    let [x, y] = run.start;
    let from = bend(x, y);
    out += `M${pair(from[0], from[1])}`;
    for (const [x1, y1, x2, y2, x3, y3] of run.segs) {
      const to = bend(x3, y3);
      out += `C${handle(from, x, y, x1, y1)} ${handle(to, x3, y3, x2, y2)} ${pair(to[0], to[1])}`;
      x = x3;
      y = y3;
      from = to;
    }
    if (run.closed) out += 'Z';
  }
  return out;
}

/** Points as straight lines: about 11 characters a point, so at most 60 of them in moving ink. */
export function polyline(points: readonly Point[], closed = true): string {
  'worklet';
  const lines = points.map((p, i) => `${i ? 'L' : 'M'}${pair(p[0], p[1])}`).join('');
  return closed ? `${lines}Z` : lines;
}

/** The curve between two points of a line that is smooth through all of them. */
function through(a: Point, b: Point, c: Point, d: Point): [one: string, rest: string] {
  'worklet';
  return [
    pair(b[0] + (c[0] - a[0]) / 6, b[1] + (c[1] - a[1]) / 6),
    `${pair(c[0] - (d[0] - b[0]) / 6, c[1] - (d[1] - b[1]) / 6)} ${pair(c[0], c[1])}`,
  ];
}

/** Points as one smooth curve: about 34 characters a point, so at most 19 of them in moving ink. */
export function smooth(points: readonly Point[], closed = true): string {
  'worklet';
  const n = points.length;
  const get = (i: number) => pointAt(points, closed ? (i + n) % n : clamp(i, 0, n - 1));
  const first = get(0);
  let out = `M${pair(first[0], first[1])}`;
  for (let i = 0; i < (closed ? n : n - 1); i++) {
    const [one, rest] = through(get(i - 1), get(i), get(i + 1), get(i + 2));
    out += `C${one} ${rest}`;
  }
  return closed ? `${out}Z` : out;
}

/** A polygon with soft corners. `radii` is one radius or one for each corner; 0 keeps it sharp. */
export function round(points: readonly Point[], radii: number | readonly number[]): string {
  'worklet';
  const n = points.length;
  let out = '';
  points.forEach((p, i) => {
    const r = typeof radii === 'number' ? radii : (radii[i] ?? 0);
    const cut = (to: Point) => {
      const long = Math.hypot(to[0] - p[0], to[1] - p[1]);
      const k = Math.min(r, long / 2) / long;
      return pair(lerp(p[0], to[0], k), lerp(p[1], to[1], k));
    };
    const corner = pair(p[0], p[1]);
    out += i ? 'L' : 'M';
    out += r
      ? `${cut(pointAt(points, (i - 1 + n) % n))}Q${corner} ${cut(pointAt(points, (i + 1) % n))}`
      : corner;
  });
  return `${out}Z`;
}

/** One side of a ribbon: the curve `smooth` gives, written shorter by mirroring its handles. */
function side(points: readonly Point[]): string {
  'worklet';
  const get = (i: number) => pointAt(points, clamp(i, 0, points.length - 1));
  let out = '';
  for (let i = 0; i < points.length - 1; i++) {
    const [one, rest] = through(get(i - 1), get(i), get(i + 1), get(i + 2));
    out += i ? `S${rest}` : `C${one} ${rest}`;
  }
  return out;
}

/** How hard an evenly spaced line bends at each point, in radians a unit, evened out. */
function bends(line: readonly Point[], step: number): number[] {
  'worklet';
  const last = line.length - 1;
  const raw = line.map((q, i) => {
    if (!i || i === last) return 0;
    const p = pointAt(line, i - 1);
    const r = pointAt(line, i + 1);
    const ux = q[0] - p[0];
    const uy = q[1] - p[1];
    const vx = r[0] - q[0];
    const vy = r[1] - q[1];
    return Math.atan2(ux * vy - uy * vx, ux * vx + uy * vy) / step;
  });
  return raw.map((_, i) => {
    let sum = 0;
    let count = 0;
    for (let k = Math.max(1, i - 3); k <= Math.min(last - 1, i + 3); k++) {
      sum += raw[k] ?? 0;
      count++;
    }
    return sum / count;
  });
}

/**
 * A closed path along an open line, with round ends: fill it, never stroke it. `width` is the full
 * width, or a function of the share along the line, which may fall to 0. The sides are smooth through
 * `detail` places, closest together where the line bends; 13 fit moving ink. A line that turns back
 * on itself in a point gets a blunt corner there, so round it first.
 */
export function ribbon(
  points: readonly Point[],
  width: number | ((share: number) => number),
  detail = 13,
): string {
  'worklet';
  const total = length(points);
  const half = (s: number) => Math.max(0, typeof width === 'number' ? width : width(clamp(s))) / 2;
  if (total < 0.01) {
    const [x, y] = pointAt(points, 0);
    const r = half(0);
    const turn = `a${pair(r, r)} 0 1 1 `;
    return `M${pair(x - r, y)}${turn}${num(r * 2)} 0${turn}${num(-r * 2)} 0Z`;
  }
  const n = Math.max(3, detail);
  const many = n * 5;
  const fine = resample(points, many);
  const step = total / (many - 1);
  const even = bends(fine, step);

  // The n places the edge is drawn through, closer together where the line bends.
  const reach = [0];
  for (let i = 1; i < many; i++) {
    reach.push((reach[i - 1] ?? 0) + 1 + 0.12 * many * step * Math.abs(even[i] ?? 0));
  }
  const places: number[] = [];
  let j = 1;
  for (let i = 0; i < n; i++) {
    const want = ((reach[many - 1] ?? 0) * i) / (n - 1);
    while (j < many - 1 && (reach[j] ?? 0) < want) j++;
    places.push(j - 1 + seg(want, reach[j - 1] ?? 0, reach[j] ?? 0));
  }
  // A width can't grow faster than the line gets longer: a small circle in a big one has no edge.
  const wanted = places.map((place) => half(place / (many - 1)));
  const radii = places.map((place) =>
    wanted.reduce(
      (most, r, k) => Math.max(most, r - 0.92 * step * Math.abs((places[k] ?? 0) - place)),
      0,
    ),
  );
  // A place between two of the fine points. Past an end the line carries on straight.
  const spot = (f: number): Point => {
    const i = clamp(Math.floor(f), 0, many - 2);
    const a = pointAt(fine, i);
    const b = pointAt(fine, i + 1);
    return [lerp(a[0], b[0], f - i), lerp(a[1], b[1], f - i)];
  };

  const left: Point[] = [];
  const right: Point[] = [];
  const grows: number[] = [];
  places.forEach((place, i) => {
    const r = radii[i] ?? 0;
    const p = spot(place);
    const a = spot(place - 1.5);
    const b = spot(place + 1.5);
    const long = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    const tx = (b[0] - a[0]) / long;
    const ty = (b[1] - a[1]) / long;
    // A side that narrows leans back, as the edge round a row of shrinking circles does.
    const before = Math.max(0, i - 1);
    const next = Math.min(n - 1, i + 1);
    const gone = Math.max(1e-6, ((places[next] ?? 0) - (places[before] ?? 0)) * step);
    const grow = ((radii[next] ?? 0) - (radii[before] ?? 0)) / gone;
    const out = r * Math.sqrt(Math.max(0.1, 1 - grow * grow));
    // Inside a bend tighter than the ribbon the edge stops at the bend's own middle: it can't fold.
    const whole = Math.floor(place);
    const bend = lerp(even[whole] ?? 0, even[Math.min(many - 1, whole + 1)] ?? 0, place % 1);
    const room = Math.abs(bend) > 1e-4 ? 1 / Math.abs(bend) : Infinity;
    const edge = (sign: number): Point => {
      const w = sign * (bend * sign > 0 ? Math.min(out, room) : out);
      return [p[0] - r * grow * tx - ty * w, p[1] - r * grow * ty + tx * w];
    };
    right.push(edge(1));
    left.push(edge(-1));
    grows.push(grow);
  });
  right.reverse();

  const cap = (r: number, large: boolean, to: Point) =>
    r < 0.01
      ? `L${pair(to[0], to[1])}`
      : `A${pair(r, r)} 0 ${large ? 1 : 0} 1 ${pair(to[0], to[1])}`;
  const start = pointAt(left, 0);
  const far = cap(radii[n - 1] ?? 0, (grows[n - 1] ?? 0) > 0, pointAt(right, 0));
  const near = cap(radii[0] ?? 0, (grows[0] ?? 0) < 0, start);
  return `M${pair(start[0], start[1])}${side(left)}${far}${side(right)}${near}Z`;
}

/** A digit's middle line in a box 8 tall, and how wide it is. The stroke is 2. */
type Glyph = readonly [d: string, width: number];

const GLYPHS: Readonly<Record<string, Glyph>> = {
  0: ['M2.3 0C3.9 0 4.6 1.6 4.6 4S3.9 8 2.3 8S0 6.4 0 4S.7 0 2.3 0Z', 4.6],
  1: ['M.8 1.7L2.8 0V8', 4.6],
  2: ['M.15 2C.35 .75 1.2 0 2.35 0C3.6 0 4.5 .85 4.5 2.1C4.5 4.2 1.1 5.4 .1 8H4.6', 4.6],
  3: [
    'M.25 1.4C.6 .5 1.4 0 2.3 0C3.5 0 4.35 .75 4.35 1.85S3.5 3.75 2 3.75C3.6 3.75 4.6 4.55 4.6 5.85S3.6 8 2.3 8C1.2 8 .3 7.45 0 6.5',
    4.6,
  ],
  4: ['M3.5 8V0L0 5.7H4.6', 4.6],
  5: [
    'M4.2 0H.9L.45 3.75C.95 3.25 1.6 3 2.3 3C3.7 3 4.6 4 4.6 5.45S3.65 8 2.2 8C1.2 8 .4 7.5 0 6.7',
    4.6,
  ],
  6: [
    'M3.7 0C1.5 1 0 3.1 0 5.5C0 7 .95 8 2.3 8S4.6 7 4.6 5.5S3.65 3.05 2.3 3.05C1.3 3.05 .5 3.6 .15 4.5',
    4.6,
  ],
  7: ['M0 0H4.6C3.1 2.3 2 5 1.7 8', 4.6],
  8: [
    'M2.3 3.75C1.1 3.75 .3 3 .3 1.9S1.1 0 2.3 0S4.3 .8 4.3 1.9S3.5 3.75 2.3 3.75C.9 3.75 0 4.6 0 5.9S.9 8 2.3 8S4.6 7.2 4.6 5.9S3.7 3.75 2.3 3.75Z',
    4.6,
  ],
  9: [
    'M.9 8C3.1 7 4.6 4.9 4.6 2.5C4.6 1 3.65 0 2.3 0S0 1 0 2.5S.95 4.95 2.3 4.95C3.3 4.95 4.1 4.4 4.45 3.5',
    4.6,
  ],
  '+': ['M2.1 2V6.2M0 4.1H4.2', 4.2],
  '-': ['M0 4.1H3.6', 3.6],
  ',': ['M.7 7.8L.2 9.6', 0.7],
  '.': ['M.2 8L.21 8', 0.4],
};

/** Text drawn by `digits`. */
export type IconDigits = {
  /** The strokes, to be drawn with round caps and joins. */
  d: string;
  /** The stroke width that suits them. */
  width: number;
  /** How wide the whole is, from x = 0: centre it with `-advance / 2`. */
  advance: number;
};

/**
 * Numbers as strokes: 0 to 9, all as wide as each other, plus, minus, comma and point. `height` is
 * from the baseline (y = 0) to the top of the ink, stroke included.
 */
export function digits(text: string | number, height = 10): IconDigits {
  'worklet';
  const k = height / 10;
  const put = (left: number, u: number, v: number) => pair((left + 1 + u) * k, (v - 9) * k);
  let x = 0;
  let d = '';
  for (const sign of String(text)) {
    const glyph = GLYPHS[sign];
    // A space, or a sign it doesn't know.
    if (!glyph) {
      x += 4;
      continue;
    }
    for (const run of cubics(glyph[0])) {
      d += `M${put(x, run.start[0], run.start[1])}`;
      for (const [x1, y1, x2, y2, x3, y3] of run.segs) {
        d += `C${put(x, x1, y1)} ${put(x, x2, y2)} ${put(x, x3, y3)}`;
      }
      if (run.closed) d += 'Z';
    }
    x += glyph[1] + 2 + 0.9;
  }
  return { d, width: Math.round(2 * k * 100) / 100, advance: Math.max(0, x - 0.9) * k };
}
