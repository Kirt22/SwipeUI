// swipeui:icon-effect@1.0.0
/**
 * Gulp: a drop falls into the notch and the icon swallows it. Undone, it drains out of the tip.
 *
 * The outline is a glass that bends: its own corners and handles are moved, so with nothing pushing
 * on it, it is exactly the resting icon. The liquid is two waves cut to that glass.
 */
import { Circle, ClipPath, Defs, G, Path } from 'react-native-svg';
import {
  bell,
  bump,
  clamp,
  ease,
  fade,
  fly,
  keys,
  knock,
  lerp,
  mix,
  num,
  place,
  ringDown,
  seg,
  squash,
} from '@/components/swipeui/effects/icon-effect-math';
import type { Point } from '@/components/swipeui/effects/icon-effect-math';
import { defineIconEffect } from '@/components/swipeui/effects/icon-effect';
import { ICON_WHITE } from '@/components/swipeui/effects/icon-effect-palette';
import { LINE, stageParts, useIconIds } from '@/components/swipeui/effects/icon-effect-parts';
import { at, inside, pointAt, smooth, warp } from '@/components/swipeui/effects/icon-effect-paths';
import type { IconShape } from '@/components/swipeui/effects/icon-effect-paths';
import type { IconArt, IconStage } from '@/components/swipeui/effects/icon-effect-types';

type GulpPose = {
  /** The outline's colour: 0 off, 1 on. */
  ink: number;
  // The whole icon: how far it dips, its height, its lean.
  y: number;
  sy: number;
  lean: number;
  // What pushes on the glass: the notch dips and widens, a lump goes down, the tip is pulled out.
  notch: number;
  gape: number;
  bulge: number;
  bulgeY: number;
  pull: number;
  // The liquid: how full, how tilted, and its waves.
  level: number;
  tilt: number;
  wave: number;
  phase: number;
  // The tint of the empty glass, and the light on its shoulder.
  glass: number;
  gloss: number;
  // The drop: its place, its size, and how long it is stretched.
  dropX: number;
  dropY: number;
  dropS: number;
  dropL: number;
  // The droplet that hops out, and the bubble that rises.
  hopX: number;
  hopY: number;
  hopS: number;
  bubX: number;
  bubY: number;
  bubS: number;
};

/** Measured once for each outline. */
type GulpMade = {
  /** The light on its left shoulder, as a path. */
  gloss: string;
  /** The size of a drop its notch lets through. */
  drop: number;
};

/** The glass, bent for this frame: it is drawn, and it cuts the liquid. */
type GulpShared = { glass: string };

type GulpStage = IconStage<GulpMade>;

// ---- Geometry ------------------------------------------------------------------------------------

/** Everything that pushes on the glass. */
export type GulpPush = Pick<GulpPose, 'notch' | 'gape' | 'bulge' | 'bulgeY' | 'pull'>;

/** Where one point of the glass goes. */
export function bendGlass(x: number, y: number, shape: IconShape, push: GulpPush): Point {
  'worklet';
  const { top, tip, box } = shape;
  const aside = x - top[0];
  const far = Math.abs(aside);
  const near = bell(y - top[1], 3.4);
  const low = seg(y, tip[1] - 6.5, tip[1]);
  const dip = push.notch * bell(aside, 2.4) * near;
  const drip = push.pull * low * low * bell(x - tip[0], 3);
  const widen = Math.sign(aside) * push.gape * near * bell(far - 1.6, 1.9) * Math.min(1, far);
  const lump = ((x - tip[0]) / (box.width / 2)) * push.bulge * bell(y - push.bulgeY, 3.6);
  return [x + widen + lump, y + dip + drip];
}

/** The liquid: everything under a wavy, tilted surface at height `y`. */
export function liquid(
  y: number,
  { tilt, wave, phase }: Pick<GulpPose, 'tilt' | 'wave' | 'phase'>,
  [left, right, floor]: readonly [left: number, right: number, floor: number],
): string {
  'worklet';
  const surface: Point[] = [];
  for (let i = 0; i <= 6; i++) {
    const x = lerp(left, right, i / 6);
    const swell = wave * Math.sin(phase + (i / 6) * 7.4);
    surface.push([x, y + (x - (left + right) / 2) * tilt + swell]);
  }
  const foot = num(floor);
  return `${smooth(surface, false)}L${num(right)} ${foot}L${num(left)} ${foot}Z`;
}

