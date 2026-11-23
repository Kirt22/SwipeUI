// swipeui:card-stack@2.2.0
import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, Dimensions, I18nManager } from 'react-native';
import type { LayoutChangeEvent } from 'react-native';
import { Gesture } from 'react-native-gesture-handler';
import {
  cancelAnimation,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withSpring,
} from 'react-native-reanimated';
import type { SharedValue } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import { useMotion } from '@/components/swipeui/lib/motion';
import type { MotionOverride } from '@/components/swipeui/lib/motion';

/** A logical throw direction: `end` is toward the reading direction, `start` away from it. */
export type CardStackDirection = 'start' | 'end';

/**
 * How a card arrives in the deck: rising from behind the last layer, or flying back from the
 * side it was thrown to (after Undo or Reset), after `delay` milliseconds.
 */
export type CardStackEntry = { from: 'behind' } | { from: CardStackDirection; delay: number };

/** Each layer under the top card is this much smaller and shows this many points below it. */
export const CARD_STACK_LAYER = { scale: 0.05, peek: 12 } as const;
/** Share of the deck's width a drag must pass to throw the card when released. */
export const CARD_STACK_THROW_DISTANCE = 0.25;
/** Release speed, in points per second, that throws the card however far it has moved. */
export const CARD_STACK_THROW_VELOCITY = 800;
/** Tilt of the top card after a full width of travel, in degrees. */
const MAX_TILT = 12;
/** A drag lifts the next card fully once the top card has moved half the deck's width. */
const LIFT_DISTANCE = 0.5;

/** +1 or -1: which way a logical direction moves on screen. */
export function directionSign(direction: CardStackDirection, rtl = I18nManager.isRTL) {
  return (direction === 'end') !== rtl ? 1 : -1;
}

/**
 * One card's motion in a stack: its layer (`depth`, 0 on top), its horizontal travel and, for the
 * top card, the swipe. All of it runs on the UI thread.
 *
 * - The layer springs on the layout role. Each layer is smaller and peeks out lower than the one
 *   above, and the deck-wide `lift` (how far the top card has been dragged) raises every layer
 *   toward the one above it, so the next card comes forward as the top card goes.
 * - The top card follows the finger and tilts. Released past a quarter of the width, or flicked,
 *   it flies off on the drag spring with the release speed and `onSwipe` reports the direction at
 *   once; otherwise it springs back. Mostly vertical drags are left to the page.
 * - A card given `leaving` flies off that way, unless a swipe already sent it, then calls
 *   `onLeft`. If the deck doesn't take a swiped card (a controlled deck that stays put), or Undo
 *   brings it back mid-flight, it springs back to the centre.
 * - Under Reduce Motion the card still follows the finger, without tilt, and every move is
 *   instant.
 */
