// swipeui:effects-core@1.0.0
import { createRandom } from '@/components/swipeui/lib/effects-core';

/**
 * A dash field draws many falling dots with a handful of animated values. Each batch is one SVG
 * path of gently swaying columns, stroked with a dash pattern of near-zero dashes and round caps,
 * so every dash is a dot. Moving the batch's dash offset slides all its dots along their columns
 * at once: one animated value moves a whole batch, never one view per dot.
 */

/** One batch of a field: dots of one size, falling at one speed. */
export type DashLayer = {
  /** This batch's share of the field's dots. Shares are relative to each other. */
  share: number;
  /** Dot diameter, in points. */
  size: number;
  /** Fall speed, in points a second at the clock's nominal pace. */
  speed: number;
  /** How far each column sways to either side, in points. */
  sway: number;
  /** How strongly wind leans this batch, from 0 to 1. @default 1 */
  drift?: number;
  /** The batch's opacity, from 0 to 1. */
  opacity: number;
};

/** A built batch: draw `d` stroked with `dashes`, and move its dash offset with `dashOffset`. */
export type DashBatch = {
  /** Path data: one swaying column per subpath. */
  d: string;
  /** The stroke dash pattern: a dot, then the gap to the next dot. */
  dashes: readonly number[];
  /** The pattern's length. Moving the offset by this much draws the same picture again. */
  period: number;
  /** How far one clock cycle carries the dots: a whole number of periods, so loops are seamless. */
  travel: number;
  /** Stroke width: the dots' diameter. */
  size: number;
  /** The batch's opacity. */
  opacity: number;
  /** Columns in the path. */
  columns: number;
};

export type DashFieldOptions = {
  /** Field width, in points. */
  width: number;
  /** Field height, in points. */
  height: number;
  /** Roughly how many dots are in view at once, across every batch. */
  count: number;
  /** Seed for the columns' places, sway and spacing. */
  seed: number;
  /** The batches, from farthest to nearest (later batches draw on top). */
  layers: readonly DashLayer[];
  /** Seconds one clock cycle lasts at the nominal pace. */
  cycle: number;
  /** Sideways lean, from -1 (towards the left) to 1 (towards the right). @default 0 */
  wind?: number;
};

/** A dash this short with round caps draws as a dot the size of the stroke. */
const DOT = 0.1;
/** Sideways points per point of fall at full wind. */
const WIND_SLOPE = 0.42;

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));
const fmt = (value: number) => String(Math.round(value * 10) / 10);

/** Builds a field's batches. The same options always give the same paths. */
export function buildDashField({
  width,
  height,
  count,
  seed,
  layers,
  cycle,
  wind = 0,
}: DashFieldOptions): DashBatch[] {
  if (!(width > 0 && height > 0 && count > 0 && cycle > 0)) return [];
  const random = createRandom(seed);
  const shares = layers.reduce((sum, layer) => sum + Math.max(0, layer.share), 0) || 1;
  const lean = clamp(Number.isFinite(wind) ? wind : 0, -1, 1) * WIND_SLOPE;
  return layers.map((layer) => {
    const dots = Math.max(1, Math.round((count * Math.max(0, layer.share)) / shares));
    const margin = layer.size * 2 + layer.sway + 4;
    const top = -margin;
    const bottom = height + margin;
    const slope = lean * (layer.drift ?? 1);
    const shift = slope * (bottom - top);
    // Leaning columns start upwind of the field, so the wind never leaves an edge bare.
    const left = -layer.sway - Math.max(0, shift);
    const right = width + layer.sway - Math.min(0, shift);
    const reach = right - left;
    // One or two dots per column in view: columns this sparse never read as lines. A slow batch
    // needs a long enough cycle to reach that spacing.
    const distance = layer.speed * cycle;
    const steps = Math.max(1, Math.round(distance / clamp(height * 0.62, 140, 560)));
    const period = distance / steps;
    const columns = Math.max(1, Math.round((dots * period * reach) / (height * width)));
    const parts: string[] = [];
    for (let column = 0; column < columns; column += 1) {
      const origin = left + ((column + random.range(0.15, 0.85)) * reach) / columns;
      // A random start puts each column's dots at their own heights.
      const start = top - random.next() * period;
      const half = random.range(60, 120);
      const swing = 2 * layer.sway * random.range(0.55, 1.15) * (random.next() < 0.5 ? -1 : 1);
      const axis = (y: number) => origin + slope * (y - top);
      let path = `M${fmt(axis(start))} ${fmt(start)}Q${fmt(axis(start + half / 2) + swing)} ${fmt(
        start + half / 2,
      )} ${fmt(axis(start + half))} ${fmt(start + half)}`;
      for (let y = start + 2 * half; y - half < bottom; y += half)
        path += `T${fmt(axis(y))} ${fmt(y)}`;
      parts.push(path);
    }
    return {
      d: parts.join(''),
      dashes: [DOT, period - DOT],
      period,
      travel: period * steps,
      size: layer.size,
      opacity: layer.opacity,
      columns,
    };
  });
}

/** The dash offset that carries a batch's dots `phase` of a cycle down their columns. */
export function dashOffset(phase: number, travel: number) {
  'worklet';
  return -(phase - Math.floor(phase)) * travel;
}