/** How wide an outline is, `below` units under its top: what a drop has to go through. */
export function mouthWidth({ points, top }: IconShape, below: number): number {
  const y = top[1] + below;
  let left = -Infinity;
  let right = Infinity;
  points.forEach((a, i) => {
    const b = pointAt(points, (i + 1) % points.length);
    if (a[1] > y === b[1] > y) return;
    const x = a[0] + ((b[0] - a[0]) * (y - a[1])) / (b[1] - a[1]);
    if (x <= top[0]) left = Math.max(left, x);
    else right = Math.min(right, x);
  });
  return Number.isFinite(right - left) ? right - left : 0;
}

/** The drop's size for a mouth: whole when it is 7 wide or more, never under half. */
export function dropSize(mouth: number): number {
  return clamp((mouth + 2) / 9, 0.5, 1);
}

/** How far the light on the shoulder keeps from the edge. */
const GLOSS_ROOM = 1.6;

/**
 * A curved light on the left shoulder of any outline: the outline itself, drawn in. Where that comes
 * too close to an edge it looks for a roomier place near by, shorter, or there is none ('').
 */
export function glossPath({ points, box }: IconShape): string {
  // Five places along the outline, moved `inward` towards its middle.
  const lay = (from: number, step: number, inward: number) =>
    Array.from({ length: 5 }, (_, i): Point => {
      const edge = at(points, from + i * step);
      return [lerp(edge.x, box.cx, inward), lerp(edge.y, box.cy, inward)];
    });
  const roomOf = (line: readonly Point[]) =>
    Math.min(
      ...line.map(([x, y]) =>
        inside(points, x, y) ? Math.min(...points.map((p) => Math.hypot(p[0] - x, p[1] - y))) : 0,
      ),
    );
  const usual = lay(0.755, 0.036, 0.26);
  if (roomOf(usual) >= GLOSS_ROOM) return smooth(usual, false);
  let best: Point[] | null = null;
  let most = GLOSS_ROOM;
  for (let from = 0.6; from < 0.96; from += 0.02) {
    for (const inward of [0.3, 0.38, 0.46]) {
      const line = lay(from, 0.02, inward);
      const room = roomOf(line) - Math.abs(from - 0.78) * 4;
      if (room > most) {
        most = room;
        best = line;
      }
    }
  }
  return best ? smooth(best, false) : '';
}

// ---- Poses ---------------------------------------------------------------------------------------

/** When the drop hits the notch. */
const HIT = 0.26;

