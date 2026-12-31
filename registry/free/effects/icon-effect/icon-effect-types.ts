// swipeui:icon-effect@1.0.0
/**
 * What an icon effect is made of. An effect is numbers and a drawing: `clips` say where every part
 * is at a moment, `Stage` is the art those numbers move. The engine owns everything else: the
 * clock, taps halfway through, haptics and Reduce Motion.
 */
import type { ComponentType } from 'react';
import type { Shades } from '@/components/swipeui/effects/icon-effect-math';
import type { Hex, IconTone } from '@/components/swipeui/effects/icon-effect-palette';
import type { IconShape } from '@/components/swipeui/effects/icon-effect-paths';
import type { IconName } from '@/components/swipeui/effects/icon-shapes';

/** Where every part is at one moment: flat, and with the same keys in every clip of an effect. */
export type IconPose = Record<string, number | readonly number[]>;

/** A haptic a clip can ask for. */
export type IconBeat =
  'selection' | 'light' | 'medium' | 'heavy' | 'soft' | 'rigid' | 'success' | 'error';

/** An edge each, in icon units. The icon itself is `[0, 0, 24, 24]`. */
export type IconEdges = readonly [left: number, top: number, right: number, bottom: number];

/** The colours a show is drawn in: the icon's two, and the shades of the "on" one. */
export type IconColors = Shades & {
  /** The icon while it is on. */
  on: Hex;
  /** The outline while it is off. */
  off: Hex;
};

/** What one play has of its own, read when it starts. */
export type IconPlay = Pick<IconArt, 'seed' | 'value'>;

/** What `Stage` is drawn from. It never changes during a show, unless the buyer's colours do. */
export type IconArt<Made = unknown> = {
  /** The outline it plays on. An icon without one (repost, download) gets the 24-unit box. */
  shape: IconShape;
  /** Its colours. */
  colors: IconColors;
  /** The outline's stroke width: 2, unless the buyer sets `strokeWidth`. */
  line: number;
  /**
   * Which play this is, counted over every icon that plays the effect: Hatch's guest. An undo has the
   * number of the play before it.
   */
  seed: number;
  /** The number the effect shows, where the buyer gave one: a bag's count, a streak's days. */
  value?: number;
  /** What the effect's `make` measured. */
  made: Made;
};

/** Everything a pose and a part may depend on. */
export type IconStage<Made = unknown> = IconArt<Made> & {
  /** Real work done, 0 to 1. */
  progress: number;
  /** How long it was held, 0 to 1. */
  power: number;
  /** Seconds since the clip started, for what moves while t stands still. */
  time: number;
};

/** One moment of a show, as every part reads it. */
export type IconFrame<Pose = IconPose, Made = unknown, Shared = unknown> = {
  pose: Pose;
  stage: IconStage<Made>;
  /** What the effect's `share` worked out for this moment. */
  shared: Shared;
};

/** One stretch of a show. */
export type IconClip<Pose = IconPose, Made = unknown> = {
  /** Its length, as a share of the ambient motion role's cycle (1600 ms in Smooth). */
  length: number;
  /** A tap before this moment runs the clip back, at twice the speed. @default it can't run back */
  turn?: number;
  /** Where the quick cut starts: the landing, without the build-up. @default 0 */
  land?: number;
  /** The icon it ends on. @default 'on' for `on`, `hold`, `busy` and `done`, 'off' for the rest */
  rest?: 'on' | 'off';
  /** The haptics, and when they fall. They fire only while the clip runs forward. */
  beats?: readonly (readonly [at: number, kind: IconBeat])[];
  /** Where everything is at `t`, 0 to 1. A worklet, and pure: the same input, the same pose. */
  pose(t: number, stage: IconStage<Made>): Pose;
};

/** The clips of an effect. Every one but `on` and `off` is for the effects that need it. */
export type IconClips<Pose = IconPose, Made = unknown> = {
  /** Turning on. */
  on: IconClip<Pose, Made>;
  /** Turning off. */
  off: IconClip<Pose, Made>;
  /** While it is held down; `stage.power` says how long. */
  hold?: IconClip<Pose, Made>;
  /** While work runs; `stage.progress` says how far. */
  busy?: IconClip<Pose, Made>;
  /** Work that ended well. */
  done?: IconClip<Pose, Made>;
  /** Work that failed. */
  fail?: IconClip<Pose, Made>;
};

/** The name of a clip. */
export type IconClipName = keyof IconClips;

/** An effect, as it is written. */
export type IconEffectSpec<Pose extends IconPose, Made = undefined, Shared = undefined> = {
  /** Its name, in kebab case. */
  name: string;
  /** Its resting icon, a key of `ICON_DRAWINGS`. */
  icon: IconName;
  /** Its default "on" colour. */
  tone: IconTone;
  /** Whether it also plays on a buyer's own closed path. @default false */
  universal?: boolean;
  /** Whether it is turned round in a right-to-left layout, as a paper plane is. @default false */
  mirrors?: boolean;
  /** The edges of everything it ever draws, in whole units: the size of its canvas. */
  reach: IconEdges;
  /** The one frame that tells its story: a moment of a clip, and the edges of what it shows. */
  poster: { clip: IconClipName; at: number; box: IconEdges };
  /** Pose keys that switch over instead of blending when one clip cuts into another. @default [] */
  steps?: readonly (keyof Pose & string)[];
  /** Its clips. */
  clips: IconClips<Pose, Made>;
  /**
   * Measures the outline before a show, for work that is the same in every frame. It runs once, on
   * the JS thread, and gives plain data: `stage.made`, and `made` in `Stage`. `play` has the number
   * to show, so its digits can be laid out here.
   */
  make?(shape: IconShape, colors: IconColors, play: IconPlay): Made;
  /**
   * Works out what several parts need (a bent outline that is drawn and also clips), once a frame. A
   * worklet; every part gets the result as its third argument.
   */
  share?(pose: Pose, stage: IconStage<Made>): Shared;
  /** The art: `Part`s and `Ink`s from `stageParts`, back to front. */
  Stage: ComponentType<IconArt<Made>>;
};

/** An effect the engine can play, whatever its own pose holds. `defineIconEffect` makes one. */
export type IconEffectDefinition = Omit<IconEffectSpec<IconPose, unknown, unknown>, 'steps'> & {
  steps: readonly string[];
};