export function useCardStackCard({
  id,
  depth,
  layers,
  leaving,
  entry,
  refusals,
  width,
  draggable,
  tilt,
  lift,
  motion: override,
  onSwipe,
  onLeft,
  onMeasure,
  gestureTestID,
}: {
  id: string;
  /** Layer, 0 for the top card. */
  depth: number;
  /** How many layers show. */
  layers: number;
  /** Set when the card has been thrown and should leave that way. */
  leaving?: CardStackDirection;
  /** How the card arrives when it mounts; read once. Without it, the card starts at rest. */
  entry?: CardStackEntry;
  /** Goes up each time the deck refuses a swiped card, which then comes back. */
  refusals: number;
  /** The deck's width, for the throw distance and the tilt. */
  width: number;
  /** Whether the top card can be dragged now. */
  draggable: boolean;
  tilt: boolean;
  /** The deck's drag progress, 0 to 1, written by the top card. */
  lift: SharedValue<number>;
  motion?: MotionOverride;
  onSwipe: (direction: CardStackDirection) => void;
  onLeft: (id: string) => void;
  /** Reports the card's laid-out height. */
  onMeasure?: (height: number) => void;
  gestureTestID: string;
}) {
  const drag = useMotion('drag', override);
  const layout = useMotion('layout', override);
  const rtl = I18nManager.isRTL;
  const distance = (width || Dimensions.get('window').width) * 1.5;
  // How the card arrived is read once, when it mounts.
  const [arrival] = useState(entry);
  const side = arrival && arrival.from !== 'behind' ? arrival : undefined;
  const x = useSharedValue(side ? directionSign(side.from, rtl) * distance : 0);
  const level = useSharedValue(arrival?.from === 'behind' ? Math.min(depth + 1, layers) : depth);
  const height = useSharedValue(0);
  // Flying off: 0 not at all, 1 on its way, 2 gone from the screen. Set on the UI thread.
  const flight = useSharedValue(0);
  // Counts finished fly-offs, so the card can tell the deck it has gone.
  const [flown, setFlown] = useState(0);
  const onFlown = useCallback(() => setFlown((count) => count + 1), []);
  const delay = useRef(side?.delay ?? 0);

  useEffect(() => {
    level.set(withSpring(depth, layout.spring));
  }, [depth, layout.spring, level]);

  useEffect(() => {
    if (leaving) {
      const state = flight.get();
      if (state === 2) onLeft(id);
      if (state !== 0) return;
      flight.set(1);
      x.set(
        withSpring(directionSign(leaving, rtl) * distance, drag.spring, (finished) => {
          if (!finished) return;
          flight.set(2);
          scheduleOnRN(onFlown);
        }),
      );
      return;
    }
    // In the deck: arrive, or come back from a throw that was undone.
    flight.set(0);
    const back = withSpring(0, drag.spring);
    x.set(delay.current > 0 ? withDelay(delay.current, back) : back);
    delay.current = 0;
  }, [leaving, distance, rtl, drag.spring, x, flight, id, onLeft, onFlown]);

  // Once off the screen, a card that has left tells the deck so it can be removed.
  useEffect(() => {
    if (flown > 0 && leaving && flight.get() === 2) onLeft(id);
  }, [flown, leaving, flight, id, onLeft]);

  // A swiped card that the deck didn't take (a controlled deck that stays put) comes back.
  useEffect(() => {
    if (leaving || flight.get() === 0) return;
    flight.set(0);
    x.set(withSpring(0, drag.spring));
    lift.set(withSpring(0, layout.spring));
  }, [refusals, leaving, flight, x, lift, drag.spring, layout.spring]);

  // Leaving the app mid-drag puts the top card back.
  useEffect(() => {
    if (!draggable) return;
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active' || flight.get() !== 0) return;
      cancelAnimation(x);
      x.set(0);
      lift.set(0);
    });
    return () => subscription.remove();
  }, [draggable, x, lift, flight]);

  const gesture = Gesture.Pan()
    .withTestId(gestureTestID)
    .enabled(draggable)
    .activeOffsetX([-12, 12])
    .failOffsetY([-12, 12])
    .onStart(() => {
      cancelAnimation(x);
    })
    .onUpdate((event) => {
      x.set(event.translationX);
      lift.set(Math.min(1, Math.abs(event.translationX) / Math.max(width * LIFT_DISTANCE, 1)));
    })
    .onEnd((event, success) => {
      if (!success) return;
      const far = Math.abs(event.translationX) >= width * CARD_STACK_THROW_DISTANCE;
      const fast = Math.abs(event.velocityX) >= CARD_STACK_THROW_VELOCITY;
      if (far || fast) {
        const sign = Math.sign(event.translationX || event.velocityX) || 1;
        flight.set(1);
        scheduleOnRN(onSwipe, sign > 0 !== rtl ? 'end' : 'start');
        x.set(
          withSpring(sign * distance, { ...drag.spring, velocity: event.velocityX }, (finished) => {
            if (!finished) return;
            flight.set(2);
            scheduleOnRN(onFlown);
          }),
        );
      } else {
        x.set(withSpring(0, { ...drag.spring, velocity: event.velocityX }));
        lift.set(withSpring(0, layout.spring));
      }
    })
    .onFinalize((_event, success) => {
      if (success) return;
      x.set(withSpring(0, drag.spring));
      lift.set(withSpring(0, layout.spring));
    });

  const tilting = tilt && !drag.reduced;
  const style = useAnimatedStyle(() => {
    const shown = Math.max(0, level.get() - lift.get());
    const scale = 1 - shown * CARD_STACK_LAYER.scale;
    const travel = x.get();
    return {
      opacity: Math.min(1, Math.max(0, layers - shown)),
      transform: [
        { translateX: travel },
        // Scaling shrinks the card about its centre; move it down so its lower edge peeks out.
        { translateY: shown * CARD_STACK_LAYER.peek + ((1 - scale) * height.get()) / 2 },
        { rotate: `${tilting ? (travel / Math.max(width, 1)) * MAX_TILT : 0}deg` },
        { scale },
      ],
    };
  });

  const onLayout = (event: LayoutChangeEvent) => {
    height.set(event.nativeEvent.layout.height);
    onMeasure?.(event.nativeEvent.layout.height);
  };
  return { gesture, style, onLayout };
}
