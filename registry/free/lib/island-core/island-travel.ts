// swipeui:island-core@1.0.0
import { clamp, islandCard, mix, smoothstep } from '@/components/swipeui/lib/island-shape';
import type { IslandShape } from '@/components/swipeui/lib/island-shape';

/**
 * Something on its way from beside the island to its place in the panel, in points. `x` and `y` are its
 * middle: `x` from the middle of the island, and `y` from the top of the panel. Where the panel opens
 * below the status bar, that is the top of the card.
 */
export type IslandTraveller = {
  x: number;
  y: number;
  width: number;
  height: number;
  /** Its corners. Give half of its height for a round thing, and for words. */
  corner: number;
};

/** What it has to find its way through. */
export type IslandTravelSpace = {
  /** The black in this frame: `useIsland().shape.get()`. */
  shape: IslandShape;
  /** Half of the width the open panel would have in this frame with nothing in its way. */
  half: number;
  /** The iPhone's own island: half of its width, and its height. */
  rest: { half: number; height: number };
  /** The black round the shape that a line lies on. @default 0 */
  collar?: number;
};

/** What it keeps to the edge of the black and to the iPhone's own island, in points. */
const AIR = 1;
/** It is all the way down below the iPhone's own island once this share of it would be behind it. */
const UNDER = 0.6;

/**
 * Where to draw something that travels from beside the island into the panel, in this frame. Work out its
 * place as if nothing were in the way, and pass it through here. Where the status bar stays, the panel is
 * a card below it that hangs from the island by a neck: then this takes it down with the card's top, and
 * to the side no faster than the card gets wider, below the iPhone's own island and clear of the card's
 * round corners. Where there is no neck it comes back as it went in.
 *
 * What comes back is its middle, and `y` is then from the island's top edge, as in the `travel` of an
 * `IslandShell`.
 *
 * @example
 * const { frame, open, shape } = useIsland();
 * const half = frame.width / 2;
 * const style = useAnimatedStyle(() => {
 *   const t = open.get();
 *   const size = mix(16, 60, t);
 *   const own = { x: mix(-73, -140, t), y: mix(18, 50, t), width: size, height: size, corner: size / 4 };
 *   const { x, y } = islandTravel(own, {
 *     shape: shape.get(),
 *     half: mix(half + 20, 190, t),
 *     rest: { half, height: frame.height },
 *   });
 *   return {
 *     width: size,
 *     height: size,
 *     transform: [{ translateX: x - size / 2 }, { translateY: y - size / 2 }],
 *   };
 * });
 */
export function islandTravel(
  own: IslandTraveller,
  { shape, half, rest, collar = 0 }: IslandTravelSpace,
): { x: number; y: number } {
  'worklet';
  if (!shape.neck) return { x: own.x, y: own.y };
  const card = islandCard(shape);
  const wide = card.width / 2 - collar;
  const top = shape.neck.edge;
  const bottom = shape.height - 2 * collar;
  const { width, height } = own;
  const corner = Math.min(own.corner, width / 2, height / 2);
  const round = Math.min(card.radius - collar, wide, (bottom - top) / 2);
  // Its outer corner is a circle inside the card's: the way from the middle of the one to the other.
  const turn = Math.max(round - corner - AIR, 0);
  const outer = width / 2 - corner - (wide - round);
  // To the right of the middle, and turned round again at the end.
  const sign = own.x < 0 ? -1 : 1;
  // As much of the card is beside it as there would be of the panel, for the size the two have.
  const beside = (half - Math.abs(own.x) - width / 2) * (half > 0 ? Math.min(wide / half, 1) : 1);
  const x = Math.max(Math.min(wide, half) - beside - width / 2, 0);
  let y = own.y + top;
  const behind = width > 0 ? (rest.half - x + width / 2) / (UNDER * width) : 0;
  const below = rest.height + AIR + height / 2;
  if (y < below) y = mix(y, below, smoothstep(0, 1, behind));
  // As far down, and up, as the card's round corners let it here. What is too large stands in the middle.
  const across = clamp(x + outer, 0, turn);
  const reach = round - corner - Math.sqrt(turn * turn - across * across);
  const high = top + reach + height / 2;
  const low = bottom - reach - height / 2;
  y = high < low ? clamp(y, high, low) : (top + bottom) / 2;
  return { x: sign * Math.min(x, Math.max(turn - outer, 0)), y };
}
