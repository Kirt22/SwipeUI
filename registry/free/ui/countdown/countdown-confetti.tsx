// swipeui:countdown@3.1.0
import Animated, { useAnimatedStyle } from 'react-native-reanimated';
import type { SharedValue } from 'react-native-reanimated';
import { useAmbientMotion } from '@/components/swipeui/hooks/use-ambient-motion';
import type { MotionOverride } from '@/components/swipeui/lib/motion';

const COLORS = ['bg-success', 'bg-info', 'bg-warning', 'bg-primary', 'bg-chart-5'] as const;
function Piece({ index, phase }: { index: number; phase: SharedValue<number> }) {
  const movement = useAnimatedStyle(() => {
    const t = Math.max(0, Math.min(1, (phase.get() - (index % 4) * 0.025) / 0.9));
    const angle = (index / 28) * Math.PI * 2;
    const reach = 60 + (index % 5) * 16;
    return {
      opacity: t === 0 || t >= 1 ? 0 : Math.min(1, t * 12) * (1 - Math.max(0, (t - 0.65) / 0.35)),
      transform: [
        { translateX: Math.cos(angle) * reach * t },
        { translateY: -Math.sin(angle) * reach * t - 70 * t + 100 * t * t },
        { rotate: `${index * 31 + t * 260}deg` },
        { scale: 1 - t * 0.35 },
      ],
    };
  });
  return (
    <Animated.View
      className={`absolute left-1/2 top-1/2 h-2 w-1 rounded-full ${COLORS[index % COLORS.length]}`}
      style={movement}
    />
  );
}
/** A single token-coloured burst; pauses with the host and is absent under Reduce Motion. */
export function CountdownConfetti({
  motion,
  testID,
}: {
  motion?: MotionOverride;
  testID?: string;
}) {
  const { ref, phase, reduced } = useAmbientMotion(true, motion, { linear: true, cycles: 1 });
  if (reduced) return null;
  return (
    <Animated.View
      ref={ref}
      className="absolute inset-0"
      pointerEvents="none"
      accessible={false}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      testID={testID}
    >
      {Array.from({ length: 28 }, (_, index) => (
        <Piece key={index} index={index} phase={phase} />
      ))}
    </Animated.View>
  );
}
