// swipeui:chart-core@4.2.3
import type { ChartPoint, ChartSeries, ChartSlice, ChartXY } from '@/components/swipeui/lib/chart-types';

/** Clamp a number without allocating. Safe in worklets. */
export function chartClamp(n: number, low: number, high: number) {
  'worklet';
  return Math.max(low, Math.min(high, n));
}
/** Expand a degenerate extent so flat and one-point data remain drawable. */
export function chartExtent(values: readonly number[], zero = false): [number, number] {
  const finite = values.filter(Number.isFinite);
  if (!finite.length) return [0, 1];
  let low = Math.min(...finite);
  let high = Math.max(...finite);
  if (zero) {
    low = Math.min(0, low);
    high = Math.max(0, high);
  }
  if (low === high) {
    const pad = Math.max(1, Math.abs(low) * 0.05);
    low -= pad;
    high += pad;
  }
  return [low, high];
}
/** Linear mapping. It does not clamp: callers decide whether clipping is meaningful. */
export function chartScale(
  n: number,
  domain: readonly [number, number],
  range: readonly [number, number],
) {
  'worklet';
  const span = domain[1] - domain[0];
  return range[0] + (span ? (n - domain[0]) / span : 0.5) * (range[1] - range[0]);
}
/** Readable, bounded ticks with a zero tick when the domain crosses zero. */
export function chartTicks(domain: readonly [number, number], count = 4): number[] {
  const rough = (domain[1] - domain[0]) / Math.max(1, count);
  const base = 10 ** Math.floor(Math.log10(rough));
  const ratio = rough / base;
  const step = (ratio <= 1 ? 1 : ratio <= 2 ? 2 : ratio <= 5 ? 5 : 10) * base;
  const result: number[] = [];
  for (let n = Math.ceil(domain[0] / step) * step; n <= domain[1] && result.length < 20; n += step)
    result.push(Number(n.toPrecision(12)));
  return result;
}
/** Reject ambiguous identity, descending/duplicate x, non-finite values and excessive series count. */
export function validChartSeries(series: readonly ChartSeries[]): boolean {
  const ids = new Set<string>();
  return series.every((s) => {
    if (!s.id || ids.has(s.id)) return false;
    ids.add(s.id);
    const points = new Set<string>();
    let previous = -Infinity;
    return s.data.every((p) => {
      const valid =
        Boolean(p.id) &&
        !points.has(p.id) &&
        Number.isFinite(p.x) &&
        p.x > previous &&
        (p.y === null || Number.isFinite(p.y));
      points.add(p.id);
      previous = p.x;
      return valid;
    });
  });
}
/** Split observations into real contiguous runs; null never becomes a line to zero. */
export function chartRuns(data: readonly ChartPoint[]): ChartPoint[][] {
  const runs: ChartPoint[][] = [];
  let run: ChartPoint[] = [];
  for (const point of data) {
    if (point.y === null) {
      if (run.length) runs.push(run);
      run = [];
    } else run.push(point);
  }
  if (run.length) runs.push(run);
  return runs;
}
/** Min/max sampling of a finite run, preserving endpoints and extrema within a strict budget. */
export function sampleChartRun(data: readonly ChartPoint[], budget = 256): readonly ChartPoint[] {
  budget = Number.isFinite(budget) ? Math.max(2, Math.floor(budget)) : 256;
  if (data.length <= budget) return data;
  if (budget <= 3) {
    const first = data[0];
    const last = data.at(-1);
    if (!first || !last) return [];
    if (budget === 2) return [first, last];
    let peak = first;
    let deviation = -1;
    for (const p of data.slice(1, -1)) {
      const expected =
        (first.y ?? 0) +
        ((p.x - first.x) / (last.x - first.x || 1)) * ((last.y ?? 0) - (first.y ?? 0));
      const distance = Math.abs((p.y ?? 0) - expected);
      if (distance > deviation) {
        peak = p;
        deviation = distance;
      }
    }
    return [first, peak, last];
  }
  const buckets = Math.max(1, Math.floor((budget - 2) / 2));
  const result: ChartPoint[] = [];
  const first = data[0];
  const last = data[data.length - 1];
  if (first) result.push(first);
  for (let b = 0; b < buckets; b++) {
    const from = 1 + Math.floor((b * (data.length - 2)) / buckets);
    const to = 1 + Math.floor(((b + 1) * (data.length - 2)) / buckets);
    let lo = from;
    let hi = from;
    for (let i = from; i < to; i++) {
      if ((data[i]?.y ?? Infinity) < (data[lo]?.y ?? Infinity)) lo = i;
      if ((data[i]?.y ?? -Infinity) > (data[hi]?.y ?? -Infinity)) hi = i;
    }
    for (const i of lo === hi ? [lo] : [Math.min(lo, hi), Math.max(lo, hi)]) {
      const p = data[i];
      if (p) result.push(p);
    }
  }
  if (last) result.push(last);
  return result;
}
/** Nearest real x coordinate, with ties resolved toward the earlier observation. */
export function nearestChartPoint(data: readonly ChartPoint[], x: number): number {
  'worklet';
  if (!data.length) return -1;
  let low = 0;
  let high = data.length - 1;
  while (low < high) {
    const mid = Math.floor((low + high) / 2);
    if ((data[mid]?.x ?? 0) < x) low = mid + 1;
    else high = mid;
  }
  return low > 0 && Math.abs((data[low - 1]?.x ?? 0) - x) <= Math.abs((data[low]?.x ?? 0) - x)
    ? low - 1
    : low;
}
/** A polyline path, optionally closed. Empty and non-finite geometry draws nothing. */
export function chartPath(points: readonly ChartXY[], closed = false) {
  'worklet';
  if (!points.length) return '';
  let d = '';
  for (let i = 0; i < points.length; i++) {
    const p = points[i];
    if (!p || !Number.isFinite(p.x) || !Number.isFinite(p.y)) return '';
    d += `${i ? 'L' : 'M'}${p.x},${p.y}`;
  }
  return d + (closed ? 'Z' : '');
}
/** Equal-position resampling for numeric morphs; does not parse SVG strings. */
export function resampleChartShape(points: readonly ChartXY[], count: number): ChartXY[] {
  'worklet';
  if (!points.length) return [];
  return Array.from({ length: count }, (_, i) => {
    const at = count <= 1 ? 0 : (i * (points.length - 1)) / (count - 1);
    const a = points[Math.floor(at)] ?? points[0] ?? { x: 0, y: 0 };
    const b = points[Math.ceil(at)] ?? a;
    const t = at % 1;
    return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t };
  });
}
/** Blend numeric geometry from the current interrupted frame. */
export function blendChartShape(
  a: readonly ChartXY[],
  b: readonly ChartXY[],
  t: number,
): ChartXY[] {
  'worklet';
  return b.map((p, i) => ({
    x: (a[i]?.x ?? p.x) + (p.x - (a[i]?.x ?? p.x)) * t,
    y: (a[i]?.y ?? p.y) + (p.y - (a[i]?.y ?? p.y)) * t,
  }));
}
/** Monotone cubic Hermite interpolation, sampled without overshooting the data's y interval. */
export function smoothChartPoints(points: readonly ChartXY[], budget = 256): ChartXY[] {
  if (points.length < 3) return [...points];
  const result: ChartXY[] = [];
  const slopes = points
    .slice(1)
    .map((p, i) => (p.y - (points[i]?.y ?? p.y)) / (p.x - (points[i]?.x ?? p.x) || 1));
  const tangents = points.map((_, i) => {
    const a = slopes[i - 1];
    const b = slopes[i];
    return a === undefined
      ? (b ?? 0)
      : b === undefined
        ? a
        : a * b <= 0
          ? 0
          : (2 * a * b) / (a + b);
  });
  for (let i = 0; i < points.length - 1; i++) {
    const a = points[i];
    const b = points[i + 1];
    if (!a || !b) continue;
    const dx = b.x - a.x;
    const steps = Math.max(1, Math.min(8, Math.floor(budget / points.length)));
    for (let j = 0; j < steps; j++) {
      const t = j / steps;
      const t2 = t * t;
      const t3 = t2 * t;
      const y =
        (2 * t3 - 3 * t2 + 1) * a.y +
        (t3 - 2 * t2 + t) * dx * (tangents[i] ?? 0) +
        (-2 * t3 + 3 * t2) * b.y +
        (t3 - t2) * dx * (tangents[i + 1] ?? 0);
      result.push({ x: a.x + t * dx, y: chartClamp(y, Math.min(a.y, b.y), Math.max(a.y, b.y)) });
    }
  }
  const last = points[points.length - 1];
  if (last) result.push(last);
  return result;
}
/** An annular sector as a fixed-topology polygon, including full circles. */
export function chartSector(
  cx: number,
  cy: number,
  inner: number,
  outer: number,
  start: number,
  end: number,
): ChartXY[] {
  const n = 48;
  const result: ChartXY[] = [];
  for (let i = 0; i <= n; i++) {
    const a = start + ((end - start) * i) / n;
    result.push({ x: cx + outer * Math.cos(a), y: cy + outer * Math.sin(a) });
  }
  for (let i = n; i >= 0; i--) {
    const a = start + ((end - start) * i) / n;
    result.push({ x: cx + inner * Math.cos(a), y: cy + inner * Math.sin(a) });
  }
  return result;
}
/** Validate shares before normalising. Empty/all-zero shares are empty, not a fake full ring. */
export function validChartSlices(data: readonly ChartSlice[]): boolean {
  return (
    new Set(data.map((d) => d.id)).size === data.length &&
    data.every((d) => d.id && Number.isFinite(d.value) && d.value >= 0) &&
    Number.isFinite(data.reduce((n, d) => n + d.value, 0))
  );
}
/** Largest remainders: integer cells always sum to the requested whole. */
export function chartAllocation(values: readonly number[], cells = 100): number[] {
  const total = values.reduce((a, b) => a + b, 0);
  if (total <= 0) return values.map(() => 0);
  const exact = values.map((v) => (v / total) * cells);
  const result = exact.map(Math.floor);
  let left = cells - result.reduce((a, b) => a + b, 0);
  const order = exact
    .map((v, i) => ({ i, remainder: v - Math.floor(v) }))
    .sort((a, b) => b.remainder - a.remainder || a.i - b.i);
  for (const entry of order) {
    if (left-- <= 0) break;
    result[entry.i] = (result[entry.i] ?? 0) + 1;
  }
  return result;
}
/** Civil dates use UTC arithmetic internally, never timezone-dependent parsing. */
export function chartCivilDay(value: string): number | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const [y, m, d] = value.split('-').map(Number);
  const time = Date.UTC(y ?? 0, (m ?? 1) - 1, d ?? 1);
  return new Date(time).toISOString().slice(0, 10) === value ? time / 86400000 : null;
}

