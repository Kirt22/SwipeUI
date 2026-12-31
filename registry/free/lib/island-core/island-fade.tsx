// swipeui:island-core@1.0.0
import { memo, useLayoutEffect } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, {
  ReduceMotion,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import type { SharedValue } from 'react-native-reanimated';
import { scheduleOnUI } from 'react-native-worklets';
import { ISLAND_BAR } from '@/components/swipeui/lib/island-bar';
import { islandPixel, useIslandContext, useIslandPalette } from '@/components/swipeui/lib/island-context';
import type { IslandValues } from '@/components/swipeui/lib/island-context';
import { ISLAND } from '@/components/swipeui/lib/island-frame';
import type { IslandMotion } from '@/components/swipeui/lib/island-motion';
import { mix, ramp, smoothstep } from '@/components/swipeui/lib/island-shape';

/** How the page fades out behind what opens from the island. */
export const ISLAND_FADE = {
  /** None of the page is left down to this far below the lower edge of what stands on it, */
  past: 8,
  /** and all of it is there again this much further down. In points. */
  length: 48,
  /**
   * The header of a page ends this far below the status bar. All of it goes, however low the panel is, or
   * the lower half of its buttons would look out.
   */
  header: 56,
  /** The page is gone by this share of the way open: before the black comes near a button of a header. */
  by: 0.4,
} as const;

/** The soft end, a strip for each point of it from the top down: how much of the page it hides. */
const STRIPS = Array.from(
  { length: ISLAND_FADE.length },
  (_, at) => 1 - smoothstep(0, ISLAND_FADE.length, at + 0.5),
);

type FadeValues = {
  /** 0 while all of the page is there, 1 while it is gone behind what stands on it. */
  amount: SharedValue<number>;
  /** The lower edge of what stands on it, in the window. */
  low: SharedValue<number>;
};

/**
 * Sends the fade down to `to`, or takes it away. It moves on the springs of the black itself, so the two
 * are one movement. One that is out already goes on from where it is, and the page never comes back for
 * a moment between two that stand on it.
 */
function fadeIsland(
  { amount, low }: FadeValues,
  to: number | undefined,
  { presence, barState }: IslandValues,
  over: boolean,
  { body, shut, fade, reduced }: IslandMotion,
) {
  'worklet';
  if (to === undefined) {
    amount.set(reduced ? withTiming(0, fade) : withSpring(0, shut));
    return;
  }
  if (amount.get() < 0.01) low.set(to);
  else if (low.get() !== to) low.set(reduced ? withTiming(to, fade) : withSpring(to, body));
  if (!reduced) {
    amount.set(withSpring(1, body));
    return;
  }
  // The black fades out before it changes its shape, and waits for the status bar. The page goes with it.
  const bar = over && barState.get() !== 'gone' ? ISLAND_BAR.fades : 0;
  const wait = amount.get() > 0 ? 0 : Math.max(bar, presence.get() > 0 ? fade.duration : 0);
  amount.set(withDelay(wait, withTiming(1, fade), ReduceMotion.Never));
}

/**
 * The page's own colour, `height` points of it, and its soft end. The strips meet and none lies over
 * another: while all of it is half faded, Android would draw a line where two of them do. They are drawn
 * once.
 */
const Cover = memo(function Cover({
  height,
  colour,
}: {
  height: number;
  /** @default the theme's background */
  colour: string | undefined;
}) {
  const own = colour === undefined ? undefined : { backgroundColor: colour };
  return (
    <>
      <View className="bg-background" style={[{ height }, own]} />
      {STRIPS.map((opacity) => (
        <View key={opacity} className="bg-background" style={[styles.strip, { opacity }, own]} />
      ))}
    </>
  );
});

/**
 * The page fades out behind what opens from the island, so that none of its buttons looks out at a
 * corner of the black: its own colour from the top of the window to just below `low`, and a soft end. It
 * is drawn once and then only moves.
 */
export function IslandFade({
  low: edge,
  over,
  motion,
}: {
  /** The lower edge of what stands on the page, in the window. Left out while nothing does. */
  low: number | undefined;
  /** Whether that waits for the status bar to go. */
  over: boolean;
  motion: IslandMotion;
}) {
  const { frame, values } = useIslandContext('IslandStage');
  const { page } = useIslandPalette();
  const tall = Math.ceil(useWindowDimensions().height);
  const bar = frame.y + (frame.kind === 'island' ? ISLAND.aboveInset : -ISLAND.pillGap);
  const least = bar + ISLAND_FADE.header - ISLAND_FADE.past;
  const to = edge === undefined ? undefined : Math.max(edge, least);
  const amount = useSharedValue(0);
  const low = useSharedValue(0);
  useLayoutEffect(() => {
    scheduleOnUI(fadeIsland, { amount, low }, to, values, over, motion);
  }, [amount, low, to, values, over, motion]);

  const { reduced } = motion;
  const closed = frame.y + frame.height;
  const style = useAnimatedStyle(() => {
    const share = amount.get();
    const end = low.get();
    // On whole pixels, always. In between, Android softens the edges of each strip, and the page would
    // look through where they meet.
    const down = islandPixel(ISLAND_FADE.past + (reduced ? end : mix(closed, end, share)));
    return {
      opacity: reduced ? share : ramp(0, ISLAND_FADE.by, share),
      transform: [{ translateY: down }],
    };
  });
  return (
    <Animated.View
      pointerEvents="none"
      style={[styles.fade, { top: -tall, height: tall + ISLAND_FADE.length }, style]}
      testID="island-fade"
    >
      <Cover height={tall} colour={page} />
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  fade: { position: 'absolute', left: 0, right: 0 },
  strip: { height: 1 },
});
