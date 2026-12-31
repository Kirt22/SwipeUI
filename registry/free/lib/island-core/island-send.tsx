// swipeui:island-core@1.0.0
import { useState } from 'react';
import type { ReactNode } from 'react';
import { I18nManager, StyleSheet, useWindowDimensions, View } from 'react-native';
import type { LayoutChangeEvent, StyleProp, ViewStyle } from 'react-native';
import Animated, { useAnimatedReaction, useAnimatedStyle } from 'react-native-reanimated';
import type { MotionOverride } from '@/components/swipeui/lib/motion';
import { useIsland } from '@/components/swipeui/lib/island-context';
import { islandClearSide } from '@/components/swipeui/lib/island-frame';
import {
  ISLAND_SEND,
  islandSendAt,
  islandSendFrom,
  islandSendHigh,
  islandSendLeft,
  islandSendRadius,
  islandSendShadow,
} from '@/components/swipeui/lib/island-send-path';
import type { IslandSendSize } from '@/components/swipeui/lib/island-send-path';
import { IslandLayer } from '@/components/swipeui/lib/island-shell';
import { takeIslandSend, useIslandSend } from '@/components/swipeui/lib/use-island-send';
import type { IslandSendPlan, IslandSendValues } from '@/components/swipeui/lib/use-island-send';

export type IslandSendProps = {
  /** What goes into the island: a photo, a card, a button. */
  children: ReactNode;
  /**
   * As it turns true, a copy lifts off, flies up to the island and is swallowed. Turned false, it is back
   * in its place, also from the middle of its way. True from the start, it is simply away.
   */
  sent: boolean;
  /** How clearly it still shows in its place while it is away: 0 not at all, 1 as before. @default 0 */
  ghost?: number;
  /** How long it waits before it leaves, in milliseconds, so that many can go one after another. @default 0 */
  delay?: number;
  /**
   * The corners of what it holds, in points. The copy starts with them and gets rounder on its way. What
   * stands on the page isn't cut by them.
   * @default 0
   */
  radius?: number;
  /** How much the island swells as it goes in: 0 not at all, 1 a full swell. @default 0.5 */
  gulp?: number;
  /** A soft shadow under the copy. Turn it off for something you can see through. @default true */
  shadow?: boolean;
  /**
   * Another drawing for the flight, laid out in the same box. What it holds is drawn a second time
   * otherwise, so something with a state of its own, such as a video that plays, starts anew there.
   * @default the children
   */
  copy?: ReactNode;
  /**
   * Called as the island has it, once for each time it was sent. It comes also when nothing flies: with
   * Reduce Motion, from outside the window, or when the screen goes away before it is in.
   */
  onSent?: () => void;
  /** A soft tap as the island has it. @default true */
  haptics?: boolean;
  /** The feel of its flight, and of the swell. @default the provider's */
  motion?: MotionOverride;
  /** For the box round it: its place in your layout, and its look. Its opacity is taken. */
  style?: StyleProp<ViewStyle>;
  /** Classes for the same box. */
  className?: string;
  /** The box on the page. The copy in the air adds `-copy`. */
  testID?: string;
};

/**
 * Sends anything into the iPhone's Dynamic Island. It lifts off its place, is drawn up to the island and
 * goes in behind the black, and the island swells. Put it round what should go, anywhere inside
 * `IslandProvider`. On a phone without an island it goes into the pill.
 *
 * The copy is drawn at the root of the app. The theme of the place it left comes with it; a context of
 * your own doesn't, so give `copy` what needs one.
 *
 * @example
 * <IslandSend sent={index < uploaded} radius={8}>
 *   <Photo source={photo} />
 * </IslandSend>
 */
