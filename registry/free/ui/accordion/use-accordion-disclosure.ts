// swipeui:accordion@2.1.0
import { useCallback, useState } from 'react';
import type { LayoutChangeEvent } from 'react-native';
import { useAnimatedStyle, useSharedValue } from 'react-native-reanimated';
import type { MotionOverride } from '@/components/swipeui/lib/motion';
import { useMotionValue } from '@/components/swipeui/lib/use-motion-value';

/** Animate a measured clip, keeping glyphs at their natural size throughout the disclosure. */
export function useAccordionDisclosure(open: boolean, animate: boolean, motion?: MotionOverride) {
  const [mount, setMount] = useState({ open, retained: open });
  if (mount.open !== open) setMount({ open, retained: open || mount.retained });
  const height = useSharedValue(0);
  const settled = useCallback(() => {
    setMount((current) => (current.open ? current : { ...current, retained: false }));
  }, []);
  const progress = useMotionValue(open ? 1 : 0, 'layout', animate ? motion : 'none', settled);
  const onLayout = useCallback(
    (event: LayoutChangeEvent) => {
      height.set(event.nativeEvent.layout.height);
    },
    [height],
  );
  const style = useAnimatedStyle(() => ({
    height: height.get() * Math.max(0, Math.min(1, progress.get())),
  }));
  return { mounted: open || mount.retained, onLayout, style };
}