/** Rounded annular wedge with a physical gap that stays constant across ring depths. */
/** Points every rounded wedge tip emits, so a data morph never changes the vertex count. */
const TIP_POINTS = 17;
/**
 * Rounds the point where a wedge's two sides meet, writing exactly {@link TIP_POINTS} points.
 *
 * Every tip is a true fillet with the slice's corner radius, the same curve the outer corners use,
 * tangent to both sides and centred on the slice. With one radius, a narrow slice ends in a round
 * nub and a wide slice keeps only a slight softening: the wider the slice, the flatter its tip
 * already is, so the less there is to round. Blunt tips start their curve no closer than the outer
 * corners do (one radius along each side), which keeps the widest tips from turning pin-sharp, and
 * a cap keeps every curve on its own sides. A concave tip (a slice wider
 * than a half turn) gets the matching inward curve; a nearly straight tip stays straight.
 */
function roundTip(
  tip: ChartXY,
  toward: ChartXY,
  back: ChartXY,
  cornerRadius: number,
  out: ChartXY[],
) {
  const lenA = Math.hypot(toward.x - tip.x, toward.y - tip.y),
    lenB = Math.hypot(back.x - tip.x, back.y - tip.y);
  const ua = {
    x: (toward.x - tip.x) / Math.max(1e-6, lenA),
    y: (toward.y - tip.y) / Math.max(1e-6, lenA),
  };
  const ub = {
    x: (back.x - tip.x) / Math.max(1e-6, lenB),
    y: (back.y - tip.y) / Math.max(1e-6, lenB),
  };
  // The angle between the sides, measured through the side the fillet sits on (inside the slice
  // for a convex tip, inside the notch for a concave one).
  const half = Math.acos(Math.max(-1, Math.min(1, ua.x * ub.x + ua.y * ub.y))) / 2;
  const radius0 = Math.max(0, cornerRadius);
  const cap = Math.min(lenA, lenB) * 0.4;
  const straight = half > Math.PI / 2 - 0.03 || radius0 <= 0 || cap <= 0;
  // Tangent length of a radius-r fillet is r / tan(half): long on a sharp tip, short on a blunt
  // one. Blunt tips keep at least the outer corners' cut (r along each side), so the curve stays
  // visible while its depth still shrinks as the slice widens.
  const floor = Math.min(cap, radius0);
  const reach = straight
    ? 0
    : Math.max(floor, Math.min(cap, radius0 / Math.max(1e-6, Math.tan(half))));
  const from = { x: tip.x + ua.x * reach, y: tip.y + ua.y * reach },
    to = { x: tip.x + ub.x * reach, y: tip.y + ub.y * reach };
  if (reach <= 1e-3) {
    for (let j = 0; j < TIP_POINTS; j++) out.push({ x: tip.x, y: tip.y });
    return;
  }
  const radius = reach * Math.tan(half);
  const bx = ua.x + ub.x,
    by = ua.y + ub.y,
    bl = Math.max(1e-6, Math.hypot(bx, by));
  const centre = {
    x: tip.x + (bx / bl) * (reach / Math.cos(half)),
    y: tip.y + (by / bl) * (reach / Math.cos(half)),
  };
  const a0 = Math.atan2(from.y - centre.y, from.x - centre.x);
  let turn = Math.atan2(to.y - centre.y, to.x - centre.x) - a0;
  while (turn > Math.PI) turn -= Math.PI * 2;
  while (turn <= -Math.PI) turn += Math.PI * 2;
  for (let j = 0; j < TIP_POINTS; j++) {
    const a = a0 + (turn * j) / (TIP_POINTS - 1);
    out.push({ x: centre.x + Math.cos(a) * radius, y: centre.y + Math.sin(a) * radius });
  }
}
export function chartRoundedSector(
  cx: number,
  cy: number,
  inner: number,
  outer: number,
  start: number,
  end: number,
  gap = 5,
  cornerRadius = 5,
): ChartXY[] {
  const span = Math.max(0, Math.min(Math.PI * 2, end - start));
  const safeOuter = Math.max(0, outer);
  // Each side runs parallel to the slice boundary, half a gap away, so the gap keeps one width
  // from rim to tip. `reach` is the smallest radius where both sides still fit; a pie slice ends
  // there in a blunt tip instead of crowding its neighbours at the centre.
  const half = Math.min(span / 2, Math.PI / 2);
  const reach = gap > 0 && half > 0 ? gap / 2 / Math.sin(half * 0.9) : 0;
  const safeInner = Math.min(safeOuter, Math.max(0, inner, reach));
  const pad = (r: number) =>
    Math.min(span * 0.45, Math.asin(Math.min(1, gap / Math.max(1e-6, 2 * r))));
  const os = start + pad(safeOuter),
    oe = end - pad(safeOuter);
  const is = start + pad(safeInner),
    ie = end - pad(safeInner);
  const corner = Math.max(
    0,
    Math.min(cornerRadius, (safeOuter - safeInner) / 3, (span * safeOuter) / 3),
  );
  const point = (r: number, a: number): ChartXY => ({
    x: cx + Math.cos(a) * r,
    y: cy + Math.sin(a) * r,
  });
  const mix = (a: ChartXY, b: ChartXY, amount: number): ChartXY => ({
    x: a.x + (b.x - a.x) * amount,
    y: a.y + (b.y - a.y) * amount,
  });
  const innerCorner = Math.min(corner, (span * safeInner) / 3);
  const cut = (a: ChartXY, b: ChartXY, amount = corner) =>
    mix(a, b, Math.min(0.4, amount / Math.max(1, Math.hypot(b.x - a.x, b.y - a.y))));
  const outerStart = point(safeOuter, os),
    outerEnd = point(safeOuter, oe);
  const innerStart = point(safeInner, is),
    innerEnd = point(safeInner, ie);
  const ot = Math.min((oe - os) / 3, corner / Math.max(1, safeOuter));
  const it = Math.min((ie - is) / 3, innerCorner / Math.max(1, safeInner));
  const result: ChartXY[] = [];
  const arc = (r: number, a: number, b: number) => {
    for (let j = 0; j <= 32; j++) result.push(point(r, a + ((b - a) * j) / 32));
  };
  const curve = (a: ChartXY, control: ChartXY, b: ChartXY) => {
    for (let j = 1; j <= 8; j++) {
      const t = j / 8;
      result.push({
        x: (1 - t) ** 2 * a.x + 2 * (1 - t) * t * control.x + t * t * b.x,
        y: (1 - t) ** 2 * a.y + 2 * (1 - t) * t * control.y + t * t * b.y,
      });
    }
  };
  // A wedge without a hole: both sides meet in one tip on the slice's middle. The sides run half
  // a gap from each boundary, so they meet (gap / 2) / sin(span / 2) from the centre, for wide
  // slices too.
  const apex = gap / 2 / Math.max(1e-6, Math.sin(span / 2));
  if (inner <= apex && apex < safeOuter * 0.6 && span < Math.PI * 2) {
    const middle = (start + end) / 2;
    const tip = point(apex, middle);
    arc(safeOuter, os + ot, oe - ot);
    curve(point(safeOuter, oe - ot), outerEnd, cut(outerEnd, tip));
    roundTip(tip, outerEnd, outerStart, cornerRadius, result);
    result.push(cut(outerStart, tip));
    curve(cut(outerStart, tip), outerStart, point(safeOuter, os + ot));
    return result;
  }
  arc(safeOuter, os + ot, oe - ot);
  curve(point(safeOuter, oe - ot), outerEnd, cut(outerEnd, innerEnd));
  result.push(cut(innerEnd, outerEnd, innerCorner));
  curve(cut(innerEnd, outerEnd, innerCorner), innerEnd, point(safeInner, ie - it));
  arc(safeInner, ie - it, is + it);
  curve(point(safeInner, is + it), innerStart, cut(innerStart, outerStart, innerCorner));
  result.push(cut(outerStart, innerStart));
  curve(cut(outerStart, innerStart), outerStart, point(safeOuter, os + ot));
  return result;
}