export function IslandSend({
  children,
  sent,
  ghost = 0,
  delay = 0,
  radius = 0,
  gulp = 0.5,
  shadow = true,
  copy,
  onSent,
  haptics = true,
  motion,
  style,
  className,
  testID,
}: IslandSendProps) {
  const { ref, values, tell, copied, out } = useIslandSend({
    sent,
    delay,
    haptics,
    motion,
    onSent,
  });
  const [size, setSize] = useState({ width: 0, height: 0 });
  const measured = ({ nativeEvent }: LayoutChangeEvent) => {
    const { width, height } = nativeEvent.layout;
    if (width !== size.width || height !== size.height) setSize({ width, height });
  };
  const { go, here } = values;
  const left = useAnimatedStyle(() => ({
    opacity: islandSendLeft(go.get(), here.get(), ghost),
  }));
  // What nobody sees takes no press, and a screen reader doesn't stop on it.
  const gone = sent && !(ghost > 0);
  return (
    <>
      <Animated.View
        ref={ref}
        collapsable={false}
        onLayout={measured}
        pointerEvents={gone ? 'none' : 'auto'}
        accessibilityElementsHidden={gone}
        importantForAccessibility={gone ? 'no-hide-descendants' : 'auto'}
        className={className}
        style={[style, left]}
        testID={testID}
      >
        {children}
      </Animated.View>
      <IslandLayer active={out} mounted={copied} motion={motion}>
        <Flight
          values={values}
          tell={tell}
          size={size}
          radius={radius}
          gulp={gulp}
          shadow={shadow}
          motion={motion}
          testID={testID && `${testID}-copy`}
        >
          <View className={className} style={[style, styles.held, size]}>
            {copy ?? children}
          </View>
        </Flight>
      </IslandLayer>
    </>
  );
}

/** The copy on its way. It has the size of what it left, and only moves, so nothing is laid out again. */
function Flight({
  values,
  tell,
  size,
  radius,
  gulp: strength,
  shadow,
  motion,
  children,
  testID,
}: Pick<Required<IslandSendProps>, 'children' | 'radius' | 'gulp' | 'shadow'> & {
  values: IslandSendValues;
  tell: IslandSendPlan['tell'];
  size: IslandSendSize;
  motion: MotionOverride | undefined;
  testID: string | undefined;
}) {
  const { frame, shape, gulp } = useIsland(motion);
  const clear = islandClearSide(useWindowDimensions().width);
  const { go, way } = values;
  const { width, height } = size;
  const side = Math.min(width, height);
  const cast = {
    margin: side * ISLAND_SEND.tucked,
    borderRadius: Math.max(radius, side * ISLAND_SEND.soft),
  };
  const moved = useAnimatedStyle(() => {
    const share = go.get();
    const taken = way.get();
    const from = islandSendFrom(taken, share);
    const high = islandSendHigh(taken, share);
    const spot = islandSendAt(share, from, shape.get(), { frame, clear }, high);
    return {
      opacity: spot.opacity,
      transform: [
        { translateX: spot.x - width / 2 },
        { translateY: spot.y - height / 2 },
        { scaleX: spot.scaleX },
        { scaleY: spot.scaleY },
      ],
    };
  });
  const lifted = useAnimatedStyle(() => {
    const share = go.get();
    return { opacity: islandSendShadow(share, islandSendHigh(way.get(), share)) };
  });
  // Not the shadow's corners too: the phone would have to draw that again in every frame.
  const rounded = useAnimatedStyle(() => ({
    borderRadius: islandSendRadius(go.get(), radius, { width, height }),
  }));
  useAnimatedReaction(
    () => go.get() >= ISLAND_SEND.inside,
    (inside, before) => {
      if (!inside || before) return;
      takeIslandSend(
        values,
        () => {
          'worklet';
          gulp(strength);
        },
        tell,
      );
    },
  );
  return (
    <Animated.View
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[styles.flight, size, moved]}
      testID={testID}
    >
      {shadow ? (
        <Animated.View className="shadow-floating" style={[styles.shadow, cast, lifted]} />
      ) : null}
      <Animated.View
        // The island's layer runs from left to right in every language, and what flies in it may not.
        style={[styles.clip, { direction: I18nManager.isRTL ? 'rtl' : 'ltr' }, rounded]}
      >
        {children}
      </Animated.View>
    </Animated.View>
  );
}

/** Nothing that placed it on the page counts for the copy: it fills the box that flies. */
const PLACE = {
  ...StyleSheet.absoluteFill,
  start: 0,
  end: 0,
  margin: 0,
  marginTop: 0,
  marginBottom: 0,
  marginLeft: 0,
  marginRight: 0,
  marginStart: 0,
  marginEnd: 0,
} as const;

const styles = StyleSheet.create({
  flight: { top: 0, left: 0, position: 'absolute' },
  shadow: { ...StyleSheet.absoluteFill },
  clip: { ...StyleSheet.absoluteFill, overflow: 'hidden' },
  // Out of the flow. In it `flex: 1` from the page would win over the size, and leave a copy without any.
  held: { ...PLACE, minWidth: 0, minHeight: 0, maxWidth: '100%', maxHeight: '100%' },
});