function on(t: number, { shape }: GulpStage): GulpPose {
  'worklet';
  const [topX, topY] = shape.top;
  const tipY = shape.tip[1];
  const since = t - HIT;
  // The hit squashes it, the liquid slops from side to side, and full, it shakes once like jelly.
  const wobble =
    ringDown(seg(since, 0.036, 0.6), { freq: 3.1, damp: 4.6 }) * fade(seg(t, 0.44, 0.66));
  const jelly = knock(seg(t, 0.71, 1), { freq: 1.9, damp: 3 }) * fade(seg(t, 0.84, 1));
  const slosh =
    Math.sin((t - 0.36) * 2 * Math.PI * 4.1) *
    Math.exp(-(t - 0.36) * 3.6) *
    seg(t, 0.36, 0.42) *
    fade(seg(t, 0.66, 0.82));
  const hop = seg(t, 0.27, 0.47);
  let sy = 1 - 0.18 * wobble + 0.075 * jelly;
  if (since < 0.036) {
    const flat = HIT + 0.014;
    sy = keys(t, [
      [0, 1],
      [0.09, 0.95],
      [0.24, 1.13, ease.inOutQuad],
      [HIT, 1.1],
      [flat, 0.82, ease.out],
    ]);
  }
  return {
    ink: seg(t, 0, 0.05),
    y: keys(t, [
      [0, 0],
      [0.1, 0.5],
      [0.24, -1.1, ease.inOutQuad],
      [HIT + 0.012, 0.7, ease.out],
      [HIT + 0.05, 0.7],
      [0.4, -0.3],
      [0.52, 0],
    ]),
    sy,
    lean:
      -11 * slosh +
      keys(t, [
        [0, 0],
        [0.1, -2.5],
        [0.24, 0],
      ]),
    notch: keys(t, [
      [0, 0],
      [0.1, 1.7, ease.out],
      [0.23, 2.9, ease.inOutQuad],
      [0.265, 2.4],
      [0.3, -0.35, ease.out],
      [0.4, 0.5],
      [0.5, 0],
    ]),
    gape: keys(t, [
      [0, 0],
      [0.1, 0.9, ease.out],
      [0.23, 1.7],
      [0.265, 1.5],
      [0.3, -0.7, ease.out],
      [0.4, 0.2],
      [0.5, 0],
    ]),
    bulge: keys(t, [
      [HIT + 0.01, 0],
      [0.33, 1.5, ease.out],
      [0.38, 1.7],
      [0.46, 0],
    ]),
    bulgeY: keys(t, [
      [HIT, topY + 3.5],
      [0.43, tipY - 4, ease.inOutQuad],
    ]),
    pull: 0,
    level: keys(t, [
      [0.34, 0],
      [0.43, 0.22, ease.outQuad],
      [0.54, 0.5, ease.linear],
      [0.66, 0.78, ease.linear],
      [0.78, 1, ease.outQuad],
    ]),
    tilt: 0.8 * slosh,
    wave: keys(t, [
      [0.34, 0],
      [0.42, 1.1],
      [0.6, 0.8],
      [0.78, 0],
    ]),
    phase: seg(t, 0.32, 0.78) * 9,
    glass: keys(t, [
      [0.02, 0],
      [0.12, 1],
      [0.84, 1],
      [1, 0],
    ]),
    gloss: keys(t, [
      [0.04, 0],
      [0.16, 0.55],
      [0.4, 0.7],
      [0.8, 0.85],
      [1, 0],
    ]),
    dropX: topX,
    dropY: keys(t, [
      [0, topY - 15.5],
      [0.1, topY - 14, ease.outQuad],
      [HIT + 0.012, topY + 3.6, ease.in],
      [HIT + 0.05, topY + 4.4],
      [0.42, tipY - 3.4, ease.inOutQuad],
    ]),
    dropS: keys(t, [
      [0, 0],
      [0.055, 1.34, ease.out],
      [0.1, 1.2],
      [HIT + 0.02, 1.2],
      [0.4, 1.05],
      [0.45, 0, ease.inQuad],
    ]),
    dropL: keys(t, [
      [0.03, 0.86],
      [0.1, 1.02],
      [0.25, 1.45, ease.inQuad],
      [HIT + 0.012, 0.95],
      [0.3, 0.68, ease.out],
      [0.42, 0.95],
    ]),
    hopX: topX + lerp(1.8, 6.4, hop),
    hopY: fly([0, topY], [0, topY + 1.6], 10.5, hop)[1],
    hopS: keys(t, [
      [0.265, 0],
      [0.3, 1, ease.out],
      [0.42, 0.9],
      [0.47, 0, ease.inQuad],
    ]),
    bubX: 9.8 + 1.9 * Math.sin(t * 34) * seg(t, 0.44, 0.52),
    bubY: keys(t, [
      [0.43, tipY - 4.5],
      [0.68, topY + 2.6, ease.inOutQuad],
    ]),
    bubS: keys(t, [
      [0.44, 0],
      [0.5, 1, ease.out],
      [0.64, 1.2, ease.linear],
      [0.675, 1.55, ease.out],
      [0.69, 0, ease.linear],
    ]),
  };
}

