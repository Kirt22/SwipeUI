// swipeui:icon-effect@1.0.0
/**
 * Ring: a bell is pulled aside and let go. Undone, it nods off.
 *
 * The bell and its clapper are two pendulums hung from the crown. The clapper is a beat late: it
 * meets the lip at each end of the swing and stops the metal dead, the lip flares, and a pair of
 * sounds leaves that side.
 */
import { ClipPath, Defs, G, Path } from 'react-native-svg';
import {
  clamp,
  compose,
  ease,
  fade,
  keys,
  lerp,
  mix,
  num,
  place,
  ringDown,
  seg,
  squash,
} from '@/components/swipeui/effects/icon-effect-math';
import type { IconMatrix, Point } from '@/components/swipeui/effects/icon-effect-math';
import { defineIconEffect } from '@/components/swipeui/effects/icon-effect';
import { ICON_WHITE } from '@/components/swipeui/effects/icon-effect-palette';
import { LINE, stageParts, useIconIds } from '@/components/swipeui/effects/icon-effect-parts';
import { ribbon, warp } from '@/components/swipeui/effects/icon-effect-paths';
import type { IconRun } from '@/components/swipeui/effects/icon-effect-paths';
import { ICON_DRAWINGS, ICON_PARTS } from '@/components/swipeui/effects/icon-shapes';
import type { IconArt, IconStage } from '@/components/swipeui/effects/icon-effect-types';

type RingPose = {
  /** The outline's colour: 0 off, 1 on. */
  ink: number;
  /** How far the gold has come down from the crown. */
  fill: number;
  // The bell: its swing in degrees, where its crown is dragged, its lean and its height.
  angle: number;
  x: number;
  y: number;
  lean: number;
  sy: number;
  // How far each side of the lip is thrown out.
  left: number;
  right: number;
  // The clapper: how far it is ahead of the bell, how low it hangs, its size.
  clap: number;
  drop: number;
  size: number;
  // The shading of the metal, and where the band of light is across it.
  metal: number;
  band: number;
  /** Whether a sound can be heard at all: a cut into this clip never flashes one. */
  loud: number;
  // The three strikes' sounds: under 0 before the strike, 0 to 1 on their way, 1 once gone.
  sound1: number;
  sound2: number;
  sound3: number;
  // The two z's of its sleep, 0 to 1 on their way up.
  zed1: number;
  zed2: number;
};

/** The bell's outline for this frame: it is drawn, and it cuts the metal. */
type RingShared = { metal: string };

const BELL = ICON_DRAWINGS.bell.d;
const { clapper: CLAPPER } = ICON_PARTS.bell;

// ---- Geometry ------------------------------------------------------------------------------------

/** What a strike at `at` does to the lip: out at once, held for two frames, then it shivers. */
export function lipHit(t: number, at: number): number {
  'worklet';
  if (t <= at - 0.012 || t >= at + 0.2) return 0;
  if (t < at) return seg(t, at - 0.012, at);
  const p = seg(t, at + 0.034, at + 0.2);
  return ringDown(p, { freq: 2.6, damp: 3.4 }) * fade(p);
}

/** Where one point of the bell goes, its lip thrown out and up by `left` and `right`. */
export function flareLip(x: number, y: number, left: number, right: number): Point {
  'worklet';
  const low = seg(y, 7, 19);
  const side = clamp((x - 12) / 7, -1, 1);
  const push = (side > 0 ? right : left) * low * low * Math.abs(side);
  return [x + Math.sign(side) * push, y - push * 0.42];
}

/** The bell's outline with its lip flared. */
export function flaredBell(runs: readonly IconRun[], left: number, right: number): string {
  'worklet';
  return warp(runs, (x, y) => flareLip(x, y, left, right));
}

