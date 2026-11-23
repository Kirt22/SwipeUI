// swipeui:reorderable-list@2.2.0
import { Gesture } from 'react-native-gesture-handler';
import { useAnimatedStyle, withSpring } from 'react-native-reanimated';
import type { SharedValue } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import { useMotion } from '@/components/swipeui/lib/motion';
import type { MotionOverride } from '@/components/swipeui/lib/motion';
/** Variable-height in-flow reordering. The caller owns scrolling; canceled lifts never commit. */
export function useReorderableRow({
  id,
  index,
  offsets,
  heights,
  active,
  target,
  translation,
  disabled,
  longPressDelay = 250,
  liftFeedback = true,
  animateReorder = true,
  onDrop,
  motion: override,
  testID,
}: {
  id: string;
  index: number;
  offsets: SharedValue<number[]>;
  heights: SharedValue<number[]>;
  active: SharedValue<number>;
  target: SharedValue<number>;
  translation: SharedValue<number>;
  disabled?: boolean;
  longPressDelay?: number;
  liftFeedback?: boolean;
  animateReorder?: boolean;
  onDrop: (id: string, target: number) => void;
  motion?: MotionOverride;
  testID?: string;
}) {
  const motion = useMotion('list', override);
  const gesture = Gesture.Pan()
    .enabled(!disabled)
    .activateAfterLongPress(longPressDelay)
    .activeOffsetY([-4, 4])
    .failOffsetX([-16, 16])
    .withTestId(testID ?? `reorder-${id}`)
    .onStart(() => {
      active.set(index);
      target.set(index);
      translation.set(0);
    })
    .onUpdate((e) => {
      if (active.get() !== index) return;
      const starts = offsets.get();
      const sizes = heights.get();
      const start = starts[index] ?? 0;
      const height = sizes[index] ?? 0;
      const total = (starts[starts.length - 1] ?? 0) + (sizes[sizes.length - 1] ?? 0);
      const delta = Math.max(-start, Math.min(total - start - height, e.translationY));
      translation.set(delta);
      const center = start + height / 2 + delta;
      let next = index;
      for (let i = 0; i < starts.length; i++) {
        if (i < index && center < (starts[i] ?? 0) + (sizes[i] ?? 0) / 2) {
          next = i;
          break;
        }
        if (i > index && center > (starts[i] ?? 0) + (sizes[i] ?? 0) / 2) next = i;
      }
      target.set(next);
    })
    .onEnd((_e, success) => {
      if (success && active.get() === index && target.get() !== index)
        scheduleOnRN(onDrop, id, target.get());
    })
    .onFinalize((_e, success) => {
      target.set(-1);
      if (success) {
        active.set(-1);
        translation.set(0);
      } else
        translation.set(
          withSpring(0, motion.spring, (finished) => {
            if (finished) active.set(-1);
          }),
        );
    });
  const style = useAnimatedStyle(() => {
    const from = active.get();
    const to = target.get();
    const height = heights.get()[from] ?? 0;
    const shift =
      from >= 0 && to >= 0 && from !== index
        ? from < index && index <= to
          ? -height
          : to <= index && index < from
            ? height
            : 0
        : 0;
    return {
      zIndex: from === index ? 1 : 0,
      transform: [
        {
          translateY:
            from === index
              ? translation.get()
              : animateReorder && !motion.reduced
                ? withSpring(shift, motion.spring)
                : shift,
        },
        {
          scale:
            liftFeedback && !motion.reduced
              ? withSpring(from === index ? 1.015 : 1, motion.spring)
              : 1,
        },
      ],
    };
  });
  return { gesture, style };
}
