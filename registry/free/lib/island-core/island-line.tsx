// swipeui:island-core@1.0.0
import { useContext, useId, useLayoutEffect } from 'react';
import { StyleSheet } from 'react-native';
import Animated, {
  useAnimatedProps,
  useAnimatedStyle,
  useDerivedValue,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import type { SharedValue } from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';
import { IslandSpan, useIslandContext } from '@/components/swipeui/lib/island-context';
import { useIslandMotion } from '@/components/swipeui/lib/island-motion';
import { islandDash, islandOutline, ISLAND_SHAPE, ramp } from '@/components/swipeui/lib/island-shape';
import { useIslandTint } from '@/components/swipeui/lib/use-island-tint';

const AnimatedPath = Animated.createAnimatedComponent(Path);

/**
 * The line and the black it lies on, in points. The closed island is exactly as tall as the hardware,
 * so a line inside its edge would be hidden: the black grows round the island and the line runs there.
 */
export const ISLAND_LINE = {
  /** How thick it is, and how far its middle is from the island's edge. */
  width: 3,
  gap: 3,
  /** The black outside it. */
  edge: 1.5,
  /** The same where the status bar stays, and there is little room beside the island. */
  slim: { width: 2.5, gap: 1.5, edge: 0.5 },
  /** The space between two parts of a line in segments, beside its thickness. */
  space: 2.6,
  /** Room in the drawing for a shape that swings past its size. */
  slack: 14,
} as const;

/**
 * Grows the black round the island by this many points on every side, for a line or a glow of your own:
 * call it in a component you pass as `line`. 0 takes it back.
 */
export function useIslandCollar(points: number) {
  const key = useId();
  const collar = useContext(IslandSpan)?.collar;
  useLayoutEffect(() => {
    if (!collar || !(points > 0)) return;
    collar(key, points);
    return () => collar(key, 0);
  }, [collar, key, points]);
}

export type IslandLineProps = {
  /** How much of the line is drawn, 0 to 1, clockwise from the top. */
  progress: SharedValue<number>;
  /** Where the drawn part starts, 0 to 1: for an arc that travels round. @default the top */
  from?: SharedValue<number>;
  /** The line's colour. Another one fades in. */
  color: string;
  /** The colour of the part still to come. `null` leaves it out. @default the palette's faint white */
  track?: string | null;
  /** How thick the line is, in points. @default 3, or 2.5 where the status bar stays */
  width?: number;
  /** How far the line's middle is from the island's edge, in points. @default 3, or 1.5 there */
  gap?: number;
  /** Cuts the line into equal parts that fill one after the other, one for each step. @default 1 */
  segments?: number;
  /** Fades the line in and out, and the black round it with it. @default true */
  visible?: boolean;
};

/**
 * A line round the island that follows every shape it takes. The island's black grows under it, so it
 * never lies on the app. Pass it to `IslandShell` as `line`; two of them may share the place.
 *
 * @example
 * <IslandShell active={busy} line={<IslandLine progress={progress} color={accent} />} />
 */
export function IslandLine({
  progress,
  from,
  color,
  track: ownTrack,
  width: ownWidth,
  gap: ownGap,
  segments = 1,
  visible = true,
}: IslandLineProps) {
  const { frame, values, motion } = useIslandContext('IslandLine');
  const resolved = useIslandMotion(motion);
  const { fade } = resolved;
  const claim = useContext(IslandSpan);
  const span = claim ?? frame;
  const size = claim?.slim ? ISLAND_LINE.slim : ISLAND_LINE;
  const track = ownTrack === undefined ? claim?.track : ownTrack;
  const width = ownWidth ?? size.width;
  const collar = (ownGap ?? size.gap) + width / 2 + size.edge;
  useIslandCollar(visible ? collar : 0);

  const lit = useSharedValue(0);
  useLayoutEffect(() => {
    lit.set(withTiming(visible ? 1 : 0, fade));
  }, [visible, fade, lit]);

  // Whole points, and no larger than the largest shape: the phone keeps the drawing as a picture.
  const pad = Math.ceil(collar + ISLAND_LINE.slack);
  const middle = Math.ceil(span.width / 2) + pad;
  const tall = Math.ceil(span.height + ISLAND_SHAPE.gulpHeight * frame.height) + 2 * pad;
  const inside = size.edge + width / 2;
  const space = ISLAND_LINE.space * width;

  const tint = useIslandTint(color, resolved);
  const { shape } = values;
  const outline = useDerivedValue(() => {
    const now = shape.get();
    // The drawing stands on whole points, and the line in it keeps what is left over.
    const x = Math.round(now.centre) - middle;
    const y = Math.round(now.top) - pad;
    const line = islandOutline({ ...now, centre: now.centre - x, top: now.top - y }, -inside);
    return { x, y, path: line.path, length: line.length };
  });
  const place = useAnimatedStyle(() => {
    const { x, y } = outline.get();
    return { opacity: lit.get(), transform: [{ translateX: x }, { translateY: y }] };
  });
  const drawn = useAnimatedProps(() => {
    const { path, length } = outline.get();
    const share = progress.get();
    const { dash, offset } = islandDash(length, share, segments, space, from ? from.get() : 0);
    return {
      d: path,
      stroke: tint.get(),
      strokeDasharray: dash,
      strokeDashoffset: offset,
      opacity: ramp(0, 0.004, share),
    };
  });
  const rest = useAnimatedProps(() => {
    const { path, length } = outline.get();
    const { dash, offset } = islandDash(length, 1, segments, space, 0);
    return { d: path, strokeDasharray: dash, strokeDashoffset: offset };
  });
  const stroke = { fill: 'none', strokeWidth: width, strokeLinecap: 'round' } as const;
  return (
    <Animated.View
      pointerEvents="none"
      style={[styles.line, { width: 2 * middle, height: tall }, place]}
      testID="island-line"
    >
      <Svg width={2 * middle} height={tall}>
        {track ? <AnimatedPath {...stroke} stroke={track} animatedProps={rest} /> : null}
        <AnimatedPath {...stroke} animatedProps={drawn} />
      </Svg>
    </Animated.View>
  );
}

const styles = StyleSheet.create({ line: { position: 'absolute', left: 0, top: 0 } });
