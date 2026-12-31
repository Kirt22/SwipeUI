// swipeui:tab-bar-core@1.8.0
/**
 * The maths of a finger sliding along a tab bar: where it is among the tabs, which tab it settles
 * on when it lifts, and how much of its box a folding bar leaves empty. Pure functions that also run
 * on the UI thread, with nothing to import, so a test or a browser demo can call them too.
 */

/**
 * The numbers every slide shares.
 *
 * - `slop`: how far a finger moves sideways before a slide starts, in points.
 * - `band`: the most the rubber band past either end gives, in tabs, and `give` how readily.
 * - `project`: how far ahead a flick looks, in seconds, and `reach` the most it carries, in tabs.
 * - `fail`: how far a finger may move up or down before the slide gives way to a scroll or the
 *   system's home swipe, in points.
 */
export const TAB_BAR_SLIDE = {
  slop: 6,
  band: 0.45,
  give: 0.55,
  project: 0.08,
  reach: 0.6,
  fail: 10,
} as const;

/** How far inside its own box a bar is drawn, from each edge, in points. */
export type TabBarSlideTrim = { left: number; top: number; right: number; bottom: number };

const within = (value: number, low: number, high: number) => {
  'worklet';
  return Math.max(low, Math.min(high, value));
};

/**
 * A finger at `x` as a place among the tabs: 0 on the first tab's centre, 1.5 halfway between the
 * second and the third. `centres` are the tabs' centres in tab order, evenly spaced or not, and
 * running down in right-to-left layouts. Past either end a rubber band gives up to `band` of a tab,
 * harder the further you pull; `raw` is the same place without it.
 */
export function scrubPosition(x: number, centres: readonly number[], band: number, give: number) {
  'worklet';
  const last = centres.length - 1;
  if (last < 1) return { raw: 0, position: 0 };
  const way = (centres[last] ?? 0) < (centres[0] ?? 0) ? -1 : 1;
  // The two neighbours the finger is between; past an end, the two nearest to it.
  let tab = 0;
  while (tab < last - 1 && ((centres[tab + 1] ?? 0) - x) * way < 0) tab += 1;
  const start = centres[tab] ?? 0;
  const step = (centres[tab + 1] ?? start) - start;
  const raw = step === 0 ? tab : tab + (x - start) / step;
  const rubber = (over: number) => band * (1 - 1 / ((over * give) / band + 1));
  let position = raw;
  if (raw < 0) position = -rubber(-raw);
  else if (raw > last) position = last + rubber(raw - last);
  return { raw, position };
}

/**
 * The tab a lifted finger settles on: the nearest to `position` after looking `project` seconds
 * ahead at `velocity` tabs a second, never more than `reach` tabs further.
 */
export function settleTarget(
  position: number,
  velocity: number,
  count: number,
  project: number,
  reach: number,
) {
  'worklet';
  return within(Math.round(position + within(velocity * project, -reach, reach)), 0, count - 1);
}

/**
 * A finger's speed in tabs a second, from its speed in points a second at `position`. Centres that
 * run down, as they do in right-to-left layouts, turn it round.
 */
export function slideSpeed(velocity: number, position: number, centres: readonly number[]) {
  'worklet';
  const tab = within(Math.floor(position), 0, Math.max(0, centres.length - 2));
  const start = centres[tab] ?? 0;
  const step = (centres[tab + 1] ?? start) - start;
  return step === 0 ? 0 : velocity / step;
}

/** The centres of tabs that share a width equally, in tab order; right-to-left mirrors them. */
export function equalCentres(width: number, count: number, rtl: boolean): number[] {
  'worklet';
  return Array.from({ length: count }, (_, tab) => {
    const place = rtl ? count - 1 - tab : tab;
    return (width * (place + 0.5)) / count;
  });
}

/** The `trim` of a bar drawn as `frame` inside a box of `width` by `height`. */
export function slideTrim(
  frame: { x: number; y: number; width: number; height: number },
  width: number,
  height: number,
): TabBarSlideTrim {
  'worklet';
  return {
    left: frame.x,
    top: frame.y,
    right: width - frame.x - frame.width,
    bottom: height - frame.y - frame.height,
  };
}
