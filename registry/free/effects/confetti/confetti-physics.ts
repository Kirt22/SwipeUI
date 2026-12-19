// swipeui:confetti@1.0.0
import { draggedTravel, seededSpecs, smoothStep } from '@/components/swipeui/lib/effects-core';
import type { EffectTone, Random } from '@/components/swipeui/lib/effects-core';

/** Where a burst comes from. */
export type ConfettiVariant = 'top' | 'bottom' | 'corners';
/** A piece's cut: a paper rectangle, a round dot or a long thin strip. */
export type ConfettiShape = 'rect' | 'circle' | 'strip';

/** One piece's flight, worked out once per burst. Distances in points, times in seconds. */
export type ConfettiPiece = {
  shape: ConfettiShape;
  tone: EffectTone;
  width: number;
  height: number;
  /** Launch point. */
  x: number;
  y: number;
  /** Launch velocity; y grows downwards. */
  vx: number;
  vy: number;
  /** The steady speed it falls at once drag has taken the launch out of it. */
  fall: number;
  /** How quickly drag slows it, per second. */
  drag: number;
  /** Seconds after the burst starts that this piece leaves. */
  delay: number;
  /** Side-to-side flutter: reach in points, rate in radians a second, starting angle. */
  sway: number;
  swayRate: number;
  swayPhase: number;
  /** Turn in the plane, in degrees a second, from `angle`. */
  spin: number;
  angle: number;
  /** End-over-end tumble, in degrees a second. */
  flip: number;
  /** A side-to-side rock: its reach in degrees and rate in radians a second. */
  twist: number;
  twistRate: number;
  /** Seconds into its flight that it starts to fade, and is gone. */
  fadeFrom: number;
  fadeTo: number;
};

/** Where a piece is and how it is turned at one moment of its flight. */
export type ConfettiFrame = {
  x: number;
  y: number;
  spin: number;
  flip: number;
  twist: number;
  opacity: number;
};

/** One burst lasts four and a half seconds of flight; the app's feel sets how long that takes. */
export const CONFETTI_SECONDS = 4.5;
/** The most pieces on screen at once, across every burst. */
export const CONFETTI_MAX = 120;

const SHAPE_WEIGHT: Record<ConfettiShape, number> = { rect: 0.5, strip: 0.3, circle: 0.2 };

function pickShape(random: Random, shapes: readonly ConfettiShape[]): ConfettiShape {
  const total = shapes.reduce((sum, shape) => sum + SHAPE_WEIGHT[shape], 0);
  let roll = random.next() * total;
  for (const shape of shapes) {
    roll -= SHAPE_WEIGHT[shape];
    if (roll < 0) return shape;
  }
  return shapes[shapes.length - 1] ?? 'rect';
}

/** Paper size for a cut, with a little variety in scale. */
function cut(random: Random, shape: ConfettiShape) {
  // A spread of scales reads as depth: small pieces seem farther away.
  const scale = random.range(0.7, 1.3);
  if (shape === 'circle') {
    const size = random.range(7, 9.5) * scale;
    return { width: size, height: size };
  }
  if (shape === 'strip')
    return { width: random.range(3.6, 4.8) * scale, height: random.range(16, 24) * scale };
  return { width: random.range(8, 11) * scale, height: random.range(11, 16) * scale };
}

export type ConfettiSpecOptions = {
  variant: ConfettiVariant;
  count: number;
  width: number;
  height: number;
  tones: readonly EffectTone[];
  shapes: readonly ConfettiShape[];
  seed: number;
};

/**
 * Every piece of one burst. The same options always give the same burst; a new seed gives a
 * new one. Speeds scale with the field's height, so a burst fills a card or a whole screen the
 * same way and lasts the same time.
 */