/** One sound: a thick arc that bulges to the right, thinner at its round ends. */
export function soundPath(tall: number, bulge: number, thick: number): string {
  const r = ((tall * tall) / 4 + bulge * bulge) / (2 * bulge);
  const half = Math.asin(Math.min(1, tall / 2 / r));
  const line = Array.from({ length: 25 }, (_, i): Point => {
    const a = lerp(-half, half, i / 24);
    return [r * Math.cos(a) - r + bulge / 2, r * Math.sin(a)];
  });
  return ribbon(line, (s) => thick * (0.5 + 0.5 * Math.sin(Math.PI * s)), 9);
}

/** A sound's life, 0 to 1: how far it has gone, and its size. It leaves whole and shrinks away. */
export function soundAway(
  life: number,
  from: number,
  to: number,
): readonly [far: number, size: number] {
  'worklet';
  const size = keys(life, [
    [0, 0],
    [0.14, 1.12, ease.out],
    [0.3, 1],
    [0.5, 1],
    [1, 0, ease.inQuad],
  ]);
  return [lerp(from, to, ease.outQuad(life)), size];
}

// ---- Poses ---------------------------------------------------------------------------------------

/** When the clapper strikes: on the right, on the left, and once on both sides, softly. */
const FIRST = 0.28;
const SECOND = 0.5;
const LAST = 0.745;

/** The life of a sound that leaves at `at`. */
function soundLife(t: number, at: number, length: number): number {
  'worklet';
  return keys(t, [
    [at - 0.03, -1],
    [at, 0, ease.linear],
    [at + length, 1, ease.linear],
  ]);
}

function on(t: number): RingPose {
  'worklet';
  const last = 0.6 * lipHit(t, LAST);
  const angle = keys(t, [
    // Pulled aside, and held a moment.
    [0, 0],
    [0.145, 27, ease.outQuad],
    [0.18, 28],
    // Let go, and stopped dead by the clapper.
    [FIRST, -30, ease.inQuad],
    [0.314, -30],
    // Thrown back.
    [SECOND, 22],
    [0.534, 22],
    // Home, and quiet.
    [0.655, -3.5, ease.inOutQuad],
    [0.7, 0],
    [1, 0],
  ]);
  return {
    ink: seg(t, 0, 0.06),
    fill: keys(t, [
      [0.01, 0],
      [0.2, 1, ease.inOutQuad],
    ]),
    angle,
    // The crown goes the other way: it leans into the pull, and each throw drags it.
    x: keys(t, [
      [0, 0],
      [0.15, 3],
      [0.18, 3.1],
      [0.27, -1.6, ease.inOutQuad],
      [0.4, 1.3],
      [0.54, 0.9],
      [0.68, 0],
    ]),
    lean: keys(t, [
      [0, 0],
      [0.15, 9],
      [0.18, 9.5],
      [0.262, -8],
      [0.314, 3],
      [0.42, -6],
      [0.52, 2],
      [0.66, 0],
    ]),
    y: keys(t, [
      [0, 0],
      [0.16, 1.1],
      [0.27, -0.8],
      [0.4, 0.6],
      [0.5, -0.4],
      [0.64, 0],
      [0.715, 0.9, ease.inOutQuad],
      [0.757, -2.4, ease.out],
      [0.85, 0.5, ease.inOutQuad],
      [0.92, 0],
    ]),
    sy: keys(t, [
      [0, 1],
      [0.15, 0.93],
      [0.24, 1.07],
      [0.292, 0.95],
      [0.4, 1.04],
      [0.51, 0.965],
      [0.62, 1],
      [0.715, 0.93, ease.inOutQuad],
      [0.757, 1.07, ease.out],
      [0.85, 0.97],
      [0.93, 1],
    ]),
    left: 3 * (0.78 * lipHit(t, SECOND) + last),
    right: 3 * (lipHit(t, FIRST) + last),
    // It hangs behind the swing, flies on when the bell stops, and rebounds.
    clap: keys(t, [
      [0, 0],
      [0.09, 5],
      [0.17, -10],
      [0.225, 13],
      [FIRST, -15, ease.inQuad],
      [0.314, -15],
      [0.38, -3, ease.out],
      [0.43, -13],
      [SECOND, 15, ease.inQuad],
      [0.534, 15],
      [0.6, 2],
      [0.65, 5],
      [0.7, 0],
    ]),
    drop: keys(t, [
      [0.05, 0],
      [0.2, 1.2],
      [0.6, 1.2],
      [0.7, 2.4, ease.inOutQuad],
      [LAST, -0.4, ease.inQuad],
      [0.775, -0.4],
      [0.84, 1.1, ease.outQuad],
      [0.92, 0],
    ]),
    size: keys(t, [
      [0.02, 1],
      [0.18, 1.4],
      [0.72, 1.4],
      [0.92, 1],
    ]),
    metal: keys(t, [
      [0.04, 0],
      [0.14, 1],
      [0.84, 1],
      [0.97, 0],
    ]),
    // The light slides against the swing, and once across at the end.
    band: clamp(
      0.5 -
        angle / 55 +
        keys(t, [
          [0.7, 0],
          [0.95, 0.75],
        ]),
      -0.3,
      1.3,
    ),
    loud: seg(t, 0.2, 0.25),
    sound1: soundLife(t, FIRST, 0.25),
    sound2: soundLife(t, SECOND, 0.2),
    sound3: soundLife(t, LAST, 0.22),
    zed1: 0,
    zed2: 0,
  };
}