/**
 * Constant-count rounded rectangle vertices suitable for numeric path morphing.
 * `radius` is one value, or one per corner clockwise from the top left.
 */
export function chartRoundedRect(
  x: number,
  y: number,
  width: number,
  height: number,
  radius: number | readonly [number, number, number, number] = 5,
  bottomRadius?: number,
): ChartXY[] {
  return Array.from({ length: 4 }, (_, corner) => {
    const wanted =
      typeof radius === 'number'
        ? corner < 2
          ? radius
          : (bottomRadius ?? radius)
        : (radius[corner] ?? 0);
    const r = Math.max(0, Math.min(wanted, width / 2, height / 2));
    const cx = corner === 0 || corner === 3 ? x + r : x + width - r;
    const cy = corner < 2 ? y + r : y + height - r;
    return Array.from({ length: 9 }, (_, i) => {
      const angle = -Math.PI + (corner * Math.PI) / 2 + ((i / 8) * Math.PI) / 2;
      return { x: cx + Math.cos(angle) * r, y: cy + Math.sin(angle) * r };
    });
  }).flat();
}
/** A placed category or time label: its box starts at `left` and is `width` wide. */
export type ChartAxisLabel = {
  readonly at: number;
  readonly label: string;
  readonly left: number;
  readonly width: number;
};
/** The text an x-axis label draws: a weekday's name shortens to its first letter. */
export function chartAxisText(label: string): string {
  return /^(sun(day)?|mon(day)?|tue(s(day)?)?|wed(nesday)?|thu(r(sday)?)?|fri(day)?|sat(urday)?)$/i.test(
    label,
  )
    ? label.slice(0, 1)
    : label;
}
/**
 * Roughly how wide a label draws at the largest text size a chart allows: 10 points a character,
 * 15 for the full-width ones of Chinese, Japanese and Korean. Never under the narrowest box, 20.
 */
