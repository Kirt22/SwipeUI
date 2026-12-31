// swipeui:island-core@1.0.0
/**
 * The neck, as pure functions. Where the iPhone's status bar stays, a wide panel opens below it, as a
 * card, and the island runs down into the card's top edge with a round corner on either side, as if it
 * had been poured out. Units are points. Each function is a worklet.
 */

/** What of an open shape still stands between the clock and the signal bars, above its card. */
export type IslandNeck = {
  /** Its width, and the corners at its top. */
  width: number;
  radius: number;
  /** How far below the shape's top the card begins. */
  edge: number;
  /** The round corner where the two meet, which turns inwards. */
  round: number;
};

/**
 * The three round corners between the top of the neck and the card's side, on the right: the left is
 * their mirror image. They are measured from the middle of the shape's top edge.
 */
export type IslandJoint = {
  /** The neck's own corner: its middle and its radius. */
  neckX: number;
  neckY: number;
  neckRound: number;
  /** The corner where the two meet. */
  x: number;
  y: number;
  round: number;
  /** The card's own. */
  cardX: number;
  cardY: number;
  cardRound: number;
  /**
   * The way to the middle one from the neck's corner and from the card's, in radians: 0 is to the right,
   * and up is below 0. The line turns from one corner into the next there.
   */
  leaves: number;
  lands: number;
};

/** Closer than this two corners are the same, and there is no telling which way the one lies from the other. */
const NEAR = 0.01;

/**
 * The corners of a line `gap` outside a shape with a neck. A line further out has two larger ones and a
 * smaller one between them, all three round the same middles, so it stays as far away everywhere.
 */
export function islandJoint(
  shape: { width: number; radius: number },
  neck: IslandNeck,
  gap: number,
): IslandJoint {
  'worklet';
  const { edge, round } = neck;
  const half = neck.width / 2;
  const past = shape.width / 2 - half;
  const neckX = half - neck.radius;
  const neckY = neck.radius;
  const cardX = shape.width / 2 - shape.radius;
  const cardY = edge + shape.radius;
  const over = round + shape.radius;
  const under = round + neck.radius;
  const low = over - past;
  // It lies on the card's flat top edge, or on the corner of a card that is barely wider than the neck.
  const flat = low <= 0;
  let x = half + round;
  let y = flat ? edge - round : cardY - Math.sqrt(Math.max(over * over - low * low, 0));
  let leaves = 0;
  let lands = flat ? -Math.PI / 2 : Math.atan2(y - cardY, x - cardX);
  if (y < neckY) {
    // The card has come so near the top that the neck has no straight side left: it lies on the neck's
    // own corner, and on the card's top edge or its corner.
    const high = neckY - edge + round;
    x = neckX + Math.sqrt(Math.max(under * under - high * high, 0));
    y = edge - round;
    lands = -Math.PI / 2;
    if (x > cardX) {
      const across = cardX - neckX;
      const down = cardY - neckY;
      const apart = Math.sqrt(across * across + down * down);
      if (apart < NEAR) {
        // The two corners are one, and the line leaves the one and lands on the other anywhere on it.
        x = neckX + under;
        y = neckY;
      } else {
        const way = (under * under - over * over + apart * apart) / (2 * apart);
        const along = Math.min(Math.max(way, -under), under);
        const out = Math.sqrt(under * under - along * along);
        x = neckX + (along * across + out * down) / apart;
        y = neckY + (along * down - out * across) / apart;
      }
      lands = Math.atan2(y - cardY, x - cardX);
    }
    leaves = Math.atan2(y - neckY, x - neckX);
  }
  return {
    neckX,
    neckY,
    neckRound: Math.max(neck.radius + gap, 0),
    x,
    y,
    round: Math.max(round - gap, 0),
    cardX,
    cardY,
    cardRound: Math.max(shape.radius + gap, 0),
    leaves,
    lands,
  };
}