function off(t: number): RingPose {
  'worklet';
  return {
    ink: 1 - seg(t, 0.62, 0.95),
    fill:
      1 -
      keys(t, [
        [0.3, 0],
        [0.86, 1, ease.inOutQuad],
      ]),
    // A nod, up again, then it gives in and leans; at the end it is set upright.
    angle: keys(t, [
      [0, 0],
      [0.1, 9],
      [0.19, 3],
      [0.36, 21, ease.inOutQuad],
      [0.43, 18.5],
      [0.7, 19.5],
      [0.9, -1.8, ease.inOutQuad],
      [1, 0],
    ]),
    x: 0,
    y: keys(t, [
      [0, 0],
      [0.4, 0.9],
      [0.72, 0.7],
      [0.92, 0],
    ]),
    lean: 0,
    sy: keys(t, [
      [0, 1],
      [0.34, 0.99],
      [0.46, 0.93],
      [0.58, 1],
      [0.7, 0.95],
      [0.9, 1],
    ]),
    left: 0,
    right: 0,
    clap: keys(t, [
      [0, 0],
      [0.14, -4],
      [0.24, 2],
      [0.4, -9, ease.inQuad],
      [0.5, -4],
      [0.74, -5],
      [0.92, 2],
      [1, 0],
    ]),
    drop: 0,
    size: 1,
    metal: keys(t, [
      [0, 0],
      [0.12, 0.8],
      [0.5, 0.8],
      [0.8, 0],
    ]),
    band: 0.5,
    loud: 0,
    sound1: 1,
    sound2: 1,
    sound3: 1,
    zed1: seg(t, 0.3, 0.8),
    zed2: seg(t, 0.48, 1),
  };
}

// ---- Drawing -------------------------------------------------------------------------------------

const { Part, Ink } = stageParts<RingPose, undefined, RingShared>();

/** A pair of sounds: the one that leaves first, and the taller one behind it. */
const NEAR_SOUND = soundPath(11.5, 2.6, 4);
const FAR_SOUND = soundPath(19, 4, 3.8);
/** How far the second leaves behind the first, as a share of their life. */
const BEHIND = 0.17;

const ZED = 'M-2.4 -2.5H2.4L-2.4 2.5H2.4';

function share(p: RingPose, { shape }: IconStage): RingShared {
  'worklet';
  const still = Math.abs(p.left) + Math.abs(p.right) < 0.01;
  return { metal: still ? BELL : flaredBell(shape.runs, p.left, p.right) };
}

/** Both pendulums hang from the crown; only the bell leans. */
function swing(p: RingPose, angle: number, lean: number): IconMatrix {
  'worklet';
  return place(12 + p.x, 1.8 + p.y, {
    rotate: angle,
    skew: lean,
    sx: squash(p.sy),
    sy: p.sy,
    px: 12,
    py: 1.8,
  });
}