function axisTextWidth(label: string): number {
  return Math.max(
    20,
    [...chartAxisText(label)].reduce((sum, c) => sum + (c >= '\u2e80' ? 15 : 10), 0),
  );
}
/**
 * Places x-axis labels so their boxes never overlap. Labels stay inside the plot, leaving
 * `gutterStart`/`gutterEnd` only where a y-axis is drawn. Candidates are every `every`-th label
 * (or about `max` evenly spaced ones); a label whose box would touch the last kept one is skipped,
 * and the final label replaces its neighbour when they collide, so both ends stay readable.
 * When `every` asks for labels closer together than a full box, and all of them are short enough,
 * the boxes narrow to the room between two labels so that none is skipped.
 */
export function chartAxisLabels(
  labels: readonly { at: number; label: string }[],
  width: number,
  options: {
    gutterStart?: number;
    gutterEnd?: number;
    max?: number;
    every?: number;
    align?: 'center' | 'start';
    spacing?: number;
  } = {},
): ChartAxisLabel[] {
  const { gutterStart = 0, gutterEnd = 0, max = 7, every, align = 'center', spacing = 4 } = options;
  if (!labels.length || width <= 0) return [];
  const picked =
    every && every > 0
      ? labels.filter((_, i) => i % Math.floor(every) === 0)
      : labels.length <= max
        ? labels
        : labels.filter((_, i) =>
            Array.from({ length: max }, (_, j) =>
              Math.round((j * (labels.length - 1)) / (max - 1)),
            ).includes(i),
          );
  const room = Math.max(0, width - gutterStart - gutterEnd);
  const wide = Math.min(44, Math.max(20, room / Math.max(1, Math.min(max, picked.length))));
  // The room of each asked-for label: the closest two, less the space between them. In whole points,
  // so that rounding never makes two boxes touch.
  const slot = every
    ? Math.min(...picked.slice(1).map((t, i) => Math.abs(t.at - (picked[i]?.at ?? 0)))) - spacing
    : wide;
  const narrow = Math.floor(slot);
  const box = slot < wide && picked.every((t) => axisTextWidth(t.label) <= narrow) ? narrow : wide;
  // A start-aligned label runs from just after its guide to the next guide (or the plot's end).
  const placed = picked.map((t, i) => {
    if (align === 'start') {
      const left = chartClamp(t.at + 4, gutterStart, Math.max(gutterStart, width - gutterEnd - 20));
      const next = picked[i + 1]?.at ?? width - gutterEnd + spacing;
      return { ...t, left, width: Math.max(20, Math.min(64, next - spacing - left)) };
    }
    return {
      ...t,
      width: box,
      left: chartClamp(t.at - box / 2, gutterStart, Math.max(gutterStart, width - gutterEnd - box)),
    };
  });
  const kept: ChartAxisLabel[] = [];
  placed.forEach((t, i) => {
    const previous = kept.at(-1);
    if (!previous || t.left >= previous.left + previous.width + spacing) kept.push(t);
    else if (i === placed.length - 1 && kept.length > 1) {
      kept.pop();
      const before = kept.at(-1);
      if (!before || t.left >= before.left + before.width + spacing) kept.push(t);
    }
  });
  return kept;
}
