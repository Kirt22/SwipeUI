// swipeui:page-dots@1.2.0
import { View } from 'react-native';
import type { StyleProp, ViewStyle } from 'react-native';
import Animated, { useAnimatedStyle } from 'react-native-reanimated';
import { Pressable } from '@/components/swipeui/ui/pressable';
import { useMotionValue } from '@/components/swipeui/lib/use-motion-value';
import type { MotionOverride } from '@/components/swipeui/lib/motion';
import { cn } from '@/components/swipeui/lib/cn';
export type PageDotsProps = {
  /** Translated page labels; page is one based. @default English */ messages?: {
    page?: (page: number, count: number) => string;
  };
  /** Active marker shape. @default 'pill' */
  activeShape?: 'pill' | 'dot';
  /** Page count, integer 1–50. */
  count: number;
  /** Current page, zero based. */
  current: number;
  /** Enables named page navigation. */
  onPageChange?: (index: number) => void;
  /** Shared selection motion. */
  motion?: MotionOverride;
  /** Root classes. */
  className?: string;
  /** Native layout escape hatch. */
  style?: StyleProp<ViewStyle>;
  /** Root ID. */
  testID?: string;
};
function Dot({
  selected,
  motion,
  shape,
}: {
  selected: boolean;
  motion?: MotionOverride;
  shape: 'pill' | 'dot';
}) {
  const progress = useMotionValue(selected ? 1 : 0, 'select', motion);
  const width = useAnimatedStyle(() => ({
    width: shape === 'dot' ? 8 : 8 + progress.get() * 12,
    transform: [{ scale: shape === 'dot' ? 1 + progress.get() * 0.25 : 1 }],
    opacity: 0.4 + progress.get() * 0.6,
  }));
  return <Animated.View className="h-2 rounded-full bg-primary" style={width} />;
}
/** Compact page markers expand the current dot while named 44pt controls stay reachable. */
export function PageDots({
  count,
  messages,
  activeShape = 'pill',
  current,
  onPageChange,
  motion,
  className,
  style,
  testID,
}: PageDotsProps) {
  if (
    !Number.isInteger(count) ||
    count < 1 ||
    count > 50 ||
    !Number.isInteger(current) ||
    current < 0 ||
    current >= count
  )
    throw new RangeError('PageDots requires 1–50 pages and a valid current index.');
  return (
    <View
      accessible={!onPageChange}
      accessibilityLabel={
        !onPageChange
          ? (messages?.page?.(current + 1, count) ?? `Page ${current + 1} of ${count}`)
          : undefined
      }
      className={cn(
        'flex-row flex-wrap items-center justify-center',
        !onPageChange && 'gap-2',
        className,
      )}
      style={style}
      testID={testID}
    >
      {Array.from({ length: count }, (_, index) =>
        onPageChange ? (
          <Pressable
            key={index}
            accessibilityRole="button"
            accessibilityLabel={
              messages?.page?.(index + 1, count) ?? `Page ${index + 1} of ${count}`
            }
            accessibilityState={{ selected: index === current }}
            className="items-center justify-center"
            motion={motion}
            onPress={() => {
              if (index !== current) onPageChange(index);
            }}
            testID={testID ? `${testID}-${index}` : undefined}
          >
            <Dot selected={index === current} motion={motion} shape={activeShape} />
          </Pressable>
        ) : (
          <Dot key={index} selected={index === current} motion={motion} shape={activeShape} />
        ),
      )}
    </View>
  );
}