function bellAt(p: RingPose) {
  'worklet';
  return swing(p, p.angle, p.lean);
}

function clapperAt(p: RingPose) {
  'worklet';
  const grown = place(12, 19.4 + p.drop, { sx: p.size, sy: p.size, px: 12, py: 19.4 });
  return compose(swing(p, p.angle + p.clap, 0), grown);
}

function bellCut(_: RingPose, __: IconStage, { metal }: RingShared) {
  'worklet';
  return { d: metal };
}

/** The gold comes down from the crown behind a curved edge. */
function goldCut(p: RingPose) {
  'worklet';
  const y = lerp(-2, 24, p.fill);
  const low = num(y + 3.2);
  return { d: `M-8 -32H32V${num(y)}C24 ${low} 0 ${low} -8 ${num(y)}Z` };
}

function bellLine(p: RingPose, { colors }: IconStage, { metal }: RingShared) {
  'worklet';
  return { d: metal, stroke: mix(colors.off, colors.on, p.ink) };
}

function clapperLine(p: RingPose, { colors }: IconStage) {
  'worklet';
  return { stroke: mix(colors.off, colors.on, p.ink), opacity: p.fill < 1 ? 1 : 0 };
}

function clapperGold(p: RingPose) {
  'worklet';
  return { opacity: seg(p.fill, 0.35, 0.7) };
}

function shading(p: RingPose) {
  'worklet';
  return { fillOpacity: p.metal };
}

function glint(p: RingPose) {
  'worklet';
  return { opacity: 0.9 * p.metal };
}

function bandLight(p: RingPose) {
  'worklet';
  return { opacity: 0.75 * p.metal };
}

function bandAt(p: RingPose) {
  'worklet';
  return place(lerp(-3, 27, p.band), 0);
}

/**
 * Where one sound is: `side` is 1 on the right and -1 on the left. Each side sounds for its own
 * strike, and once more, smaller and level, for the last one, which is heard on both.
 */
function soundAt(p: RingPose, side: 1 | -1, behind: boolean): IconMatrix {
  'worklet';
  const last = p.sound3 > 0 && p.sound3 < 1;
  const own = side > 0 ? p.sound1 : p.sound2;
  const hard = last ? 0.68 : side > 0 ? 1 : 0.86;
  const life = ((last ? p.sound3 : own) - (behind ? BEHIND : 0)) / (1 - BEHIND);
  if (life <= 0 || life >= 1 || p.loud <= 0) return place(12, 12.5, { sx: 0, sy: 0 });
  const from = (behind ? 24 : 18.6) - (last ? 3.6 : 0);
  const to = (behind ? 33 : 21.5) - (last ? 5 : 0);
  const [far, size] = soundAway(life, from, to);
  const scale = size * hard * seg(p.loud, 0.5, 1);
  const tilt = last ? 0 : 6;
  const turn = (tilt * Math.PI) / 180;
  return place(12 + side * far * Math.cos(turn), 12.5 + far * Math.sin(turn), {
    rotate: side * tilt,
    sx: side * scale,
    sy: scale,
  });
}

function rightAt(p: RingPose) {
  'worklet';
  return soundAt(p, 1, false);
}

function rightBehindAt(p: RingPose) {
  'worklet';
  return soundAt(p, 1, true);
}

function leftAt(p: RingPose) {
  'worklet';
  return soundAt(p, -1, false);
}

function leftBehindAt(p: RingPose) {
  'worklet';
  return soundAt(p, -1, true);
}

/** A z drifts up from beside the crown, swaying. */
function zedAt(life: number, [x0, y0]: Point, [x1, y1]: Point, size: number, sway: number) {
  'worklet';
  const scale = size * ease.out(seg(life, 0, 0.45));
  return place(lerp(x0, x1, life) + 1.3 * Math.sin(life * 7), lerp(y0, y1, ease.outQuad(life)), {
    rotate: 10 * Math.sin(life * 6 + sway),
    sx: scale,
    sy: scale,
  });
}