function off(t: number, { shape }: GulpStage): GulpPose {
  'worklet';
  const [topX, topY] = shape.top;
  const [tipX, tipY] = shape.tip;
  // The drip lets go at half time, and the icon springs back up from it.
  const gone = seg(t, 0.5, 1);
  const back = knock(gone, { freq: 1.5, damp: 3 }) * fade(seg(t, 0.75, 1));
  const height = keys(t, [
    [0, 1],
    [0.14, 0.94],
    [0.48, 1.06],
    [0.52, 1.06],
    [0.66, 1, ease.out],
  ]);
  return {
    ink: 1 - seg(t, 0.62, 0.96),
    y: -1.2 * back,
    sy: height - (t > 0.52 ? 0.05 * back : 0),
    lean: keys(t, [
      [0, 0],
      [0.24, 5],
      [0.55, -3],
      [0.85, 0],
    ]),
    notch: keys(t, [
      [0, 0],
      [0.2, 0.9],
      [0.5, 0.3],
      [0.8, 0],
    ]),
    gape: 0,
    bulge: keys(t, [
      [0, 0],
      [0.3, 0.7],
      [0.6, 0],
    ]),
    bulgeY: tipY - 6,
    pull: keys(t, [
      [0.06, 0],
      [0.46, 5.2, ease.inQuad],
      [0.56, -0.7, ease.out],
      [0.7, 0],
    ]),
    level: keys(t, [
      [0, 1],
      [0.1, 0.93, ease.inQuad],
      [0.68, 0, ease.inOutQuad],
    ]),
    tilt: keys(t, [
      [0, 0],
      [0.24, 0.3],
      [0.5, -0.2],
      [0.7, 0],
    ]),
    wave: keys(t, [
      [0, 0],
      [0.2, 0.7],
      [0.68, 0.3],
    ]),
    phase: 4 + t * 2,
    glass: keys(t, [
      [0, 0],
      [0.12, 1],
      [0.6, 1],
      [1, 0],
    ]),
    gloss: keys(t, [
      [0, 0],
      [0.15, 0.7],
      [0.6, 0.5],
      [0.95, 0],
    ]),
    dropX: keys(t, [
      [0, topX],
      [0.12, tipX],
    ]),
    dropY: keys(t, [
      [0.1, tipY - 0.5],
      [0.46, tipY + 3.6, ease.inQuad],
      [1, tipY + 24, ease.inQuad],
    ]),
    dropS: keys(t, [
      [0.2, 0],
      [0.46, 0.96, ease.outQuad],
      [0.6, 0.92],
      [1, 0, ease.inQuad],
    ]),
    dropL: 1 + 0.35 * bump(t, 0.4, 1) - 0.1 * gone,
    hopX: topX,
    hopY: topY,
    hopS: 0,
    bubX: 12,
    bubY: tipY - 6,
    bubS: 0,
  };
}

// ---- Drawing -------------------------------------------------------------------------------------

const { Part, Ink } = stageParts<GulpPose, GulpMade, GulpShared>();

/** A drop 3.3 round, its point up, and the light on its left. */
const DROP =
  'M0 -5.4C0.9 -3.2 3.3 -1.5 3.3 1C3.3 2.9 1.8 4.2 0 4.2C-1.8 4.2 -3.3 2.9 -3.3 1C-3.3 -1.5 -0.9 -3.2 0 -5.4Z';
const DROP_LIGHT = 'M-1.7 0.9C-1.7 1.9 -1.1 2.5 -0.3 2.6';

function share(pose: GulpPose, { shape }: GulpStage): GulpShared {
  'worklet';
  return { glass: warp(shape.runs, (x, y) => bendGlass(x, y, shape, pose)) };
}

/** The icon stands on its foot: it squashes, stretches and leans from there. */
function bodyAt(p: GulpPose, { shape }: GulpStage) {
  'worklet';
  const foot = shape.box.bottom + 1;
  return place(12, foot + p.y, { rotate: p.lean, sx: squash(p.sy), sy: p.sy, px: 12, py: foot });
}

function glassCut(_: GulpPose, __: GulpStage, { glass }: GulpShared) {
  'worklet';
  return { d: glass };
}

function glassLine(p: GulpPose, { colors }: GulpStage, { glass }: GulpShared) {
  'worklet';
  return { d: glass, stroke: mix(colors.off, colors.on, p.ink) };
}

function emptyTint(p: GulpPose) {
  'worklet';
  return { opacity: p.glass * 0.17 };
}

/** Where the surface is: from just under the tip, to just over the top. */
export function surfaceY(level: number, top: number, bottom: number): number {
  'worklet';
  return lerp(bottom + 1.6, top - 2.6, level);
}

