// swipeui:flip-card@2.0.1
import { useState } from 'react';
import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import type { StyleProp, ViewStyle } from 'react-native';
import Animated from 'react-native-reanimated';
import { Button } from '@/components/swipeui/ui/button';
import type { ButtonVariant } from '@/components/swipeui/ui/button';
import { useControllableState } from '@/components/swipeui/hooks/use-controllable-state';
import { useHaptics } from '@/components/swipeui/hooks/use-haptics';
import { cn } from '@/components/swipeui/lib/cn';
import type { MotionOverride } from '@/components/swipeui/lib/motion';
import { useFlipCard } from '@/components/swipeui/card/use-flip-card';

export { FLIP_PERSPECTIVE, useFlipCard } from '@/components/swipeui/card/use-flip-card';

/** Where the flip button goes: centred under the card, or nowhere so you can place your own. */
export type FlipCardControls = 'below' | 'none';

export type FlipCardProps = {
  /**
   * The front face: any element, such as a Card, a MetricCard or your own view. It brings its own
   * surface and keeps its own accessibility.
   */
  front: ReactNode;
  /** The back face, drawn at the same width as the front. */
  back: ReactNode;
  /** Shows the back when true. Pair with `onFlippedChange` to control the card. */
  flipped?: boolean;
  /** The side shown first when uncontrolled. @default false */
  defaultFlipped?: boolean;
  /** Called with the side someone asked for, from the button or a tap on the card. */
  onFlippedChange?: (flipped: boolean) => void;
  /**
   * `below` renders a centred flip button under the card. `none` renders no button: flip the card
   * with `flipped` from your own control. @default 'below'
   */
  controls?: FlipCardControls;
  /** The flip button's label on the front and on the back. @default ['Show back', 'Show front'] */
  flipLabels?: readonly [string, string];
  /** The flip button's style. @default 'outline' */
  controlVariant?: ButtonVariant;
  /**
   * Also flip when the card itself is tapped. A long press never flips, so a face's own
   * press-and-hold (such as copying a value) still works, and controls on a face keep their own taps. Screen readers use the
   * flip button. @default false
   */
  flipOnPress?: boolean;
  /** Stops the card from flipping and disables the button. @default false */
  disabled?: boolean;
  /** A haptic tap when the card is flipped. @default true */
  haptics?: boolean;
  /** Motion for the turn and the button. @default the app's feel (smooth without a provider) */
  motion?: MotionOverride;
  /** Classes merged over the root, which holds the card and the button. */
  className?: string;
  /** Native style escape hatch for the root. */
  style?: StyleProp<ViewStyle>;
  /** Root identifier; the faces add `-front` and `-back`, the button `-flip` and the card `-press`. */
  testID?: string;
};

/** The hidden face can't be touched, focused or read. */
const hiddenFace = (hidden: boolean) =>
  ({
    pointerEvents: hidden ? 'none' : 'auto',
    accessibilityElementsHidden: hidden,
    importantForAccessibility: hidden ? 'no-hide-descendants' : 'auto',
  }) as const;

/**
 * Two faces of one card that turn over in 3D. The flip button sits outside the card, centred
 * below it, so the faces stay clean; set `controls="none"` to place your own.
 *
 * @example
 * <FlipCard
 *   front={<Card header={<Text variant="title-3">What does a flip card hold?</Text>} />}
 *   back={<Card header={<Text variant="title-3">Any two faces you pass in.</Text>} />}
 * />
 */
export function FlipCard({
  front,
  back,
  flipped,
  defaultFlipped = false,
  onFlippedChange,
  controls = 'below',
  flipLabels = ['Show back', 'Show front'],
  controlVariant = 'outline',
  flipOnPress = false,
  disabled = false,
  haptics = true,
  motion,
  className,
  style,
  testID,
}: FlipCardProps) {
  const [active, setActive] = useControllableState({
    value: flipped,
    defaultValue: defaultFlipped,
    onChange: onFlippedChange,
  });
  // The front sits in the flow; the back is laid over it and the card keeps the taller height.
  const [backHeight, setBackHeight] = useState(0);
  const feedback = useHaptics(haptics);
  const animation = useFlipCard({ flipped: active, motion });
  const flip = () => {
    if (disabled) return;
    setActive(!active);
  };
  const faces = (
    <>
      <Animated.View
        {...hiddenFace(active)}
        style={[styles.face, animation.frontStyle]}
        testID={testID ? `${testID}-front` : undefined}
      >
        {front}
      </Animated.View>
      <Animated.View
        {...hiddenFace(!active)}
        style={[styles.face, styles.back, animation.backStyle]}
        onLayout={(event) => setBackHeight(event.nativeEvent.layout.height)}
        testID={testID ? `${testID}-back` : undefined}
      >
        {back}
      </Animated.View>
    </>
  );
  return (
    <View className={cn('w-full', className)} style={style} testID={testID}>
      {flipOnPress ? (
        <Pressable
          // Pointer shortcut only: screen readers reach the faces and the flip button instead.
          accessible={false}
          disabled={disabled}
          onPress={() => {
            if (disabled) return;
            feedback.impact();
            flip();
          }}
          // Taking the long press keeps a hold on a face, such as a copy, from also flipping.
          onLongPress={() => {}}
          style={{ minHeight: backHeight }}
          testID={testID ? `${testID}-press` : undefined}
        >
          {faces}
        </Pressable>
      ) : (
        <View style={{ minHeight: backHeight }}>{faces}</View>
      )}
      {controls === 'below' ? (
        <View className="mt-4 flex-row justify-center">
          <Button
            variant={controlVariant}
            disabled={disabled}
            motion={motion}
            haptics={haptics}
            onPress={flip}
            testID={testID ? `${testID}-flip` : undefined}
          >
            {active ? flipLabels[1] : flipLabels[0]}
          </Button>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  face: { backfaceVisibility: 'hidden' },
  back: { position: 'absolute', top: 0, left: 0, right: 0 },
});