function zedFade(life: number) {
  'worklet';
  return { opacity: Math.min(1, life * 6) * (1 - seg(life, 0.62, 1)) };
}

function firstZedAt(p: RingPose) {
  'worklet';
  return zedAt(p.zed1, [18.5, 0.5], [26.5, -13], 1, 0);
}

function firstZedFade(p: RingPose) {
  'worklet';
  return zedFade(p.zed1);
}

function secondZedAt(p: RingPose) {
  'worklet';
  return zedAt(p.zed2, [20.5, 2], [32, -7], 0.72, 1);
}

function secondZedFade(p: RingPose) {
  'worklet';
  return zedFade(p.zed2);
}

function RingArt({ colors, line }: IconArt) {
  const { id, ref } = useIconIds();
  const zed = { d: ZED, stroke: colors.on, strokeWidth: 1.9, ...LINE };
  return (
    <>
      <Defs>
        <ClipPath id={id('bell')}>
          <Ink draw={bellCut} />
        </ClipPath>
        <ClipPath id={id('gold')}>
          <Ink draw={goldCut} />
        </ClipPath>
      </Defs>
      <Ink at={rightAt} d={NEAR_SOUND} fill={colors.on} />
      <Ink at={rightBehindAt} d={FAR_SOUND} fill={colors.on} />
      <Ink at={leftAt} d={NEAR_SOUND} fill={colors.on} />
      <Ink at={leftBehindAt} d={FAR_SOUND} fill={colors.on} />
      <Part at={clapperAt}>
        <Ink
          draw={clapperGold}
          d={`${CLAPPER}Z`}
          stroke={colors.on}
          strokeWidth={line}
          {...LINE}
          fill={colors.on}
        />
        <Ink draw={clapperLine} d={CLAPPER} strokeWidth={line} {...LINE} />
      </Part>
      <Part at={bellAt}>
        <G clipPath={ref('gold')}>
          <Path d="M-6 -2H30V26H-6Z" fill={colors.on} clipPath={ref('bell')} />
        </G>
        <Ink draw={bellLine} strokeWidth={line} {...LINE} />
        <G clipPath={ref('gold')}>
          <Part paint={shading} clipPath={ref('bell')}>
            {/* The shaded right side, the band of light, and the rolled lip. */}
            <Path d="M13.5 1C17.5 6 14.8 13.5 17.5 19H26V1Z" fill={colors.deep} opacity={0.5} />
            <Ink
              at={bandAt}
              draw={bandLight}
              d="M-1.7 -4L1.1 -4L-1.7 26L-5.1 26Z"
              fill={colors.pale}
            />
            <Path d="M0 15.3C8 17.3 16 17.3 24 15.3V20H0Z" fill={colors.deep} opacity={0.8} />
          </Part>
          <Ink
            draw={glint}
            d="M8 8.6C8.2 7.2 8.9 6.3 10 5.7"
            stroke={ICON_WHITE}
            strokeWidth={1.5}
            {...LINE}
          />
        </G>
      </Part>
      <Ink at={firstZedAt} draw={firstZedFade} {...zed} />
      <Ink at={secondZedAt} draw={secondZedFade} {...zed} />
    </>
  );
}

/** It is pulled back and let go: two hard strikes, and one last ting. It plays on the bell. */
export const ring = defineIconEffect<RingPose, undefined, RingShared>({
  name: 'ring',
  icon: 'bell',
  tone: 'gold',
  reach: [-24, -18, 49, 29],
  poster: { clip: 'on', at: 0.39, box: [7, 2, 45, 28] },
  clips: {
    on: {
      length: 0.54,
      turn: 0.2,
      land: 0.7,
      beats: [
        [0, 'light'],
        [FIRST, 'heavy'],
        [SECOND, 'medium'],
        [LAST, 'light'],
      ],
      pose: on,
    },
    off: { length: 0.32, turn: 0.3, beats: [[0, 'light']], pose: off },
  },
  share,
  Stage: RingArt,
});