export function confettiPieces({
  variant,
  count,
  width,
  height,
  tones,
  shapes,
  seed,
}: ConfettiSpecOptions): ConfettiPiece[] {
  const scale = Math.min(1000, Math.max(240, height));
  return seededSpecs(Math.min(CONFETTI_MAX, count), seed, (random, index) => {
    const shape = pickShape(random, shapes);
    const size = cut(random, shape);
    // Round dots fall faster than paper, and strips float the longest.
    const weight = shape === 'circle' ? 1.35 : shape === 'strip' ? 0.85 : 1;
    const common = {
      shape,
      tone: random.pick(tones),
      ...size,
      fall: random.range(0.22, 0.36) * scale * weight,
      sway: random.range(8, 26) * (shape === 'circle' ? 0.4 : 1),
      swayRate: random.range(2.6, 6),
      swayPhase: random.range(0, Math.PI * 2),
      spin: random.range(60, 360) * (random.next() < 0.5 ? -1 : 1),
      angle: random.range(0, 360),
      flip: random.range(300, shape === 'strip' ? 1000 : 760),
      twist: random.range(18, 40),
      twistRate: random.range(2.5, 6),
    };
    if (variant === 'bottom') {
      // A fountain from the bottom centre: a fan that opens as it rises, then rains back down.
      const aim = random.range(-1, 1);
      const drag = random.range(2, 2.6) / weight;
      const delay = random.next() ** 2 * 0.2;
      return {
        ...common,
        x: width / 2 + random.range(-0.03, 0.03) * width,
        y: height + 10,
        vx: aim * random.range(0.45, 1) * width * 0.62 * drag,
        vy: -random.range(1.45, 2.5) * scale * (1 - 0.25 * Math.abs(aim)),
        drag,
        delay,
        ...fade(random, delay),
      };
    }
    if (variant === 'corners') {
      // Two cannons in the top corners, aimed inwards and a little down.
      const left = index % 2 === 0;
      const drag = random.range(2.1, 2.8) / weight;
      const delay = random.next() ** 2 * 0.14;
      const reach = random.range(0.18, 0.98) * width;
      const drop = (random.range(-0.02, 0.42) + Math.abs(random.spread()) * 0.12) * scale;
      return {
        ...common,
        x: left ? -4 : width + 4,
        y: -4,
        vx: (left ? 1 : -1) * reach * drag,
        vy: drop * drag,
        drag,
        delay,
        ...fade(random, delay),
      };
    }
    // A shower from above: pieces pour in over the first second, a few thrown deep into the
    // screen and most held near the top, so the fall fills the height rather than moving as a band.
    const drag = random.range(2.2, 3) / weight;
    const delay = random.next() ** 1.6 * 0.9;
    return {
      ...common,
      x: random.range(-0.04, 1.04) * width,
      y: -random.range(0.02, 0.18) * scale - 14,
      vx: random.range(-0.14, 0.14) * scale,
      vy: (0.35 + random.next() ** 1.4 * 1.75) * scale,
      drag,
      delay,
      ...fade(random, delay),
    };
  });
}

/** Each piece fades in its last stretch, and is gone before the burst ends. */
function fade(random: Random, delay: number) {
  const left = CONFETTI_SECONDS - delay;
  const fadeTo = left - random.range(0, 0.2);
  return { fadeFrom: fadeTo - random.range(0.6, 1.2), fadeTo };
}

/** A piece's place, turn and opacity `t` seconds into the burst. */
export function confettiFrame(piece: ConfettiPiece, t: number): ConfettiFrame {
  'worklet';
  const flight = t - piece.delay;
  if (flight <= 0)
    return { x: piece.x, y: piece.y, spin: piece.angle, flip: 0, twist: 0, opacity: 0 };
  // The flutter grows as drag takes the launch speed away.
  const settled = 1 - Math.exp(-piece.drag * flight);
  return {
    x:
      piece.x +
      draggedTravel(piece.vx, 0, piece.drag, flight) +
      piece.sway * settled * Math.sin(piece.swayRate * flight + piece.swayPhase),
    y: piece.y + draggedTravel(piece.vy, piece.fall, piece.drag, flight),
    // It spins flat, turns end over end on one axis and only rocks on the other, so a piece is
    // seldom seen edge on from both at once.
    spin: piece.angle + piece.spin * flight,
    flip: piece.flip * flight,
    twist: piece.twist * Math.sin(piece.twistRate * flight + piece.swayPhase),
    opacity: Math.min(1, flight / 0.06) * (1 - smoothStep(piece.fadeFrom, piece.fadeTo, flight)),
  };
}
