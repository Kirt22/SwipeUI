// swipeui:icon-effect@1.0.0
/**
 * The two moving parts a stage is drawn with. Both read one frame from the stage round them, in one
 * of two ways: LIVE, where a shared value holds the frame and each part is one animated node on the
 * UI thread, or STILL, where the frame is plain data and nothing is animated.
 */
import { createContext, useContext, useId, useMemo } from 'react';
import type { ComponentType, ReactNode } from 'react';
import Animated, { useAnimatedProps } from 'react-native-reanimated';
import type { SharedValue } from 'react-native-reanimated';
import { G, Path } from 'react-native-svg';
import type { GProps, PathProps } from 'react-native-svg';
import type { IconMatrix } from '@/components/swipeui/effects/icon-effect-math';
import type { Hex } from '@/components/swipeui/effects/icon-effect-palette';
import type { IconFrame, IconPose, IconStage } from '@/components/swipeui/effects/icon-effect-types';

/**
 * Paints a frame may set. A colour is always `#rrggbb`: Reanimated can't animate `none` or a
 * gradient, so hide a fill with `fillOpacity: 0` and give a gradient as an ordinary prop.
 */
export type IconPaint = {
  fill?: Hex;
  fillOpacity?: number;
  stroke?: Hex;
  strokeWidth?: number;
};

/** What a frame may set on an `Ink`. */
export type IconDrawn = IconPaint & {
  /** The path. */
  d?: string;
  opacity?: number;
  strokeDashoffset?: number;
  /** Dashes and gaps, an even number of them. */
  strokeDasharray?: readonly number[];
};

/** A module-level worklet from a frame to a value. Never a closure over a render. */
export type IconWorklet<Value, Pose = IconPose, Made = unknown, Shared = unknown> = {
  // Written as a method, so a worklet over one effect's pose fits a part that takes any pose.
  of(pose: Pose, stage: IconStage<Made>, shared: Shared): Value;
}['of'];

/** Props of a `Part`: a group that moves as one. Everything else goes to the SVG group. */
export type IconPartProps<Pose = IconPose, Made = unknown, Shared = unknown> = Omit<
  GProps,
  'transform' | 'children'
> & {
  /** Where it is: `place(…)`. @default where it is drawn */
  at?: IconWorklet<IconMatrix, Pose, Made, Shared>;
  /**
   * Its opacity. On Android a group that is not quite solid is drawn through a picture of its own,
   * so fade an `Ink` where one path is enough, and hide a part by its size: `sx` and `sy` at 0.
   * @default 1
   */
  fade?: IconWorklet<number, Pose, Made, Shared>;
  /** The paint its art inherits, where the art sets none of its own. */
  paint?: IconWorklet<IconPaint, Pose, Made, Shared>;
  /** The art: plain SVG elements, `Ink`s and other `Part`s. */
  children?: ReactNode;
};

/** Props of an `Ink`: a path that changes. Everything else goes to the SVG path. */
export type IconInkProps<Pose = IconPose, Made = unknown, Shared = unknown> = Omit<
  PathProps,
  'transform' | 'children'
> & {
  /** What changes: any of the path, its opacity, its paint and its dashes. */
  draw?: IconWorklet<IconDrawn, Pose, Made, Shared>;
  /** Where it is: `place(…)`. Moving one path this way costs no node of its own. */
  at?: IconWorklet<IconMatrix, Pose, Made, Shared>;
};

/** The parts of one effect's stage, typed for its pose. */
export type IconStageParts<Pose, Made, Shared> = {
  /** A group that moves, fades or paints its art as one. */
  Part: ComponentType<IconPartProps<Pose, Made, Shared>>;
  /** A path that changes shape or paint, and may move. */
  Ink: ComponentType<IconInkProps<Pose, Made, Shared>>;
};

/** An open line with round ends, for an icon's outline and the details in it. */
export const LINE = { fill: 'none', strokeLinecap: 'round', strokeLinejoin: 'round' } as const;

// ---- The frame -----------------------------------------------------------------------------------

type StageFeed = {
  /** The frame a part is first drawn with, and in a still picture the only one. */
  first: IconFrame;
  /** The frame on the UI thread, while a show runs. */
  live?: SharedValue<IconFrame>;
};

const StageContext = createContext<StageFeed | null>(null);

/** Gives the parts below it their frame. The engine and the still pictures use it, not an effect. */
export function IconStageFrame({ first, live, children }: StageFeed & { children: ReactNode }) {
  const feed = useMemo(() => ({ first, live }), [first, live]);
  return <StageContext value={feed}>{children}</StageContext>;
}

function useStageFeed(): StageFeed {
  const feed = useContext(StageContext);
  if (!feed) throw new Error('An icon effect draws its Part and Ink only inside its own Stage.');
  return feed;
}

