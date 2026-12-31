// swipeui:icon-effect@1.0.0
/**
 * What an icon and its show are drawn on: the canvas, the still icon, and what a stage is drawn from.
 */
import type { ReactNode } from 'react';
import Svg, { G, Path } from 'react-native-svg';
import type { IconMatrix } from '@/components/swipeui/effects/icon-effect-math';
import { LINE, frameOf } from '@/components/swipeui/effects/icon-effect-parts';
import { shape } from '@/components/swipeui/effects/icon-effect-paths';
import type {
  IconArt,
  IconClipName,
  IconColors,
  IconEdges,
  IconEffectDefinition,
  IconFrame,
  IconPlay,
  IconStage,
} from '@/components/swipeui/effects/icon-effect-types';
import { ICON_DRAWINGS, outlineDrawing } from '@/components/swipeui/effects/icon-shapes';
import type { IconDrawing } from '@/components/swipeui/effects/icon-shapes';

/** What stands in for an outline on an icon that has none. */
const WHOLE_BOX = 'M0 0H24V24H0Z';
/** Units a resting icon may reach past its box: an opened present's bow does. */
export const REST_EDGES: IconEdges = [-3, -3, 27, 27];

/** The buyer's own outline where the effect can play on it, or the icon it was made for. */
export function drawingOf(effect: IconEffectDefinition, icon?: string): IconDrawing {
  return icon && effect.universal ? outlineDrawing(icon) : ICON_DRAWINGS[effect.icon];
}

/** Measures what a stage is drawn from. */
export function iconArt(
  effect: IconEffectDefinition,
  colors: IconColors,
  { icon, line = 2, seed = 0, value }: { icon?: string; line?: number } & Partial<IconPlay> = {},
): IconArt {
  const outline = shape(drawingOf(effect, icon).d ?? WHOLE_BOX);
  const made = effect.make?.(outline, colors, { seed, value });
  return { shape: outline, colors, line, seed, value, made };
}

/** One moment of a clip as plain data, for a still picture. */
export function iconFrame(
  effect: IconEffectDefinition,
  clip: IconClipName,
  t: number,
  stage: IconStage,
): IconFrame {
  const pose = effect.clips[clip]?.pose(t, stage);
  if (!pose) throw new Error(`The icon effect "${effect.name}" has no "${clip}" clip.`);
  return frameOf(pose, stage, effect.share);
}

/**
 * An SVG canvas `box` units large, drawn `scale` points to the unit, in a frame whose top left is
 * the icon's. The canvas is whole points with the scale on a group: a `viewBox` or a fraction of a
 * point would shrink the drawing.
 */
export function Canvas({
  box: [left, top, right, bottom],
  scale,
  mirrored = false,
  children,
}: {
  box: IconEdges;
  scale: number;
  mirrored?: boolean;
  children: ReactNode;
}) {
  // Turned round about the icon's own middle, so the edges change sides.
  const x = Math.floor((mirrored ? 24 - right : left) * scale);
  const y = Math.floor(top * scale);
  const width = Math.ceil((mirrored ? 24 - left : right) * scale) - x;
  const height = Math.ceil(bottom * scale) - y;
  const matrix: IconMatrix = mirrored
    ? [-scale, 0, 0, scale, 24 * scale - x, -y]
    : [scale, 0, 0, scale, -x, -y];
  return (
    <Svg
      width={width}
      height={height}
      pointerEvents="none"
      style={{ position: 'absolute', left: x, top: y }}
    >
      <G transform={[...matrix]}>{children}</G>
    </Svg>
  );
}

/** The still icon, off or on. */
export function RestingIcon({
  drawing,
  on,
  colors,
  line,
}: {
  drawing: IconDrawing;
  on: boolean;
  colors: IconColors;
  line: number;
}) {
  const inks = { ink: on ? colors.on : colors.off, pale: colors.pale };
  return (on ? drawing.on : drawing.off).map((piece) => (
    <Path
      key={piece.d}
      d={piece.d}
      {...LINE}
      fill={piece.fill ? inks[piece.fill] : 'none'}
      stroke={piece.line ? inks[piece.ink ?? 'ink'] : 'none'}
      strokeWidth={((piece.line ?? 0) * line) / 2}
      transform={piece.at ? [...piece.at] : undefined}
    />
  ));
}
