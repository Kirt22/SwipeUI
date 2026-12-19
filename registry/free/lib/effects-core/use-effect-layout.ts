// swipeui:effects-core@1.0.0
import { useCallback, useState } from 'react';
import type { LayoutChangeEvent } from 'react-native';

/** An effect's measured size, in points. Zero until the first layout. */
export type EffectSize = { width: number; height: number };

/**
 * Measures the view an effect fills. Pass `onLayout` to the effect's root; `size` stays at zero
 * until the first layout, so nothing is drawn at the wrong size, and it changes only when the
 * size does (to the nearest point).
 */
export function useEffectLayout() {
  const [size, setSize] = useState<EffectSize>({ width: 0, height: 0 });
  const onLayout = useCallback((event: LayoutChangeEvent) => {
    const width = Math.round(event.nativeEvent.layout.width);
    const height = Math.round(event.nativeEvent.layout.height);
    setSize((current) =>
      current.width === width && current.height === height ? current : { width, height },
    );
  }, []);
  return { size, onLayout };
}