/** One frame of an effect: its pose, with what its parts share. */
export function frameOf(
  pose: IconPose,
  stage: IconStage,
  share?: IconWorklet<unknown, IconPose, unknown, undefined>,
): IconFrame {
  'worklet';
  return { pose, stage, shared: share?.(pose, stage, undefined) };
}

type Moved = { matrix?: IconMatrix };

/**
 * A part at size 0 is hidden, which costs less than fading it. Its matrix can't be turned back,
 * though, and the native side works out the way back for each one: a speck takes its place.
 */
function drawable(matrix: IconMatrix): IconMatrix {
  'worklet';
  const [a, b, c, d, tx, ty] = matrix;
  return Math.abs(a * d - b * c) < 1e-6 ? [0.001, 0, 0, 0.001, tx, ty] : matrix;
}

/** What a frame sets on a part. */
function partProps(
  { pose, stage, shared }: IconFrame,
  at?: IconPartProps['at'],
  fade?: IconPartProps['fade'],
  paint?: IconPartProps['paint'],
): IconPaint & Moved & { opacity?: number } {
  'worklet';
  const out: IconPaint & Moved & { opacity?: number } = paint
    ? { ...paint(pose, stage, shared) }
    : {};
  if (at) out.matrix = drawable(at(pose, stage, shared));
  if (fade) out.opacity = fade(pose, stage, shared);
  return out;
}

/** What a frame sets on a path. */
function inkProps(
  { pose, stage, shared }: IconFrame,
  draw?: IconInkProps['draw'],
  at?: IconInkProps['at'],
): IconDrawn & Moved {
  'worklet';
  const out: IconDrawn & Moved = draw ? { ...draw(pose, stage, shared) } : {};
  if (at) out.matrix = drawable(at(pose, stage, shared));
  return out;
}

/**
 * The same values as React takes them: it reads a matrix as `transform`, and drops one given as
 * `matrix`, the native name an animated part writes to. Drawing the first frame this way puts every
 * part in its place at once. It also names each animated paint to the native side, which would
 * otherwise let a group's paint win over the animated one.
 */
function toStatic<Values extends Moved & { strokeDasharray?: readonly number[] }>(values: Values) {
  const { matrix, strokeDasharray, ...rest } = values;
  return {
    ...rest,
    ...(matrix
      ? { transform: [...matrix] as [number, number, number, number, number, number] }
      : {}),
    ...(strokeDasharray ? { strokeDasharray: [...strokeDasharray] } : {}),
  };
}

// ---- The parts -----------------------------------------------------------------------------------

const AnimatedG = Animated.createAnimatedComponent(G);
const AnimatedPath = Animated.createAnimatedComponent(Path);

type Live<Props> = Props & StageFeed & { live: SharedValue<IconFrame> };

function LivePart({ first, live, at, fade, paint, ...art }: Live<IconPartProps>) {
  const moving = useAnimatedProps(() => partProps(live.get(), at, fade, paint) as object);
  return (
    <AnimatedG {...art} {...toStatic(partProps(first, at, fade, paint))} animatedProps={moving} />
  );
}

function LiveInk({ first, live, draw, at, ...art }: Live<IconInkProps>) {
  const moving = useAnimatedProps(() => inkProps(live.get(), draw, at) as object);
  return <AnimatedPath {...art} {...toStatic(inkProps(first, draw, at))} animatedProps={moving} />;
}

function Part(props: IconPartProps) {
  const { first, live } = useStageFeed();
  if (live) return <LivePart {...props} first={first} live={live} />;
  const { at, fade, paint, ...art } = props;
  return <G {...art} {...toStatic(partProps(first, at, fade, paint))} />;
}

function Ink(props: IconInkProps) {
  const { first, live } = useStageFeed();
  if (live) return <LiveInk {...props} first={first} live={live} />;
  const { draw, at, ...art } = props;
  return <Path {...art} {...toStatic(inkProps(first, draw, at))} />;
}

/**
 * `Part` and `Ink`, typed for one effect:
 *
 *     const { Part, Ink } = stageParts<GulpPose>();
 */
export function stageParts<
  Pose extends IconPose,
  Made = undefined,
  Shared = undefined,
>(): IconStageParts<Pose, Made, Shared> {
  // The same two components for every effect: only the types of their worklets differ.
  return { Part, Ink } as IconStageParts<Pose, Made, Shared>;
}

/** Names for the clip paths and gradients of one mounted stage. */
export type IconIds = {
  /** The `id` of a definition. */
  id: (name: string) => string;
  /** The reference to it, for `clipPath`, `fill` or `stroke`. */
  ref: (name: string) => string;
};

/**
 * Names that no other icon on the screen has. In a browser an id belongs to the whole page, so two
 * of the same icon would otherwise cut each other.
 */
export function useIconIds(): IconIds {
  const own = useId().replace(/[^a-zA-Z0-9]/g, '');
  return useMemo(() => {
    const id = (name: string) => `icon-${own}-${name}`;
    return { id, ref: (name) => `url(#${id(name)})` };
  }, [own]);
}