/** From side to side, and down past the tip: the glass cuts the rest away. */
function basin({ box }: IconShape): [left: number, right: number, floor: number] {
  'worklet';
  return [box.left - 2, box.right + 2, box.bottom + 9];
}

function frontWave(p: GulpPose, { shape }: GulpStage) {
  'worklet';
  const y = surfaceY(p.level, shape.box.top, shape.box.bottom + p.pull);
  return { d: liquid(y, p, basin(shape)) };
}

/** The lighter wave behind: higher, slower, and tilted the other way. */
function backWave(p: GulpPose, { shape }: GulpStage) {
  'worklet';
  const y = surfaceY(p.level, shape.box.top, shape.box.bottom + p.pull) - p.wave * 1.1;
  const swell = { tilt: -p.tilt * 0.35, wave: p.wave * 1.15, phase: p.phase * 0.7 + 2.4 };
  return {
    d: liquid(y, swell, basin(shape)),
    opacity: seg(p.level, 0, 0.04) * (1 - seg(p.level, 0.8, 0.93)),
  };
}

function bubbleAt(p: GulpPose) {
  'worklet';
  return place(p.bubX, p.bubY, { sx: p.bubS, sy: p.bubS });
}

function glossFade(p: GulpPose) {
  'worklet';
  return { opacity: p.gloss };
}

function dropAt(p: GulpPose, { made }: GulpStage) {
  'worklet';
  const size = made.drop * p.dropS;
  return place(p.dropX, p.dropY, { sx: size / Math.sqrt(p.dropL), sy: size * p.dropL });
}

function hopAt(p: GulpPose, { made }: GulpStage) {
  'worklet';
  // It goes when it is still a dot, not a speck.
  const size = p.hopS > 0.12 ? lerp(1, made.drop, 0.4) * p.hopS : 0;
  return place(p.hopX, p.hopY, { sx: size, sy: size });
}

function GulpArt({ colors, line, made }: IconArt<GulpMade>) {
  const { id, ref } = useIconIds();
  return (
    <>
      <Defs>
        <ClipPath id={id('glass')}>
          <Ink draw={glassCut} />
        </ClipPath>
      </Defs>
      <Part at={bodyAt}>
        <G clipPath={ref('glass')}>
          <Ink draw={emptyTint} d="M-12 -12H36V40H-12Z" fill={colors.on} />
          <Ink draw={backWave} fill={colors.light} />
          <Ink draw={frontWave} fill={colors.on} />
          <Part at={bubbleAt}>
            <Circle r={1.25} fill={colors.pale} opacity={0.95} />
          </Part>
        </G>
        <Ink draw={glassLine} strokeWidth={line} {...LINE} />
        <Ink draw={glossFade} d={made.gloss} stroke={ICON_WHITE} strokeWidth={1.5} {...LINE} />
      </Part>
      <Part at={dropAt}>
        <Path d={DROP} fill={colors.on} />
        <Path d={DROP_LIGHT} stroke={colors.light} strokeWidth={1.1} {...LINE} />
      </Part>
      <Part at={hopAt}>
        <Circle r={1.45} fill={colors.on} />
      </Part>
    </>
  );
}

/** A drop falls into the notch and the icon swallows it. It plays on any closed icon. */
export const gulp = defineIconEffect<GulpPose, GulpMade, GulpShared>({
  name: 'gulp',
  icon: 'heart',
  tone: 'heart',
  universal: true,
  reach: [-3, -20, 28, 46],
  poster: { clip: 'on', at: 0.55, box: [2, 1, 25, 23] },
  clips: {
    on: {
      length: 0.52,
      turn: 0.26,
      land: 0.66,
      beats: [
        [0, 'light'],
        [0.27, 'medium'],
        [0.76, 'soft'],
      ],
      pose: on,
    },
    off: {
      length: 0.27,
      turn: 0.4,
      beats: [
        [0, 'light'],
        [0.5, 'soft'],
      ],
      pose: off,
    },
  },
  make: (shape) => ({ gloss: glossPath(shape), drop: dropSize(mouthWidth(shape, 3)) }),
  share,
  Stage: GulpArt,
});
